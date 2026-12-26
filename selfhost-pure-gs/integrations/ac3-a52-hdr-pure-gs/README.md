# ac3-a52-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc Dolby Digital AC-3 (ATSC A/52) syncframe parser and security verifier (`GS-CODE-PURE-GS-AC3-A52-HDR-GUARD-CLOSURE`, `BL-051`).

## Scope
- Strict linear `s:ints` implementation (no recursion, no nested `iterate`, no multi-use linear bindings, no signed `i32` bit-31 shifts).
- Header validation: minimum buffer length (`>= 7`), exact BE16 syncword `0x0B77`, `fscod` in `{0, 1, 2}` (rejects reserved `3`), `frmsizecod` in `0..37` (rejects `38..63`), `bsid <= 8` (rejects invalid/E-AC-3 `> 8` in strict AC-3 mode), `bsmod` / `acmod` extraction.
- Frame size calculation & chain walk: exact ATSC A/52 frame size lookup in bytes (16-bit words × 2) for 48 kHz, 44.1 kHz, and 32 kHz; iterative frame chain walk (`cap <= 16`) enforcing `pos + frame_bytes <= buf_len` and exact `pos == buf_len` (no truncation, trailing garbage, or desync).
- Self-test gate: `ac3_a52_hdr_pure_gs_gate.{gs,elf}` (44 tests, summary magic `1094923060` / `0x41433334` `"AC34"`).

## Reproduce
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ac3-a52-hdr-pure-gs/ac3_a52_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ac3-a52-hdr-pure-gs/ac3_a52_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
