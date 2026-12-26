# openapi3-yaml-subset-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 OpenAPI 3.0/3.1 YAML subset header validator (`selfhost-pure-gs/integrations/openapi3-yaml-subset-hdr-pure-gs/`).

## Scope & Validation Rules

Validates printable ASCII OpenAPI 3.0/3.1 YAML documents (`LF` or `CRLF` line endings, spaces-only indentation, comments `# ...` and blank lines supported):

- Rejects empty documents (`err=1`), tab indentation (`err=2`), control bytes / `DEL` / bare `CR` (`err=3`), and malformed top-level lines without `:` (`err=13`).
- Requires top-level `openapi:` key with version `3.0.x` or `3.1.x` (optional matching single or double quotes) (`err=4`).
- Requires top-level `info:` mapping (`err=5`) containing indented non-empty `title:` (`err=6`) and `version:` (`err=7`) keys (rejects empty `""` / `''`).
- Requires top-level `paths:` mapping (`err=8`) with at least one path key starting with `'/'` (or quoted `'/'`) (`err=9`, non-`'/'` -> `err=10`), and each path key containing at least one valid lowercase HTTP method subkey (`get`, `put`, `post`, `delete`, `patch`, `head`, `options`) (`err=11`).
- Rejects duplicate top-level `openapi:`, `info:`, or `paths:` keys (`err=12`).
- Allows additional top-level sections (e.g., `servers:`, `components:`) and arbitrary mapping key ordering.

## Build & Verification

- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile openapi3_yaml_subset_hdr_pure_gs_gate.gs openapi3_yaml_subset_hdr_pure_gs_gate.elf --geo 16384,0,0 --region-result`
- Environment: `env -i PATH=""`
- Binary: static zero-libc ELF64 (`99,882` B, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- SHA-256: `5f0738f07277d314c7b8c3610c6aaaf4db6865b623a321f83b46337a9d4d123c`
- Self-test: `44/44 PASS` (`20` positive OpenAPI 3.0/3.1 cases + `24` negative rejection cases), `SUMMARY=(1, 44, 44, 0, 20, 1, 5194067)` (`0x4f4153`)
- Runtime input: `struct.pack("<Q", 16384) + bytes(16384 * 4)` on stdin under `env -i PATH=""`
- Runtime output: `65,536` bytes, 2-run SHA-256 parity `c4bc039350f4f91c2227d838b8700381b3ff072851051259309bc86caf63ad7e`

## Files

- `openapi3_yaml_subset_hdr_pure_gs_gate.gs` — pure-GS S1/S4-compliant validator and 44-vector self-test suite
- `openapi3_yaml_subset_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 binary
- `README.md` — specification and verification summary
- `SHA256SUMS` — SHA-256 checksums for `.gs`, `.elf`, and `README.md`
