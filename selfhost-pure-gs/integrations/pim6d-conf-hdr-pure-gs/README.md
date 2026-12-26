# pim6d-conf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for FRRouting `pim6d.conf` PIMv6 multicast daemon configuration headers.

## Scope

- Allowlisted directives: `hostname`, `password`, `log`, `router`, `pim6`, `interface`, `ipv6`, `mld`, `rp`, `join-prune-interval`, `no`, `end`.
- Supports `#` and `!` comments and `LF`/`CRLF` line endings.
- Rejects duplicate scalar directives (`hostname`, `password`) via staged pending-bit flush (`s[8009]` -> `s[8002]`).
- Rejects control bytes and unknown directives.

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile pim6d_conf_hdr_pure_gs_gate.gs pim6d_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Magic: `1347237425` (`0x504D3631`, `"PM61"`)
- Self-test: `44/44 PASS` under `timeout 3s env -i PATH=""`
