# singbox-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 sing-box proxy/transport RFC 8259 JSON config validator.

- Strict RFC 8259 JSON root object validator with allowlisted top-level keys:
  `log`, `dns`, `inbounds`, `outbounds`, `route`, `experimental`, `ntp`, `certificate`, `endpoints`, `services`, `timeout`, `flags`
- Duplicate top-level key rejection via staged pending key-bit slot flushed into seen mask
- Trailing-comma rejection, `LF`/`CRLF` handling with bare-CR rejection (`prev_cr` slot `4`), control-byte rejection
- Deterministic build: `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Binary: `_gate.elf` (`126106` B, SHA-256 `0d1fd8ae773dddb3db47c2c90bbe983eb62395216bbb10c8ae976feeb726af75`)
- Magic: `0x534e474a`
- Verification: `44/44 PASS`, `VSUM=138905277`, 2-run parity `29e9d33f4bc4dfc6b79e47ebc0415dbf91794c17806547aafb20b973524deb2e` (`env -i PATH=""`)
