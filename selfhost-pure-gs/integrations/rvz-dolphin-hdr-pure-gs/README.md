# Dolphin GameCube/Wii (.rvz/.wia) 72-byte Header Security Verifier (Pure-GS zero-libc)

Standalone deterministic Pure-GS zero-libc verifier gate for the 72-byte Dolphin `wia_file_head_t` header (`0x00..0x47`) under `selfhost-pure-gs/integrations/rvz-dolphin-hdr-pure-gs/`.

## Validated Invariants
- Strict linear `s:ints`, flat `iterate(...)`, zero recursion, zero nested `iterate`, zero reuse of linear bindings, no signed i32 bit-31 shifts.
- Header framing: `buf_len >= 72`.
- Magic (`0x00..0x03`): exact `"WIA\x01"` or `"RVZ\x01"`.
- BE32 `version` (`0x04..0x07`) and `version_compatible` (`0x08..0x0B`): allowlist `0x00010000..0x00FFFFFF` and `0x01000000` (no bit-31 overflow).
- BE32 `disc_size` (`0x0C..0x0F`): `>= 136`, no bit-31 overflow.
- BE32 `wia_file_size` (`0x10..0x13`): `>= 72`, no bit-31 overflow.
- BE64 `iso_file_size` (`0x14..0x1B`): high 32-bit `== 0`, low 32-bit `>= 1` (no bit-31 overflow).
- BE64 `wia_file_size_64` (`0x1C..0x23`): high 32-bit `== 0`, low 32-bit `>= 72` (no bit-31 overflow).

## Gate Layout
- `rvz_dolphin_hdr_pure_gs_gate.gs`: 44 deterministic test vectors (14 valid WIA/RVZ headers, 30 rejection vectors covering truncation, magic, versions, `disc_size`, `wia_file_size`, `iso_file_size`, `wia_file_size_64`, high-word non-zero, and bit-31 overflow).
- `rvz_dolphin_hdr_pure_gs_gate.elf`: deterministic zero-libc ELF64 (`--det-compile`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- Summary written to `s[7936..7943]` (`(all_ok, total, passed, failed, 1, 1, 1, 0x52565A31)`), pass flags at `s[7944..7987]`, error codes at `s[7988..8031]`.

## Verification
```bash
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/rvz-dolphin-hdr-pure-gs/rvz_dolphin_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/rvz-dolphin-hdr-pure-gs/rvz_dolphin_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
