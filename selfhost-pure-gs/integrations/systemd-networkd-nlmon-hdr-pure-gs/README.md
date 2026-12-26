# systemd-networkd-nlmon-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for `systemd.netdev(5)` `[NetDev]` `Kind=nlmon` Netlink Monitor virtual device INI definitions.

## Scope
- Required section `[NetDev]` with required `Name` (`1..15` chars, `[A-Za-z0-9_.-]`) and `Kind=nlmon`.
- Optional keys: `MTUBytes` (`68..65535`, decimal, no leading zero), `Description` (`1..31` printable ASCII), `MACAddress` (`XX:XX:XX:XX:XX:XX`, 17 chars, hex digits + `:` separators).
- Accepts `#`, `;` comments, blank lines, `LF`/`CRLF`, and whitespace around `=` or trailing on lines.
- Rejects unknown/unclosed/duplicate sections, trailing junk after `]`, keys before any section, unknown/duplicate keys, missing `=`, bare `CR`, control bytes (except `HT`/`LF`/`CR`), `DEL`, non-ASCII, and empty/oversized (`> 240` B) inputs.

## Build & Verification
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile` (`--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- Binary: `systemd_networkd_nlmon_hdr_pure_gs_gate.elf` (`39754` B, SHA-256 `ba8d1ee61fc94f4aac3a8f37117f244688f880d3ebacd20a61e56e099cbf8bdb`)
- Hardening: `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Self-tests: `48/48 PASS` (24 valid + 24 invalid), magic `0x4E4C4D4E` (`"NLMN"`, `1313623374`)
- Runtime parity (`env -i PATH=""`, 2 runs): `686a3342230c273bbed0cb0870e64c80eae57227017f29093f19aeb525a5122a`
