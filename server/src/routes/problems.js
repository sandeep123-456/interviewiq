// Coding problems:
//   GET  /api/problems                  -> list (solved ya nahi ke saath)
//   GET  /api/problems/:slug            -> ek problem + sample tests (hidden tests nahi)
//   POST /api/problems/:slug/run        -> sirf sample tests chalao, kuch save nahi hota
//   POST /api/problems/:slug/submit     -> saare tests chalao, result save hota hai
//   GET  /api/problems/:slug/submissions -> meri purani submissions
const express = require('express');
const { z } = require('zod');

const prisma = require('../lib/prisma');
const { requireAuth } = require('../middleware/auth');
const { runTests, toVerdict } = require('../services/judge0');
const { reviewCode } = require('../services/codeReview');

const router = express.Router();
router.use(requireAuth);

const runSchema = z.object({
  language: z.enum(['java', 'python', 'javascript']),
  code: z.string().min(1, 'Write some code first').max(20000, 'Code is too long'),
});

// Free plan ke requests bachane ke liye: ek user 4 second me ek hi baar run kar sakta hai.
// (Memory me hai, server restart par saaf ho jata hai. Chhote project ke liye theek.)
const lastRun = new Map();
const COOLDOWN_MS = 4000;
function tooSoon(userId) {
  const now = Date.now();
  if (now - (lastRun.get(userId) || 0) < COOLDOWN_MS) return true;
  lastRun.set(userId, now);
  return false;
}

const clip = (s, n) => (s.length > n ? s.slice(0, n) + '...' : s);

// GET /api/problems
router.get('/', async (req, res, next) => {
  try {
    const [problems, accepted] = await Promise.all([
      prisma.codingProblem.findMany({
        orderBy: [{ difficulty: 'asc' }, { title: 'asc' }],
        select: { id: true, slug: true, title: true, difficulty: true, topic: true },
      }),
      prisma.codeSubmission.findMany({
        where: { userId: req.user.userId, verdict: 'ACCEPTED' },
        distinct: ['problemId'],
        select: { problemId: true },
      }),
    ]);
    const solved = new Set(accepted.map((a) => a.problemId));
    res.json({ problems: problems.map((p) => ({ ...p, solved: solved.has(p.id) })) });
  } catch (err) {
    next(err);
  }
});

