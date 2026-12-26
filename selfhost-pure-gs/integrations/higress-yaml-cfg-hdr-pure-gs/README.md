# higress-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Higress Envoy-based API Gateway YAML configuration files.
Pivoted from already-existing `gloo-yaml-cfg-hdr-pure-gs`, `contour-yaml-cfg-hdr-pure-gs`, and `emissary-yaml-cfg-hdr-pure-gs`.

## Allowlisted Top-Level Keys (12)

`apiVersion`, `kind`, `metadata`, `spec`, `global`, `gateway`, `controller`, `pilot`, `wasmplugins`, `ingressClass`, `metrics`, `tracing`

## Validation Rules

- Rejects duplicate top-level keys via staged pending slot (`7905`) and 12 per-key seen counters (`7911..7922`).
- Rejects unknown top-level keys and missing colons.
- Rejects tab characters (`0x09`), control bytes (`0x00..0x1F` excluding `LF`/`CR`), and `DEL` (`0x7F`).
- Supports `LF` and `CRLF` line endings; rejects bare `CR` (mid-line or at EOF).
- Supports `#` comments and indented nested YAML lines.
- Rejects empty configs and comment-only configs.

## Self-Tests

Includes 48 deterministic self-test vectors (`T00..T47`) stored in region result slots `8000..8047` with summary header at slots `7936..7943` (magic `1212761939` = `0x48494753`).

## Build

```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/higress-yaml-cfg-hdr-pure-gs/higress_yaml_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/higress-yaml-cfg-hdr-pure-gs/higress_yaml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
