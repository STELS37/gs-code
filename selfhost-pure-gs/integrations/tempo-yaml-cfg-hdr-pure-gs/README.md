# tempo-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator and deterministic self-test gate for Grafana Tempo `tempo.yaml` distributed tracing backend YAML configuration files.

## Scope

- Allowlisted top-level YAML keys:
  - `server`
  - `distributor`
  - `ingester`
  - `compactor`
  - `storage`
  - `querier`
  - `query_frontend`
  - `metrics_generator`
  - `overrides`
  - `multitenancy_enabled` (boolean check: `true` / `false`)
- `#` comment lines and inline comments
- `LF` and `CRLF` line endings
- Duplicate top-level key rejection
- Tab and control-byte rejection

## Build & Determinism

Compiled with `selfhost-pure-gs/bin/gs_driver_p3.elf`:

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile tempo_yaml_cfg_hdr_pure_gs_gate.gs tempo_yaml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `24858` bytes
- SHA-256: `dc392bafe754687a20ccd1570cdb765b82b720a82817949892702111464978bd`
- Reproducible 2× build: `DET=true`
- ELF linkage: static zero-libc (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)

## Verification

- Stdin frame: `struct.pack("<Q", 8192) + bytes(8192 * 4)`
- Runtime: `env -i PATH="/bin:/usr/bin" ./tempo_yaml_cfg_hdr_pure_gs_gate.elf`
- Stdout length: `32768` bytes (`8192` `i32` words)
- Header at words `7936..7943`: `(1, 44, 44, 999, 1, 1, 1, 1413827920)` (`MAGIC = 0x54454D50`)
- Per-test flags at words `7000..7043`: `44/44 PASS`
- 2-run stdout SHA-256 parity: `c00034b0de7b2db53bab29dfdb53b13211f02901d43e397b39dc3abcc1324c79`
