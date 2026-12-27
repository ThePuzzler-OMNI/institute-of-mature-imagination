const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const auth = require('../js/omni-kingdom-auth.js');

const ROOT = path.join(__dirname, '..');
const HUB = 'https://onemissionnetworkandinstitute.org';

function walkHtml(dir, acc) {
  for (const name of fs.readdirSync(dir)) {
    if (name === 'node_modules' || name === '.git') continue;
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) walkHtml(full, acc);
    else if (name.endsWith('.html')) acc.push(full);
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
    dump() {
      return map;
    },
  };
}

function h(tag, props, children) {
  const node = {
    tagName: String(tag).toUpperCase(),
    id: (props && props.id) || '',
    className: (props && props.className) || '',
    childNodes: children || [],
    parentElement: null,
  };
  node.classList = {
    contains(token) {
      return node.className.split(/\s+/).indexOf(token) !== -1;
    },
  };
  node.childNodes.forEach((child) => {
    child.parentElement = node;
  });
  return node;
}

function createDoc(root) {
  function walk(node, visit) {
    visit(node);
    (node.childNodes || []).forEach((child) => walk(child, visit));
  }
  function matches(node, sel) {
    if (sel.charAt(0) === '#') return node.id === sel.slice(1);
    if (sel.charAt(0) === '.') return node.classList.contains(sel.slice(1));
    return String(node.tagName || '').toLowerCase() === sel.toLowerCase();
  }
  function queryAll(selector) {
    const sels = selector.split(',').map((part) => part.trim());
    const out = [];
    walk(root, (node) => {
      if (node === root) return;
      for (let i = 0; i < sels.length; i++) {
        if (matches(node, sels[i])) {
          out.push(node);
          break;
        }
      }
    });
    return out;
  }
  root.querySelector = (selector) => queryAll(selector)[0] || null;
  root.querySelectorAll = (selector) => queryAll(selector);
  root.getElementById = (id) => {
    let found = null;
    walk(root, (node) => {
      if (node.id === id) found = node;
    });
    return found;
  };
  return root;
}

test('return URL drops the hash and handoff links use the hub contract', () => {
  const loc = {
    origin: 'https://www.instituteofmatureimagination.org',
    pathname: '/tv/2026-11-10-roots',
    search: '?q=a b',
    hash: '#omni_handoff=secret',
  };
  const back = auth.buildReturnUrl(loc);
  assert.equal(back, 'https://www.instituteofmatureimagination.org/tv/2026-11-10-roots?q=a b');
  assert.equal(back.includes('#'), false);
  assert.equal(
    auth.buildHandoffStart(back),
    HUB + '/api/kingdom/handoff/start?return=' + encodeURIComponent(back)
  );
  assert.equal(
    auth.buildHandoffSignout(back),
    HUB + '/api/kingdom/handoff/signout?return=' + encodeURIComponent(back)
  );
});

test('account labels are exactly Sign in and Sign out', () => {
  const back = 'https://instituteofmatureimagination.org/about';
  const signedOut = auth.accountLinks(null, back);
  assert.deepEqual(
    signedOut.map((link) => link.text),
    ['Sign in']
  );
  assert.equal(signedOut[0].href, auth.buildHandoffStart(back));

  const signedIn = auth.accountLinks({ name: 'Tim Puzzler', prov: 'google', exp_local: 1 }, back);
  assert.deepEqual(
    signedIn.map((link) => link.text),
    ['Tim', 'Sign out']
  );
  assert.equal(signedIn[0].href, HUB + '/profile.html');
  assert.equal(signedIn[1].href, auth.buildHandoffSignout(back));
  assert.equal(auth.firstName('ada@example.com'), 'ada');
  assert.equal(auth.firstName('ChristopherAlexanderTheLong'), 'ChristopherAlexan\u2026');
});

test('local session lasts 14 days and expires closed', () => {
  assert.equal(auth.SESSION_KEY, 'omni_kingdom_session');
  assert.equal(auth.SESSION_MS, 14 * 24 * 60 * 60 * 1000);
  const now = 1_700_000_000_000;
  const storage = memoryStorage();
  const session = auth.sessionFromVerify(
    true,
    { ok: true, name: 'Tim', prov: 'aad', exp: now + 5000 },
    now
  );
  assert.equal(session.exp_local, now + auth.SESSION_MS);
  assert.equal(session.name, 'Tim');
  storage.setItem(auth.SESSION_KEY, JSON.stringify(session));
  assert.equal(auth.readSession(storage, now + auth.SESSION_MS - 1).name, 'Tim');
  assert.equal(auth.readSession(storage, now + auth.SESSION_MS), null);
  assert.equal(storage.getItem(auth.SESSION_KEY), null);
  assert.equal(auth.sessionFromVerify(false, { ok: false }, now), null);
  assert.equal(auth.sessionFromVerify(true, { ok: true }, now), null);
});

