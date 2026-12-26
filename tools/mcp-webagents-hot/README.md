# `mcp_webagents_hot.gs` — Zero-Libc Pure-GS Hot-Path Server (v2: `epoll` + HTTP/1.1 Keep-Alive + Live Metrics)

Monolithic zero-libc pure-GS implementation of the `mcp-webagents` read-only / health / JSON-RPC transport hot path with Linux `epoll`, persistent HTTP/1.1 `Connection: keep-alive`, fail-closed request-framing / path-traversal / `O_NOFOLLOW` guards, and live read-only status metrics from `/run/gsd/gsd.sock` and `/proc/self/statm`.

## Build & Verify

```sh
./bootstrap/gs-seed.x86_64.elf --det-compile \
  tools/mcp-webagents-hot/mcp_webagents_hot.gs \
  /tmp/mcp_webagents_hot.elf \
  --no-isolate --cli --regions 0 --scalars 0
/tmp/mcp_webagents_hot.elf --selftest
```

- Binary size (v2): **80,306 B**
- Determinism: **`DET=2/2`** (`sha256: 8f9c01f49077ef6f64855c709b5c8a3845f4819d9803f297698ffd2008ccab88`)
- Linkage: **`INTERP=0 NEEDED=0` (`ZERO_LIBC=OK`)**
- Selftest: **`MCP_HOT_SELFTEST_OK checks=8`**

## Verified Shadow-Canary Benchmark (`de3-netcup`, `127.0.0.1:18411` vs live untouched `:8011`)

- Live systemd unit: `mcp-webagents-hot.service` (`127.0.0.1:18411`, read-only root `/opt/gs-code-live/docs`, `MemoryMax=32M`, `TasksMax=16`, `ProtectSystem=strict`, `PrivateTmp=yes`, `NoNewPrivileges=yes`).
- Live `mcp_status` response:
  ```json
  {"jsonrpc":"2.0","id":7,"result":{"ok":true,"status":"healthy","transport":"gs-zero-libc-epoll","gsd_sock":1,"rss_pages":33,"served":609,"version":"0.3.497"}}
  ```
- Security negative checks: **`NEG_CHECKS=8/8`** (`smuggle_cl_te` 400, `smuggle_dup_cl` 400, `bad_method` 405, `oversize_body` 413, `traversal` -32602, `outside_root` -32602, `dotfile_or_missing` -32001 `open_nofollow_failed`, `o_nofollow_symlink` -32001 `open_nofollow_failed`).
- Concurrent HTTP/1.1 keep-alive stress (`8` threads × `50` persistent requests = `400` reqs):
  - **`errs=0`**, **`wall_ms=238.13`**, **`rps=1679.8`**
  - **`p50=3.662 ms`**, **`p95=9.045 ms`**, **`p99=14.216 ms`**
  - **`FD_DELTA=0`** (`FDS_BEFORE=5 FDS_AFTER=5`)
  - Live `VmRSS`: **`96 KiB` -> `132 KiB`** (vs `~624.6 MiB` Python `--workers 4`)
- Sequential `GET /health` (`N=200`, `Connection: close`):
  - GS shadow `:18411`: `p50=0.653 ms`, `p95=1.091 ms`, `p99=1.899 ms`
  - Python live `:8011`: `p50=1.152 ms`, `p95=3.206 ms`, `p99=6.608 ms`
  - Speedup: **`1.76×` p50**, **`2.94×` p95**, **`3.48×` p99**

## Reversible Cutover & Rollback (`18411 <-> 8011`)

Shadow canary (`127.0.0.1:18411`) never modifies or restarts `mcp-webagents-node.service` (`127.0.0.1:8011`).

**Forward canary cutover (only after proxy/caller read-only route split is approved):**
1. Verify shadow health & checksum:
   ```sh
   (cd /opt/gs-code-runtime/bin && sha256sum -c mcp_webagents_hot.sha256)
   curl -sf http://127.0.0.1:18411/health
   ```
2. Route only read-only hot-path endpoints (`/health`, `/ready`, `ping`, `initialize`, `mcp_status`, allowlisted `mcp_read`) in the upstream reverse proxy from `127.0.0.1:8011` to `127.0.0.1:18411` and reload proxy gracefully.
3. Monitor `mcp_status` (`gsd_sock`, `rss_pages`, `served`), `systemctl status mcp-webagents-hot.service`, and `/proc/$(systemctl show -p MainPID --value mcp-webagents-hot.service)/fd`.

**Instant rollback to Python `:8011`:**
1. Switch the reverse-proxy upstream back from `127.0.0.1:18411` to `127.0.0.1:8011` and reload proxy gracefully (`mcp-webagents-node.service` remains running untouched).
2. Stop/disable shadow unit if retiring:
   ```sh
   systemctl disable --now mcp-webagents-hot.service
   ```
