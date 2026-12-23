// Prints what each question says aloud, as JSON {clipName: text}, using the same code as the site.
// Usage: node tools/quiz_lines.js [1上-L04 ...]   (no argument = every lesson)
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
global.window = {}; global.localStorage = { getItem: () => null, setItem() {} };
new Function(fs.readFileSync(path.join(root, 'quiz-view/quiz-view.js'), 'utf8'))();
const want = process.argv.slice(2), dir = path.join(root, 'data/quiz'), out = {};
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort()) {
  if (want.length && !want.includes(f.replace('.json', ''))) continue;
  for (const q of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).questions)
    for (const [part, text] of Object.entries(window.QuizView.lines(q))) out[window.QuizView.clipName(q.id, part)] = text;
}
console.log(JSON.stringify(out));
