# xtls-json-cfg-hdr-pure-gs

XTLS Vision pluggable transport JSON config validator in pure GS zero-libc ELF64.

- **Allowlisted top-level keys (12):** `address`, `port`, `id`, `flow`, `encryption`, `security`, `serverName`, `fingerprint`, `alpn`, `allowInsecure`, `timeout`, `flags`
- **Rules:** strict RFC 8259 root object, `LF`/`CRLF`, bare-CR and control-byte rejection, duplicate top-level key rejection via staged pending slot, trailing-comma rejection.
- **Magic:** `0x58544c4a`
- **Binary:** `_gate.elf` (105530 B, SHA-256 `86fe6edfb866c18f25eced71e4a126d9a61c4596e7d4ba13de3a6deab0ec34f4`, `det=1`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Verification:** `44/44 PASS` (`VSUM=138905277`), 2-run SHA-256 parity `6b318ce867f0765ce2ebeacab3bd68d64de6fad1526cf6fc5fa1480aaa3c3106` under `timeout 3s env -i PATH=""`.
