# mcp-webagents-hot (Zero-Libc Pure-GS Hot-Path Front)

Stage 3 / Priority #1–2 slice migrating the hottest read-only and transport path of `mcp-webagents` off the Python venv (`uvicorn`/`uvloop`/`httptools`) onto a monolithic zero-libc pure-GS ELF64 binary.

## Scope

Implemented in `tools/mcp-webagents-hot/mcp_webagents_hot.gs` (single fixed 64 KiB `mmap` arena, zero heap, zero libc):

- HTTP/1.1 framing with RFC 9112 smuggling conflict guard (CL+TE, duplicate CL, TE rejection).
- Read-only health routes: `GET /health`, `GET /control-health`, `GET /ready`.
- JSON-RPC 2.0 `POST /mcp` slice: `ping`, `initialize`, `mcp_status`, `mcp_read`.
- Fail-closed path validation: traversal (`..`), protected path blocklist (`trading_lab`, `/root/.wine`, `office-internal-managers`, `office-mail-runtime`), prefix jail, and `openat` with `O_RDONLY | O_NOFOLLOW` (`131072`).
- Built-in `--selftest` (`8/8` checks).

Contracts aligned with existing `std/` modules (`std/http1.gs`, `std/json_rpc2_hdr.gs`, `std/fs_io.gs`, `std/sha256.gs`). No new `*_gate.gs` added to `std/`.

## Build & Verify

```sh
./bootstrap/gs-seed.x86_64.elf --det-compile \
  tools/mcp-webagents-hot/mcp_webagents_hot.gs /tmp/mcp_webagents_hot.elf \
  --no-isolate --cli --regions 0 --scalars 0
env -i PATH="" /tmp/mcp_webagents_hot.elf --selftest
```

Verified on `de3-netcup` (2026-12-26):

- Binary size: `68,642 B`
- Determinism: `DET=2/2` (`88ae75e7229a9a9857a1e1bccd67e375aec01cffd2c63ac97ee664aa550b6d92`)
- `readelf -l -d`: `ZERO_LIBC=OK` (no `INTERP`, `DYNAMIC`, or `NEEDED`)
- `--selftest`: `MCP_HOT_SELFTEST_OK checks=8`
- Positive/negative parity suite (incl. `O_NOFOLLOW` symlink, traversal, protected paths, smuggling, JSON-RPC `-32600`/`-32601`/`-32602`/`-32001`, schema parity with live `:8011/health`): `PARITY=18/18`

## Benchmark vs Live Python venv (`127.0.0.1:8011`)

Same loopback TCP socket harness, `N=200` `GET /health` requests on `de3-netcup`:

| Metric | Python venv (`--workers 4`) | GS zero-libc (`mcp_webagents_hot.elf`) | Delta |
| --- | --- | --- | --- |
| Cold start | `638.7 ms` (`import mcp_webagents.server`, de2) | `5.791 ms` (spawn to HTTP 200) | `~110x` faster |
| RSS | `624.6 MiB` (de3, 6 procs) / `574.0 MiB` (de2) | `100 KiB` (1 proc) | `>5,800x` lower |
| `GET /health` p50 | `0.865 ms` | `0.528 ms` | `1.64x` faster |
| `GET /health` p95 | `1.861 ms` | `1.128 ms` | `1.65x` faster |
| `GET /health` p99 | `4.012 ms` | `2.794 ms` | `1.44x` faster |

Note: `de2-netcup` `worker_metrics/*.json` snapshots sampled during audit had empty `tools: {}` / `operations: {}` maps, so per-tool call shares could not be inferred from those files.

## Staged Seamless Cutover Plan (with Rollback)

1. **Shadow deploy (zero impact)**: build `mcp_webagents_hot.elf` under `/opt/gs-code-runtime/bin/`, verify SHA-256 and `--selftest`, start as an isolated unit on `127.0.0.1:18411` (`allowed_root` scoped to read-only allowlist). Keep live `mcp-webagents.service` / `mcp-webagents-node.service` untouched on `127.0.0.1:8011`.
2. **Canary health routes**: route `GET /health`, `GET /control-health`, and `GET /ready` at the reverse proxy (nginx/caddy) to `127.0.0.1:18411` with automatic failover to `127.0.0.1:8011`. Monitor HTTP 5xx, latency p95/p99, and RSS for 24h.
3. **JSON-RPC hot-slice proxy**: split `POST /mcp` for `ping`, `initialize`, `mcp_status`, and allowlisted `mcp_read` to the GS front; forward all other methods, OAuth flows, and mutating ops transparently to `127.0.0.1:8011`.
4. **Expand pure-GS coverage**: add streaming body handling, epoll concurrency, and full tool dispatch in subsequent Stage 3/4 slices before retiring Python workers.

### Instant 1-Command Rollback

Point the reverse-proxy upstream back to `127.0.0.1:8011` and reload (`nginx -s reload`), then stop the shadow unit (`systemctl stop mcp-webagents-hot.service`). Live Python workers on `:8011` remain warm throughout stages 1–3, so rollback is instantaneous with zero dropped requests.
