# mccabe-toml-hdr-pure-gs

Pure-GS zero-libc ELF64 validator for McCabe / Python cyclomatic complexity checker TOML configuration (`pyproject.toml` `[tool.mccabe]` / `mccabe.toml`).

## Scope
- Optional `[tool.mccabe]` section header
- Allowlisted keys (12): `max-complexity`, `max_complexity`, `exclude`, `include`, `format`, `quiet`, `verbose`, `min`, `max`, `strict`, `ignore`, `threshold`
- `#` comments, `LF` / `CRLF` line endings
- Rejects bare `\r`, duplicate sections, duplicate keys, unknown sections/keys, invalid booleans, and control bytes

## Build & Verify
```sh
/srv/projects/gs-code/selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile mccabe_toml_hdr_pure_gs_gate.gs mccabe_toml_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

## Verified Metrics
- Binary: `mccabe_toml_hdr_pure_gs_gate.elf` (`` B, `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- SHA-256: ``
- Selftest: `48/48 PASS` (magic `MCCB` = `1296253762`)
- 2-run `env -i PATH=""` parity SHA-256: ``
