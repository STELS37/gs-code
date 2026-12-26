# victoriametrics-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator and deterministic self-test gate for VictoriaMetrics `vmagent` / `scrape.yml` YAML configuration files.

## Scope

- Allowlisted top-level YAML keys:
  - `global`
  - `scrape_configs`
  - `remote_write`
  - `remote_read`
  - `relabel_configs`
  - `metric_relabel_configs`
  - `alerting`
  - `rule_files`
  - `storage`
  - `retentionPeriod`
  - `httpListenAddr`
  - `enableTCP6` (boolean check: `true` / `false`)
- `#` comment lines and inline comments
- `LF` and `CRLF` line endings
- Duplicate top-level key rejection
- Even-space indentation enforcement
- Tab and control-byte rejection

## Build & Determinism

Compiled with `selfhost-pure-gs/bin/gs_driver_p3.elf`:

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile victoriametrics_yaml_cfg_hdr_pure_gs_gate.gs victoriametrics_yaml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `26570` bytes
- SHA-256: `13ee392e5c7fe011bf22225fee18cb3342f844dda351f85b4c2fd29145499a4d`
- Reproducible 2× build: `DET=true`
- ELF linkage: static zero-libc (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)

## Verification

- Stdin frame: `struct.pack("<Q", 8192) + bytes(8192 * 4)`
- Runtime: `env -i PATH="/bin:/usr/bin" ./victoriametrics_yaml_cfg_hdr_pure_gs_gate.elf`
- Stdout length: `32768` bytes (`8192` `i32` words)
- Header at words `7936..7943`: `(1, 44, 44, 999, 1, 1, 1, 1447904596)` (`MAGIC = 0x564D4554`)
- Per-test flags at words `7000..7043`: `44/44 PASS`
- 2-run stdout SHA-256 parity: `a6e65fa7dbef5aac777a7c5a17174f254eeed891e507606807b7b5b9f77e5ec3`
