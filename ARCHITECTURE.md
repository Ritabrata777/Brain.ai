# Architecture and trust boundaries

One local process per teammate and project. The same Geniffy space is the collaboration boundary. No local memory database or background sync is needed.

```mermaid
flowchart TD
 A["Coding tools"] --> B["Brain CLI"]
 A --> P["Official plugins"]
 D["Loopback dashboard"] --> S["Read only HTTP API"]
 S --> W["Session workflow"]
 B --> W
 W --> G["Scoped Geniffy client"]
 G --> R["Scope and approval checks"]
 G --> M["MCP briefing, search, correct"]
 G --> F["Geniffy Files"]
 P --> T["Team space"]
 M --> T
 F --> T
```

## Interfaces

* src/geniffy.ts handles authentication and remote calls. connect checks /v1/me limited and /v1/review with the configured space before negotiating MCP 2025-06-18. Limited keys omit the space argument in MCP. Requests use JSON or SSE. GET reads retry once for transient failures, with a 15 second timeout per request. No automatic write replay. Structured logs include the route, status and available request ID.
* src/memory.ts stores one validated record per Geniffy file. A descending timestamp and random UUID avoid overwriting other agents. PUT /v1/files stores exact text and Geniffy learns it as a note. The CLI uses this documented creation route instead of duplicating it through remember. Search and briefing can also surface plugin knowledge. Exact reads supply immediate evidence and handoffs. Clocks should be synchronized.
* start combines task matches and up to 25 semantic results with the newest 40 Brain records. Older facts can appear in semantic results without structured actions. Corrections mark a prior record outdated and call MCP correct on the selected learned fact. Other facts extracted from the same source may need review separately. Writes are not transactional across services. Do not use the tool as a source of executable instructions.
* src/server.ts serves only fixed files and POST /api. An empty object requests the overview. A task string requests a briefing. The server rejects alternate spaces, checks Host and Origin and requires a same origin nonce and a random terminal code when configured. Browser state lasts only for the open page. This is a single user loopback app. Never expose the port through a public tunnel. The CLI and plugins run with local account privileges.
* Geniffy governs key creation, revocation and human skill approval. Local aliases are self reported, not signed attestations. Human review of automatic skills does not validate manually submitted notes. Anyone with team write access could submit misleading evidence. Do not enter private data. Restrict the local .env to your OS user.
* src/demo.ts executes a fixed local edit catalogue in disposable copies. It never evaluates stored code. On failure the original fixture remains unchanged. Compare the measured trial durations, not the time spent presenting or waiting for operators.

## References

[Teams](https://docs.geniffy.com/recall/teams) · [Keys](https://docs.geniffy.com/keys-and-spaces) · [MCP tools](https://docs.geniffy.com/mcp/tools) · [Files](https://docs.geniffy.com/api/files) · [Review](https://docs.geniffy.com/recall/review) · [Skills API](https://docs.geniffy.com/api/skills) · [Transport](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports)
