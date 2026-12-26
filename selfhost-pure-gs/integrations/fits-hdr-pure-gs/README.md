# NASA FITS Header Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc parser and security verifier for NASA FITS (Flexible Image Transport System) headers (`GS-CODE-PURE-GS-FITS-HDR-GUARD-CLOSURE`, `BL-051`).

## Properties
- **Strict linear `s:ints`**: no recursion, no nested `iterate`, no reuse of linear bindings, no signed i32 bit-31 shifts.
- **Framing guards**: 2880-byte block framing (or test-mode exact 80-byte cards up to 36 cards/block), strictly printable ASCII (`0x20..0x7E`), exact 8-byte keyword + `"= "` at columns 9..10, mandatory first card `SIMPLE  =                    T`, mandatory `END     ` terminator, space-only padding to block boundary.
- **Semantic & anti-bomb guards**: `BITPIX` allowlist (`8`, `16`, `32`, `64`, `-32`, `-64`), `NAXIS` in `0..4`, exact `NAXIS1..NAXISk` cards matching `NAXIS`, each axis `1..16384`, duplicate mandatory keyword rejection, non-ASCII/control-byte/missing-`END` rejection.
- **Zero-libc deterministic ELF64**: `fits_hdr_pure_gs_gate.elf` (`` B, `sha256:`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- **Gate**: `42/42 PASS`, summary magic `0x46495453` (`"FITS"` = `1179206739`), 2-run SHA-256 parity under `env={}` and `env -i PATH=""`: ``.

## Artifacts
- `fits_hdr_pure_gs_gate.gs`
- `fits_hdr_pure_gs_gate.elf`
- `README.md`
- `SHA256SUMS`
