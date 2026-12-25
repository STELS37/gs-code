// Pure-GS spec for std semantic deduplication index builder
// (standalone zero-libc ELF64: gs_std_sem_index.elf)
// Scans std/*.gs with O_NOFOLLOW=0400000, strips // comments, extracts
// single-line or multi-line `fn name(params) -> ret = body;`, normalizes
// whitespace, computes sha256[:16] of "(params)->ret=body", detects duplicates,
// and writes TSV index deterministically (sorted filenames).
fn std_sem_index_version() -> int = 1;
fn std_sem_index_hash_hex_len() -> int = 16;
fn std_sem_index_o_nofollow() -> int = 131072; // 0400000 octal
