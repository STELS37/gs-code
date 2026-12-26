# npmrc-ini-cfg-hdr-pure-gs

Pure-GS S1 zero-libc static ELF64 validator for `.npmrc` npm registry and configuration INI files.

## Artifact

- Source: `npmrc_ini_cfg_hdr_pure_gs_gate.gs`
- Binary: `npmrc_ini_cfg_hdr_pure_gs_gate.elf` ( bytes, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- Binary SHA-256: ``
- Runtime 2-run SHA-256 parity (`env -i PATH=""`, `geo=8192`): ``
- Summary tag: `(1, 44, 44, 0, 1, 1, 1, 1313885522)` (`"NPMR"` / `0x4E504D52`)
- Self-tests: `44/44 PASS` (14 valid, 30 invalid)

## Validation Scope

- ASCII `.npmrc` (`LF`/`CRLF`, blank lines, `#` and `;` comments), requiring `>=1` valid `key=value` entry
- Allowed keys: `registry`, `@<scope>:registry` (lowercase scope `[a-z0-9][a-z0-9._-]*`), `engine-strict`, `save-exact`, `audit`, `fund`, `legacy-peer-deps`, `strict-ssl` (`true`/`false`), `fetch-retries` (`0..10`), `fetch-timeout` (`1..300000`), `cache` (non-empty path)
- Requires `https://` URL with host for `registry` / `@scope:registry` (rejects `http://`)
- Rejects duplicate keys and duplicate scopes, unknown keys, missing `=`, invalid booleans/integers/bounds, empty files, and control/DEL bytes

## Build

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/npmrc-ini-cfg-hdr-pure-gs/npmrc_ini_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/npmrc-ini-cfg-hdr-pure-gs/npmrc_ini_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
