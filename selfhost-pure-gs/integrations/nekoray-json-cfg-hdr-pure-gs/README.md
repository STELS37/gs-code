# nekoray-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 NekoRay proxy/transport RFC 8259 JSON config validator.

- Strict RFC 8259 JSON root object validator with allowlisted top-level keys:
  `log`, `dns`, `inbounds`, `outbounds`, `route`, `server`, `port`, `protocol`, `security`, `sni`, `timeout`, `flags`
- Duplicate top-level key rejection via staged pending key-bit slot flushed into seen mask
- Trailing-comma rejection, `LF`/`CRLF` handling with bare-CR rejection (`prev_cr` slot `4`), control-byte rejection
- Deterministic build: `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Binary: `_gate.elf` (`121930` B, SHA-256 `dbfc3343353ea82df7bfbaf5bbbcbeb780140c4116bd617ea4d52a6bd44f4d56`)
- Magic: `0x4e4b524a`
- Verification: `44/44 PASS`, `VSUM=138905277`, 2-run parity `167fb62781de68d6b0abbd6fe9192d5ec872ecbe4f55c5b57894ddf031835e39` (`env -i PATH=""`)
