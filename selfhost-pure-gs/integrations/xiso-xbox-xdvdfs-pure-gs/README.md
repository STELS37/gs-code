# Original Xbox XISO / XDVDFS 2048-byte Volume Descriptor Verifier (Pure-GS zero-libc)

Standalone deterministic Pure-GS zero-libc verifier gate for the 2048-byte Original Xbox XISO / XDVDFS Volume Descriptor (sector 32, `0x000..0x7FF`) under `selfhost-pure-gs/integrations/xiso-xbox-xdvdfs-pure-gs/`.

## Validated Invariants
- Strict linear `s:ints`, flat `iterate(...)`, zero recursion, zero nested `iterate`, zero reuse of linear bindings, no signed i32 bit-31 shifts.
- Framing: `buf_len >= 2048`.
- Header magic (`0x000..0x013`): exact 20-byte ASCII `"MICROSOFT*XBOX*MEDIA"`.
- LE32 `root_dir_sector` (`0x014..0x017`): `>= 1`, no bit-31 overflow.
- LE32 `root_dir_size` (`0x018..0x01B`): `1..16777216`, no bit-31 overflow.
- 8-byte FILETIME slot preserved at `0x01C..0x023`.
- Strict padding check (`0x024..0x7EB`): all 1992 bytes must be `0x00`.
- Footer magic (`0x7EC..0x7FF`): exact 20-byte ASCII `"MICROSOFT*XBOX*MEDIA"`.

## Gate Layout
- `xiso_xbox_xdvdfs_pure_gs_gate.gs`: 44 deterministic test vectors (14 valid volume descriptors, 30 rejection vectors covering truncation, head/tail magic, zero/bit-31 root sector, zero/cap/bit-31 root size, and non-zero padding).
- `xiso_xbox_xdvdfs_pure_gs_gate.elf`: deterministic zero-libc ELF64 (`--det-compile`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- Summary written to `s[7936..7943]` (`(all_ok, total, passed, failed, 1, 1, 1, 0x58495331)`), pass flags at `s[7944..7987]`, error codes at `s[7988..8031]`.

## Verification
```bash
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/xiso-xbox-xdvdfs-pure-gs/xiso_xbox_xdvdfs_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/xiso-xbox-xdvdfs-pure-gs/xiso_xbox_xdvdfs_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
