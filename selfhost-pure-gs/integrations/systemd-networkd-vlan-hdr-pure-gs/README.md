# systemd-networkd-vlan-hdr-pure-gs

Standalone pure-GS zero-libc `systemd.netdev(5)` `[NetDev]` + `[VLAN]` section INI validator gate.

- **Required sections**: `[NetDev]` and `[VLAN]` (in either order; rejects missing/unknown/duplicate sections and keys before section)
- **Allowlisted keys**: `[NetDev]`: `Name`, `Kind` (`vlan`), `MTUBytes` (`68..65535`), `Description`; `[VLAN]`: `Id` (`0..4094`), `GVRP`, `MVRP`, `LooseBinding`, `ReorderHeader`, `EgressQOSMaps`, `IngressQOSMaps`
- **Rules**: `#`/`;` comments, blank lines, `LF`/`CRLF`, boolean enums (`yes|no|true|false|0|1`), duplicate key rejection
- **Build**: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile systemd_networkd_vlan_hdr_pure_gs_gate.gs systemd_networkd_vlan_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- **ABI**: Static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `det=1`, `zero_libc=1`)
- **Size**: `113258` bytes
- **SHA-256**: `294c3d2d9c11c2c87b790c806394ccc4fc5e609c5647454d4d16f4984332f92d`
- **Verification**: `46/46 PASS` (24 valid, 22 invalid), 2-run parity `b3b20373c390bedd6c721c744ff9415f46c553702082ddd6bbfda20ec0019608` under `env -i PATH=""`, `MAGIC=0x564C414E`
