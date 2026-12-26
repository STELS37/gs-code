# splunk-times-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Splunk `times.conf` time range picker configuration headers.

## Allowlisted Keys (12)

1. `label`
2. `header_label`
3. `earliest_time`
4. `latest_time`
5. `order`
6. `sub_menu`
7. `disabled`
8. `is_sub_menu`
9. `default`
10. `display_order`
11. `category`
12. `description`

## Checks

- `[stanza]` header framing and `#`/`;` comment lines
- `LF` and `CRLF` line endings; bare `CR` rejection
- Strict key allowlist (case-sensitive) and duplicate key rejection via staged pending bit slot
- Tab (`0x09`) and ASCII control-byte (`<0x20`, `0x7f`) rejection
- 44 embedded test vectors (`44/44 PASS`), magic header `0x5350544D` (`"SPTM"`)

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/splunk-times-conf-hdr-pure-gs/splunk_times_conf_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/splunk-times-conf-hdr-pure-gs/splunk_times_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 \
  --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/splunk-times-conf-hdr-pure-gs/SHA256SUMS
```

## Artifacts

- `splunk_times_conf_hdr_pure_gs_gate.elf`: `87130` bytes, sha256 `f49be355bbde240e2444ecf12038b02463b1be5f636620184ca22c7a48c5c1f4` (`DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- `splunk_times_conf_hdr_pure_gs_gate.gs`: `38760` bytes, sha256 `e294c3e1b445e7398ba743361b4fa0b2afb83e3fb268c0f376fa005ff0733c70`
