const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const home = read('apps/web/src/app/page.tsx');
const header = read('apps/web/src/components/PublicHeader.tsx');
const form = read('apps/web/src/components/TrialRegisterForm.tsx');
const trialCss = read('apps/web/src/app/trial.css');
const marketingCss = read('apps/web/src/app/marketing.css');

// Public navigation must land in a real, distinct content section.
for (const section of ['solutions', 'industries', 'pricing', 'resources']) {
  assert.ok(header.includes('#' + section), 'missing navigation link: ' + section);
  assert.equal(home.split('id="' + section + '"').length, 2, 'expected exactly one section: ' + section);
}
assert.match(home, /const trial = '\/start-free\?source=website'/);
assert.match(home, /campaign=homepage-hero/);
assert.match(home, /campaign=industry&industry=/);
assert.match(home, /href=\{trial \+ '&campaign=homepage-bottom'\}/);
assert.match(home, /canonical: 'https:\/\/www\.aardvark-enterprises\.net\/'/);
assert.match(home, /14-day Professional trial/);
assert.match(home, /Example dispatch workspace/);
assert.doesNotMatch(home, /faster dispatch|saved each week|4\.9\/5/);
assert.match(home, /Request pricing/);
assert.match(home, /Request a demo/);
assert.match(marketingCss, /@media\(max-width:900px\)/);
assert.match(marketingCss, /marketing-mobile-nav\{display:flex/);

// Account controls must stay mounted and participate in the final FormData.
assert.match(form, /<div className="trial-step" hidden=\{step !== 'info'\}>/);
assert.doesNotMatch(form, /\{step === 'info' && \(\s*<div className="trial-step"/);
assert.match(form, /if \(step === 'info'\) \{\s*setStep\('company'\);\s*return;/);
assert.match(form, /<button type="submit" className="button button-wide" disabled=\{step !== 'info'\}>/);
for (const key of ['name', 'email', 'password', 'companyName']) {
  assert.ok(form.includes('name="' + key + '"'), 'missing form control: ' + key);
  assert.ok(form.includes("data.get('" + key + "')"), 'missing submitted field: ' + key);
}
assert.match(form, /if \(!data\.get\('name'\) \|\| !data\.get\('email'\) \|\| !data\.get\('password'\)\)/);
assert.match(form, /searchParams\.get\('industry'\)/);
assert.match(form, /searchParams\.get\('source'\)/);
assert.match(form, /searchParams\.get\('campaign'\)/);
assert.match(trialCss, /\.trial-form \.trial-step\[hidden\]\s*\{\s*display: none;/);
console.log('ServicePro marketing and trial source contracts passed.');
