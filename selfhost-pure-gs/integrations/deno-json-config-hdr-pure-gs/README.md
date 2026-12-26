# deno-json-config-hdr-pure-gs

Pure-GS S1 zero-libc static ELF64 validator for Deno `deno.json` configuration files.

## Artifact

- Source: `deno_json_config_hdr_pure_gs_gate.gs`
- Binary: `deno_json_config_hdr_pure_gs_gate.elf` ( bytes, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- Binary SHA-256: ``
- Runtime 2-run SHA-256 parity (`env -i PATH=""`, `geo=8192`): ``
- Summary tag: `(1, 44, 44, 0, 1, 1, 1, 1145392719)` (`"DENO"` / `0x44454E4F`)
- Self-tests: `44/44 PASS` (14 valid, 30 invalid)

## Validation Scope

- Root JSON object with `>=1` key, balanced `{}`/`[]`, nesting depth `<= 16`, trailing-comma rejection, and escaped strings
- Allowed top-level keys: `"name"` (scoped `@scope/pkg` or lowercase `[a-z0-9._-]+`), `"version"` (SemVer `X.Y.Z`), `"exports"` (string starting with `./` or flat map of `.`/`./...` keys to `./...` values), `"tasks"` (flat non-empty string map), `"imports"` (flat non-empty string map), `"lock"` (boolean or non-empty string)
- Rejects malformed JSON, empty object, unknown/duplicate top-level keys, invalid `"name"`/SemVer/`"exports"`/`"lock"`, non-string task/import values, and control/DEL bytes

## Build

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/deno-json-config-hdr-pure-gs/deno_json_config_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/deno-json-config-hdr-pure-gs/deno_json_config_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
