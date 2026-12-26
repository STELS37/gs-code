# adguard-checkconf-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for AdGuard Home DNS configuration directives.

- Allowlisted directives (12): `bind_host`, `bind_port`, `cache_size`, `dns`, `upstream_dns`, `bootstrap_dns`, `ratelimit`, `refuse_any`, `edns_cs_enabled`, `dnssec_enabled`, `querylog`, `statistics`
- Comments: `#` only (`;` rejected)
- Line endings: `LF` and `CRLF` (bare `CR` and control bytes rejected)
- Duplicate singleton directives (`bind_host`, `cache_size`) rejected via staged pending slot
- Magic: `1095189297` (`"AGC1"`)
- Self-tests: `44/44 PASS` under `timeout 3s env -i PATH=""` at `nw=8192`

Build:

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/adguard-checkconf-hdr-pure-gs/adguard_checkconf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/adguard-checkconf-hdr-pure-gs/adguard_checkconf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
