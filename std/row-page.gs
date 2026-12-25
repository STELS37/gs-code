// Canonical GS Standard Library: std/row-page (ABI v1)
// Scalar contract facade matching src/selfhost/row-page.gs (no duplicated engine).
import std/storage

fn std_row_page_slots() -> int = 128;
fn std_row_page_word_bits() -> int = 32;
fn std_row_page_words() -> int = 4;

fn std_row_page_count(rows:int) -> int =
  let safe = std_max(0, rows) in
  safe == 0 ? 0 : ((safe + 127) / 128);
