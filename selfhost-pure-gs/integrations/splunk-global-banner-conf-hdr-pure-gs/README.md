# splunk-global-banner-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Splunk `global-banner.conf` global UI banner configuration headers.

## Allowlisted Keys (12)

1. `global_banner_visible`
2. `global_banner_message`
3. `global_banner_background_color`
4. `global_banner_hyperlink`
5. `global_banner_hyperlink_text`
6. `global_banner_disabled`
7. `global_banner_dismissible`
8. `global_banner_position`
9. `global_banner_color`
10. `description`
11. `owner`
12. `app`

## Checks

- `[stanza]` header framing and `#`/`;` comment lines
- `LF` and `CRLF` line endings; bare `CR` rejection
- Strict key allowlist (case-sensitive) and duplicate key rejection via staged pending bit slot
- Tab (`0x09`) and ASCII control-byte (`<0x20`, `0x7f`) rejection
- 44 embedded test vectors (`44/44 PASS`), magic header `0x53504742` (`"SPGB"`)

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/splunk-global-banner-conf-hdr-pure-gs/splunk_global_banner_conf_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/splunk-global-banner-conf-hdr-pure-gs/splunk_global_banner_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 \
  --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/splunk-global-banner-conf-hdr-pure-gs/SHA256SUMS
```

## Artifacts

- `splunk_global_banner_conf_hdr_pure_gs_gate.elf`: `98074` bytes, sha256 `a622464547948e3d9e1910d08ee482279b4b5599ea86f3ff6c8e34daf08bfa6c` (`DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- `splunk_global_banner_conf_hdr_pure_gs_gate.gs`: `44694` bytes, sha256 `111cbb8db97b7b402e50df33c37736e749221a23e249689daf513fe7a7e80562`
