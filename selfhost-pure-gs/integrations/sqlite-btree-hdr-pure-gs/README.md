# SQLite3 File & B-tree Header Pure-GS Zero-Libc Guard (`sqlite-btree-hdr-pure-gs`)

Standalone deterministic Pure-GS zero-libc SQLite3 100-byte database file header and B-tree page header parser/security verifier gate (`sqlite_btree_hdr_pure_gs_gate.{gs,elf}`), compiled with `gs_driver_p3.elf --det-compile`.

## Coverage
- **Strict linear `s:ints`**: zero recursion, zero nested `iterate(...)`, single-use bindings extracted into compact `__l_*` helpers, no signed `i32` bit-31 shifts, no reserved keyword `record`.
- **G1 (SQLite3 100 B File Header Framing, 14 tests)**: exact 16-byte magic `"SQLite format 3\0"`, BE16 page size power-of-2 (`512..32768` or `1` -> `65536`), write/read format versions in `{1, 2}`, reserved space `< page_size`, payload fractions `64/32/32`, non-zero `db_size_pages`, `first_freelist_trunk <= db_size_pages`, `freelist_pages <= db_size_pages`, schema format `1..4`, text encoding in `{1, 2, 3}`.
- **G2 (B-tree Page Header Framing & Bounds, 14 tests)**: page type allowlist (`0x02`, `0x05`, `0x0A`, `0x0D`), header size `12` (interior) vs `8` (leaf), page 1 (`hdr_off=100`) combined validation, `cell_content_area` (`0` -> `65536`), exact boundary checks, non-zero `rightmost_child` on interior pages.
- **G3 (Security / Anti-Bomb / Boundary Guards, 14 tests)**: invalid page sizes (`0`, `256`, `1500`), invalid write/read versions, bad payload fractions, `db_size_pages == 0`, freelist bounds overflow, invalid text encoding, anti-bomb `cell_count > 512`, `cell_content_area` overlapping cell pointer array, `fragmented_free_bytes > 60`.

## Verification
- Static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Deterministic compilation (`DET=true`)
- 2-run SHA-256 parity under `env -i PATH=""` (`42/42 PASS`)
- `sha256sum -c SHA256SUMS`
