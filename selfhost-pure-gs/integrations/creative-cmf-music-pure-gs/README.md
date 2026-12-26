# creative-cmf-music-pure-gs

Standalone deterministic Pure-GS zero-libc Creative Music Format (`.CMF`, `"CTMF"`) header and instrument/music offset validator gate (`BL-051`).

## Scope & Guarantees
- **Header (`0x00..0x25`, 36-byte base header + LE16 `num_instruments`):**
  - Exact 4-byte ASCII magic `"CTMF"`.
  - LE16 `version` strictly in `{0x0100, 0x0101}`.
  - LE16 `instr_offset >= 36 && <= buf_len`, `music_offset >= instr_offset && <= buf_len`.
  - LE16 `ticks_per_quarter >= 1`, `clock_ticks_per_sec >= 1`.
  - Optional LE16 `title_offset`, `composer_offset`, `remarks_offset`: `0` or in `36..buf_len-1`.
  - 16-byte `channels_in_use` bitmap (`0x14..0x23`) with active-channel count.
  - LE16 `num_instruments` (`0x24..0x25`) in `1..128` with `instr_offset + num_instruments * 16 <= music_offset`.
- **Implementation:** strict single-use linear `s:ints` (zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts, zero libc).

## Gate & ABI
- Source: `creative_cmf_music_pure_gs_gate.gs`
- Binary: `creative_cmf_music_pure_gs_gate.elf` (compiled with `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- Checks: `44/44` (`s[7936..7943] = (overall_ok, passed, total, last_fail, hdr_ok, tbl_ok, abi_ver=1, magic=0x43544D46)`)
