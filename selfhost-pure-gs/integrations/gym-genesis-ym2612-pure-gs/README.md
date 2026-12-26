# Sega Genesis/Mega Drive YM2612 GYMX Header Pure-GS Zero-Libc Guard Gate

Standalone deterministic Pure-GS zero-libc parser and security verifier for the 428-byte Sega Genesis/Mega Drive `.gym` (GYMX) YM2612 music log header.

## Scope & Checks
- Strict linear `s:ints` (no recursion, no nested `iterate`, single-use bindings via `fn __l_*` helpers).
- Framing: `buf_len >= 428`, exact 4-byte ASCII magic `"GYMX"` (`47 59 4D 58`).
- Text fields (printable ASCII `0x20..0x7E` or NUL `0x00`):
  - `song_title` (32 B, offset 4..35), `game_title` (32 B, 36..67), `publisher` (32 B, 68..99), `emulator` (32 B, 100..131), `dumper` (32 B, 132..163), `comment` (256 B, 164..419).
- Tail guards:
  - LE32 `loop_point` (offset 420..423): reject bit-31.
  - LE32 `packed_size` (offset 424..427): reject bit-31; allow `0` (unpacked) or `428 + packed_size <= buf_len`.

## Artifacts
- `gym_genesis_ym2612_pure_gs_gate.gs` — Pure-GS source (44 self-tests: 16 framing/magic/song/game + 14 publisher/emulator/dumper/comment + 14 loop_point/packed_size/bounds).
- `gym_genesis_ym2612_pure_gs_gate.elf` — Deterministic zero-libc ELF64 (`` bytes, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- Summary ABI at `s[7936..7943]`: `(1, 44, 44, 0, 16, 14, 14, 0x47594D58)`.
- 2-run SHA-256 parity under `env -i PATH=""`: ``.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/gym-genesis-ym2612-pure-gs/gym_genesis_ym2612_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/gym-genesis-ym2612-pure-gs/gym_genesis_ym2612_pure_gs_gate.elf \
  --geo 8192,0,0 --region-result
(cd selfhost-pure-gs/integrations/gym-genesis-ym2612-pure-gs && sha256sum -c SHA256SUMS)
```
