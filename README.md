# BriefReady

Paste a vague client project request, get a draft brief with confirmed requirements, unclear wording, and missing decisions.

## What it does

BriefReady is a client-side tool for freelancers who receive short, vague client messages (e.g. "Build a modern website quickly"). Paste the request and BriefReady identifies:

- **Confirmed** — what the client clearly stated (with exact words quoted)
- **Unclear** — vague terms like "modern", "ASAP", "simple" that need clarification
- **Missing** — important decisions never mentioned (pages, deadline, budget, contact form, login, etc.)

It then generates an editable draft brief, a deliverables checklist, and a sorted list of questions to send to the client — all copyable or downloadable as a text file.

## Privacy

Everything runs in your browser. No login, no server, no data is saved or sent anywhere. No API keys required.

## Tech stack

- React 18 + TypeScript + Vite
- Plain CSS
- Rule-based detection (no LLM, no AI, no external APIs)
- Vitest for unit tests

## Deploy

Build: `npm run build` → output to `dist/`
Deploy the `dist/` folder to Vercel, Netlify, or GitHub Pages.

## Tests

`npm run test` (Vitest)
