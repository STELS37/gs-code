# jpeg-marker-pure-gs

Autonomous deterministic Pure-GS zero-libc ISO/IEC 10918 JPEG marker stream parser and security verifier gate (`GS-CODE-PURE-GS-JPEG-MARKER-GUARD-CLOSURE`).

## Guarantees
- Strict single-use linear `s:ints` (`docs/PURE_GS_LINEAR_INTS_GUIDE.md`): zero recursion, zero nested `iterate`, zero reuse of linear bindings, zero signed `i32` bit-31 shifts.
- Zero libc (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`), deterministic compilation (`gs_driver_p3.elf --det-compile`), 2-run SHA-256 output parity under `env -i PATH=""`.
- Framing: mandatory leading `SOI` (`0xFFD8`), mandatory trailing `EOI` (`0xFFD9`), `0xFF` fill byte handling, byte-stuffed `0xFF 0x00` and `RST0..RST7` handling inside `SOS` entropy scan, exact BE16 segment lengths (`>= 2`), marker count cap `<= 32`, reject truncation and trailing garbage.
- Security guards: `SOF0`/`SOF2` precision `== 8`, anti-bomb dimensions (`1 <= width, height <= 16384`), component count `{1, 3, 4}` with unique component IDs and sampling factors `1..4`, `SOS` component count matching `SOF` (and `SOS` after `SOF`), `DQT` length bounds (`2 + k*65`, `k >= 1`), `DHT` minimum length (`>= 19`) and class/ID bounds, reject duplicate `SOF` in strict mode.

## Artifacts
- `jpeg_marker_pure_gs_gate.gs`: Pure-GS source (42 checks, magic `0x4A504547` / `"JPEG"`).
- `jpeg_marker_pure_gs_gate.elf`: Deterministic zero-libc ELF64 gate binary.
- `SHA256SUMS`: SHA-256 manifest for `README.md`, `jpeg_marker_pure_gs_gate.gs`, `jpeg_marker_pure_gs_gate.elf`.

## ABI
- `--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Stdin: `struct.pack('<II', 8192, 0) + b'\x00' * 32768`
- Stdout: `32768` B LE (`s[7936..7943]` summary tuple, `s[7944..7985]` 42 per-check flags).
