import std/dotenv_strict
import std/msgpack

// Arena v2 expansion (909_dotenv_msgpack_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  dotenv_key_start_ok(a) + dotenv_key_char_ok(55) + std_msgpack_is_fixarray(b) + std_msgpack_is_never_used(193) + a + b;
