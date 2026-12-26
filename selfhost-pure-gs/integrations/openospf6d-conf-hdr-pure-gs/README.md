# openospf6d-conf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for OpenOSPF6D `ospf6d.conf` routing daemon configuration headers.

## Allowlisted Directives
`router-id` (scalar bit 1, required arg), `fib-update` (scalar bit 2), `redistribute`, `area` (block), `interface` (block), `metric`, `hello-interval`, `router-dead-time`, `retransmit-interval`, `passive`, `no`, `end`.

Supports `#`/`!` comments, `LF`/`CRLF`, duplicate scalar directive rejection via staged pending slot (`s[8009]` -> `s[8002]`), and control-byte rejection.

## Build
```
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/openospf6d-conf-hdr-pure-gs/openospf6d_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/openospf6d-conf-hdr-pure-gs/openospf6d_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification
- Self-test vectors: `44/44 PASS` under `timeout 3s env -i PATH=""` at `nw=8192`.
- Result header at index `7936`: `(1, 44, 44, -1, 1, 1, 1, 1330599473)` (`"OO61"`).
- Per-case results at indices `7944..7987`: all `1`.
