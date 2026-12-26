# shellcheckrc-ini-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for **ShellCheck `.shellcheckrc`** configuration directives.

## Checks Implemented
- Length bounds (`1..256` bytes; rejects empty and oversized inputs) and control-byte rejection (`0x00..0x1F` except HT/LF/CR, plus DEL `0x7F`)
- `LF`/`CRLF` line handling, blank lines, and `#` comment lines (with optional leading whitespace)
- Strict `key=value` framing (rejects missing `=` and empty keys; requires at least one valid directive)
- Known directive keys: `disable`, `enable`, `shell`, `external-sources`, `source-path`, `severity`, `extended-analysis`, `check-sourced`
- `disable` / `enable`: comma-separated `SCxxxx` (4 ASCII digits) validation; `enable=all` allowed (`disable=all` rejected)
- `shell`: `sh`, `bash`, `dash`, `ksh`, `busybox`
- `severity`: `error`, `warning`, `info`, `style`
- `external-sources` / `extended-analysis` / `check-sourced`: `true`, `false`
- `source-path`: non-empty, no internal whitespace, rejects `..` path traversal segments

## Output Header (`s[0..7]`)
`(magic=1397244747 "SHCK", ver=1, err, total=44, passed=44, exp_pass=44, hdr_len=4, flags=16)`

Error codes: `0=OK`, `1=ERR_LEN`, `2=ERR_CTRL_BYTE`, `3=ERR_NO_DIRECTIVE`, `4=ERR_MISSING_EQ`, `5=ERR_UNKNOWN_KEY`, `6=ERR_BAD_SC_CODE`, `7=ERR_BAD_SHELL`, `8=ERR_BAD_SEVERITY`, `9=ERR_BAD_BOOL`, `10=ERR_BAD_SOURCE_PATH`.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile` (`--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- Binary: `63498` bytes, SHA-256 `80f73d76d8f0949351e61a070563cd15f05a852bb055b35ef0e612a43cc2fcc5`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-test: `44/44 PASS` (16 positive + 28 negative vectors) under `env -i PATH=""`
- 2-run parity SHA-256: `76eaf378884d9898b3d31e7987dd240de12e31b55945d3e925ce1ef53cd47f66`
