# splunk-visualizations-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Splunk `visualizations.conf` custom visualization configuration headers.

## Allowlisted Keys (12)

1. `label`
2. `description`
3. `default_height`
4. `allow_user_selection`
5. `disabled`
6. `search_fragment`
7. `supports_trellis`
8. `supports_drilldown`
9. `supports_export`
10. `icon`
11. `version`
12. `category`

## Checks

- `[stanza]` header framing and `#`/`;` comment lines
- `LF` and `CRLF` line endings; bare `CR` rejection
- Strict key allowlist (case-sensitive) and duplicate key rejection via staged pending bit slot
- Tab (`0x09`) and ASCII control-byte (`<0x20`, `0x7f`) rejection
- 44 embedded test vectors (`44/44 PASS`), magic header `0x5350565A` (`"SPVZ"`)

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/splunk-visualizations-conf-hdr-pure-gs/splunk_visualizations_conf_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/splunk-visualizations-conf-hdr-pure-gs/splunk_visualizations_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 \
  --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/splunk-visualizations-conf-hdr-pure-gs/SHA256SUMS
```

## Artifacts

- `splunk_visualizations_conf_hdr_pure_gs_gate.elf`: `89786` bytes, sha256 `90c83a9cc9ccdbb03829f5a0a9f175383a9a8b7f4eedb02accb9f3f5153f52ba` (`DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- `splunk_visualizations_conf_hdr_pure_gs_gate.gs`: `40335` bytes, sha256 `d9045ecafbbe99a90a6791226e3ff75b1b244d14511b5b0dd1eb87975c62e6a7`
