# Deployment Guide

The commercial product is a **static SPA** (zero backend) plus one tiny **Cloudflare Worker** (CORS proxy). Both run on free tiers — operating cost is effectively zero.

## Architecture

```
Browser (SPA) ──fetch──▶ Cloudflare Worker (CORS proxy) ──▶ Yahoo Finance API
       │
       └──GitHub PAT──▶ GitHub API (direct, user's own repo)

Static assets hosted on: Cloudflare Pages (or GitHub Pages)
```

No server stores user data. The user's asset files live on their device (File System Access API) and their GitHub repo.

---

## 1. Build the SPA

```bash
cd frontend
# Set the CORS proxy URL (after deploying the worker in step 3).
VITE_YAHOO_CORS_PROXY="https://financing-yahoo-cors.<account>.workers.dev/" npm run build
```

Output lands in `frontend/dist/`. This is the entire app — pure static files.

## 2. Deploy to Cloudflare Pages

1. Push the repo to GitHub.
2. Cloudflare dashboard → Pages → Create project → Connect to Git.
3. Build settings:
   - **Framework preset:** None (static)
   - **Build command:** `cd frontend && npm ci && npm run build`
   - **Build output directory:** `frontend/dist`
   - **Environment variable:** `VITE_YAHOO_CORS_PROXY` = your worker URL (step 3)
4. Deploy. You get `https://<project>.pages.dev`.

Alternative: GitHub Pages — push `frontend/dist/` to the `gh-pages` branch (or use the `vite.config.ts` `base` option for a subpath).

## 3. Deploy the CORS proxy (Cloudflare Worker)

```bash
cd deploy/cors-proxy
npx wrangler deploy
```

Note the output URL (`https://financing-yahoo-cors.<account>.workers.dev/`). Use it as `VITE_YAHOO_CORS_PROXY` in step 1/2.

Free tier: 100,000 requests/day. The SPA caches prices for 1 hour (IndexedDB), so a single user makes ≤8 requests/day during market hours.

## 4. GitHub setup for users

Users create their own private repo (e.g. `my-assets`) and a fine-grained PAT with **Contents: read+write** scoped to that repo. They paste the PAT in onboarding; it's stored in `localStorage` only.

---

## Costs

| Component | Free tier | Expected usage |
|-----------|-----------|----------------|
| Cloudflare Pages | Unlimited static requests | All SPA traffic |
| Cloudflare Worker | 100k req/day | ≤8 req/user/day (price cache) |
| GitHub API | 5k req/hr/user | Sync only (rare) |

**Total: $0/month** for any realistic number of users.

---

## Local verification before deploy

```bash
cd frontend
npm run build     # must succeed
npm test          # 121+ tests green (1 pre-existing Dashboard failure is unrelated)
npm run preview   # serve dist/ locally, walk through onboarding → assets → sync
```

## Browser support

- **Full support:** Chrome, Edge (File System Access API)
- **Degraded:** Firefox, Safari — folder access falls back to manual file import/export (Phase 6+ enhancement)
