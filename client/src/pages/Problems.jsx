import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';

const LEVEL = {
  EASY: { label: 'Easy', cls: 'bg-mint/25' },
  MEDIUM: { label: 'Medium', cls: 'bg-marigold/25' },
  HARD: { label: 'Hard', cls: 'bg-coral/20' },
};
const ORDER = { EASY: 0, MEDIUM: 1, HARD: 2 };

export default function Problems() {
  const [problems, setProblems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/problems')
      .then((d) => setProblems([...d.problems].sort((a, b) => ORDER[a.difficulty] - ORDER[b.difficulty])))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="px-4 py-24 text-center text-muted">Loading...</div>;
  if (error) return <div className="px-4 py-24 text-center text-red-700">{error}</div>;

  const solvedCount = problems.filter((p) => p.solved).length;

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="font-display text-3xl font-bold tracking-tight">Coding practice</h1>
      <p className="mt-2 text-muted">
        Write code in Python, JavaScript or Java and run it against real test cases.
        {problems.length > 0 && ` You have solved ${solvedCount} of ${problems.length}.`}
      </p>

      {problems.length === 0 ? (
        <p className="mt-10 rounded-2xl border border-line bg-paper p-8 text-center text-muted">
          No problems yet.
        </p>
      ) : (
        <ul className="mt-8 divide-y divide-line rounded-2xl border border-line bg-paper">
          {problems.map((p) => (
            <li key={p.id}>
              <Link
                to={`/problems/${p.slug}`}
                className="flex items-center justify-between gap-4 p-4 transition hover:bg-chalk"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{p.title}</p>
                  <p className="mt-0.5 text-sm text-muted">{p.topic}</p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  {p.solved && <span className="text-sm font-semibold">Solved</span>}
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${LEVEL[p.difficulty].cls}`}>
                    {LEVEL[p.difficulty].label}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}