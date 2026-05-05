# SubFix AI

> **Translate, clean and polish messy subtitles into natural Indonesian.**

SubFix AI is an AI-powered subtitle fixer for `.srt`, `.vtt` and `.txt` files. It cleans broken OCR / auto-translation results, translates foreign-language lines into natural Indonesian, **preserves every timestamp byte-for-byte**, and exports a polished subtitle file ready for video upload.

It uses **Groq** (default) for fast cheap inference (e.g. `llama-3.3-70b-versatile`) and falls back to **OpenAI** if Groq fails or isn't configured.

---

## Features

- **Upload anything** - SRT, VTT, TXT, or pasted transcript text. Format is auto-detected.
- **Mixed-language detection** - flags lines that mix Mandarin / Korean / Japanese / English with Indonesian.
- **OCR garbage detection** - catches `Error 500`, `layanan kesehatan`, repeated characters, etc.
- **6 processing modes**:
  - **Quick Fix** - clean obvious garbage and grammar.
  - **Translate Only** - translate foreign text, keep structure.
  - **Natural Polish** - cinematic, natural Indonesian (default).
  - **Drama Subtitle** - emotional / short / drama style for Chinese / Korean short drama.
  - **Strict** - very close to the original.
  - **Viral Caption** - punchy phrasing for Reels / TikTok / Shorts.
- **Chunked AI processing** - 80-block chunks (configurable), retries up to 3× with stricter prompts, validation, and SRT reconciliation that locks timestamps. Falls back to original timestamps + cleaned text if a chunk keeps failing.
- **Live progress** via Server-Sent Events: total / processed / failed chunks, repaired lines, current chunk.
- **Split-screen editor** - search, "only suspicious" filter, manual edit per line, single-click `Translate` / `Polish` / `Clean` regenerate buttons.
- **Validation before export** - every block has number, timestamp and text; AI preambles like "Berikut hasilnya" / markdown fences are stripped.
- **Export** as `.srt`, `.vtt` or `.txt` with naming convention `originalname_indonesia_polished.srt` and optional sync offset.
- **Recent projects** stored locally per browser.
- **Glossary** for character / brand / proper-noun rendering.
- **Profanity tone control** (soft / normal / strong) and max-line-length cap.
- **Premium dark UI** - glassmorphism + neon green/blue accents, mobile responsive.

---

## Tech stack

- **Next.js 14 (App Router)** - both the frontend pages and the backend API routes.
- **TypeScript** strict mode.
- **TailwindCSS** for styling, custom glassmorphism + neon palette.
- **Groq SDK** + **OpenAI SDK** for AI calls (provider abstracted in `src/lib/ai/provider.ts`).
- **EventSource (SSE)** for progress streaming.
- All persistence is on the local filesystem under `storage/` - no DB required.

---

## Installation

```bash
git clone https://github.com/OverHzn/subfix-ai.git
cd subfix-ai
cp .env.example .env.local
# Edit .env.local and put your Groq API key in GROQ_API_KEY
npm install
```

Node 18.18+ required (Node 20+ recommended).

### Add your Groq API key

1. Visit https://console.groq.com/keys
2. Click **Create API Key** and copy the value.
3. Open `.env.local` and set:
   ```
   GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxxxxxx
   GROQ_MODEL=llama-3.3-70b-versatile
   ```
4. (Optional) Add an OpenAI key to enable automatic fallback when Groq fails:
   ```
   OPENAI_API_KEY=sk-xxxxxxxx
   OPENAI_MODEL=gpt-4o-mini
   ```

---

## Run locally

```bash
npm run dev
# → http://localhost:3000
```

Production build:

```bash
npm run build
npm run start
```

Useful scripts:

- `npm run lint` - ESLint
- `npm run typecheck` - TypeScript strict typecheck
- `npm run build` - Next.js production build

---

## How to use

### Upload a subtitle

- Drop a `.srt`, `.vtt` or `.txt` file onto the upload area, or click to choose.
- Or expand **Or paste subtitle text directly** and paste a transcript. SubFix will guess the format from the content (looks for `WEBVTT` and `-->`).

### Pick a mode

- **Natural Polish** is the safest default for most messy/auto-translated subtitles.
- **Drama Subtitle** is best for short Chinese/Korean drama clips.
- **Viral Caption** is best for Reels/TikTok captions.
- **Translate Only** if you only want translation, not rewriting.
- **Quick Fix** to scrub OCR garbage without changing tone.
- **Strict** when you must preserve the original meaning literally.

### Adjust advanced settings (optional)

- **Profanity tone**, **max chars per line**, **sync offset (± ms)**.
- **Custom style prompt** - any free-form note appended to the system prompt.
- **Glossary** entries - force `from → to` mappings for character names, brands, places.

### Edit by hand

- The split editor shows the original (left) and the polished Indonesian (right).
- Click any block on the right to edit lines manually.
- Per-block buttons: **↻ Translate**, **↻ Polish**, **⚑ Clean** to re-run only that block.
- Use **Search** and the **Only suspicious** toggle to focus on the lines that need attention.

### Export the polished SRT

- Pick **Format** (`.srt` / `.vtt` / `.txt`).
- Pick **Variant**:
  - `Indonesian polished` → final cinematic output (default)
  - `Indonesian fixed` → same output but file suffixed `_indonesia_fixed`
  - `Original` → re-emit the original blocks (handy for diffing)
- Optional **Sync offset (ms)** - shifts every timestamp ± ms at export time. Original blocks are never mutated.
- File name follows the spec: `originalname_indonesia_polished.srt` / `originalname_indonesia_fixed.srt`.

