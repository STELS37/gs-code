# swf-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for Adobe SWF container headers (`FWS` / `CWS` / `ZWS`) and bit-packed `RECT` bounds.

## Checks
- Strict linear `s:ints` (no recursion, no nested `iterate`, no bit-31 signed shifts, no `record` keyword).
- Header framing: `buf_len >= 8`, exact 3-byte signature `"FWS"` / `"CWS"` / `"ZWS"`, `version` in `1..50` (`CWS >= 6`, `ZWS >= 13`), LE32 `file_length` in `17..67108864` (anti-bomb), exact `file_length == buf_len` for `FWS`, `buf_len > 8 && file_length >= buf_len` for `CWS`/`ZWS`.
- `FWS` bit-packed `RECT` & trailer guards: `Nbits` in `1..31`, `Xmin == 0`, `Ymin == 0`, `1 <= Xmax <= 327680`, `1 <= Ymax <= 327680` (`16384 * 20` twips), `frame_rate_hi <= 240`, `frame_count >= 1`, reject truncated `RECT` or trailer.

## Verification
- Build: `gs_driver_p3.elf --det-compile swf_hdr_pure_gs_gate.gs swf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- ELF64: `` bytes, `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `zero_libc=1`
- Tests: `42/42 PASS` (12 positive + 30 negative), magic `0x53574631` (`"SWF1"`)
- 2-run SHA-256 parity under `env -i PATH=""`: ``
