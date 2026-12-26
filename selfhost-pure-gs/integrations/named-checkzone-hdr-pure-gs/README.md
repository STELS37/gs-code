# named-checkzone-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for BIND `named-checkzone` DNS zone directives.

- Allowlisted directives (12): `ttl`, `origin`, `soa`, `ns`, `a`, `aaaa`, `cname`, `mx`, `txt`, `ptr`, `srv`, `caa`
- Comments: `;` only (`#` rejected)
- Line endings: `LF` and `CRLF` (bare `CR` and control bytes rejected)
- Duplicate singleton directives (`ttl`, `soa`) rejected via staged pending slot
- Magic: `1313036849` (`"NCZ1"`)
- Self-tests: `44/44 PASS` under `timeout 3s env -i PATH=""` at `nw=8192`

Build:

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/named-checkzone-hdr-pure-gs/named_checkzone_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/named-checkzone-hdr-pure-gs/named_checkzone_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
