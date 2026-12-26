# Z80 ZX Spectrum Snapshot Pure-GS Zero-Libc Gate

Standalone deterministic Pure-GS zero-libc parser and security verifier for ZX Spectrum `.z80` snapshot v1/v2/v3 headers and optional 48K memory-page framing (`selfhost-pure-gs/integrations/z80-zxspectrum-snap-pure-gs/`).

## Properties
- **Strict linear `s:ints`**: zero recursion, flat `iterate(...)` (no nested `iterate`), single-use `fn __l_N(...)` helpers, no bit-31 signed `i32` shifts, no reserved `record` identifiers.
- **v1 core header (`30` B)**: parses `A`, `F`, `BC`, `HL`, LE16 `PC`, `SP`, `I`, `R`, `flags1`, `DE`, `BC'`, `DE'`, `HL'`, `A'`, `F'`, `IY`, `IX`, enforces `IFF1 <= 1`, `IFF2 <= 1`, `IM <= 2` (`flags2 & 3`).
- **v2/v3 extended header (`PC == 0`)**: requires `buf_len >= 32 + ext_len`, LE16 `ext_len` in `{23, 54, 55}`, `hw_mode <= 13`.
- **Optional memory-page header framing**: when bytes follow `32 + ext_len`, verifies 3-byte header (`page_len` + `page_num <= 11`), rejects `page_len == 0` and invalid `page_len > 16384 && page_len != 65535`, and enforces `page_off + 3 + actual_len <= buf_len`.
- **Zero-libc ELF64**: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, deterministic double-compile (`DET=true`), verified under `env -i PATH=""`.

## Build & Verify
```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/z80-zxspectrum-snap-pure-gs/z80_zxspectrum_snap_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/z80-zxspectrum-snap-pure-gs/z80_zxspectrum_snap_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Gate Output ABI (`8192` `i32` LE words / `32768` B)
- `s[7936..7943]`: `(overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1395669082)` (`"Z80S"`).
- `s[7944..7987]`: per-check `PASS(1)/FAIL(0)` for checks `1..44`.

## Verified Artifacts
- `z80_zxspectrum_snap_pure_gs_gate.elf`: `18362` B, SHA-256 `64bab4f2b7636e3c8e80a577c11895bb3b431dd618d6428736f6c80512265bdc`
- Checks: `44/44 PASS`
- 2-run output SHA-256 parity (`env -i PATH=""`): `15d624ccea0d641601c6e01415b5ff52f506667be3a28eb17d9393517ccee269`
