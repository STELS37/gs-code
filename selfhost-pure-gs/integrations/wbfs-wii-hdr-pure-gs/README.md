# Nintendo Wii `.wbfs` Header & Disc Table Security Verifier (Pure-GS zero-libc)

Task: `wbfs-wii-hdr-pure-gs`

Standalone deterministic Pure-GS zero-libc ELF64 parser and security verifier for the 12-byte Nintendo Wii `.wbfs` header and optional disc table slots.

## Files
- `wbfs_wii_hdr_pure_gs_gate.gs` — strict linear `s:ints` source (zero recursion, zero nested `iterate`, no signed i32 bit-31 shifts, avoids reserved keyword `record`).
- `wbfs_wii_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`DET=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `16666` bytes).
- `SHA256SUMS` — integrity manifest for all files in this directory.

## Verified Checks (`44/44 PASS`)
- Framing & magic: requires `buf_len >= 12`, exact 4-byte ASCII magic `"WBFS"`, BE32 `n_hd_sec >= 1` (bit-31 rejected).
- Geometry & version: `hd_sec_sz_s` in `9..12` (512..4096 B), `wbfs_sec_sz_s` in `19..24` (512 KiB..16 MiB), `wbfs_version <= 1`, `padding == 0`.
- Disc table mode: enforces `12 + tbl_len <= buf_len`, every `disc_table[i]` in `{0, 1}`, and at least one disc present (counts discs in slot `7801`).
- Result ABI (`geo=8192`, stdin 32 B header + 32768 B region, stdout 32768 B): `7936=overall(1)`, `7937=passed(44)`, `7938=total(44)`, `7939=first_fail(0)`, `7940=g1(1)`, `7941=g2(1)`, `7942=g3(1)`, `7943=magic(0x57424653)`.

## Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- `env -i PATH=""` 2-run stdout SHA-256 parity: `74a2f0c88bb63c4b8a9a74fb173d473bcead1061f4e2fe624c8833e5df2ad6bf`
