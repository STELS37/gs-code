# openospfd-conf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for OpenOSPFD `ospfd.conf` routing daemon configuration headers.

## Scope

- Allowlisted directives: `router-id`, `fib-update`, `redistribute`, `area`, `interface`, `auth-type`, `auth-key`, `metric`, `hello-interval`, `router-dead-time`, `retransmit-interval`, `passive`.
- Supports `#` comments and `LF`/`CRLF` line endings.
- Rejects duplicate scalar directives (`router-id`, `fib-update`) via staged pending-bit flush (`s[8009]` -> `s[8002]`).
- Rejects control bytes and unknown directives.

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile openospfd_conf_hdr_pure_gs_gate.gs openospfd_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Magic: `1330598705` (`0x4F4F5331`, `"OOS1"`)
- Self-test: `44/44 PASS` under `timeout 3s env -i PATH=""`
