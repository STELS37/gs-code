# pylint-toml-hdr-pure-gs

Pure-GS zero-libc ELF64 validator for Python Pylint TOML configuration (`pyproject.toml` `[tool.pylint]` / `pylint.toml`).

## Scope
- Optional `[tool.pylint]` section header
- Allowlisted keys (12): `disable`, `enable`, `ignore`, `ignore-paths`, `max-line-length`, `max-args`, `max-locals`, `good-names`, `bad-names`, `jobs`, `fail-under`, `load-plugins`
- `#` comments, `LF` / `CRLF` line endings
- Rejects bare `\r`, duplicate sections, duplicate keys, unknown sections/keys, and control bytes

## Build & Verify
```sh
/srv/projects/gs-code/selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile pylint_toml_hdr_pure_gs_gate.gs pylint_toml_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

## Verified Metrics
- Binary: `pylint_toml_hdr_pure_gs_gate.elf` (`` B, `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- SHA-256: ``
- Selftest: `48/48 PASS` (magic `PYLT` = `1348029524`)
- 2-run `env -i PATH=""` parity SHA-256: ``
