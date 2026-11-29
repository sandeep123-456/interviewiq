// Coding problems database me daalta hai. Dobara chalane par bhi safe (slug se update hota hai).
// Chalao (server folder me):  node scripts/seed-problems.js
require('dotenv').config();
const prisma = require('../src/lib/prisma');
const { problems, starterCode } = require('../prisma/problems');

async function main() {
  for (const p of problems) {
    // Expected output hamare reference solution se nikalta hai
    const tests = [
      ...p.samples.map((input) => ({ input, isHidden: false })),
      ...p.hidden.map((input) => ({ input, isHidden: true })),
    ].map((t) => ({ ...t, expectedOutput: p.solve(t.input) }));

    const data = {
      title: p.title,
      description: p.description,
      difficulty: p.difficulty,
      topic: p.topic,
      starterCode,
    };

    await prisma.$transaction(async (tx) => {
      const problem = await tx.codingProblem.upsert({
        where: { slug: p.slug },
        create: { slug: p.slug, ...data },
        update: data,
      });
      await tx.testCase.deleteMany({ where: { problemId: problem.id } });
            await tx.testCase.createMany({
        data: tests.map((t) => ({ problemId: problem.id, ...t })),
      });
    }, { timeout: 30000, maxWait: 15000 });
    console.log(`${p.title}: ${tests.length} tests`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());