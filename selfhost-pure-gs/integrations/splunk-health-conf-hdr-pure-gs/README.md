# splunk-health-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Splunk `health.conf` health monitoring configuration headers.

## Allowlisted Keys (12)

1. `disabled`
2. `red`
3. `yellow`
4. `display_name`
5. `description`
6. `friendly_name`
7. `alert_disabled`
8. `min_action`
9. `threshold`
10. `interval`
11. `category`
12. `owner`

## Checks

- `[stanza]` header framing and `#`/`;` comment lines
- `LF` and `CRLF` line endings; bare `CR` rejection
- Strict key allowlist (case-sensitive) and duplicate key rejection via staged pending bit slot
- Tab (`0x09`) and ASCII control-byte (`<0x20`, `0x7f`) rejection
- 44 embedded test vectors (`44/44 PASS`), magic header `0x5350484C` (`"SPHL"`)

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/splunk-health-conf-hdr-pure-gs/splunk_health_conf_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/splunk-health-conf-hdr-pure-gs/splunk_health_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 \
  --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/splunk-health-conf-hdr-pure-gs/SHA256SUMS
```

## Artifacts

- `splunk_health_conf_hdr_pure_gs_gate.elf`: `84874` bytes, sha256 `b85c1fd18c80b881489c10cfb302213c2c705685c1d530f13759e315428a3263` (`DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- `splunk_health_conf_hdr_pure_gs_gate.gs`: `37099` bytes, sha256 `a6128331a808ae235c40902da44bef639f6e5711716d8bf8f558ccc327d76a1b`
