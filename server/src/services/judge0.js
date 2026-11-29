// Judge0 se code chalwane ka service.
// User ka code hum apne server pe NAHI chalate (khatarnak). Judge0 ek alag sandbox hai:
// hum code + input bhejte hain, wo chalake output aur status wapas deta hai.
//
// Env:
//   JUDGE0_URL  jaise https://judge0-ce.p.rapidapi.com
//   JUDGE0_KEY  RapidAPI ka key (khud-hosted Judge0 me khali chhod sakte ho)

// Judge0 ke language ids. Alag version me alag ho sakte hain: GET {JUDGE0_URL}/languages se check karo.
const LANGUAGE_IDS = { java: 62, python: 71, javascript: 63 };

const MAX_BATCH = 20; // Judge0 ek batch me default 20 submissions leta hai
const POLL_EVERY_MS = 1500;
const MAX_WAIT_MS = 40000;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const toB64 = (s) => Buffer.from(s ?? '', 'utf8').toString('base64');
const fromB64 = (s) => (s ? Buffer.from(s, 'base64').toString('utf8') : '');

// Route is error ko pakadke 503 deta hai, taaki user ko saaf message mile (500 nahi)
function runnerError(message) {
  const err = new Error(message);
  err.code = 'RUNNER_UNAVAILABLE';
  return err;
}

async function call(path, options = {}) {
  const base = process.env.JUDGE0_URL;
  if (!base) throw runnerError('Code runner is not configured.');

  const headers = { 'Content-Type': 'application/json' };
  const key = process.env.JUDGE0_KEY;
  if (key) {
    headers['X-RapidAPI-Key'] = key;
    headers['X-RapidAPI-Host'] = new URL(base).host;
  }

  let res;
  try {
    res = await fetch(`${base}${path}`, {
      ...options,
      headers,
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw runnerError('Code runner did not respond. Try again in a minute.');
  }

  if (res.status === 401 || res.status === 403) {
    throw runnerError('Code runner rejected the request (check JUDGE0_KEY).');
  }
  if (res.status === 429) {
    throw runnerError('Code runner limit reached for now. Try again later.');
  }
  if (!res.ok) throw runnerError(`Code runner error (${res.status}).`);
  return res.json();
}

// tests: [{ input, expectedOutput }]  ->  har test ka result, usi order me
async function runTests({ language, code, tests }) {
  const languageId = LANGUAGE_IDS[language];
  if (!languageId) throw new Error('Unsupported language');
  if (tests.length > MAX_BATCH) throw new Error('Too many tests in one batch');

  // Saare tests ek hi request me bhejo (free plan ke requests bachte hain)
  const created = await call('/submissions/batch?base64_encoded=true', {
    method: 'POST',
    body: JSON.stringify({
      submissions: tests.map((t) => ({
        source_code: toB64(code),
        language_id: languageId,
        stdin: toB64(t.input),
        expected_output: toB64(t.expectedOutput),
        cpu_time_limit: 4,
        memory_limit: 256000,
      })),
    }),
  });

  const tokens = created.map((c) => c.token);
  if (tokens.some((t) => !t)) throw runnerError('Code runner returned an unexpected reply.');

  // Poll: jab tak saare tests khatam na ho jayein (status_id 1 = queue, 2 = chal raha)
  const startedAt = Date.now();
  let rows;
  for (;;) {
    await sleep(POLL_EVERY_MS);
    const data = await call(
      `/submissions/batch?tokens=${tokens.join(',')}&base64_encoded=true&fields=token,status_id,stdout,stderr,compile_output,time,message`
    );
    rows = data.submissions || [];
    if (rows.length === tokens.length && rows.every((r) => r && r.status_id > 2)) break;
    if (Date.now() - startedAt > MAX_WAIT_MS) throw runnerError('Code runner took too long.');
  }

  const byToken = new Map(rows.map((r) => [r.token, r]));
  return tokens.map((token) => {
    const r = byToken.get(token);
    return {
      statusId: r.status_id,
      passed: r.status_id === 3, // 3 = Accepted (output expected se mila)
      stdout: fromB64(r.stdout),
      stderr: fromB64(r.stderr) || fromB64(r.message),
      compileOutput: fromB64(r.compile_output),
      timeMs: r.time ? Math.round(parseFloat(r.time) * 1000) : 0,
    };
  });
}

// Judge0 status id -> hamara Verdict. Pehla fail hone wala test faisla karta hai.
function toVerdict(results) {
  if (results.every((r) => r.passed)) return 'ACCEPTED';
  const failed = results.find((r) => !r.passed);
  switch (failed.statusId) {
    case 4:
      return 'WRONG_ANSWER';
    case 5:
      return 'TIME_LIMIT';
    case 6:
      return 'COMPILE_ERROR';
    case 13:
      throw runnerError('Code runner had an internal error. Try again.');
    default:
      return 'RUNTIME_ERROR'; // 7 se 12 aur 14: crash, NZEC, wagairah
  }
}

module.exports = { runTests, toVerdict, LANGUAGE_IDS };