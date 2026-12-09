// Receives one record from the browser and forwards it to the Google Sheet
// (through the Apps Script web app). The Sheet URL and token stay on the server.

const TYPES = new Set(["session", "block", "statement"]);

export async function POST(req: Request) {
  const url = process.env.SHEETS_WEBAPP_URL;
  const token = process.env.SHEETS_TOKEN;
  if (!url || !token) {
    return Response.json({ ok: false, error: "Server not configured (SHEETS_WEBAPP_URL / SHEETS_TOKEN missing)" }, { status: 500 });
  }

  let record: Record<string, unknown>;
  try {
    record = await req.json();
  } catch {
    return Response.json({ ok: false, error: "Bad JSON" }, { status: 400 });
  }
  if (!record || typeof record !== "object" || !TYPES.has(String(record.type))) {
    return Response.json({ ok: false, error: "Unknown record type" }, { status: 400 });
  }
  if (!/^[ER]\d{1,3}$/.test(String(record.participant ?? ""))) {
    return Response.json({ ok: false, error: "Bad participant code" }, { status: 400 });
  }
  if (JSON.stringify(record).length > 20000) {
    return Response.json({ ok: false, error: "Record too large" }, { status: 413 });
  }

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ token, serverTime: new Date().toISOString(), record }),
      redirect: "follow",
      cache: "no-store",
    });
    const text = await res.text();
    let data: { ok?: boolean; error?: string } = {};
    try {
      data = JSON.parse(text);
    } catch {
      return Response.json({ ok: false, error: "Sheet did not return JSON (check the Apps Script deployment)" }, { status: 502 });
    }
    if (!data.ok) return Response.json({ ok: false, error: data.error ?? "Sheet error" }, { status: 502 });
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ ok: false, error: "Could not reach the Sheet: " + String(e) }, { status: 502 });
  }
}
