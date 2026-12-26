# EA IFF-85 Amiga ANIM Header & Framing Guard (`iff-anim-hdr-pure-gs`)

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for EA IFF-85 Amiga ANIM containers (`GS-CODE-PURE-GS-IFF-ANIM-HDR-GUARD-CLOSURE`).

## Invariants
- Exact outer `"FORM"` + BE32 `form_size` (`8 + form_size == buf_len`) + `"ANIM"` framing (`buf_len >= 12`).
- Rejects negative/bit-31 BE32 chunk sizes and integer overflows during even-byte padding (`size + (size & 1)`).
- Unrolled frame walker capped at `16` child `"FORM"`+`"ILBM"` frames (requires `>= 2` frames).
- Initial frame requires `"BMHD"` (`size == 20`, `w`/`h` in `[1, 4096]`).
- Delta frames require `"ANHD"` (`size == 40`, `operation` in `0..8`, `w`/`h` in `[1, 4096]`, `interleave` in `{0, 1}`) and bounded `"DLTA"`.
- Strict linear `s:ints`, zero recursion, zero nested `iterate`, zero libc dependencies.

## Gate
Compile with:
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/iff-anim-hdr-pure-gs/iff_anim_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/iff-anim-hdr-pure-gs/iff_anim_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Result region: `s[0] = 0x414E494D` (`"ANIM"`), `s[1] = 42`, `s[2] = 42`, `s[3] = 1`.