test('handoff hash keeps a plus in the token and strips it after verify', async () => {
  const loc = {
    origin: 'https://www.instituteofmatureimagination.org',
    pathname: '/tv',
    search: '',
    hash: '#omni_handoff=abc+def%2Bxyz&chapter=1',
  };
  assert.equal(auth.hashParams(loc.hash).token, 'abc+def+xyz');
  const storage = memoryStorage();
  const calls = [];
  const history = [];
  const env = {
    location: loc,
    history: {
      replaceState(_state, _title, url) {
        history.push(url);
      },
    },
    localStorage: storage,
    fetch(url, opts) {
      calls.push({ url, opts });
      return Promise.resolve({
        ok: true,
        json() {
          return Promise.resolve({ ok: true, name: 'Ada Lovelace', prov: 'google', exp: 1 });
        },
      });
    },
  };
  const ok = await auth.consumeHandoff(env);
  assert.equal(ok, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, HUB + '/api/kingdom/handoff/verify');
  assert.equal(calls[0].opts.method, 'POST');
  assert.equal(calls[0].opts.credentials, 'omit');
  assert.equal(calls[0].opts.headers['Content-Type'], 'text/plain');
  assert.equal(calls[0].opts.headers.Accept, 'application/json');
  assert.deepEqual(JSON.parse(calls[0].opts.body), { token: 'abc+def+xyz' });
  assert.equal(history[0], '/tv#chapter=1');
  const saved = JSON.parse(storage.getItem(auth.SESSION_KEY));
  assert.equal(saved.name, 'Ada Lovelace');
  assert.equal(saved.prov, 'google');
  assert.equal(saved.exp_local - Date.now() > auth.SESSION_MS - 5000, true);
});

test('verify failure and an unreachable hub still leave Sign in available', async () => {
  async function run(fetchImpl) {
    const storage = memoryStorage({
      [auth.SESSION_KEY]: JSON.stringify({ name: 'Kept', prov: 'x', exp_local: Date.now() + 60_000 }),
    });
    const history = [];
    const env = {
      location: { pathname: '/about', search: '', hash: '#omni_handoff_error=not_configured' },
      history: {
        replaceState(_s, _t, url) {
          history.push(url);
        },
      },
      localStorage: storage,
      fetch: fetchImpl,
    };
    const ok = await auth.consumeHandoff(env);
    return { ok, history, storage };
  }

  const errorOnly = await run(() => {
    throw new Error('fetch should not run');
  });
  assert.equal(errorOnly.ok, false);
  assert.deepEqual(errorOnly.history, ['/about']);
  assert.equal(JSON.parse(errorOnly.storage.getItem(auth.SESSION_KEY)).name, 'Kept');

  const denied = await auth.consumeHandoff({
    location: { pathname: '/', search: '', hash: '#omni_handoff=nope' },
    history: { replaceState() {} },
    localStorage: memoryStorage(),
    fetch() {
      return Promise.resolve({
        ok: false,
        json() {
          return Promise.resolve({ ok: false });
        },
      });
    },
  });
  assert.equal(denied, false);

  const offlineSeen = {};
  const offline = await auth.consumeHandoff({
    location: { pathname: '/posts', search: '?x=1', hash: '#omni_handoff=offline' },
    history: {
      replaceState(_s, _t, url) {
        offlineSeen.url = url;
      },
    },
    localStorage: memoryStorage(),
    fetch() {
      return Promise.reject(new Error('offline'));
    },
  });
  assert.equal(offline, false);
  assert.equal(offlineSeen.url, '/posts?x=1');
});

