# qoi-image-pure-gs

Autonomous deterministic Pure-GS zero-libc QOI (Quite OK Image Format) parser and security verifier gate (`GS-CODE-PURE-GS-QOI-IMAGE-GUARD-CLOSURE`).

## Guarantees
- Strict single-use linear `s:ints` (`docs/PURE_GS_LINEAR_INTS_GUIDE.md`): zero recursion, zero nested `iterate`, zero reuse of linear bindings, zero signed `i32` bit-31 shifts.
- Zero libc (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`), deterministic compilation (`gs_driver_p3.elf --det-compile`), 2-run SHA-256 output parity under `env -i PATH=""`.
- Header framing: exact 14-byte header with magic `"qoif"` (`0x71 0x6F 0x69 0x66`), anti-bomb dimensions `1 <= width, height <= 16384` (BE32 overflow-safe check), `channels` in `{3, 4}`, `colorspace` in `{0, 1}`, mandatory trailing 8-byte end marker `00 00 00 00 00 00 00 01`.
- Opcode stream & security guards: walks `QOI_OP_RGB` (`0xFE`, 4 B), `QOI_OP_RGBA` (`0xFF`, 5 B), `QOI_OP_INDEX` (`00xxxxxx`, 1 B), `QOI_OP_DIFF` (`01xxxxxx`, 1 B), `QOI_OP_LUMA` (`10xxxxxx`, 2 B), `QOI_OP_RUN` (`11xxxxxx`, 1 B, run `1..62`, rejecting overflow and reserved `63`/`64` forms when truncated); enforces exact `pixels == width * height` and rejects underflow, overflow, truncation, and trailing garbage.

## Artifacts
- `qoi_image_pure_gs_gate.gs`: Pure-GS source (42 checks, magic `0x514F4946` / `"QOIF"`).
- `qoi_image_pure_gs_gate.elf`: Deterministic zero-libc ELF64 gate binary.
- `SHA256SUMS`: SHA-256 manifest for `README.md`, `qoi_image_pure_gs_gate.gs`, `qoi_image_pure_gs_gate.elf`.

## ABI
- `--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Stdin: `struct.pack('<II', 8192, 0) + b'\x00' * 32768`
- Stdout: `32768` B LE (`s[7936..7943]` summary tuple, `s[7944..7985]` 42 per-check flags).
