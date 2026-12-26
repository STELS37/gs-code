# systemd-networkd-vrf-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for `systemd.netdev(5)` `[NetDev]` + `[VRF]` `Kind=vrf` Virtual Routing and Forwarding INI definitions.

## Scope
- Required section `[NetDev]` with required `Name` (`1..15` chars, `[A-Za-z0-9_.-]`) and `Kind=vrf`, plus optional `MTUBytes` (`68..65535`) and `Description` (`1..31` printable ASCII).
- Required section `[VRF]` with required `Table` (`1..4294967295`, validated as exact decimal digits with zero-overflow hi/lo 5-digit compare for 10-digit values).
- Accepts `#`, `;` comments, blank lines, `LF`/`CRLF`, and whitespace around `=` or trailing on lines.
- Rejects unknown/unclosed/duplicate sections, trailing junk after `]`, keys before any section, unknown/duplicate keys, missing `=`, bare `CR`, control bytes (except `HT`/`LF`/`CR`), `DEL`, non-ASCII, and empty/oversized (`> 240` B) inputs.

## Build & Verification
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile` (`--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- Binary: `systemd_networkd_vrf_hdr_pure_gs_gate.elf` (`48138` B, SHA-256 `2cf49f2f59835b73340664d4a628c995de48173eb8de1359576d8fad9c1ec7a1`)
- Hardening: `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Self-tests: `46/46 PASS` (23 valid + 23 invalid), magic `0x56524631` (`"VRF1"`, `1448232497`)
- Runtime parity (`env -i PATH=""`, 2 runs): `b4281eeb715e4e67e2690dfe4c4f7f94af208f7219af89638f617582376a586b`
