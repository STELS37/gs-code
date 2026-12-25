// Canonical GS Standard Library: std/postgres (ABI v1)
// Scalar contract facade matching src/stdlib/postgres.gs (no duplicated engine).
import std/binary

fn std_pg_header_words() -> int = 32;
fn std_pg_descriptor_words() -> int = 10;
fn std_pg_output_byte_start() -> int = 128;
fn std_pg_status_incomplete() -> int = 0;
fn std_pg_status_complete() -> int = 1;
fn std_pg_status_malformed() -> int = 2;

fn std_pg_arena_words(desc_count:int) -> int =
  std_pg_header_words() + std_max(0, desc_count) * std_pg_descriptor_words();
