# sharpd-conf-hdr-pure-gs

Pure-GS static zero-libc ELF64 FRRouting `sharpd.conf` SHARPD daemon configuration validator gate (pivoted from existing `frr-zebra-conf-hdr-pure-gs`).

- Binary: `sharpd_conf_hdr_pure_gs_gate.elf` (29,034 B, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`, `zero_libc=1`)
- SHA-256: `58462fe246519390d8ac2645c6405c66c97a4e56872d4693b594a5aca93457de`
- Directives (12): `hostname`, `password`, `log`, `sharp`, `install`, `remove`, `routes`, `nexthop`, `vrf`, `debug`, `no`, `end`
- Rules: `#`/`!` comments, `LF`/`CRLF`, duplicate scalar directive rejection (`hostname`, `password`) via staged pending slot, control-byte rejection
- Self-test: `44/44 PASS`, magic `1397248049` (`0x53485031` `"SHP1"`), 2-run `env -i PATH=""` parity `a01a7a9cd0dd163eb73c438653550b9449b0a50ee5c700d4e50c3aba6be71f89`
- Build:
  `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile sharpd_conf_hdr_pure_gs_gate.gs sharpd_conf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
