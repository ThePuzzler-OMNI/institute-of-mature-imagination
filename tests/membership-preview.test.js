const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const auth = require('../js/omni-kingdom-auth.js');

const ROOT = path.join(__dirname, '..');
const HUB = 'https://onemissionnetworkandinstitute.org';
const USAGE = HUB + '/profile.html#my-usage';

function walk(dir, acc, pred) {
  for (const name of fs.readdirSync(dir)) {
    if (name === 'node_modules' || name === '.git') continue;
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) walk(full, acc, pred);
    else if (pred(name, full)) acc.push(full);
  }
  return acc;
}

function memoryStorage(initial) {
  const map = Object.assign({}, initial || {});
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(map, key) ? map[key] : null;
    },
    setItem(key, value) {
      map[key] = String(value);
    },
    removeItem(key) {
      delete map[key];
    },
  };
}

test('hub usage URL follows the existing profile.html convention', () => {
  assert.equal(auth.PROFILE_URL, HUB + '/profile.html');
  assert.equal(auth.USAGE_URL, USAGE);
  assert.equal(auth.PREVIEW_FLAG, 'OMNI_MEMBERSHIP_PREVIEW');
});

test('flag stays off by default and on production hosts', () => {
  const storage = memoryStorage({ OMNI_MEMBERSHIP_PREVIEW: '1' });
  assert.equal(auth.membershipPreviewEnabled({ hostname: 'localhost', search: '' }, null), false);
  assert.equal(
    auth.membershipPreviewEnabled({ hostname: 'instituteofmatureimagination.org', search: '?OMNI_MEMBERSHIP_PREVIEW=1' }, storage),
    false
  );
  assert.equal(
    auth.membershipPreviewEnabled(
      { hostname: 'www.instituteofmatureimagination.org', search: '?OMNI_MEMBERSHIP_PREVIEW=1' },
      storage
    ),
    false
  );
  assert.equal(
    auth.membershipPreviewEnabled(
      { hostname: 'institute-of-mature-imagination.vercel.app', search: '?OMNI_MEMBERSHIP_PREVIEW=1' },
      storage
    ),
    false
  );
});

test('local review can turn the preview on and off', () => {
  const storage = memoryStorage();
  const local = { hostname: 'localhost', search: '?OMNI_MEMBERSHIP_PREVIEW=1' };
  auth.rememberPreviewFlag(local, storage);
  assert.equal(auth.membershipPreviewEnabled(local, storage), true);
  assert.equal(auth.membershipPreviewEnabled({ hostname: '127.0.0.1', search: '' }, storage), true);

  const off = { hostname: 'localhost', search: '?OMNI_MEMBERSHIP_PREVIEW=0' };
  auth.rememberPreviewFlag(off, storage);
  assert.equal(auth.membershipPreviewEnabled(off, storage), false);
  assert.equal(auth.membershipPreviewEnabled({ hostname: 'localhost', search: '' }, storage), false);
});

test('signed-in members keep profile and Sign out, and My usage appears only when the flag is on', () => {
  const back = 'https://instituteofmatureimagination.org/about';
  const session = { name: 'Ada Lovelace', prov: 'google', exp_local: 1 };

  const signedOut = auth.accountLinks(null, back, true);
  assert.deepEqual(
    signedOut.map((link) => link.text),
    ['Sign in']
  );

  const flagOff = auth.accountLinks(session, back, false);
  assert.deepEqual(
    flagOff.map((link) => link.text),
    ['Ada', 'Sign out']
  );
  assert.equal(flagOff[0].href, HUB + '/profile.html');
  assert.equal(flagOff[1].href, auth.buildHandoffSignout(back));

  const flagOn = auth.accountLinks(session, back, true);
  assert.deepEqual(
    flagOn.map((link) => link.text),
    ['Ada', 'Sign out']
  );
  assert.equal(flagOn[0].href, HUB + '/profile.html');
  assert.equal(flagOn[1].href, auth.buildHandoffSignout(back));
  assert.equal(auth.USAGE_URL, USAGE);
});

