# anytls-json-cfg-hdr-pure-gs

AnyTLS pluggable transport JSON config validator in pure GS zero-libc ELF64.

- **Allowlisted top-level keys (12):** `server`, `server_port`, `password`, `sni`, `alpn`, `insecure`, `idle_session_check_interval`, `idle_session_timeout`, `min_idle_session`, `padding_scheme`, `log_level`, `fast_open`
- **Rules:** strict RFC 8259 root object, `LF`/`CRLF`, bare-CR and control-byte rejection, duplicate top-level key rejection via staged pending slot, trailing-comma rejection.
- **Magic:** `0x414e594a`
- **Binary:** `_gate.elf` (112986 B, SHA-256 `290bad1b3bb3a26471e7c15bd2127980a2ea9aa291a06791cab71d5b58273063`, `det=1`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- **Verification:** `44/44 PASS` (`VSUM=138905277`), 2-run SHA-256 parity `c7c90fafed69f736482436abe58d939faf602c64d90af09d374bf753b21f4ac8` under `timeout 3s env -i PATH=""`.
