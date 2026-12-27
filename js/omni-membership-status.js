/**
 * Membership status bar for the private OMNI membership preview.
 * Off unless OMNI_MEMBERSHIP_PREVIEW is enabled on a local review host.
 * Real member values come only from GET /api/membership-preview/me and
 * /me/usage with a verified preview session. Missing values stay unavailable.
 * Fictional samples appear only in explicit local sample-review mode.
 */
(function (root) {
  'use strict';

  var HUB = 'https://onemissionnetworkandinstitute.org';
  var API = 'https://onemission-omni-chat.azurewebsites.net';
  var USAGE_URL = HUB + '/profile.html#my-usage';
  var SESSION_KEY = 'omni_membership_preview_session';
  var BAR_ID = 'omni-membership-status';
  var SAMPLE_FLAG = 'OMNI_MEMBERSHIP_SAMPLE';
  var SAMPLE_NOTE = 'Sample';
  var PREVIEW_NOTE = 'Preview';

  var CSS =
    '#' + BAR_ID + '{box-sizing:border-box;color:#e8e4ff;font:600 13px/1.25 system-ui,sans-serif;}' +
    '#' + BAR_ID + ' *{box-sizing:border-box;}' +
    '#' + BAR_ID + ' .oms-bar{display:flex;align-items:stretch;justify-content:space-between;gap:0.25rem;}' +
    '#' + BAR_ID + ' .oms-item{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0.12rem;margin:0;padding:0.4rem 0.2rem;border:0;border-radius:0.9rem;background:transparent;color:inherit;cursor:pointer;}' +
    '#' + BAR_ID + ' .oms-item:focus-visible{outline:2px solid #c4b5fd;outline-offset:2px;}' +
    '#' + BAR_ID + ' .oms-item[aria-expanded="true"]{background:rgba(139,92,246,0.16);}' +
    '#' + BAR_ID + ' .oms-copy{display:flex;flex-direction:column;align-items:center;min-width:0;}' +
    '#' + BAR_ID + ' .oms-value{display:block;font-size:0.92rem;font-weight:700;line-height:1.15;white-space:nowrap;}' +
    '#' + BAR_ID + ' .oms-sub{display:block;margin-top:0.08rem;font-size:0.68rem;font-weight:500;line-height:1.15;color:rgba(232,228,255,0.72);white-space:nowrap;}' +
    '#' + BAR_ID + ' .oms-ico{width:1.15rem;height:1.15rem;display:block;flex:0 0 auto;}' +
    '#' + BAR_ID + ' .oms-meter{display:block;width:2.2rem;height:0.22rem;margin-top:0.18rem;border-radius:999px;background:rgba(255,255,255,0.12);overflow:hidden;}' +
    '#' + BAR_ID + ' .oms-meter>span{display:block;height:100%;max-height:0.22rem;background:#34d399;}' +
    '#' + BAR_ID + ' .oms-panel{position:absolute;z-index:60;width:min(22rem,calc(100vw - 1.5rem));padding:1rem 1rem 0.9rem;border-radius:1.1rem;background:#12182a;border:1px solid rgba(255,255,255,0.1);box-shadow:0 18px 40px rgba(0,0,0,0.45);color:#e8e4ff;}' +
    '#' + BAR_ID + ' .oms-panel h2{margin:0 1.6rem 0.45rem 0;font-size:1.05rem;}' +
    '#' + BAR_ID + ' .oms-close{position:absolute;top:0.55rem;right:0.55rem;width:2rem;height:2rem;border:0;border-radius:999px;background:transparent;color:#e8e4ff;font-size:1.2rem;cursor:pointer;}' +
    '#' + BAR_ID + ' .oms-hero{margin:0.15rem 0;font-size:1.7rem;font-weight:800;color:#34d399;}' +
    '#' + BAR_ID + ' .oms-muted{margin:0 0 0.7rem;color:rgba(232,228,255,0.72);font-weight:500;}' +
    '#' + BAR_ID + ' .oms-row{display:flex;justify-content:space-between;gap:0.75rem;padding:0.45rem 0;border-top:1px solid rgba(255,255,255,0.08);font-weight:500;}' +
    '#' + BAR_ID + ' .oms-note{margin:0.7rem 0;color:rgba(232,228,255,0.78);font-weight:500;}' +
    '#' + BAR_ID + ' .oms-history{display:block;margin-top:0.4rem;padding:0.7rem 0.8rem;border-radius:0.8rem;background:rgba(148,163,184,0.16);color:#e8e4ff;text-align:center;text-decoration:none;}' +
    '#' + BAR_ID + ' .oms-sample{margin:0.55rem 0 0;font-size:0.72rem;color:#fbbf24;font-weight:600;}' +
    '#' + BAR_ID + ' .oms-badge{display:block;margin-top:0.2rem;font-size:0.62rem;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#fbbf24;}' +
    '#' + BAR_ID + ' .oms-badge.oms-preview{color:rgba(232,228,255,0.7);}' +
    '#' + BAR_ID + '.oms-desktop{display:flex;justify-content:center;padding:0.55rem 0.75rem 0.15rem;position:relative;}' +
    '#' + BAR_ID + '.oms-desktop .oms-bar{width:min(42rem,100%);padding:0.2rem;border-radius:999px;background:rgba(15,23,42,0.92);border:1px solid rgba(255,255,255,0.1);}' +
    '#' + BAR_ID + '.oms-desktop .oms-item{flex-direction:row;gap:0.45rem;padding:0.45rem 0.7rem;}' +
    '#' + BAR_ID + '.oms-desktop .oms-copy{align-items:flex-start;}' +
    '#' + BAR_ID + '.oms-mobile .oms-item{flex-direction:column;align-items:center;}' +
    '#' + BAR_ID + '.oms-mobile .oms-copy{align-items:center;width:100%;}' +
    '#' + BAR_ID + '.oms-desktop .oms-panel{top:calc(100% - 0.1rem);left:50%;transform:translateX(-50%);}' +
    '#' + BAR_ID + '.oms-mobile{position:fixed;left:0.6rem;right:0.6rem;bottom:calc(0.55rem + env(safe-area-inset-bottom,0px));z-index:50;padding:0.35rem;border-radius:1.15rem;background:rgba(10,14,28,0.96);border:1px solid rgba(255,255,255,0.1);box-shadow:0 10px 30px rgba(0,0,0,0.4);}' +
    '#' + BAR_ID + '.oms-mobile .oms-panel{left:0;right:0;bottom:calc(100% + 0.45rem);width:auto;z-index:10002;}' +
    'body.oms-status-open-mobile{padding-bottom:calc(12.5rem + env(safe-area-inset-bottom,0px));}' +
    'body.oms-status-open-mobile::after{content:"";position:fixed;left:0;right:0;bottom:0;height:calc(8.6rem + env(safe-area-inset-bottom,0px));background:#07060f;z-index:49;pointer-events:none;}' +
    'body.oms-status-open-mobile footer,body.oms-status-open-mobile main{scroll-margin-bottom:calc(12.5rem + env(safe-area-inset-bottom,0px));}' +
    'body.oms-status-open-mobile #omni-fb-btn{bottom:calc(8.8rem + env(safe-area-inset-bottom,0px));}' +
    'body.oms-panel-open #omni-fb-btn{visibility:hidden;}' +
    '@media (max-width:390px){#' + BAR_ID + ' .oms-value{font-size:0.84rem;}#' + BAR_ID + ' .oms-sub{font-size:0.64rem;}}';

  function authApi() {
    return root.omniKingdomAuth || (typeof module === 'object' && module.exports && typeof document === 'undefined' ? require('./omni-kingdom-auth.js') : null);
  }

  function previewOn(win) {
    var auth = authApi();
    if (!auth || !win) return false;
    var store = null;
    try {
      store = win.sessionStorage;
    } catch (e) {}
    return !!auth.membershipPreviewEnabled(win.location || {}, store);
  }

  function readPreviewSession(storage) {
    var auth = authApi();
    if (auth && auth.readPreviewSession) return auth.readPreviewSession(storage, Date.now());
    if (!storage) return null;
    try {
      var raw = storage.getItem(SESSION_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || typeof data.session_token !== 'string' || data.session_token.indexOf('preview_') !== 0) return null;
      if (data.session_token.indexOf('preview_steward_') === 0) return null;
      var expires = Date.parse(data.expires_at || '');
      if (!isFinite(expires) || expires <= Date.now()) {
        clearPreviewSession(storage);
        return null;
      }
      return data;
    } catch (e) {
      return null;
    }
  }

  function clearPreviewSession(storage) {
    if (!storage) return;
    try {
      storage.removeItem(SESSION_KEY);
    } catch (e) {}
  }

  function moneyFromUsd(value) {
    if (value == null || value === '') return null;
    var n = Number(value);
    if (!isFinite(n)) return null;
    return '$' + n.toFixed(2);
  }

  function moneyFromCents(value) {
    if (value == null || value === '') return null;
    var n = Number(value);
    if (!isFinite(n)) return null;
    return '$' + (n / 100).toFixed(2);
  }

  function numberOrNull(value) {
    if (value == null || value === '') return null;
    var n = Number(value);
    return isFinite(n) ? n : null;
  }

  function formatWhen(iso) {
    if (!iso) return null;
    var d = new Date(iso);
    if (isNaN(d.getTime())) return null;
    try {
      return new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        timeZone: 'America/New_York',
        timeZoneName: 'short',
      }).format(d);
    } catch (e) {
      return new Date(d.getTime()).toLocaleString('en-US', { timeZone: 'America/New_York' }) + ' ET';
    }
  }

  function daysLeft(iso, now) {
    if (!iso) return null;
    var end = new Date(iso).getTime();
    if (!isFinite(end)) return null;
    var ms = end - (now || Date.now());
    if (ms <= 0) return 0;
    return Math.ceil(ms / 86400000);
  }

  function planLabel(member) {
    var plan = String((member && member.plan) || '');
    var status = String((member && member.plan_status) || '');
    var interval = String((member && member.billing_interval) || '');
    if (status === 'existing' || (member && member.live_overlay && status !== 'free_active')) {
      if (plan === 'mem_basic_annual' || interval === 'year') return 'Basic annual';
      if (plan === 'mem_basic_monthly' || interval === 'month' || plan === 'basic') return 'Basic';
      if (plan && plan !== 'free') return plan;
      return 'Current plan';
    }
    if (status === 'trialing' || status === 'stripe_trial') return 'Basic trial';
    if (status === 'free_active') return 'Free';
    if (status === 'free_ended') return 'Free ended';
    if (plan === 'mem_basic_annual' || interval === 'year') return 'Basic annual';
    if (plan === 'mem_basic_monthly' || interval === 'month') return 'Basic';
    if (status === 'active' && plan) return plan.indexOf('annual') !== -1 ? 'Basic annual' : 'Basic';
    if (!plan && !status) return null;
    return plan || status;
  }

  function chargeNote(member) {
    var status = String((member && member.plan_status) || '');
    if (status === 'trialing' || status === 'stripe_trial') {
      return 'This Stripe trial charges $2.00 per month after it ends unless you cancel.';
    }
    if (status === 'free_active' || status === 'free_ended') {
      return 'No automatic charge when your free period ends.';
    }
    if (status === 'existing' || (member && member.live_overlay)) {
      return 'Your current membership stays as it is.';
    }
    if (status === 'active') {
      return 'Paid membership renews on the date shown.';
    }
    return null;
  }

  function unavailableStatus(reason) {
    return {
      available: false,
      sample: false,
      reason: reason || 'Membership details are unavailable.',
      membership: { value: '—', sub: 'Unavailable' },
      allowance: { value: '—', sub: 'Unavailable', ratio: null },
      credits: { value: '—', sub: 'Unavailable' },
      usage: { value: '—', sub: 'Unavailable' },
    };
  }

  function statusFromResponses(meBody, usageBody, now) {
    var member = (usageBody && usageBody.member) || (meBody && meBody.member) || null;
    if (!member) return unavailableStatus('Membership details are unavailable.');
    var period = (usageBody && usageBody.this_period) || {};
    var settings = (usageBody && usageBody.settings) || {};
    var label = planLabel(member);
    var freeEnd = member.free_ends_at || (usageBody && usageBody.free_period_end) || null;
    var renewal = member.renewal_at || (usageBody && usageBody.renewal_at) || null;
    var leftDays = daysLeft(freeEnd, now);
    var allowanceCents = numberOrNull(
      member.allowance_left_cents != null ? member.allowance_left_cents : usageBody && usageBody.allowance_left_cents
    );
    var allowanceTotal = numberOrNull(settings.free_allowance_cents);
    var credits = numberOrNull(member.prepaid_credits != null ? member.prepaid_credits : usageBody && usageBody.prepaid_credits);
    var usageUsd = period.equivalent_cost_usd != null ? period.equivalent_cost_usd : null;
    var membershipSub = 'Unavailable';
    if (member.plan_status === 'free_active' && leftDays != null) membershipSub = leftDays + (leftDays === 1 ? ' day left' : ' days left');
    else if (member.plan_status === 'free_ended') membershipSub = 'Period ended';
    else if (renewal) membershipSub = 'Renews ' + formatWhen(renewal);
    else if (member.plan_status === 'existing' || member.live_overlay) membershipSub = 'Current plan';
    else if (label) membershipSub = label;

    var liveOverlay = !!member.live_overlay;
    return {
      available: true,
      sample: false,
      localSample: false,
      liveOverlay: liveOverlay,
      preview: true,
      member: member,
      period: period,
      settings: settings,
      membership: {
        value: label || '—',
        sub: label ? membershipSub : 'Unavailable',
        freeEnds: formatWhen(freeEnd),
        renewal: formatWhen(renewal),
        chargeNote: chargeNote(member),
      },
      allowance: {
        value: allowanceCents == null ? '—' : moneyFromCents(allowanceCents),
        sub: allowanceCents == null ? 'Unavailable' : 'Free left',
        left: allowanceCents == null ? null : moneyFromCents(allowanceCents),
        total: allowanceTotal == null ? null : moneyFromCents(allowanceTotal),
        ratio: allowanceCents == null || !allowanceTotal ? null : Math.max(0, Math.min(1, allowanceCents / allowanceTotal)),
      },
      credits: {
        value: credits == null ? '—' : String(credits),
        sub: credits == null ? 'Unavailable' : 'Credits',
        balanceUsd: moneyFromUsd(member.prepaid_balance_usd || (usageBody && usageBody.member && usageBody.member.prepaid_balance_usd)),
        balanceLabel:
          (usageBody && usageBody.prepaid_balance_label) ||
          member.prepaid_balance_label ||
          'Estimated credit value. This may include free credits.',
      },
      usage: {
        value: usageUsd == null ? '—' : moneyFromUsd(usageUsd),
        sub: usageUsd == null ? 'Unavailable' : liveOverlay ? 'Last 7 days' : 'Used',
        periodLabel: liveOverlay ? 'Last 7 days' : 'This period',
        ai: numberOrNull(period.ai_usage_count),
        sms: numberOrNull(period.sms_segments),
        measured: period.measured_cost_usd || null,
        rounding: period.rounding_usd || null,
      },
    };
  }

  function localSampleStatus(now) {
    var end = new Date('2026-12-31T00:00:00.000Z');
    var mapped = statusFromResponses(
      {
        ok: true,
        member: {
          sample: true,
          plan: 'free',
          plan_status: 'free_active',
          free_ends_at: end.toISOString(),
          allowance_left_cents: 94,
          prepaid_credits: 0,
        },
      },
      {
        ok: true,
        sample: true,
        member: {
          sample: true,
          plan: 'free',
          plan_status: 'free_active',
          free_ends_at: end.toISOString(),
          allowance_left_cents: 94,
          prepaid_credits: 0,
        },
        this_period: {
          ai_usage_count: 4,
          sms_segments: 2,
          measured_cost_usd: '0.06',
          rounding_usd: '0.00',
          equivalent_cost_usd: '0.06',
        },
        allowance_left_cents: 94,
        prepaid_credits: 0,
        free_period_end: end.toISOString(),
        settings: { free_allowance_cents: 100, sample: true },
      },
      now
    );
    mapped.localSample = true;
    mapped.sample = true;
    mapped.preview = false;
    return mapped;
  }

  function fetchJson(fetchFn, url, token) {
    return fetchFn(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: 'Bearer ' + token,
      },
      credentials: 'omit',
    }).then(function (res) {
      return res.json().then(
        function (body) {
          return { ok: !!res.ok, status: res.status, body: body || {} };
        },
        function () {
          return { ok: false, status: res.status, body: {} };
        }
      );
    });
  }

  function querySampleValue(search) {
    var raw = String(search || '');
    if (raw.charAt(0) === '?') raw = raw.slice(1);
    if (!raw) return '';
    var parts = raw.split('&');
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i];
      if (!part) continue;
      var eq = part.indexOf('=');
      var key = eq === -1 ? part : part.slice(0, eq);
      if (key === SAMPLE_FLAG) return eq === -1 ? '1' : part.slice(eq + 1);
    }
    return '';
  }

  function flagOn(value) {
    var v = String(value == null ? '' : value)
      .replace(/^\s+|\s+$/g, '')
      .toLowerCase();
    return v === '1' || v === 'true' || v === 'yes' || v === 'on';
  }

  function flagOff(value) {
    var v = String(value == null ? '' : value)
      .replace(/^\s+|\s+$/g, '')
      .toLowerCase();
    return v === '0' || v === 'false' || v === 'no' || v === 'off';
  }

  function sampleReviewEnabled(loc, storage) {
    loc = loc || {};
    var auth = authApi();
    if (!auth || !auth.isLocalReviewHost(loc.hostname)) return false;
    var query = querySampleValue(loc.search);
    if (flagOn(query)) return true;
    if (flagOff(query)) return false;
    if (!storage) return false;
    try {
      return flagOn(storage.getItem(SAMPLE_FLAG));
    } catch (e) {
      return false;
    }
  }

  function rememberSampleFlag(loc, storage) {
    loc = loc || {};
    var auth = authApi();
    if (!storage || !auth || !auth.isLocalReviewHost(loc.hostname)) return;
    var query = querySampleValue(loc.search);
    try {
      if (flagOn(query)) storage.setItem(SAMPLE_FLAG, '1');
      else if (flagOff(query)) storage.removeItem(SAMPLE_FLAG);
    } catch (e) {}
  }

  function loadStatus(win, signedIn) {
    var sessionStore = null;
    try {
      sessionStore = win.sessionStorage;
    } catch (e) {}
    rememberSampleFlag(win.location || {}, sessionStore);
    var previewSession = readPreviewSession(sessionStore);
    if (signedIn && previewSession && typeof win.fetch === 'function') {
      return Promise.all([
        fetchJson(win.fetch.bind(win), API + '/api/membership-preview/me', previewSession.session_token),
        fetchJson(win.fetch.bind(win), API + '/api/membership-preview/me/usage', previewSession.session_token),
      ]).then(
        function (pair) {
          if (pair[0].status === 401 || pair[1].status === 401) {
            clearPreviewSession(sessionStore);
            return unavailableStatus('Membership details are unavailable. Refresh sign-in or open My usage.');
          }
          if (!pair[0].ok && !pair[1].ok) {
            return unavailableStatus('Membership details are unavailable. Refresh sign-in or open My usage.');
          }
          var mapped = statusFromResponses(pair[0].ok ? pair[0].body : null, pair[1].ok ? pair[1].body : pair[0].body, Date.now());
          mapped.needsRefresh = false;
          mapped.localSample = false;
          mapped.sample = false;
          return mapped;
        },
        function () {
          return unavailableStatus('Membership details are unavailable. Refresh sign-in or open My usage.');
        }
      );
    }
    if (!signedIn && sampleReviewEnabled(win.location || {}, sessionStore)) {
      var sample = localSampleStatus(Date.now());
      sample.localSample = true;
      sample.sample = true;
      sample.preview = false;
      return Promise.resolve(sample);
    }
    var missing = unavailableStatus(
      signedIn
        ? 'Membership details are unavailable. Refresh sign-in or open My usage.'
        : 'Sign in to load membership details, or open explicit sample review.'
    );
    missing.needsRefresh = !!signedIn;
    return Promise.resolve(missing);
  }

  function icon(kind) {
    if (kind === 'membership') {
      return '<svg class="oms-ico" viewBox="0 0 24 24" fill="none" stroke="#c4b5fd" stroke-width="1.8" aria-hidden="true"><path d="M12 3l7 3v5c0 5-3.2 8.4-7 10-3.8-1.6-7-5-7-10V6l7-3z"/></svg>';
    }
    if (kind === 'allowance') {
      return '<svg class="oms-ico" viewBox="0 0 24 24" fill="none" stroke="#34d399" stroke-width="1.8" aria-hidden="true"><rect x="3" y="8" width="16" height="8" rx="2"/><path d="M19 10h2v4h-2"/><path d="M6 12h8"/></svg>';
    }
    if (kind === 'credits') {
      return '<svg class="oms-ico" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 8v8M9.5 10.5c.6-1 4.4-1 5 0s-1 2-2.5 2-3.2.8-2.5 2 4.4 1 5 0"/></svg>';
    }
    return '<svg class="oms-ico" viewBox="0 0 24 24" fill="none" stroke="#60a5fa" stroke-width="1.8" aria-hidden="true"><path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/></svg>';
  }

  function ensureCss(doc) {
    if (doc.getElementById(BAR_ID + '-css')) return;
    var style = doc.createElement('style');
    style.id = BAR_ID + '-css';
    style.textContent = CSS;
    (doc.head || doc.documentElement).appendChild(style);
  }

  function isMobile(win) {
    return !!(win.matchMedia && win.matchMedia('(max-width:767px)').matches);
  }

  function closePanel(bar) {
    if (!bar) return;
    var panel = bar.querySelector('.oms-panel');
    if (panel) panel.remove();
    var open = bar.querySelector('.oms-item[aria-expanded="true"]');
    if (open) open.setAttribute('aria-expanded', 'false');
    if (bar.ownerDocument && bar.ownerDocument.body) bar.ownerDocument.body.classList.remove('oms-panel-open');
  }

  function panelHtml(kind, status) {
    var history =
      '<a class="oms-history" href="' +
      USAGE_URL +
      '">View usage history</a>';
    var sample = status.localSample
      ? '<p class="oms-sample">' + SAMPLE_NOTE + '</p>'
      : status.preview
        ? '<p class="oms-sample oms-preview">' + PREVIEW_NOTE + '</p>'
        : '';
    if (!status.available) {
      return (
        '<h2>Membership</h2><p class="oms-note">' +
        status.reason +
        '</p><a class="oms-history" href="' +
        authApi().buildHandoffStart('') +
        '">Refresh sign-in</a>' +
        history +
        sample
      );
    }
    if (kind === 'membership') {
      return (
        '<h2>Membership</h2><p class="oms-hero" style="color:#e8e4ff">' +
        status.membership.value +
        '</p><p class="oms-muted">' +
        status.membership.sub +
        '</p>' +
        (status.membership.freeEnds ? '<div class="oms-row"><span>Free period ends</span><span>' + status.membership.freeEnds + '</span></div>' : '') +
        (status.membership.renewal ? '<div class="oms-row"><span>Renewal</span><span>' + status.membership.renewal + '</span></div>' : '') +
        (status.membership.chargeNote ? '<p class="oms-note">' + status.membership.chargeNote + '</p>' : '') +
        history +
        sample
      );
    }
    if (kind === 'allowance') {
      var meter =
        status.allowance.ratio == null
          ? ''
          : '<div class="oms-meter" style="width:100%;height:0.45rem;margin:0.4rem 0 0.8rem"><span style="width:' +
            Math.round(status.allowance.ratio * 100) +
            '%"></span></div>';
      return (
        '<h2>Free allowance</h2><p class="oms-hero">' +
        (status.allowance.left ? status.allowance.left + ' left' : 'Unavailable') +
        '</p><p class="oms-muted">' +
        (status.allowance.total
          ? 'of your ' + status.allowance.total + (status.localSample ? ' sample free allowance' : ' free allowance')
          : 'Allowance details are unavailable.') +
        '</p>' +
        meter +
        '<div class="oms-row"><span>AI usage</span><span>' +
        (status.usage.ai == null ? 'Unavailable' : status.usage.ai + ' uses') +
        '</span></div>' +
        '<div class="oms-row"><span>Text messages</span><span>' +
        (status.usage.sms == null ? 'Unavailable' : status.usage.sms + ' segments') +
        '</span></div>' +
        (status.membership.freeEnds ? '<div class="oms-row"><span>Free period ends</span><span>' + status.membership.freeEnds + '</span></div>' : '') +
        (status.membership.chargeNote ? '<p class="oms-note">' + status.membership.chargeNote + '</p>' : '') +
        history +
        sample
      );
    }
    if (kind === 'credits') {
      return (
        '<h2>Credits</h2><p class="oms-hero" style="color:#fbbf24">' +
        status.credits.value +
        '</p><p class="oms-muted">' +
        (status.credits.balanceLabel || 'Estimated credit value. This may include free credits.') +
        '</p>' +
        history +
        sample
      );
    }
    return (
      '<h2>Usage</h2><p class="oms-hero" style="color:#93c5fd">' +
      status.usage.value +
      '</p><p class="oms-muted">Estimated cost for ' +
      (status.usage.periodLabel === 'Last 7 days' ? 'the last 7 days' : 'this period') +
      '</p>' +
      '<div class="oms-row"><span>AI usage</span><span>' +
      (status.usage.ai == null ? 'Unavailable' : status.usage.ai + ' uses') +
      '</span></div>' +
      '<div class="oms-row"><span>Text messages</span><span>' +
      (status.usage.sms == null ? 'Unavailable' : status.usage.sms + ' segments') +
      '</span></div>' +
      history +
      sample
    );
  }

  function openPanel(win, bar, kind, status, button) {
    var existing = bar.querySelector('.oms-panel');
    var already = button.getAttribute('aria-expanded') === 'true';
    closePanel(bar);
    if (already) return;
    button.setAttribute('aria-expanded', 'true');
    win.document.body.classList.add('oms-panel-open');
    var panel = win.document.createElement('div');
    panel.className = 'oms-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', button.getAttribute('aria-label') || 'Membership details');
    panel.innerHTML = '<button type="button" class="oms-close" aria-label="Close">×</button>' + panelHtml(kind, status);
    bar.appendChild(panel);
    panel.querySelector('.oms-close').addEventListener('click', function () {
      closePanel(bar);
      button.focus();
    });
    if (existing) {
      /* replaced */
    }
  }

  function hideBar(win) {
    var doc = win.document;
    var bar = doc.getElementById(BAR_ID);
    if (bar) bar.remove();
    doc.body.classList.remove('oms-status-open-mobile');
  }

  function statusKey(status, mobile) {
    return [
      mobile ? 'm' : 'd',
      status.available ? '1' : '0',
      status.localSample ? '1' : '0',
      status.preview ? '1' : '0',
      status.membership.value,
      status.membership.sub,
      status.allowance.value,
      status.credits.value,
      status.usage.value,
    ].join('|');
  }

  function renderBar(win, status) {
    var doc = win.document;
    ensureCss(doc);
    var mobile = isMobile(win);
    var bar = doc.getElementById(BAR_ID);
    var key = statusKey(status, mobile);
    if (bar && bar.getAttribute('data-status-key') === key && bar.querySelector('.oms-item')) {
      if (mobile) doc.body.classList.add('oms-status-open-mobile');
      else doc.body.classList.remove('oms-status-open-mobile');
      return;
    }
    if (!bar) {
      bar = doc.createElement('div');
      bar.id = BAR_ID;
    }
    bar.className = mobile ? 'oms-mobile' : 'oms-desktop';
    bar.setAttribute('data-status-key', key);
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'Membership status');
    var items = [
      { kind: 'membership', label: 'Membership', value: status.membership.value, sub: status.membership.sub },
      { kind: 'allowance', label: 'Free allowance', value: status.allowance.value, sub: status.allowance.sub, ratio: status.allowance.ratio },
      { kind: 'credits', label: 'Credits', value: status.credits.value, sub: status.credits.sub },
      { kind: 'usage', label: 'Usage', value: status.usage.value, sub: status.usage.sub },
    ];
    var html = '<div class="oms-bar">';
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      html +=
        '<button type="button" class="oms-item" data-kind="' +
        item.kind +
        '" aria-expanded="false" aria-label="' +
        item.label +
        '">' +
        icon(item.kind) +
        '<span class="oms-copy"><span class="oms-value">' +
        item.value +
        '</span><span class="oms-sub">' +
        item.sub +
        '</span>' +
        (item.kind === 'allowance' && item.ratio != null
          ? '<span class="oms-meter"><span style="width:' + Math.round(item.ratio * 100) + '%"></span></span>'
          : '') +
        '</span></button>';
    }
    html += '</div>';
    if (status.localSample) html += '<span class="oms-badge">Sample</span>';
    else if (status.preview && status.available) html += '<span class="oms-badge oms-preview">Preview</span>';
    bar.innerHTML = html;
    if (mobile) {
      doc.body.appendChild(bar);
      doc.body.classList.add('oms-status-open-mobile');
    } else {
      doc.body.classList.remove('oms-status-open-mobile');
      var header = doc.querySelector('header') || doc.querySelector('nav[aria-label="Primary"]');
      if (header && header.parentNode) header.parentNode.insertBefore(bar, header.nextSibling);
      else doc.body.insertBefore(bar, doc.body.firstChild);
    }
    var buttons = bar.querySelectorAll('.oms-item');
    for (var b = 0; b < buttons.length; b++) {
      buttons[b].addEventListener('click', function (event) {
        openPanel(win, bar, event.currentTarget.getAttribute('data-kind'), status, event.currentTarget);
      });
    }
  }

  function paint(win) {
    if (!win || !win.document || !win.document.body) return Promise.resolve(false);
    var auth = authApi();
    if (!previewOn(win)) {
      hideBar(win);
      return Promise.resolve(false);
    }
    var session = auth && auth.readSession(win.localStorage, Date.now());
    var sessionStore = null;
    try {
      sessionStore = win.sessionStorage;
    } catch (e) {}
    rememberSampleFlag(win.location || {}, sessionStore);
    var sampleMode = sampleReviewEnabled(win.location || {}, sessionStore);
    if (!session && !sampleMode) {
      hideBar(win);
      try {
        if (auth && auth.signOutPreview) auth.signOutPreview(win, win.sessionStorage);
        else clearPreviewSession(win.sessionStorage);
      } catch (e2) {}
      return Promise.resolve(false);
    }
    if (!session) {
      try {
        clearPreviewSession(win.sessionStorage);
      } catch (e3) {}
    }
    return loadStatus(win, !!session).then(function (status) {
      renderBar(win, status);
      return true;
    });
  }

  function bind(win) {
    if (!win || win.__omniMembershipStatusBound) return;
    win.__omniMembershipStatusBound = true;
    win.document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') closePanel(win.document.getElementById(BAR_ID));
    });
    win.document.addEventListener('click', function (event) {
      var bar = win.document.getElementById(BAR_ID);
      if (!bar || bar.contains(event.target)) return;
      closePanel(bar);
    });
    win.addEventListener('resize', function () {
      paint(win);
    });
  }

  function boot(win) {
    if (!win || !win.document) return;
    bind(win);
    var start = function () {
      paint(win);
    };
    if (win.document.readyState === 'loading') win.document.addEventListener('DOMContentLoaded', start);
    else start();
  }

  var api = {
    SESSION_KEY: SESSION_KEY,
    USAGE_URL: USAGE_URL,
    SAMPLE_FLAG: SAMPLE_FLAG,
    SAMPLE_NOTE: SAMPLE_NOTE,
    PREVIEW_NOTE: PREVIEW_NOTE,
    sampleReviewEnabled: sampleReviewEnabled,
    rememberSampleFlag: rememberSampleFlag,
    loadStatus: loadStatus,
    statusFromResponses: statusFromResponses,
    localSampleStatus: localSampleStatus,
    unavailableStatus: unavailableStatus,
    planLabel: planLabel,
    chargeNote: chargeNote,
    formatWhen: formatWhen,
    readPreviewSession: readPreviewSession,
    clearPreviewSession: clearPreviewSession,
    paint: paint,
    boot: boot,
  };

  if (typeof module === 'object' && module && module.exports && typeof document === 'undefined') {
    module.exports = api;
  }
  if (typeof document !== 'undefined') {
    root.omniMembershipStatusPaint = function () {
      paint(root);
    };
    api.boot(root);
  }
})(typeof window !== 'undefined' ? window : this);
