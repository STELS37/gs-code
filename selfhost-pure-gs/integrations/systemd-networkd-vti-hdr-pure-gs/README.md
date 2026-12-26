# systemd-networkd-vti-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for `systemd.netdev(5)` `[NetDev]` + `[Tunnel]` `Kind=vti` / `vti6` Virtual Tunnel Interface INI definitions.

## Scope
- Required section `[NetDev]` with required `Name` (`1..15` chars, `[A-Za-z0-9_.-]`) and `Kind=vti` or `vti6`, plus optional `MTUBytes` (`68..65535`) and `Description` (`1..31` printable ASCII).
- Optional section `[Tunnel]` with optional `Local`/`Remote` (IPv4/IPv6 token, `1..31` chars), `Key`/`InputKey`/`OutputKey` (`1..9` digits), `TTL` (`0..255`), and `DiscoverPathMTU` (`true|false|yes|no|0|1`).
- Accepts `#`, `;` comments, blank lines, `LF`/`CRLF`, and whitespace around `=` or trailing on lines.
- Rejects unknown/unclosed/duplicate sections, trailing junk after `]`, keys before any section, unknown/duplicate keys, missing `=`, bare `CR`, control bytes (except `HT`/`LF`/`CR`), `DEL`, non-ASCII, and empty/oversized (`> 240` B) inputs.

## Build & Verification
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile` (`--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- Binary: `systemd_networkd_vti_hdr_pure_gs_gate.elf` (`46666` B, SHA-256 `a0e9d0ded220b83f66b5c8ca0e61d4ac00d9271631e001ba880ca2e13ba1fecf`)
- Hardening: `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Self-tests: `46/46 PASS` (23 valid + 23 invalid), magic `0x56544936` (`"VTI6"`, `1448364342`)
- Runtime parity (`env -i PATH=""`, 2 runs): `34c247bc79567bf2c73071166623fbffc83f2603763af970ebe2e8b1e80a0cd0`
