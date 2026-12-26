# systemd-networkd-dropin-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for `systemd-networkd` drop-in override (`*.d/*.conf`) INI definitions (pivoted from `systemd-networkd-kind-tun-hdr-pure-gs` because `systemd-networkd-tun-hdr-pure-gs` already exists on `origin/main`).

## Scope
- Allowed sections (at least one required, no duplicates):
  - `[Match]`: `Name` (`1..15` chars, `[A-Za-z0-9_.*-]`), `MACAddress` (`XX:XX:XX:XX:XX:XX`, 17 chars, hex digits + `:` separators)
  - `[Network]`: `DHCP` (`yes|no|ipv4|ipv6`), `DNS` (`1..31` `[0-9A-Fa-f.:]`), `IPv6AcceptRA` (`yes|no|true|false|0|1`), `Gateway` (`1..31` `[0-9A-Fa-f.:]`)
  - `[Link]`: `MTUBytes` (`68..65535`, decimal, no leading zero), `Unmanaged` (`yes|no|true|false|0|1`)
- Accepts `#`, `;` comments, blank lines, `LF`/`CRLF`, and whitespace around `=` or trailing on lines.
- Rejects unknown/unclosed/duplicate sections, trailing junk after `]`, keys before any section, unknown/cross-section/duplicate keys, missing `=`, bare `CR`, control bytes (except `HT`/`LF`/`CR`), `DEL`, non-ASCII, and empty/oversized (`> 240` B) inputs.

## Build & Verification
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile` (`--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- Binary: `systemd_networkd_dropin_hdr_pure_gs_gate.elf` (`43050` B, SHA-256 `f51a5c5136193492f8b1e4f9c90e90042d6cc0b6f533c5bbc42554225f33ccf8`)
- Hardening: `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Self-tests: `48/48 PASS` (24 valid + 24 invalid), magic `0x4452504E` (`"DRPN"`, `1146245198`)
- Runtime parity (`env -i PATH=""`, 2 runs): `b7ba200301a850d29d3e01545c1091fe5190d5bbcbc0a009e0d0ddbd6191949f`
