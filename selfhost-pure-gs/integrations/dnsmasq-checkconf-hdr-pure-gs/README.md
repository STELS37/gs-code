# dnsmasq-checkconf-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for `dnsmasq --test` config directives (pivoted from existing `nsd-checkconf-hdr-pure-gs/`).

- Allowlisted directives (12): `port`, `listen-address`, `cache-size`, `interface`, `bind-interfaces`, `domain-needed`, `bogus-priv`, `server`, `address`, `no-resolv`, `resolv-file`, `log-queries`
- Comments: `#` only (`;` rejected)
- Line endings: `LF` and `CRLF` (bare `CR` and control bytes rejected)
- Duplicate singleton directives (`port`, `cache-size`) rejected via staged pending slot
- Magic: `1145914161` (`"DMC1"`)
- Self-tests: `44/44 PASS` under `timeout 3s env -i PATH=""` at `nw=8192`

Build:

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/dnsmasq-checkconf-hdr-pure-gs/dnsmasq_checkconf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/dnsmasq-checkconf-hdr-pure-gs/dnsmasq_checkconf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
