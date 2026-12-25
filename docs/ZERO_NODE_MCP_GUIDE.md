# Zero-Node MCP Guide (`gs-mcp-stdio.elf`)

Recommended agent entrypoint for GS Code: **`sh scripts/gs mcp`** (executes `integration/native-mcp-zero-libc/gs-mcp-stdio.elf`, freestanding Linux x86_64 ELF64, zero `libc`, zero Node.js, zero Python).

## 1. Quick Start / Client Configuration

Invoke directly or via the unified CLI:

```sh
sh scripts/gs mcp
# or directly:
./integration/native-mcp-zero-libc/gs-mcp-stdio.elf
```

Example MCP client JSON config:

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

## 2. Supported Protocol & Tools (`v0.3.0`)

- **Transport:** newline-delimited JSON-RPC 2.0 over stdin/stdout (`protocolVersion: "2024-11-05"`).
- **Methods (5):** `initialize`, `notifications/initialized`, `ping`, `tools/list`, `tools/call`.
- **Read-only Tools (7):**
  1. `gs_doctor` — runs `scripts/gs-doctor.sh`.
  2. `gs_verify` — runs `scripts/gs-release-check.sh`.
  3. `gs_list_apps` — reads `apps/pure-gs/manifest.json` via direct `openat`/`read` syscalls.
  4. `gs_arena_bench` — reads `docs/AGENTIC_ARENA_RESULTS.md` via direct `openat`/`read`.
  5. `gs_std_dedup_index` — aggregates `evolution/std-semantic-index.tsv` (`total=195 unique=115 duplicates=80`).
  6. `gs_zero_node_status` — counts live `scripts/*.mjs`, `src/**/*.mjs`, and `S1-S5` ELF byte total via `getdents64`/`lseek`.
  7. `gs_query_symbol` — direct `execve` to `scripts/gs-query.sh` with fail-closed validation (allowlist `apps/pure-gs/`, `std/`, `examples/`; blocks `..` and leading `/`; symbol strictly `[A-Za-z0-9_]+`).
- **Fail-closed errors:** `-32700` (parse error), `-32600` (invalid request), `-32601` (unknown method), `-32602` (unknown tool / invalid args / path traversal / invalid symbol).

## 3. Verified Benchmark (`scripts/bench-mcp-zero-libc.sh`, `de3-netcup`)

| Metric | `gs-mcp-stdio.elf` (Zero-Libc) | `node src/mcp-stdio.mjs` (`v22.23.5`) |
| --- | ---: | ---: |
| Standalone / runtime binary size | **16,336 B** (16.0 KiB, 0 deps) | 124,909,296 B runtime + 5,475 B entry |
| Startup + `initialize` + `tools/list` (`rc`) | **0** | 1 (requires explicit mode flags; prints `Usage:`) |
| Startup cold latency (`ms`) | **7 ms** | 44 ms (to exit with `Usage:`) |
| Startup warm avg latency (`ms`, 5 runs) | **2 ms** (min 2 / max 3) | 84 ms (min 47 / max 132) |
| Full 4-RPC workflow (`initialize` + `tools/list` + `gs_std_dedup_index` + `gs_query_symbol`) | **65 ms cold / 36 ms warm avg** (min 31 / max 47) | N/A (`NODE_INIT_OK=0`) |

Artifact checksum (`c27e85a0`): `sha256=a65151104a7f27db075e070a46c1673dd24796aca69814f1969a948f58e33c08` (`INTERP=0 DYN=0 NEEDED=0`).

## 4. Verification Gates

- Smoke gate: `integration/native-mcp-zero-libc/verify.sh` → `GS_MCP_STDIO_ZERO_LIBC=PASS (elf=16336 bytes, tools=7, methods=5, zero_libc=1, det=1)`
- Benchmark: `sh scripts/bench-mcp-zero-libc.sh` → `BENCH_MCP_ZERO_LIBC=PASS`
- Full doctor: `sh scripts/gs-doctor.sh` → `GS_DOCTOR_GATE_RC=0`

Note: `gs-agent.json` is intentionally kept synced with `src/agent-guide.mjs` (guarded by `gs_verify_pkg_agent_sync.elf`) so zero-libc doctor gates remain drift-free.
