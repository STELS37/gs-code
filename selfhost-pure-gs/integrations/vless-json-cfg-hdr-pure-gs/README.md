# vless-json-cfg-hdr-pure-gs

VLESS pluggable transport JSON config validator in pure GS zero-libc ELF64.

- **Allowlisted top-level keys (12):** `address`, `port`, `id`, `flow`, `encryption`, `security`, `serverName`, `fingerprint`, `alpn`, `allowInsecure`, `timeout`, `flags`
- **Rules:** strict RFC 8259 root object, `LF`/`CRLF`, bare-CR and control-byte rejection, duplicate top-level key rejection via staged pending slot, trailing-comma rejection.
- **Magic:** `0x564c454a`
- **Binary:** `_gate.elf` (105178 B, SHA-256 `155a330764bc5dc1bb50965b9decd2f94293ced8cad180326880f6324c73ec26`, `det=1`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Verification:** `44/44 PASS` (`VSUM=138905277`), 2-run SHA-256 parity `778d5ccbb9615a8f6b74a9bb8db27547f50309aa8456e073a7a3610b6a0e7e47` under `timeout 3s env -i PATH=""`.
