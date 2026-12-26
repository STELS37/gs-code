# mypy-toml-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator gate for Python mypy configuration (`pyproject.toml` `[tool.mypy]` / `mypy.toml`).

## Scope

- Optional `[tool.mypy]` section header (or root-level keys for `mypy.toml`); rejects unknown and duplicate section headers.
- Allowlisted keys (12): `python_version`, `warn_return_any` (bool), `warn_unused_configs` (bool), `disallow_untyped_defs` (bool), `disallow_incomplete_defs` (bool), `check_untyped_defs` (bool), `no_implicit_optional` (bool), `strict` (bool), `strict_equality` (bool), `ignore_missing_imports` (bool), `files`, `exclude`.
- Validation: `#` comments (full-line and inline outside quotes), `LF`/`CRLF` line endings, bare `\r` rejection, duplicate key rejection, control-byte rejection (`< 32` except `\t`/`\n`/`\r`, and `127`).

## Verification

- Compiler: `gs_driver_p3.elf --det-compile mypy_toml_hdr_pure_gs_gate.gs mypy_toml_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Deterministic build: `DET=true`
- Binary size: `89418` B
- Binary SHA-256: `04ef77d77661d29ddfda6e82b685f9feb87abfe2982d61620c12ce36a2ca9ee3`
- ELF headers: `INTERP=0 DYNAMIC=0 NEEDED=0` (`zero_libc=1`)
- Self-tests: `48/48 PASS` (header magic `1297698905` = `MYPY`)
- 2-run `env -i PATH=""` parity SHA-256: `aa5e9766729ef2ddea7d42a23f2b95ab1f6a4cbb722a017e81e3e84562a25fcb`
