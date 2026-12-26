# mimir-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator and deterministic self-test gate for Grafana Mimir `mimir.yaml` metrics backend YAML configuration files.

## Scope

- Allowlisted top-level YAML keys:
  - `multitenancy_enabled` (boolean check: `true` / `false`)
  - `blocks_storage`
  - `compactor`
  - `distributor`
  - `ingester`
  - `limits`
  - `querier`
  - `query_frontend`
  - `ruler`
  - `server`
  - `store_gateway`
- `#` comment lines and inline comments
- `LF` and `CRLF` line endings
- Duplicate top-level key rejection
- Even-space indentation enforcement
- Tab and control-byte rejection

## Build & Determinism

Compiled with `selfhost-pure-gs/bin/gs_driver_p3.elf`:

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile mimir_yaml_cfg_hdr_pure_gs_gate.gs mimir_yaml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `24986` bytes
- SHA-256: `2ba5de48c2123df1f53d5d0f88dd4dc181db106cdcae22f571da36538d87c76b`
- Reproducible 2× build: `DET=true`
- ELF linkage: static zero-libc (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)

## Verification

- Stdin frame: `struct.pack("<Q", 8192) + bytes(8192 * 4)`
- Runtime: `env -i PATH="/bin:/usr/bin" ./mimir_yaml_cfg_hdr_pure_gs_gate.elf`
- Stdout length: `32768` bytes (`8192` `i32` words)
- Header at words `7936..7943`: `(1, 44, 44, 999, 1, 1, 1, 1296649554)` (`MAGIC = 0x4D494D52`)
- Per-test flags at words `7000..7043`: `44/44 PASS`
- 2-run stdout SHA-256 parity: `390970b27f517a16cb48b628a2106ecf82cf5a307ae0a95f55336f61c970e74c`
