# systemd-networkd-veth-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for `systemd.netdev(5)` `[NetDev]` + `[Peer]` `Kind=veth` virtual Ethernet pair INI definitions.

## Scope
- Required section `[NetDev]` with required `Name` (`1..15` chars, `[A-Za-z0-9_.-]`) and `Kind=veth`, plus optional `MTUBytes` (`68..65535`) and `MACAddress` (`XX:XX:XX:XX:XX:XX` hex).
- Optional section `[Peer]` with optional `Name` (`1..15` chars, `[A-Za-z0-9_.-]`) and `MACAddress` (`XX:XX:XX:XX:XX:XX` hex).
- Accepts `#`, `;` comments, blank lines, `LF`/`CRLF`, and whitespace around `=` or trailing on lines.
- Rejects unknown/unclosed/duplicate sections, trailing junk after `]`, keys before any section, unknown/duplicate keys, missing `=`, bare `CR`, control bytes (except `HT`/`LF`/`CR`), `DEL`, non-ASCII, and empty/oversized (`> 240` B) inputs.

## Build & Verification
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile` (`--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- Binary: `systemd_networkd_veth_hdr_pure_gs_gate.elf` (`46490` B, SHA-256 `5c4f8a25d6d81fcea316d08b1fc84e66559ea3794a6ae907177fc8e6b92511ad`)
- Hardening: `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Self-tests: `46/46 PASS` (23 valid + 23 invalid), magic `0x56455448` (`"VETH"`, `1447384136`)
- Runtime parity (`env -i PATH=""`, 2 runs): `710d99e4f953e71ba1e2d2e7fb239c01841e9d59ca69aa1f99733df9f1c7e9a4`
