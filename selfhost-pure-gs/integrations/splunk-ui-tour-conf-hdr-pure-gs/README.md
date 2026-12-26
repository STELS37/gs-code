# splunk-ui-tour-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Splunk `ui-tour.conf` guided UI tour configuration headers.

## Allowlisted Keys (12)

1. `type`
2. `label`
3. `context`
4. `imageContext`
5. `imageCaption`
6. `imageName`
7. `tourPage`
8. `stepCount`
9. `disabled`
10. `skipText`
11. `doneText`
12. `description`

## Checks

- `[stanza]` header framing and `#`/`;` comment lines
- `LF` and `CRLF` line endings; bare `CR` rejection
- Strict key allowlist (case-sensitive) and duplicate key rejection via staged pending bit slot
- Tab (`0x09`) and ASCII control-byte (`<0x20`, `0x7f`) rejection
- 44 embedded test vectors (`44/44 PASS`), magic header `0x53505554` (`"SPUT"`)

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/splunk-ui-tour-conf-hdr-pure-gs/splunk_ui_tour_conf_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/splunk-ui-tour-conf-hdr-pure-gs/splunk_ui_tour_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 \
  --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/splunk-ui-tour-conf-hdr-pure-gs/SHA256SUMS
```

## Artifacts

- `splunk_ui_tour_conf_hdr_pure_gs_gate.elf`: `85562` bytes, sha256 `092641662ae51c3264fc4488f0c61a27929dbafa7d56d50b2378ce4ee0b30811` (`DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- `splunk_ui_tour_conf_hdr_pure_gs_gate.gs`: `37664` bytes, sha256 `629679c7722441cda059013fd6a3d6914c8a701d60523db3f591d5f55207ee70`
