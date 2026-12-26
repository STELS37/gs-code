# black-toml-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator gate for Python Black formatter configuration (`pyproject.toml` `[tool.black]` / `black.toml`).

## Scope

- Optional `[tool.black]` section header (or root-level keys for `black.toml`); rejects unknown and duplicate section headers.
- Allowlisted keys (12): `line-length` (int `1..1000`), `target-version`, `include`, `exclude`, `extend-exclude`, `force-exclude`, `skip-string-normalization` (bool), `skip-magic-trailing-comma` (bool), `preview` (bool), `required-version`, `color` (bool), `verbose` (bool).
- Validation: `#` comments (full-line and inline outside quotes), `LF`/`CRLF` line endings, bare `\r` rejection, duplicate key rejection, control-byte rejection (`< 32` except `\t`/`\n`/`\r`, and `127`).

## Verification

- Compiler: `gs_driver_p3.elf --det-compile black_toml_hdr_pure_gs_gate.gs black_toml_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Deterministic build: `DET=true`
- Binary size: `93770` B
- Binary SHA-256: `bc685665f686b3bbdc357556c6aadf44f288485b8d25b73d16b83b17ae067494`
- ELF headers: `INTERP=0 DYNAMIC=0 NEEDED=0` (`zero_libc=1`)
- Self-tests: `48/48 PASS` (header magic `1112293707` = `BLCK`)
- 2-run `env -i PATH=""` parity SHA-256: `f1145a3a236ef138ba2f7fc20874996ab844ccdeca09800738446820807e61dd`
