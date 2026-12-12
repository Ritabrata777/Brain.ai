# Brain

Studio1 Buildathon 2026 · PS 05 · Shared memory across coding agents

Brain is a local TypeScript CLI and read only dashboard. Geniffy stores every shared record. Without credentials the dashboard shows setup instructions. No example memories ship in the app.

## First run on Windows

Use Node 24.10 or newer. In PowerShell from the project folder run

```powershell
npm ci --offline
npm test
if (!(Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
npm run brain -- doctor
npm start
```

Open http://127.0.0.1:4317 and enter the temporary **dashboard code** printed in the terminal. Never enter a Geniffy key in the browser. Stop with Ctrl+C. Restart after changing .env. Port is configurable. No build or database installation required. An optional strict check with TypeScript 6 and @types/node installed is `tsc -p tsconfig.json`.

## Project owner

1. Choose a dedicated space such as team_brain_demo. Use another space for every other project, including tests. Brain uses aliases of up to 63 characters beginning with a letter or digit. Use simple names without personal information.
2. Follow [Geniffy team keys](https://docs.geniffy.com/recall/teams). From a separate trusted owner session with an account key supplied by a secret manager, issue one key per teammate. The request below transfers the result to a variable without printing it. Use a separate account environment outside the workspace. Never launch an agent or Brain with the owner credential.

```powershell
$headers = @{Authorization = "Bearer $env:GENIFFY_OWNER_KEY"}
$payload = @{space='team_brain_demo';name='dev1';expires_at=(Get-Date).AddDays(30).ToString('yyyy-MM-dd')} | ConvertTo-Json
$issued = Invoke-RestMethod -Method Post -Uri https://api.geniffy.com/v1/keys -Headers $headers -ContentType application/json -Body $payload
```

3. Transfer the one time value in `$issued.key` through your team's password manager. Verify the returned space. Clear the owner shell after provisioning. On the space page under API / End users manage remaining keys, expiry and revocation. Revoke immediately on departure or suspected disclosure. If the space needs content to appear, add a reviewed, non-sensitive project note in Geniffy first.
4. In Geniffy select the team space under Skills / Review. Turn on **Approve before agents use them** (also called Approve everything first). Inspect existing live skills and retire stale ones. Review draft evidence manually before approval. Brain checks GET /v1/review and refuses sessions if review_first is absent or false. It never approves for you.
5. Set BRAIN_SPACE to the owner's exact space, BRAIN_MEMBER to your team alias, and GENIFFY_API_KEY to your limited key in the ignored .env. Remove conflicting shell variables first. Never use the account key. Run doctor in each workspace. Expect the space, member and review count. A successful doctor verifies the remote scope and handshake, not plugin behavior.

## Agent onboarding

The [team guide](https://docs.geniffy.com/recall/teams) specifies GENIFFY_API_KEY for all four plugins. Inject the same teammate key into the agent process using a trusted environment or secret manager. The CLI reads .env but independent plugin processes may not. Restart the entire editor after changing its environment. Avoid a personal OAuth login for team work. Confirm the space with a harmless unique marker before discussing project data. Automatic plugin capture can include conversation context. Use only approved team content and keep unrelated private chats outside these sessions.

| Tool | Official installation | Brain agent argument |
| --- | --- | --- |
| [Claude Code](https://docs.geniffy.com/mcp/claude-code) | Send `/plugin marketplace add Geniffy/geniffy-claude-code` then `/plugin install geniffy@geniffy` | `"Claude Code"` |
| [Cursor](https://docs.geniffy.com/mcp/cursor) | Run `git clone https://github.com/Geniffy/geniffy-cursor ~/.cursor/plugins/local/geniffy` in a shell that expands ~. Restart and inspect Settings / MCP | `Cursor` |
| [Codex](https://docs.geniffy.com/mcp/codex) | Run `codex plugin marketplace add Geniffy/geniffy-codex` and install Geniffy under `/plugins`. Inspect and trust its hooks | `Codex` |
| [OpenCode](https://docs.geniffy.com/mcp/opencode) | Merge `{"plugin":["opencode-geniffy"]}` into opencode.json preserving existing plugins, then restart | `OpenCode` |

The shared adapter itself uses https://api.geniffy.com/mcp with Bearer auth. Avoid duplicate plugin and manual MCP registrations. If a plugin requests a personal login despite the key, stop and verify configuration. The CLI can be invoked from the agent terminal independently.

**Acceptance for each tool**. In separate sessions ask the plugin to call briefing with the space as project and a unique task as cue. Ask it to remember a harmless unique decision via remember, then search for that marker from a second tool after indexing. Reverse roles. Check the source and verify another project's scoped key cannot see it. Run the following CLI workflow as well. Capture only sanitized evidence. The app can report recent contributors and tool labels, not a connection roster or verified human identities.

## Daily workflow

Run the start command before the first edit and whenever the task changes. Check conflicts, the latest handoff, dependencies and the relevant version of the code. Use the same task string for related entries. Refresh start before attempting another fix.

```powershell
npm run brain -- start Codex "Cart rounding"
npm run brain -- save Codex "Cart rounding" attempt failed "Round after summing" "Checkout test still failed on fractional rows"
npm run brain -- save Codex "Cart rounding" fix successful "Round per line" "Checkout test passed after the change"
```

These examples illustrate syntax. Submit only actual observations. Available categories are architecture, bug, attempt, fix, dependency, configuration, implementation, limitation, task and deployment. Status is failed, successful, unverified or outdated. Use unverified for hypotheses and plans. Include reproducible sanitized evidence with every entry. No raw logs, user data, access tokens or private URLs. Pattern checks are a secondary guard and cannot identify all sensitive content.

If a previous fix fails again, search the exact task, verify the fact text and its source path, then replace the example memory ID and evidence below. Use a Geniffy memory ID, never a file UUID. A fact may take time to be indexed.

```powershell
npm run brain -- correct Cursor "Cart rounding" memory:123 "Prior rule retired for v2" "Regression suite fails on v2"
```

End each session using the actual values for all eight fields. Use explicit none or untested where appropriate. In PowerShell use UTF8 for non ASCII content.

```powershell
@{
 DONE='Describe verified work'
 NEXT='First actionable next step'
 BROKEN='Remaining blockers or none'
 files='Relevant paths'
 changes='Summary of edits'
 tests='Commands and outcomes'
 dependencies='Configuration and dependency changes or none'
 references='Related record IDs or none'
} | ConvertTo-Json | npm run brain -- end Codex "Cart rounding"
```

The CLI runs a fresh briefing and search before every normal write. It cannot force an external model to invoke it or finish a crashed session. Configure the project instructions in each tool to follow AGENTS.md.

## Testing and operation

`npm test` exercises an isolated test transport, real subprocess fixture tests, HTTP controls and simulated DOM rendering. For the real integration test use a disposable **test_** space with review enabled. Set BRAIN_SPACE and GENIFFY_API_KEY in .env accordingly. Optionally set BRAIN_SECOND_KEY to another limited key in the same test space. The test writes real records, tries a denied read of another space, waits for indexing, and corrects one test fact. Never use production data.

```powershell
$env:BRAIN_LIVE='1'
try { npm run live } finally { Remove-Item Env:BRAIN_LIVE }
```

Restore demo settings afterward. Check output for a pass, since a skipped test proves nothing. If the provider rejects a call, inspect the sanitized status and request ID. Do not retry an uncertain write until checking Geniffy. A failed correct may already have retired the record in Brain. Recheck search before retrying the same ID. If indexing is slow, open the Files view or wait and retry retrieval.

See [architecture](ARCHITECTURE.md), [three minute demo](DEMO.md) and [submission checks](CHECKLIST.md).
