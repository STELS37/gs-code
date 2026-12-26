# nekobox-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 NekoBox proxy/transport RFC 8259 JSON config validator.

- Strict RFC 8259 JSON root object validator with allowlisted top-level keys:
  `log`, `dns`, `inbounds`, `outbounds`, `route`, `server`, `port`, `protocol`, `security`, `sni`, `timeout`, `flags`
- Duplicate top-level key rejection via staged pending key-bit slot flushed into seen mask
- Trailing-comma rejection, `LF`/`CRLF` handling with bare-CR rejection (`prev_cr` slot `4`), control-byte rejection
- Deterministic build: `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Binary: `_gate.elf` (`121930` B, SHA-256 `cba20da26ebdee329d63fd22a68e311c7141ec4a6d1e495990168754f21d9d8b`)
- Magic: `0x4e4b424a`
- Verification: `44/44 PASS`, `VSUM=138905277`, 2-run parity `525c0ccdb8e52ea28e72e74a27e0e6f2ece8275a973e9d6b8ccd1c2c51da2844` (`env -i PATH=""`)
