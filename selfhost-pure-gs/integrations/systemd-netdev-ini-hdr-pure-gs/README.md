# systemd-netdev-ini-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for systemd `systemd.netdev(5)` (`/etc/systemd/network/*.netdev`) virtual network device INI units.

## Scope
- Required section: `[NetDev]`
- Optional sections: `[VLAN]`, `[Bond]`, `[Bridge]`
- `[NetDev]` keys:
  - `Name` (required, `1..15` chars `[A-Za-z0-9_.-]+`)
  - `Kind` (required, enum: `bridge`, `bond`, `vlan`, `veth`, `macvlan`, `ipvlan`, `dummy`, `tun`, `tap`, `vxlan`, `wireguard`)
  - `MTUBytes` (decimal integer `68..65535`)
  - `MACAddress` (`XX:XX:XX:XX:XX:XX` or `XX-XX-XX-XX-XX-XX`, consistent separator, hex digits)
  - `Description` (non-empty printable ASCII)
- `[VLAN]` keys:
  - `Id` (decimal integer `0..4094`)
- Comments: `#` and `;` full-line comments, blank lines, `LF` and `CRLF` line endings
- Rejects control bytes, missing `[NetDev]`, missing `Name`/`Kind`, unknown sections/keys, wrong-section keys, keys before section, missing `=`, invalid `Kind`/`Name`/`MACAddress`/`MTUBytes`/`Id`, empty input, and oversized input (`>256` bytes)

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  systemd_netdev_ini_hdr_pure_gs_gate.gs \
  systemd_netdev_ini_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## ABI
- Geometry: `8192` `i32` words (`32768` bytes stdout under `env -i PATH=""`)
- Header `s[7936..7943]`: `(overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x4e445631)`
- Per-test flags: `s[7944..7987]` (`1` = PASS)
