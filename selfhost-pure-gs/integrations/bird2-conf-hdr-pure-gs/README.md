# bird2-conf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for BIRD 2 `bird.conf` Internet routing daemon configuration headers.

## Scope

- Allowlisted directives: `hostname`, `router`, `log`, `debug`, `protocol`, `filter`, `function`, `template`, `define`, `include`, `table`, `end`.
- Supports `#` and `!` comments and `LF`/`CRLF` line endings.
- Rejects duplicate scalar directives (`hostname`, `router`) via staged pending-bit flush (`s[8009]` -> `s[8002]`).
- Rejects control bytes and unknown directives.

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile bird2_conf_hdr_pure_gs_gate.gs bird2_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Magic: `1112687666` (`0x42524432`, `"BRD2"`)
- Self-test: `44/44 PASS` under `timeout 3s env -i PATH=""`
