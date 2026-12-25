// Canonical GS Standard Library: std/toml_lite (ABI v1)
// Strict TOML subset parser contracts & byte-stream engine:
// dotted tables [a.b], key = value, basic/literal strings, signed ints, bools.
//
// Region ABI (>= 1024 i32 words; caller input placed at offsets >= 512):
//   s[0] : ok (1=valid, 0=error)
//   s[1] : err (0=ok, 1=format, 2=ctrl, 3=dup_key, 4=unclosed, 5=bad_region, 6=too_many_keys)
//   s[2] : table_count
//   s[3] : entry_count
//   s[4] : line_num (1-based)
//   s[5] : err_pos
//   s[6] : comment_lines
//   s[7] : last_val_type (0=none, 1=string, 2=int, 3=bool)
//   s[16..207] : up to 48 recorded (tbl_off, tbl_len, key_off, key_len) quads
//   s[208..223]: parser state scratch
import std/math
import std/char-class

fn std_toml_err_ok() -> int = 0;
fn std_toml_err_format() -> int = 1;
fn std_toml_err_ctrl() -> int = 2;
fn std_toml_err_dup_key() -> int = 3;
fn std_toml_err_unclosed() -> int = 4;

fn std_toml_is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn std_toml_is_bad_ctrl(b:int) -> int =
  (b == 0 || (b < 32 && b != 9 && b != 10 && b != 13) || b == 127) ? 1 : 0;
fn std_toml_is_key_char(b:int) -> int =
  ((b >= 65 && b <= 90) || (b >= 97 && b <= 122) || (b >= 48 && b <= 57) ||
   b == 95 || b == 45) ? 1 : 0;

fn std_toml_fail(s:ints, err:int, pos:int) -> ints =
  ints_set(ints_set(ints_set(s, 0, 0), 1, err), 5, pos);

fn std_toml_zero_step(s:ints, i:int) -> ints = ints_set(s, i, 0);

// Pure ints-threaded slice equality (writes result to s[218])
fn std_toml_eq_step(s:ints, i:int, off:int, a:int, b:int) -> ints =
  ints_get(s, 218, 0) == 0 ? s :
  ints_get(s, off + a + i, -1) == ints_get(s, off + b + i, -2) ? s : ints_set(s, 218, 0);

// Pure ints-threaded dup check (writes found flag to s[217])
fn std_toml_dup_step(s:ints, idx:int, off:int) -> ints =
  ints_get(s, 217, 0) == 1 ? s :
  let base = 16 + idx * 4 in
  let toff = ints_get(s, 209, 0) in
  let tlen = ints_get(s, 210, 0) in
  let koff = ints_get(s, 211, 0) in
  let klen = ints_get(s, 212, 0) in
  (ints_get(s, base + 1, 0) != tlen || ints_get(s, base + 3, 0) != klen) ? s :
  let s1 = iterate(std_toml_eq_step, tlen, ints_set(s, 218, 1), off, ints_get(s, base, 0), toff) in
  ints_get(s1, 218, 0) != 1 ? s1 :
  let s2 = iterate(std_toml_eq_step, klen, ints_set(s1, 218, 1), off, ints_get(s1, base + 2, 0), koff) in
  ints_get(s2, 218, 0) == 1 ? ints_set(s2, 217, 1) : s2;

fn std_toml_do_record(s:ints, n:int) -> ints =
  let base = 16 + n * 4 in
  let s1 = ints_set(ints_set(s, base, ints_get(s, 209, 0)), base + 1, ints_get(s, 210, 0)) in
  let s2 = ints_set(ints_set(s1, base + 2, ints_get(s1, 211, 0)), base + 3, ints_get(s1, 212, 0)) in
  ints_set(ints_set(s2, 3, n + 1), 208, 7);

fn std_toml_record_key(s:ints, off:int, pos:int) -> ints =
  let n = ints_get(s, 3, 0) in
  let s0 = ints_set(s, 217, 0) in
  let s1 = n > 0 ? iterate(std_toml_dup_step, n, s0, off) : s0 in
  let dup = ints_get(s1, 217, 0) in
  dup == 1 ? std_toml_fail(s1, 3, pos) :
  (n >= 48 ? std_toml_fail(s1, 6, pos) : std_toml_do_record(s1, n));

