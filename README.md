<div align="center">
  <img src="public/favicon.svg" width="64" height="64" alt="">
  <h1>Brain</h1>
  <p><strong>Shared project memory for coding agents</strong></p>
  <p>Claude Code &nbsp; · &nbsp; Cursor &nbsp; · &nbsp; Codex &nbsp; · &nbsp; OpenCode</p>
  <p><a href="#quick-start">Quick start</a> &nbsp; / &nbsp; <a href="GUIDE.md">Team guide</a> &nbsp; / &nbsp; <a href="DEMO.md">Walkthrough</a> &nbsp; / &nbsp; <a href="ARCHITECTURE.md">Architecture</a></p>
</div>

---

When you switch coding tools halfway through a bug fix, the next session can pick up the investigation. Brain brings back **what failed, what passed, and what still needs work**, along with the evidence behind each decision.

The TypeScript CLI and read-only dashboard run locally. A shared [Geniffy](https://docs.geniffy.com/recall/teams) space stores the records for each project. Brain has no runtime package dependencies and needs no build step or local database.

## Quick start

Use **Node.js 24.10 or newer**. For shared sessions, you’ll need a project space with human approval enabled under **Skills → Review** and a limited key for your team member. [Set up a space](GUIDE.md#project-owner) if you’re the project owner.

From the project folder in PowerShell, create your local configuration.

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
```

| Variable | Value |
| --- | --- |
| `BRAIN_SPACE` | Exact name of the shared project space |
| `BRAIN_MEMBER` | Your team alias |
| `GENIFFY_API_KEY` | Your limited key for this space |

Save the file, verify the connection, and start the dashboard.

```powershell
npm run brain -- doctor
npm start
```

Open [127.0.0.1:4317](http://127.0.0.1:4317) and enter the temporary **dashboard code** printed in the terminal. Keep your API key in the ignored `.env` file. Restart the server after configuration changes.

> **Exploring locally?** Run `npm test` without credentials to exercise the offline suite. The dashboard shows setup instructions until you connect a space.

## Pick up a task in another tool

Start with a short task name. Brain retrieves the latest handoff, related decisions, and earlier attempts.

```powershell
npm run brain -- start Codex "Cart rounding"
```

Record each result with the test that supports it. These example commands write to your configured space, so use your own observations.

```powershell
npm run brain -- save Codex "Cart rounding" attempt failed "Round after summing" "Checkout test still failed on fractional rows"
npm run brain -- save Codex "Cart rounding" fix successful "Round per line" "Checkout test passed on fractional rows"
```

[Leave a handoff](GUIDE.md#daily-workflow) with the files you changed, tests you ran, and remaining work. In a fresh Cursor session, reuse the same task name to retrieve it.

```powershell
npm run brain -- start Cursor "Cart rounding"
```

For a reproducible example, [run the cart regression walkthrough](DEMO.md) with the included fixture.

## Explore further

| Guide | What you’ll find |
| --- | --- |
| [Agent setup](GUIDE.md#agent-onboarding) | Connect each coding tool to the same space |
| [Session workflow](GUIDE.md#daily-workflow) | Write handoffs, track hypotheses, and correct outdated facts |
| [Architecture](ARCHITECTURE.md) | Follow the data from the CLI and dashboard to Geniffy |
| [Integration checklist](CHECKLIST.md) | Verify access, human review, and recall across tools |
