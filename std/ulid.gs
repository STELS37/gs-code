import std/math
import std/base32_crockford
// std/ulid.gs — ULID 128-bit lexicographically sortable identifier contract
// Pure GS module contract: reuses std/base32_crockford, 26 chars, first char '0'..'7'.
// Constants: ULID_LEN=26, ULID_TS_CHARS=10, ULID_RAND_CHARS=16
// Status: ULID_OK=0, ULID_ERR_LEN=-1, ULID_ERR_CHAR=-2, ULID_ERR_OVERFLOW=-3

fn ulid_first_char_ok(c:int) -> int =
  (c >= 48 && c <= 55) ? 1 : 0;

fn ulid_len_ok(n:int) -> int =
  n == 26 ? 1 : 0;
