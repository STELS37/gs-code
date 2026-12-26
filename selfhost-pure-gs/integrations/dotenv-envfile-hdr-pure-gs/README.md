# dotenv-envfile-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 parser and validator gate for POSIX `.env` environment files.

## Scope

- ASCII `.env` parsing with `LF`, `CRLF`, bare `CR`, blank lines, and `#` comments
- Optional `export ` prefix before variable names
- POSIX identifier keys (`[A-Za-z_][A-Za-z0-9_]*`) with duplicate-key detection (up to 32 tracked hashes)
- Unquoted values (no unescaped whitespace or control/non-ASCII bytes), single-quoted `'...'` literal values, and double-quoted `"..."` values with `\n`, `\r`, `\t`, `\"`, `\\` escapes
- Optional trailing `#` comment after quoted values; rejects trailing garbage, unclosed quotes, missing `=`, empty files with no assignments, invalid escapes, and control/non-ASCII bytes

## Error Codes

- `0`: OK
- `1`: Malformed line/syntax (missing `=`, unescaped whitespace in unquoted value, unclosed quote, trailing garbage, control/non-ASCII byte)
- `2`: Empty file with no assignments
- `3`: Invalid key name (must match `[A-Za-z_][A-Za-z0-9_]*`)
- `4`: Duplicate key name
- `5`: Invalid escape sequence in double-quoted value

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  dotenv_envfile_hdr_pure_gs_gate.gs \
  dotenv_envfile_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Result header at words `7936..7943`: `(1, 44, 44, 0, 1, 1, 1, 0x454E5631)`.
