# prospector-toml-hdr-pure-gs

Pure-GS zero-libc ELF64 validator for Python Prospector meta-linter TOML configuration (`pyproject.toml` `[tool.prospector]` / `prospector.toml`).

## Scope
- Optional `[tool.prospector]` section header
- Allowlisted keys (12): `strictness`, `test-warnings`, `doc-warnings`, `member-warnings`, `autodetect`, `uses`, `inherits`, `ignore-paths`, `ignore-patterns`, `output-format`, `max-line-length`, `blender`
- `#` comments, `LF` / `CRLF` line endings
- Rejects bare `\r`, duplicate sections, duplicate keys, unknown sections/keys, invalid booleans, and control bytes

## Build & Verify
```sh
/srv/projects/gs-code/selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile prospector_toml_hdr_pure_gs_gate.gs prospector_toml_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

## Verified Metrics
- Binary: `prospector_toml_hdr_pure_gs_gate.elf` (`` B, `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- SHA-256: ``
- Selftest: `48/48 PASS` (magic `PRSP` = `1347572560`)
- 2-run `env -i PATH=""` parity SHA-256: ``
