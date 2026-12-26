# gitignore-pattern-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 `.gitignore` glob pattern syntax & rule validator.

## Files
- `gitignore_pattern_hdr_pure_gs_gate.gs` — Pure-GS S1 source (44 self-test vectors, flat FSM, zero recursion, zero libc)
- `gitignore_pattern_hdr_pure_gs_gate.elf` — Deterministic static ELF64 (`--det-compile`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- `SHA256SUMS` — Integrity checksums for source, binary, and documentation

## Validation Scope
- ASCII `.gitignore` files with `LF` or `CRLF` line endings, blank lines, and `#` comment lines (requiring `>= 1` rule)
- `!` negation prefix, escaped `\#`, `\!`, `\ `, and general `\X` escapes
- Trailing `/` directory markers and anchored leading `/`
- `*`, `?`, and full-segment `**` globstar (`**`, `**/`, `/**`, `/**/`)
- Balanced `[...]` character classes (`[a-z]`, `[!0-9]`, `[^a]`, `[\]]`)
- Rejects: empty/comments-only files (`err=2`), bare `!`/`/`/`!/` (`err=3`), `***` or partial `**` segments like `a**b`/`**a`/`a**` (`err=4`), unclosed `[` or empty `[]`/`[!]`/`[^]` (`err=5`), trailing unescaped `\`, bare `CR`, control bytes, and non-ASCII bytes (`err=1`)

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/gitignore-pattern-hdr-pure-gs/gitignore_pattern_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/gitignore-pattern-hdr-pure-gs/gitignore_pattern_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

ABI v1 header at `s[7936..7943]`: `(overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x47495431)`.
