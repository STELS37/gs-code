# coredns-checkconf-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for CoreDNS Corefile directives.

- Allowlisted directives (12): `errors`, `health`, `prometheus`, `ready`, `kubernetes`, `forward`, `cache`, `loop`, `reload`, `loadbalance`, `log`, `whoami`
- Comments: `#` only (`;` rejected)
- Line endings: `LF` and `CRLF` (bare `CR` and control bytes rejected)
- Duplicate singleton directives (`errors`, `prometheus`) rejected via staged pending slot
- Magic: `1128547121` (`"CDC1"`)
- Self-tests: `44/44 PASS` under `timeout 3s env -i PATH=""` at `nw=8192`

Build:

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/coredns-checkconf-hdr-pure-gs/coredns_checkconf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/coredns-checkconf-hdr-pure-gs/coredns_checkconf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
