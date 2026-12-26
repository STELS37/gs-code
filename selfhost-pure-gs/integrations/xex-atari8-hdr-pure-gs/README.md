# xex-atari8-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc Atari 8-bit `.xex` DOS binary executable segment loader header and bounds validator (`BL-051`).

## Scope
- Strict linear `s:ints` implementation (no recursion, no nested `iterate`, no multi-use linear bindings, no signed `i32` bit-31 shifts, no `record` keyword).
- Framing: mandatory initial `0xFFFF` marker, flat iterative walk of up to 32 segments (each with optional `0xFFFF` separator after segment 0, LE16 `start_addr != 0xFFFF`, LE16 `end_addr >= start_addr`, payload size `end_addr - start_addr + 1` fitting strictly within `buf_len`, exact `pos == buf_len` termination).
- Vector recognition: detects `RUNAD` (`0x02E0..0x02E1`) and `INITAD` (`0x02E2..0x02E3`) 2-byte segments.
- Security guards: rejects empty streams, missing initial `0xFFFF`, doubled `0xFFFF` separators, inverted ranges, truncation, trailing garbage, and streams exceeding the 32-segment cap.
- Self-test gate: `xex_atari8_hdr_pure_gs_gate.{gs,elf}` (44 tests, summary magic `1480939572` / `0x58455834` `"XEX4"`).

## Reproduce
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/xex-atari8-hdr-pure-gs/xex_atari8_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/xex-atari8-hdr-pure-gs/xex_atari8_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
