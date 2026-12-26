# vulture-toml-hdr-pure-gs

Pure-GS zero-libc ELF64 validator for Python Vulture dead-code finder TOML configuration (`pyproject.toml` `[tool.vulture]` / `vulture.toml`).

## Scope
- Optional `[tool.vulture]` section header
- Allowlisted keys (8): `paths`, `exclude`, `ignore_names`, `ignore_decorators`, `min_confidence`, `sort_by_size`, `make_whitelist`, `verbose`
- `#` comments, `LF` / `CRLF` line endings
- Rejects bare `\r`, duplicate sections, duplicate keys, unknown sections/keys, invalid booleans, and control bytes

## Build & Verify
```sh
/srv/projects/gs-code/selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile vulture_toml_hdr_pure_gs_gate.gs vulture_toml_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

## Verified Metrics
- Binary: `vulture_toml_hdr_pure_gs_gate.elf` (`` B, `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- SHA-256: ``
- Selftest: `48/48 PASS` (magic `VLTR` = `1447842898`)
- 2-run `env -i PATH=""` parity SHA-256: ``
