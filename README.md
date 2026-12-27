# Institute of Mature Imagination (IMI)

**Domain:** https://instituteofmatureimagination.org (also .com)  
**Path on PC:** `product/_w2_push/imi/`  
**GitHub:** `ThePuzzler-OMNI/institute-of-mature-imagination`

## What this is

Searchable, trustworthy archive surface for **X Spaces** and public conversation records — father's idea, stewarded by thePuzzler. Sister to One Mission and Intek Space.

## Network template kit (Q-NET-ADOPT-IMI · 2026-08-05)

Aligned to `product/docs/NETWORK_TEMPLATE_KIT_v1_2026-08-05.md`:

| Rule | IMI |
|------|-----|
| `--page-max: 56rem` | `css/page-layout.css` |
| Explicit chrome CSS | `js/site-chrome.js` (not Tailwind-only hamburger) |
| Desktop hamburger always on | yes |
| Sisters omit self | registry + runtime filter |
| Accent | void / violet accent / cyan glow (not hive, not apple) |

Smoke: https://instituteofmatureimagination.org/ · desktop hamburger · Escape closes menu · footer sisters = OM · Intek · Foundation · Exchange (no IMI self).

## Get OMNI

Invite order on IMI: the Lord / Creator (One pinnacle) · Mission · OMNI Grok-Bot as door/servant.

- https://onemissionnetworkandinstitute.org
- https://x.ai/bot/HAIGA0nUYgv85CtV5SMWa

The bot may take the question; the archive stays with the steward. Tool, not throne. Not a marketplace swarm.

## Status

- **v0.1** static site with seed archive + client search  
- Home / About / Videos carry a mid-page OMNI Grok-Bot invite (Lord · Mission · door/servant)
- Online @grok described a site in chat (2026-07-25) but **never wrote files** — this folder is the real source of truth  
- Deploy: Vercel import this repo → attach custom domain in Vercel → point GoDaddy DNS

## Local preview

Open `index.html` in a browser, or:

```bash
npx --yes serve .
```

## Membership preview (local review)

The membership preview is off by default, including on the production site. Signed-in members keep the existing profile name link and Sign out control.

To review the enabled preview locally:

```bash
npx --yes serve .
```

Then open `http://localhost:3000/?OMNI_MEMBERSHIP_PREVIEW=1` and sign in with the existing handoff. Signed-in members see their own preview data, or a neutral unavailable state if the member session is missing. To review the fictional sample bar, open `http://localhost:3000/?OMNI_MEMBERSHIP_PREVIEW=1&OMNI_MEMBERSHIP_SAMPLE=1` while signed out. Sample values are never substituted for a signed-in member. Detail panels link to the shared hub usage view:

`https://onemissionnetworkandinstitute.org/profile.html#my-usage`

Turn the preview off with `?OMNI_MEMBERSHIP_PREVIEW=0`. Production hosts ignore the flag. This site does not send preview writes to the live backend. Local review stays on localhost only. Production configuration does not allow localhost origins. Sign-out revokes the preview session on the server and still completes the existing hub sign-out if that revoke is slow or fails.

## Deploy (steward / Build)

1. Repo pushed to GitHub  
2. vercel.com → New Project → Import Git repo  
3. Root directory = repo root (this folder)  
4. Deploy → Domains → add `instituteofmatureimagination.org`  
5. GoDaddy DNS: CNAME/A records Vercel shows  

Build Grok does **not** have your Vercel password; empty Vercel + “connected to Grok” ≠ file push.

## Grok web cook (preferred for public HTML)

| Item | Value |
|------|--------|
| GitHub | `ThePuzzler-OMNI/institute-of-mature-imagination` |
| Deploy | Vercel ← push `main` |
| Steward UI | One Mission Cmd Cntr → **Sites** → IMI card → Copy prompt |
| Rule | Public files only · no secrets · **this site only** in that chat |

See workspace `docs/SITES_GROK_WEB_COOK.md`.
