// std/ulid.gs — ULID 128-bit lexicographically sortable identifier contract (S1-native pure GS)
// 26 chars (10 ts + 16 rand), first char '0'..'7' (ASCII 48..55).

fn ulid_len() -> int = 26;
fn ulid_ts_chars() -> int = 10;
fn ulid_rand_chars() -> int = 16;

fn ulid_ok() -> int = 0;
fn ulid_err_len() -> int = -1;
fn ulid_err_char() -> int = -2;
fn ulid_err_overflow() -> int = -3;

fn ulid_first_char_ok(c: int) -> int =
  (c >= 48 && c <= 55) ? 1 : 0;

fn ulid_len_ok(n: int) -> int =
  (n == ulid_len()) ? 1 : 0;
