// Clues that change every time you play.
const pick = (r, a) => a[Math.floor(r() * a.length)], shuffle = (r, a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const WORDS = [
  [['SNOOZE', 'nine more minutes'], ['ROAST', 'Sunday lunch, with gravy'], ['STONE', 'a small rock'], ['ZEROS', 'a million has six'], ['TREES', 'a forest is full of them'], ['NOTES', 'you revise from these']], // eight toy blocks
  [['PENALTY', 'twelve yards, one kick'], ['GALAXY', 'the Milky Way is one'], ['PYTHON', 'a snake that writes code'], ['KEBAB', 'late-night food on a stick'], ['HOLIDAY', 'no school at all'], ['WIZARD', 'pointy hat, long beard'], ['JUNGLE', 'hot, wet and full of parrots'], ['VOLCANO', 'you made one erupt in level 4']], // full keyboard
];
export function spellings(r, k) { const [w, clue] = pick(r, WORDS[k]), pads = k ? [...'QWERTYUIOPASDFGHJKLZXCVBNM'] : shuffle(r, [...'SNOZERAT']); return { pads, seq: [...w].map(c => pads.indexOf(c)), clue }; }
export function phone(r) { const d = Array.from({ length: 6 }, () => Math.floor(r() * 10)), s = '123456789*0#'; return { seq: d.map(x => s.indexOf(String(x))), a: d.slice(0, 3).join(' '), b: d.slice(3).join(' ') }; }
export function oven(r) { const t = 150 + Math.floor(r() * 8) * 10, m = 12 + Math.floor(r() * 38), s = '1234567890'; return { seq: [...`${t}${m}`].map(c => s.indexOf(c)), clue: 'Degrees first, then minutes', lines: [`Bake at ${t} degrees`, `for ${m} minutes`] }; }
const TEAM = [['goalkeeper', 1], ['right back', 2], ['left back', 3], ['right winger', 7], ['box-to-box midfielder', 8], ['striker', 9], ['playmaker', 10], ['left winger', 11]];
export function shirts(r) { const t = shuffle(r, TEAM).slice(0, 4); return { seq: t.map(x => x[1] - 1), lines: t.map(x => x[0]) }; }
const EL = [[['Ba', 'Co', 'N'], 'goes with eggs'], [['S', 'N', 'O', 'W'], 'white and falls in winter'], [['C', 'O', 'I', 'N'], 'heads or tails'], [['Ge', 'Ni', 'U', 'S'], 'a very clever person'], [['P', 'I', 'Ra', 'Te'], 'sails, steals and says arrr'], [['F', 'I', 'N', 'Al', 'S'], 'you win the cup in one of these'], [['Ca', 'Ti', 'O', 'N'], 'an ion with a positive charge']];
export function elements(r) { const [w, clue] = pick(r, EL), all = [...new Set(EL.flatMap(e => e[0]))], rest = shuffle(r, all.filter(x => !w.includes(x))), pads = shuffle(r, [...w, ...rest.slice(0, 10 - w.length)]); return { pads, seq: w.map(x => pads.indexOf(x)), clue }; }
const TUNES = [['Ode to Joy', 'E E F G G F E D'], ['Twinkle, Twinkle', 'C C G G A A G'], ['Mary had a little lamb', 'E D C D E E E'], ['Frère Jacques', 'C D E C C D E C'], ['Au clair de la lune', 'C C C D E D']];
export function tunes(r) { const [n, s] = pick(r, TUNES); return { name: n, notes: s, seq: s.split(' ').map(c => 'CDEFGAB'.indexOf(c)) }; }
