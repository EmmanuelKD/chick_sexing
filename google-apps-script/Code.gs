/**
 * Google Apps Script for the shape-categories study.
 * Paste this into Extensions > Apps Script of your Google Sheet, set TOKEN, then
 * Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 *
 * Tabs it writes (created automatically):
 *   sessions   - one row when someone starts / finishes
 *   blocks     - one row per round (10 shapes): score and time
 *   trials     - one row per shape: response, correct answer
 *   statements - the rule each participant wrote at the end of each part
 */
const TOKEN = 'change-me-to-a-long-random-string';   // must equal SHEETS_TOKEN in Vercel

const HEADERS = {
  sessions:   ['serverTime', 'participant', 'condition', 'sessionId', 'order', 'event', 'userAgent', 'clientTime'],
  blocks:     ['serverTime', 'participant', 'condition', 'sessionId', 'order', 'rule', 'rulePosition', 'block', 'correct', 'accuracy', 'rtMs', 'clientTime'],
  trials:     ['serverTime', 'participant', 'condition', 'sessionId', 'rule', 'rulePosition', 'block', 'item', 'stimulusId', 'response', 'correctAnswer', 'isCorrect'],
  statements: ['serverTime', 'participant', 'condition', 'sessionId', 'order', 'rule', 'rulePosition', 'statement', 'clientTime'],
};

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function sheet_(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0) sh.appendRow(HEADERS[name]);
  return sh;
}

function append_(name, rows) {
  if (!rows.length) return;
  const sh = sheet_(name);
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
}

function row_(name, obj) {
  return HEADERS[name].map(function (h) {
    const v = obj[h];
    return v === undefined || v === null ? '' : v;
  });
}

function doPost(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'bad json' }); }
  if (!body || body.token !== TOKEN) return json_({ ok: false, error: 'bad token' });
  const r = body.record || {};
  const base = Object.assign({}, r, { serverTime: body.serverTime });
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (r.type === 'session') {
      append_('sessions', [row_('sessions', base)]);
    } else if (r.type === 'block') {
      append_('blocks', [row_('blocks', base)]);
      const trials = (r.trials || []).map(function (t) {
        return row_('trials', Object.assign({}, base, t));
      });
      append_('trials', trials);
    } else if (r.type === 'statement') {
      append_('statements', [row_('statements', base)]);
    } else {
      return json_({ ok: false, error: 'unknown type' });
    }
  } finally {
    lock.releaseLock();
  }
  return json_({ ok: true });
}

/** Lets analyze.py download a tab: <web app url>?token=...&tab=blocks */
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.token !== TOKEN) return json_({ ok: false, error: 'bad token' });
  if (!HEADERS[p.tab]) return json_({ ok: false, error: 'unknown tab' });
  const values = sheet_(p.tab).getDataRange().getValues();
  const head = values.shift();
  const rows = values.map(function (v) {
    const o = {};
    head.forEach(function (h, i) { o[h] = v[i]; });
    return o;
  });
  return json_({ ok: true, rows: rows });
}
