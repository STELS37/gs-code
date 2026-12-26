# clash-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Clash/Mihomo proxy/transport RFC 8259 JSON config validator.

- Strict RFC 8259 JSON root object validator with allowlisted top-level keys:
  `port`, `socks_port`, `mixed_port`, `allow_lan`, `mode`, `log_level`, `secret`, `dns`, `proxies`, `rules`, `timeout`, `flags`
- Duplicate top-level key rejection via staged pending key-bit slot flushed into seen mask
- Trailing-comma rejection, `LF`/`CRLF` handling with bare-CR rejection (`prev_cr` slot `4`), control-byte rejection
- Deterministic build: `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Binary: `_gate.elf` (`126378` B, SHA-256 `6674ee4ef5b13af9304f7d9c7e83ae102d60768e8e6f5de49ebaed26e07517cb`)
- Magic: `0x434c534a`
- Verification: `44/44 PASS`, `VSUM=138905277`, 2-run parity `52cc7417b05f80b43543db487b0b460010a1380d29b2d92817853395da635019` (`env -i PATH=""`)
