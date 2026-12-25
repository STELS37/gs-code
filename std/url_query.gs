import std/math
import std/uri
// std/url_query.gs — strict application/x-www-form-urlencoded query validator
// Pure GS module contract: reuses std/uri, zero heap, bounded pairs & strict %XX.
// Constants: URLQ_MAX_LEN=8192, URLQ_MAX_PAIRS=256
// Status: URLQ_OK=0, URLQ_ERR_LEN=-1, URLQ_ERR_PERCENT=-2, URLQ_ERR_PAIRS=-3, URLQ_ERR_CTRL=-4

fn urlq_is_hex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102)) ? 1 : 0;

fn urlq_hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  ((c >= 65 && c <= 70) ? (c - 55) :
  ((c >= 97 && c <= 102) ? (c - 87) : -1));

fn urlq_len_ok(n:int) -> int =
  (n >= 0 && n <= 8192) ? 1 : 0;

fn urlq_pairs_ok(n:int) -> int =
  (n >= 0 && n <= 256) ? 1 : 0;
