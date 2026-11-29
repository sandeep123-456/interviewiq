import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import { api } from '../lib/api';

const LANGS = [
  { value: 'python', label: 'Python' },
  { value: 'javascript', label: 'JavaScript' },
  { value: 'java', label: 'Java' },
];

const VERDICT = {
  ACCEPTED: { label: 'Accepted', cls: 'bg-mint/25' },
  WRONG_ANSWER: { label: 'Wrong answer', cls: 'bg-coral/20' },
  TIME_LIMIT: { label: 'Time limit exceeded', cls: 'bg-coral/20' },
  RUNTIME_ERROR: { label: 'Runtime error', cls: 'bg-coral/20' },
  COMPILE_ERROR: { label: 'Compile error', cls: 'bg-coral/20' },
};

function formatDate(iso) {
  return new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function Block({ label, text }) {
  return (
    <div>
      <p className="text-xs font-semibold text-muted">{label}</p>
      <pre className="mt-1 max-h-40 overflow-auto rounded-lg bg-chalk p-2 text-xs">{text || '(empty)'}</pre>
    </div>
  );
}

export default function Problem() {
  const { slug } = useParams();

  const [problem, setProblem] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [language, setLanguage] = useState('python');
  const [codes, setCodes] = useState({}); // har language ka apna code
  const [busy, setBusy] = useState(null); // 'run' | 'submit' | null
  const [outcome, setOutcome] = useState(null);
  const [error, setError] = useState('');
  const [history, setHistory] = useState([]);

  const loadHistory = useCallback(async () => {
    try {
      const d = await api(`/problems/${slug}/submissions`);
      setHistory(d.submissions);
    } catch {
      // history na aaye to bhi page chalna chahiye
    }
  }, [slug]);

  useEffect(() => {
    let cancelled = false;
    setProblem(null);
    setOutcome(null);
    setLoadError('');
    api(`/problems/${slug}`)
      .then((d) => {
        if (cancelled) return;
        setProblem(d.problem);
        setCodes({ ...d.problem.starterCode });
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err.message);
      });
    loadHistory();
    return () => {
      cancelled = true;
    };
  }, [slug, loadHistory]);

  if (loadError) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <p className="text-red-700">{loadError}</p>
        <Link to="/problems" className="mt-4 inline-block font-semibold text-signal underline">
          Back to problems
        </Link>
      </div>
    );
  }
  if (!problem) return <div className="px-4 py-24 text-center text-muted">Loading...</div>;

  async function execute(kind) {
    setError('');
    setOutcome(null);
    setBusy(kind);
    try {
      const data = await api(`/problems/${slug}/${kind}`, {
        method: 'POST',
        body: { language, code: codes[language] || '' },
      });
      setOutcome({
        kind,
        verdict: data.verdict ?? data.submission.verdict,
        results: data.results,
        submission: data.submission,
      });
      if (kind === 'submit') loadHistory();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(null);
    }
  }

  function loadSubmission(s) {
    setLanguage(s.language);
    setCodes((c) => ({ ...c, [s.language]: s.code }));
  }

  const v = outcome && VERDICT[outcome.verdict];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <Link to="/problems" className="text-sm font-medium text-muted hover:text-ink">
        All problems
      </Link>

      <div className="mt-4 grid gap-6 lg:grid-cols-2">
        {/* ===== Left: problem ===== */}
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">{problem.title}</h1>
          <p className="mt-1 text-sm text-muted">
            {problem.topic} · {problem.difficulty.charAt(0) + problem.difficulty.slice(1).toLowerCase()}
          </p>
          <p className="mt-5 whitespace-pre-wrap leading-relaxed">{problem.description}</p>

          {history.length > 0 && (
            <section className="mt-8">
              <h2 className="font-display text-lg font-bold">Your submissions</h2>
              <ul className="mt-3 divide-y divide-line rounded-2xl border border-line bg-paper text-sm">
                {history.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 p-3">
                    <div className="min-w-0">
                      <p className="font-medium">
                        {VERDICT[s.verdict]?.label || s.verdict}{' '}
                        <span className="font-normal text-muted">
                          ({s.passedCount}/{s.totalCount})
                        </span>
                      </p>
                      <p className="text-xs text-muted">
                        {s.language}, {formatDate(s.createdAt)}
                        {s.runtimeMs != null && `, ${s.runtimeMs} ms`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => loadSubmission(s)}
                      className="shrink-0 rounded-lg border border-line px-3 py-1.5 font-semibold transition hover:border-ink"
                    >
                      Load code
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* ===== Right: editor ===== */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              {LANGS.map((l) => (
                <button
                  key={l.value}
                  type="button"
                  onClick={() => setLanguage(l.value)}
                  aria-pressed={language === l.value}
                  className={`rounded-lg border px-3 py-1.5 text-sm font-semibold transition ${
                    language === l.value ? 'border-ink bg-ink text-white' : 'border-line bg-paper hover:border-ink'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => execute('run')}
                disabled={busy !== null}
                className="rounded-lg border border-line bg-paper px-4 py-1.5 text-sm font-semibold transition hover:border-ink disabled:opacity-60"
              >
                {busy === 'run' ? 'Running...' : 'Run'}
              </button>
              <button
                type="button"
                onClick={() => execute('submit')}
                disabled={busy !== null}
                className="rounded-lg bg-signal px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-ink disabled:opacity-60"
              >
                {busy === 'submit' ? 'Submitting...' : 'Submit'}
              </button>
            </div>
          </div>

          <div className="mt-3 overflow-hidden rounded-2xl border border-line">
            <Editor
              height="420px"
              language={language}
              theme="light"
              value={codes[language] ?? ''}
              onChange={(value) => setCodes((c) => ({ ...c, [language]: value ?? '' }))}
              loading={<div className="p-4 text-sm text-muted">Loading editor...</div>}
              options={{
                minimap: { enabled: false },
                fontSize: 14,
                tabSize: 4,
                scrollBeyondLastLine: false,
                automaticLayout: true,
              }}
            />
          </div>
          <p className="mt-2 text-xs text-muted">
            Run tests the sample cases. Submit also runs hidden cases and saves your result.
          </p>

          {busy && (
            <p role="status" className="mt-3 text-sm text-muted">
              Running your code. This can take up to 30 seconds.
            </p>
          )}
          {error && (
            <p role="alert" className="mt-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </p>
          )}

          {outcome && (
            <section className="mt-4">
              <div className={`rounded-xl px-4 py-3 ${v ? v.cls : 'bg-chalk'}`}>
                <p className="font-display text-lg font-bold">{v ? v.label : outcome.verdict}</p>
                {outcome.submission && (
                  <p className="text-sm">
                    {outcome.submission.passedCount} of {outcome.submission.totalCount} tests passed
                    {outcome.submission.runtimeMs != null && `, ${outcome.submission.runtimeMs} ms`}
                  </p>
                )}
              </div>

              <ul className="mt-3 space-y-3">
                {outcome.results.map((r, i) => (
                  <li key={i} className="rounded-xl border border-line bg-paper p-3 text-sm">
                    <p className="font-semibold">
                      {r.hidden ? `Hidden test ${i + 1}` : `Test ${i + 1}`}:{' '}
                      {r.passed ? 'Passed' : 'Failed'}
                    </p>
                    {!r.hidden && (
                      <div className="mt-2 space-y-2">
                        <Block label="Input" text={r.input} />
                        <Block label="Expected" text={r.expected} />
                        <Block label="Your output" text={r.output} />
                        {r.error && <Block label="Error" text={r.error} />}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}