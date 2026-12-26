# bind-checkconf-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for BIND `named-checkconf` options directives.

- Allowlisted directives (12): `directory`, `listen-on`, `pid-file`, `listen-on-v6`, `allow-query`, `allow-recursion`, `recursion`, `forwarders`, `dnssec-validation`, `session-keyfile`, `max-cache-size`, `version`
- Comments: `#` and `//` (`;` and lone `/` rejected)
- Line endings: `LF` and `CRLF` (bare `CR` and control bytes rejected)
- Duplicate singleton directives (`directory`, `pid-file`) rejected via staged pending slot
- Magic: `1111704369` (`"BCC1"`)
- Self-tests: `44/44 PASS` under `timeout 3s env -i PATH=""` at `nw=8192`

Build:

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/bind-checkconf-hdr-pure-gs/bind_checkconf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/bind-checkconf-hdr-pure-gs/bind_checkconf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
