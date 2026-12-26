# vrrpd-conf-hdr-pure-gs

Pure-GS static zero-libc ELF64 FRRouting `vrrpd.conf` VRRP daemon configuration validator gate.

- Binary: `vrrpd_conf_hdr_pure_gs_gate.elf` (22,250 B, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`, `zero_libc=1`)
- SHA-256: `68c49adff0a9ad4950353d9cc8dadbc11a0fd1301098c2c17e4c9dc84a9d1418`
- Directives (12): `hostname`, `password`, `log`, `interface`, `vrrp`, `ip`, `ipv6`, `priority`, `advertisement-interval`, `preempt`, `no`, `end`
- Rules: `#`/`!` comments, `LF`/`CRLF`, duplicate scalar directive rejection (`hostname`, `password`) via staged pending slot, control-byte rejection
- Self-test: `44/44 PASS`, magic `1448235569` (`0x56525231` `"VRR1"`), 2-run `env -i PATH=""` parity `e622b86dd93e2487328ed1b07bcedf1e4482899fd54fb8f837279f62e75dbb89`
- Build:
  `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile vrrpd_conf_hdr_pure_gs_gate.gs vrrpd_conf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
