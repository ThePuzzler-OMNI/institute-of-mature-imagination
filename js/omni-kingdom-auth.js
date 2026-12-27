/**
 * Sister-site handoff for the one shared One Mission member profile.
 * Hub: https://onemissionnetworkandinstitute.org
 * localStorage key: omni_kingdom_session
 * This is display state only. These pages do not gate content.
 *
 * Sign in:  {hub}/api/kingdom/handoff/start?return=<absolute URL without hash>
 * Verify:   POST {hub}/api/kingdom/handoff/verify  text/plain JSON {token}
 * Sign out: clear omni_kingdom_session, then
 *           {hub}/api/kingdom/handoff/signout?return=<absolute URL without hash>
 *
 * If the hub is not deployed yet, Sign in stays an ordinary link and a failed
 * verify still leaves the control on "Sign in".
 *
 * Membership preview (OMNI_MEMBERSHIP_PREVIEW) is off by default. On a local
 * review host only, ?OMNI_MEMBERSHIP_PREVIEW=1 shows the membership status
 * bar. Production hosts ignore the flag. When the flag is on, a successful
 * handoff also asks the hub for a member-only preview session. This site
 * never writes preview usage or billing data.
 */
(function (root) {
  'use strict';

  var HUB = 'https://onemissionnetworkandinstitute.org';
  var SESSION_KEY = 'omni_kingdom_session';
  var SESSION_MS = 14 * 24 * 60 * 60 * 1000;
  var PROFILE_URL = HUB + '/profile.html';
  var USAGE_URL = PROFILE_URL + '#my-usage';
  var PREVIEW_FLAG = 'OMNI_MEMBERSHIP_PREVIEW';
  var PREVIEW_SESSION_KEY = 'omni_membership_preview_session';
  var CONTROL_ID = 'omni-kingdom-auth';

  var CSS =
    '#omni-kingdom-slot{display:inline-flex;align-items:center;flex-shrink:0;}' +
    '.omni-kingdom-auth{display:inline-flex;align-items:center;gap:0.15rem;flex-shrink:0;color:var(--omni-kingdom-color,#e8e4ff);font-size:0.875rem;}' +
    '.omni-kingdom-auth a{display:inline-flex;align-items:center;justify-content:center;min-height:44px;min-width:44px;padding:0 0.65rem;box-sizing:border-box;color:inherit;font-family:inherit;font-size:inherit;font-weight:inherit;line-height:1.2;text-decoration:none;white-space:nowrap;border-radius:999px;touch-action:manipulation;background:transparent;}' +
    '.omni-kingdom-auth a.omni-kingdom-name{max-width:7.5rem;overflow:hidden;text-overflow:ellipsis;}' +
    '.omni-kingdom-auth a:hover{color:#e8e4ff;}' +
    '.omni-kingdom-auth a:focus-visible{outline:2px solid currentColor;outline-offset:2px;}' +
    '@media (max-width:767px){' +
    'nav.net-nav-desktop{display:flex !important;}' +
    'nav.net-nav-desktop>a{display:none !important;}' +
    '}';

  function buildReturnUrl(loc) {
    loc = loc || {};
    return String(loc.origin || '') + String(loc.pathname || '') + String(loc.search || '');
  }

  function buildHandoffStart(returnUrl) {
    return HUB + '/api/kingdom/handoff/start?return=' + encodeURIComponent(returnUrl || '');
  }

  function buildHandoffSignout(returnUrl) {
    return HUB + '/api/kingdom/handoff/signout?return=' + encodeURIComponent(returnUrl || '');
  }

  function decodePart(value) {
    var v = String(value || '').replace(/\+/g, '%2B');
    try {
      return decodeURIComponent(v);
    } catch (e) {
      return String(value || '');
    }
  }

  function hashParams(hash) {
    var raw = String(hash || '');
    if (raw.charAt(0) === '#') raw = raw.slice(1);
    var out = { token: '', error: '', saw: false };
    if (raw.indexOf('omni_handoff') === -1) return out;
    var parts = raw.split('&');
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i];
      if (!part) continue;
      var eq = part.indexOf('=');
      var key = decodePart(eq === -1 ? part : part.slice(0, eq));
      var val = decodePart(eq === -1 ? '' : part.slice(eq + 1));
      if (key === 'omni_handoff') {
        out.saw = true;
        out.token = val;
      } else if (key === 'omni_handoff_error') {
        out.saw = true;
        out.error = val;
      }
    }
    return out;
  }

  function hashWithoutHandoff(hash) {
    var raw = String(hash || '');
    if (raw.charAt(0) === '#') raw = raw.slice(1);
    if (raw.indexOf('omni_handoff') === -1) return raw ? '#' + raw : '';
    var kept = [];
    var parts = raw.split('&');
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i];
      if (!part) continue;
      var eq = part.indexOf('=');
      var key = decodePart(eq === -1 ? part : part.slice(0, eq));
      if (key === 'omni_handoff' || key === 'omni_handoff_error') continue;
      kept.push(part);
    }
    return kept.length ? '#' + kept.join('&') : '';
  }

  function firstName(name) {
    var n = String(name || '').replace(/^\s+|\s+$/g, '');
    if (!n) return '';
    var token = n.split(/\s+/)[0];
    var at = token.indexOf('@');
    if (at !== -1) token = token.slice(0, at);
    token = token.replace(/^\s+|\s+$/g, '');
    if (!token) return '';
    if (token.length > 18) return token.slice(0, 17) + '\u2026';
    return token;
  }

  function clearSession(storage) {
    if (!storage) return;
    try {
      storage.removeItem(SESSION_KEY);
    } catch (e) {}
  }

  function readSession(storage, now) {
    if (!storage) return null;
    var raw;
    try {
      raw = storage.getItem(SESSION_KEY);
    } catch (e) {
      return null;
    }
    if (!raw) return null;
    var data;
    try {
      data = JSON.parse(raw);
    } catch (e2) {
      clearSession(storage);
      return null;
    }
    if (!data || typeof data.name !== 'string' || !String(data.name).replace(/^\s+|\s+$/g, '')) {
      clearSession(storage);
      return null;
    }
    var exp = Number(data.exp_local);
    if (!isFinite(exp) || exp <= now) {
      clearSession(storage);
      return null;
    }
    return {
      name: data.name,
      prov: data.prov == null ? '' : String(data.prov),
      exp_local: exp,
    };
  }

  function sessionFromVerify(httpOk, body, now) {
    if (!httpOk || !body || body.ok !== true || !body.name) return null;
    return {
      name: String(body.name).slice(0, 120),
      prov: body.prov == null ? '' : String(body.prov).slice(0, 40),
      exp_local: now + SESSION_MS,
    };
  }

  function flagOnValue(value) {
    var v = String(value == null ? '' : value)
      .replace(/^\s+|\s+$/g, '')
      .toLowerCase();
    return v === '1' || v === 'true' || v === 'yes' || v === 'on';
  }

  function flagOffValue(value) {
    var v = String(value == null ? '' : value)
      .replace(/^\s+|\s+$/g, '')
      .toLowerCase();
    return v === '0' || v === 'false' || v === 'no' || v === 'off';
  }

  function isLocalReviewHost(hostname) {
    var h = String(hostname || '').toLowerCase();
    if (h.charAt(0) === '[' && h.charAt(h.length - 1) === ']') h = h.slice(1, -1);
    return h === '' || h === 'localhost' || h === '127.0.0.1' || h === '::1';
  }

  function queryPreviewValue(search) {
    var raw = String(search || '');
    if (raw.charAt(0) === '?') raw = raw.slice(1);
    if (!raw) return '';
    var parts = raw.split('&');
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i];
      if (!part) continue;
      var eq = part.indexOf('=');
      var key = decodePart(eq === -1 ? part : part.slice(0, eq));
      if (key === PREVIEW_FLAG) return eq === -1 ? '1' : decodePart(part.slice(eq + 1));
    }
    return '';
  }

  function membershipPreviewEnabled(loc, storage) {
    loc = loc || {};
    if (!isLocalReviewHost(loc.hostname)) return false;
    var query = queryPreviewValue(loc.search);
    if (flagOnValue(query)) return true;
    if (flagOffValue(query)) return false;
    if (!storage) return false;
    try {
      return flagOnValue(storage.getItem(PREVIEW_FLAG));
    } catch (e) {
      return false;
    }
  }

  function rememberPreviewFlag(loc, storage) {
    loc = loc || {};
    if (!storage || !isLocalReviewHost(loc.hostname)) return;
    var query = queryPreviewValue(loc.search);
    try {
      if (flagOnValue(query)) storage.setItem(PREVIEW_FLAG, '1');
      else if (flagOffValue(query)) storage.removeItem(PREVIEW_FLAG);
    } catch (e) {}
  }

  function accountLinks(session, returnUrl, previewOn) {
    var back = returnUrl || '';
    if (!session) {
      return [{ kind: 'signin', text: 'Sign in', href: buildHandoffStart(back) }];
    }
    var links = [];
    var short = firstName(session.name);
    if (short) {
      links.push({ kind: 'profile', text: short, href: PROFILE_URL });
    }
    links.push({ kind: 'signout', text: 'Sign out', href: buildHandoffSignout(back) });
    return links;
  }

  function isMobileOnlyMenu(el) {
    if (!el) return false;
    var id = el.id || '';
    return id === 'net-mobile-menu' || id === 'imi-mobile-menu';
  }

  function isBreakpointHiddenNav(el) {
    if (!el || !el.classList) return false;
    if (!el.classList.contains('hidden')) return false;
    var c = String(el.className || '');
    return c.indexOf('md:flex') !== -1 || c.indexOf('md:block') !== -1 || c.indexOf('lg:flex') !== -1;
  }

  /**
   * Mount the account control where it stays on screen at every width.
   * site-chrome's desktop nav is display:flex at all widths; below 768px only
   * its direct links are hidden, so the account control inside it stays visible.
   * A Tailwind `hidden md:flex` nav is not a safe parent — use the menu button's
   * always-visible cluster instead. Never mount only inside the hamburger panel.
   */
  function chooseMount(doc) {
    if (!doc || !doc.querySelector) return null;
    var slot = doc.getElementById ? doc.getElementById('omni-kingdom-slot') : null;
    if (slot) return { parent: slot, before: null };

    var desktop = doc.querySelector('nav.net-nav-desktop');
    if (desktop) return { parent: desktop, before: null };

    var navs = doc.querySelectorAll ? doc.querySelectorAll('nav') : [];
    for (var i = 0; i < navs.length; i++) {
      if (isMobileOnlyMenu(navs[i]) || isBreakpointHiddenNav(navs[i])) continue;
      if (navs[i].classList && navs[i].classList.contains('net-nav-desktop')) continue;
      return { parent: navs[i], before: null };
    }

    var toggle = doc.querySelector('#net-nav-toggle, #imi-nav-toggle, .net-nav-toggle, .imi-nav-toggle');
    if (
      toggle &&
      toggle.parentElement &&
      !isMobileOnlyMenu(toggle.parentElement) &&
      !isBreakpointHiddenNav(toggle.parentElement)
    ) {
      return { parent: toggle.parentElement, before: toggle };
    }

    var header = doc.querySelector('header');
    if (header) return { parent: header, before: null };
    if (doc.body) return { parent: doc.body, before: null };
    return null;
  }

  function safeStorage(win) {
    try {
      var storage = win.localStorage;
      var probe = '__omni_kingdom_probe';
      storage.setItem(probe, '1');
      storage.removeItem(probe);
      return storage;
    } catch (e) {
      return null;
    }
  }

  function safeSessionStorage(win) {
    try {
      var storage = win.sessionStorage;
      var probe = '__omni_kingdom_preview_probe';
      storage.setItem(probe, '1');
      storage.removeItem(probe);
      return storage;
    } catch (e) {
      return null;
    }
  }

  function browserEnv(win) {
    var fetchFn =
      win && typeof win.fetch === 'function'
        ? function (url, opts) {
            return win.fetch(url, opts);
          }
        : function () {
            return Promise.reject(new Error('unavailable'));
          };
    return {
      location: win.location,
      history: win.history,
      localStorage: safeStorage(win),
      sessionStorage: safeSessionStorage(win),
      fetch: fetchFn,
    };
  }

  function clearPreviewSession(storage) {
    if (!storage) return;
    try {
      storage.removeItem(PREVIEW_SESSION_KEY);
    } catch (e) {}
  }

  function isPreviewMemberToken(token) {
    var value = String(token || '');
    return value.indexOf('preview_') === 0 && value.indexOf('preview_steward_') !== 0;
  }

  function previewExpiryMs(expiresAt, now) {
    if (expiresAt == null || expiresAt === '') return now + 72 * 60 * 60 * 1000;
    if (typeof expiresAt === 'number' || /^\d+$/.test(String(expiresAt))) {
      var n = Number(expiresAt);
      return n < 1e12 ? n * 1000 : n;
    }
    var parsed = Date.parse(String(expiresAt));
    return isFinite(parsed) ? parsed : NaN;
  }

  function savePreviewSession(storage, body, origin, now) {
    if (!storage || !body || body.ok !== true || body.role !== 'member' || !isPreviewMemberToken(body.session_token)) {
      return false;
    }
    var stamp = now || Date.now();
    var expires = previewExpiryMs(body.expires_at, stamp);
    if (!isFinite(expires) || expires <= stamp) return false;
    try {
      storage.setItem(
        PREVIEW_SESSION_KEY,
        JSON.stringify({
          session_token: String(body.session_token),
          token_type: body.token_type == null ? 'preview_member' : String(body.token_type),
          origin: body.origin == null ? String(origin || '') : String(body.origin),
          expires_at: new Date(expires).toISOString(),
        })
      );
      return true;
    } catch (e) {
      return false;
    }
  }

  function readPreviewSession(storage, now) {
    if (!storage) return null;
    try {
      var raw = storage.getItem(PREVIEW_SESSION_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || !isPreviewMemberToken(data.session_token)) {
        clearPreviewSession(storage);
        return null;
      }
      var expires = previewExpiryMs(data.expires_at, now || Date.now());
      if (!data.expires_at || !isFinite(expires) || expires <= (now || Date.now())) {
        clearPreviewSession(storage);
        return null;
      }
      return data;
    } catch (e) {
      clearPreviewSession(storage);
      return null;
    }
  }

  function revokePreviewSession(fetchFn, token) {
    if (!isPreviewMemberToken(token) || typeof fetchFn !== 'function') return Promise.resolve(false);
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = setTimeout(function () {
      if (ctrl) ctrl.abort();
    }, 1200);
    return fetchFn('https://onemission-omni-chat.azurewebsites.net/api/membership-preview/session/revoke', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token },
      credentials: 'omit',
      keepalive: true,
      signal: ctrl ? ctrl.signal : undefined,
    }).then(
      function () {
        clearTimeout(timer);
        return true;
      },
      function () {
        clearTimeout(timer);
        return false;
      }
    );
  }

  function signOutPreview(win, storage) {
    var preview = null;
    try {
      preview = readPreviewSession(storage, Date.now());
    } catch (e) {}
    clearPreviewSession(storage);
    if (preview && win && typeof win.fetch === 'function') {
      revokePreviewSession(function (url, opts) {
        return win.fetch(url, opts);
      }, preview.session_token);
    }
  }

  function exchangeMemberSession(fetchFn, token) {
    // text/plain keeps this a CORS simple request. Azure SWA currently
    // answers application/json preflights with 204 and no Allow-Origin.
    return fetchFn(HUB + '/api/kingdom/handoff/member-session', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      credentials: 'omit',
      body: JSON.stringify({ token: token }),
    }).then(function (res) {
      return res.json().then(
        function (data) {
          return { httpOk: !!res.ok, body: data || {} };
        },
        function () {
          return { httpOk: false, body: {} };
        }
      );
    });
  }

  function previewEnabledForEnv(env) {
    var loc = (env && env.location) || {};
    return membershipPreviewEnabled(loc, env && env.sessionStorage);
  }

  function loadStatusBar(win) {
    if (!win || !win.document) return;
    if (win.omniMembershipStatusPaint) {
      try {
        win.omniMembershipStatusPaint();
      } catch (e) {}
      return;
    }
    if (!previewEnabledForEnv(browserEnv(win))) return;
    if (win.document.querySelector('script[data-omni-membership-status="1"]')) return;
    var src = '/js/omni-membership-status.js';
    var scripts = win.document.getElementsByTagName('script');
    for (var i = scripts.length - 1; i >= 0; i--) {
      var resolved = scripts[i].src || '';
      if (resolved.indexOf('omni-kingdom-auth.js') !== -1) {
        src = resolved.replace(/omni-kingdom-auth\.js(\?[^#]*)?$/, 'omni-membership-status.js$1');
        break;
      }
    }
    var s = win.document.createElement('script');
    s.src = src;
    s.async = false;
    s.setAttribute('data-omni-membership-status', '1');
    (win.document.head || win.document.documentElement).appendChild(s);
  }

  function verifyToken(fetchFn, token) {
    // text/plain keeps this a CORS simple request. Azure SWA currently
    // strips CORS headers from OPTIONS preflights for application/json.
    return fetchFn(HUB + '/api/kingdom/handoff/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain', Accept: 'application/json' },
      credentials: 'omit',
      body: JSON.stringify({ token: token }),
    }).then(function (res) {
      return res.json().then(
        function (data) {
          return { httpOk: !!res.ok, body: data || {} };
        },
        function () {
          return { httpOk: false, body: {} };
        }
      );
    });
  }

  function consumeHandoff(env) {
    var loc = env.location || {};
    var parsed = hashParams(loc.hash || '');
    if (!parsed.saw) return Promise.resolve(false);

    function strip() {
      var next = hashWithoutHandoff(loc.hash || '');
      var url = String(loc.pathname || '') + String(loc.search || '') + next;
      if (env.history && env.history.replaceState) {
        env.history.replaceState(null, '', url);
      }
    }

    if (!parsed.token) {
      strip();
      return Promise.resolve(false);
    }

    var token = parsed.token;
    return verifyToken(env.fetch, token).then(
      function (result) {
        var now = Date.now();
        var session = sessionFromVerify(result.httpOk, result.body, now);
        if (session && env.localStorage) {
          try {
            env.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
          } catch (e) {}
        }
        var previewWork = Promise.resolve(false);
        if (session && previewEnabledForEnv(env)) {
          previewWork = exchangeMemberSession(env.fetch, token).then(
            function (exchanged) {
              return savePreviewSession(env.sessionStorage, exchanged.httpOk ? exchanged.body : null, loc.origin);
            },
            function () {
              return false;
            }
          );
        }
        return previewWork.then(function () {
          strip();
          return !!session;
        });
      },
      function () {
        strip();
        return false;
      }
    );
  }

  function ensureCss(doc) {
    if (!doc || doc.getElementById(CONTROL_ID + '-css')) return;
    var style = doc.createElement('style');
    style.id = CONTROL_ID + '-css';
    style.textContent = CSS;
    (doc.head || doc.documentElement).appendChild(style);
  }

  function closestNav(el) {
    var n = el;
    while (n) {
      if (String(n.tagName || '').toLowerCase() === 'nav') return n;
      n = n.parentElement || null;
    }
    return null;
  }

  function stateToken(session, loc, previewOn) {
    var who = session ? 'in:' + session.name + ':' + session.exp_local : 'out';
    return who + '|' + buildReturnUrl(loc) + '|preview:' + (previewOn ? '1' : '0');
  }

  function fillAccount(el, session, loc, storage, previewOn) {
    var doc = el.ownerDocument;
    var links = accountLinks(session, buildReturnUrl(loc), previewOn);
    el.setAttribute('data-state', stateToken(session, loc, previewOn));
    while (el.firstChild) el.removeChild(el.firstChild);
    for (var i = 0; i < links.length; i++) {
      var spec = links[i];
      var a = doc.createElement('a');
      a.href = spec.href;
      a.textContent = spec.text;
      a.className = spec.kind === 'profile' ? 'omni-kingdom-name' : 'omni-kingdom-action';
      a.rel = 'noopener';
      if (spec.kind === 'profile') a.title = 'One Mission profile';
      if (spec.kind === 'usage') a.title = 'Membership and usage';
      if (spec.kind === 'signout') {
        a.addEventListener('click', function () {
          clearSession(storage);
          try {
            signOutPreview(doc.defaultView, doc.defaultView && doc.defaultView.sessionStorage);
          } catch (e) {}
        });
      }
      el.appendChild(a);
    }
  }

  function matchNavColor(doc, el) {
    if (!doc.defaultView || !doc.defaultView.getComputedStyle) return;
    var link =
      doc.querySelector('nav.net-nav-desktop > a') ||
      doc.querySelector('nav[aria-label="Primary"] a:nth-of-type(2)') ||
      doc.querySelector('nav[aria-label="Primary"] a') ||
      doc.querySelector('header nav a');
    if (!link) return;
    try {
      var color = doc.defaultView.getComputedStyle(link).color;
      if (color) el.style.setProperty('--omni-kingdom-color', color);
    } catch (e) {}
  }

  function paint(win) {
    var doc = win && win.document;
    if (!doc || !doc.body) return;
    ensureCss(doc);
    var mount = chooseMount(doc);
    if (!mount || !mount.parent) return;
    var parent = mount.parent;
    var before = mount.before || null;
    var storage = safeStorage(win);
    var previewStore = safeSessionStorage(win);
    rememberPreviewFlag(win.location || {}, previewStore);
    var previewOn = membershipPreviewEnabled(win.location || {}, previewStore);
    var session = readSession(storage, Date.now());
    var state = stateToken(session, win.location || {}, previewOn);
    var existing = doc.getElementById(CONTROL_ID);
    var placed =
      existing &&
      existing.parentNode === parent &&
      (!before || existing.nextSibling === before) &&
      existing.getAttribute('data-state') === state &&
      existing.firstChild;
    if (placed) {
      loadStatusBar(win);
      return;
    }

    var parentIsNav = String(parent.tagName || '').toLowerCase() === 'nav' || !!closestNav(parent);
    var el = existing;
    if (!el) {
      el = doc.createElement('span');
      el.id = CONTROL_ID;
    }
    el.className = 'omni-kingdom-auth';
    el.setAttribute('role', parentIsNav ? 'group' : 'navigation');
    el.setAttribute('aria-label', 'Account');
    if (el.parentNode !== parent || (before && el.nextSibling !== before)) {
      if (before) parent.insertBefore(el, before);
      else parent.appendChild(el);
    }
    if (el.getAttribute('data-state') !== state || !el.firstChild) {
      fillAccount(el, session, win.location || {}, storage, previewOn);
    }
    matchNavColor(doc, el);
    loadStatusBar(win);
  }

  function observe(win) {
    if (!win.MutationObserver || !win.document || !win.document.body) return;
    if (win.__omniKingdomAuthObserver) return;
    var timer = null;
    var obs = new win.MutationObserver(function () {
      if (timer) return;
      timer = win.setTimeout(function () {
        timer = null;
        try {
          paint(win);
        } catch (e) {
          console.warn('[omni-kingdom-auth]');
        }
      }, 30);
    });
    obs.observe(win.document.body, { childList: true, subtree: true });
    win.__omniKingdomAuthObserver = obs;
  }

  function boot(win) {
    if (!win || !win.document || win.__omniKingdomAuth) return;
    win.__omniKingdomAuth = true;
    win.omniKingdomPaint = function () {
      try {
        paint(win);
      } catch (e) {
        console.warn('[omni-kingdom-auth]');
      }
    };

    function start() {
      try {
        paint(win);
        observe(win);
      } catch (e) {
        console.warn('[omni-kingdom-auth]');
      }
      consumeHandoff(browserEnv(win)).then(
        function () {
          try {
            paint(win);
          } catch (e2) {
            console.warn('[omni-kingdom-auth]');
          }
        },
        function () {
          try {
            paint(win);
          } catch (e3) {
            console.warn('[omni-kingdom-auth]');
          }
        }
      );
    }

    if (win.document.readyState === 'loading') {
      win.document.addEventListener('DOMContentLoaded', start);
    } else {
      start();
    }

    win.addEventListener('pageshow', function (event) {
      if (!event || !event.persisted) return;
      var hash = (win.location && win.location.hash) || '';
      if (hash.indexOf('omni_handoff') !== -1) {
        consumeHandoff(browserEnv(win)).then(
          function () {
            win.omniKingdomPaint();
          },
          function () {
            win.omniKingdomPaint();
          }
        );
      } else {
        win.omniKingdomPaint();
      }
    });
  }

  var api = {
    HUB: HUB,
    SESSION_KEY: SESSION_KEY,
    SESSION_MS: SESSION_MS,
    PROFILE_URL: PROFILE_URL,
    USAGE_URL: USAGE_URL,
    PREVIEW_FLAG: PREVIEW_FLAG,
    PREVIEW_SESSION_KEY: PREVIEW_SESSION_KEY,
    exchangeMemberSession: exchangeMemberSession,
    savePreviewSession: savePreviewSession,
    readPreviewSession: readPreviewSession,
    clearPreviewSession: clearPreviewSession,
    isPreviewMemberToken: isPreviewMemberToken,
    revokePreviewSession: revokePreviewSession,
    signOutPreview: signOutPreview,
    buildReturnUrl: buildReturnUrl,
    buildHandoffStart: buildHandoffStart,
    buildHandoffSignout: buildHandoffSignout,
    hashParams: hashParams,
    hashWithoutHandoff: hashWithoutHandoff,
    firstName: firstName,
    readSession: readSession,
    clearSession: clearSession,
    sessionFromVerify: sessionFromVerify,
    isLocalReviewHost: isLocalReviewHost,
    membershipPreviewEnabled: membershipPreviewEnabled,
    rememberPreviewFlag: rememberPreviewFlag,
    accountLinks: accountLinks,
    chooseMount: chooseMount,
    consumeHandoff: consumeHandoff,
    boot: boot,
    paint: paint,
  };

  if (typeof module === 'object' && module && module.exports && typeof document === 'undefined') {
    module.exports = api;
  }

  if (typeof document !== 'undefined') {
    root.omniKingdomAuth = api;
    api.boot(root);
  }
})(typeof window !== 'undefined' ? window : this);
