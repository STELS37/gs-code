# browserslist-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for **`.browserslistrc`** browser query configuration files.

## Checks Implemented
- Length bounds (`1..256` bytes) and control-byte rejection (`0x00..0x1F` except HT/LF/CR, plus DEL `0x7F`)
- `LF`/`CRLF` line handling, blank lines, and `#` comment lines
- Optional `[env]` section headers (`[A-Za-z0-9_-]+`, max 12 chars) with case-insensitive duplicate detection
- Query syntax checks: `defaults`, `dead`, `Firefox ESR`, `not <query>`, `last <N> ...` (`N >= 1`), percentage queries (`>`, `>=`, `<`, `<=` with `0..100%`), and browser version comparisons (rejecting `==`)
- Requires at least one valid query line

## Output Header (`s[0..7]`)
`(magic=1112298324 "BLST", ver=1, err, total=44, passed=44, exp_pass=44, hdr_len=4, flags=16)`

Error codes: `0=OK`, `1=ERR_EMPTY`, `2=ERR_CTRL_BYTE`, `3=ERR_NO_QUERY`, `4=ERR_BAD_SECTION`, `5=ERR_DUP_SECTION`, `6=ERR_BAD_PERCENT`, `7=ERR_BAD_NOT`, `8=ERR_BAD_LAST`, `9=ERR_BAD_QUERY`.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile` (`--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- Binary: `105242` bytes, SHA-256 `16dc7ea3d92c8eb6d005729e2e8ea543b8ca04eca2c5cbb765c9945bc14468dd`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-test: `44/44 PASS` (14 positive + 30 negative vectors) under `env -i PATH=""`
