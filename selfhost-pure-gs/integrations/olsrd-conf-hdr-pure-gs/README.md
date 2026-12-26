# olsrd-conf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for OLSRd `olsrd.conf` mesh routing daemon configuration headers.

## Scope

- Allowlisted directives: `hostname`, `password`, `log`, `debuglevel`, `ipversion`, `pollrate`, `interface`, `loadplugin`, `hna4`, `hna6`, `no`, `end`.
- Supports `#` and `!` comments and `LF`/`CRLF` line endings.
- Rejects duplicate scalar directives (`hostname`, `password`) via staged pending-bit flush (`s[8009]` -> `s[8002]`).
- Rejects control bytes and unknown directives.

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile olsrd_conf_hdr_pure_gs_gate.gs olsrd_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Magic: `1330402097` (`0x4F4C5331`, `"OLS1"`)
- Self-test: `44/44 PASS` under `timeout 3s env -i PATH=""`
