# nanohtml-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 YAML config validator for nanohtml UI builds (pivoted from already-present `choo-yaml-cfg-hdr-pure-gs`).

## Allowlisted Top-Level Keys (12)
`entry`, `mode`, `target`, `minify`, `sourcemap`, `plugins`, `define`, `external`, `format`, `outdir`, `tsconfig`, `nanohtml`

## Validation Rules
- Supports `#` comment lines and blank lines.
- Supports `LF` and `CRLF` line endings; rejects bare `CR`.
- Rejects tab (`0x09`) and control/DEL bytes (`< 0x20`, `>= 0x7f`).
- Rejects unknown top-level keys and missing `:` / empty values.
- Rejects duplicate top-level keys using a 12-bit seen mask updated via a staged pending slot.
- Writes `MAGIC=0x4E48544D` (`"NHTM"`) to slot `62`, total vector count `48` to slot `61`.

## Self-Tests
- 48 embedded deterministic vectors (20 valid, 28 invalid).
