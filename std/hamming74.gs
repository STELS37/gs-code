import std/math
// std/hamming74.gs — Hamming(7,4) single-error-correcting code contract
// Pure GS module contract: encodes 4-bit nibble -> 7-bit codeword, corrects any 1-bit flip.
// Constants: HAMMING74_OK=0, HAMMING74_ERR_RANGE=-1, HAMMING74_MAX_NIBBLE=15, HAMMING74_MAX_CODE=127

fn hamming74_nibble_ok(n:int) -> int =
  (n >= 0 && n <= 15) ? 1 : 0;

fn hamming74_code_ok(c:int) -> int =
  (c >= 0 && c <= 127) ? 1 : 0;
