# `integration/native-https-client-zero-libc` — `gs_dns_x509.c` Retirement Audit

## Current Surface (`gs_dns_x509.c`, 592 lines / 23,910 B)
- **Raw Linux x86-64 syscalls**: `SYS_READ(0)`, `SYS_WRITE(1)`, `SYS_CLOSE(3)`, `SYS_SOCKET(41)`, `SYS_SENDTO(44)`, `SYS_RECVFROM(45)`, `SYS_BIND(49)`, `SYS_GETSOCKNAME(51)`, `SYS_SETSOCKOPT(54)`, `SYS_FORK(57)`, `SYS_EXIT(60)`, `SYS_WAIT4(61)`.
- **Responsibilities**: Minimal UDP DNS query encoding/decoding (A/AAAA/CNAME, TXID, compression-pointer guards) and loopback self-test harness alongside `gs_dns_x509_core.gs`.
- **Repo references**: `integration/native-https-client-zero-libc/run.sh` (active executable caller, lines 9 & 30), `SHA256SUMS`, `gs_dns_x509_core.gs` (pure-GS mirror), `std/dns.gs` (lines 113/136/190 comments note old pre-2.2w `net_udp` status), `integration/SYSCALL_UNLOCK_SPEC.md`, `docs/SYSCALL_UNLOCK_CUTOVER_PLAN.md`.

## Pure-GS `EF_NET_UDP = 512` Retirement Checklist
Before removing `gs_dns_x509.c`:
1. **[DONE — Phase 2.2w `1c398883`]** Wire `EF_NET_UDP = 512` (bit 9, already reserved in `selfhost-pure-gs/runtime/gs_driver_p3.c` by Phase 2.2t and live-tested in `scripts/gs-activate.py` by Phase 2.2u) into `src/selfhost/record-elf-linker.gs` (`socket(AF_INET|AF_INET6, SOCK_DGRAM, 0)`, `sendto`, `recvfrom`, `bind`, `getsockname`, `close`, `setsockopt`).
2. **[DONE — Phase 2.2w `1c398883`]** Keep `SOCK_STREAM` denied with `SIGSYS=31` under `effect(net_udp)`-only masks and `SOCK_DGRAM` denied with `SIGSYS=31` under `effect(net_tcp)`-only masks.
3. **[PARTIAL — Phase 2.2w `1c398883`]** S5 rebuilt deterministically (`171,071 B`, `det=1`, `zero_libc=1`, bundle `733,320 B`, headroom `315,256 B`); S4 ref drift (`103,919 vs 103,535 B`) pre-existing. Rebuild `bootstrap/stages/` cleanly with `SELFHOST_FIXED_POINT=5/5_PASS` (`< 1 MiB` total bootstrap bundle).
4. **[LOOPBACK SMOKE DONE — Phase 2.2x]** Live pure-GS `EF_NET_UDP=512` RFC 1035 DNS loopback verified (`query_parity=True`, `29 B`, `SOCK_STREAM` `SIGSYS=-31`; `std/verify_dns_tls_gate.gs` at `350/350 PASS`). Remaining: full multi-type live parity check vs `gs_dns_x509.c` — run live pure-GS UDP loopback DNS query/response parity (A, AAAA, CNAME, compression cycle guard, timeout/TXID mismatch) over `effect(net_udp)` against the existing `gs_dns_x509.c` harness (`env -i PATH=""`, 2-run deterministic SHA-256 parity).
5. **[OPEN BLOCKER]** Switch `integration/native-https-client-zero-libc/run.sh` (sole executable caller of `gs_dns_x509.c`, lines 9/30) to the pure-GS ELF64 runner, delete `gs_dns_x509.c`, and update `SHA256SUMS`.
