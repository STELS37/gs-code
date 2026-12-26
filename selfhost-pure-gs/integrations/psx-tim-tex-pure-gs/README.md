# psx-tim-tex-pure-gs

Standalone deterministic Pure-GS zero-libc PlayStation 1 `.tim` texture image header, CLUT, and pixel block bounds validator (`BL-051`).

## Scope
- Strict linear `s:ints` implementation (no recursion, no nested `iterate`, no multi-use linear bindings, no signed `i32` bit-31 shifts, no `record` keyword).
- File header: exact LE32 magic/version `0x00000010`, LE32 `flags` (`bpp` bits `0..1` in `0..3`, bit `2 == 0`, `clp` bit `3`, upper bits `== 0`).
- Optional CLUT block (when `clp == 1`) & mandatory Pixel Data block: LE32 `bnum` (no bit-31 overflow, `>= 12`), LE16 `dx <= 1023`, `dy <= 511`, `1 <= w <= 1024`, `1 <= h <= 512`, `bnum == 12 + w * h * 2`, exact `pos == buf_len` termination (no truncation or trailing garbage).
- Self-test gate: `psx_tim_tex_pure_gs_gate.{gs,elf}` (44 tests, summary magic `1414090036` / `0x54494D34` `"TIM4"`).

## Reproduce
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/psx-tim-tex-pure-gs/psx_tim_tex_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/psx-tim-tex-pure-gs/psx_tim_tex_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
