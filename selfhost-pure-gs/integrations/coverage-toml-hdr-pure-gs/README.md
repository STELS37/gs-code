# coverage-toml-hdr-pure-gs

Pure-GS zero-libc ELF64 validator for Python `coverage.py` TOML configuration (`pyproject.toml` `[tool.coverage.run]` / `coverage.toml`).

## Scope
- Optional `[tool.coverage.run]` section header
- Allowlisted keys (12): `branch`, `source`, `omit`, `include`, `parallel`, `concurrency`, `data_file`, `relative_files`, `context`, `command_line`, `sigterm`, `debug`
- `#` comments, `LF` / `CRLF` line endings
- Rejects bare `\r`, duplicate sections, duplicate keys, unknown sections/keys, and control bytes

## Build & Verify
```sh
/srv/projects/gs-code/selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile coverage_toml_hdr_pure_gs_gate.gs coverage_toml_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

## Verified Metrics
- Binary: `coverage_toml_hdr_pure_gs_gate.elf` (`88938` B, `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- SHA-256: `df44e1c8f4e4677dad289ebce57d3240da296821520bf3329271efd9c7e08cba`
- Selftest: `48/48 PASS` (magic `COVR` = `1129272914`)
- 2-run `env -i PATH=""` parity SHA-256: `9bd6539731c53c60451a2da6e30890bf5e14930af4521071bdfb6d9371bde9e3`
