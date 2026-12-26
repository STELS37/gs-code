# naive-json-cfg-hdr-pure-gs

NaiveProxy pluggable transport JSON config validator in pure GS zero-libc ELF64.

- **Allowlisted top-level keys (12):** `listen`, `proxy`, `log`, `padding`, `resolver`, `host_resolver_rules`, `concurrency`, `insecure_concurrency`, `extra_headers`, `quic`, `timeout`, `flags`
- **Rules:** strict RFC 8259 root object, `LF`/`CRLF`, bare-CR and control-byte rejection, duplicate top-level key rejection via staged pending slot, trailing-comma rejection.
- **Magic:** `0x4e41494a`
- **Binary:** `_gate.elf` (113242 B, SHA-256 `eae3a6ea3ffc1d61b436cc66852b50d9136395959c4732925f44a103035c4e3c`, `det=1`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Verification:** `44/44 PASS` (`VSUM=138905277`), 2-run SHA-256 parity `67be676b45b34d0bc44839b8e27fe7f236ea0d1eb41ef633f0169f7e23833982` under `timeout 3s env -i PATH=""`.
