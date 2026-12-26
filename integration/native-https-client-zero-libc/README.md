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
4. **[MULTI-TYPE LOOPBACK DONE — Phase 2.2y]** Live pure-GS `EF_NET_UDP=512` S5-linked multi-type DNS UDP loopback verified `5/5 PASS` (`A` rc=0, `AAAA` rc=0, `TXT` rc=0, `MX_NXD` rc=3, `TXID_MIS` rc=4, `elf=1,758 B`, exact wire `q_parity=True`) + `TCP_DENY` `SIGSYS=-31` (`elf=1,426 B`); `std/dns.gs` stale comments cleared and `std/verify_dns_tls_gate.gs` at `350/350 PASS`.
5. **[OPEN BLOCKER — NOT CUT OVER]** `integration/native-https-client-zero-libc/run.sh` lines 9/30/37/60 still execute `env -i PATH="" "$DNS_X509" --selftest`, which combines live UDP DNS A-record + DER/X.509 SAN/expiry checks in one binary. Safe cutover requires a single pure-GS zero-libc runner covering both checks before deleting `gs_dns_x509.c` and updating `SHA256SUMS`.
