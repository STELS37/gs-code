# crypttab-linux-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator gate for Linux **`/etc/crypttab`** 4-column disk encryption tables (strictly synthetic test vectors).

## Validated Rules
- ASCII `LF`/`CRLF` framing, blank lines, and `#` comments; requires `>= 1` valid entry.
- Rejects empty input, oversized input (`> 256` B), disallowed control bytes (`< 0x20` except `HT`/`LF`/`CR`, and `>= 0x7f`), and comment/blank-only files.
- Enforces 3 or 4 fields: `<target> <source> <keyfile> [options]`.
- Validates target names (`[A-Za-z0-9._-]+`) and rejects duplicate targets (hash table up to 8 entries).
- Validates sources (`/dev/...`, `UUID=<val>`, `PARTUUID=<val>`), keyfiles (`none`, `-`, or absolute path `/...`), and rejects `..` path traversal components.
- Rejects empty comma-separated options (leading, trailing, or `,,`).

## Build & Verification
- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Binary: `crypttab_linux_hdr_pure_gs_gate.elf` (`` B, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- SHA-256: ``
- Self-test: `44/44 PASS` (`MAGIC=0x43525448`, `OK=1`, `ERR=0`)
- 2-run deterministic stdout SHA-256 under `env -i PATH=""`: ``
