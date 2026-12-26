# pyproject-toml-pep621-hdr-pure-gs

Pure-GS S1 zero-libc static ELF64 validator for Python PEP 621 `pyproject.toml` package manifests (TOML subset).

## Artifact

- Source: `pyproject_toml_pep621_hdr_pure_gs_gate.gs`
- Binary: `pyproject_toml_pep621_hdr_pure_gs_gate.elf` ( bytes, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- Binary SHA-256: ``
- Runtime 2-run SHA-256 parity (`env -i PATH=""`, `geo=8192`): ``
- Summary tag: `(1, 44, 44, 0, 1, 1, 1, 1346720822)` (`"PEP6"` / `0x50455036`)
- Self-tests: `44/44 PASS` (14 valid, 30 invalid)

## Validation Scope

- ASCII TOML subset with `LF`/`CRLF` line endings and `#` comments
- Allowed sections: `[build-system]`, `[project]`, `[project.urls]`, `[project.scripts]`, `[project.optional-dependencies]`, `[tool.*]`
- Requires `[project]` with valid PEP 508 `name` (`[A-Za-z0-9][A-Za-z0-9._-]*`) and either `version = "X.Y.Z"` or `dynamic = [...]`
- Validates optional `[build-system]` requires both `requires = [...]` and `build-backend = "..."`
- Rejects missing `[project]`/`name`, missing both `version` and `dynamic`, invalid PEP 508 `name`, invalid `version`, duplicate singleton section headers, unclosed `[`/`"`/array, bare `key = value` before first section, unknown/empty `[tool.]` sections, and control/DEL bytes

## Build

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/pyproject-toml-pep621-hdr-pure-gs/pyproject_toml_pep621_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/pyproject-toml-pep621-hdr-pure-gs/pyproject_toml_pep621_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
