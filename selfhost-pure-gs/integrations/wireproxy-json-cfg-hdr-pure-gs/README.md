# wireproxy-json-cfg-hdr-pure-gs

WireProxy WireGuard userspace proxy JSON config validator in pure GS zero-libc ELF64.

- **Allowlisted top-level keys (12):** `interface`, `private_key`, `address`, `dns`, `mtu`, `peer`, `public_key`, `endpoint`, `allowed_ips`, `keepalive`, `socks5_bind`, `http_bind`
- **Rules:** strict RFC 8259 root object, `LF`/`CRLF`, bare-CR and control-byte rejection, duplicate top-level key rejection via staged pending slot, trailing-comma rejection.
- **Magic:** `0x5752504a`
- **Binary:** `_gate.elf` (116330 B, SHA-256 `2defaa0429fcf50590083351e8954c79539155a50d78bdfa20efa4ebd24471d5`, `det=1`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Verification:** `44/44 PASS` (`VSUM=138905277`), 2-run SHA-256 parity `e4593147e384cbca917102e854b776b3a64d9fadd01a8bcddfb403caec0759ae` under `timeout 3s env -i PATH=""`.
