# juicity2-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Juicity v2 QUIC proxy/transport RFC 8259 JSON config validator.

- Strict RFC 8259 JSON root object validator with allowlisted top-level keys:
  `listen`, `server`, `uuid`, `password`, `sni`, `allow_insecure`, `congestion_control`, `log_level`, `disable_sni`, `pinned_certchain`, `timeout`, `flags`
- Duplicate top-level key rejection via staged pending key-bit slot flushed into seen mask
- Trailing-comma rejection, `LF`/`CRLF` handling with bare-CR rejection (`prev_cr` slot `4`), control-byte rejection
- Deterministic build: `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Binary: `_gate.elf` (`135802` B, SHA-256 `4c688ae09df8c8367a5a0ef2bce9a952647e20878e931430ee5e341e5e797939`)
- Magic: `0x4a55324a`
- Verification: `44/44 PASS`, `VSUM=138905277`, 2-run parity `9fc22c3ae9a4a96ebd8895cadc42fba0dbed894ea305060757988a7d22042bf4` (`env -i PATH=""`)
