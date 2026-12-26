# M3G J2ME Header Pure-GS Zero-Libc Gate

Standalone deterministic Pure-GS zero-libc parser and security verifier for JSR-184 Mobile 3D Graphics (`.m3g`) 12-byte file identifiers and iterative section headers (`selfhost-pure-gs/integrations/m3g-j2me-hdr-pure-gs/`).

## Properties
- **Strict linear `s:ints`**: zero recursion, flat `iterate(...)` (no nested `iterate`), single-use `fn __l_N(...)` helpers, no bit-31 signed `i32` shifts, no reserved `record` identifiers.
- **File identifier**: exact 12-byte JSR-184 signature `AB 4A 53 52 31 38 34 BB 0D 0A 1A 0A`.
- **Section framing & security guards (cap `<= 16`)**: `compression_scheme` in `{0, 1}`, LE32 `total_section_length >= 13` (no bit-31), LE32 `uncompressed_length` (no bit-31; exact `total_section_length - 13` when `compression_scheme == 0`), `pos + total_section_length <= buf_len`, trailing 4-byte checksum slot within section, final `pos == buf_len`, rejects truncation, bad signature, trailing garbage, and >16 sections.
- **Zero-libc ELF64**: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, deterministic double-compile (`DET=true`), verified under `env -i PATH=""`.

## Build & Verify
```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/m3g-j2me-hdr-pure-gs/m3g_j2me_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/m3g-j2me-hdr-pure-gs/m3g_j2me_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Gate Output ABI (`8192` `i32` LE words / `32768` B)
- `s[7936..7943]`: `(overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=827478858)` (`"JSR1"`).
- `s[7944..7987]`: per-check `PASS(1)/FAIL(0)` for checks `1..44`.

## Verified Artifacts
- `m3g_j2me_hdr_pure_gs_gate.elf`: `19882` B, SHA-256 `03b1cb6690c2ef8f708c91ba1fbbb43c85f26db25ff9b1f9e34e537a206281ef`
- Checks: `44/44 PASS`
- 2-run output SHA-256 parity (`env -i PATH=""`): `7515d6e390f49b09fecb69f6bf8a222adcc086300fb3a186b51e4d9afc52b978`
