// Canonical GS Standard Library: std/kv (ABI v1)
// Strict KEY=VAL / dotenv line parser contracts & byte-stream engine
// (rejects ctrl, NUL, unclosed quotes, unknown escapes, duplicate keys).
//
// Region ABI (>= 1024 i32 words; caller input placed at offsets >= 512):
//   s[0]  : ok (1=valid, 0=error)
//   s[1]  : err (0=ok, 1=format, 2=ctrl, 3=unclosed_quote, 4=dup_key, 5=bad_region, 6=too_many_keys)
//   s[2]  : pair_count
//   s[3]  : line_num (1-based)
//   s[4]  : err_pos
//   s[5]  : comment_lines
//   s[6]  : blank_lines
//   s[7]  : last_val_quoted (0=unquoted, 1=single, 2=double)
//   s[16..143] : up to 64 recorded (key_off, key_len) pairs for exact dup-key detection
//   s[144..152]: parser state scratch
import std/math
import std/char-class

fn std_kv_is_key_head(b:int) -> int =
  ((b >= 65 && b <= 90) || (b >= 97 && b <= 122) || b == 95) ? 1 : 0;
fn std_kv_is_key_char(b:int) -> int =
  (std_kv_is_key_head(b) == 1 || (b >= 48 && b <= 57)) ? 1 : 0;
fn std_kv_err_ok() -> int = 0;
fn std_kv_err_format() -> int = 1;
fn std_kv_err_ctrl() -> int = 2;
fn std_kv_err_unclosed_quote() -> int = 3;
fn std_kv_err_dup_key() -> int = 4;

fn std_kv_is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn std_kv_is_bad_ctrl(b:int) -> int =
  (b == 0 || (b < 32 && b != 9 && b != 10 && b != 13) || b == 127) ? 1 : 0;

fn std_kv_fail(s:ints, err:int, pos:int) -> ints =
  ints_set(ints_set(ints_set(s, 0, 0), 1, err), 4, pos);

fn std_kv_zero_step(s:ints, i:int) -> ints = ints_set(s, i, 0);

// Pure ints-threaded slice equality (writes result to s[149])
fn std_kv_eq_step(s:ints, i:int, off:int, a:int, b:int) -> ints =
  ints_get(s, 149, 0) == 0 ? s :
  ints_get(s, off + a + i, -1) == ints_get(s, off + b + i, -2) ? s : ints_set(s, 149, 0);

// Pure ints-threaded dup check (writes found flag to s[148])
fn std_kv_dup_step(s:ints, idx:int, off:int, kstart:int, klen:int) -> ints =
  ints_get(s, 148, 0) == 1 ? s :
  let a = ints_get(s, 16 + idx * 2, 0) in
  let la = ints_get(s, 16 + idx * 2 + 1, 0) in
  la != klen ? s :
  let s1 = iterate(std_kv_eq_step, klen, ints_set(s, 149, 1), off, a, kstart) in
  ints_get(s1, 149, 0) == 1 ? ints_set(s1, 148, 1) : s1;

fn std_kv_do_record(s:ints, n:int, kstart:int, klen:int) -> ints =
  let s1 = ints_set(ints_set(s, 16 + n * 2, kstart), 16 + n * 2 + 1, klen) in
  ints_set(ints_set(s1, 2, n + 1), 144, 3);

fn std_kv_record_key(s:ints, off:int, kstart:int, klen:int, pos:int) -> ints =
  let n = ints_get(s, 2, 0) in
  let s0 = ints_set(s, 148, 0) in
  let s1 = n > 0 ? iterate(std_kv_dup_step, n, s0, off, kstart, klen) : s0 in
  let dup = ints_get(s1, 148, 0) in
  dup == 1 ? std_kv_fail(s1, 4, pos) :
  (n >= 64 ? std_kv_fail(s1, 6, pos) : std_kv_do_record(s1, n, kstart, klen));

