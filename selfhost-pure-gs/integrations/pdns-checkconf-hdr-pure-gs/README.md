# pdns-checkconf-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for PowerDNS `pdns_server --config=check` directives.

- Allowlisted directives (12): `launch`, `local-address`, `local-port`, `allow-axfr-ips`, `master`, `slave`, `api`, `api-key`, `webserver`, `webserver-port`, `setuid`, `setgid`
- Comments: `#` only (`;` rejected)
- Line endings: `LF` and `CRLF` (bare `CR` and control bytes rejected)
- Duplicate singleton directives (`launch`, `local-port`) rejected via staged pending slot
- Magic: `1346650929` (`"PDC1"`)
- Self-tests: `44/44 PASS` under `timeout 3s env -i PATH=""` at `nw=8192`

Build:

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/pdns-checkconf-hdr-pure-gs/pdns_checkconf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/pdns-checkconf-hdr-pure-gs/pdns_checkconf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