// GET /api/problems/:slug
router.get('/:slug', async (req, res, next) => {
  try {
    const problem = await prisma.codingProblem.findUnique({
      where: { slug: req.params.slug },
      include: { testCases: { where: { isHidden: false }, select: { input: true, expectedOutput: true } } },
    });
    if (!problem) return res.status(404).json({ error: 'Problem not found' });

    res.json({
      problem: {
        id: problem.id,
        slug: problem.slug,
        title: problem.title,
        description: problem.description,
        difficulty: problem.difficulty,
        topic: problem.topic,
        starterCode: problem.starterCode,
        samples: problem.testCases, // hidden tests kabhi bahar nahi jaate
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/problems/:slug/run  (sirf sample tests, save nahi)
router.post('/:slug/run', async (req, res, next) => {
  try {
    const parsed = runSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
    if (tooSoon(req.user.userId)) {
      return res.status(429).json({ error: 'Wait a few seconds before running again.' });
    }

    const problem = await prisma.codingProblem.findUnique({
      where: { slug: req.params.slug },
      include: { testCases: { where: { isHidden: false } } },
    });
    if (!problem) return res.status(404).json({ error: 'Problem not found' });

    const results = await runTests({
      language: parsed.data.language,
      code: parsed.data.code,
      tests: problem.testCases,
    });

    res.json({
      verdict: toVerdict(results),
      results: results.map((r, i) => ({
        input: problem.testCases[i].input,
        expected: problem.testCases[i].expectedOutput,
        output: clip(r.stdout, 1000),
        error: clip(r.compileOutput || r.stderr, 1500),
        passed: r.passed,
        timeMs: r.timeMs,
      })),
    });
  } catch (err) {
    if (err.code === 'RUNNER_UNAVAILABLE') return res.status(503).json({ error: err.message });
    next(err);
  }
});

// POST /api/problems/:slug/submit  (saare tests, save hota hai)
router.post('/:slug/submit', async (req, res, next) => {
  try {
    const parsed = runSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
    if (tooSoon(req.user.userId)) {
      return res.status(429).json({ error: 'Wait a few seconds before submitting again.' });
    }

    const problem = await prisma.codingProblem.findUnique({
      where: { slug: req.params.slug },
      include: { testCases: { orderBy: { id: 'asc' } } },
    });
    if (!problem) return res.status(404).json({ error: 'Problem not found' });

    // Sample tests pehle, phir hidden: user ko pehle fail hone wala test dikhane me aasani
    const tests = [...problem.testCases].sort((a, b) => Number(a.isHidden) - Number(b.isHidden));

    const results = await runTests({
      language: parsed.data.language,
      code: parsed.data.code,
      tests,
    });
    const verdict = toVerdict(results);
    const passedCount = results.filter((r) => r.passed).length;
    const runtimeMs = Math.max(0, ...results.map((r) => r.timeMs));

    const submission = await prisma.codeSubmission.create({
      data: {
        userId: req.user.userId,
        problemId: problem.id,
        language: parsed.data.language,
        code: parsed.data.code,
        verdict,
        passedCount,
        totalCount: tests.length,
        runtimeMs,
      },
    });

    // Sample test ka poora detail, hidden ka sirf pass/fail (input/answer nahi dikhate)
    res.status(201).json({
      submission: {
        id: submission.id,
        verdict,
        passedCount,
        totalCount: tests.length,
        runtimeMs,
      },
      results: results.map((r, i) =>
        tests[i].isHidden
          ? { hidden: true, passed: r.passed }
          : {
              hidden: false,
              input: tests[i].input,
              expected: tests[i].expectedOutput,
              output: clip(r.stdout, 1000),
              error: clip(r.compileOutput || r.stderr, 1500),
              passed: r.passed,
              timeMs: r.timeMs,
            }
      ),
    });
  } catch (err) {
    if (err.code === 'RUNNER_UNAVAILABLE') return res.status(503).json({ error: err.message });
    next(err);
  }
});
// POST /api/problems/:slug/review  ->  AI code judge karta hai (code run nahi hota)
router.post('/:slug/review', async (req, res, next) => {
  try {
    const parsed = runSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
    if (tooSoon(req.user.userId)) {
      return res.status(429).json({ error: 'Wait a few seconds before submitting again.' });
    }

    const problem = await prisma.codingProblem.findUnique({
      where: { slug: req.params.slug },
      include: { testCases: { where: { isHidden: false } } },
    });
    if (!problem) return res.status(404).json({ error: 'Problem not found' });

    let review;
    try {
      review = await reviewCode({
        problem,
        language: parsed.data.language,
        code: parsed.data.code,
        samples: problem.testCases,
      });
    } catch {
      // AI fail hua: user ko saaf message, aur kuch save nahi hota
      return res.status(503).json({ error: 'AI review is not available right now. Try again in a minute.' });
    }

    const verdict = review.verdict === 'LIKELY_CORRECT' ? 'ACCEPTED' : 'WRONG_ANSWER';
    const submission = await prisma.codeSubmission.create({
      data: {
        userId: req.user.userId,
        problemId: problem.id,
        language: parsed.data.language,
        code: parsed.data.code,
        verdict,
        passedCount: 0,
        totalCount: 0, // test nahi chale, isliye 0
        aiReview: review,
      },
    });

    res.status(201).json({ submission: { id: submission.id, verdict }, review });
  } catch (err) {
    next(err);
  }
});

// GET /api/problems/:slug/submissions
router.get('/:slug/submissions', async (req, res, next) => {
  try {
    const problem = await prisma.codingProblem.findUnique({ where: { slug: req.params.slug } });
    if (!problem) return res.status(404).json({ error: 'Problem not found' });

    const submissions = await prisma.codeSubmission.findMany({
      where: { userId: req.user.userId, problemId: problem.id }, // sirf apni
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: {
        id: true,
        language: true,
        code: true,
        verdict: true,
        passedCount: true,
        totalCount: true,
        runtimeMs: true,
        createdAt: true,
      },
    });
    res.json({ submissions });
  } catch (err) {
    next(err);
  }
});

module.exports = router;