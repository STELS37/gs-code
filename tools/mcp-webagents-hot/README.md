# `mcp_webagents_hot.gs` — Zero-Libc Pure-GS Hot-Path Server (v4: 4/4 Fleet + Split-Packet `Content-Length` Fix)

Monolithic zero-libc pure-GS implementation of the `mcp-webagents` read-only / health / JSON-RPC transport hot path with Linux `epoll`, persistent HTTP/1.1 `Connection: keep-alive`, `SO_REUSEADDR` for instant zero-downtime restarts, bounded `Content-Length` read-loop framing (fixing fragmented/split-packet `http.client` requests), fail-closed request-framing / path-traversal / `O_NOFOLLOW` guards, and live read-only status metrics from `/run/gsd/gsd.sock` and `/proc/self/statm`.

## Build & Verify (v4)

```sh
./bootstrap/gs-seed.x86_64.elf --det-compile \
  tools/mcp-webagents-hot/mcp_webagents_hot.gs \
  /tmp/mcp_webagents_hot.elf \
  --no-isolate --cli --regions 0 --scalars 0
/tmp/mcp_webagents_hot.elf --selftest
```

- Binary size (v4, code commit `90452d1`): **86,883 B**
- Cross-host determinism (`de3-netcup`, `de2-netcup`, `ru2-spaceweb`, `ru-spaceweb` — 4/4 independent builds): **`DET=2/2` on each host**, byte-identical SHA-256:
  `f8a8a7890b489757c48fc9e2967fb65c9b8cb7d5cd45b37ee0c5165b23fa6045`
- Linkage: **`INTERP=0 NEEDED=0` (`ZERO_LIBC=OK`)**
- Selftest: **`MCP_HOT_SELFTEST_OK checks=10`** (includes regression checks for `mh_parse_cl_val` and `mh_need_more` partial-read framing).

## Root Cause & Fix for Cold-Start `invalid_request` (`-32600`)

- **Repro**: Python `http.client.HTTPConnection.request()` sends HTTP headers and body in two separate `send()` calls. Previously `mh_handle_conn` performed a single `sys_read(cfd, rx, 16384)`, so uncoalesced segments delivered `blen=0` and triggered JSON-RPC `-32600 invalid_request`.
- **Fix (`90452d1`)**: Added `mh_parse_cl_val`, `mh_need_more`, and bounded `iterate`-based `mh_read_http` loop reading until `hdr_end + 4 + Content-Length` bytes arrive (and immediately rejecting `Content-Length > 8192` with HTTP `413` without waiting for oversized payloads).
- **Verified**: `de3-netcup` `http_client=10/10 split_3part=5/5 oversize_cl=413`; `de2-netcup` `hc=10/10 split3=5/5`; `ru2-spaceweb` `hc=5/5 split3=3/3`; `ru-spaceweb` `hc=5/5 split3=3/3`.

## Deployed Shadow-Canary Fleet (`127.0.0.1:18411`, live `:8011` untouched)

| Node | Shadow Unit (`:18411`) | Live Unit (`:8011`, untouched) | `gsd.service` | SHA-256 Parity |
| --- | --- | --- | --- | --- |
| `de3-netcup` | `mcp-webagents-hot.service` (`active`) | `mcp-webagents-node.service` (`active`) | `active` | `f8a8a789...6045` |
| `de2-netcup` | `mcp-webagents-hot.service` (`active`) | `mcp-webagents.service` (`active`) | `active` | `f8a8a789...6045` |
| `ru2-spaceweb` | `mcp-webagents-hot.service` (`active`) | `mcp-webagents-node.service` (`active`) | `active` | `f8a8a789...6045` |
| `ru-spaceweb` | `mcp-webagents-hot.service` (`active`) | `mcp-webagents-node.service` (`active`) | `active` | `f8a8a789...6045` |

## Verified Keep-Alive Soak Results (v4, `86,883 B`)

