# AI Skills Digital Passport

[![ci](https://github.com/600kgs/ai-skills-passport/actions/workflows/ci.yml/badge.svg)](https://github.com/600kgs/ai-skills-passport/actions/workflows/ci.yml)

**[ქართული ვერსია](README.ka.md)**

BTU staff confirm a student's AI skill on the admin page. Seconds later the student has a new version of their multi-page PDF passport in BTU's design, its fingerprint is on the Solana blockchain, and anyone can check that the PDF is genuine, without an account and without having to trust our server.

Built by team **Git Happens** (Oto Sepashvili, Nika Loliashvili) for the BTU AI Skills Digital Passport hackathon, October 2026.

**Try it:** the live test deployment runs at **https://passport.btumarket.ge** (Solana devnet, test issuer). A real issued record: [/v/R24Z-0RS5-R8](https://passport.btumarket.ge/v/R24Z-0RS5-R8), and the same record on [Solana Explorer](https://explorer.solana.com/address/7ZtJ8CD3pacXJEDgLvwK4qhkwnWAMYjjkSvHigm6sUHB?cluster=devnet). A revoked version: [/v/W3HQ-A1PN-WA](https://passport.btumarket.ge/v/W3HQ-A1PN-WA).

| Passport cover | Skills page |
| --- | --- |
| ![Passport cover, generated from BTU's design](docs/img/passport-cover.jpg) | ![Skills page with BTU's stamps](docs/img/passport-skills.jpg) |

| Verify page (public) | Student page | Admin page |
| --- | --- | --- |
| ![Verify page](docs/img/verify.jpg) | ![Student page](docs/img/student.jpg) | ![Admin page](docs/img/admin.jpg) |

## What it does

- **BTU staff** add skill records on the admin pages: one at a time, from an Excel file, or from a workshop's list of who passed. Each person has a role (viewer, workshop editor, admin, superadmin), every record is checked before it is saved, and every action is logged with their name. New students and skills get their IDs from the system, and program and level are picked from BTU's official list.
- **Workshops and hackathons** that earn a skill are listed on the site, each with a link to its registration form.
- **Students** get one permanent Passport ID. Each confirmed skill issues a new version: a new PDF, a new verification code and a new on-chain record. They sign in with their BTU Google account, download their PDFs, get an email for every new version and can add the passport to LinkedIn in one click.
- **Employers** open the code from the PDF or its QR code and drop the PDF on the page. They get one of four answers: authentic and latest, authentic but outdated, modified, or unknown.

## Why a passport can be trusted

The whole point of the system is that a fake PDF gets caught, even if our server were lying.

1. **The browser checks, not us.** The verify page reads the record straight from Solana and hashes the PDF locally; the file is never uploaded. A command-line verifier does the same with no website at all: `pnpm --filter @passport/worker verify <file.pdf> <code>`.
2. **Only BTU's key can write.** Records are [Solana Attestation Service](https://github.com/solana-foundation/solana-attestation-service) attestations under a credential owned by BTU's authority key, which never touches the server. The server only holds a daily signing key.
3. **The domain vouches for the key.** The site publishes [`/.well-known/btu-passport-issuer.json`](https://passport.btumarket.ge/.well-known/btu-passport-issuer.json) over HTTPS, naming the authority, credential and schema. At rollout the same file moves to btu.edu.ge.
4. **A leaked key is contained.** `rotate-issuer` authorizes a new signing key and the chain itself rejects the old one (`SignerNotAuthorized`); every passport already issued keeps verifying. We ran it on the live system. `audit-chain` then lists any record our ledger doesn't know.
5. **Nothing personal on chain.** Each record holds only the PDF's SHA-256 and the version number.

## How it works

![Architecture](docs/architecture.svg)

Staff pages (role check, validate, write the ledger in Postgres) → **worker** issue job → render the PDF once with Gotenberg → hash → attestation on Solana → the version becomes "latest" only after the chain write succeeds → email the student. Issued PDFs are stored once and never re-rendered, because a re-render produces different bytes. Details: [architecture (English)](docs/ARCHITECTURE.md), [ქართული](docs/ARCHITECTURE.ka.md).

## The brief's demo scenarios

| Scenario | What happens | Where |
| --- | --- | --- |
| Add a new student | One passport with a permanent ID (BTU-AI-000125) | [records.ts](packages/ledger/src/records.ts) |
| First passport generation | Multi-page PDF in BTU's design; pages grow with the skills | [pdf/template.ts](apps/worker/src/pdf/template.ts) |
| New confirmed skill | Added or confirmed on the admin page, issued within seconds | [records.ts](packages/ledger/src/records.ts) |
| New skill appears | The student's passport gets a new version | [issue.ts](apps/worker/src/issue.ts) |
| Repeated upload | Record IDs are assigned by the system and never reused; a workshop list can't add a record twice | [registrations.ts](packages/ledger/src/registrations.ts) |
| Wrong student identifier | The record is refused with the reason; nothing is issued | [records.ts](packages/core/src/records.ts) |
| Passport update | Passport ID, first issue date and earlier skills are kept | [issue.ts](apps/worker/src/issue.ts) |
| New version issued | New PDF, new code, new attestation | [issue.ts](apps/worker/src/issue.ts), [chain.ts](apps/worker/src/chain.ts) |
| Check an unmodified PDF | "Authentic", checked in the browser against the chain | [verify page](apps/web/src/app/v/%5Bcode%5D), [chain-read.ts](packages/core/src/chain-read.ts) |
| Check a modified PDF | "Modified": one changed byte breaks the match | [verdict.ts](packages/core/src/verdict.ts) |
| Check issuer identity | Signer belongs to BTU's credential, named by the domain's issuer file | [issuer file](apps/web/src/app/.well-known/btu-passport-issuer.json/route.ts) |
| Check an old version | "Authentic, but a newer version exists" | [verdict.ts](packages/core/src/verdict.ts) |
| Student access | BTU Google sign-in; each student sees and downloads only their own PDFs | [me](apps/web/src/app/me/page.tsx), [pdf route](apps/web/src/app/api/pdf/%5Bcode%5D/route.ts) |
| Public verification | No login; the code or QR opens the record | [verify page](apps/web/src/app/v/%5Bcode%5D) |

From the optional extras: a QR code on every PDF page, an admin panel with staff roles (records, confirm or reject, passports, workshops, revoke, activity log), Excel import with a preview and Excel download, email notifications, LinkedIn sharing, and a cost plan for mainnet (daily Merkle batching).

## Measured

| What | Result |
| --- | --- |
| Confirm click to issued version, live server | about 3 s |
| Render + write to the chain | 1.6 to 2.5 s; 43 versions issued, 0 failed |
| One version on chain | 0.00172212 SOL deposit + 0.000005 SOL fee |
| Load test, web capped to the server's 2 CPU / 4 GB (local) | verify API about 700 req/s, verify page about 175 req/s, 0 errors at 1,000 concurrent |

5,000 versions a year is about 14 a day; one worker issues about 1,200 an hour. Full numbers and the scaling plan are in [the architecture doc](docs/ARCHITECTURE.md#7-scalability-5000-issues-and-updates-a-year).

## Stack

TypeScript everywhere, so the hashing and chain-reading code is the same on the server and in the verifier's browser. Next.js 16 (site), a Node worker with pg-boss (queue in Postgres), PostgreSQL 17 with Drizzle, Gotenberg (headless Chromium) for the PDF, `@solana/kit` + `sas-lib`, Better Auth (BTU Google accounts only), Brevo for email. Runs as Docker Compose behind Caddy on one VM; GitHub Actions runs typecheck, lint, about 190 tests and a build on every push, plus a live check that verifies real issued PDFs (and the forged one from the pitch) against the public chain, the way a third party would: `pnpm --filter @passport/worker test:live`.

```
apps/web        site: verify page, student page, admin, issuer file
apps/worker     issue queue, PDF, chain writes, revoke, email; scripts/ for keys and audits
packages/core   shared rules: record checks, roles, file parsing, codes, hashing, chain reads, verdicts
packages/ledger every database write staff make, under the issue lock
packages/db     schema and migrations
ops/            nightly backup script for the server
docs/           architecture (English, Georgian)
```

## Run it locally

Needs Node 24+, pnpm (via `corepack enable`) and Docker.

```bash
pnpm install
cp .env.example .env          # fill in Google OAuth and ADMIN_EMAILS
docker compose up -d          # Postgres on 5433, Gotenberg on 3100
pnpm --filter @passport/worker setup-issuer   # devnet keys, BTU credential and schema
pnpm dev                      # site on http://localhost:3000, worker alongside
pnpm test
```

Production uses `docker-compose.prod.yml` (web, worker, Postgres, Gotenberg, Caddy with automatic HTTPS).

## Before a real rollout

Honest limits of the test deployment: it runs on Solana devnet with a test issuer on our domain, over the free public devnet endpoint. A superadmin can revoke an issued version from the website (its chain record is closed, the verify page shows the reason, and the student gets a corrected version without the wrong skill). Nightly backups run on the server ([ops/passport-backup.sh](ops/passport-backup.sh), 14 days kept, restore tested) but stay on that same server, and monitoring is not switched on yet. The rollout plan: BTU's own authority key on a hardware wallet, a BTU domain before the first real passport (it is printed in every QR code), BTU's own Google sign-in, email sender and Solana provider, mainnet with daily batching, an off-site backup copy and alerts, then a gradual start with one group of students. See [section 8 of the architecture](docs/ARCHITECTURE.md#8-for-a-real-rollout).
