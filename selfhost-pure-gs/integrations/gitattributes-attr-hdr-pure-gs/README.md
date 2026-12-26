# gitattributes-attr-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 `.gitattributes` syntax & attribute rule validator.

## Files
- `gitattributes_attr_hdr_pure_gs_gate.gs` — Pure-GS S1 source (44 self-test vectors, flat mode FSM, zero recursion, zero libc)
- `gitattributes_attr_hdr_pure_gs_gate.elf` — Deterministic static ELF64 (`--det-compile`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- `SHA256SUMS` — Integrity checksums for source, binary, and documentation

## Validation Scope
- ASCII `.gitattributes` files (`LF`/`CRLF`), blank lines, `#` comments, requiring `>= 1` rule or macro
- Unquoted and double-quoted patterns (supporting `\"` and `\\`, rejecting unclosed/empty `""` and leading `!`)
- Set (`text`), unset (`-text`), unspecified (`!diff`), value (`eol=lf`, `filter=lfs`, `linguist-*=true`) attributes
- `[attr]<name>` macro definitions with strict name and attribute requirements
- Rejects: empty/comments-only (`err=2`), missing attrs or negative pattern (`err=3`), invalid attr name (`err=4`), empty value/unset-with-value/bad macro (`err=5`), control bytes/bare `CR`/oversize `>256` (`err=1`)

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/gitattributes-attr-hdr-pure-gs/gitattributes_attr_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/gitattributes-attr-hdr-pure-gs/gitattributes_attr_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

ABI v1 header at `s[7936..7943]`: `(overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x47415431)`.
