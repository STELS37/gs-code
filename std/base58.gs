// std/base58.gs — Bitcoin Base58 alphabet & validation contract (S1-native pure GS)
// Omits '0' (48), 'O' (79), 'I' (73), 'l' (108); max input 1024 bytes.

fn b58_max_in() -> int = 1024;

fn b58_forbidden_char(c: int) -> int =
  (c == 48 || c == 79 || c == 73 || c == 108) ? 1 : 0;

fn b58_len_ok(n: int) -> int =
  (n >= 0 && n <= b58_max_in()) ? 1 : 0;
