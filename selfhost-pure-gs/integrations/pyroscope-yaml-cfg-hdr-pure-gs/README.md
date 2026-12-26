# pyroscope-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator and deterministic self-test gate for Grafana Pyroscope `pyroscope.yaml` continuous profiling backend YAML configuration files.

## Scope

- Allowlisted top-level YAML keys:
  - `target`
  - `server`
  - `distributor`
  - `ingester`
  - `compactor`
  - `querier`
  - `query_frontend`
  - `storage`
  - `pyroscopedb`
  - `limits`
  - `multitenancy_enabled` (boolean check: `true` / `false`)
  - `memberlist`
- `#` comment lines and inline comments
- `LF` and `CRLF` line endings
- Duplicate top-level key rejection
- Even-space indentation enforcement
- Tab and control-byte rejection

## Build & Determinism

Compiled with `selfhost-pure-gs/bin/gs_driver_p3.elf`:

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile pyroscope_yaml_cfg_hdr_pure_gs_gate.gs pyroscope_yaml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `25082` bytes
- SHA-256: `8b392e75a17863e29ae30808a640adf50dbd1656b0719be82caaeb47484a236d`
- Reproducible 2× build: `DET=true`
- ELF linkage: static zero-libc (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)

## Verification

- Stdin frame: `struct.pack("<Q", 8192) + bytes(8192 * 4)`
- Runtime: `env -i PATH="/bin:/usr/bin" ./pyroscope_yaml_cfg_hdr_pure_gs_gate.elf`
- Stdout length: `32768` bytes (`8192` `i32` words)
- Header at words `7936..7943`: `(1, 44, 44, 999, 1, 1, 1, 1348031055)` (`MAGIC = 0x5059524F`)
- Per-test flags at words `7000..7043`: `44/44 PASS`
- 2-run stdout SHA-256 parity: `782418dd0413898f46e7b7c25f6e3811f1289ba66419b7673b019205a00e12b7`
