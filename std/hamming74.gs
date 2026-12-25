// std/hamming74.gs — Hamming(7,4) single-error-correcting code contract (S1-native pure GS)
// Encodes 4-bit nibble (0..15) -> 7-bit codeword (0..127).

fn hamming74_max_nibble() -> int = 15;
fn hamming74_max_code() -> int = 127;

fn hamming74_nibble_ok(n: int) -> int =
  (n >= 0 && n <= hamming74_max_nibble()) ? 1 : 0;

fn hamming74_code_ok(c: int) -> int =
  (c >= 0 && c <= hamming74_max_code()) ? 1 : 0;
