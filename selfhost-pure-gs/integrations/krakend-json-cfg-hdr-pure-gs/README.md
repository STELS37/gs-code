# krakend-json-cfg-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for KrakenD API Gateway `krakend.json` configurations.

## Scope

- **Allowlisted top-level keys (12)**: `version`, `name`, `port`, `timeout`, `cache_ttl`, `host`, `endpoints`, `extra_config`, `output_encoding`, `read_timeout`, `write_timeout`, `idle_timeout`
- **Syntax checks**: balanced `{}` / `[]`, trailing-comma rejection, quote-aware value scanning, duplicate top-level key rejection, control-byte/tab rejection, trailing junk rejection
- **Error codes**: `0` OK, `1` empty/whitespace-only, `2` control byte/tab, `3` unknown top-level key, `4` syntax/trailing comma, `5` duplicate top-level key
- **Self-tests**: 48 deterministic cases (`T00`..`T47`), rolling hash `MOD=65521`

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/krakend-json-cfg-hdr-pure-gs/krakend_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/krakend-json-cfg-hdr-pure-gs/krakend_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  timeout 3s env -i PATH="" ./selfhost-pure-gs/integrations/krakend-json-cfg-hdr-pure-gs/krakend_json_cfg_hdr_pure_gs_gate.elf | sha256sum
```
