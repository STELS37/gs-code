# logfmt-kv-line-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for structured `logfmt` key=value log lines.

## Checks Enforced
- ASCII `logfmt` lines with `LF`/`CRLF` line endings (bare `CR` rejected) and optional blank lines; empty / blank-only files rejected.
- Space/tab-separated tokens per line: bare boolean `key` or `key=value`.
- `key`: non-empty printable ASCII excluding whitespace, `=`, `"`, and control bytes (max 64 chars).
- `value`: unquoted printable ASCII (excluding whitespace, `=`, `"`, control bytes; empty `key=` allowed) or double-quoted string supporting `\"` and `\\` escapes.
- Rejects duplicate keys on the same line (up to 12 tracked per line via triple `i32`-safe polynomial hash + exact length), empty keys (`=val`), unclosed quotes, invalid escape sequences, stray `"`, trailing garbage after closing quotes, and control bytes.

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- ABI: `--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Magic: `0x4C464D54` (`"LFMT"` = `1279675732`)
- Binary: `logfmt_kv_line_hdr_pure_gs_gate.elf` (`64746` bytes, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- Self-tests: `44/44 PASS` (18 positive, 26 negative)
- 2-run output parity SHA-256 (`env -i PATH=""`): `b2275d015837a417823eaf53937f0175941fe002ae1186288cdcacb10a1f011d`
