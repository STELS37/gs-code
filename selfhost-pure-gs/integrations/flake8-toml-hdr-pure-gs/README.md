# flake8-toml-hdr-pure-gs

Pure-GS zero-libc ELF64 validator for Python Flake8 TOML configuration (`pyproject.toml` `[tool.flake8]` / `flake8.toml`).

## Scope
- Optional `[tool.flake8]` section header
- Allowlisted keys (12): `max-line-length`, `max-complexity`, `extend-ignore`, `ignore`, `select`, `exclude`, `per-file-ignores`, `count`, `statistics`, `show-source`, `format`, `doctests`
- `#` comments, `LF` / `CRLF` line endings
- Rejects bare `\r`, duplicate sections, duplicate keys, unknown sections/keys, invalid booleans, and control bytes

## Build & Verify
```sh
/srv/projects/gs-code/selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile flake8_toml_hdr_pure_gs_gate.gs flake8_toml_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

## Verified Metrics
- Binary: `flake8_toml_hdr_pure_gs_gate.elf` (`` B, `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- SHA-256: ``
- Selftest: `48/48 PASS` (magic `FLK8` = `1179405112`)
- 2-run `env -i PATH=""` parity SHA-256: ``
