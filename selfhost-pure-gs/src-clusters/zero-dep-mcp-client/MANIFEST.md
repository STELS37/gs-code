# Cluster: zero-dep-mcp-client

Canonical zero-libc ELF64 port of `src/zero-dep-mcp-client.mjs` core logic:
- Safe environment filtering (`getDefaultEnvironment`) with 16-key allowlist, `GS_CODE_*`/`XDG_*` prefixes, and `()` Shellshock guard
- JSON-RPC 2.0 message framing (`initialize` with `protocolVersion:"2024-11-05"`, `notifications/initialized`, generic request, `tools/call`)
- Strict fail-closed JSON-RPC 2.0 envelope validator matching `Client._handleMessage` semantics (rejects non-object, bad/missing `jsonrpc:"2.0"`, trailing garbage, nesting > 32, malformed strings/escapes, ambiguous result+error, invalid error shape)
- Streaming line-by-line JSON-RPC validation (`validate-stream`, `validate-file` with `O_NOFOLLOW=0400000`)

- Binary: `gs_zero_dep_mcp_client.elf`
- Entrypoints: `selftest`, `filter-env [path]`, `frame-init <id> <name> <version>`, `frame-initialized`, `frame-req <id> <method> [params_json]`, `frame-tools-call <id> <name> [args_json]`, `validate-msg <json>`, `validate-file <path>`, `validate-stream`
- Security: `O_NOFOLLOW=0400000`, regular-file `fstat` check, zero libc, zero libgcc, static `-nostdlib`, deterministic relink.
