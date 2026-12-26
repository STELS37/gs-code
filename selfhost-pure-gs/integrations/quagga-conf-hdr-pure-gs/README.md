# quagga-conf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Quagga routing suite `zebra.conf` configuration headers.

## Scope

- Allowlisted directives: `hostname`, `password`, `enable`, `log`, `interface`, `ip`, `ipv6`, `route`, `service`, `line`, `debug`, `end`.
- Supports `#` and `!` comments and `LF`/`CRLF` line endings.
- Rejects duplicate scalar directives (`hostname`, `password`) via staged pending-bit flush (`s[8009]` -> `s[8002]`).
- Rejects control bytes and unknown directives.

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile quagga_conf_hdr_pure_gs_gate.gs quagga_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Magic: `1364541745` (`0x51554131`, `"QUA1"`)
- Self-test: `44/44 PASS` under `timeout 3s env -i PATH=""`
