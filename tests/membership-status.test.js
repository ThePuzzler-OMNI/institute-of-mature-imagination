const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const auth = require('../js/omni-kingdom-auth.js');
const status = require('../js/omni-membership-status.js');

const ROOT = path.join(__dirname, '..');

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

test('status mapping uses API values and never invents zeros for missing fields', () => {
  const mapped = status.statusFromResponses(
    {
      ok: true,
      member: {
        plan: 'free',
        plan_status: 'free_active',
        free_ends_at: '2026-12-31T00:00:00.000Z',
        allowance_left_cents: 94,
        prepaid_credits: 0,
      },
    },
    {
      ok: true,
      member: {
        plan: 'free',
        plan_status: 'free_active',
        free_ends_at: '2026-12-31T00:00:00.000Z',
        allowance_left_cents: 94,
        prepaid_credits: 0,
      },
      this_period: {
        ai_usage_count: 4,
        sms_segments: 2,
        equivalent_cost_usd: '0.06',
      },
      settings: { free_allowance_cents: 100 },
    },
    Date.parse('2026-12-27T12:00:00.000Z')
  );
  assert.equal(mapped.membership.value, 'Free');
  assert.equal(mapped.allowance.value, '$0.94');
  assert.equal(mapped.credits.value, '0');
  assert.equal(mapped.usage.value, '$0.06');
  assert.match(mapped.membership.chargeNote, /No automatic charge/);
  assert.match(status.formatWhen('2026-12-31T00:00:00.000Z'), /ET|EST|EDT/);

  const missing = status.statusFromResponses({ ok: true, member: { plan_status: 'existing', plan: 'basic' } }, { ok: true }, Date.now());
  assert.equal(missing.allowance.value, '—');
  assert.equal(missing.credits.value, '—');
  assert.equal(missing.usage.value, '—');
  assert.equal(missing.membership.value, 'Basic');
});

test('existing members and Stripe trials are labeled honestly', () => {
  assert.equal(status.planLabel({ plan_status: 'existing', plan: 'basic', live_overlay: true }), 'Basic');
  assert.equal(status.chargeNote({ plan_status: 'existing', live_overlay: true }), 'Your current membership stays as it is.');
  assert.equal(status.planLabel({ plan_status: 'trialing', plan: 'mem_basic_monthly' }), 'Basic trial');
  assert.match(status.chargeNote({ plan_status: 'trialing' }), /charges \$2\.00 per month/);
  assert.equal(status.chargeNote({ plan_status: 'trialing' }).includes('No automatic charge'), false);
  assert.equal(status.planLabel({ plan_status: 'free_active' }), 'Free');
});

test('local sample is labeled and matches the approved free-allowance preview', () => {
  const sample = status.localSampleStatus(Date.parse('2026-12-27T12:00:00.000Z'));
  assert.equal(sample.membership.value, 'Free');
  assert.equal(sample.allowance.value, '$0.94');
  assert.equal(sample.credits.value, '0');
  assert.equal(sample.usage.value, '$0.06');
  assert.equal(sample.localSample, true);
  assert.equal(status.SAMPLE_NOTE, 'Sample');
  assert.equal(status.USAGE_URL, 'https://onemissionnetworkandinstitute.org/profile.html#my-usage');
});

test('handoff exchanges a member session only when the preview flag is on', async () => {
  const storage = memoryStorage();
  const previewStore = memoryStorage({ OMNI_MEMBERSHIP_PREVIEW: '1' });
  const calls = [];
  const env = {
    location: {
      hostname: 'localhost',
      origin: 'http://localhost:3000',
      pathname: '/',
      search: '?OMNI_MEMBERSHIP_PREVIEW=1',
      hash: '#omni_handoff=handoff-token',
    },
    history: { replaceState() {} },
    localStorage: storage,
    sessionStorage: previewStore,
    fetch(url, opts) {
      calls.push({ url, opts });
      if (String(url).includes('/handoff/verify')) {
        return Promise.resolve({
          ok: true,
          json() {
            return Promise.resolve({ ok: true, name: 'Ada Lovelace', prov: 'google' });
          },
        });
      }
      return Promise.resolve({
        ok: true,
        json() {
          return Promise.resolve({
            ok: true,
            role: 'member',
            session_token: 'preview_session_example',
            token_type: 'preview_member',
            origin: 'http://localhost:3000',
          });
        },
      });
    },
  };
  const ok = await auth.consumeHandoff(env);
  assert.equal(ok, true);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].url, 'https://onemissionnetworkandinstitute.org/api/kingdom/handoff/member-session');
  assert.equal(calls[1].opts.headers['Content-Type'], 'text/plain');
  assert.equal(calls[1].opts.headers.Accept, undefined);
  assert.deepEqual(JSON.parse(calls[1].opts.body), { token: 'handoff-token' });
  const saved = JSON.parse(previewStore.getItem(auth.PREVIEW_SESSION_KEY));
  assert.equal(saved.session_token, 'preview_session_example');
  assert.equal(Date.parse(saved.expires_at) > Date.now(), true);
  auth.clearPreviewSession(previewStore);
  assert.equal(previewStore.getItem(auth.PREVIEW_SESSION_KEY), null);
});

