# Job Agent — Frontend

Next.js (App Router, TypeScript) review UI for the LinkedIn job-search pipeline. See the
[repo root README](../../README.md) for the full architecture and setup instructions, and
[`webapp/DEVPLAN.md`](../DEVPLAN.md) for this app's design/API reference.

## Development

```bash
npm install
npm run dev
```

Open [http://localhost:3005](http://localhost:3005). Requires the FastAPI backend in
`webapp/backend/` running on port 8000 — see the root README, or just run
`../start.sh` / `..\start.bat` from `webapp/` to start both at once.

Copy `.env.example` to `.env.local` if you need to point at a backend on a different host/port.
