# systemd-networkd-bridge-hdr-pure-gs

Standalone zero-libc pure-GS ELF64 validator for `systemd.netdev(5)` bridge configuration files (`[NetDev]` + `[Bridge]` INI sections).

## Scope
- Required sections: `[NetDev]`, `[Bridge]` (duplicate sections rejected)
- `[NetDev]` allowlisted keys:
  - `Name` (required, `1..15` chars `[A-Za-z0-9_.-]`)
  - `Kind` (required, must be `bridge`)
  - `MTUBytes` (`68..65535`)
  - `Description` (printable ASCII, `1..128` chars)
- `[Bridge]` allowlisted keys:
  - `HelloTimeSec` (`1..3600`)
  - `MaxAgeSec` (`1..3600`)
  - `ForwardDelaySec` (`1..3600`)
  - `AgeingTimeSec` (`0..86400`)
  - `Priority` (`0..65535`)
  - `GroupForwardMask` (`0..65535`)
  - `DefaultPVID` (`0..4094`)
  - `MulticastQuerier` (`yes|no|true|false|0|1`)
  - `MulticastSnooping` (`yes|no|true|false|0|1`)
  - `VLANFiltering` (`yes|no|true|false|0|1`)
  - `VLANProtocol` (`802.1q|802.1ad`)
  - `STP` (`yes|no|true|false|0|1`)
  - `MulticastIGMPVersion` (`2|3`)
- Syntax: `#` and `;` comments, `LF` and `CRLF` line endings, duplicate key rejection, control-byte rejection.

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/systemd-networkd-bridge-hdr-pure-gs/systemd_networkd_bridge_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/systemd-networkd-bridge-hdr-pure-gs/systemd_networkd_bridge_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## ABI
- Stdin: `struct.pack("<II", 8192, 0) + b"\x00" * 32768`
- Stdout: `32768` bytes (`8192` little-endian `i32`)
- Header at `s[7936..7943]`: `(overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x42524731)`
- Per-check flags at `s[7944..7987]` (44 deterministic tests: `0..27` valid, `28..43` invalid)
