# dockerignore-pattern-hdr-pure-gs

Pure-GS zero-libc static ELF64 syntax validator gate for **`.dockerignore`** pattern files.

## Validated Rules
- ASCII `LF`/`CRLF` framing, blank lines, and `#` comments; requires `>= 1` pattern entry.
- Rejects empty input, oversized input (`> 256` B), disallowed control bytes (`< 0x20` except `HT`/`LF`/`CR`, and `>= 0x7f`), and comment/blank-only files.
- Supports negation `!` (rejecting bare `!` and double negation `!!`), root-anchored `/` (rejecting bare `/` and `!/`), and trailing slashes (rejecting `//`).
- Supports globs `*`, `**`, `?`, escaped characters `\*`, `\?`, `\[`, `\]`, and character classes `[...]` / `[!...]` (rejecting `***`, unclosed `[`, empty `[]`, stray `]`, and trailing `\`).
- Rejects parent-directory traversal components (`..`, `../`, `/..`).

## Build & Verification
- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Binary: `dockerignore_pattern_hdr_pure_gs_gate.elf` (`` B, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- SHA-256: ``
- Self-test: `44/44 PASS` (`MAGIC=0x4449474e`, `OK=1`, `ERR=0`)
- 2-run deterministic stdout SHA-256 under `env -i PATH=""`: ``
