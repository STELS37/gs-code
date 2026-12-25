import std/math
// std/base32_crockford.gs — Douglas Crockford Base32 encoding contract
// Pure GS module contract: zero heap, normalizes O/o->0, I/i/L/l->1, rejects U/u.
// Constants: B32C_OK=0, B32C_ERR_CHAR=-1, B32C_ERR_BOUNDS=-2, B32C_MAX_IN=4096
// B32C_ALPHABET="0123456789ABCDEFGHJKMNPQRSTVWXYZ"

// Returns 0..31 for valid Crockford Base32 char (after normalization), or -1 on invalid / U/u.
fn b32c_char_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  ((c == 79 || c == 111) ? 0 :
  ((c == 73 || c == 105 || c == 76 || c == 108) ? 1 :
  ((c == 85 || c == 117) ? -1 :
  ((c >= 65 && c <= 72) ? (c - 55) :
  ((c >= 97 && c <= 104) ? (c - 87) :
  ((c >= 74 && c <= 75) ? (c - 56) :
  ((c >= 106 && c <= 107) ? (c - 88) :
  ((c >= 77 && c <= 78) ? (c - 57) :
  ((c >= 109 && c <= 110) ? (c - 89) :
  ((c >= 80 && c <= 84) ? (c - 58) :
  ((c >= 112 && c <= 116) ? (c - 90) :
  ((c >= 86 && c <= 90) ? (c - 59) :
  ((c >= 118 && c <= 122) ? (c - 91) : -1)))))))))))));

fn b32c_encoded_len(in_len:int) -> int =
  (in_len < 0 || in_len > 4096) ? -2 : ((in_len * 8 + 4) / 5);
