# Pure-GS Zero-Libc Unified AI-Cloud PG v3 + TLS 1.3 X25519 1-RTT + seccomp-BPF Client Gate

Unified deterministic, zero-libc, static ELF64 client gate under
`selfhost-pure-gs/integrations/ai-cloud-pg-tls13-client/`, composing the existing
pure-GS modules (without modifying any source directory):

- `../ai-cloud-pg-dispatcher-net/` (`29596c11`): `SSLRequest` / `'S'` + monotonic clock + `SIGTERM` drain
- `../tls13-pure-gs/x25519-1rtt/` (`1cf96682`): RFC 7748 X25519 + TLS 1.3 1-RTT ChaCha20-Poly1305 AEAD
- `../ai-cloud-pg-dispatcher/` (`72e74df6`): PG v3 framing + RFC 5802/7677 `SCRAM-SHA-256`
- `../../gates/effect-seccomp/effect_seccomp_plan.gs` (`7ec15ad`): `EF_NET_TCP | EF_TIME` (`64 | 8 = 72`, 77 BPF insns)

## Build & Verify

```text
gs_driver_p3.elf --det-compile \
  integrations/ai-cloud-pg-tls13-client/pg_tls13_unified_client_gate.gs \
  integrations/ai-cloud-pg-tls13-client/pg_tls13_unified_client_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 16384,0,0 --region-result
```

- Input frame: `u64_le(16384) + 16384 * i32_le(0)` (65,544 bytes).
- Output frame: `16384 * i32_le` (65,536 raw bytes, zero header).
- Runtime environment: `env -i PATH=""`.
- Integrity: `sha256sum -c SHA256SUMS` (`3/3 OK`).

## End-to-End Pipeline

`seccomp-BPF(72)` -> `TCP SSLRequest` -> `'S'` -> `X25519 TLS 1.3 1-RTT` -> `SCRAM-SHA-256` -> `PG ReadyForQuery('I')` -> `cloud_jobs v46` read-only `SELECT` -> `SIGTERM Terminate('X')` -> `CLOSED`.

## Fail-Closed Guarantees

- **seccomp-BPF (`EF_NET_TCP | EF_TIME = 72`, 77 insns)**: allows `read(0)`, `write(1)`, `mmap(9)`, `exit(60)`, `exit_group(231)`, `clock_gettime(228)`, `socket(41, SOCK_STREAM)`, `epoll_wait(232)`; rejects `execve(59)`, `vfork(58)`, `wait4(61)`, `pipe2(293)`, `openat(257)`, `close(3)`, `munmap(11)` (`-101`), non-`SOCK_STREAM` `socket(41, SOCK_DGRAM)` (`-105`), and unknown effect bits (`-103`).
- **Downgrade refusal**: `sslmode=require` + `'N'` (`err=2`) and TLS 1.3 `DOWNGRD\x01` sentinel (`CLOSED`, `err=4`).
- **Non-SCRAM refusal**: `AuthenticationCleartextPassword(3)` and `AuthenticationMD5Password(5)` (`err=6`).
- **Write/DDL refusal**: `INSERT`, `UPDATE`, `DELETE`, `DROP`, `ALTER`, `TRUNCATE`, `CREATE` (`err=9`).
- **Monotonic clock regression refusal**: `now_ms < prev_ms` (`err=10`).
- **Post-`SIGTERM` refusal**: emits 5 B `Terminate('X')`, seals over TLS 1.3 1-RTT, closes SM, rejects subsequent queries (`err=11`).

## Artifacts

- `pg_tls13_unified_client_gate.gs` — Pure-GS source (zero libc, zero `.sh`/`.py`/`.mjs`/`.c`).
- `pg_tls13_unified_client_gate.elf` — 314,282 B static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`).
- `SHA256SUMS` — Integrity manifest for `.gs`, `.elf`, and `README.md`.
