// Canonical GS Standard Library: std/compression (ABI v1)
// Scalar contract facade matching src/stdlib/compression.gs (no duplicated engine).
import std/wire

fn std_compression_workspace_words() -> int = 2048;
fn std_compression_status_ok() -> int = 1;
fn std_compression_status_oom() -> int = 3;

fn std_compression_fits(words:int) -> int =
  words >= std_compression_workspace_words() ? 1 : 0;
