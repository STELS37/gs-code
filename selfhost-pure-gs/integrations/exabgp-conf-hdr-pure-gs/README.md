# exabgp-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for ExaBGP `exabgp.conf` BGP daemon configuration files.

## Validated Rules
- Allowlisted blocks/directives:
  `neighbor`, `router-id`, `local-address`, `local-as`, `peer-as`,
  `hold-time`, `description`, `family`, `capability`, `process`,
  `static`, `route`, `group`, `template`.
- Singleton duplicate rejection (staged pending bit flushed into seen bitmask):
  `router-id`, `local-address`, `local-as`, `peer-as`, `hold-time`, `description`.
- Balanced `{ }` braces (rejects extra `}` and unclosed `{` at EOF).
- Comments: `#` (full-line and inline).
- Line endings: `LF` and `CRLF` (rejects bare `CR`).
- Security/hygiene: rejects control bytes (`0x00..0x1f` except `LF`/`CR`), tab (`0x09`), `DEL` (`0x7f`), unknown keywords, and empty/comment-only configs.

## Build & Run
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/exabgp-conf-hdr-pure-gs/exabgp_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/exabgp-conf-hdr-pure-gs/exabgp_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## ABI
- Header at `s[7936..7943]`: `(overall_ok, passed, total, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x45584131 "EXA1")`.
- Per-test pass flags (`0|1`) at `s[7944..7987]` (`44/44`).
