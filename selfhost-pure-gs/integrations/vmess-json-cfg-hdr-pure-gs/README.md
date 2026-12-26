# vmess-json-cfg-hdr-pure-gs

VMess pluggable transport JSON config validator in pure GS zero-libc ELF64.

- **Allowlisted top-level keys (12):** `address`, `port`, `id`, `alterId`, `security`, `network`, `serverName`, `fingerprint`, `alpn`, `allowInsecure`, `timeout`, `flags`
- **Rules:** strict RFC 8259 root object, `LF`/`CRLF`, bare-CR and control-byte rejection, duplicate top-level key rejection via staged pending slot, trailing-comma rejection.
- **Magic:** `0x564d454a`
- **Binary:** `_gate.elf` (102426 B, SHA-256 `8a7e3d35bfb39f821ff5076503f04bb6c337ce1b59d08ed8d3f839e4268a38f1`, `det=1`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Verification:** `44/44 PASS` (`VSUM=138905277`), 2-run SHA-256 parity `7ffa48d89dd3c93b77c4588dfa0d25a631e3f7a2a5030b4592c9a053b03139cd` under `timeout 3s env -i PATH=""`.
