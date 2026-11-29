import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import { api } from '../lib/api';
import { BROWSER_LANGUAGES, preloadPython, runInBrowser, sameOutput } from '../lib/runner';

const LANGS = [
  { value: 'python', label: 'Python' },
  { value: 'javascript', label: 'JavaScript' },
  { value: 'java', label: 'Java' },
];

function formatDate(iso) {
  return new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function List({ title, items }) {
  if (!items || items.length === 0) return null;
  return (
    <div className="mt-4">
      <p className="text-sm font-semibold">{title}</p>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
        {items.map((t, i) => (
          <li key={i}>{t}</li>
        ))}
      </ul>
    </div>
  );
}

function Block({ label, text }) {
  return (
    <div>
      <p className="text-xs font-semibold text-muted">{label}</p>
      <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-chalk p-2 text-xs">
        {text || '(empty)'}
      </pre>
    </div>
  );
}

export default function Problem() {
  const { slug } = useParams();

  const [problem, setProblem] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [language, setLanguage] = useState('python');
  const [codes, setCodes] = useState({}); // har language ka apna code
  const [busy, setBusy] = useState(false); // AI review chal raha hai
  const [running, setRunning] = useState(false); // browser me code chal raha hai
  const [review, setReview] = useState(null);
  const [runResults, setRunResults] = useState(null);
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
    setReview(null);
    setRunResults(null);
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

  // Python chuna hai to uska runtime pehle se download kar lo
  useEffect(() => {
    if (language === 'python') preloadPython();
  }, [language]);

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

  const canRun = BROWSER_LANGUAGES.includes(language);
  const working = busy || running;

  // Sample tests browser me chalao (hidden tests yahan nahi aate)
  async function handleRun() {
    setError('');
    setReview(null);
    setRunResults(null);
    setRunning(true);
    try {
      const results = [];
      for (const s of problem.samples) {
        const r = await runInBrowser(language, codes[language] || '', s.input);
        results.push({
          input: s.input,
          expected: s.expectedOutput,
          output: r.stdout,
          error: r.timedOut ? 'Time limit: your code ran for more than 5 seconds.' : r.stderr,
          passed: !r.timedOut && sameOutput(r.stdout, s.expectedOutput),
        });
        if (r.timedOut) break; // ek test me atak gaya to baaki me bhi atkega
      }
      setRunResults(results);
    } catch (err) {
      setError(err.message);
    } finally {
      setRunning(false);
    }
  }

  async function handleReview() {
    setError('');
    setReview(null);
    setRunResults(null);
    setBusy(true);
    try {
      const data = await api(`/problems/${slug}/review`, {
        method: 'POST',
        body: { language, code: codes[language] || '' },
      });
      setReview(data.review);
      loadHistory();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function loadSubmission(s) {
    setLanguage(s.language);
    setCodes((c) => ({ ...c, [s.language]: s.code }));
  }

  const good = review?.verdict === 'LIKELY_CORRECT';
  const passedRuns = runResults ? runResults.filter((r) => r.passed).length : 0;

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
              <h2 className="font-display text-lg font-bold">Your reviews</h2>
              <ul className="mt-3 divide-y divide-line rounded-2xl border border-line bg-paper text-sm">
                {history.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 p-3">
                    <div className="min-w-0">
                      <p className="font-medium">
                        {s.verdict === 'ACCEPTED' ? 'Looks correct' : 'Needs work'}
                      </p>
                      <p className="text-xs text-muted">
                        {s.language}, {formatDate(s.createdAt)}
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
                onClick={handleRun}
                disabled={working || !canRun}
                title={canRun ? 'Run the sample tests in your browser' : 'Java cannot run in the browser. Use Review my code.'}
                className="rounded-lg border border-line bg-paper px-4 py-1.5 text-sm font-semibold transition hover:border-ink disabled:opacity-50"
              >
                {running ? 'Running...' : 'Run'}
              </button>
              <button
                type="button"
                onClick={handleReview}
                disabled={working}
                className="rounded-lg bg-signal px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-ink disabled:opacity-60"
              >
                {busy ? 'Reviewing...' : 'Review my code'}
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
            Run tests the sample cases in your browser (Python and JavaScript). Review my code asks the AI,
            and works for Java too.
          </p>

          {running && (
            <p role="status" className="mt-3 text-sm text-muted">
              {language === 'python'
                ? 'Running. The first Python run loads it in your browser (about 10 MB), so give it a few seconds.'
                : 'Running your code...'}
            </p>
          )}
          {busy && (
            <p role="status" className="mt-3 text-sm text-muted">
              The AI is reading your code. This can take up to a minute.
            </p>
          )}
          {error && (
            <p role="alert" className="mt-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </p>
          )}

          {runResults && (
            <section className="mt-4">
              <div
                className={`rounded-xl px-4 py-3 ${
                  passedRuns === runResults.length ? 'bg-mint/25' : 'bg-coral/20'
                }`}
              >
                <p className="font-display text-lg font-bold">
                  {passedRuns} of {problem.samples.length} sample tests passed
                </p>
                <p className="text-sm">Hidden cases are not checked here. Use Review my code for a full check.</p>
              </div>
              <ul className="mt-3 space-y-3">
                {runResults.map((r, i) => (
                  <li key={i} className="rounded-xl border border-line bg-paper p-3 text-sm">
                    <p className="font-semibold">
                      Test {i + 1}: {r.passed ? 'Passed' : 'Failed'}
                    </p>
                    <div className="mt-2 space-y-2">
                      <Block label="Input" text={r.input} />
                      <Block label="Expected" text={r.expected} />
                      <Block label="Your output" text={r.output} />
                      {r.error && <Block label="Error" text={r.error} />}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {review && (
            <section className="mt-4 rounded-2xl border border-line bg-paper p-4">
              <div className={`rounded-xl px-4 py-3 ${good ? 'bg-mint/25' : 'bg-coral/20'}`}>
                <p className="font-display text-lg font-bold">{good ? 'Looks correct' : 'Needs work'}</p>
                <p className="text-sm">{review.summary}</p>
              </div>

              <div className="mt-3 flex flex-wrap gap-2 text-sm">
                <span className="rounded-full bg-chalk px-3 py-1">Time: {review.timeComplexity}</span>
                <span className="rounded-full bg-chalk px-3 py-1">Space: {review.spaceComplexity}</span>
              </div>

              <List title="Bugs" items={review.bugs} />
              <List title="Edge cases to check" items={review.edgeCases} />
              <List title="Suggestions" items={review.suggestions} />

              <p className="mt-4 text-xs text-muted">
                This is an AI review. Your code was not run, so the AI can be wrong. Test it yourself too.
              </p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}