fn std_toml_check_bool(s:ints, off:int, vstart:int, vlen:int) -> int =
  let c0 = ints_get(s, off + vstart, 0) in
  let c1 = ints_get(s, off + vstart + 1, 0) in
  let c2 = ints_get(s, off + vstart + 2, 0) in
  let c3 = ints_get(s, off + vstart + 3, 0) in
  let c4 = ints_get(s, off + vstart + 4, 0) in
  (vlen == 4 && c0 == 116 && c1 == 114 && c2 == 117 && c3 == 101) ? 1 :
  ((vlen == 5 && c0 == 102 && c1 == 97 && c2 == 108 && c3 == 115 && c4 == 101) ? 1 : 0);

fn std_toml_step(s:ints, i:int, off:int) -> ints =
  ints_get(s, 1, 0) != 0 ? s :
  let b = ints_get(s, off + i, -1) in
  std_toml_is_bad_ctrl(b) == 1 ? std_toml_fail(s, 2, i) :
  let st = ints_get(s, 208, 0) in
  let line = ints_get(s, 4, 1) in
  b == 13 ? ints_set(s, 213, 1) :
  b == 10 ? (
    let sc = ints_set(s, 213, 0) in
    (st == 0 || st == 1 || st == 4 || st == 12) ?
      ints_set(ints_set(sc, 208, 0), 4, line + 1) :
    st == 13 ? (
      std_toml_check_bool(sc, off, ints_get(sc, 215, 0), ints_get(sc, 216, 0)) == 1 ?
        ints_set(ints_set(sc, 208, 0), 4, line + 1) : std_toml_fail(sc, 1, i)
    ) :
    (st == 2 || st == 3 || st == 8 || st == 9 || st == 10) ?
      std_toml_fail(sc, 4, i) :
    std_toml_fail(sc, 1, i)
  ) :
  ints_get(s, 213, 0) == 1 ? std_toml_fail(s, 2, i) :
  st == 1 ? s :
  st == 0 ? (
    std_toml_is_ws(b) == 1 ? s :
    b == 35 ? ints_set(ints_set(s, 208, 1), 6, ints_get(s, 6, 0) + 1) :
    b == 91 ? ints_set(ints_set(ints_set(s, 208, 2), 209, i + 1), 214, 0) :
    std_toml_is_key_char(b) == 1 ?
      ints_set(ints_set(ints_set(s, 208, 5), 211, i), 212, 1) :
    std_toml_fail(s, 1, i)
  ) :
  st == 2 ? (
    std_toml_is_key_char(b) == 1 ?
      ints_set(ints_set(s, 208, 3), 214, ints_get(s, 214, 0) + 1) :
    std_toml_fail(s, 1, i)
  ) :
  st == 3 ? (
    std_toml_is_key_char(b) == 1 ?
      ints_set(s, 214, ints_get(s, 214, 0) + 1) :
    b == 46 ?
      ints_set(ints_set(s, 208, 2), 214, ints_get(s, 214, 0) + 1) :
    b == 93 ?
      ints_set(ints_set(ints_set(s, 208, 4), 210, ints_get(s, 214, 0)), 2, ints_get(s, 2, 0) + 1) :
    std_toml_fail(s, 1, i)
  ) :
  st == 4 ? (
    std_toml_is_ws(b) == 1 ? s :
    b == 35 ? ints_set(ints_set(s, 208, 1), 6, ints_get(s, 6, 0) + 1) :
    std_toml_fail(s, 1, i)
  ) :
  st == 5 ? (
    std_toml_is_key_char(b) == 1 ?
      ints_set(s, 212, ints_get(s, 212, 0) + 1) :
    std_toml_is_ws(b) == 1 ? ints_set(s, 208, 6) :
    b == 61 ? std_toml_record_key(s, off, ints_get(s, 211, 0)) : std_toml_fail(s, 1, i)
  ) :
  st == 6 ? (
    std_toml_is_ws(b) == 1 ? s :
    b == 61 ? std_toml_record_key(s, off, ints_get(s, 211, 0)) : std_toml_fail(s, 1, i)
  ) :
  st == 7 ? (
    std_toml_is_ws(b) == 1 ? s :
    b == 34 ? ints_set(ints_set(s, 208, 8), 7, 1) :
    b == 39 ? ints_set(ints_set(s, 208, 10), 7, 1) :
    (b == 43 || b == 45) ? ints_set(ints_set(s, 208, 11), 7, 2) :
    std_cc_is_digit(b) == 1 ? ints_set(ints_set(s, 208, 12), 7, 2) :
    (b == 116 || b == 102) ?
      ints_set(ints_set(ints_set(ints_set(s, 208, 13), 7, 3), 215, i), 216, 1) :
    std_toml_fail(s, 1, i)
  ) :
  st == 8 ? (
    b == 34 ? ints_set(s, 208, 4) :
    b == 92 ? ints_set(s, 208, 9) : s
  ) :
  st == 9 ? (
    (b == 34 || b == 92 || b == 110 || b == 114 || b == 116) ? ints_set(s, 208, 8) :
      std_toml_fail(s, 1, i)
  ) :
  st == 10 ? (
    b == 39 ? ints_set(s, 208, 4) : s
  ) :
  st == 11 ? (
    std_cc_is_digit(b) == 1 ? ints_set(s, 208, 12) : std_toml_fail(s, 1, i)
  ) :
  st == 12 ? (
    std_cc_is_digit(b) == 1 ? s :
    std_toml_is_ws(b) == 1 ? ints_set(s, 208, 4) :
    b == 35 ? ints_set(ints_set(s, 208, 1), 6, ints_get(s, 6, 0) + 1) :
    std_toml_fail(s, 1, i)
  ) :
  st == 13 ? (
    std_toml_is_ws(b) == 1 ? (
      std_toml_check_bool(s, off, ints_get(s, 215, 0), ints_get(s, 216, 0)) == 1 ?
        ints_set(s, 208, 4) : std_toml_fail(s, 1, i)
    ) :
    b == 35 ? (
      std_toml_check_bool(s, off, ints_get(s, 215, 0), ints_get(s, 216, 0)) == 1 ?
        ints_set(ints_set(s, 208, 1), 6, ints_get(s, 6, 0) + 1) : std_toml_fail(s, 1, i)
    ) :
    (b >= 97 && b <= 122) ? ints_set(s, 216, ints_get(s, 216, 0) + 1) :
    std_toml_fail(s, 1, i)
  ) : std_toml_fail(s, 1, i);

