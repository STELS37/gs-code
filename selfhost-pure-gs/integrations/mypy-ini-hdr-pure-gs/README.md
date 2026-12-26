# `mypy-ini-hdr-pure-gs`

Standalone pure-GS static zero-libc ELF64 validator gate for Python `mypy.ini` type-checker INI configurations.

## Contract & Scope
- Input length bounds: `1..511` bytes (`--geo 8192,0,0,0,0,0,0,0 --region-result`).
- Requires `[mypy]` section and supports `[mypy-<module>]` override sections (`[A-Za-z0-9_.*-]+`); rejects unknown/unclosed sections and duplicate sections (up to 8 tracked section hashes).
- Rejects CR without LF, tab characters, and control bytes; accepts `LF` and `CRLF` line endings and `#`/`;` comments.
- Rejects preamble directives before any section, lines missing `=`, unknown keys, and duplicate keys within a section (per-section reset).
- Allowlisted keys: `python_version` (`2.x`/`3.x`), `strict`, `ignore_missing_imports`, `warn_return_any`, `warn_unused_configs`, `disallow_untyped_defs`, `check_untyped_defs`, `no_implicit_optional`, `warn_redundant_casts`, `warn_unused_ignores`, `show_error_codes` (bool: `true/false/True/False/1/0`), `exclude`, `plugins` (non-empty safe value).
- Embedded self-test suite: **46/46 PASS** (`FAIL_COUNT=0`).

## Build & Verification
```sh
/srv/projects/gs-code/selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile mypy_ini_hdr_pure_gs_gate.gs mypy_ini_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: **`` bytes**
- SHA-256: ``
- Deterministic 2x build: `DET=true`
- Static zero-libc ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`
- 2-run parity under `env -i PATH=""`: ``
