# pyright-toml-hdr-pure-gs

Pure-GS zero-libc ELF64 validator for Python Pyright TOML configuration (`pyproject.toml` `[tool.pyright]` / `pyright.toml`).

## Scope
- Optional `[tool.pyright]` section header
- Allowlisted keys (12): `include`, `exclude`, `ignore`, `strict`, `typeCheckingMode`, `pythonVersion`, `pythonPlatform`, `venvPath`, `venv`, `reportMissingImports`, `reportUnusedVariable`, `executionEnvironments`
- `#` comments, `LF` / `CRLF` line endings
- Rejects bare `\r`, duplicate sections, duplicate keys, unknown sections/keys, and control bytes

## Build & Verify
```sh
/srv/projects/gs-code/selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile pyright_toml_hdr_pure_gs_gate.gs pyright_toml_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

## Verified Metrics
- Binary: `pyright_toml_hdr_pure_gs_gate.elf` (`` B, `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- SHA-256: ``
- Selftest: `48/48 PASS` (magic `PYRT` = `1348031060`)
- 2-run `env -i PATH=""` parity SHA-256: ``
