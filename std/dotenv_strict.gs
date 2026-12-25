# std/dotenv_strict.gs — Strict .env key=value line parser/validator contract
# Pure GS module contract: zero heap, POSIX identifier keys, rejects NUL/control & unclosed quotes.

use "std/math"

const DOTENV_OK          = 0
const DOTENV_ERR_KEY     = -1
const DOTENV_ERR_EQ      = -2
const DOTENV_ERR_QUOTE   = -3
const DOTENV_ERR_CTRL    = -4
const DOTENV_ERR_LEN     = -5
const DOTENV_MAX_LINE    = 4096

fn dotenv_key_start_ok(c) {
    if (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95 {
        return 1
    }
    return 0
}

fn dotenv_key_char_ok(c) {
    if (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 95 {
        return 1
    }
    return 0
}
