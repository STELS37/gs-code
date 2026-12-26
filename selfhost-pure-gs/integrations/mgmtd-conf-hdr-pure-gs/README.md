# mgmtd-conf-hdr-pure-gs

Pure-GS static zero-libc ELF64 FRRouting `mgmtd.conf` Management daemon configuration validator gate (pivoted from existing `ospf6d-conf-hdr-pure-gs` / `ldpd-conf-hdr-pure-gs`).

- Binary: `mgmtd_conf_hdr_pure_gs_gate.elf` (28,890 B, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`, `zero_libc=1`)
- SHA-256: `ccec8b8146212f2eb83d979e032ea0ef7693a9825f7c3f7a5e722b078578c199`
- Directives (12): `hostname`, `password`, `log`, `frr`, `mgmtd`, `service`, `line`, `vty`, `ip`, `ipv6`, `no`, `end`
- Rules: `#`/`!` comments, `LF`/`CRLF`, duplicate scalar directive rejection (`hostname`, `password`) via staged pending slot, control-byte rejection
- Self-test: `44/44 PASS`, magic `1296518449` (`0x4d474d31` `"MGM1"`), 2-run `env -i PATH=""` parity `3c68a064ce2f6a9287b0f3ab4c237f4fccd086cc4bfc809a0ff2014e03233f6c`
- Build:
  `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile mgmtd_conf_hdr_pure_gs_gate.gs mgmtd_conf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
