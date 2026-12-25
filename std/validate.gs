// Canonical GS Standard Library: std/validate (ABI v1)
// Zero-libc SHA-256 hex, hex32 prefix, strict u64 decimal digits,
// positive integer rules, slug, and enum validation primitives + byte-stream engines.
//
// Region ABI (>= 128 i32 words; caller input placed at offsets >= 64):
//   s[0] : ok (1=valid, 0=error)
//   s[1] : err (0=ok, 1=bad_len, 2=bad_char, 3=overflow, 4=bad_region, 5=leading_zero)
//   s[2] : value_lo (lower 32 bits of parsed u64)
//   s[3] : value_hi (upper 32 bits of parsed u64)
//   s[4] : pos (error byte offset or input len on ok)
import std/math
import std/char-class

fn std_val_is_hex_any(ch:int) -> int =
  (ch >= 48 && ch <= 57) || (ch >= 97 && ch <= 102) || (ch >= 65 && ch <= 70) ? 1 : 0;

fn std_val_is_sha256_len(len:int) -> int =
  len == 64 ? 1 : 0;

fn std_val_is_hex32_prefix_len(len:int) -> int =
  len >= 32 ? 1 : 0;

fn std_val_is_u64_len_ok(len:int) -> int =
  len > 0 && len <= 20 ? 1 : 0;

fn std_val_u64_step_ok(acc:int, digit:int, max_div10:int, max_mod10:int) -> int =
  digit < 0 || digit > 9 ? 0 :
  (acc < 0 ? 0 : (acc < max_div10 ? 1 : (acc == max_div10 && digit <= max_mod10 ? 1 : 0)));

fn std_val_is_pos_int_head(ch:int, len:int) -> int =
  len > 0 && ch >= 49 && ch <= 57 ? 1 : 0;

fn std_val_is_slug_char(ch:int) -> int =
  (ch >= 97 && ch <= 122) || (ch >= 48 && ch <= 57) || ch == 45 ? 1 : 0;

fn std_val_eq_enum3(v:int, a:int, b:int, c:int) -> int =
  v == a || v == b || v == c ? 1 : 0;

// ---- Byte-stream validation engines ----

fn std_val_fail(s:ints, err:int, pos:int) -> ints =
  ints_set(ints_set(ints_set(s, 0, 0), 1, err), 4, pos);

fn std_val_init(s:ints) -> ints =
  let a = ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 0), 1, 0), 2, 0), 3, 0), 4, 0) in
  ints_set(ints_set(ints_set(ints_set(ints_set(a, 5, 0), 6, 0), 7, 0), 8, 0), 9, 0);

fn std_val_ok_end(s:ints, len:int) -> ints =
  ints_set(ints_set(ints_set(s, 0, 1), 1, 0), 4, len);

fn std_val_hex_step(s:ints, i:int, off:int) -> ints =
  ints_get(s, 1, 0) != 0 ? s :
  std_val_is_hex_any(ints_get(s, off + i, -1)) == 1 ? s : std_val_fail(s, 2, i);

fn std_val_sha256_hex_run(s:ints, off:int, len:int) -> ints =
  (ints_len(s) < 64 || off < 64 || len < 0 || off + len > ints_len(s)) ? std_val_fail(s, 4, 0) :
  std_val_is_sha256_len(len) != 1 ? std_val_fail(s, 1, len) :
  let s1 = iterate(std_val_hex_step, len, std_val_init(s), off) in
  ints_get(s1, 1, 0) != 0 ? s1 : std_val_ok_end(s1, len);

fn std_val_hex32_prefix_run(s:ints, off:int, len:int) -> ints =
  (ints_len(s) < 64 || off < 64 || len < 0 || off + len > ints_len(s)) ? std_val_fail(s, 4, 0) :
  std_val_is_hex32_prefix_len(len) != 1 ? std_val_fail(s, 1, len) :
  let s1 = iterate(std_val_hex_step, len, std_val_init(s), off) in
  ints_get(s1, 1, 0) != 0 ? s1 : std_val_ok_end(s1, len);

// UINT64_MAX = "18446744073709551615"
fn std_val_u64_max_digit(i:int) -> int =
  i == 0 ? 1 : (i == 1 ? 8 : (i == 2 ? 4 : (i == 3 ? 4 : (i == 4 ? 6 :
  (i == 5 ? 7 : (i == 6 ? 4 : (i == 7 ? 4 : (i == 8 ? 0 : (i == 9 ? 7 :
  (i == 10 ? 3 : (i == 11 ? 7 : (i == 12 ? 0 : (i == 13 ? 9 : (i == 14 ? 5 :
  (i == 15 ? 5 : (i == 16 ? 1 : (i == 17 ? 6 : (i == 18 ? 1 : 5))))))))))))))))));

