import std/math
// std/base58.gs — Bitcoin Base58 alphabet & validation contract
// Pure GS module contract: zero heap, omits '0', 'O', 'I', 'l'; preserves leading zeros as '1'.
// Constants: B58_MAX_IN=1024, B58_OK=0, B58_ERR_CHAR=-1, B58_ERR_BOUNDS=-2
// B58_ALPHABET="123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"

fn b58_forbidden_char(c:int) -> int =
  (c == 48 || c == 79 || c == 73 || c == 108) ? 1 : 0;

fn b58_len_ok(n:int) -> int =
  (n >= 0 && n <= 1024) ? 1 : 0;
