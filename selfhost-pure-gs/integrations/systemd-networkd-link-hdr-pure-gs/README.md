# systemd-networkd-link-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for `systemd.link(5)` `[Match]` + `[Link]` network link device configuration INI definitions.

## Scope
- Required section `[Match]` (no duplicates): `MACAddress`, `PermanentMACAddress` (`XX:XX:XX:XX:XX:XX`), `Path` (`1..31` `[A-Za-z0-9_.:/-]`), `Driver` (`1..31` `[A-Za-z0-9_.-]`), `OriginalName` (`1..15` `[A-Za-z0-9_.*-]`), `Type` (`ether|wlan|wwan|loopback|vlan|bridge|bond|veth|tun|tap`).
- Optional section `[Link]` (no duplicates): `Name` (`1..15` `[A-Za-z0-9_.-]`), `NamePolicy` (`1..31` `[A-Za-z0-9_ -]`), `MTUBytes` (`68..65535`, decimal, no leading zero), `MACAddressPolicy` (`persistent|random|none`), `Description` (`1..31` printable ASCII), `WakeOnLan` (`phy|unicast|multicast|broadcast|arp|magic|secureon|off`), `Unmanaged` (`yes|no|true|false|0|1`).
- Accepts `#`, `;` comments, blank lines, `LF`/`CRLF`, and whitespace around `=` or trailing on lines.
- Rejects unknown/unclosed/duplicate sections, trailing junk after `]`, missing `[Match]`, keys before any section, unknown/cross-section/duplicate keys, missing `=`, bare `CR`, control bytes (except `HT`/`LF`/`CR`), `DEL`, non-ASCII, and empty/oversized (`> 240` B) inputs.

## Build & Verification
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile` (`--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- Binary: `systemd_networkd_link_hdr_pure_gs_gate.elf` (`66602` B, SHA-256 `90f3a318749d335615ffa99d751b7a986cc6882e540f2acf53e9c77973ef3851`)
- Hardening: `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Self-tests: `48/48 PASS` (24 valid + 24 invalid), magic `0x4C494E4B` (`"LINK"`, `1279872587`)
- Runtime parity (`env -i PATH=""`, 2 runs): `7c3078873bb81819cffb591ab2674934f3769d579b59a89106f0f24a79e0fd8a`
