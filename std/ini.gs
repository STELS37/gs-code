// Canonical GS Standard Library: std/ini (ABI v1)
// Strict INI / systemd unit-file section + key=value parser contracts & byte-stream engine.
//
// Region ABI (>= 1024 i32 words; caller input placed at offsets >= 512):
//   s[0] : ok (1=valid, 0=error)
//   s[1] : err (0=ok, 1=format, 2=ctrl, 3=unclosed_section, 4=bad_region)
//   s[2] : section_count
//   s[3] : entry_count
//   s[4] : line_num (1-based)
//   s[5] : err_pos
//   s[6] : comment_lines
//   s[7] : blank_lines
//   s[16..23] : parser state scratch
import std/math
import std/char-class

fn std_ini_is_comment(b:int) -> int = (b == 35 || b == 59) ? 1 : 0;
fn std_ini_err_ok() -> int = 0;
fn std_ini_err_format() -> int = 1;
fn std_ini_err_ctrl() -> int = 2;
fn std_ini_err_unclosed_section() -> int = 3;

// ---- Byte-stream strict INI / systemd unit-file parser ----

fn std_ini_is_ws(b:int) -> int = (b == 32 || b == 9) ? 1 : 0;
fn std_ini_is_bad_ctrl(b:int) -> int =
  (b == 0 || (b < 32 && b != 9 && b != 10 && b != 13) || b == 127) ? 1 : 0;

fn std_ini_is_key_char(b:int) -> int =
  ((b >= 65 && b <= 90) || (b >= 97 && b <= 122) || (b >= 48 && b <= 57) ||
   b == 95 || b == 45 || b == 46) ? 1 : 0;

fn std_ini_fail(s:ints, err:int, pos:int) -> ints =
  ints_set(ints_set(ints_set(s, 0, 0), 1, err), 5, pos);

fn std_ini_zero_step(s:ints, i:int) -> ints = ints_set(s, i, 0);

// States in s[16]:
//   0 = line_start
//   1 = comment
//   2 = in_section (waiting for name char or ']')
//   3 = after_section (only ws allowed until EOL)
//   4 = in_key
//   5 = ws_after_key (must see '=' or ws)
//   6 = in_value (to EOL)
// Scratch: s[17]=sec_name_len, s[18]=saw_cr
fn std_ini_step(s:ints, i:int, off:int) -> ints =
  ints_get(s, 1, 0) != 0 ? s :
  let b = ints_get(s, off + i, -1) in
  std_ini_is_bad_ctrl(b) == 1 ? std_ini_fail(s, 2, i) :
  let st = ints_get(s, 16, 0) in
  let line = ints_get(s, 4, 1) in
  b == 13 ? ints_set(s, 18, 1) :
  b == 10 ? (
    let s_cr = ints_set(s, 18, 0) in
    st == 0 ? ints_set(ints_set(s_cr, 7, ints_get(s_cr, 7, 0) + 1), 4, line + 1) :
    st == 1 ? ints_set(ints_set(s_cr, 16, 0), 4, line + 1) :
    st == 2 ? std_ini_fail(s_cr, 3, i) :
    st == 3 ? ints_set(ints_set(s_cr, 16, 0), 4, line + 1) :
    st == 6 ? ints_set(ints_set(s_cr, 16, 0), 4, line + 1) :
    std_ini_fail(s_cr, 1, i)
  ) :
  ints_get(s, 18, 0) == 1 ? std_ini_fail(s, 2, i) :
  st == 1 ? s :
  st == 0 ? (
    std_ini_is_ws(b) == 1 ? s :
    std_ini_is_comment(b) == 1 ? ints_set(ints_set(s, 16, 1), 6, ints_get(s, 6, 0) + 1) :
    b == 91 ? ints_set(ints_set(s, 16, 2), 17, 0) :
    std_ini_is_key_char(b) == 1 ? ints_set(s, 16, 4) :
    std_ini_fail(s, 1, i)
  ) :
  st == 2 ? (
    b == 93 ? (
      ints_get(s, 17, 0) <= 0 ? std_ini_fail(s, 1, i) :
      ints_set(ints_set(s, 16, 3), 2, ints_get(s, 2, 0) + 1)
    ) :
    b == 91 ? std_ini_fail(s, 1, i) :
    ints_set(s, 17, ints_get(s, 17, 0) + 1)
  ) :
  st == 3 ? (
    std_ini_is_ws(b) == 1 ? s : std_ini_fail(s, 1, i)
  ) :
  st == 4 ? (
    std_ini_is_key_char(b) == 1 ? s :
    std_ini_is_ws(b) == 1 ? ints_set(s, 16, 5) :
    b == 61 ? ints_set(ints_set(s, 16, 6), 3, ints_get(s, 3, 0) + 1) :
    std_ini_fail(s, 1, i)
  ) :
  st == 5 ? (
    std_ini_is_ws(b) == 1 ? s :
    b == 61 ? ints_set(ints_set(s, 16, 6), 3, ints_get(s, 3, 0) + 1) :
    std_ini_fail(s, 1, i)
  ) :
  st == 6 ? s : std_ini_fail(s, 1, i);

fn std_ini_finalize(s:ints, len:int) -> ints =
  let st = ints_get(s, 16, 0) in
  ints_get(s, 18, 0) == 1 ? std_ini_fail(s, 2, len) :
  st == 2 ? std_ini_fail(s, 3, len) :
  (st == 4 || st == 5) ? std_ini_fail(s, 1, len) :
  ints_set(s, 0, 1);

fn std_ini_parse_run(s:ints, off:int, len:int) -> ints =
  (ints_len(s) < 512 || off < 512 || len < 0 || off + len > ints_len(s)) ? std_ini_fail(s, 4, 0) :
  let s0 = ints_set(iterate(std_ini_zero_step, 32, s), 4, 1) in
  let s1 = iterate(std_ini_step, len, s0, off) in
  ints_get(s1, 1, 0) != 0 ? s1 : std_ini_finalize(s1, len);
fn std_ini_is_ctrl(b:int) -> int =
  std_cc_is_ctrl(b);
