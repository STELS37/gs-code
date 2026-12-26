# vector-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Datadog Vector `vector.yaml` observability pipeline configurations.

## Scope
- Allowlisted top-level keys (12): `data_dir`, `api`, `sources`, `transforms`, `sinks`, `enrichment_tables`, `healthchecks`, `acknowledgements`, `log_schema`, `expire_metrics_secs`, `timezone`, `schema`.
- `#` comments (full-line and trailing comments).
- `LF` and `CRLF` line endings.
- Duplicate top-level key rejection via seen-key table.
- Even-space indentation enforcement, tab (`0x09`) and ASCII control-byte rejection (except `LF`/`CR`, plus `DEL=0x7f`).
- Strict linear `s:ints`, flat `iterate(...)`, zero recursion, no `.sh/.py/.mjs/.c` helpers.

## Build & Geometry
- Compiler: `./selfhost-pure-gs/bin/gs_driver_p3.elf`
- Flags: `--det-compile vector_yaml_cfg_hdr_pure_gs_gate.gs vector_yaml_cfg_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- ELF64 static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Header at word offset `7936..7943`: `(gate_pass, passed, total, first_fail_or_999, 1, 1, 1, 1447379796)` (`MAGIC = 0x56454354`, `"VECT"`).
- Per-test flags at word offset `7000..7043` (`44/44` self-tests).

## Verification
```sh
sha256sum -c SHA256SUMS
```