test('flag off handoff does not call the member-session endpoint', async () => {
  const calls = [];
  const ok = await auth.consumeHandoff({
    location: {
      hostname: 'instituteofmatureimagination.org',
      origin: 'https://instituteofmatureimagination.org',
      pathname: '/',
      search: '',
      hash: '#omni_handoff=handoff-token',
    },
    history: { replaceState() {} },
    localStorage: memoryStorage(),
    sessionStorage: memoryStorage(),
    fetch(url) {
      calls.push(url);
      return Promise.resolve({
        ok: true,
        json() {
          return Promise.resolve({ ok: true, name: 'Ada Lovelace', prov: 'google' });
        },
      });
    },
  });
  assert.equal(ok, true);
  assert.deepEqual(calls, ['https://onemissionnetworkandinstitute.org/api/kingdom/handoff/verify']);
});

test('signed-in members never receive fictional sample fallback', async () => {
  const win = {
    location: { hostname: 'localhost', search: '?OMNI_MEMBERSHIP_PREVIEW=1' },
    sessionStorage: memoryStorage({ OMNI_MEMBERSHIP_PREVIEW: '1' }),
    fetch() {
      throw new Error('fetch should not run without a preview session');
    },
  };
  const missing = await status.loadStatus(win, true);
  assert.equal(missing.available, false);
  assert.equal(missing.localSample, undefined);
  assert.equal(missing.membership.value, '—');
  assert.equal(String(missing.allowance.value).includes('0.94'), false);

  const sampleWin = {
    location: { hostname: 'localhost', search: '?OMNI_MEMBERSHIP_PREVIEW=1&OMNI_MEMBERSHIP_SAMPLE=1' },
    sessionStorage: memoryStorage(),
  };
  const sample = await status.loadStatus(sampleWin, false);
  assert.equal(sample.localSample, true);
  assert.equal(sample.membership.value, 'Free');

  const signedInSample = await status.loadStatus(sampleWin, true);
  assert.equal(signedInSample.available, false);
  assert.notEqual(signedInSample.localSample, true);
});

test('live overlay member data is not labeled fictional sample', () => {
  const mapped = status.statusFromResponses(
    {
      ok: true,
      member: {
        sample: true,
        live_overlay: true,
        plan: 'basic',
        plan_status: 'existing',
        allowance_left_cents: 0,
        prepaid_credits: 12,
      },
    },
    {
      ok: true,
      sample: true,
      member: {
        sample: true,
        live_overlay: true,
        plan: 'basic',
        plan_status: 'existing',
        allowance_left_cents: 0,
        prepaid_credits: 12,
      },
      this_period: { equivalent_cost_usd: '0.20', ai_usage_count: 1, sms_segments: 0 },
    },
    Date.now()
  );
  assert.equal(mapped.liveOverlay, true);
  assert.equal(mapped.sample, false);
  assert.equal(mapped.localSample, false);
  assert.equal(mapped.preview, true);
  assert.equal(mapped.membership.value, 'Basic');
});

