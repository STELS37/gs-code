# VGM Chiptune Header Pure-GS Zero-Libc Gate

Standalone deterministic Pure-GS zero-libc parser and security verifier for Video Game Music (`.vgm`) 64-byte LE headers (`selfhost-pure-gs/integrations/vgm-chiptune-hdr-pure-gs/`).

## Properties
- **Strict linear `s:ints`**: zero recursion, zero nested `iterate`, single-use `fn __l_N(...)` helpers, no bit-31 signed `i32` shifts.
- **Framing**: `buf_len >= 64`, exact 4-byte ASCII magic `"Vgm "` (`56 67 6D 20`), LE32 `eof_offset` (`4 + eof_offset == buf_len`, no bit-31 overflow), BCD `version` in `[0x0100, 0x0171]` with nibble validation (`0..9`).
- **Offset & Security guards**: `gd3_offset == 0 || (0x14 + gd3_offset <= buf_len)`, `loop_offset == 0 || (0x1C + loop_offset <= buf_len)`, `total_samples`/`loop_samples` bit-31 checks, `rate <= 120`, and for `version >= 0x0150` `data_offset == 0 || (0x34 + data_offset >= 64 && 0x34 + data_offset <= buf_len)`.
- **Zero-libc ELF64**: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, deterministic double-compile (`DET=true`), verified under `env -i PATH=""`.

## Build & Verify
```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/vgm-chiptune-hdr-pure-gs/vgm_chiptune_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/vgm-chiptune-hdr-pure-gs/vgm_chiptune_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Gate Output ABI (`8192` `i32` LE words / `32768` B)
- `s[7936..7943]`: `(overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1449626912)` (`"Vgm "`).
- `s[7944..7985]`: per-check `PASS(1)/FAIL(0)` for checks `1..42`.

## Verified Artifacts
- `vgm_chiptune_hdr_pure_gs_gate.elf`: `17642` B, SHA-256 `3b8821092cfeaa80535992b4c1c68b88616c46ed6c1f50ded93a509c87811828`
- Checks: `42/42 PASS`
- 2-run output SHA-256 parity (`env -i PATH=""`): `04dc4abf7975c2a73588c591ba4579c06fd11c8605e9344a31e1e9553354be5b`
