# Pure-GS AI-Cloud PG Dispatcher Network Transport Adapter (ABI v1)

Deterministic, zero-libc, static ELF64 network transport adapter gate under
`selfhost-pure-gs/integrations/ai-cloud-pg-dispatcher-net/`, bridging
`../ai-cloud-pg-dispatcher/pg_boss_pg_wire_dispatcher.{gs,elf}` (`72e74df6`)
with an `EF_NET_TCP | EF_TIME` (`64 | 8 = 72`) socket/poll state machine for
replacing the Node.js wrapper of `globalsystem-ai-cloud-orders.service`.

## Build & Verify

```text
gs_driver_p3.elf --det-compile \
  integrations/ai-cloud-pg-dispatcher-net/pg_dispatcher_net_adapter_gate.gs \
  integrations/ai-cloud-pg-dispatcher-net/pg_dispatcher_net_adapter_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0 --region-result
```

- Input frame: `u64_le(8192) + 8192 * i32_le(0)` (32,776 bytes).
- Output frame: `8192 * i32_le` (32,768 raw bytes, zero header).
- Runtime environment: `env -i PATH=""`.
- Integrity: `sha256sum -c SHA256SUMS` (`3/3 OK`).

## Artifacts

- `pg_dispatcher_net_adapter_gate.gs` — Pure-GS source (zero libc, zero heap, zero `.sh`/`.py`/`.mjs`/`.c`, strictly linear `ints`).
- `pg_dispatcher_net_adapter_gate.elf` — 93,050 B static zero-libc ELF64 (`+x`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`, sha256 `7a0aec1c821195df554a3b29e4edb5e0ca5e245918e841a7cb2fbd90ccb32e82`).
- `SHA256SUMS` — Integrity manifest for `.gs`, `.elf`, and `README.md`.

## Region ABI (8192 × `i32`)

| Range | Purpose |
| --- | --- |
| `s[4000..4063]` | Adapter state & config vector (`4000=state`, `4001=last_err`, `4002=sslmode`, `4003=tls_ok`, `4004=downgrade_allowed`, `4005=ef_mask=72`, `4006=now_ms`, `4007=prev_ms`, `4008=deadline_ms`, `4009=eintr_count`, `4010=eintr_max`, `4011=wr_total`, `4012=wr_sent`, `4013=wr_chunks`, `4014=rd_have`, `4015=rd_need`, `4016=rd_msg_type`, `4017=rd_body_len`, `4018=sigterm_flag`, `4019=shutdown_clean`, `4020=in_flight_tx`, `4021=backoff_attempt`, `4022=backoff_ms`, `4023=idle_ping`, `4024=tls_version`, `4025=dispatcher_phase_handoff`) |
| `s[4096..4351]` | Outbound wire frame buffer (256 B: PG `SSLRequest` `80877103`, `Terminate` `'X'`) |
| `s[4352..4607]` | Inbound wire frame reassembly buffer (256 B) |
| `s[4608..4863]` | Chunk staging buffer (256 B) |
| `s[7201..7226]` | Per-test idempotent pass/fail latches (`1` = PASS) |
| `s[7936..7945]` | Gate summary (`7936=ok`, `7937=passed=26`, `7938=total=26`, `7939=first_fail_id=0`, `7940=ssl_tls_ok`, `7941=partial_io_ok`, `7942=timeout_clock_ok`, `7943=backoff_jitter_ok`, `7944=eintr_poll_ok`, `7945=drain_handoff_ok`) |

## States & Fail-Closed Error Codes

States (`s[4000]`): `0=IDLE`, `1=CONNECTING`, `2=SSL_REQ_SENT`, `3=SSL_WAIT_RESP`,
`4=TLS_HANDSHAKE`, `5=PG_STARTUP`, `6=READY`, `7=TX_POLL`, `8=READING`, `9=WRITING`,
`10=BACKOFF_WAIT`, `11=DRAINING`, `12=CLOSED`, `99=ERROR`.

Errors (`s[4001]`): `0=OK`, `1=WIRE_FRAME`, `2=TLS_DOWNGRADE_REFUSED`,
`3=SSL_BAD_RESP`, `4=CONNECT_TIMEOUT`, `5=READ_TIMEOUT`, `6=WRITE_TIMEOUT`,
`7=IDLE_TIMEOUT`, `8=EOF_MID_FRAME`, `9=EINTR_EXHAUSTED`, `10=CLOCK_REGR`,
`11=POLL_ERR`, `12=TLS_VERSION_REFUSED`, `13=DRAIN_REFUSED`, `14=BAD_STATE`.

Canonical effect mask (`s[4005]`): `72` = `EF_NET_TCP (64) | EF_TIME (8)` (aligned with `4f712df7` / `7ec15ad`).

## Selftest Matrix (26/26 PASS)

- **SSL/TLS (`1..7`, `s[7940]`)**: 8 B `SSLRequest` (`80877103`), `sslmode=require` + `'S'` -> `TLS_HANDSHAKE`, TLS 1.3 (`0x0304=772`) accepted, `sslmode=require` + `'N'` downgrade refused (`err=2`), invalid `'E'` refused (`err=3`), `sslmode=prefer` + `'N'` explicit fallback, TLS 1.2 (`0x0303=771`) refused (`err=12`).
- **Partial I/O (`8..13`, `s[7941]`)**: 17 B partial write loop (`5 + EAGAIN + 4 + EINTR + 8`), write timeout (`err=6`), split 2B+2B+2B `ReadyForQuery` (`'Z',5,'I'`), EOF mid-frame (`err=8`), truncated BE32 len (`<4`, `err=1`), oversized BE32 len (`>251`, `err=1`).
- **Timeouts & Clock (`14..17`, `s[7942]`)**: connect timeout (`err=4`), read timeout (`err=5`), idle poll timeout keepalive mark (`err=7`), monotonic clock regression (`err=10`).
- **Backoff & Jitter (`18..20`, `s[7943]`)**: exponential progression (`100 -> 200 -> 400 -> 800`), overflow-safe cap (`attempt=30,50 -> 30000 ms`), deterministic xorshift32 jitter bounded and capped.
- **`EINTR` & Poll (`21..23`, `s[7944]`)**: 2x `EINTR` connect retry recovery, `EINTR` exhaustion (`err=9`), `POLLERR|POLLHUP` -> `BACKOFF_WAIT` (`err=11`, `attempt=1`).
- **Drain & Handoff (`24..26`, `s[7945]`)**: `SIGTERM` graceful drain emits exact 5 B PG `Terminate` (`'X',0,0,0,4`) & sets `shutdown_clean=1`, post-`SIGTERM` connect refused (`err=13`), `EF_NET_TCP|EF_TIME` mask (`72`) & dispatcher phase handoff (`READY=6 -> DONE=14`).

## Systemd Cutover Checklist (`globalsystem-ai-cloud-orders.service`)

1. Verify `sha256sum -c SHA256SUMS` for both `ai-cloud-pg-dispatcher/` (`72e74df6`) and `ai-cloud-pg-dispatcher-net/`.
2. Confirm seccomp-BPF policy permits only `EF_NET_TCP | EF_TIME` (`72`, `SOCK_STREAM` only, zero `execve`/`fork`).
3. Bind live TLS 1.3 X25519 + 1-RTT handshake (`../tls13-pure-gs/`) to the `SSLRequest` `'S'` transition with `sslmode=require`.
4. Wire `SIGTERM` (`KillSignal=SIGTERM`, `TimeoutStopSec=15s`) to `n_sigterm_drain` before closing TCP fd.
5. Run shadow parity against the existing Node.js wrapper, then flip `ExecStart` to the pure-GS zero-libc binary and verify `Result=success` / zero restarts.
