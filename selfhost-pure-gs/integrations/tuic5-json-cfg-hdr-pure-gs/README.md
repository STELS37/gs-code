# tuic5-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 TUIC v5 QUIC proxy/transport RFC 8259 JSON config validator.

- Strict RFC 8259 JSON root object validator with allowlisted top-level keys:
  `relay`, `server`, `uuid`, `password`, `congestion_control`, `alpn`, `sni`, `udp_relay_mode`, `zero_rtt_handshake`, `log_level`, `timeout`, `flags`
- Duplicate top-level key rejection via staged pending key-bit slot flushed into seen mask
- Trailing-comma rejection, `LF`/`CRLF` handling with bare-CR rejection (`prev_cr` slot `4`), control-byte rejection
- Deterministic build: `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Binary: `_gate.elf` (`132474` B, SHA-256 `6ed1eae80115fc0cc794a2d3f02081307ffe49dff395de3e1f91582211f3ca62`)
- Magic: `0x5455354a`
- Verification: `44/44 PASS`, `VSUM=138905277`, 2-run parity `bae488dacafbcc222682b8dfa893a48e0871eca716a287891d921b55d1f8a58e` (`env -i PATH=""`)