test('mount skips hidden desktop nav groups and hamburger panels', () => {
  const hidden = createDoc(
    h('html', {}, [
      h('body', {}, [
        h('header', {}, [
          h('nav', { id: 'desktop', className: 'hidden md:flex items-center' }, []),
          h('div', { id: 'cluster', className: 'flex items-center gap-2 shrink-0' }, [
            h('button', { id: 'imi-nav-toggle', className: 'imi-nav-toggle md:hidden' }, []),
          ]),
          h('div', { id: 'imi-mobile-menu' }, []),
        ]),
      ]),
    ])
  );
  const hiddenMount = auth.chooseMount(hidden);
  assert.equal(hiddenMount.parent.id, 'cluster');
  assert.equal(hiddenMount.before.id, 'imi-nav-toggle');

  const chrome = createDoc(
    h('html', {}, [
      h('body', {}, [
        h('nav', { className: 'net-nav-desktop' }, [
          h('a', {}, []),
          h('span', { id: 'omni-kingdom-slot', className: 'omni-kingdom-slot' }, []),
        ]),
        h('div', { id: 'net-mobile-menu' }, []),
        h('button', { id: 'net-nav-toggle', className: 'net-nav-toggle' }, []),
      ]),
    ])
  );
  const chromeMount = auth.chooseMount(chrome);
  assert.equal(chromeMount.parent.id, 'omni-kingdom-slot');
  assert.equal(chromeMount.before, null);

  const tv = createDoc(
    h('html', {}, [
      h('body', {}, [
        h('nav', { id: 'primary' }, []),
        h('nav', { id: 'imi-mobile-menu' }, []),
      ]),
    ])
  );
  assert.equal(auth.chooseMount(tv).parent.id, 'primary');

  const nowhereSafe = createDoc(
    h('html', {}, [
      h('body', {}, [
        h('header', { id: 'top' }, [
          h('nav', { className: 'hidden md:flex' }, []),
          h('nav', { id: 'net-mobile-menu' }, []),
        ]),
      ]),
    ])
  );
  assert.equal(auth.chooseMount(nowhereSafe).parent.id, 'top');
});

test('every html page loads the shared control, and the nav stays visible on a phone', () => {
  const chrome = fs.readFileSync(path.join(ROOT, 'js/site-chrome.js'), 'utf8');
  const source = fs.readFileSync(path.join(ROOT, 'js/omni-kingdom-auth.js'), 'utf8');
  assert.match(chrome, /omni-kingdom-auth\.js/);
  assert.match(chrome, /id="omni-kingdom-slot"/);
  assert.match(chrome, /nav\.net-nav-desktop\{display:flex !important;\}/);
  assert.match(chrome, /nav\.net-nav-desktop>a\{display:none !important;\}/);
  assert.match(source, /min-height:44px/);
  assert.match(source, /min-width:44px/);
  assert.equal(/Login|Log out/.test(source), false);

  const pages = walkHtml(ROOT, []);
  assert.ok(pages.length >= 11);
  for (const page of pages) {
    const html = fs.readFileSync(page, 'utf8');
    const rel = path.relative(ROOT, page);
    const covered = html.includes('site-chrome.js') || html.includes('/js/omni-kingdom-auth.js');
    assert.equal(covered, true, rel);
    if (!html.includes('site-chrome.js')) {
      assert.match(html, /\/js\/omni-kingdom-auth\.js/, rel);
    }
  }
});

test('handoff verify uses a CORS simple request so Azure preflight cannot strip it', () => {
  const source = fs.readFileSync(path.join(ROOT, 'js/omni-kingdom-auth.js'), 'utf8');
  assert.match(source, /handoff\/verify[\s\S]*Content-Type': 'text\/plain'/);
  assert.match(source, /handoff\/member-session[\s\S]*Content-Type': 'text\/plain'/);
  assert.equal(/handoff\/member-session[\s\S]{0,220}application\/json/.test(source), false);
});

test('vercel.json permanently redirects .com hosts to .org and ships a hub-safe CSP', () => {
  const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  const hosts = (vercel.redirects || []).map((rule) => ({
    host: rule.has && rule.has[0] && rule.has[0].value,
    destination: rule.destination,
    permanent: rule.permanent,
    source: rule.source,
  }));
  assert.deepEqual(
    hosts.map((rule) => rule.host).sort(),
    ['instituteofmatureimagination\\.com', 'www\\.instituteofmatureimagination\\.com']
  );
  for (const rule of hosts) {
    assert.equal(rule.permanent, true);
    assert.equal(rule.source, '/:path*');
    assert.equal(rule.destination, 'https://instituteofmatureimagination.org/:path*');
  }

  const cspHeader = (vercel.headers || [])
    .flatMap((entry) => entry.headers || [])
    .find((header) => header.key === 'Content-Security-Policy');
  assert.ok(cspHeader, 'Content-Security-Policy header');
  const csp = cspHeader.value;
  for (const needle of [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.tailwindcss.com",
    'https://www.googletagmanager.com',
    "style-src 'self' 'unsafe-inline'",
    'https://img.youtube.com',
    'https://unavatar.io',
    'https://omnitv110430099.blob.core.windows.net',
    'https://onemissionnetworkandinstitute.org',
    'https://analytics.google.com',
    'https://stats.g.doubleclick.net',
    'https://formsubmit.co',
    'https://api.github.com',
    "frame-ancestors 'none'",
    "object-src 'none'",
  ]) {
    assert.equal(csp.includes(needle), true, needle);
  }
});
