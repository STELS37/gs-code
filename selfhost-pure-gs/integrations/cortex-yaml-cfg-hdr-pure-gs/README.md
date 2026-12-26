# cortex-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator and deterministic self-test gate for CNCF Cortex `cortex.yaml` horizontally scalable Prometheus YAML configuration files.

## Scope

- Allowlisted top-level YAML keys:
  - `target`
  - `auth_enabled` (boolean check: `true` / `false`)
  - `server`
  - `distributor`
  - `ingester`
  - `storage`
  - `blocks_storage`
  - `compactor`
  - `querier`
  - `query_frontend`
  - `ruler`
  - `alertmanager`
  - `limits`
- `#` comment lines and inline comments
- `LF` and `CRLF` line endings
- Duplicate top-level key rejection
- Even-space indentation enforcement
- Tab and control-byte rejection

## Build & Determinism

Compiled with `selfhost-pure-gs/bin/gs_driver_p3.elf`:

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile cortex_yaml_cfg_hdr_pure_gs_gate.gs cortex_yaml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `25402` bytes
- SHA-256: `7a9ca5751904c04bea89f0a3062fddee791416ff656acd1ce903aa138041b002`
- Reproducible 2× build: `DET=true`
- ELF linkage: static zero-libc (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)

## Verification

- Stdin frame: `struct.pack("<Q", 8192) + bytes(8192 * 4)`
- Runtime: `env -i PATH="/bin:/usr/bin" ./cortex_yaml_cfg_hdr_pure_gs_gate.elf`
- Stdout length: `32768` bytes (`8192` `i32` words)
- Header at words `7936..7943`: `(1, 45, 45, 999, 1, 1, 1, 1129469016)` (`MAGIC = 0x43525458`)
- Per-test flags at words `7000..7044`: `45/45 PASS`
- 2-run stdout SHA-256 parity: `dff6b7aa0b068e24bb896d0944fed794793533c7594fc42f3d1e36f97830fd92`
