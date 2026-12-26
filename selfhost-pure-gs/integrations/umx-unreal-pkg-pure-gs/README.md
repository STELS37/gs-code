# Unreal Engine 1/2 Package Header Security Verifier (Pure-GS zero-libc)

Standalone deterministic Pure-GS zero-libc verifier gate for Unreal Engine 1/2 Package headers (`.umx`/`.u`/`.utx`) under `selfhost-pure-gs/integrations/umx-unreal-pkg-pure-gs/`.

## Validated Invariants
- Strict linear `s:ints`, zero recursion, zero nested `iterate`, zero reuse of linear bindings, no signed i32 bit-31 shifts.
- Header framing: `buf_len >= 64`, exact 4-byte LE signature `C1 83 2A 9E` (`0x9E2A83C1`).
- Versions: `pkg_version` in `[61, 150]`, `licensee_version <= 1000`.
- Table counts & anti-bomb caps: `name_count` in `[1, 65536]`, `export_count` in `[0, 65536]`, `import_count` in `[0, 65536]`.
- Table offsets: `name_offset`, `export_offset`, `import_offset` strictly within `[36, buf_len]` with bit-31 overflow rejection.
- Generations table (`pkg_version >= 68`): `generation_count <= 16` with bit-31 rejection and bounds check `56 + generation_count * 8 <= buf_len`.
- 16-byte GUID field preserved at offsets `36..51`.

## Gate Layout
- `umx_unreal_pkg_pure_gs_gate.gs`: 44 deterministic test cases (14 valid, 14 framing/magic/version/licensee rejections, 16 table/offset/bit-31/generation rejections).
- `umx_unreal_pkg_pure_gs_gate.elf`: deterministic zero-libc ELF64 (`--det-compile`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- Summary written to `s[7936..7943]` (`(all_ok, total, passed, failed, 1, 1, 1, 0x554D5831)`), pass flags at `s[7944..7987]`, error codes at `s[7988..8031]`.

## Verification
```bash
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/umx-unreal-pkg-pure-gs/umx_unreal_pkg_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/umx-unreal-pkg-pure-gs/umx_unreal_pkg_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
