# watchfrr-conf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for FRRouting `watchfrr.conf` watchdog configuration headers.

## Scope

- Allowlisted directives: `hostname`, `password`, `log`, `service`, `debug`, `watchfrr`, `restart`, `timeout`, `interval`, `min`, `max`, `end`.
- Supports `#` and `!` comments and `LF`/`CRLF` line endings.
- Rejects duplicate scalar directives (`hostname`, `password`) via staged pending-bit flush (`s[8009]` -> `s[8002]`).
- Rejects control bytes and unknown directives.

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile watchfrr_conf_hdr_pure_gs_gate.gs watchfrr_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Magic: `1464226353` (`0x57465231`, `"WFR1"`)
- Self-test: `44/44 PASS` under `timeout 3s env -i PATH=""`
