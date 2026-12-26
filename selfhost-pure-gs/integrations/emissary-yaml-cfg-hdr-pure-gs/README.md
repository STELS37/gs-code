# emissary-yaml-cfg-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for Emissary-ingress / Ambassador Kubernetes API gateway YAML configurations.

## Scope

- **Allowlisted top-level keys (12)**: `apiVersion`, `kind`, `metadata`, `spec`, `hostname`, `prefix`, `service`, `timeout_ms`, `rewrite`, `tls`, `cors`, `mapping`
- **Syntax checks**: `#` comments, `LF`/`CRLF` line endings, indented child YAML lines, duplicate top-level key rejection, missing `:` rejection, strict tab/control-byte/bare-CR rejection
- **Error codes**: `0` OK, `1` empty/comments-only, `2` tab/control byte/bare CR, `3` unknown top-level key, `4` missing colon/syntax, `5` duplicate top-level key
- **Self-tests**: 48 deterministic cases (`T00`..`T47`), rolling hash `MOD=65521`

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/emissary-yaml-cfg-hdr-pure-gs/emissary_yaml_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/emissary-yaml-cfg-hdr-pure-gs/emissary_yaml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  timeout 3s env -i PATH="" ./selfhost-pure-gs/integrations/emissary-yaml-cfg-hdr-pure-gs/emissary_yaml_cfg_hdr_pure_gs_gate.elf | sha256sum
```
