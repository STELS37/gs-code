// Canonical GS Standard Library: std/png-decode (ABI v1)
// Scalar contract facade matching src/stdlib/png-decode.gs (no duplicated engine).
import std/compression

fn std_png_dec_status_ok() -> int = 1;
fn std_png_dec_status_bad_sig() -> int = 2;

fn std_png_dec_workspace_words(scanline_words:int) -> int =
  std_compression_workspace_words() + std_max(0, scanline_words);
