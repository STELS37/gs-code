# Zero-Node MCP Guide (`gs-mcp-stdio.elf` v0.4.0)

Recommended agent entrypoint for GS Code: **`sh scripts/gs mcp`** (executes `integration/native-mcp-zero-libc/gs-mcp-stdio.elf`, freestanding Linux x86_64 ELF64, `17,120 B`, zero `libc`, zero Node.js, zero Python).

## 1. Quick Start / Client Configuration

```json
{
  "mcpServers": {
    "gs-code-zero-libc": {
      "command": "sh",
      "args": ["scripts/gs", "mcp"],
      "cwd": "/srv/projects/gs-code"
    }
  }
}
```

## 2. Supported Protocol & Tools (`v0.4.0`, `9` Read-Only Tools)

- **Transport:** newline-delimited JSON-RPC 2.0 over stdin/stdout (`protocolVersion: "2024-11-05"`).
- **Methods (`5`):** `initialize`, `notifications/initialized`, `ping`, `tools/list`, `tools/call`.
- **Security allowlist:** For path-taking tools (`gs_query_symbol`, `gs_incremental_metrics`, `gs_cap_policy_check`), paths must start with `apps/pure-gs/`, `std/`, or `examples/`, with leading `/` and `..` forbidden and characters restricted to `[A-Za-z0-9_./-]`. Symbols must match `[A-Za-z0-9_]+`. All subprocess invocations use direct `execve` without shell interpolation.
- **Fail-closed errors:** `-32700` (parse error), `-32600` (invalid request), `-32601` (unknown method), `-32602` (unknown tool / invalid args / path traversal / invalid symbol).

| # | Tool | Execution Path | Mutates Repo? |
| ---: | --- | --- | --- |
| 1 | `gs_doctor` | `execve` → `scripts/gs-doctor.sh` | No |
| 2 | `gs_verify` | `execve` → `scripts/gs-release-check.sh` | No |
| 3 | `gs_list_apps` | Direct `openat`/`read` on `apps/pure-gs/manifest.json` | No |
| 4 | `gs_arena_bench` | Direct `openat`/`read` on `docs/AGENTIC_ARENA_RESULTS.md` | No |
| 5 | `gs_std_dedup_index` | Direct `openat`/`read` + TSV aggregate on `evolution/std-semantic-index.tsv` | No |
| 6 | `gs_zero_node_status` | Direct `getdents64`/`lseek` (`scripts/*.mjs`, `src/**/*.mjs`, `S1-S5` bytes) | No |
| 7 | `gs_query_symbol` | Direct `execve` → `scripts/gs-query.sh` (allowlist + `[A-Za-z0-9_]+`) | No |
| 8 | `gs_incremental_metrics` | Direct `execve` → `scripts/gs-incremental-build.sh` into `/tmp/gs-mcp-inc-out.elf` | No |
| 9 | `gs_cap_policy_check` | Direct manifest read + `execve` → `scripts/test-cap-io-e2e.sh` | No |

## 3. Verified Latency Benchmark (`scripts/bench-mcp-zero-libc.sh`, `de3-netcup`)

| Benchmark Series | `rc` | Cold (`ms`) | Warm avg (`ms`) | Min–Max (`ms`) | Runs |
| --- | ---: | ---: | ---: | ---: | ---: |
| `elf_startup` (`initialize` + `tools/list`) | 0 | **2** | **3** | 2–4 | 5 |
| `elf_std_dedup_index` | 0 | **5** | **3** | 2–6 | 5 |
| `elf_zero_node_status` | 0 | **5** | **17** | 7–28 | 5 |
| `elf_query_symbol` (`std/math.gs` / `std_abs`) | 0 | **67** | **57** | 43–101 | 5 |
| `elf_incremental_metrics` (`examples/cap-io-service/main.gs`) | 0 | **38** | **52** | 50–54 | 2 |
| `elf_cap_policy_check` (`examples/cap-io-service/manifest.json`) | 0 | **936** | **1056** | 1056 | 1 |
| `elf_neg_traversal_3` (`3/3` rejected with `-32602`) | 0 | **2** | **7** | 4–10 | 5 |

Artifact checksum (`6a6d6805`): `sha256=54f01f1726022d1ca333ce545854d7852b96a21e39a443ed6780821a51c20f77` (`17,120 B`, `INTERP=0 DYN=0 NEEDED=0`).

Reference comparison (previous `v0.3.0` capture vs `node v22.23.5` runtime `124,909,296 B`): `node src/mcp-stdio.mjs` exits `rc=1` (`NODE_INIT_OK=0`) in `44 ms` cold / `84 ms` warm avg just printing its `Usage:` error.

## 4. Verification Gates

- Smoke gate: `integration/native-mcp-zero-libc/verify.sh` → `GS_MCP_STDIO_ZERO_LIBC=PASS (elf=17120 bytes, tools=9, methods=5, zero_libc=1, det=1)`
- Benchmark: `sh scripts/bench-mcp-zero-libc.sh` → `BENCH_MCP_ZERO_LIBC=PASS` (`NEG_TRAVERSAL_REJECTED=3/3`)
- Doctor: `sh scripts/gs-doctor.sh` → `GS_DOCTOR_GATE_RC=0`
- Release seal: `sh scripts/gs-release-check.sh` → `GS_RELEASE_SEAL=PASS`

Note: `src/agent-guide.mjs` and `gs-agent.json` are intentionally kept synchronized (verified by `gs_verify_pkg_agent_sync.elf`) so zero-libc doctor gates remain drift-free.
