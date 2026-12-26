# ruff-toml-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator gate for Python Ruff (`ruff.toml` / `.ruff.toml`) TOML configuration files.

## Scope

- Allowlisted TOML tables (8): `lint`, `format`, `lint.isort`, `lint.flake8-quotes`, `lint.mccabe`, `lint.pydocstyle`, `lint.pylint`, `lint.per-file-ignores`.
- Allowlisted keys (14): `line-length`, `indent-width`, `target-version`, `select`, `ignore`, `exclude`, `fix`, `unsafe-fixes`, `respect-gitignore`, `preview`, `quote-style`, `indent-style`, `max-complexity`, `convention`.
- Validation: bool/int/enum checks, `#` comments, `LF`/`CRLF`, bare `\r` rejection, duplicate table/key rejection, control-byte rejection.

## Verification

- Compiler: `gs_driver_p3.elf --det-compile ruff_toml_hdr_pure_gs_gate.gs ruff_toml_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Deterministic build: `DET=true`
- Binary size: `96282` B
- Binary SHA-256: `247dcea67939d9d3cb46a4f705c7abaf5ae4de09198e6fe1ff220b3cef2b6d9f`
- ELF headers: `INTERP=0 DYNAMIC=0 NEEDED=0` (`zero_libc=1`)
- Self-tests: `50/50 PASS` (header magic `1381320262` = `RUFF`)
- 2-run `env -i PATH=""` parity SHA-256: `31060563335e62fbdd6f7fc29a23133ac7198eb4a28a0d55497cb3ed95d2785d`