test('preview code never writes to the live backend or embeds secrets', () => {
  const authSource = fs.readFileSync(path.join(ROOT, 'js/omni-kingdom-auth.js'), 'utf8');
  const statusSource = fs.readFileSync(path.join(ROOT, 'js/omni-membership-status.js'), 'utf8');
  assert.equal(authSource.includes('/api/membership-preview/me/usage/record'), false);
  assert.equal(statusSource.includes('/api/membership-preview/me/join'), false);
  assert.equal(statusSource.includes('/api/membership-preview/me/usage/record'), false);
  assert.equal(/X-OMNI-Admin-Secret|OMNI_ADMIN_SECRET|sk_live|whsec_/.test(authSource + statusSource), false);
  assert.match(statusSource, /\/api\/membership-preview\/me\/usage/);
  assert.match(authSource, /\/api\/kingdom\/handoff\/member-session/);
});

test('every existing page, video, nav item, and sign-in script is still present', () => {
  const pages = walk(ROOT, [], (name) => name.endsWith('.html')).map((full) => path.relative(ROOT, full)).sort();
  assert.deepEqual(pages, [
    'about.html',
    'index.html',
    'posts.html',
    'tv/2026-11-01/index.html',
    'tv/2026-11-06-hypotheses/index.html',
    'tv/2026-11-07-evening/index.html',
    'tv/2026-11-07-morning/index.html',
    'tv/2026-11-10-roots/index.html',
    'tv/2026-12-12-rome/index.html',
    'tv/2026-12-13-sunday/index.html',
    'tv/2026-12-14-big-day/index.html',
    'tv/2026-12-16-brunch/index.html',
    'tv/2026-12-16-no-rush-hours/index.html',
    'tv/index.html',
    'video-contracts.html',
    'videos.html',
  ]);

  const registry = JSON.parse(fs.readFileSync(path.join(ROOT, 'site-registry.json'), 'utf8'));
  assert.deepEqual(
    registry.chrome.nav.map((item) => item.label),
    ['About', 'Archive', 'Videos', 'OMNI TV', 'Contracts', 'Posts', 'Vision', 'Join']
  );

  const videos = walk(ROOT, [], (name) => name.endsWith('.mp4'))
    .map((full) => path.relative(ROOT, full))
    .sort();
  assert.deepEqual(videos, [
    'tv/2026-11-06-hypotheses/media/episode.mp4',
    'tv/2026-11-07-evening/media/episode.mp4',
    'tv/2026-11-07-morning/media/episode.mp4',
    'tv/2026-11-10-roots/media/episode.mp4',
    'tv/2026-12-12-rome/media/episode.mp4',
    'tv/2026-12-12-rome/media/highlight.mp4',
    'tv/2026-12-13-sunday/media/episode.mp4',
    'tv/2026-12-13-sunday/media/highlight.mp4',
    'tv/2026-12-14-big-day/media/episode.mp4',
    'tv/2026-12-14-big-day/media/highlight.mp4',
    'tv/2026-12-16-brunch/media/episode.mp4',
    'tv/2026-12-16-brunch/media/highlight.mp4',
    'tv/2026-12-16-no-rush-hours/media/episode.mp4',
    'tv/2026-12-16-no-rush-hours/media/highlight.mp4',
  ]);
  const tvIndex = fs.readFileSync(path.join(ROOT, 'tv/index.html'), 'utf8');
  assert.match(tvIndex, /omnitv110430099\.blob\.core\.windows\.net\/omni-tv\/2026-11-01\/episode\.mp4/);

  for (const page of pages) {
    const html = fs.readFileSync(path.join(ROOT, page), 'utf8');
    const covered = html.includes('site-chrome.js') || html.includes('/js/omni-kingdom-auth.js');
    assert.equal(covered, true, page);
  }

  const chrome = fs.readFileSync(path.join(ROOT, 'js/site-chrome.js'), 'utf8');
  assert.match(chrome, /omni-kingdom-auth\.js/);
  assert.match(chrome, /id="omni-kingdom-slot"/);
  assert.match(chrome, /\{ href: 'https:\/\/onemissionnetworkandinstitute.org\/join', label: 'Join'/);
});

test('html page bodies are unchanged from the pre-preview baseline', () => {
  const baselinePath = path.join(ROOT, 'tests/fixtures/pre-preview-html-sha256.json');
  const baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8'));
  for (const [rel, expected] of Object.entries(baseline)) {
    const actual = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, rel))).digest('hex');
    assert.equal(actual, expected, rel);
  }
});
