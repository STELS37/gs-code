# shepherd-service-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for GNU Shepherd service supervisor configuration directives.

## Allowlisted Directives
`provision`, `requirement`, `start`, `stop`, `respawn`, `respawn_limit`, `respawn_delay`, `one_shot`, `transient`, `user`, `group`, `directory`.

## Grammar & Checks
- Comments: `#` and `;` (optional leading spaces)
- Line endings: `LF` and `CRLF`; bare `CR` rejected
- Separator: `:` with optional surrounding spaces
- Duplicate singleton key rejection via staged pending slot `2003` flushed into `seen_mask` `2002` on `LF`
- Control bytes (`TAB`, `NUL`, `DEL`, `<0x20`), non-ASCII (`>=0x7F`) rejected
- Unknown keys, case mismatches, empty values, and bad separators rejected

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `shepherd_service_hdr_pure.elf` (`` bytes, `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- SHA-256: ``
- Deterministic self-tests: `54/54 PASS` (`MAGIC=0x53485053`)
- Zero `.sh`/`.py`/`.mjs`/`.c` helper scripts.
