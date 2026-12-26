# splunk-multikv-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Splunk `multikv.conf` multi-key-value table extraction configuration headers.

## Allowlisted Keys (12)

1. `pre.start`
2. `pre.end`
3. `header.start`
4. `header.end`
5. `body.label`
6. `body.delimiter`
7. `body.chars`
8. `max_lines`
9. `ignore_trailing`
10. `strip_quotes`
11. `disabled`
12. `description`

## Checks

- `[stanza]` header framing and `#`/`;` comment lines
- `LF` and `CRLF` line endings; bare `CR` rejection
- Strict key allowlist (case-sensitive) and duplicate key rejection via staged pending bit slot
- Tab (`0x09`) and ASCII control-byte (`<0x20`, `0x7f`) rejection
- 44 embedded test vectors (`44/44 PASS`), magic header `0x53504D4B` (`"SPMK"`)

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/splunk-multikv-conf-hdr-pure-gs/splunk_multikv_conf_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/splunk-multikv-conf-hdr-pure-gs/splunk_multikv_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 \
  --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/splunk-multikv-conf-hdr-pure-gs/SHA256SUMS
```

## Artifacts

- `splunk_multikv_conf_hdr_pure_gs_gate.elf`: `87866` bytes, sha256 `daf700a32c28a7282d1ed193081b960885cdf0582e0eb786ae2faf55c9ff4cec` (`DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- `splunk_multikv_conf_hdr_pure_gs_gate.gs`: `39010` bytes, sha256 `f38925dcb024eb0f24636fdc1d19d8bf174ad48e0fd2164544591bbeb63172ef`
