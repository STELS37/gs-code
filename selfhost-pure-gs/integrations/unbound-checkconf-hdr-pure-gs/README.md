# unbound-checkconf-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for Unbound `unbound-checkconf` directives.

- Allowlisted directives (12): `verbosity`, `num-threads`, `port`, `interface`, `do-ip4`, `do-ip6`, `do-udp`, `do-tcp`, `username`, `directory`, `chroot`, `logfile`
- Comments: `#` only (`;` rejected)
- Line endings: `LF` and `CRLF` (bare `CR` and control bytes rejected)
- Duplicate singleton directives rejected via staged pending slot
- Magic: `1430473521` (`"UCK1"`)
- Self-tests: `44/44 PASS` under `timeout 3s env -i PATH=""` at `nw=8192`

Build:

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/unbound-checkconf-hdr-pure-gs/unbound_checkconf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/unbound-checkconf-hdr-pure-gs/unbound_checkconf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
