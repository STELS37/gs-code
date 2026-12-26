# SQLite3 Write-Ahead Log (WAL) Header & Frame Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc parser and security verifier for SQLite3 WAL headers and frames (`GS-CODE-PURE-GS-SQLITE-WAL-HDR-GUARD-CLOSURE`, `BL-051`).

## Properties
- **Strict linear `s:ints`**: no recursion, no nested `iterate`, no reuse of linear bindings, no signed i32 bit-31 shifts, no `record` identifier, no eager `ints_set` inside nested ternaries.
- **WAL Header framing**: `buf_len >= 32`, exact BE32 magic `0x377F0682` (BE checksums) or `0x377F0683` (LE checksums), `format_version == 3007000`, `page_size` power-of-2 in `512..65536`.
- **Frame walker & security guards**: exact stride `24 + page_size`, exact buffer consumption (reject truncation/trailing bytes), `page_number >= 1`, exact `salt1`/`salt2` match against WAL header, commit-frame `db_size_after_commit >= max_pgno` monotonicity check, frame count cap `<= 16`.
- **Zero-libc deterministic ELF64**: `sqlite_wal_hdr_pure_gs_gate.elf` (`` B, `sha256:`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `--geo 16384,0,0,0,0,0,0,0`).
- **Gate**: `42/42 PASS`, summary magic `0x57414C31` (`"WAL1"` = `1463897137`), 2-run SHA-256 parity under `env={}` and `env -i PATH=""`: ``.

## Artifacts
- `sqlite_wal_hdr_pure_gs_gate.gs`
- `sqlite_wal_hdr_pure_gs_gate.elf`
- `README.md`
- `SHA256SUMS`
