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

## User feedback

I shared the live link with 3 people and asked for honest feedback. These are summaries of what they said.

- **Tester 1:** Liked the idea, especially for clients who cannot explain their needs. Suggested AI-generated briefs, PDF/Word export, saved briefs, sharing with the client, and better mobile use. Also said that anything the AI guesses should be shown separately from what the client confirmed.
- **Tester 2:** Found the website useful and easy to understand, and said they would consider using it as a freelancer. Suggested more features and more accurate results. No specific problems were reported.
- **Tester 3:** Liked the missing-decision detection, the question list, the priority levels and the editable brief. Suggested that the tool should recognise when the input is not a client request (for example, someone asking for freelancing tips) and should give examples and action plans.

**What I did with this feedback:** I kept the tool rule-based with no AI, so it never invents details, and it already shows what the client said separately from what is missing. I did not add accounts, saved briefs, sharing or PDF/Word export, because the tool has no server by design. Recognising non-client input and giving example answers are listed as limitations and future work.

## Live demo

https://briefready-pied-sigma.vercel.app/

## Tools and AI used

- React, TypeScript, Vite, Vitest (libraries and build tools)
- Claude: used to help plan the project and write my prompts
- OpenCode with a free Nemotron model: used to write most of the code from my prompts
- The tool itself uses no AI. It runs fixed rules in the browser.

## My contribution

I am the only member of Team Gurada. I decided what the tool does, wrote the prompts, ran and tested the code, found and reported bugs, deployed it, collected feedback from testers and wrote this documentation.

## Why this stack

- React and Vite: fast to build and easy to learn
- Rules in TypeScript in the browser: no server, so pasted text stays private
- Vitest: to test the rules
- Vercel: free hosting with HTTPS

## Limitations

- English only
- Works on fixed rules, so unusual wording can be missed
- Does not check whether the input is really a client request
- Always read the original request as well
