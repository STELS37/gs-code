# thanos-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator and deterministic self-test gate for Thanos `thanos.yaml` object-store/compactor/ruler YAML configuration files.

## Scope

- Allowlisted top-level YAML keys:
  - `type`
  - `config`
  - `prefix`
  - `http_config`
  - `bucket`
  - `endpoint`
  - `region`
  - `insecure` (boolean check: `true` / `false`)
  - `signature_version2` (boolean check: `true` / `false`)
  - `encrypt_sse` (boolean check: `true` / `false`)
  - `put_user_metadata`
  - `part_size`
- `#` comment lines and inline comments
- `LF` and `CRLF` line endings
- Duplicate top-level key rejection
- Even-space indentation enforcement
- Tab and control-byte rejection

## Build & Determinism

Compiled with `selfhost-pure-gs/bin/gs_driver_p3.elf`:

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile thanos_yaml_cfg_hdr_pure_gs_gate.gs thanos_yaml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `25002` bytes
- SHA-256: `dfcedcef275afe5c0cc4d2c8bd3d092e56231d85d8e555f164c7d8e7731a017a`
- Reproducible 2× build: `DET=true`
- ELF linkage: static zero-libc (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)

## Verification

- Stdin frame: `struct.pack("<Q", 8192) + bytes(8192 * 4)`
- Runtime: `env -i PATH="/bin:/usr/bin" ./thanos_yaml_cfg_hdr_pure_gs_gate.elf`
- Stdout length: `32768` bytes (`8192` `i32` words)
- Header at words `7936..7943`: `(1, 44, 44, 999, 1, 1, 1, 1414024787)` (`MAGIC = 0x54484E53`)
- Per-test flags at words `7000..7043`: `44/44 PASS`
- 2-run stdout SHA-256 parity: `8bc4030b8fd333457ef534043140fecddd8c933bcc0a29578bfbdec0693d1d72`
