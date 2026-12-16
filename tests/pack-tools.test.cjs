// My First Human — pack-tools tests (node tests/pack-tools.test.cjs)
'use strict';
const fs = require('fs');
const path = require('path');
const tools = require('../locales/pack-tools.js');
const root = path.join(__dirname, '..');
const fa = JSON.parse(fs.readFileSync(path.join(root, 'locales/fa.json'), 'utf8'));
const en = JSON.parse(fs.readFileSync(path.join(root, 'locales/en.json'), 'utf8'));

let fails = 0;
function check(name, cond) {
  console.log((cond ? 'ok - ' : 'FAIL - ') + name);
  if (!cond) fails++;
}

// 1. full packs validate clean
check('fa validates', tools.validatePack(fa, en).ok);
check('en validates', tools.validatePack(en, en).ok);

// 2. partial pack: missing keys reported, still ok, English fallback on merge
const partial = { meta: { code: 'tr', name: 'Türkçe', dir: 'ltr' }, ui: { title: 'İlk İnsanım' } };
const res = tools.validatePack(partial, en);
check('partial pack ok with missing', res.ok && res.missing.length > 0);
const merged = tools.mergePack(partial, en);
check('translated title kept', merged.ui.title === 'İlk İnsanım');
check('missing ui falls back to English', merged.ui.planTitle === en.ui.planTitle);
check('missing plan falls back to English', merged.plan.length === 7 && merged.plan[0].title === en.plan[0].title);
check('missing rules fall back to English', merged.rules.length === 5 && merged.rules[0] === en.rules[0]);

// 3. safety stays English until second-person review
const unreviewed = JSON.parse(JSON.stringify(partial));
unreviewed.safety = { noSpam: 'spam yok' };
check('unreviewed safety held in English',
  tools.mergePack(unreviewed, en).safety.noSpam === en.safety.noSpam);
const reviewed = JSON.parse(JSON.stringify(unreviewed));
reviewed.meta.safetyReviewed = true;
check('reviewed safety applied',
  tools.mergePack(reviewed, en).safety.noSpam === 'spam yok');

// 4. bad packs rejected
check('bad code rejected', !tools.validatePack({ meta: { code: '!!', name: 'x', dir: 'ltr' } }, en).ok);
check('bad dir rejected', !tools.validatePack({ meta: { code: 'tr', name: 'x', dir: 'up' } }, en).ok);
check('non-string ui rejected',
  !tools.validatePack({ meta: { code: 'tr', name: 'x', dir: 'ltr' }, ui: { title: 5 } }, en).ok);
check('non-object rejected', !tools.validatePack('nope', en).ok);
check('non-string rule rejected',
  !tools.validatePack({ meta: { code: 'tr', name: 'x', dir: 'ltr' }, rules: [5] }, en).ok);

// 5. blank template: strings blank, ids/icons/correct kept
const t = tools.blankTemplate(en);
check('template meta blank', t.meta.code === 'xx' && !t.meta.safetyReviewed);
check('template strings blank', t.ui.title === '' && t.safety.noSpam === '' && t.rules[0] === '');
check('template keeps plan ids/icons', t.plan[0].id === 'd1' && t.plan[0].icon === en.plan[0].icon);
check('template keeps quiz correct', t.quiz[0].correct === en.quiz[0].correct);

// 6. escapeHtml neutralizes markup but keeps code/b
check('escapeHtml blocks script',
  tools.escapeHtml('<script>alert(1)</script>').indexOf('<script>') === -1);
check('escapeHtml keeps b', tools.escapeHtml('<b>x</b>') === '<b>x</b>');

// 7. script placeholders present in both languages
check('fa scripts have placeholders', fa.scripts.every(s => s.body.includes('{project}')));
check('en scripts have placeholders', en.scripts.every(s => s.body.includes('{project}')));

console.log(fails ? '\nFAIL: ' + fails : '\nALL PACK TESTS PASS');
process.exit(fails ? 1 : 0);
