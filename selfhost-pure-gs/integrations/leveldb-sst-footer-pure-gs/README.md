# LevelDB / RocksDB SSTable Footer Pure-GS Zero-Libc Guard (`leveldb-sst-footer-pure-gs`)

Standalone deterministic Pure-GS zero-libc LevelDB/RocksDB SSTable 48-byte footer, canonical LEB128 BlockHandle, and 5-byte block trailer security verifier gate (`leveldb_sst_footer_pure_gs_gate.{gs,elf}`), compiled with `gs_driver_p3.elf --det-compile`.

## Coverage
- **Strict linear `s:ints`**: zero recursion, zero nested `iterate(...)`, single-use bindings extracted into compact `__l_*` helpers, no signed `i32` bit-31 shifts, no reserved keyword `record`.
- **G1 (Footer Framing, 14 tests)**: `buf_len >= 48`, exact LE64 magic `0xdb4775248b80fb57`, canonical LEB128 `metaindex_handle` / `index_handle` decoding (1-byte, 2-byte, zero-size blocks), strict zero-padding check up to byte 40.
- **G2 (Block Bounds & Trailers, 14 tests)**: compression type allowlist `0..4` (`none`, `snappy`, `zlib`, `lz4`, `zstd`), non-zero CRC32c mask sanity, reversed and exact abutting block order.
- **G3 (Security / Anti-Bomb / Canonicality, 14 tests)**: overlapping handles rejection, footer collision rejection, anti-bomb block size cap (`<= 512`), non-canonical overlong varint rejection on all 4 handle fields, 5-byte overflowing varint rejection, all-zero 48 B rejection.

## Verification
- Static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Deterministic compilation (`DET=true`)
- 2-run SHA-256 parity under `env -i PATH=""` (`42/42 PASS`)
- `sha256sum -c SHA256SUMS`
