import std/math
// std/dotenv_strict.gs — Strict .env key=value line parser/validator contract
// Pure GS module contract: zero heap, POSIX identifier keys, rejects NUL/control & unclosed quotes.
// Status: DOTENV_OK=0, DOTENV_ERR_KEY=-1, DOTENV_ERR_EQ=-2, DOTENV_ERR_QUOTE=-3, DOTENV_ERR_CTRL=-4, DOTENV_ERR_LEN=-5, DOTENV_MAX_LINE=4096

fn dotenv_key_start_ok(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;

fn dotenv_key_char_ok(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;
