# TIFF 6.0 / Exif IFD Pure-GS Zero-Libc Guard

Autonomous deterministic Pure-GS zero-libc parser and security verifier for TIFF 6.0 / Exif IFD headers, IFD chains, entry layouts, and anti-bomb dimensions (`selfhost-pure-gs/integrations/tiff-exif-ifd-pure-gs/`).

## Properties
- **Strict linear `s:ints`**: zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts.
- **Framing & IFD chain guards**: exact LE `II*\0` / BE `MM\0*` magic, `first_ifd_offset >= 8` even and inside buffer, `hi16 == 0` overflow guard, IFD depth cap `<= 4`, cycle/backward offset rejection, entry count cap `1..32`.
- **Entry & security guards**: tag type allowlist `1..12` (`BYTE..DOUBLE`), strictly ascending tag IDs in strict mode, `count` bounds `1..4096` (`hi16 == 0`), inline (`<= 4` B) vs out-of-line offset bounds check, anti-bomb `ImageWidth`/`ImageLength` cap (`1..16384`), truncation rejection.
- **Standalone deterministic ELF64**: `tiff_exif_ifd_pure_gs_gate.elf` (`24,426` B, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/tiff-exif-ifd-pure-gs/tiff_exif_ifd_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/tiff-exif-ifd-pure-gs/tiff_exif_ifd_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

ABI: stdin `<Q` `8192` + `32768` zero bytes under `env -i PATH=""`; stdout `32768` bytes (`<8192i`).
- Summary `arr[7936:7944]`: `(1, 44, 44, 0, 1, 1, 1, 1414091590)` (`44/44 PASS`).
- Output SHA-256 (2-run parity): `73be89133ac018b25c70b95bb93e33837cb5b5488bd517ebe1dff2528af300c3`.
- ELF64 SHA-256 (2-run det-compile parity): `3770e91e2479165268b7541097b8a5b1efcdbb8969bddd83466abc4a0070f56a`.

## Files
- `tiff_exif_ifd_pure_gs_gate.gs`
- `tiff_exif_ifd_pure_gs_gate.elf`
- `README.md`
- `SHA256SUMS`
