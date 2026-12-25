# Pure-GS AI-Cloud PG v3 + pg-boss Unified Dispatcher Harness (ABI v1)

Deterministic, zero-libc, static ELF64 dispatcher harness uniting:
- `../pg-wire-pure-gs/pg_wire_proto.gs` (PostgreSQL v3 wire framing & parsing, `75843d2d`)
- `../pg-wire-pure-gs/pg_wire_scram.gs` (RFC 5802 / RFC 7677 `SCRAM-SHA-256`, `75843d2d`)
- `pg-boss` transactional queue state machine & parameterized SQL contract semantics (`9a24e0ee`)

Intended as the pure-GS core replacing the Node.js wrapper for `globalsystem-ai-cloud-orders.service`.

## Build & Verify

```text
gs_driver_p3.elf --det-compile \
  integrations/ai-cloud-pg-dispatcher/pg_boss_pg_wire_dispatcher.gs \
  integrations/ai-cloud-pg-dispatcher/pg_boss_pg_wire_dispatcher.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0 --region-result
```

Input frame: `u64_le(8192) + 8192 * i32_le(0)` (32,776 bytes).
Output frame: `8192 * i32_le` (32,768 raw bytes, zero header).
Runtime environment: `env -i PATH=""`.

## Artifacts

- `pg_boss_pg_wire_dispatcher.gs` — Unified pure-GS source (`std/{binary,sha256,hmac,pbkdf2,base64}` + `pg_wire_proto.gs` + `pg_wire_scram.gs`).
- `pg_boss_pg_wire_dispatcher.elf` — 125,018 B static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`).
- `SHA256SUMS` — Integrity manifest for `.gs`, `.elf`, and `README.md`.

## Region ABI (8192 × `i32`)

| Range | Purpose |
| --- | --- |
| `s[0..4095]` | `std/sha256`, `std/hmac`, `std/pbkdf2`, SCRAM key/digest scratch (see `pg_wire_scram.gs`) |
| `s[4096..4159]` | Client identity: user (`4096`), db (`4112`), mech (`4128`), cnonce (`4144`) |
| `s[4200..4399]` | SCRAM server-first / server-final scratch |
| `s[4400..4599]` | SCRAM client-first / client-final scratch |
| `s[4600..4659]` | Dispatcher state vector (`4600=phase`, `4601=last_err`, `4602=tx_active`, `4603..4610` counters, `4611=auth_ok`, `4612=shutdown_clean`, `4613=now_s`, `4614..4616` partial framing, `4617..4619` SQL meta, `4620=last_backoff_s`, `4621=last_idem_key`, `4622=last_sqlstate_ok`) |
| `s[4700..4731]` | Active `pg-boss` job record (`4700=state`, `4701=retry_count`, `4702=retry_limit`, `4703..4704=lease_token`, `4705..4707` timestamps, `4708..4709` backoff base/max, `4710=start_after_s`, `4711=job_id`, `4712=idem_key`, `4713=last_job_err`) |
| `s[5120..5631]` | Outbound PG v3 wire frame buffer |
| `s[5632..6143]` | Inbound PG v3 wire frame buffer |
| `s[6144..6655]` | Static parameterized SQL template buffer |
| `s[6656..6911]` | Partial packet reassembly buffer (256 B) |
| `s[7168..7199]` | `pg_wire` / SCRAM metadata slot (`meta=7168`) |
| `s[7200..7263]` | Self-test sub-check latches |
| `s[7936..7945]` | Gate summary (`7936=ok`, `7937=passed`, `7938=total=28`, `7939=first_fail_id`, `7940=wire_scram_ok`, `7941=tx_lifecycle_ok`, `7942=retry_deadletter_ok`, `7943=neg_failclosed_ok`, `7944=partial_frame_ok`, `7945=shutdown_ok`) |

## Dispatcher Phases & Error Codes

Phases (`s[4600]`): `0=INIT`, `1=STARTUP`, `2=AUTH_WAIT`, `3=AUTH_SASL_CONT`, `4=AUTH_FINAL`, `5=READY`, `6=TX_BEGIN`, `7=FETCH`, `8=CLAIM`, `9=EXEC`, `10=SETTLE`, `11=COMMIT`, `12=ROLLBACK`, `13=SHUTDOWN`, `14=DONE`, `99=ERROR`.

Errors (`s[4601]`): `0=OK`, `1=WIRE_FRAME`, `2=AUTH_MISMATCH`, `3=BAD_TX_STATE`, `4=BAD_JOB_FSM`, `5=BAD_TOKEN`, `6=CLOCK_REGR`, `7=OVERFLOW`, `8=DEAD_LETTER`, `9=PARTIAL_WAIT`, `10=HANDLER_ERR`, `11=SQL_BOUNDS`.

## Static Parameterized SQL Templates (Zero Payload Interpolation)

| ID | Params | Length | Template |
| --- | --- | --- | --- |
| `1` | `0` | `6` | `BEGIN;` |
| `2` | `2` | `76` | `SELECT id FROM pgboss.job WHERE name=$1 AND state=$2 FOR UPDATE SKIP LOCKED;` |
| `3` | `3` | `78` | `UPDATE pgboss.job SET state='completed' WHERE id=$1 AND token=$2 AND state=$3;` |
| `4` | `4` | `85` | `UPDATE pgboss.job SET state='retry',retry=$1,start_after=$2 WHERE id=$3 AND token=$4;` |
| `5` | `3` | `76` | `UPDATE pgboss.job SET state='failed' WHERE id=$1 AND token=$2 AND retry>=$3;` |
| `6` | `0` | `7` | `COMMIT;` |
| `7` | `0` | `9` | `ROLLBACK;` |
| `8` | `4` | `68` | `UPDATE pgboss.job SET started=$1,expire=$2 WHERE id=$3 AND token=$4;` |

## Selftest Gate Matrix (28/28 PASS)

- **Group A (`1..6`)**: PG v3 `StartupMessage`, `AuthenticationSASL` + `client-first`, `AuthenticationSASLContinue` + PBKDF2-HMAC-SHA256 `client-final`, `AuthenticationSASLFinal` server signature verify, `ReadyForQuery('I')`, NEG auth mismatch fail-closed.
- **Group B (`7..11`)**: All static parameterized SQL templates (`BEGIN`, `FETCH ... FOR UPDATE SKIP LOCKED`, `COMPLETE`, `FAIL_RETRY`, `DEAD_LETTER`, `COMMIT`, `ROLLBACK`), NEG unknown template id & short buffer.
- **Group C (`12..17`)**: Full happy-path TX lifecycle (`BEGIN -> CLAIM -> COMPLETE -> COMMIT`), lease heartbeat extension, NEG token mismatch & zero token rejection.
- **Group D (`18..23`)**: Handler error rollback -> retry with backoff, idempotent reclaim guard before/at `start_after`, exponential backoff overflow cap (`i32`), retry progression, poison-pill dead-letter (`FAILED`), NEG illegal transitions on dead-letter job.
- **Group E (`24..28`)**: Partial `ReadyForQuery` (3B+3B) and `CommandComplete` (5B+4B+5B) packet reassembly, NEG malformed frames (bad status, truncated length, oversized length, missing NUL), `ErrorResponse` SQLSTATE `40P01` deadlock rollback, graceful `Terminate` (`'X'`) shutdown & post-shutdown `TX_BEGIN` refusal.
