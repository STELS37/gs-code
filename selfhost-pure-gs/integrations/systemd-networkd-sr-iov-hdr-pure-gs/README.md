# systemd-networkd-sr-iov-hdr-pure-gs

Standalone pure-GS zero-libc `systemd.network(5)` `[SR-IOV]` section INI validator gate.

- **Required section**: `[SR-IOV]` (rejects missing/unknown/duplicate sections and keys before section)
- **Allowlisted keys**: `VirtualFunction` (`0..255`), `VLANId` (`0..4094`), `QualityOfService` (`0..7`), `VLANProtocol` (`802.1Q|802.1ad`), `MACSpoofCheck`, `QueryReceiveSideScaling`, `Trust`, `LinkState` (`auto|enable|disable`), `MACAddress` (`XX:XX:XX:XX:XX:XX`)
- **Rules**: `#`/`;` comments, blank lines, `LF`/`CRLF`, boolean enums (`yes|no|true|false|0|1`), duplicate key rejection
- **Build**: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile systemd_networkd_sr_iov_hdr_pure_gs_gate.gs systemd_networkd_sr_iov_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- **ABI**: Static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `det=1`, `zero_libc=1`)
- **Size**: `82394` bytes
- **SHA-256**: `f9b1c38ed64abb26a739dfdd7b128c20d5f140fa23906eb975dcf175001a987a`
- **Verification**: `46/46 PASS` (24 valid, 22 invalid), 2-run parity `bbb8ed302175681d70f413c118a2c3050b1541d9c273d784449b5c8cbf92f7b9` under `env -i PATH=""`, `MAGIC=0x5352494F`
