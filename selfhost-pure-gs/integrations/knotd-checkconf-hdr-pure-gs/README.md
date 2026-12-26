# knotd-checkconf-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for Knot DNS `knotc conf-check` directives.

- Allowlisted directives (12): `server`, `listen`, `database`, `zone`, `domain`, `storage`, `file`, `remote`, `acl`, `mod-dnssec`, `policy`, `log`
- Comments: `#` only (`;` rejected)
- Line endings: `LF` and `CRLF` (bare `CR` and control bytes rejected)
- Duplicate singleton directives (`server`, `database`) rejected via staged pending slot
- Magic: `1262764849` (`"KDC1"`)
- Self-tests: `44/44 PASS` under `timeout 3s env -i PATH=""` at `nw=8192`

Build:

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/knotd-checkconf-hdr-pure-gs/knotd_checkconf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/knotd-checkconf-hdr-pure-gs/knotd_checkconf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
