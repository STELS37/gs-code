# Linux Netlink / rtnetlink (RFC 3549) Pure-GS Security Guard (`netlink-rtnetlink-pure-gs`)

Standalone deterministic Pure-GS zero-libc parser and security verifier for Linux Netlink / rtnetlink messages (RFC 3549).

- Source: `netlink_rtnetlink_pure_gs_gate.gs`
- Binary: `netlink_rtnetlink_pure_gs_gate.elf` (static zero-libc ELF64, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Checks: 44 deterministic test vectors covering 16-byte `nlmsghdr`, `NLMSG_ALIGN`/`RTA_ALIGN` 4-byte alignment, `NLMSG_NOOP`/`NLMSG_ERROR`/`NLMSG_DONE` & `RTM_NEWLINK`/`RTM_DELLINK`/`RTM_GETLINK`/`RTM_NEWADDR`/`RTM_DELADDR`/`RTM_GETADDR`/`RTM_NEWROUTE`/`RTM_DELROUTE`/`RTM_GETROUTE` header bounds, `ifaddrmsg`/`rtmsg` prefixlen caps (`<=32` IPv4, `<=128` IPv6), flat `rtattr` TLV walker rejecting zero-length loops and overflows, `NLA_F_NESTED` depth cap (`<=4`), and anti-DoS caps (`<=32` messages/attributes).
- Strict linear `s:ints` with zero recursion, zero nested `iterate`, and no signed i32 bit-31 shifts.
- Verified with `env -i PATH=""` and 2-run SHA-256 parity.
