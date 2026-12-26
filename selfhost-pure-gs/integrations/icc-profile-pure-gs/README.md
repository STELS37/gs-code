# icc-profile-pure-gs

Standalone deterministic Pure-GS zero-libc ICC v2/v4 color profile header and tag-table security verifier.

## Artifacts
- `icc_profile_pure_gs_gate.gs` — strict linear `s:ints` source (zero recursion, zero nested `iterate`, no bit-31 signed shifts, no `std/` modifications).
- `icc_profile_pure_gs_gate.elf` — deterministic zero-libc ELF64 (`19610` bytes, SHA-256 `20926ec0524e56a797dbfeb60800db83452ba32a9c1b7d1f2fe975e846cc5ff9`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`).
- `SHA256SUMS` — checksums for `icc_profile_pure_gs_gate.gs`, `icc_profile_pure_gs_gate.elf`, and `README.md`.

## Security & Framing Checks (42/42 PASS)
- Buffer length bounds: `132 <= buf_len <= 65536` (`err=1`).
- Exact BE32 `profile_size == buf_len` with bit-31 overflow guard (`err=2`).
- Magic `"acsp"` signature at bytes `36..39` (`err=3`).
- Major version allowlist: `2` or `4` at byte `8` (`err=4`).
- Device class allowlist: `scnr`, `mntr`, `prtr`, `link`, `spac`, `abst`, `nmcl` (`err=5`).
- Color space allowlist: `RGB `, `GRAY`, `CMYK`, `XYZ `, `Lab ` (`err=6`).
- Rendering intent allowlist: `0..3` (`err=7`).
- Tag table count cap: `1 <= tag_count <= 32` and `132 + tag_count * 12 <= buf_len` (`err=8`).
- Printable ASCII 4-byte tag signatures `0x20..0x7E` (`err=9`).
- Duplicate tag signature rejection (`err=10`).
- Tag bounds & alignment: `offset >= 132 + tag_count * 12`, `offset % 4 == 0`, `offset + size <= profile_size` (`err=11`).
- Non-shared overlapping tag slice rejection (`err=12`). Exact identical `(offset, size)` shared slices are permitted.

## Verification
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/icc-profile-pure-gs/icc_profile_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/icc-profile-pure-gs/icc_profile_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
- `SUMMARY`: `(1, 42, 42, 0, 1, 1, 1, 1229144882)` (`0x49434332` = `"ICC2"`).
- `env -i PATH=""` 2-run output SHA-256 parity: `302a9e7d30c1d32e20769665675fba8207531f867c6021a88f4ce8f69576d47d` (`PARITY=true`).
