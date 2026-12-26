# proc-mounts-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator gate for Linux **`/proc/mounts`** / **`mtab`** 6-column mount tables.

## Validated Rules
- ASCII `LF`/`CRLF` framing, blank lines, and `#` comment lines; requires `>= 1` mount row.
- Rejects empty input, oversized input (`> 256` B), disallowed control bytes (`< 0x20` except `HT`/`LF`/`CR`, and `>= 0x7f`), and comment/blank-only files.
- Enforces exact 6 fields: `<device> <mountpoint> <fstype> <options> <dump> <pass>`.
- Validates absolute mountpoints (starting with `/`), rejects `..` path traversal components, rejects duplicate mountpoints (hash table up to 8 entries), and validates strict 3-digit octal escapes (`\040`, `\011`, `\012`, `\134`).
- Rejects empty comma-separated options (leading, trailing, or `,,`).
- Validates `dump` and `pass` fields as decimal integers in `0..99`.

## Build & Verification
- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Binary: `proc_mounts_hdr_pure_gs_gate.elf` (`` B, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- SHA-256: ``
- Self-test: `44/44 PASS` (`MAGIC=0x504d4e54`, `OK=1`, `ERR=0`)
- 2-run deterministic stdout SHA-256 under `env -i PATH=""`: ``
