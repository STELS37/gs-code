# systemd-networkd-tap-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for `systemd.netdev(5)` `[NetDev]` + `[Tap]` `Kind=tap` virtual TAP device INI definitions.

## Scope
- Required section `[NetDev]` with required `Name` (`1..15` chars, `[A-Za-z0-9_.-]`) and `Kind=tap`, plus optional `MTUBytes` (`68..65535`) and `Description` (`1..31` printable ASCII).
- Optional section `[Tap]` with optional `OneQueue`, `MultiQueue`, `PacketInfo`, `VNetHeader` (`true|false|yes|no|0|1`), and `User`/`Group` (`1..31` chars, `[A-Za-z0-9_.-]`).
- Accepts `#`, `;` comments, blank lines, `LF`/`CRLF`, and whitespace around `=` or trailing on lines.
- Rejects unknown/unclosed/duplicate sections, trailing junk after `]`, keys before any section, unknown/duplicate keys, missing `=`, bare `CR`, control bytes (except `HT`/`LF`/`CR`), `DEL`, non-ASCII, and empty/oversized (`> 240` B) inputs.

## Build & Verification
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile` (`--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- Binary: `systemd_networkd_tap_hdr_pure_gs_gate.elf` (`44906` B, SHA-256 `e4880d3e9d464944f69e27fac385bac7e340ee07e042bbd76438b12efee2a845`)
- Hardening: `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Self-tests: `46/46 PASS` (23 valid + 23 invalid), magic `0x54415044` (`"TAPD"`, `1413566532`)
- Runtime parity (`env -i PATH=""`, 2 runs): `26d3acf94a1035dc1468ed1630a71507a7aadc89fa3a91d34dd293057c4b9d83`
