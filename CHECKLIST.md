# Integration checklist

Use this checklist after [setting up a team space](GUIDE.md). Run `npm test` first. The offline suite uses a simulated transport, so verify the live connections separately.

## Access and review

- [ ] Issue a limited key per teammate and confirm that access to another project is denied.
- [ ] Enable human review in the team space and verify that a draft skill stays unavailable until approved.
- [ ] Follow the [live test instructions](GUIDE.md#testing-and-operation) in a disposable `test_` space. Confirm the test passed and restore the project configuration.

## Shared memory

For each tool, request a briefing, save a unique harmless marker, and retrieve it in another tool after indexing. Verify the source and repeat in reverse.

- [ ] Claude Code
- [ ] Cursor
- [ ] Codex
- [ ] OpenCode

## Dashboard and handoffs

- [ ] Check the dashboard on desktop and mobile layouts with real project records.
- [ ] Run the [cart regression walkthrough](DEMO.md) with a fresh ID and verify both handoffs.
- [ ] Check that any evidence you share excludes credentials, dashboard codes, and personal data.
