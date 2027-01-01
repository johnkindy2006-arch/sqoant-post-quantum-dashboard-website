# Sqoant

Solana's post-quantum countdown: a read-only dashboard about Solana's move to post-quantum signatures.

Independent project. Not affiliated with or endorsed by Solana, the Solana Foundation, or Anza.

## Run it

Needs Node 22.18 or later.

```sh
npm install
npm run dev        # http://localhost:5173
npm test           # unit and component tests
npm run build      # typecheck and production build into dist/
npm run preview    # serve the build on http://localhost:4173
npm run e2e        # browser tests on desktop and mobile; build first
```

`npm run e2e` needs Chromium once: `npx playwright install chromium`.

`dist/` is a static site. The host must serve `index.html` for unknown paths; `vercel.json` and `public/_redirects` do this for Vercel and Netlify.

## Settings

Copy `.env.example` to `.env`. All values are public and read at build time.

| Variable | Until it is set |
| --- | --- |
| `VITE_SQOANT_MINT` | The Token page says the token is not live. A malformed address counts as unset. |
| `VITE_REGISTRY_PROGRAM_ID`, `VITE_REGISTRY_RPC_URL` | The wallet check validates addresses but says backup keys can't be checked yet. Both are needed. |

Take the registry program ID only from an official source, and recheck the account layout in `src/lib/registry.ts` against the released program first. The RPC must accept browser requests, and its host must be added to `connect-src` in `vercel.json`; Solana's public mainnet RPC answers them with 403.

The link preview image is `public/social-card.png`; `npm run social-card` redraws it. Its address in `index.html` must be absolute, so change it there if the site moves to another domain.

## Where data comes from

| Data | Kind | Source |
| --- | --- | --- |
| Edgenet totals and 12-hour chart | Live, every 30 seconds | `https://edgenet.solana.com` |
| ML-DSA-44 count | Live sample, every 10 minutes | About 160 transactions spread evenly over the last 12 hours' transactions; each signature is classified by its size |
| Block stream | Live, every 5 seconds, only while it is on screen and not paused | Newest Edgenet blocks. There is no snapshot of it |
| Coin lists | Live, every minute | StackUp's documented read API and Glowpad's public API |
| Launch seals | Fetched once per visit and verified in the browser (`src/lib/seals.ts`) | The same two APIs, against the keys pinned in `src/data/launchpad-keys.ts` |
| Registry status | Live, every 10 minutes | `PROGRAM_ID` in `solana-program/pq-key-registry` |
| Roadmap, scheme sizes, explanations | Published, with a check date | `src/data/facts.ts` |

If Edgenet can't be reached, panels show `src/data/snapshot.json` with its date; coins fall back to `src/data/coins.json`. Refresh both with `npm run snapshot`, or one with `npm run snapshot -- coins` (or `edgenet`). If a launchpad changes its signing key, its seals will show as not matching until the pinned key is checked and updated by hand. After editing `src/data/facts.ts`, update `FACTS_CHECKED`. If Edgenet is reset, update `KNOWN_GENESIS`.

Each page's sub-sections are listed in `src/lib/pages.ts`; every `id` there must exist on the page. The signing demo uses random keys that stay in memory (`src/lib/lab.ts`).

When post-quantum signing goes live, the "not live" banner in `src/App.tsx` must be changed by hand. That is deliberate: it is a factual claim someone should verify.