test('expired preview sessions are cleared and never fall back to samples', async () => {
  const store = memoryStorage({
    omni_membership_preview_session: JSON.stringify({
      session_token: 'preview_expired',
      expires_at: '2020-01-01T00:00:00.000Z',
    }),
  });
  assert.equal(auth.readPreviewSession(store, Date.now()), null);
  assert.equal(store.getItem('omni_membership_preview_session'), null);

  const win = {
    location: { hostname: 'localhost', search: '?OMNI_MEMBERSHIP_PREVIEW=1' },
    sessionStorage: memoryStorage({
      OMNI_MEMBERSHIP_PREVIEW: '1',
      omni_membership_preview_session: JSON.stringify({
        session_token: 'preview_live',
        expires_at: new Date(Date.now() + 60_000).toISOString(),
      }),
    }),
    fetch() {
      return Promise.resolve({
        ok: false,
        status: 401,
        json() {
          return Promise.resolve({ detail: 'unauthorized' });
        },
      });
    },
  };
  const denied = await status.loadStatus(win, true);
  assert.equal(denied.available, false);
  assert.notEqual(denied.localSample, true);
  assert.equal(denied.membership.value, '—');
  assert.equal(win.sessionStorage.getItem('omni_membership_preview_session'), null);
});

test('sign-out revokes only preview tokens and does not wait on a slow revoke', async () => {
  const calls = [];
  const win = {
    fetch(url, opts) {
      calls.push({ url, opts });
      return new Promise(() => {});
    },
  };
  const store = memoryStorage({
    omni_membership_preview_session: JSON.stringify({
      session_token: 'preview_member_token',
      expires_at: new Date(Date.now() + 60_000).toISOString(),
    }),
  });
  auth.signOutPreview(win, store);
  assert.equal(store.getItem('omni_membership_preview_session'), null);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://onemission-omni-chat.azurewebsites.net/api/membership-preview/session/revoke');
  assert.equal(calls[0].opts.headers.Authorization, 'Bearer preview_member_token');
  assert.equal(calls[0].opts.keepalive, true);

  const liveCalls = [];
  await auth.revokePreviewSession(function (url, opts) {
    liveCalls.push({ url, opts });
    return Promise.resolve({ ok: true });
  }, 'live_member_session');
  assert.equal(liveCalls.length, 0);
});

test('live overlay usage is labeled as the last 7 days and credits are an estimated value', () => {
  const mapped = status.statusFromResponses(
    {
      ok: true,
      member: {
        live_overlay: true,
        plan: 'basic',
        plan_status: 'existing',
        prepaid_credits: 12,
        prepaid_balance_usd: '1.20',
        prepaid_balance_label: 'Estimated credit value. This may include free credits.',
      },
    },
    {
      ok: true,
      member: {
        live_overlay: true,
        plan: 'basic',
        plan_status: 'existing',
        prepaid_credits: 12,
        prepaid_balance_usd: '1.20',
      },
      prepaid_balance_label: 'Estimated credit value. This may include free credits.',
      this_period: {
        ai_usage_count: 3,
        sms_segments: 1,
        equivalent_cost_usd: '0.18',
        period_days: 7,
        source: 'usage_events',
      },
    },
    Date.now()
  );
  assert.equal(mapped.usage.sub, 'Last 7 days');
  assert.equal(mapped.usage.periodLabel, 'Last 7 days');
  assert.match(mapped.credits.balanceLabel, /may include free credits/);
  assert.equal(mapped.credits.balanceLabel.toLowerCase().includes('purchased'), false);
  assert.match(status.formatWhen('2026-12-31T00:00:00.000Z'), /ET|EST|EDT/);
});

test('production config does not add localhost allowances', () => {
  const vercel = fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8');
  assert.equal(vercel.includes('localhost'), false);
  assert.equal(vercel.includes('127.0.0.1'), false);
  assert.equal(vercel.includes('OMNI_MEMBERSHIP_PREVIEW_ALLOW_LOCALHOST'), false);
});

test('status bar script is shared and pages stay intact', () => {
  const authSource = fs.readFileSync(path.join(ROOT, 'js/omni-kingdom-auth.js'), 'utf8');
  const statusSource = fs.readFileSync(path.join(ROOT, 'js/omni-membership-status.js'), 'utf8');
  assert.match(authSource, /omni-membership-status\.js/);
  assert.match(statusSource, /View usage history/);
  assert.match(statusSource, /safe-area-inset-bottom/);
  assert.match(statusSource, /\.oms-mobile \.oms-item\{flex-direction:column/);
  assert.match(statusSource, /\.oms-copy\{display:flex;flex-direction:column/);
  assert.match(statusSource, /\.oms-meter\{display:block;width:2\.2rem;height:0\.22rem/);
  assert.match(statusSource, /padding-bottom:calc\(12\.5rem/);
  assert.match(statusSource, /oms-badge">Sample/);
  assert.equal(statusSource.includes('if (local)'), false);
  assert.equal(statusSource.includes('X-OMNI-Admin-Secret'), false);
});
