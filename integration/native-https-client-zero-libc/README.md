# `integration/native-https-client-zero-libc` — `gs_dns_x509.c` Retirement Audit

## Current Surface (`gs_dns_x509.c`, 592 lines / 23,910 B)
- **Raw Linux x86-64 syscalls**: `SYS_READ(0)`, `SYS_WRITE(1)`, `SYS_CLOSE(3)`, `SYS_SOCKET(41)`, `SYS_SENDTO(44)`, `SYS_RECVFROM(45)`, `SYS_BIND(49)`, `SYS_GETSOCKNAME(51)`, `SYS_SETSOCKOPT(54)`, `SYS_FORK(57)`, `SYS_EXIT(60)`, `SYS_WAIT4(61)`.
- **Responsibilities**: Minimal UDP DNS query encoding/decoding (A/AAAA/CNAME, TXID, compression-pointer guards) and loopback self-test harness alongside `gs_dns_x509_core.gs`.
- **Repo references**: ``.

## Pure-GS `EF_NET_UDP = 512` Retirement Checklist
Before removing `gs_dns_x509.c`:
1. Wire `EF_NET_UDP = 512` (bit 9, already reserved in `selfhost-pure-gs/runtime/gs_driver_p3.c` by Phase 2.2t and live-tested in `scripts/gs-activate.py` by Phase 2.2u) into `src/selfhost/record-elf-linker.gs` (`socket(AF_INET|AF_INET6, SOCK_DGRAM, 0)`, `sendto`, `recvfrom`, `bind`, `getsockname`, `close`, `setsockopt`).
2. Keep `SOCK_STREAM` denied with `SIGSYS=31` under `effect(net_udp)`-only masks and `SOCK_DGRAM` denied with `SIGSYS=31` under `effect(net_tcp)`-only masks.
3. Rebuild `bootstrap/stages/` cleanly with `SELFHOST_FIXED_POINT=5/5_PASS` (`< 1 MiB` total bootstrap bundle).
4. Run live pure-GS UDP loopback DNS query/response parity (A, AAAA, CNAME, compression cycle guard, timeout/TXID mismatch) over `effect(net_udp)` against the existing `gs_dns_x509.c` harness (`env -i PATH=""`, 2-run deterministic SHA-256 parity).
5. Switch `integration/native-https-client-zero-libc/run.sh` to the pure-GS ELF64 runner, delete `gs_dns_x509.c`, and update `SHA256SUMS`.
