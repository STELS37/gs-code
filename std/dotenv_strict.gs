// std/dotenv_strict.gs — Strict .env key=value line parser/validator contract (S1-native pure GS)
// POSIX identifier keys, max line 4096 bytes.

fn dotenv_max_line() -> int = 4096;

fn dotenv_key_start_ok(c: int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;

fn dotenv_key_char_ok(c: int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;
