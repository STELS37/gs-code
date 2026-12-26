# amnezia-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 AmneziaWG/AmneziaVPN proxy/transport RFC 8259 JSON config validator.

- Strict RFC 8259 JSON root object validator with allowlisted top-level keys:
  `private_key`, `address`, `dns`, `mtu`, `jc`, `jmin`, `jmax`, `s1`, `s2`, `h1`, `timeout`, `flags`
- Duplicate top-level key rejection via staged pending key-bit slot flushed into seen mask
- Trailing-comma rejection, `LF`/`CRLF` handling with bare-CR rejection (`prev_cr` slot `4`), control-byte rejection
- Deterministic build: `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Binary: `_gate.elf` (`118058` B, SHA-256 `da032ad11a92ca983fdc4c19bec82958d6e55bb4426ae3a6a5e45d0a683ac8b1`)
- Magic: `0x414d5a4a`
- Verification: `44/44 PASS`, `VSUM=138905277`, 2-run parity `081df6da3c3a5e42a14caf6910fd11437f0ea8a33d5cdcf5cb78735bf804c66a` (`env -i PATH=""`)
