# splunk-sourcetypes-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Splunk `sourcetypes.conf` sourcetype classification configuration headers.

## Allowlisted Keys (12)

1. `description`
2. `category`
3. `disabled`
4. `pulldown_type`
5. `SHOULD_LINEMERGE`
6. `LINE_BREAKER`
7. `TIME_FORMAT`
8. `TIME_PREFIX`
9. `MAX_TIMESTAMP_LOOKAHEAD`
10. `TRUNCATE`
11. `CHARSET`
12. `KV_MODE`

## Checks

- `[stanza]` header framing and `#`/`;` comment lines
- `LF` and `CRLF` line endings; bare `CR` rejection
- Strict key allowlist (case-sensitive) and duplicate key rejection via staged pending bit slot
- Tab (`0x09`) and ASCII control-byte (`<0x20`, `0x7f`) rejection
- 44 embedded test vectors (`44/44 PASS`), magic header `0x53505354` (`"SPST"`)

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/splunk-sourcetypes-conf-hdr-pure-gs/splunk_sourcetypes_conf_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/splunk-sourcetypes-conf-hdr-pure-gs/splunk_sourcetypes_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 \
  --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/splunk-sourcetypes-conf-hdr-pure-gs/SHA256SUMS
```

## Artifacts

- `splunk_sourcetypes_conf_hdr_pure_gs_gate.elf`: `89226` bytes, sha256 `f7c8e8b82a8ce54d8ea91f6197028054e54e6d61949ae139e839221fb2f284fa` (`DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- `splunk_sourcetypes_conf_hdr_pure_gs_gate.gs`: `39402` bytes, sha256 `6dfc8508ae6f23e77a88fef486eb44468a6f3f2df13b41403621e176ff0894d1`
