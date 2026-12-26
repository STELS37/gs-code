# staticd-conf-hdr-pure-gs

Pure-GS static zero-libc ELF64 FRRouting `staticd.conf` static routing daemon configuration validator gate.

- Binary: `staticd_conf_hdr_pure_gs_gate.elf` (28,906 B, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`, `zero_libc=1`)
- SHA-256: `9ef9e0d148f8b6b04d7d703345951e0f08e594525f90df0820dda21c9d98ab69`
- Directives (12): `hostname`, `password`, `log`, `ip`, `ipv6`, `route`, `vrf`, `nexthop`, `bfd`, `distance`, `no`, `end`
- Rules: `#`/`!` comments, `LF`/`CRLF`, duplicate scalar directive rejection (`hostname`, `password`) via staged pending slot, control-byte rejection
- Self-test: `44/44 PASS`, magic `1398031409` (`0x53544431` `"STD1"`), 2-run `env -i PATH=""` parity `e1db655933fa2c6acf783942d60ae8f6c0ffc487bbb6d400de27d6b2551fc324`
- Build:
  `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile staticd_conf_hdr_pure_gs_gate.gs staticd_conf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
