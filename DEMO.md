# Replay a cart regression across two tools

Use this walkthrough to check whether a fresh session can recover a tested fix. Both commands write records to Geniffy and run tests on temporary copies of the fixture.

Use two clean checkouts with separate limited keys for the same disposable space. Enable human review and run `npm run brain -- doctor` in both. Replace `stage01` throughout with a unique run ID. Complete both sessions while the first run is still within the latest 40 records.

## 1. Record the investigation in Codex

```powershell
npm run brain -- demo-a Codex stage01
```

The runner reproduces the failure, tries rounding and numeric conversion separately, then changes how the calculation handles quantity. It records the two failed attempts and requires three passing assertions before saving the fix. Check **Handoffs** in the dashboard.

## 2. Recover the fix in Cursor

Start a fresh chat in the second checkout. Give it only the task and run ID.

```powershell
npm run brain -- start Cursor "Cart total regression stage01"
npm run brain -- demo-b Cursor stage01
```

Check the briefing for both failures and the successful fix. The replay retrieves the records again, verifies the handoff, and applies a predefined local edit. It rejects incomplete, conflicting, or reused runs. Look for the same passing assertions and a new handoff.

## 3. Compare the runs

Open **Impact**. The first run follows a fixed trial order. The second includes retrieval in its timed path. Both measure reproduction and tests, excluding authentication, uploads, and operator time.

- **Time saved** subtracts replay time from the first run. A negative value means the replay took longer.
- **Failed attempts avoided** compares failure counts across the two runs.
- **Token savings** remain unavailable without usage data from both providers.

These measurements describe the scripted fixture. Tool names are self-reported, and the timings cannot establish model reasoning speed.
