# Agentic Arena v2 Expansion Scorecard (840 Tasks)

- Date: 2026-12-25 (UTC)
- Scope: `benchmarks/agentic-arena/` expansion (`831..840`), receipts in `benchmarks/agentic-arena/arena840_receipts.tsv`.
- Under-tested `std/` modules exercised:
  - `std/gzip_header` (previously 0 uses!), `std/rtcp_hdr`, `std/dccp_hdr`, `std/seccomp_bpf_insn`, `std/smtp_line_parse`, `std/jwt_compact` (1 use each), `std/tcp_hdr` (2 uses), `std/http2_hpack_static` (4 uses), plus `std/http2_frame` (all transitively exercising `std/hdr_status`).
- Live compile & parity verification (`831..840`):
  - Compiler: `./scripts/gs-build.sh --regions 0 --scalars 2 --scalar-result` directly (no workarounds).
  - Execution: `env -i PATH=""` with little-endian 2x `u64` stdin and `i64` stdout.
  - Result: **`10/10 PASS`**, `DET=true` (`10/10` identical double-build SHA-256), `zero_libc=true` (`INTERP=0 DYNAMIC=0 NEEDED=0`), `0` new `.c` files.

| Task | Code | Inputs `(a, b)` | Exp | Act | DET | zero-libc | SHA-256 (prefix) |
|---|---|---:|---:|---:|:---:|:---:|---|
| `831_gzip_tcp_hdr_v2_combo` | `GZTCP1` | `31, 139` | `176` | `176` | true | true | `efa930a65ead` |
| `832_rtcp_dccp_hdr_v2_combo` | `RTCDCP` | `200, 12` | `218` | `218` | true | true | `4c9e6ec45201` |
| `833_seccomp_bpf_gzip_v2_combo` | `SCPGZP` | `4096, 10` | `4112` | `4112` | true | true | `45f4a089fc86` |
| `834_smtp_reply_jwt_v2_combo` | `SMPJWT` | `250, 2` | `258` | `258` | true | true | `563adcecfe9d` |
| `835_hpack_static_h2f_v2_combo` | `HPKH2F` | `61, 9` | `76` | `76` | true | true | `3a6b624416d5` |
| `836_tcp_flags_dccp_v2_combo` | `TCPDCP` | `443, 20` | `469` | `469` | true | true | `503963643ecd` |
| `837_rtcp_pkt_bytes_hpack_v2_combo` | `RTCHPK` | `16, 40` | `62` | `62` | true | true | `4a3f45a07d5d` |
| `838_jwt_alg_guard_smtp_v2_combo` | `JWTALG` | `8192, 512` | `8710` | `8710` | true | true | `70901b8442b1` |
| `839_seccomp_jmp_tcp_v2_combo` | `SCBJMP` | `16, 5` | `27` | `27` | true | true | `2f419dd2cf26` |
| `840_net_sec_quad_guard_v2_combo` | `NSQUAD` | `200, 16384` | `16590` | `16590` | true | true | `6e0c3843ad1c` |
