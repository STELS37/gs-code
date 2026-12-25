# Pure-GS Zero-Libc Loopback + seccomp-BPF Shadow-Harness Gate

Isolated E2E loopback shadow-harness gate under
`selfhost-pure-gs/integrations/ai-cloud-pg-tls13-client/loopback-seccomp/`
composing the existing pure-GS modules read-only (zero edits to
`../pg_tls13_unified_client_gate.{gs,elf}`, `std/`, `tls13-pure-gs/`, or live services):

- `../../../gates/effect-seccomp/effect_seccomp_plan.gs` (`7ec15ad`): `EF_NET_TCP | EF_TIME` (`64 | 8 = 72`, 77 BPF insns)
- `../../pg-wire-pure-gs/{pg_wire_proto,pg_wire_scram}.gs` (`75843d2d` / `72e74df6`): PG v3 + RFC 5802/7677 `SCRAM-SHA-256`
- `../../tls13-pure-gs/{tls13_kdf,tls13_record,tls13_handshake}.gs` (`e62b966`): RFC 8446 key schedule + ChaCha20-Poly1305 AEAD
- `../../tls13-pure-gs/x25519-1rtt/{tls13_x25519,tls13_1rtt_sm}.gs` (`1cf96682`): RFC 7748 X25519 + TLS 1.3 1-RTT client SM

## Kernel `prctl(PR_SET_SECCOMP)` Verification (Honest Status)

Executed under `strace -e trace=prctl,seccomp,exit_group env -i PATH=""` on `de3` (`Linux 6.12.117+deb13-amd64`):

```text
prctl(PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0)  = 0
seccomp(SECCOMP_SET_MODE_FILTER, 0, {len=57, filter=0x400119}) = 0
+++ exited with 0 +++
```

- **Verified live**: kernel installs `PR_SET_NO_NEW_PRIVS` and a real 57-instruction base `SECCOMP_SET_MODE_FILTER` (`read`, `write`, `mmap`, `exit`, `exit_group`) at entry with `rc=0`.
- **Gap recorded honestly**: `gs_driver_p3.c:2746` copies raw `effect(...)` lines verbatim instead of stripping them, so `gs_driver_p3.elf` (`7dd18df3...6363`) returns `E_S1_PARSE` on raw `effect(time, net_tcp)` annotations. Accordingly, the 77-instruction `EF_NET_TCP | EF_TIME` (`72`) filter contract is enforced fail-closed inside pure-GS via `effect_seccomp_plan(72, ...)` while the runtime ELF64 binary enforces the live 57-instruction kernel filter.

## Build & Verify

```text
gs_driver_p3.elf --det-compile \
  integrations/ai-cloud-pg-tls13-client/loopback-seccomp/pg_tls13_loopback_seccomp_gate.gs \
  integrations/ai-cloud-pg-tls13-client/loopback-seccomp/pg_tls13_loopback_seccomp_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 16384,0,0 --region-result
```

- **Binary**: `326,138 B`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `sha256: 0efc0cba173b0b51ef99d0b182a196ef0033eece5b90ddc1b2ec7daf1681bdc3`.
- **Input frame**: `u64_le(16384) + 16384 * i32_le(0)` (65,544 bytes).
- **Output frame**: `16384 * i32_le` (65,536 raw bytes, zero header, `sha256: 3600bd10aed363233f0e5bdb9ba192c52dff48a8411be5701808a925048a084d`, 2-run parity `PASS` under `env -i PATH=""`).
- **Summary latches `s[15360..15371]`**: `ok=1`, `passed=100`, `total=100` (32 distinct latches `1..32` all `1`), `first_fail_id=0`, `seccomp_contract_ok=1`, `loopback_target_ok=1`, `ssl_tls13_ok=1`, `scram_ro_select_ok=1`, `shutdown_drain_ok=1`, `neg_failclosed_ok=1`, `ef_mask_out=72`, `bpf_insns_out=77`.
- **Zero `.sh`/`.py`/`.mjs`/`.c` added.**

## Checks Covered (`1..32`)

- **Group A (`1..6`, `seccomp_contract_ok`)**: `EF_NET_TCP | EF_TIME = 72` (77 insns), allows `0,1,9,60,231,228,41/SOCK_STREAM,232`; denies `59,58,61,293,257,3,11` (`-101`), `socket(41, SOCK_DGRAM)` & `socket(41, SOCK_RAW)` (`-105`), unknown effect bits `73,512,-1` (`-103`).
- **Group B (`7..10`, `loopback_target_ok`)**: accepts `127.0.0.1:55432` and `127.0.0.1:45432`; rejects `10.0.0.1`, `0.0.0.0`, `192.168.1.1` (`err=12`); encodes `SSLRequest` (`80877103`) and accepts `'S'`.
- **Group C (`11..14`, `ssl_tls13_ok`)**: `ClientHello` -> `ServerHello` (RFC 7748 X25519 shared secret) -> `CONNECTED(7)` -> PG `StartupMessage` AEAD roundtrip.
- **Group D (`15..21`, `scram_ro_select_ok`)**: `SCRAM-SHA-256` (`client-first`, `client-final`, `server-final`) -> `ReadyForQuery('I')` -> read-only `SELECT id FROM cloud_jobs.job LIMIT 1;` AEAD roundtrip -> `CommandComplete("SELECT 1")`.
- **Group E (`22..24`, `shutdown_drain_ok`)**: `SIGTERM` drain emits 5 B `Terminate('X')` sealed over TLS 1.3 1-RTT, transitions SM to `CLOSED(8)`, refuses post-`SIGTERM` queries (`err=11`).
- **Group F (`25..32`, `neg_failclosed_ok`)**: `'N'` downgrade (`err=2`), `DOWNGRD\x01` sentinel (`err=4`), non-SCRAM Cleartext/MD5/GSS/SSPI (`err=6`), write/DDL `INSERT`/`UPDATE`/`DELETE`/`DROP`/`ALTER`/`TRUNCATE`/`CREATE` (`err=9`), sneaky `"SELECT 1; DROP TABLE"` (`err=9`), monotonic clock rollback `now_ms < prev_ms` (`err=10`), invalid shadow ports `0`/`65536` (`err=13`), and `ef_mask=72` / `bpf_insns=77` invariant.