fn std_kv_step(s:ints, i:int, off:int) -> ints =
  ints_get(s, 1, 0) != 0 ? s :
  let b = ints_get(s, off + i, -1) in
  std_kv_is_bad_ctrl(b) == 1 ? std_kv_fail(s, 2, i) :
  let st = ints_get(s, 144, 0) in
  let line = ints_get(s, 3, 1) in
  b == 13 ? ints_set(s, 147, 1) :
  b == 10 ? (
    let s_cr = ints_set(s, 147, 0) in
    st == 0 ? ints_set(ints_set(s_cr, 6, ints_get(s_cr, 6, 0) + 1), 3, line + 1) :
    st == 1 ? ints_set(ints_set(s_cr, 144, 0), 3, line + 1) :
    st == 2 ? std_kv_fail(s_cr, 1, i) :
    st == 3 ? ints_set(ints_set(ints_set(s_cr, 144, 0), 7, 0), 3, line + 1) :
    st == 4 ? ints_set(ints_set(s_cr, 144, 0), 3, line + 1) :
    st == 8 ? ints_set(ints_set(s_cr, 144, 0), 3, line + 1) :
    std_kv_fail(s_cr, 3, i)
  ) :
  ints_get(s, 147, 0) == 1 ? std_kv_fail(s, 2, i) :
  st == 1 ? s :
  st == 0 ? (
    std_kv_is_ws(b) == 1 ? s :
    b == 35 ? ints_set(ints_set(s, 144, 1), 5, ints_get(s, 5, 0) + 1) :
    std_kv_is_key_head(b) == 1 ?
      ints_set(ints_set(ints_set(s, 144, 2), 145, i), 146, 1) :
    std_kv_fail(s, 1, i)
  ) :
  st == 2 ? (
    std_kv_is_key_char(b) == 1 ? ints_set(s, 146, ints_get(s, 146, 0) + 1) :
    b == 61 ?
      std_kv_record_key(s, off, ints_get(s, 145, 0), ints_get(s, 146, 0), ints_get(s, 145, 0)) :
    std_kv_fail(s, 1, i)
  ) :
  st == 3 ? (
    b == 39 ? ints_set(ints_set(s, 144, 5), 7, 1) :
    b == 34 ? ints_set(ints_set(s, 144, 6), 7, 2) :
    ints_set(ints_set(s, 144, 4), 7, 0)
  ) :
  st == 4 ? s :
  st == 5 ? (b == 39 ? ints_set(s, 144, 8) : s) :
  st == 6 ? (
    b == 34 ? ints_set(s, 144, 8) :
    b == 92 ? ints_set(s, 144, 7) : s
  ) :
  st == 7 ? (
    (b == 34 || b == 92 || b == 110 || b == 114 || b == 116) ? ints_set(s, 144, 6) :
      std_kv_fail(s, 1, i)
  ) :
  st == 8 ? (
    std_kv_is_ws(b) == 1 ? s :
    b == 35 ? ints_set(s, 144, 1) :
    std_kv_fail(s, 1, i)
  ) : std_kv_fail(s, 1, i);

fn std_kv_finalize(s:ints, len:int) -> ints =
  let st = ints_get(s, 144, 0) in
  ints_get(s, 147, 0) == 1 ? std_kv_fail(s, 2, len) :
  (st == 5 || st == 6 || st == 7) ? std_kv_fail(s, 3, len) :
  st == 2 ? std_kv_fail(s, 1, len) :
  ints_set(s, 0, 1);

fn std_kv_parse_run(s:ints, off:int, len:int) -> ints =
  (ints_len(s) < 512 || off < 512 || len < 0 || off + len > ints_len(s)) ? std_kv_fail(s, 5, 0) :
  let s0 = ints_set(iterate(std_kv_zero_step, 160, s), 3, 1) in
  let s1 = iterate(std_kv_step, len, s0, off) in
  ints_get(s1, 1, 0) != 0 ? s1 : std_kv_finalize(s1, len);
fn std_kv_is_ctrl(b:int) -> int =
  std_cc_is_ctrl(b);
