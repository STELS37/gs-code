// Canonical GS Standard Library: std/postgres (ABI v1)
// Scalar contract facade matching src/stdlib/postgres.gs (no duplicated engine).
import std/hdr_status
import std/binary

fn std_pg_status_malformed() -> int = 2;

fn std_pg_arena_words(desc_count:int) -> int =
  gs_c_32() + std_max(0, desc_count) * gs_c_10();
