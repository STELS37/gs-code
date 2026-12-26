# Atari ST SNDH Header & Tag Guard (`sndh-atarist-hdr-pure-gs`)

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for Atari ST `.sndh` YM2149 sound file headers.

## Invariants
- Minimum framing (`buf_len >= 20`), 3x 68k `BRA` entry instructions at offsets `0/4/8` (opcode byte `0x60`), exact 4-byte ASCII magic `"SNDH"` at offset `12`.
- Tag walk (capped at `16` tags) for `TITL`, `COMM`, `RIPP`, `CONV`, `YEAR` (NUL-terminated printable ASCII `1..64` bytes with optional even-byte pad), `##` / `!#` (2 ASCII digits `01..99`), `TC` (2–3 ASCII digits `1..999`), and `TIME` (`2 * num_tunes` bytes).
- Exact `"HDNS"` terminator required within `buf_len`; rejects unknown tags, truncation, control bytes, and invalid lengths.
- Strict linear `s:ints`, flat `iterate`, zero recursion, zero libc dependencies.

## Gate
Compile with:
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/sndh-atarist-hdr-pure-gs/sndh_atarist_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/sndh-atarist-hdr-pure-gs/sndh_atarist_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Result region: `s[0] = 0x534E4448` (`"SNDH"`), `s[1] = 43`, `s[2] = 43`, `s[3] = 1`.
