# splunk-segmenters-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Splunk `segmenters.conf` indexing segmentation configuration headers.

## Allowlisted Keys (12)

1. `MAJOR`
2. `MINOR`
3. `FILTER`
4. `INTER`
5. `LOOKAHEAD`
6. `MAX_LEN`
7. `MIN_LEN`
8. `INDEXED_TOKENS`
9. `DEFAULT`
10. `DISABLED`
11. `WORDS_ONLY`
12. `DESCRIPTION`

## Checks

- `[stanza]` header framing and `#`/`;` comment lines
- `LF` and `CRLF` line endings; bare `CR` rejection
- Strict key allowlist (case-sensitive) and duplicate key rejection via staged pending bit slot
- Tab (`0x09`) and ASCII control-byte (`<0x20`, `0x7f`) rejection
- 44 embedded test vectors (`44/44 PASS`), magic header `0x53505347` (`"SPSG"`)

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/splunk-segmenters-conf-hdr-pure-gs/splunk_segmenters_conf_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/splunk-segmenters-conf-hdr-pure-gs/splunk_segmenters_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 \
  --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/splunk-segmenters-conf-hdr-pure-gs/SHA256SUMS
```

## Artifacts

- `splunk_segmenters_conf_hdr_pure_gs_gate.elf`: `81402` bytes, sha256 `79455de88ee60568d4225774afab34b9b293ffa0cdf9b787e47be35bcbd2824e` (`DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- `splunk_segmenters_conf_hdr_pure_gs_gate.gs`: `34264` bytes, sha256 `34001412328f0f17620edb94faf776cd4a5c3499f36f4256336b5d9a8514ecb7`
