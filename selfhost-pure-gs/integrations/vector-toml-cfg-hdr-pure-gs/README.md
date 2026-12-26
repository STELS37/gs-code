# vector-toml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Datadog Vector (`vector.toml`) observability pipeline TOML configuration files.

## Scope

Validates top-level keys/tables (`key = value`, `[table]`, `[table.sub]`) and structural hygiene:
- Allowlisted top-level keys/tables: `data_dir`, `api`, `sources`, `transforms`, `sinks`, `enrichment_tables`, `healthchecks`, `log_schema`, `expire_metrics_secs`, `acknowledgements`, `timezone`, `schema`
- `#` comments and blank lines
- `LF` and `CRLF` line endings
- Duplicate top-level key/table rejection (pending bit staged in `s[207]` before flushing to seen bitmask `s[203]`)
- Tab and control-byte rejection

## Deterministic Build

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/vector-toml-cfg-hdr-pure-gs/vector_toml_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/vector-toml-cfg-hdr-pure-gs/vector_toml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- Binary: `vector_toml_cfg_hdr_pure_gs_gate.elf` (`123,226` B)
- SHA-256: `9836f0b87d68f3e995c8e67890674fd16de58808e37172d2c19f5386e5f7943c`
- Source SHA-256 (`vector_toml_cfg_hdr_pure_gs_gate.gs`): `e32b6e62c64c446db9fbc72bf5c56211375c65c052ab68af7841b063b1abeb77`
- Determinism: `DET=true` (2× `--det-compile` under `env -i PATH=""`)
- Zero-libc: `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Header: `[1, 44, 44, 999, 1, 1, 1, 1448365901]` (`MAGIC=0x56544F4D` / `"VTOM"`)
- Self-tests: `44/44 PASS` (`7.02 ms` / `9.72 ms` at `nw=8192`, `timeout=3s`)
- 2-run stdout parity (`env -i PATH=""`): `b735094313ce2bf580d30d089dfe60e8540dc2d6f7973aad7e896abe04f3ee6a`
- Helper scripts added (`.sh`/`.py`/`.mjs`/`.c`): `0`