| Node | PID | `SOAK_N` | `ERRS` | Wall (ms) | RPS | p50 (ms) | p95 (ms) | p99 (ms) | FDs | `VmRSS` (KiB) | Split/Cold Check |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | --- |
| `ru2-spaceweb` | `784525` | `10400` | `0` | `26043.72` | `399.3` | `32.905` | `75.444` | `113.328` | `5->5` (`0`) | `124->124` | `hc=5/5 split3=3/3` |
| `ru-spaceweb` | `672186` | `10400` | `0` | `40358.14` | `257.7` | `47.053` | `136.127` | `220.763` | `5->5` (`0`) | `124->124` | `hc=5/5 split3=3/3` |
| `de3-netcup` | `703156` | `2000` | `0` | — | `845.4` | `7.166` | `18.069` | `24.511` | `5->5` (`0`) | `124->124` | `hc=10/10 split3=5/5 cl=413` |
| `de2-netcup` | `2093152` | `2000` | `0` | — | `882.6` | `7.064` | `16.618` | `22.944` | `5->5` (`0`) | `124->124` | `hc=10/10 split3=5/5` |

Prior v3 (`6ecc5681`, `80,738 B`) 10,400-req baseline on `de3`/`de2`:
- `de3-netcup` (`PID=106301`): `10400`, `ERRS=0`, `1744.7 rps`, `p50=7.479 / p95=17.798 / p99=23.840 ms`, `FD_DELTA=0`, `RSS_KB 96->120`.
- `de2-netcup` (`PID=2033729`): `10400`, `ERRS=0`, `1253.1 rps`, `p50=10.365 / p95=21.729 / p99=31.123 ms`, `FD_DELTA=0`, `RSS_KB 116->116`.

## Reversible Split-Route Config & Instant Rollback (`:18411 <-> :8011`)

```nginx
upstream mcp_webagents_py  { server 127.0.0.1:8011; keepalive 16; }
upstream mcp_webagents_gs  { server 127.0.0.1:18411; keepalive 32; }

map $uri $mcp_ro_upstream {
    default  mcp_webagents_py;
    /health  mcp_webagents_gs;
    /ready   mcp_webagents_gs;
}

server {
    listen 127.0.0.1:8010;
    location = /health { proxy_pass http://$mcp_ro_upstream; proxy_http_version 1.1; proxy_set_header Connection ""; }
    location = /ready  { proxy_pass http://$mcp_ro_upstream; proxy_http_version 1.1; proxy_set_header Connection ""; }
    location /         { proxy_pass http://mcp_webagents_py; proxy_http_version 1.1; proxy_set_header Connection ""; }
}
```

Rollback: switch `mcp_webagents_gs` back to `mcp_webagents_py` and `nginx -t && systemctl reload nginx` (live `:8011` units remain running untouched). Keeps `NEW_NON_GS=0`.

## v5 Read-Only `mcp_fs_search` + Live nginx Split-Route Canary (`de3-netcup:8010`)

- Binary: `96,259 B`, `DET=2/2`, `INTERP=0 NEEDED=0` (`ZERO_LIBC=OK`), `SHA256=b67ee721411100235ed3e4e59dd597e2a6176c3a3b0820012a0c450fe8c8829f`.
- Selftest: `MCP_HOT_SELFTEST_OK checks=12` (adds `mcp_fs_search` bounded hit-counting + negative path/pattern validation).
- Live E2E (`de3-netcup:18411`, `/opt/gs-code-live/docs/ARCHITECTURE.md`): `V5_E2E_OK checks=7/7`, `FD_DELTA=0` (`5->5`), `VmRSS=156 KiB`, `gsd_sock=1`.
  - `mcp_read`: `{"ok":true,"nofollow":true,"bytes":1201}`
  - `mcp_fs_search` (`pattern="GS"`): `{"ok":true,"hits":2,"bytes":1201,"gsd_sock":1}`
  - Negatives (`../etc/passwd`, `/etc/passwd`, `""`, 129-byte pattern): all `-32602`.
- Live nginx split-route canary (`de3-netcup`, `/etc/nginx/conf.d/mcp-webagents-split-canary.conf`, `127.0.0.1:8010`, backup `/var/backups/mcp-split-canary-20261226T155123Z`):
  - `GET /health` & `GET /ready` -> `:18411` (`200/200`, `served_delta=3`, `VmRSS=156->156 KiB`, nginx keepalive `fds=5->7`).
  - `POST /mcp` -> `:8011` (`401`, `served_delta=1` — GS untouched).
  - Rollback flip (`mcp_webagents_gs -> mcp_webagents_py`) -> `GET /health` returns `200`, `served_delta=1` (routed to Python `:8011`).
  - Restore canary -> `GET /health` & `GET /ready` return `200/200`, `served_delta=3`.
  - Live `:8011` (`mcp-webagents-node.service`, `MainPID=3294268`, `NRestarts=0`) untouched.
