# pytest-toml-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator gate for Python pytest configuration (`pyproject.toml` `[tool.pytest.ini_options]` / `pytest.toml`).

## Scope

- Optional `[tool.pytest.ini_options]` section header (or root-level keys for `pytest.toml`); rejects unknown and duplicate section headers.
- Allowlisted keys (12): `minversion`, `addopts`, `testpaths`, `python_files`, `python_classes`, `python_functions`, `markers`, `filterwarnings`, `xfail_strict` (bool), `log_cli` (bool), `log_cli_level` (enum: `DEBUG`, `INFO`, `WARNING`, `ERROR`, `CRITICAL`), `asyncio_mode` (enum: `auto`, `strict`).
- Validation: `#` comments (full-line and inline outside quotes), `LF`/`CRLF` line endings, bare `\r` rejection, duplicate key rejection, control-byte rejection (`< 32` except `\t`/`\n`/`\r`, and `127`).

## Verification

- Compiler: `gs_driver_p3.elf --det-compile pytest_toml_hdr_pure_gs_gate.gs pytest_toml_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Deterministic build: `DET=true`
- Binary size: `99114` B
- Binary SHA-256: `6858ea26d62267a0489474f52bcfc2ad043d954c38f78a2e1a3c55ba4449d1ab`
- ELF headers: `INTERP=0 DYNAMIC=0 NEEDED=0` (`zero_libc=1`)
- Self-tests: `48/48 PASS` (header magic `1347703892` = `PTST`)
- 2-run `env -i PATH=""` parity SHA-256: `bacd0cef7744f2072acb4572a327b51fbabb053ecca4a673326fd2ca185cbeef`
