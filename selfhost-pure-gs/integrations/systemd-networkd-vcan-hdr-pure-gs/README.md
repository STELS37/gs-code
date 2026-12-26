# systemd-networkd-vcan-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator gate for systemd `systemd.netdev(5)` `[NetDev]` (`Kind=vcan`) Virtual CAN device INI files.

## Validated Rules
- Section: `[NetDev]` (required, ≥1 directive).
- Keys: `Name` (`1..15` chars `[A-Za-z0-9._-]`), `Kind` (`vcan`), `MTUBytes` (`16..65535`), `Description` (printable ASCII, spaces allowed).
- Syntax: `#`/`;` comments, blank lines, `LF`/`CRLF`, optional whitespace around `=`, trailing whitespace trimming on non-`Description` values.
- Rejections: empty (`1`), >256 B (`2`), control bytes/bare `CR` incl. trailing `CR` at EOF (`3`), missing `[NetDev]`/zero directives (`4`), keys before section or malformed/unknown sections (`5`), duplicate sections (`6`), unknown keys (`7`), duplicate keys (`8`), missing `=`/empty key (`9`), empty value (`10`), invalid value (`11`).

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  systemd_networkd_vcan_hdr_pure_gs_gate.gs systemd_networkd_vcan_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```
