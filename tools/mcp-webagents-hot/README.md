# `mcp_webagents_hot.gs` — Zero-Libc Pure-GS Hot-Path Server (v3: `epoll` + HTTP/1.1 Keep-Alive + `SO_REUSEADDR` + Live Metrics)

Monolithic zero-libc pure-GS implementation of the `mcp-webagents` read-only / health / JSON-RPC transport hot path with Linux `epoll`, persistent HTTP/1.1 `Connection: keep-alive`, `SO_REUSEADDR` for instant zero-downtime restarts, fail-closed request-framing / path-traversal / `O_NOFOLLOW` guards, and live read-only status metrics from `/run/gsd/gsd.sock` and `/proc/self/statm`.

## Build & Verify

```sh
./bootstrap/gs-seed.x86_64.elf --det-compile \
  tools/mcp-webagents-hot/mcp_webagents_hot.gs \
  /tmp/mcp_webagents_hot.elf \
  --no-isolate --cli --regions 0 --scalars 0
/tmp/mcp_webagents_hot.elf --selftest
```

- Binary size (v3, with `SO_REUSEADDR`): **80,738 B**
- Cross-host determinism (`de3-netcup` & `de2-netcup`): **`DET=2/2`**, byte-identical SHA-256:
  `0a22975f3cd7aea9e39b2a1ac5d7b9d3d9f17c0dc2d0f13f3b3389fd38821e32`
- Linkage: **`INTERP=0 NEEDED=0` (`ZERO_LIBC=OK`)**
- Selftest: **`MCP_HOT_SELFTEST_OK checks=8`**
- Instant restart verification (`de3-netcup`): `systemctl restart mcp-webagents-hot.service` immediately after active HTTP traffic succeeds with zero `TIME_WAIT` bind failure (`active`).

## Deployed Shadow-Canary Fleet (`:18411`, live `:8011` untouched)

| Node | Shadow Unit (`127.0.0.1:18411`) | Read-Only Root | Live Unit (`:8011`, untouched) | SHA-256 Parity |
| --- | --- | --- | --- | --- |
| `de3-netcup` | `mcp-webagents-hot.service` (`active`) | `/opt/gs-code-live/docs` | `mcp-webagents-node.service` (`active`) | `0a22975f...1e32` |
| `de2-netcup` | `mcp-webagents-hot.service` (`active`) | `/opt/gs-code-runtime/docs-ro` (`0555`) | `mcp-webagents.service` (`active`) | `0a22975f...1e32` |

Both units run under `/opt/gs-code-runtime/bin/mcp_webagents_hot.elf` with strict systemd sandboxing (`MemoryMax=32M`, `TasksMax=16`, `ProtectSystem=strict`, `PrivateTmp=yes`, `NoNewPrivileges=yes`).

## Verified 10,400-Request Keep-Alive Soak Test (v3, `C=16 × 650`)

| Node | PID | `SOAK_N` | `ERRS` | Wall (ms) | RPS | p50 (ms) | p95 (ms) | p99 (ms) | FDs (`before->after`) | `VmRSS` KiB (`before->after`) | `served` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: |
| `de3-netcup` | `106301` | `10400` | `0` | `5960.93` | `1744.7` | `7.479` | `17.798` | `23.840` | `5->5` (`FD_DELTA=0`) | `96->120` (`30` pages) | `10401` |
| `de2-netcup` | `2033729` | `10400` | `0` | `8299.58` | `1253.1` | `10.365` | `21.729` | `31.123` | `5->5` (`FD_DELTA=0`) | `116->116` (`29` pages) | `10401` |

Live `mcp_status` snapshot post-soak:
- `de3-netcup`: `{"jsonrpc":"2.0","id":1,"result":{"ok":true,"status":"healthy","transport":"gs-zero-libc-epoll","gsd_sock":1,"rss_pages":30,"served":10401,"version":"0.3.497"}}`
- `de2-netcup`: `{"jsonrpc":"2.0","id":1,"result":{"ok":true,"status":"healthy","transport":"gs-zero-libc-epoll","gsd_sock":1,"rss_pages":29,"served":10401,"version":"0.3.497"}}`

Note on `de2-netcup`: the initial pre-soak `mcp_status` probe returned `{"jsonrpc":"2.0","id":null,"error":{"code":-32600,"message":"invalid_request"}}` once while the post-soak probe returned `healthy` with `served: 10401` (matching `10400` soak requests + `1` probe). Worth investigating in the next slice before moving write-adjacent JSON-RPC traffic.

## Prior v2 Baseline (`45e53fd5`, `de3-netcup`, `80,306 B`)

- Security negative checks: **`NEG_CHECKS=8/8`** (`smuggle_cl_te` 400, `smuggle_dup_cl` 400, `bad_method` 405, `oversize_body` 413, `traversal` -32602, `outside_root` -32602, `dotfile_or_missing` -32001 `open_nofollow_failed`, `o_nofollow_symlink` -32001 `open_nofollow_failed`).
- Keep-alive stress (`8×50=400`): `errs=0`, `rps=1679.8`, `p50=3.662 ms`, `p95=9.045 ms`, `p99=14.216 ms`, `FD_DELTA=0`.
- Sequential `GET /health` (`N=200`, `Connection: close`): GS `:18411` `p50=0.653 ms / p95=1.091 ms / p99=1.899 ms` vs Python `:8011` `p50=1.152 ms / p95=3.206 ms / p99=6.608 ms` (**`1.76× / 2.94× / 3.48×`**).

## Reversible Split-Route Config & Instant Rollback (`:18411 <-> :8011`)

Shadow units (`127.0.0.1:18411`) never modify or restart `mcp-webagents-node.service` (`de3:8011`) or `mcp-webagents.service` (`de2:8011`).

**Example reverse-proxy split-route snippet (read-only hot path -> `:18411`, all other -> `:8011`):**

```nginx
upstream mcp_webagents_py  { server 127.0.0.1:8011; keepalive 16; }
upstream mcp_webagents_gs  { server 127.0.0.1:18411; keepalive 32; }

# Flip this map value between mcp_webagents_gs (canary) and mcp_webagents_py (rollback)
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

**One-command canary enable (after proxy approval):**

```sh
(cd /opt/gs-code-runtime/bin && sha256sum -c mcp_webagents_hot.sha256) && \
curl -sf http://127.0.0.1:18411/health && \
sed -i 's/mcp_webagents_py; # RO_TARGET/mcp_webagents_gs; # RO_TARGET/' /etc/nginx/conf.d/mcp-split.conf && \
nginx -t && systemctl reload nginx
```

**One-command instant rollback to Python `:8011`:**

```sh
sed -i 's/mcp_webagents_gs; # RO_TARGET/mcp_webagents_py; # RO_TARGET/' /etc/nginx/conf.d/mcp-split.conf && \
nginx -t && systemctl reload nginx
# Optional: disable shadow unit on rollback
# systemctl disable --now mcp-webagents-hot.service
```

Note: This README keeps the repository invariant `NEW_NON_GS=0` (no standalone `.sh`/`.conf` files added).