---

## Important AI prompt logic

Every chunk is sent with this system instruction (verbatim, see `src/lib/ai/modes.ts`):

> You are a professional Indonesian subtitle translator and editor. Fix the following subtitle chunk.
> Rules:
> - Preserve the EXACT SRT numbering.
> - Preserve the EXACT timestamps.
> - Translate all non-Indonesian dialogue into natural Indonesian.
> - Fix broken Indonesian machine translation.
> - Remove OCR garbage words.
> - Keep dialogue concise and natural.
> - Do not add explanations.
> - Do not remove subtitle blocks.
> - If a line is impossible to understand, replace ONLY that dialogue with `'...'`.
> - Output VALID SRT only.

Per mode, an additional style block is appended (drama-style, viral-caption-style, etc), plus profanity / line-length / glossary / custom rules.

### Chunking and validation

- Chunks of `CHUNK_SIZE` blocks (default 80, configurable in `.env`).
- Each chunk is retried up to `MAX_RETRIES` times (default 3) with a stricter prompt on retry.
- AI output is sanitized (markdown fences stripped, "Here is..."/"Berikut..." preambles removed).
- The output SRT is parsed and **reconciled by index** with the input chunk - i.e. SubFix only takes the AI's text lines, never its timestamps. This makes it impossible for the AI to drift timestamps.
- If a chunk fails all retries, SubFix falls back to original timestamps + cleaned-up original text (line repeats compressed) so the export is never broken.

### Validation before export

- Every block has a number, a timestamp `HH:MM:SS,mmm --> HH:MM:SS,mmm`, and at least one line.
- Empty lines are replaced with `...`.
- Numbering is rewritten 1..N.

---

## VPS deployment (PM2 + Nginx)

This is the recommended setup for a small Ubuntu/Debian VPS.

### 1. Install Node.js 20

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
```

### 2. Install pm2 + nginx

```bash
sudo npm install -g pm2
sudo apt install -y nginx
```

### 3. Get the code on the server

```bash
sudo mkdir -p /var/www && sudo chown $USER /var/www
cd /var/www
git clone https://github.com/OverHzn/subfix-ai.git
cd subfix-ai
cp .env.example .env.local
# edit .env.local and add GROQ_API_KEY
npm ci
npm run build
```

### 4. Run with PM2

```bash
pm2 start "npm run start" --name subfix-ai --time
pm2 save
pm2 startup systemd
# Run the command pm2 prints back to enable boot start.
```

Useful PM2 commands: `pm2 logs subfix-ai`, `pm2 restart subfix-ai`, `pm2 status`.

### 5. Reverse-proxy with Nginx

Create `/etc/nginx/sites-available/subfix-ai`:

```nginx
server {
    listen 80;
    server_name subfix.example.com;

    client_max_body_size 30m;

    location / {
        proxy_pass         http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header   Upgrade           $http_upgrade;
        proxy_set_header   Connection        "upgrade";
        proxy_set_header   Host              $host;
        proxy_set_header   X-Real-IP         $remote_addr;
        proxy_set_header   X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto $scheme;
        proxy_buffering    off;                       # important for SSE progress
        proxy_read_timeout 1h;
    }
}
```

Enable + reload:

```bash
sudo ln -s /etc/nginx/sites-available/subfix-ai /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

### 6. (Optional) Free TLS via Let's Encrypt

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d subfix.example.com
```

---

## Configuration reference (`.env.local`)

| Variable | Default | What it does |
| --- | --- | --- |
| `GROQ_API_KEY` | _required_ | Groq API key. |
| `GROQ_MODEL` | `llama-3.3-70b-versatile` | Groq model name. |
| `OPENAI_API_KEY` | _empty_ | Optional OpenAI fallback. |
| `OPENAI_MODEL` | `gpt-4o-mini` | OpenAI model name. |
| `MAX_UPLOAD_MB` | `25` | Max upload size for files / pasted text. |
| `CHUNK_SIZE` | `80` | Subtitle blocks per AI chunk (50-100 recommended). |
| `MAX_RETRIES` | `3` | Retries per chunk before fallback. |
| `CONCURRENCY` | `2` | Concurrent AI requests. |
| `STORAGE_DIR` | `storage` | Folder used for job persistence. |
| `JOB_TTL_MINUTES` | `120` | Auto-delete finished jobs after N minutes (`0` to keep forever). |

---

## Troubleshooting

- **`No AI provider configured`** - put `GROQ_API_KEY` (or `OPENAI_API_KEY`) into `.env.local` and restart `npm run dev`. You can verify with `curl http://localhost:3000/api/health`.
- **Upload returns 413** - bump `MAX_UPLOAD_MB` and the Nginx `client_max_body_size` limit.
- **Progress bar stops updating** - SSE is disabled by some reverse-proxies. Make sure `proxy_buffering off;` and `proxy_read_timeout 1h;` are set in Nginx (see above).
- **Garbled (mojibake) characters** - your file is likely not UTF-8. Convert it with `iconv -f WINDOWS-1252 -t UTF-8 in.srt > out.srt` (adjust the source encoding) before uploading.
- **AI returns commentary like "Berikut hasilnya"** - SubFix already strips these on parse, but you can also rerun the affected block via the per-block **↻ Polish** / **↻ Translate** button.
- **A chunk failed** - check the **Failed chunks** stat. SubFix automatically falls back to the original timestamps + cleaned-up original text, so the export remains valid; click **Re-run** to retry.

---

## License

MIT.
