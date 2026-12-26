# babeld-conf-hdr-pure-gs

Pure-GS zero-libc ELF64 FRR/Babel `babeld.conf` distance-vector routing daemon config validator.

## Validated Surface
- Allowlisted top-level directives/blocks:
  - `hostname` (singleton, argument required)
  - `password`, `enable`, `log`, `interface` (block), `router` (block), `babel`, `network`, `redistribute`, `babel-diversifying`, `resend-delay`, `default`, `access-list`, `line` (block)
- `!` and `#` full-line and inline comments
- `LF` and `CRLF` line endings (rejects bare `CR`)
- Rejects duplicate `hostname`, missing `hostname` argument, unknown top-level directives, leading spaces outside an enclosing block, tabs (`0x09`), ASCII control bytes (`0x00..0x1F` except `LF`/`CR`), and `DEL` (`0x7F`)

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/babeld-conf-hdr-pure-gs/babeld_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/babeld-conf-hdr-pure-gs/babeld_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## ABI
- stdin: `uint32_le(8192), uint32_le(0)` followed by `32768` zero bytes
- stdout: `32768` bytes (`8192` little-endian `int32`)
- header `s[7936..7943]`: `(overall_ok, passed, total, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=1111573041)` (`0x42414231` `"BAB1"`)
- per-test pass flags: `s[7944..7987]` (`44` deterministic cases)
