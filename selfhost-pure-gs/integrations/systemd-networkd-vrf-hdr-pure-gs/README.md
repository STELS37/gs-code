# systemd-networkd-vrf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator gate for systemd `systemd.netdev(5)` `[NetDev]` + `[VRF]` (`Kind=vrf`) Virtual Routing and Forwarding device INI files.

## Validated Rules
- Sections: `[NetDev]` (required, ≥1 directive) and `[VRF]` (optional).
- `[NetDev]` keys: `Name` (`1..15` chars `[A-Za-z0-9._-]`), `Kind` (`vrf`), `MTUBytes` (`68..65535`), `Description` (printable ASCII, spaces allowed).
- `[VRF]` keys: `TableId` (`1..2147483647`).
- Syntax: `#`/`;` comments, blank lines, `LF`/`CRLF`, optional whitespace around `=`, trailing whitespace trimming on non-`Description` values.
- Rejections: empty (`1`), >256 B (`2`), control bytes/bare `CR` (`3`), missing `[NetDev]` or zero `[NetDev]` directives (`4`), keys before section or malformed/unknown sections (`5`), duplicate sections (`6`), unknown/misplaced keys (`7`), duplicate keys (`8`), missing `=`/empty key (`9`), empty value (`10`), invalid value (`11`).

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  systemd_networkd_vrf_hdr_pure_gs_gate.gs systemd_networkd_vrf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```
