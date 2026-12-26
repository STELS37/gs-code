# hickory-dns-toml-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Hickory DNS (formerly Trust-DNS) `named.toml` configurations.

## Validation Rules
- Allowlisted keys (12-bit seen mask, staged pending key bit):
  `listen_addrs_ipv4`, `listen_addrs_ipv6`, `listen_port`, `tcp_request_timeout`, `directory`, `zones`, `tls_cert`, `log_level`, `allow_networks`, `deny_networks`, `disable_https`, `disable_quic`.
- Full-line `#` comments, blank lines, strict `key = value` (and `key=value`), `LF`/`CRLF`.
- Rejects duplicate keys, unknown/malformed keys, missing `=` or value, empty/comment-only/whitespace-only inputs, bare `CR`, tabs, and control bytes (`0x00..0x08`, `0x09`, `0x0B..0x0C`, `0x0E..0x1F`, `0x7F`).

## Deterministic Build & Verify
```sh
gs_driver_p3.elf --det-compile hickory_dns_toml_hdr_pure_gs_gate.gs hickory_dns_toml_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
- Self-tests: `44/44 PASS` (`MAGIC=0x4849434b`, `STREAM_LEN=1437`).
- Zero libc: `INTERP=0 DYNAMIC=0 NEEDED=0`.
