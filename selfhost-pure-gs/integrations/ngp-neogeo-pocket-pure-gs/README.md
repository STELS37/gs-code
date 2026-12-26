# SNK Neo Geo Pocket (.ngp/.ngc) 48-byte ROM Header Security Verifier (Pure-GS zero-libc)

Standalone deterministic Pure-GS zero-libc verifier gate for the 48-byte SNK Neo Geo Pocket / Color ROM header (`0x00..0x2F`) under `selfhost-pure-gs/integrations/ngp-neogeo-pocket-pure-gs/`.

## Validated Invariants
- Strict linear `s:ints`, flat `iterate(...)`, zero recursion, zero nested `iterate`, zero reuse of linear bindings, no signed i32 bit-31 shifts.
- Header framing: `buf_len >= 48`.
- 28-byte license string (`0x00..0x1B`): exact match against `"COPYRIGHT BY SNK CORPORATION"` or `" LICENSED BY SNK CORPORATION"`.
- LE32 `start_pc` (`0x1C..0x1F`): no bit-31 overflow; strictly within cartridge ROM range `0x00200000..0x003FFFFF` or `0x00800000..0x009FFFFF`.
- Compatibility mode (`0x23`): strictly `0x00` (mono) or `0x10` (color).
- Title (`0x24..0x2F`): 12-byte printable ASCII (`32..126`) or NUL (`0`).

## Gate Layout
- `ngp_neogeo_pocket_pure_gs_gate.gs`: 44 deterministic test vectors (14 valid mono/color headers, 30 rejection vectors covering truncation, license string, `start_pc` range and bit-31 overflow, compatibility mode, and non-printable title bytes).
- `ngp_neogeo_pocket_pure_gs_gate.elf`: deterministic zero-libc ELF64 (`--det-compile`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- Summary written to `s[7936..7943]` (`(all_ok, total, passed, failed, 1, 1, 1, 0x4E475031)`), pass flags at `s[7944..7987]`, error codes at `s[7988..8031]`.

## Verification
```bash
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ngp-neogeo-pocket-pure-gs/ngp_neogeo_pocket_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ngp-neogeo-pocket-pure-gs/ngp_neogeo_pocket_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
