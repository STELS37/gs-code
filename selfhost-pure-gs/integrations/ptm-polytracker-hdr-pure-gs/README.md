# ptm-polytracker-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc PolyTracker (`.ptm`) 608-byte module header parser and security verifier (`GS-CODE-PURE-GS-PTM-POLYTRACKER-HDR-GUARD-CLOSURE`, `BL-051`).

## Scope
- Strict linear `s:ints` implementation (no recursion, no nested `iterate`, no multi-use linear bindings, no signed `i32` bit-31 shifts, no `record` keyword).
- Framing: `buf_len >= 608`, 28-byte ASCII/NUL title, byte 28 `== 0x1A`, version `0x0203` (bytes `29..30`), reserved byte 31 `== 0`, LE16 `song_len` (`1..256`), `n_samples` (`1..255`), `n_patterns` (`1..128`), `n_channels` (`1..32`), `flags == 0`, reserved `42..43 == 0`, exact magic `"PTMF"` at offset `44..47`.
- Security & bounds guards: active channel panning `<= 15`, active order table entries `< n_patterns` or `0xFF` end marker, non-zero pattern offsets in `[608, buf_len)` (no bit-31 overflow), printable ASCII/NUL title bytes.
- Self-test gate: `ptm_polytracker_hdr_pure_gs_gate.{gs,elf}` (44 tests, summary magic `1347702068` / `0x50544D34` `"PTM4"`).

## Reproduce
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ptm-polytracker-hdr-pure-gs/ptm_polytracker_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ptm-polytracker-hdr-pure-gs/ptm_polytracker_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
