// Frozen Light v2: replace ALL chapter 6 levels with the redesigned snow-block / slow-ice / blizzard / aurora levels (idempotent).
const fs = require('fs'), path = require('path');
const P = path.join(__dirname, 'chapters.json'), CH = JSON.parse(fs.readFileSync(P, 'utf8'));
const levels = require('./levels_ice2.js').map((d) => Object.assign({}, d));
const ch = { id: 'ice', name: 'Frozen Light', sub: 'A snowy arctic world. Snow blocks, slow ice, blizzards and auroras.', dark: false, theme: 'ice', scroll: true, levels };
const k = CH.findIndex((c) => c.id === 'ice'); CH[k] = ch;
fs.writeFileSync(P, JSON.stringify(CH, null, 1));
console.log('chapters:', CH.map((c) => c.name + ' (' + c.levels.length + ')').join(', '));
