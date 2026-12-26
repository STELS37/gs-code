# PC Engine / TurboGrafx-16 (.hes) Header Security Verifier (Pure-GS zero-libc)

Standalone deterministic Pure-GS zero-libc verifier gate for PC Engine / TurboGrafx-16 `.hes` sound file headers and initial `DATA` sub-chunk under `selfhost-pure-gs/integrations/hes-pcengine-hdr-pure-gs/`.

## Validated Invariants
- Strict linear `s:ints`, zero recursion, zero nested `iterate`, zero reuse of linear bindings, no signed i32 bit-31 shifts.
- Header framing: `buf_len >= 32`, exact 4-byte ASCII magic `"HESM"` at offset `0..3`.
- Version & init vector: `version == 0`, non-zero LE16 `request_address` at offset `6..7`.
- Bank registers (`MPR0..MPR7` at offset `8..15`): `MPR0 == 0xFF` (hardware I/O page), `MPR1 == 0xF8` (work RAM).
- Initial `DATA` sub-chunk (offset `16..31`): exact `"DATA"` magic, `data_size > 0` with anti-bomb/bit-31 cap (`b3 == 0 && b2 <= 16`), exact bounds check `32 + data_size <= buf_len`.
- 21-bit PC Engine load address: `load_address < 0x200000` (no bit-31 overflow) and `load_address + data_size <= 0x200000`.
- Reserved bytes at offset `28..31` must be zero.

## Gate Layout
- `hes_pcengine_hdr_pure_gs_gate.gs`: 44 deterministic test vectors (14 valid, 30 rejection vectors covering truncation, magic, version, null init vector, `DATA` magic, size caps/overflows, 21-bit address bounds, reserved bytes, MPR0/MPR1 guards).
- `hes_pcengine_hdr_pure_gs_gate.elf`: deterministic zero-libc ELF64 (`--det-compile`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- Summary written to `s[7936..7943]` (`(all_ok, total, passed, failed, 1, 1, 1, 0x48455331)`), pass flags at `s[7944..7987]`, error codes at `s[7988..8031]`.

## Verification
```bash
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/hes-pcengine-hdr-pure-gs/hes_pcengine_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/hes-pcengine-hdr-pure-gs/hes_pcengine_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
