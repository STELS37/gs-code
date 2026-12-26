# splunk-commands-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Splunk `commands.conf` custom search commands configuration headers.

## Allowlisted Keys (12)

1. `filename`
2. `streaming`
3. `retainsevents`
4. `overrides_timeorder`
5. `supports_rawargs`
6. `supports_multivalues`
7. `run_in_preview`
8. `passauth`
9. `enableheader`
10. `outputheader`
11. `chunked`
12. `disabled`

## Checks

- `[stanza]` header framing and `#`/`;` comment lines
- `LF` and `CRLF` line endings; bare `CR` rejection
- Strict key allowlist (case-sensitive) and duplicate key rejection via staged pending bit slot
- Tab (`0x09`) and ASCII control-byte (`<0x20`, `0x7f`) rejection
- 44 embedded test vectors (`44/44 PASS`), magic header `0x5350434D` (`"SPCM"`)

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/splunk-commands-conf-hdr-pure-gs/splunk_commands_conf_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/splunk-commands-conf-hdr-pure-gs/splunk_commands_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 \
  --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/splunk-commands-conf-hdr-pure-gs/SHA256SUMS
```

## Artifacts

- `splunk_commands_conf_hdr_pure_gs_gate.elf`: `90170` bytes, sha256 `e31f083f863a2eda1396bebc3c05569c50aace415597d588b4884c6fb1e7fa40` (`DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- `splunk_commands_conf_hdr_pure_gs_gate.gs`: `40584` bytes, sha256 `64714abdde35fb5b784ce09212fb5ab96cfdc4a9dd8e25581f080dbd43c79b33`
