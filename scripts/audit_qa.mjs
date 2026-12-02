import fs from 'node:fs';
import path from 'node:path';

const dir = 'src/data/books';
let bad = 0;
let total = 0;
const forbidden = [
  'what key instruction',
  'opening statement or setting',
  'what principal theme',
  '()',
  'it records:',
  'what did god say',
  'what did jesus say'
];

for (const b of fs.readdirSync(dir)) {
  const cqa = JSON.parse(fs.readFileSync(path.join(dir, b, 'chapter_qa.json'), 'utf8'));
  for (const [ch, qs] of Object.entries(cqa.chapters)) {
    if (qs.length !== 5) {
      bad++;
      console.log('BAD LEN CQA', b, ch, qs.length);
    }
    for (const q of qs) {
      total++;
      const txt = `${q.question} ${q.correctAnswer}`.toLowerCase();
      if (
        !q.options ||
        q.options.length !== 4 ||
        new Set(q.options).size !== 4 ||
        q.options[q.correctAnswerIndex] !== q.correctAnswer ||
        forbidden.some((p) => txt.includes(p))
      ) {
        bad++;
        console.log('BAD CQA', b, ch, q.id, q.question);
      }
    }
  }

  const bqa = JSON.parse(fs.readFileSync(path.join(dir, b, 'book_qa.json'), 'utf8'));
  if (bqa.questions.length !== 50) {
    bad++;
    console.log('BAD LEN BQA', b, bqa.questions.length);
  }
  for (const q of bqa.questions) {
    total++;
    const txt = `${q.question} ${q.correctAnswer}`.toLowerCase();
    if (
      !q.options ||
      q.options.length !== 4 ||
      new Set(q.options).size !== 4 ||
      q.options[q.correctAnswerIndex] !== q.correctAnswer ||
      forbidden.some((p) => txt.includes(p))
    ) {
      bad++;
      console.log('BAD BQA', b, q.id, q.question);
    }
  }
}

console.log({ totalChecked: total, badCount: bad });
if (bad > 0) process.exit(1);
