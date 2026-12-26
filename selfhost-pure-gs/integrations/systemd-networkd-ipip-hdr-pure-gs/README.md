# systemd-networkd-ipip-hdr-pure-gs

Standalone zero-libc pure-GS ELF64 validator for `systemd.netdev(5)` IPv4-in-IPv4 tunnel configuration files (`[NetDev]` + optional `[Tunnel]` INI sections, `Kind=ipip`).

## Scope
- Required section: `[NetDev]`
- Optional section: `[Tunnel]`
- Duplicate section and duplicate key rejection
- `[NetDev]` allowlisted keys:
  - `Name` (required, `1..15` chars `[A-Za-z0-9_.-]`)
  - `Kind` (required, must be `ipip`)
  - `MTUBytes` (`68..65535`)
  - `Description` (printable ASCII, `1..128` chars)
- `[Tunnel]` allowlisted keys:
  - `Local` (`3..64` chars `[A-Za-z0-9.:-]`)
  - `Remote` (`3..64` chars `[A-Za-z0-9.:-]`)
  - `TOS` (`0..255`)
  - `TTL` (`0..255`)
  - `DiscoverPathMTU` (`yes|no|true|false|0|1`)
  - `Independent` (`yes|no|true|false|0|1`)
  - `AssignToLoopback` (`yes|no|true|false|0|1`)
  - `FooOverUDP` (`yes|no|true|false|0|1`)
  - `FOUDestinationPort` (`1..65535`)
  - `FOUSourcePort` (`1..65535`)
- Syntax: `#` and `;` comments, `LF` and `CRLF` line endings, control-byte rejection.

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/systemd-networkd-ipip-hdr-pure-gs/systemd_networkd_ipip_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/systemd-networkd-ipip-hdr-pure-gs/systemd_networkd_ipip_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## ABI
- Stdin: `struct.pack("<II", 8192, 0) + b"\x00" * 32768`
- Stdout: `32768` bytes (`8192` little-endian `i32`)
- Header at `s[7936..7943]`: `(overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x49504931)`
- Per-check flags at `s[7944..7987]` (44 deterministic tests: `0..26` valid, `27..43` invalid)
