"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BLOCKS, RULE_TEXT, type RuleName } from "@/lib/protocol";

// ---------- design constants ----------
const ORDERS: RuleName[][] = [
  ["simple", "conjunctive", "disjunctive"],
  ["conjunctive", "disjunctive", "simple"],
  ["disjunctive", "simple", "conjunctive"],
  ["simple", "disjunctive", "conjunctive"],
  ["conjunctive", "simple", "disjunctive"],
  ["disjunctive", "conjunctive", "simple"],
];
const N_BLOCKS = 4;
const FINAL_QUESTION =
  "In one or two sentences, state the rule that decides whether a shape is Category A or Category B.";

type Answer = "A" | "B";
type Phase =
  | { kind: "start" }
  | { kind: "instructions" }
  | { kind: "partIntro"; part: number }
  | { kind: "block"; part: number; block: number }
  | { kind: "feedback"; part: number; block: number }
  | { kind: "statement"; part: number }
  | { kind: "done" };

type SaveRecord = Record<string, unknown> & { type: string };

function parseCode(raw: string): string | null {
  const c = raw.trim().toUpperCase();
  return /^[ER]\d{1,3}$/.test(c) ? c : null;
}

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export default function Experiment() {
  const [phase, setPhase] = useState<Phase>({ kind: "start" });
  const [codeInput, setCodeInput] = useState("");
  const [code, setCode] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [answers, setAnswers] = useState<(Answer | null)[]>(Array(10).fill(null));
  const [statement, setStatement] = useState("");
  const [lastScore, setLastScore] = useState(0);
  const [failed, setFailed] = useState(0);
  const [pending, setPending] = useState(0);
  const sessionId = useRef(newId());
  const blockStart = useRef(0);
  const allRecords = useRef<SaveRecord[]>([]);

  // Code can come from the link: https://.../?p=E3
  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get("p");
    if (p) setCodeInput(p);
  }, []);

  const condition = code?.startsWith("R") ? "rule_given" : "examples_only";
  const orderIndex = code ? (parseInt(code.slice(1), 10) - 1 + ORDERS.length) % ORDERS.length : 0;
  const order = ORDERS[orderIndex];

  // ---------- saving ----------
  async function save(record: SaveRecord) {
    const full = { ...record, participant: code, condition, sessionId: sessionId.current, order: order.join(">"), clientTime: new Date().toISOString() };
    allRecords.current.push(full);
    setPending((n) => n + 1);
    let ok = false;
    for (let attempt = 0; attempt < 3 && !ok; attempt++) {
      try {
        const res = await fetch("/api/save", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(full) });
        ok = res.ok && (await res.json()).ok === true;
      } catch {
        ok = false;
      }
      if (!ok) await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
    }
    setPending((n) => n - 1);
    if (!ok) setFailed((n) => n + 1);
  }

  function downloadBackup() {
    const blob = new Blob([JSON.stringify(allRecords.current, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `participant_${code}.json`;
    a.click();
  }

  // ---------- current block ----------
  const rule: RuleName | null = "part" in phase ? order[phase.part] : null;
  const blockIdx = phase.kind === "block" || phase.kind === "feedback" ? phase.block : 0;
  const items = rule ? BLOCKS[rule][blockIdx] : [];

  useEffect(() => {
    if (phase.kind === "block") {
      blockStart.current = performance.now();
      window.scrollTo(0, 0);
    }
    if (phase.kind === "feedback" || phase.kind === "statement" || phase.kind === "partIntro") window.scrollTo(0, 0);
  }, [phase]);

  function submitBlock() {
    if (phase.kind !== "block" || !rule) return;
    const rt = Math.round(performance.now() - blockStart.current);
    const correctFlags = items.map((it, i) => answers[i] === it.correct);
    const nCorrect = correctFlags.filter(Boolean).length;
    setLastScore(nCorrect);
    save({
      type: "block",
      rule,
      rulePosition: phase.part + 1,
      block: phase.block + 1,
      correct: nCorrect,
      accuracy: nCorrect / 10,
      rtMs: rt,
      trials: items.map((it, i) => ({ item: it.item, stimulusId: it.stimulusId, response: answers[i], correctAnswer: it.correct, isCorrect: correctFlags[i] })),
    });
    setPhase({ kind: "feedback", part: phase.part, block: phase.block });
  }

  function afterFeedback() {
    if (phase.kind !== "feedback") return;
    if (phase.block + 1 < N_BLOCKS) {
      setAnswers(Array(10).fill(null));
      setPhase({ kind: "block", part: phase.part, block: phase.block + 1 });
    }
    else {
      setStatement("");
      setPhase({ kind: "statement", part: phase.part });
    }
  }

  function submitStatement() {
    if (phase.kind !== "statement" || !rule) return;
    save({ type: "statement", rule, rulePosition: phase.part + 1, statement: statement.trim() });
    if (phase.part + 1 < order.length) setPhase({ kind: "partIntro", part: phase.part + 1 });
    else {
      save({ type: "session", event: "finished" });
      setPhase({ kind: "done" });
    }
  }

  const allAnswered = answers.every((a) => a !== null);

  // ---------- screens ----------
  const progress = useMemo(() => {
    if (!("part" in phase)) return null;
    const label = `Part ${phase.part + 1} of 3`;
    if (phase.kind === "block" || phase.kind === "feedback") return `${label} · Round ${phase.block + 1} of ${N_BLOCKS}`;
    return label;
  }, [phase]);

  return (
    <main className="wrap">
      <header className="top">
        <span className="brand">Shape categories</span>
        {progress && <span className="progress">{progress}</span>}
      </header>

      {phase.kind === "start" && (
        <section className="card">
          <h1>Welcome</h1>
          <p>This short study is part of a university course project (Introduction to Cognitive Science, ELTE). You will sort simple coloured shapes into two groups. It takes about 15 minutes.</p>
          <ul>
            <li>Taking part is voluntary and you can stop at any time.</li>
            <li>No names or contact details are collected. Your answers are stored under a code only.</li>
            <li>There is no trick: just do your best.</li>
          </ul>
          <label className="field">
            Participant code
            <input value={codeInput} onChange={(e) => setCodeInput(e.target.value)} placeholder="e.g. E1 or R1" autoCapitalize="characters" />
          </label>
          <label className="check">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            I am 18 or older and I agree to take part.
          </label>
          {codeInput && !parseCode(codeInput) && <p className="warn">Codes look like E1, E2… or R1, R2…</p>}
          <button
            className="primary"
            disabled={!parseCode(codeInput) || !consent}
            onClick={() => {
              const c = parseCode(codeInput)!;
              setCode(c);
              setPhase({ kind: "instructions" });
            }}
          >
            Start
          </button>
        </section>
      )}

      {phase.kind === "instructions" && code && (
        <section className="card">
          <h1>How it works</h1>
          <p>Each shape belongs to <b>Category A</b> or <b>Category B</b>. There are <b>3 parts</b>, and each part uses a <b>different rule</b>.</p>
          <ol>
            <li>You see 10 numbered shapes. Choose A or B for each one.</li>
            <li>Then you see the correct answers, so you can learn from them.</li>
            <li>This repeats for 4 rounds per part.</li>
            <li>At the end of each part, you write down the rule in your own words.</li>
          </ol>
          {condition === "rule_given" ? <p>At the start of each part you will be <b>told the rule</b>. Use it.</p> : <p>You are <b>not told the rule</b>. Work it out from the examples. In round 1 you will have to guess.</p>}
          <button className="primary" onClick={() => { save({ type: "session", event: "started", userAgent: navigator.userAgent }); setPhase({ kind: "partIntro", part: 0 }); }}>
            Begin part 1
          </button>
        </section>
      )}

      {phase.kind === "partIntro" && rule && (
        <section className="card">
          <h1>Part {phase.part + 1} of 3</h1>
          {phase.part > 0 && <p>New part, <b>new rule</b>. Forget the previous one.</p>}
          {condition === "rule_given" ? (
            <div className="rule"><span>The rule</span>{RULE_TEXT[rule]}</div>
          ) : (
            <p>Work out the rule from the examples. Round 1 is a guess.</p>
          )}
          <button className="primary" onClick={() => { setAnswers(Array(10).fill(null)); setPhase({ kind: "block", part: phase.part, block: 0 }); }}>Start round 1</button>
        </section>
      )}

      {(phase.kind === "block" || phase.kind === "feedback") && rule && (
        <section className="card wide">
          {condition === "rule_given" && <div className="rule small"><span>The rule</span>{RULE_TEXT[rule]}</div>}
          <h2>{phase.kind === "block" ? "Choose A or B for each shape" : `Correct answers · you got ${lastScore} of 10`}</h2>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="blockimg" src={`/blocks/${rule}_block${phase.block + 1}.png`} alt={`10 numbered shapes, round ${phase.block + 1}`} />
          <div className="grid">
            {items.map((it, i) => {
              const fb = phase.kind === "feedback";
              const right = answers[i] === it.correct;
              return (
                <div key={i} className={`cell ${fb ? (right ? "ok" : "bad") : ""}`}>
                  <div className="num">{i + 1}</div>
                  {!fb ? (
                    <div className="ab">
                      {(["A", "B"] as Answer[]).map((v) => (
                        <button key={v} className={answers[i] === v ? "on" : ""} onClick={() => setAnswers((a) => a.map((x, j) => (j === i ? v : x)))}>
                          {v}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="fb">
                      <b>{it.correct}</b>
                      <small>{right ? "✓ you: " : "✗ you: "}{answers[i]}</small>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {phase.kind === "block" ? (
            <button className="primary" disabled={!allAnswered} onClick={submitBlock}>
              {allAnswered ? "Check answers" : `Answer all 10 (${answers.filter(Boolean).length}/10)`}
            </button>
          ) : (
            <button className="primary" onClick={afterFeedback}>{phase.block + 1 < N_BLOCKS ? `Next: round ${phase.block + 2}` : "Continue"}</button>
          )}
        </section>
      )}

      {phase.kind === "statement" && rule && (
        <section className="card">
          <h1>End of part {phase.part + 1}</h1>
          <p>{FINAL_QUESTION}</p>
          <textarea value={statement} onChange={(e) => setStatement(e.target.value)} rows={4} placeholder="Category A is…" />
          <button className="primary" disabled={statement.trim().length < 5} onClick={submitStatement}>
            {phase.part + 1 < order.length ? "Next part" : "Finish"}
          </button>
        </section>
      )}

      {phase.kind === "done" && (
        <section className="card">
          <h1>Thank you!</h1>
          {pending > 0 && <p>Saving your answers… please keep this page open for a moment.</p>}
          {pending === 0 && failed === 0 && <p>Your answers have been saved. You can close this page.</p>}
          {pending === 0 && failed > 0 && (
            <>
              <p className="warn">Some answers could not be saved online. Please download the file below and send it to the researcher.</p>
              <button className="primary" onClick={downloadBackup}>Download participant_{code}.json</button>
            </>
          )}
        </section>
      )}
    </main>
  );
}
