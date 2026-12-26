# systemd-networkd-l2tp-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for `systemd.netdev(5)` `[NetDev]` + `[L2TP]` + `[L2TPSession]` `Kind=l2tp` L2TPv3 tunnel INI definitions.

## Scope
- Required section `[NetDev]` with required `Name` (`1..15` chars, `[A-Za-z0-9_.-]`) and `Kind=l2tp`, plus optional `MTUBytes` (`68..65535`) and `Description` (`1..31` printable ASCII).
- Optional section `[L2TP]` with optional `TunnelId`/`PeerTunnelId` (nonzero digits, `1..9` digits), `Remote`/`Local` (IPv4/IPv6 token, `1..31` chars), `EncapsulationType` (`udp|ip`), and `UDPSourcePort`/`UDPDestinationPort` (`1..65535`).
- Optional section `[L2TPSession]` with optional `Name` (`1..15` chars), `SessionId`/`PeerSessionId` (nonzero digits, `1..9` digits), and `L2SpecType` (`none|default`).
- Accepts `#`, `;` comments, blank lines, `LF`/`CRLF`, and whitespace around `=` or trailing on lines.
- Rejects unknown/unclosed/duplicate sections, trailing junk after `]`, keys before any section, unknown/duplicate keys, missing `=`, bare `CR`, control bytes (except `HT`/`LF`/`CR`), `DEL`, non-ASCII, and empty/oversized (`> 240` B) inputs.

## Build & Verification
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile` (`--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- Binary: `systemd_networkd_l2tp_hdr_pure_gs_gate.elf` (`52218` B, SHA-256 `5ee6ec423ee0f68166c702ada6096633e5ce071c71e9d62e63d0835a889185c7`)
- Hardening: `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Self-tests: `46/46 PASS` (23 valid + 23 invalid), magic `0x4C325450` (`"L2TP"`, `1278367056`)
- Runtime parity (`env -i PATH=""`, 2 runs): `57455279df433e72430eaf541de00a385ae6e2d6d063be1459b1e684d25ab1d2`