// s[5] tracks cmp state against UINT64_MAX: 0=equal so far, 1=strictly less
// s[6..9] store 4 x 16-bit limbs (a0..a3), each 0..65535 (max mul10 = 655359)
fn std_val_u64_step(s:ints, i:int, off:int, len:int) -> ints =
  ints_get(s, 1, 0) != 0 ? s :
  let ch = ints_get(s, off + i, -1) in
  (ch < 48 || ch > 57) ? std_val_fail(s, 2, i) :
  let d = ch - 48 in
  let cmp = ints_get(s, 5, 0) in
  let md = std_val_u64_max_digit(i) in
  (len == 20 && cmp == 0 && d > md) ? std_val_fail(s, 3, i) :
  let cmp2 = (len == 20 && cmp == 0 && d < md) ? 1 : cmp in
  let m0 = ints_get(s, 6, 0) * 10 + d in
  let c0 = m0 / 65536 in
  let a0 = m0 % 65536 in
  let m1 = ints_get(s, 7, 0) * 10 + c0 in
  let c1 = m1 / 65536 in
  let a1 = m1 % 65536 in
  let m2 = ints_get(s, 8, 0) * 10 + c1 in
  let c2 = m2 / 65536 in
  let a2 = m2 % 65536 in
  let m3 = ints_get(s, 9, 0) * 10 + c2 in
  let a3 = m3 % 65536 in
  let s1 = ints_set(ints_set(ints_set(ints_set(s, 6, a0), 7, a1), 8, a2), 9, a3) in
  ints_set(s1, 5, cmp2);

fn std_val_pack16_i32(lo16:int, hi16:int) -> int =
  hi16 >= 32768 ? (lo16 + (hi16 - 65536) * 65536) : (lo16 + hi16 * 65536);

fn std_val_u64_pack(s:ints, len:int) -> ints =
  let lo = std_val_pack16_i32(ints_get(s, 6, 0), ints_get(s, 7, 0)) in
  let hi = std_val_pack16_i32(ints_get(s, 8, 0), ints_get(s, 9, 0)) in
  std_val_ok_end(ints_set(ints_set(s, 2, lo), 3, hi), len);

fn std_val_u64_run(s:ints, off:int, len:int) -> ints =
  (ints_len(s) < 64 || off < 64 || len < 0 || off + len > ints_len(s)) ? std_val_fail(s, 4, 0) :
  len <= 0 ? std_val_fail(s, 1, 0) :
  len > 20 ? std_val_fail(s, 3, 20) :
  (len > 1 && ints_get(s, off, -1) == 48) ? std_val_fail(s, 5, 0) :
  let s1 = iterate(std_val_u64_step, len, std_val_init(s), off, len) in
  ints_get(s1, 1, 0) != 0 ? s1 : std_val_u64_pack(s1, len);

fn std_val_pos_int_run(s:ints, off:int, len:int) -> ints =
  (ints_len(s) < 64 || off < 64 || len < 0 || off + len > ints_len(s)) ? std_val_fail(s, 4, 0) :
  len <= 0 ? std_val_fail(s, 1, 0) :
  std_val_is_pos_int_head(ints_get(s, off, -1), len) != 1 ? std_val_fail(s, 5, 0) :
  std_val_u64_run(s, off, len);

fn std_val_slug_step(s:ints, i:int, off:int, len:int) -> ints =
  ints_get(s, 1, 0) != 0 ? s :
  let ch = ints_get(s, off + i, -1) in
  std_val_is_slug_char(ch) != 1 ? std_val_fail(s, 2, i) :
  (ch == 45 && (i == 0 || i == len - 1)) ? std_val_fail(s, 2, i) :
  (ch == 45 && ints_get(s, off + i - 1, 0) == 45) ? std_val_fail(s, 2, i) : s;

fn std_val_slug_run(s:ints, off:int, len:int) -> ints =
  (ints_len(s) < 64 || off < 64 || len < 0 || off + len > ints_len(s)) ? std_val_fail(s, 4, 0) :
  len <= 0 ? std_val_fail(s, 1, 0) :
  let s1 = iterate(std_val_slug_step, len, std_val_init(s), off, len) in
  ints_get(s1, 1, 0) != 0 ? s1 : std_val_ok_end(s1, len);

fn std_val_is_dec_digit(ch:int) -> int =
  std_cc_is_digit(ch);
