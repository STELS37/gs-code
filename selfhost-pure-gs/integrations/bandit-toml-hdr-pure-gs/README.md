# bandit-toml-hdr-pure-gs

Pure-GS zero-libc ELF64 validator for Python Bandit security linter TOML configuration (`pyproject.toml` `[tool.bandit]` / `bandit.toml`).

## Scope
- Optional `[tool.bandit]` section header
- Allowlisted keys (12): `exclude_dirs`, `tests`, `skips`, `targets`, `recursive`, `aggregate`, `number`, `confidence`, `severity`, `baseline`, `format`, `ignore_nosec`
- `#` comments, `LF` / `CRLF` line endings
- Rejects bare `\r`, duplicate sections, duplicate keys, unknown sections/keys, invalid booleans, and control bytes

## Build & Verify
```sh
/srv/projects/gs-code/selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile bandit_toml_hdr_pure_gs_gate.gs bandit_toml_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

## Verified Metrics
- Binary: `bandit_toml_hdr_pure_gs_gate.elf` (`` B, `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- SHA-256: ``
- Selftest: `48/48 PASS` (magic `BAND` = `1111576132`)
- 2-run `env -i PATH=""` parity SHA-256: ``
