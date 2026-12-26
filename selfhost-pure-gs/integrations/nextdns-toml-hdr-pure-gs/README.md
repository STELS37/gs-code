# nextdns-toml-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for NextDNS CLI `nextdns.conf` / TOML configurations.

## Validation Rules
- Allowlisted keys (12-bit seen mask, staged pending key bit):
  `profile`, `listen`, `control`, `timeout`, `log-queries`, `cache-size`, `cache-max-age`, `max-ttl`, `mdns`, `report-client-info`, `use-hosts`, `hardened-privacy`.
- Full-line `#` comments, blank lines, `key = value`, `key=value`, and `key value` forms, `LF`/`CRLF`.
- Rejects duplicate keys, unknown/malformed keys, missing values, empty/comment-only/whitespace-only inputs, bare `CR`, tabs, and control bytes (`0x00..0x08`, `0x09`, `0x0B..0x0C`, `0x0E..0x1F`, `0x7F`).

## Deterministic Build & Verify
```sh
gs_driver_p3.elf --det-compile nextdns_toml_hdr_pure_gs_gate.gs nextdns_toml_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
- Self-tests: `44/44 PASS` (`MAGIC=0x4e446e53`, `STREAM_LEN=1225`).
- Zero libc: `INTERP=0 DYNAMIC=0 NEEDED=0`.
