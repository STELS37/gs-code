# isisd-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for FRR/Quagga `isisd.conf` IS-IS routing daemon configuration files.

## Validated Rules
- Allowlisted top-level directives/blocks:
  `hostname`, `password`, `enable`, `log`, `interface`, `router`, `isis`,
  `net`, `is-type`, `metric-style`, `redistribute`, `passive-interface`,
  `log-adjacency-changes`, `line`.
- Block directives allowing indented sub-lines: `interface`, `router`, `line`.
- Comments: `!` and `#` (full-line and inline).
- Line endings: `LF` and `CRLF` (rejects bare `CR`).
- Singleton enforcement (staged pending bit flushed into seen bitmask): rejects duplicate `hostname` and missing `hostname` argument.
- Security/hygiene: rejects control bytes (`0x00..0x1f` except `LF`/`CR`), tab (`0x09`), `DEL` (`0x7f`), unknown directives, empty/comment-only configs, and leading indentation outside a block.

## Build & Run
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/isisd-conf-hdr-pure-gs/isisd_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/isisd-conf-hdr-pure-gs/isisd_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## ABI
- Header at `s[7936..7943]`: `(overall_ok, passed, total, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x49534931 "ISI1")`.
- Per-test pass flags (`0|1`) at `s[7944..7987]` (`44/44`).
