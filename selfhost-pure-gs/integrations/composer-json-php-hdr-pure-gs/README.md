# composer-json-php-hdr-pure-gs

Pure-GS S1 zero-libc static ELF64 validator for PHP Composer `composer.json` manifests.

## Artifact

- Source: `composer_json_php_hdr_pure_gs_gate.gs`
- Binary: `composer_json_php_hdr_pure_gs_gate.elf` ( bytes, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- Binary SHA-256: ``
- Runtime 2-run SHA-256 parity (`env -i PATH=""`, `geo=8192`): ``
- Summary tag: `(1, 44, 44, 0, 1, 1, 1, 1129136210)` (`"CMPR"` / `0x434D5052`)
- Self-tests: `44/44 PASS` (12 valid, 32 invalid)

## Validation Scope

- JSON object validator with balanced `{}`/`[]`, nesting depth `<= 16`, trailing-comma rejection, and escaped strings
- Requires `"name"` matching `vendor/package` (`[a-z0-9]([_.-]?[a-z0-9]+)*/[a-z0-9]([_.-]?[a-z0-9]+)*`)
- Optional `"type"` in `{"library","project","metapackage","composer-plugin"}`
- Optional `"minimum-stability"` in `{"dev","alpha","beta","RC","stable"}`
- Optional `"prefer-stable"` boolean (`true`/`false`)
- Optional `"require"` / `"require-dev"` flat JSON objects with non-empty string values
- Optional `"autoload"` object with optional `"psr-4"` flat non-empty string map
- Rejects malformed JSON, missing/invalid `"name"`, duplicate top-level keys, and control/DEL bytes

## Build

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/composer-json-php-hdr-pure-gs/composer_json_php_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/composer-json-php-hdr-pure-gs/composer_json_php_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
