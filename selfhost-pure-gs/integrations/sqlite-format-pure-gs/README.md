# SQLite v3 Binary Format & WAL Verifier (Pure-GS Zero-Libc)

Standalone deterministic, zero-libc, fail-closed Pure-GS parser and integrity verifier for the SQLite v3 binary format in `selfhost-pure-gs/integrations/sqlite-format-pure-gs/`.

## Build & Properties

- **Source:** `sqlite_format_pure_gs_gate.gs`
- **Binary:** `sqlite_format_pure_gs_gate.elf` (`46,698 B`, `sha256: 95e98ae0a701bb78ee87125d9fc398d96af9c32d679ab236b4a318d7df73079c`)
- **Compiler:** `gs_driver_p3.elf --det-compile sqlite_format_pure_gs_gate.gs sqlite_format_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- **Properties:** `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, pure `iterate(...)` (zero recursion), strict single-use linear `s:ints` passing per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`.
- **Isolation:** Does not modify `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`. Zero `.sh`, `.py`, `.mjs`, or `.c` files added.

## Implemented Scope

- **SQLite3 Database Header (100 B):** Magic `"SQLite format 3\0"`, page size (`512..65536`, power of 2, `1 -> 65536`), write/read format version (`1`/`2`), reserved space (`usable >= 480`), payload fractions (`64/32/32`), change counter, db size in pages, schema format (`1..4`), text encoding (`1..3`), and user version.
- **B-Tree Page Header & Guards:** Page types `0x02` (interior index), `0x05` (interior table), `0x0A` (leaf index), `0x0D` (leaf table); freeblock & `cell_content_start` validation (`0 -> 65536`); right-most child pointer (interior pages); cell pointer array bounds & pairwise non-overlap check using varint-decoded cell sizes.
- **Varint & Serial-Type Record Decoder:** SQLite 1..9 B big-endian varint decoder (9th byte uses all 8 bits) and record decoder supporting NULL (`0`), signed BE int8/16/24/32/48/64 (`1..6`), float64 (`7`), constants `0`/`1` (`8`/`9`), BLOB (`>= 12` even), TEXT (`>= 13` odd), with fail-closed rejection of reserved serial types (`10`/`11`), header overflow, body overflow, and truncation.
- **WAL Header & Cumulative Checksum Verifier:** Magic `0x377f0682` (LE) and `0x377f0683` (BE), format version `3007000`, page size power-of-2 check, 32-bit wrapping cumulative checksum chain `(s0, s1)` matching the official SQLite spec, `salt1`/`salt2` matching, `pgno` bounds guard, commit `db_size` guard, and tampered header/frame rejection.

## Verification Matrix (33/33 PASS)

- **Checks 1–9 (SQLite3 Database Header 100 B):** Valid 4096 B WAL header, `page_size=1 -> 65536`, valid 512 B legacy header with reserved=32, bad magic (`err=2`), truncated 99 B (`err=1`), non-pow2 page size (`err=3`), page size 256 (`err=3`), reserved=33 on 512 B page (`err=6`), invalid text encoding 4 (`err=8`).
- **Checks 10–17 (B-Tree Page Header & Cell Pointer Array):** Leaf table `0x0D`, interior table `0x05`, leaf index `0x0A`, interior index `0x02`, bad page type `0x07` (`err=2`), cell pointer array overflow (`err=4`), out-of-bounds cell pointer (`err=5`), overlapping cells (`err=6`).
- **Checks 18–24 (Varint & Serial-Type Record Decoder):** 1/2/3-byte varints, 9-byte varint, truncated varint (`err=1`), 7-column mixed record (NULL, int8=-5, int32 BE, const0, const1, BLOB 3B, TEXT 4B), reserved serial type 10 (`err=5`), header overflow (`err=3`), body overflow (`err=4`).
- **Checks 25–33 (WAL Header & Frame Checksum Chain):** LE WAL 2-frame chain, BE WAL 1-frame commit, bad magic (`err=2`), bad version (`err=3`), tampered header checksum (`err=5`), salt mismatch (`err=6`), tampered frame payload (`err=7`), commit `db_size > max_db_pages_guard` (`err=10`), `pgno == 0` (`err=9`).

## Region Summary ABI (`s[7936..7943]`, `s[7977]`)

- `s[7936]` = `overall_ok` (`1`)
- `s[7937]` = `passed` (`33`)
- `s[7938]` = `total` (`33`)
- `s[7939]` = `last_fail` (`0`)
- `s[7940]` = `db_hdr_ok` (`1`)
- `s[7941]` = `btree_ok` (`1`)
- `s[7942]` = `record_ok` (`1`)
- `s[7943]` = `magic` (`1397836851` = `0x53514C33` `"SQL3"`)
- `s[7944..7976]` = per-check `PASS(1)/FAIL(0)` flags (`1..33`)
- `s[7977]` = `wal_ok` (`1`)

2-run stdout SHA-256 parity (`env -i PATH=""`, 8-byte `<II` header `(8192, 0)` + 32,768 zero bytes): `6a6b77969085971fb57be4aae56636103823ae2793aa70191fc3ba13a1911025` (`32,768 B`).