fn std_toml_finalize(s:ints, off:int, len:int) -> ints =
  let st = ints_get(s, 208, 0) in
  ints_get(s, 213, 0) == 1 ? std_toml_fail(s, 2, len) :
  (st == 2 || st == 3 || st == 8 || st == 9 || st == 10) ? std_toml_fail(s, 4, len) :
  (st == 5 || st == 6 || st == 7 || st == 11) ? std_toml_fail(s, 1, len) :
  st == 13 ? (
    std_toml_check_bool(s, off, ints_get(s, 215, 0), ints_get(s, 216, 0)) == 1 ?
      ints_set(s, 0, 1) : std_toml_fail(s, 1, len)
  ) : ints_set(s, 0, 1);

fn std_toml_parse_run(s:ints, off:int, len:int) -> ints =
  (ints_len(s) < 512 || off < 512 || len < 0 || off + len > ints_len(s)) ? std_toml_fail(s, 5, 0) :
  let s0 = ints_set(iterate(std_toml_zero_step, 224, s), 4, 1) in
  let s1 = iterate(std_toml_step, len, s0, off) in
  ints_get(s1, 1, 0) != 0 ? s1 : std_toml_finalize(s1, off, len);

// Backwards-compatible ABI v1 classifier aliases (arena 226/249/280/283/284 + verify-std-imports).
fn std_toml_is_ctrl(b:int) -> int = std_toml_is_bad_ctrl(b);
fn std_toml_is_bare_key_char(b:int) -> int = std_toml_is_key_char(b);
