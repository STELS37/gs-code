# step-iso10303-21-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for ISO 10303-21 (STEP CAD Part 21)
section framing and header entity syntax.

## Validated Rules

- Printable ASCII (`0x20..0x7E`) plus whitespace (`\t`, `\n`, `\r`, space) only.
- Block comments `/* ... */` skipped outside strings; rejects unterminated `/*` and stray `/`.
- Single-quoted strings `'...'` allowed inside header/data bodies; rejects unterminated `'`.
- Exact opening token `ISO-10303-21;`.
- `HEADER;` section requiring `FILE_DESCRIPTION`, `FILE_NAME`, and `FILE_SCHEMA` statements with balanced parentheses and terminating `;`, closed by `ENDSEC;`.
- `DATA;` section with `#<digits>=...;` entity instances (balanced parentheses, terminating `;`), closed by `ENDSEC;`.
- Exact closing token `END-ISO-10303-21;` followed only by whitespace/comments.

## Build & Verification

- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `step_iso10303_21_hdr_pure_gs_gate.elf` (`` bytes, `sha256=`)
- Zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Self-tests: `44/44 PASS`, `magic=0x50323153` (`"P21S"`)
- Runtime 2-run SHA-256 parity (`env -i PATH=""`): ``

## Region Output (`s[7936..7943]`)

| Slot | Field | Value |
|---|---|---|
| 7936 | `all_ok` | `1` |
| 7937 | `passed` | `44` |
| 7938 | `total` | `44` |
| 7939 | `failed` | `0` |
| 7940 | `first_fail` | `0` |
| 7941 | `ver` | `1` |
| 7942 | `det` | `1` |
| 7943 | `magic` | `0x50323153` |
