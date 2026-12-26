# hysteria2-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Hysteria2 QUIC proxy/transport RFC 8259 JSON config validator.

- Strict RFC 8259 JSON root object validator with allowlisted top-level keys:
  `server`, `auth`, `bandwidth`, `tls`, `sni`, `insecure`, `obfs`, `socks5`, `http`, `lazy`, `timeout`, `flags`
- Duplicate top-level key rejection via staged pending key-bit slot flushed into seen mask
- Trailing-comma rejection, `LF`/`CRLF` handling with bare-CR rejection (`prev_cr` slot `4`), control-byte rejection
- Deterministic build: `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Binary: `_gate.elf` (`120730` B, SHA-256 `b54df9e18f39a81831b8995b921a8b2104a227857d87d19ae83f5ebadfacfb6e`)
- Magic: `0x4859324a`
- Verification: `44/44 PASS`, `VSUM=138905277`, 2-run parity `4109310e9044c867c6455a3012a79d85e0c4431f710f2bbe0b3790cfa73a8238` (`env -i PATH=""`)
