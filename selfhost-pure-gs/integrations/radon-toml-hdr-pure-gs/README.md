# radon-toml-hdr-pure-gs

Pure-GS zero-libc ELF64 validator for Python Radon code complexity metrics TOML configuration (`pyproject.toml` `[tool.radon]` / `radon.toml`).

## Scope
- Optional `[tool.radon]` section header
- Allowlisted keys (12): `cc_min`, `cc_max`, `mi_min`, `mi_max`, `show_complexity`, `average`, `total_average`, `order`, `exclude`, `ignore`, `no_assert`, `show_closures`
- `#` comments, `LF` / `CRLF` line endings
- Rejects bare `\r`, duplicate sections, duplicate keys, unknown sections/keys, invalid booleans, and control bytes

## Build & Verify
```sh
/srv/projects/gs-code/selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile radon_toml_hdr_pure_gs_gate.gs radon_toml_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

## Verified Metrics
- Binary: `radon_toml_hdr_pure_gs_gate.elf` (`` B, `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- SHA-256: ``
- Selftest: `48/48 PASS` (magic `RADN` = `1380009038`)
- 2-run `env -i PATH=""` parity SHA-256: ``
