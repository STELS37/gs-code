// Canonical GS Standard Library: std/pbkdf2 (ABI v1)
// Scalar contract facade matching src/stdlib/pbkdf2.gs (no duplicated engine).
import std/sha256

fn std_pbkdf2_header_words() -> int = 224;

fn std_pbkdf2_words(password_bytes:int, salt_bytes:int, out_len:int) -> int =
  let pw = ((std_max(0, password_bytes) + 3) / 4) in
  let sw = ((std_max(0, salt_bytes) + 3) / 4) in
  let ow = ((std_max(0, out_len) + 3) / 4) in
  std_pbkdf2_header_words() + pw + sw + ow;
