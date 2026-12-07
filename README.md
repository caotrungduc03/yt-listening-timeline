# YT Listening Timeline — Sentence-by-Sentence English Listening Practice

A web app for embedding YouTube videos/audio, pasting structured listening timelines, playing and looping individual sentences, adjusting playback speed, and saving lessons.

## Tech Stack

- **pnpm** + **Vite** + **React** + **TypeScript** + **Tailwind CSS** + **Vitest**
- **Local dev:** Vite middleware ([`server/localDataPlugin.ts`](server/localDataPlugin.ts)) reading/writing `.json` files directly in `data/`.
- **Production:** **Cloudflare Workers + Cloudflare KV** ([`worker/index.ts`](worker/index.ts), [`wrangler.jsonc`](wrangler.jsonc)).

## Setup & Local Development

```bash
pnpm install
pnpm dev
```

Open the URL shown by Vite (default: `http://localhost:5173`).

Verification commands:

```bash
pnpm typecheck
pnpm test
pnpm test:watch
pnpm build
```

## Deploy to Cloudflare Workers & KV

1. **Create a KV Namespace:**
   ```bash
   pnpm exec wrangler kv namespace create LESSONS_KV
   ```
   Copy the generated `id` into `kv_namespaces[0].id` in [`wrangler.jsonc`](wrangler.jsonc).

2. **Migrate existing `data/*.json` files to KV (optional):**
   ```bash
   pnpm cf:export-kv
   pnpm exec wrangler kv bulk put --binding=LESSONS_KV kv-bulk.json
   ```

3. **Environment Variables & Secrets:**
   - **Local `wrangler dev`:** copy `.env.example` to `.env` and run `pnpm worker:dev` (loads `.env` via `wrangler dev --env-file .env`).
   - **Production (CLI):** set non-sensitive variables under `vars` in [`wrangler.jsonc`](wrangler.jsonc), and set secrets via:
     ```bash
     pnpm worker:secrets
     pnpm exec wrangler secret put ADMIN_USERNAME
     ```
   - **Production (Cloudflare Dashboard):**
     - `ADMIN_USERNAME` and `ADMIN_PASSWORD` belong under **Settings → Variables and Secrets → Runtime variables and secrets** (configured as **Secrets**), enabling the browser's built-in HTTP Basic Auth prompt across the entire domain.
     - Do **not** place `ADMIN_USERNAME` or `ADMIN_PASSWORD` under **Build → Variables and secrets** (that section is only for build-time variables such as `PNPM_VERSION`).
   - Recommended: alternatively, enable **Cloudflare Access (Zero Trust)** on your domain to restrict access to your email only (no `ADMIN_USERNAME` / `ADMIN_PASSWORD` needed).

4. **Manual or Automatic Deployment & Logs:**
   - Manual deploy: `pnpm worker:deploy`
   - Tail production logs: `pnpm worker:logs`
   - Automatic deploy: Connect your GitHub repository to **Cloudflare Workers & Pages** in the Dashboard (Build command: `pnpm build`, Deploy command: `pnpm exec wrangler deploy`).

## Data & YouTube Notes

- Pasting a YouTube link that has already been saved will warn you and offer to open the existing lesson.
- YouTube videos must be **Public** or **Unlisted** with **Allow embedding** enabled. **Private** videos cannot be played on external websites.

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `Space` | Play / Pause (replays the current sentence if paused at its end) |
| `R` | Replay the selected sentence |
| `←` / `→` | Seek backward / forward 3 seconds (`Shift + ←/→`: ±5 seconds) |
| `↑` / `↓` | Select and play the previous / next sentence |
| `L` | Toggle sentence loop mode |
| `Ctrl + S` | Save the current lesson |
