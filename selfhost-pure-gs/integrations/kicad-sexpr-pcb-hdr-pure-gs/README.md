# kicad-sexpr-pcb-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for KiCad `.kicad_pcb` / `.kicad_sch` S-expression file headers.

## Checks
- Root token `(kicad_pcb` or `(kicad_sch` after optional leading ASCII whitespace.
- Required direct-child `(version YYYYMMDD)` with exact 8 digits (`year` `2010..2035`, `month` `01..12`, `day` `01..31`) and no extra tokens.
- Required direct-child `(generator <atom|quoted_string>)` (non-empty unquoted atom or double-quoted ASCII string supporting `\"` and `\\` escapes) with no extra tokens.
- Balanced parentheses with max nesting depth `<= 32`, respecting quoted strings and escape sequences.
- Closing root `)` with no trailing non-whitespace bytes, rejecting unbalanced parens, unterminated strings/escapes, depth overflow, non-ASCII/control bytes, and nested `(version)`/`(generator)` masquerading at depth >= 3.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/kicad-sexpr-pcb-hdr-pure-gs/kicad_sexpr_pcb_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/kicad-sexpr-pcb-hdr-pure-gs/kicad_sexpr_pcb_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Runtime ABI: `stdin` = `u64(8192)` + `8192 * i32` zero words; `stdout` = `8192 * i32`.
- Output slots: `[0..43]` per-test pass flags (`1` = PASS), `[60]` = passed (`44`), `[61]` = total (`44`).
- Static zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`.
- Self-test coverage: `44/44 PASS` (12 positive, 32 negative) under `env -i PATH=""`.
