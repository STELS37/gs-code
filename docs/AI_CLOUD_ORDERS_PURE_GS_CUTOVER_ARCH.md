# GlobalSystem AI Cloud Orders — Pure-GS Zero-Libc Cutover Architecture

Target unit: `globalsystem-ai-cloud-orders.service` (`de3-netcup`)
Current `ExecStart`: `/usr/bin/node /srv/releases/globalsystem-ai-cloud/production/dist/apps/api/src/order-worker.js`
Current drop-ins:
- `20-gs-zero-libc-gate.conf`: `ExecStartPre=/usr/local/lib/gs-ai-cloud-zero-libc/gs_ai_cloud_suite_gate.elf /usr/local/lib/gs-ai-cloud-zero-libc`
- `60-earnings-routing.conf`: `Environment=EARNINGS_OBSERVER_CONFIG=/etc/globalsystem-ai-cloud/earnings-routing.json`
Runtime contract: `ORDER_WORKER_MODE=external`, `PGHOST=127.0.0.1`, `PGPORT=55432`, `PGUSER=cloud_app`, `PGDATABASE=globalsystem_cloud_dev`, `DATABASE_PASSWORD_FILE=/etc/globalsystem-ai-cloud/secrets/app_password`, `EnvironmentFile=/etc/globalsystem-ai-cloud/runtime.env`.

## 1. Subsystem Composition & ABI Matrix

| Subsystem | Repo Path | Status (`origin/main`) | ABI / Contract | Effect Mask |
| --- | --- | --- | --- | --- |
| `pg-wire-pure-gs` | `selfhost-pure-gs/integrations/pg-wire-pure-gs/` | Landed (`75843d2d`, `103,738 B`, `24/24 PASS`, `17.529 s`) | `--regions 1 --scalars 0 --geo 8192,0,0 --region-result`; framed 8B LE count (`8192`) + `32,768 B` LE; `s[7936..7943] = [1, 24, 24, 0, 1, 1, 1, 1]` | `EF_NET_TCP` (64), `EF_MEM` (128) |
| `tls13-pure-gs` | `std/tls13*.gs`, `integration/native-tls13-handshake-zero-libc/tls13_handshake_gate.{gs,elf}`, `integration/native-https-client-zero-libc/gs_tls13_cv.{gs,elf}` | Landed (framing/key-schedule/record gates) | ClientHello/ServerHello framing, HKDF-Label length, record length bounds; x25519 key share = `36 B`, suite key len = `32 B` | `EF_NET_TCP` (64), `EF_MEM` (128) |
| `http-json-rest-pure-gs` | `std/bindgen_http_json.gs`, `src/stdlib/http1-json.gs` | Partial (`std/bindgen_http_json.gs` contract landed; standalone `integrations/http-json-rest-pure-gs/` pending) | `bhttp_target_id()=1`, `bhttp_max_body_bytes()=65536`, `bhttp_content_type_code()=1` (`application/json`); fail-closed status map `0..7` → HTTP `200/400/413/403/408/401/500` | `EF_NET_TCP` (64), `EF_MEM` (128) |
| `pg-boss-pure-gs` | `selfhost-pure-gs/integrations/pg-boss-pure-gs/` | Landed (`9a24e0ee`, `27,146 B`, `SHA256SUMS` 2/2 OK) | `--regions 1 --scalars 0 --geo 8192,0,0 --region-result`; job slot `s[0..11]` (`state` `1..7`, `retry_*`, `lease_token`, timestamps); result `s[256..260]` (`ok`, `err_code`, `out_val`, `sql_len`) | `EF_TIME` (8), `EF_MEM` (128) |
| `timer-loop-pure-gs` | `selfhost-pure-gs/integrations/timer-loop-pure-gs/` | Landed (5b8b6f9e0cbb849c0e7c6ba02ebce1a3c4e274bb, `selfhost-pure-gs/integrations/timer-loop-pure-gs/` present; 23,194 B, 26/26 PASS) | Multi-timer monotonic scheduler loop, bounded drain on `SIGTERM` (`TimeoutStopSec=45`), zero busy-spin | `EF_TIME` (8), `EF_FS_RO` (16), `EF_NET_TCP` (64), `EF_MEM` (128) |

