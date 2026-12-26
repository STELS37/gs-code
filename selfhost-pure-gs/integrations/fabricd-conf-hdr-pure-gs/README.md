# fabricd-conf-hdr-pure-gs

Pure-GS static zero-libc ELF64 FRRouting `fabricd.conf` OpenFabric routing daemon configuration validator gate.

- Binary: `fabricd_conf_hdr_pure_gs_gate.elf` (31,690 B, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`, `zero_libc=1`)
- SHA-256: `e9c25a5e9fd2c766239acdddb6fa95cc7115602c4924837624cad8e810521c60`
- Directives (12): `hostname`, `password`, `log`, `router`, `openfabric`, `net`, `domain-password`, `set-overload-bit`, `is-type`, `lsp-gen-interval`, `no`, `end`
- Rules: `#`/`!` comments, `LF`/`CRLF`, duplicate scalar directive rejection (`hostname`, `password`) via staged pending slot, control-byte rejection
- Self-test: `44/44 PASS`, magic `1178681905` (`0x46414231` `"FAB1"`), 2-run `env -i PATH=""` parity `9bf8645b6f82077ae12f5eb68dea90c74818d18cb2d7448d255f37bdf03d72e3`
- Build:
  `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile fabricd_conf_hdr_pure_gs_gate.gs fabricd_conf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
