# systemd-networkd-vxlan-hdr-pure-gs

Standalone pure-GS zero-libc `systemd.netdev(5)` `[NetDev]` + `[VXLAN]` section INI validator gate.

- **Required sections**: `[NetDev]` and `[VXLAN]` (in either order; rejects missing/unknown/duplicate sections and keys before section)
- **Allowlisted keys**: `[NetDev]`: `Name`, `Kind` (`vxlan`), `MTUBytes` (`68..65535`), `Description`; `[VXLAN]`: `VNI` (`0..16777215`), `Remote`, `Local`, `Group`, `TOS` (`0..255`), `TTL` (`0..255`), `MacLearning`, `FDBAgeingSec`, `MaximumFDBEntries` (`1..1048576`), `ReduceARPProxy`, `L2MissNotification`, `L3MissNotification`, `RouteShortCircuit`, `UDPCheckSum`, `UDP6ZeroCheckSumTx`, `UDP6ZeroCheckSumRx`, `DestinationPort` (`1..65535`), `Independent`
- **Rules**: `#`/`;` comments, blank lines, `LF`/`CRLF`, boolean enums (`yes|no|true|false|0|1`), duplicate key rejection
- **Build**: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile systemd_networkd_vxlan_hdr_pure_gs_gate.gs systemd_networkd_vxlan_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- **ABI**: Static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `det=1`, `zero_libc=1`)
- **Size**: `127290` bytes
- **SHA-256**: `572e6d664aa2c3dff733c8c6e5712ba178d37035453c15dd073b693028742cd7`
- **Verification**: `46/46 PASS` (24 valid, 22 invalid), 2-run parity `25fdb036695efd46cf7cfdb891d378df096271fa365ca02eb6cdd213acdbf900` under `env -i PATH="/bin:/usr/bin"`, `MAGIC=0x56584C4E`
