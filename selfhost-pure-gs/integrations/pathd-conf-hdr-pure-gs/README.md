# pathd-conf-hdr-pure-gs

Pure-GS static zero-libc ELF64 FRRouting `pathd.conf` Segment Routing Path daemon configuration validator gate.

- Binary: `pathd_conf_hdr_pure_gs_gate.elf` (29,818 B, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`, `zero_libc=1`)
- SHA-256: `6cf7d3597b76d1faf5909406dbbd6250d96f3cf028216f0145cb30de9b2cb019`
- Directives (12): `hostname`, `password`, `log`, `segment-routing`, `traffic-eng`, `segment-list`, `policy`, `candidate-path`, `pce`, `pcc`, `no`, `end`
- Rules: `#`/`!` comments, `LF`/`CRLF`, duplicate scalar directive rejection (`hostname`, `password`) via staged pending slot, control-byte rejection
- Self-test: `44/44 PASS`, magic `1347700785` (`0x50544831` `"PTH1"`), 2-run `env -i PATH=""` parity `756164441a62cf2e653d43fa603175e12e49acf0da02202b79ceb4f0ebfaade8`
- Build:
  `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile pathd_conf_hdr_pure_gs_gate.gs pathd_conf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
