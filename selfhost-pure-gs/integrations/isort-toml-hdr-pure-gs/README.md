# isort-toml-hdr-pure-gs

Pure-GS zero-libc ELF64 validator for Python isort TOML configuration (`pyproject.toml` `[tool.isort]` / `isort.toml`).

## Scope
- Optional `[tool.isort]` section header
- Allowlisted keys (12): `profile`, `line_length`, `multi_line_output`, `include_trailing_comma`, `force_grid_wrap`, `use_parentheses`, `ensure_newline_before_comments`, `skip`, `known_first_party`, `known_third_party`, `combine_as_imports`, `force_sort_within_sections`
- `#` comments, `LF` / `CRLF` line endings
- Rejects bare `\r`, duplicate sections, duplicate keys, unknown sections/keys, invalid booleans, and control bytes

## Build & Verify
```sh
/srv/projects/gs-code/selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile isort_toml_hdr_pure_gs_gate.gs isort_toml_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

## Verified Metrics
- Binary: `isort_toml_hdr_pure_gs_gate.elf` (`` B, `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- SHA-256: ``
- Selftest: `48/48 PASS` (magic `ISRT` = `1230197332`)
- 2-run `env -i PATH=""` parity SHA-256: ``
