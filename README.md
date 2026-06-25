# PortfolioIQ

> Touch-first AI portfolio rebalancer — powered by AWS Bedrock (Claude Sonnet 4)

A local-deployment wealth management kiosk for financial advisors and self-service investors. No keyboard required — every interaction is driven by tap targets, sliders, and AI insight chips. All AI calls are routed through AWS Bedrock using `saml2aws` credentials.

---

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Prerequisites](#prerequisites)
- [Project Structure](#project-structure)
- [Installation](#installation)
- [Running the App](#running-the-app)
- [Screens](#screens)
- [AI Integration](#ai-integration)
- [Customer Data](#customer-data)
- [Troubleshooting](#troubleshooting)
- [Fresh Setup on a New Machine](#fresh-setup-on-a-new-machine)

---

## Overview

PortfolioIQ is a React single-page application backed by a local Express server. The frontend runs on Vite's dev server; the backend proxies all Claude AI calls to AWS Bedrock. There is no cloud deployment, no database, and no API keys to manage — AWS credentials are supplied entirely by `saml2aws`.

**Key design constraints:**

- Zero keyboard input — all interactions are buttons, sliders, and chips
- Designed for 27–55 inch landscape touch screens or large tablets
- Local deployment only — not intended for internet-facing hosting
- All AI inference via AWS Bedrock using the same model as `test.py`

---

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                    Browser (React)                   │
│              http://localhost:5173                   │
└────────────────────────┬────────────────────────────┘
                         │ fetch /api/claude
                         ▼
┌─────────────────────────────────────────────────────┐
│            Vite Dev Server (proxy only)              │
│         forwards /api/claude → localhost:3456        │
└────────────────────────┬────────────────────────────┘
                         │ POST /api/claude
                         ▼
┌─────────────────────────────────────────────────────┐
│           Express Server  (server.js)                │
│              http://localhost:3456                   │
│   reads ~/.aws/credentials  ←  saml2aws login        │
└────────────────────────┬────────────────────────────┘
                         │ AWS SDK InvokeModelCommand
                         ▼
┌─────────────────────────────────────────────────────┐
│                  AWS Bedrock                         │
│   us.anthropic.claude-sonnet-4-20250514-v1:0        │
│              region: us-west-2                       │
└─────────────────────────────────────────────────────┘
```

No API keys are stored anywhere in the project. No `.env` file is needed.

---

## Prerequisites

Install these once per machine before anything else.

### 1. Node.js

Version 18 or higher required.

```bash
node --version   # should print v18.x or higher
```

Download from [nodejs.org](https://nodejs.org) or use a version manager like `nvm`.

### 2. saml2aws

```bash
# macOS
brew install saml2aws

# Linux (replace X.X.X with latest release from GitHub)
wget https://github.com/Versent/saml2aws/releases/latest/download/saml2aws_linux_amd64.tar.gz
tar -xzvf saml2aws_linux_amd64.tar.gz
sudo mv saml2aws /usr/local/bin/
```

Full instructions: [github.com/Versent/saml2aws](https://github.com/Versent/saml2aws)

### 3. Configure saml2aws (one-time per machine)

```bash
saml2aws configure
```

You will be prompted for your identity provider URL, role, region, and MFA settings. Use `us-west-2` as the region to match the Bedrock configuration in `server.js`.

---

## Project Structure

```
portfolio-ai/
├── server.js                  # Express server — handles all Bedrock API calls
├── package.json               # All dependencies for both frontend and server
├── vite.config.js             # Vite config — proxies /api/claude to localhost:3456
├── index.html                 # SPA entry point
├── eslint.config.js
├── README.md
├── public/
│   └── vite.svg
└── src/
    ├── main.jsx               # React entry point
    ├── App.jsx                # All screens and UI components
    ├── App.css                # (unused — styles are in App.jsx GlobalStyles)
    ├── index.css              # Body reset
    ├── assets/
    │   └── react.svg
    ├── hooks/
    │   └── useClaudeAI.js     # React hooks for Claude calls + debounced commentary
    └── lib/
        └── prompts.js         # All prompt builders and system prompt
```

### Key files explained

| File                       | Purpose                                                                                                                                                                                                                                        |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `server.js`                | Local Express server. Receives POST `/api/claude` from the frontend, builds the Bedrock `InvokeModelCommand`, and returns the response text. Logs token counts and latency to the terminal.                                                    |
| `src/hooks/useClaudeAI.js` | Two React hooks: `useClaudeAI()` for on-demand calls (insight panel, review screen) and `useDebouncedCommentary()` for live slider commentary with 1.8s debounce. Both handle abort/cancel on unmount.                                         |
| `src/lib/prompts.js`       | Single source of truth for every prompt sent to Claude. `buildPrompt(chip, customer, proposedAlloc)` maps chip labels to full prompts with injected customer context. `buildLiveCommentary()` builds the lightweight slider commentary prompt. |
| `vite.config.js`           | Proxies all `/api/claude` requests from the browser to `localhost:3456` so the AWS SDK call never runs in the browser.                                                                                                                         |

---

## Installation

Do this once after cloning or copying the project to a machine.

```bash
cd portfolio-ai
npm install
```

This single command installs everything — React, Vite, Recharts, Express, CORS, and the AWS SDK. There is no separate install step for the server vs the frontend.

> **Note:** `node_modules/` is never committed. `npm install` recreates it from `package.json` and `package-lock.json`. Commit `package-lock.json` to ensure identical versions across machines.

---

## Running the App

You need **two terminals open** every session.

### Step 1 — Refresh AWS credentials

```bash
saml2aws login
```

This writes fresh temporary credentials to `~/.aws/credentials`. Credentials typically expire after 1–8 hours depending on your organisation's policy. Re-run `saml2aws login` whenever you see a credentials error.

### Step 2 — Terminal 1: Start the Bedrock server

```bash
node server.js
```

Expected output:

```
  PortfolioIQ Bedrock server
  Listening on http://localhost:3456
  Model:  us.anthropic.claude-sonnet-4-20250514-v1:0
  Region: us-west-2
  AWS credentials: ~/.aws/credentials (saml2aws)
```

Each AI call logs to this terminal:

```
[Bedrock] 3.42s | in:312 out:128 | INVESTOR PROFILE: Name: Shawmak Paul Age: 32…
```

### Step 3 — Terminal 2: Start the frontend

```bash
npm run dev
```

Open `http://localhost:5173` in your browser (or touch screen browser).

---

## Screens

| Screen               | How to reach it                          | What the AI does                                                                                                      |
| -------------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| **Login**            | App start                                | —                                                                                                                     |
| **Dashboard**        | Tap a customer name card twice           | Tap any of the 4 AI insight chips on the right panel to open the AI drawer                                            |
| **Rebalancer**       | Tap "Rebalance Portfolio"                | Live 2-sentence commentary updates 1.8s after you stop moving a slider; 4 deep-analysis chips open the full AI drawer |
| **Asset Detail**     | Tap any allocation row on the dashboard  | Auto-fires a "Why This Fund?" analysis on screen open                                                                 |
| **Review & Confirm** | Tap "Review Changes →" in the rebalancer | Auto-fires a full rebalancing rationale summary on screen open                                                        |

### Navigation

- Every screen has a large **← Back** button top-left
- No browser back button is needed or relied upon
- Confirming a rebalance saves changes in memory and returns to the dashboard

---

## AI Integration

### Model

```
us.anthropic.claude-sonnet-4-20250514-v1:0
```

This is the inference profile ID, identical to `test.py`. It requires on-demand access to be enabled in your AWS Bedrock console for `us-west-2`.

### Prompt chip → Claude call mapping

| Chip                  | Screen          | Prompt type                                     |
| --------------------- | --------------- | ----------------------------------------------- |
| Explain My Portfolio  | Dashboard       | Full portfolio explanation for this investor    |
| What Should I Change? | Dashboard       | Top 2–3 specific rebalancing recommendations    |
| Am I On Track?        | Dashboard       | Projection vs goal assessment                   |
| Tax Tips              | Dashboard       | Country-specific tax optimisation               |
| Why This Allocation?  | Rebalancer      | Rationale for current proposed changes          |
| Make It Safer         | Rebalancer      | Conservative alternative with specific % shifts |
| Maximise Growth       | Rebalancer      | Growth-optimised alternative                    |
| Show Alternatives     | Rebalancer      | 3 alternative strategy options                  |
| Explain Further       | AI panel footer | Deeper follow-up on previous response           |
| Show Numbers          | AI panel footer | Numbers-focused follow-up                       |
| Alternatives          | AI panel footer | Alternative strategies follow-up                |
| _(auto)_              | Asset Detail    | Why this asset class suits this investor        |
| _(auto)_              | Review screen   | Summary of all proposed changes and rationale   |

### Changing the model or region

Edit these two constants at the top of `server.js`:

```js
const REGION = "us-west-2";
const MODEL_ID = "us.anthropic.claude-sonnet-4-20250514-v1:0";
```

### Tuning prompts

All prompts live in `src/lib/prompts.js`. Edit `SYSTEM_PROMPT` to change Claude's persona, or edit individual prompt builders to change what context is sent per chip.

---

## Customer Data

Customer data is currently hardcoded in `src/App.jsx` as the `CUSTOMERS` array. Each customer object has this shape:

```js
{
  id: 1,
  name: "Shawmak Paul",
  age: 32,
  location: "India",
  currency: "INR",          // INR | USD | AED
  goal: "Wealth Building",  // Wealth Building | Retirement | Education Fund
  horizon: 20,              // years
  monthly: "₹20,000",       // display string
  risk: "Moderate",         // Conservative | Moderate | Aggressive
  emergencyFund: "none",    // none | partial | full
  totalValue: 480000,
  summary: "...",           // short advisor note injected into every prompt
  allocation: [
    { class: "Large Cap Equity", pct: 35, value: 168000, color: "#0D9488" },
    // ...
  ]
}
```

To load customers from a CSV instead, use [PapaParse](https://www.papaparse.com/) — `npm install papaparse` — and parse the CSV on app load, mapping the columns to the shape above.

---

## Troubleshooting

### `saml2aws login` errors

- Ensure your identity provider URL is configured correctly: `saml2aws configure`
- Check your MFA app — the token must be entered within the time window
- If your organisation uses a custom IdP, consult your IT team for the correct `--idp-provider` flag

### `AWS credentials expired or missing`

Your session has expired. Re-run:

```bash
saml2aws login
```

Then restart `node server.js` — the AWS SDK picks up fresh credentials on startup.

### `ThrottlingException` / `Bedrock rate limit hit`

Bedrock on-demand has per-minute token limits. Wait 30–60 seconds and try again. For heavy usage, request a quota increase in the AWS console under **Bedrock → Model access → Quota**.

### `Cannot connect to localhost:3456`

`server.js` is not running. Open a terminal and run:

```bash
node server.js
```

### Vite proxy 502 / ECONNREFUSED

Same cause as above — `server.js` must be running before you open the browser.

### Model not available in region

Ensure Claude Sonnet 4 on-demand access is enabled in the AWS Bedrock console for `us-west-2`. Navigate to **Bedrock → Model access** and request access if needed.

---

## Fresh Setup on a New Machine

Complete checklist — copy this and run top to bottom:

```bash
# 1. Install Node.js 18+ (skip if already installed)
node --version

# 2. Install saml2aws (macOS shown — see Prerequisites for Linux)
brew install saml2aws

# 3. Configure saml2aws with your organisation's IdP (one-time)
saml2aws configure

# 4. Clone or copy the project
git clone <your-repo-url> portfolio-ai
cd portfolio-ai

# 5. Install all dependencies (frontend + server, one command)
npm install

# 6. Login to AWS
saml2aws login

# 7. Terminal 1 — start Bedrock server
node server.js

# 8. Terminal 2 — start frontend
npm run dev

# 9. Open in browser
# http://localhost:5173
```

**Every subsequent session (after machine restart or credential expiry):**

```bash
saml2aws login
node server.js    # Terminal 1
npm run dev       # Terminal 2
```

---

## Tech Stack

| Layer              | Technology                                                     |
| ------------------ | -------------------------------------------------------------- |
| Frontend framework | React 19 + Vite 7                                              |
| Charts             | Recharts 3                                                     |
| Styling            | CSS-in-JS via `<style>` tag in App.jsx                         |
| Fonts              | Syne (display) + DM Sans (body) via Google Fonts               |
| Local server       | Express 4 + CORS                                               |
| AI inference       | AWS Bedrock via `@aws-sdk/client-bedrock-runtime`              |
| AWS auth           | saml2aws → `~/.aws/credentials`                                |
| Model              | Claude Sonnet 4 (`us.anthropic.claude-sonnet-4-20250514-v1:0`) |
