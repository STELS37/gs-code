# Amstrad CPC / ZX Spectrum Extended DSK Header Security Verifier (Pure-GS zero-libc)

Task: `dsk-amstrad-hdr-pure-gs`

Standalone deterministic Pure-GS zero-libc ELF64 parser and security verifier for the 256-byte Extended DSK Disk Information Block (DIB).

## Files
- `dsk_amstrad_hdr_pure_gs_gate.gs` — strict linear `s:ints` source (zero recursion, zero nested `iterate`, no signed i32 bit-31 shifts, avoids reserved keyword `record`).
- `dsk_amstrad_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`DET=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `20634` bytes).
- `SHA256SUMS` — integrity manifest for all files in this directory.

## Verified Checks (`44/44 PASS`)
- Framing: requires `buf_len >= 256`, exact 34-byte ASCII magic `"EXTENDED CPC DSK File\r\nDisk-Info\r\n"`.
- Metadata: 14-byte creator name (printable ASCII `0x20..0x7E` or NUL), `num_tracks` in `[1, 84]`, `num_sides` in `{1, 2}`, unused bytes `50..51 == 0x0000`.
- Track-size table guard: sums `num_tracks * num_sides` high bytes and enforces `256 + sum * 256 <= buf_len` (no bit-31 overflow; bytes beyond `num_tracks * num_sides` are ignored).
- Result ABI (`geo=8192`, stdin 32 B header + 32768 B region, stdout 32768 B): `7936=overall(1)`, `7937=passed(44)`, `7938=total(44)`, `7939=first_fail(0)`, `7940=g1(1)`, `7941=g2(1)`, `7942=g3(1)`, `7943=magic(0x4544534B)`.

## Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- `env -i PATH=""` 2-run stdout SHA-256 parity: `89a555c8382fca493393763557861aec970278b235e39dfd78ba4f8ca9b75dba`
