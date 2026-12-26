# ANM / LPF Header Pure-GS Zero-Libc Gate

Standalone deterministic Pure-GS zero-libc parser and security verifier for DeluxePaint Animate (`.anm` / LPF) 256-byte LE animation headers (`selfhost-pure-gs/integrations/anm-lpf-hdr-pure-gs/`).

## Properties
- **Strict linear `s:ints`**: zero recursion, zero nested `iterate`, single-use `fn __l_N(...)` helpers, no bit-31 signed `i32` shifts, no reserved `record` identifiers.
- **Framing**: `buf_len >= 256`, exact 4-byte ASCII magic `"LPF "` (`4C 50 46 20`), exact 4-byte `contentType == "ANIM"` (`41 4E 49 4D`) at offset `16..19`, `1 <= maxLps <= 256`, `1 <= nLps <= maxLps`.
- **Security & Geometry guards**: `1 <= nRecords <= 65536` (bit-31 rejected), `lpfTableOffset >= 256 && lpfTableOffset + nLps * 6 <= buf_len`, `1 <= width <= 4096`, `1 <= height <= 4096`, `hasLastDelta` in `{0, 1}`, `nFrames` bit-31 rejected.
- **Zero-libc ELF64**: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, deterministic double-compile (`DET=true`), verified under `env -i PATH=""`.

## Build & Verify
```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/anm-lpf-hdr-pure-gs/anm_lpf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/anm-lpf-hdr-pure-gs/anm_lpf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Gate Output ABI (`8192` `i32` LE words / `32768` B)
- `s[7936..7943]`: `(overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=541478988)` (`"LPF "`).
- `s[7944..7985]`: per-check `PASS(1)/FAIL(0)` for checks `1..42`.

## Verified Artifacts
- `anm_lpf_hdr_pure_gs_gate.elf`: `19002` B, SHA-256 `fca12d036c5e0ac2ba67f7b868b1a3bf7f8e714534eb34bf6b7a2e6ce1ac186b`
- Checks: `42/42 PASS`
- 2-run output SHA-256 parity (`env -i PATH=""`): `ec90d75512b20aeb6097a255da5c27dad03f5a412aab762b634767c9c19c9ffb`
