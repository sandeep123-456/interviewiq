// Code browser me hi chalata hai, Web Worker ke andar. Server pe kuch nahi jaata.
//
// Safe kyun hai: code user ke apne browser me chalta hai, alag worker me (page ya cookies tak nahi pahunchta),
// aur 5 second me khatam na ho to worker ko seedha band kar dete hain (infinite loop se bachav).
// Java browser me nahi chal sakta, uske liye "Review my code" hai.

const PYODIDE_VERSION = '0.26.4';
const PYODIDE_URL = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;
const RUN_TIMEOUT_MS = 5000;

export const BROWSER_LANGUAGES = ['python', 'javascript'];

// ---------- JavaScript ----------
// Worker ka code ek string me hai. Starter code `require('fs').readFileSync(0)` se input padhta hai,
// to hum ek nakli require dete hain jo test ka input wapas karta hai.
const JS_WORKER = `
self.onmessage = (e) => {
  const { code, input } = e.data;
  const out = [];
  const err = [];
  const fmt = (a) => a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ');
  const fakeConsole = {
    log: (...a) => out.push(fmt(a)),
    info: (...a) => out.push(fmt(a)),
    error: (...a) => err.push(fmt(a)),
    warn: (...a) => err.push(fmt(a)),
  };
  const fakeRequire = (name) => {
    if (name === 'fs') return { readFileSync: () => input };
    throw new Error("require('" + name + "') is not available in the browser runner");
  };
  try {
    new Function('require', 'console', code)(fakeRequire, fakeConsole);
  } catch (e) {
    err.push(String((e && e.message) || e));
  }
  self.postMessage({ stdout: out.join('\\n'), stderr: err.join('\\n') });
};
`;

function runJs(code, input) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(new Blob([JS_WORKER], { type: 'text/javascript' }));
    const worker = new Worker(url);
    const done = (result) => {
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve(result);
    };
    const timer = setTimeout(() => done({ stdout: '', stderr: '', timedOut: true }), RUN_TIMEOUT_MS);
    worker.onmessage = (e) => done({ ...e.data, timedOut: false });
    worker.onerror = (e) => done({ stdout: '', stderr: e.message || 'Script error', timedOut: false });
    worker.postMessage({ code, input });
  });
}

// ---------- Python (Pyodide) ----------
const PY_WORKER = `
importScripts('${PYODIDE_URL}pyodide.js');
let pyodide;
let out = [];
let err = [];
const ready = loadPyodide({ indexURL: '${PYODIDE_URL}' }).then((p) => {
  pyodide = p;
  pyodide.setStdout({ batched: (s) => out.push(s) });
  pyodide.setStderr({ batched: (s) => err.push(s) });
  self.postMessage({ type: 'ready' });
});
self.onmessage = async (e) => {
  await ready;
  const { code, input } = e.data;
  out = [];
  err = [];
  const ns = pyodide.globals.get('dict')();
  try {
    ns.set('__input__', input);
    pyodide.runPython('import sys, io\\nsys.stdin = io.StringIO(__input__)', { globals: ns });
    pyodide.runPython(code, { globals: ns });
  } catch (e) {
    err.push(String((e && e.message) || e));
  } finally {
    ns.destroy();
  }
  self.postMessage({ type: 'result', stdout: out.join('\\n'), stderr: err.join('\\n') });
};
`;

// Python ka worker ek baar load hota hai (~10 MB, browser cache kar leta hai) aur baar baar kaam aata hai
let pyWorker = null;
let pyReady = null;

function resetPython() {
  if (pyWorker) pyWorker.terminate();
  pyWorker = null;
  pyReady = null;
}

function getPython() {
  if (pyReady) return pyReady;
  const url = URL.createObjectURL(new Blob([PY_WORKER], { type: 'text/javascript' }));
  const worker = new Worker(url);
  pyWorker = worker;
  pyReady = new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      resetPython();
      reject(new Error('Python took too long to load. Check your internet and try again.'));
    }, 90000);
    worker.onmessage = (e) => {
      if (e.data.type === 'ready') {
        clearTimeout(timer);
        resolve(worker);
      }
    };
    worker.onerror = () => {
      clearTimeout(timer);
      resetPython();
      reject(new Error('Could not load Python. Check your internet connection and try again.'));
    };
  });
  return pyReady;
}

// Page khulte hi download shuru kar do, taaki Run dabate waqt intezaar na ho
export function preloadPython() {
  getPython().catch(() => {});
}

async function runPython(code, input) {
  const worker = await getPython();
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      resetPython(); // atka hua worker band, agli baar naya
      resolve({ stdout: '', stderr: '', timedOut: true });
    }, RUN_TIMEOUT_MS);
    worker.onmessage = (e) => {
      if (e.data.type !== 'result') return;
      clearTimeout(timer);
      resolve({ stdout: e.data.stdout, stderr: e.data.stderr, timedOut: false });
    };
    worker.postMessage({ code, input });
  });
}

// ---------- Public ----------
// Returns { stdout, stderr, timedOut }
export async function runInBrowser(language, code, input) {
  if (language === 'javascript') return runJs(code, input);
  if (language === 'python') return runPython(code, input);
  throw new Error('This language cannot run in the browser.');
}

// Output compare: line ke aakhir ke spaces aur aakhri khali lines ignore
export function sameOutput(a, b) {
  const norm = (s) =>
    s
      .replace(/\r/g, '')
      .split('\n')
      .map((l) => l.trimEnd())
      .join('\n')
      .trim();
  return norm(a) === norm(b);
}