Related transport codec gate (already in CI + pre-commit):
- `ws-revssh-pure-gs` (`selfhost-pure-gs/integrations/ws-revssh-pure-gs/ws_revssh_codec_gate.elf`, `405,866 B`, sha256 `82bdcd17bf0401a12ad25709e2726c192761d7ee234ab2a65cc951d7c2facb9d`): magic `1465078065` (`0x57535131`), `op=99` selftest returns `s[8176..8181] = [1, 0, 0, 8, 8, 0]` in `0.582 s`.

## 2. Runtime Dataflow

1. `timer-loop-pure-gs` ticks on monotonic deadline and checks shutdown flag (`SIGTERM`/`SIGINT`).
2. `pg-wire-pure-gs` connects to `127.0.0.1:55432` as `cloud_app` on `globalsystem_cloud_dev`, authenticates via RFC 5802/7677 SCRAM-SHA-256 reading password from `DATABASE_PASSWORD_FILE` (`EF_FS_RO`, never logged or passed via argv/env).
3. `pg-boss-pure-gs` emits parameterized SQL frames to claim, heartbeat, complete, retry, or expire jobs (`s[0..11]` state machine; fail-closed on invalid transitions).
4. Outbound HTTPS/JSON calls flow through `http-json-rest-pure-gs` over `tls13-pure-gs` with strict `65,536 B` body ceiling and fail-closed status mapping.
5. Results commit back via `pg-wire-pure-gs` with lease token verification before advancing `pg-boss` state.

## 3. CI & Pre-Commit Wiring

- `.github/workflows/ci.yml`:
  - `pg_wire_pure_gs_gate.elf`: `SHA256SUMS` + full framed run (`8192` i32 zero input, expects `s[7936..7943] = 1 24 24 0 1 1 1 1`, `~17.5 s` due to 4,096-iter PBKDF2-HMAC-SHA256).
  - `ws_revssh_codec_gate.elf`: `SHA256SUMS` + RFC 6455 `op=99` selftest (`magic=0x57535131`, expects `s[8176..8181] = 1 0 0 8 8 0`, `<0.6 s`).
- `.githooks/pre-commit`:
  - Only `ws_revssh_codec_gate.elf` (`0.582 s < 2 s` budget). `pg_wire_pure_gs_gate.elf` stays CI-only to preserve fast local commits.

## 4. Cutover Gates for `globalsystem-ai-cloud-orders.service`

1. **Gate 1 (Binary & Integrity)**: All 5 subsystem ELFs compiled with `gs_driver_p3.elf --det-compile`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`, verified under `env -i PATH=""` and `sha256sum -c SHA256SUMS`.
2. **Gate 2 (Pending Subsystems)**: Land standalone `http-json-rest-pure-gs` (live HTTP/1.1 framing + chunked/Content-Length rejection tests) and wire `timer-loop-pure-gs` (`SIGTERM` drain + live epoll/poll adapter).
3. **Gate 3 (Shadow Read-Only Parity)**: Run pure-GS worker in shadow mode against live PostgreSQL `127.0.0.1:55432` confirming SCRAM-SHA-256 auth + `pg-boss` state parity with `order-worker.js` without mutating production rows.
4. **Gate 4 (Seccomp-BPF Profile)**: Enforce least-privilege effect mask (`EF_TIME | EF_FS_RO | EF_NET_TCP | EF_MEM`; no `EF_FS_RW`, no `EF_PROC` unless explicitly required by earnings observer) and retain `20-gs-zero-libc-gate.conf`.
5. **Gate 5 (Atomic Cutover & Rollback)**: Swap `ExecStart` in a single systemd drop-in, keep `order-worker.js` intact for instant rollback, verify `Result=success` and job completion latency across 24h soak.
