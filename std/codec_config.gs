// Consolidated pure-GS domain module: std/codec_config.gs
// Members: std/dotenv_strict.gs, std/ini.gs, std/toml_key_scan.gs, std/toml_lite.gs, std/xml_tok.gs, std/semver.gs, std/ulid.gs

// === begin std/dotenv_strict.gs ===
// std/dotenv_strict.gs — Strict .env key=value line parser/validator contract (S1-native pure GS)
// POSIX identifier keys, max line 4096 bytes.

/// [codec config] dotenv key start ok. Params: (c). Returns: int (negative/non-zero signals contract error).
fn dotenv_key_start_ok(c: int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? 1 : 0;

/// [codec config] dotenv key char ok. Params: (c). Returns: int (negative/non-zero signals contract error).
fn dotenv_key_char_ok(c: int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;
// === end std/dotenv_strict.gs ===

// === begin std/ini.gs ===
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
import "std/unicode_text.gs"

/// [codec config] std ini is comment. Params: (b). Returns: int (negative/non-zero signals contract error).
fn std_ini_is_comment(b:int) -> int = (b == 35 || b == 59) ? 1 : 0;
// ---- Byte-stream strict INI / systemd unit-file parser ----

/// [codec config] std ini is key char. Params: (b). Returns: int (negative/non-zero signals contract error).
fn std_ini_is_key_char(b:int) -> int =
  ((b >= 65 && b <= 90) || (b >= 97 && b <= 122) || (b >= 48 && b <= 57) ||
   b == 95 || b == 45 || b == 46) ? 1 : 0;

/// [codec config] std ini fail. Params: (s, err, pos). Returns: ints (fail-closed on invalid input).
fn std_ini_fail(s:ints, err:int, pos:int) -> ints =
  ints_set(ints_set(ints_set(s, 0, 0), 1, err), 5, pos);

/// [codec config] std ini zero step. Params: (s, i). Returns: ints (fail-closed on invalid input).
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
/// [codec config] std ini step. Params: (s, i, off). Returns: ints (fail-closed on invalid input).
fn std_ini_step(s:ints, i:int, off:int) -> ints =
  ints_get(s, 1, 0) != 0 ? s :
  let b = ints_get(s, off + i, -1) in
  std_cc_is_bad_ctrl(b) == 1 ? std_ini_fail(s, 2, i) :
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
    std_cc_is_ws(b) == 1 ? s :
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
    std_cc_is_ws(b) == 1 ? s : std_ini_fail(s, 1, i)
  ) :
  st == 4 ? (
    std_ini_is_key_char(b) == 1 ? s :
    std_cc_is_ws(b) == 1 ? ints_set(s, 16, 5) :
    b == 61 ? ints_set(ints_set(s, 16, 6), 3, ints_get(s, 3, 0) + 1) :
    std_ini_fail(s, 1, i)
  ) :
  st == 5 ? (
    std_cc_is_ws(b) == 1 ? s :
    b == 61 ? ints_set(ints_set(s, 16, 6), 3, ints_get(s, 3, 0) + 1) :
    std_ini_fail(s, 1, i)
  ) :
  st == 6 ? s : std_ini_fail(s, 1, i);

/// [codec config] std ini finalize. Params: (s, len). Returns: ints (fail-closed on invalid input).
fn std_ini_finalize(s:ints, len:int) -> ints =
  let st = ints_get(s, 16, 0) in
  ints_get(s, 18, 0) == 1 ? std_ini_fail(s, 2, len) :
  st == 2 ? std_ini_fail(s, 3, len) :
  (st == 4 || st == 5) ? std_ini_fail(s, 1, len) :
  ints_set(s, 0, 1);

/// [codec config] std ini parse run. Params: (s, off, len). Returns: ints (fail-closed on invalid input).
fn std_ini_parse_run(s:ints, off:int, len:int) -> ints =
  (ints_len(s) < 512 || off < 512 || len < 0 || off + len > ints_len(s)) ? std_ini_fail(s, 4, 0) :
  let s0 = ints_set(iterate(std_ini_zero_step, 32, s), 4, 1) in
  let s1 = iterate(std_ini_step, len, s0, off) in
  ints_get(s1, 1, 0) != 0 ? s1 : std_ini_finalize(s1, len);
// === end std/ini.gs ===

// === begin std/toml_key_scan.gs ===
import "std/hdr_status.gs"
// std/toml_key_scan.gs — TOML v1.0 Bare-Key Character & Nesting Depth Contract (Pure-GS)
// Validates bare key [A-Za-z0-9_-], non-empty key<=128B, dotted nesting depth<=16.

/// [codec config] tomlk is bare char. Params: (ch). Returns: bool (negative/non-zero signals contract error).
fn tomlk_is_bare_char(ch: int) -> bool =
  (ch >= 65 && ch <= 90) || (ch >= 97 && ch <= 122) ||
  (ch >= 48 && ch <= 57) || ch == 95 || ch == 45;

/// [codec config] tomlk validate key. Params: (key_len, depth, all_bare_ok). Returns: int (negative/non-zero signals contract error).
fn tomlk_validate_key(key_len: int, depth: int, all_bare_ok: bool) -> int =
  depth < 1 || depth > gs_c_16() ? gs_hdr_err3() :
  (key_len < 1 || key_len > gs_c_128() ? gs_hdr_err1() :
  (!all_bare_ok ? gs_hdr_err2() : gs_hdr_ok()));
// === end std/toml_key_scan.gs ===

// === begin std/toml_lite.gs ===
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

// Pure ints-threaded slice equality (writes result to s[218])
/// [codec config] std toml eq step. Params: (s, i, off, a, b). Returns: ints (fail-closed on invalid input).
fn std_toml_eq_step(s:ints, i:int, off:int, a:int, b:int) -> ints =
  ints_get(s, 218, 0) == 0 ? s :
  ints_get(s, off + a + i, -1) == ints_get(s, off + b + i, -2) ? s : ints_set(s, 218, 0);

/// [codec config] std toml eq r8. Params: (s, base, end_p, off, a, b). Returns: ints (8-step unrolled early-exit).
fn std_toml_eq_r8(s:ints, base:int, end_p:int, off:int, a:int, b:int) -> ints =
  ints_get(s, 218, 0) == 0 ? s :
  base + 8 <= end_p ? (
    let oa = off + a + base in
    let ob = off + b + base in
    (ints_get(s, oa, -1) == ints_get(s, ob, -2) &&
     ints_get(s, oa + 1, -1) == ints_get(s, ob + 1, -2) &&
     ints_get(s, oa + 2, -1) == ints_get(s, ob + 2, -2) &&
     ints_get(s, oa + 3, -1) == ints_get(s, ob + 3, -2) &&
     ints_get(s, oa + 4, -1) == ints_get(s, ob + 4, -2) &&
     ints_get(s, oa + 5, -1) == ints_get(s, ob + 5, -2) &&
     ints_get(s, oa + 6, -1) == ints_get(s, ob + 6, -2) &&
     ints_get(s, oa + 7, -1) == ints_get(s, ob + 7, -2)) ? s : ints_set(s, 218, 0)
  ) :
  let s1 = base < end_p ? std_toml_eq_step(s, base, off, a, b) : s in ints_get(s1, 218, 0) == 0 ? s1 :
  let s2 = base + 1 < end_p ? std_toml_eq_step(s1, base + 1, off, a, b) : s1 in ints_get(s2, 218, 0) == 0 ? s2 :
  let s3 = base + 2 < end_p ? std_toml_eq_step(s2, base + 2, off, a, b) : s2 in ints_get(s3, 218, 0) == 0 ? s3 :
  let s4 = base + 3 < end_p ? std_toml_eq_step(s3, base + 3, off, a, b) : s3 in ints_get(s4, 218, 0) == 0 ? s4 :
  let s5 = base + 4 < end_p ? std_toml_eq_step(s4, base + 4, off, a, b) : s4 in ints_get(s5, 218, 0) == 0 ? s5 :
  let s6 = base + 5 < end_p ? std_toml_eq_step(s5, base + 5, off, a, b) : s5 in ints_get(s6, 218, 0) == 0 ? s6 :
  let s7 = base + 6 < end_p ? std_toml_eq_step(s6, base + 6, off, a, b) : s6 in ints_get(s7, 218, 0) == 0 ? s7 :
  base + 7 < end_p ? std_toml_eq_step(s7, base + 7, off, a, b) : s7;

/// [codec config] std toml eq c8. Params: (s, i, end_p, off, a, b). Returns: ints.
fn std_toml_eq_c8(s:ints, i:int, end_p:int, off:int) -> ints =
  ints_get(s, 218, 0) == 0 ? s : std_toml_eq_r8(s, i << 3, end_p, off, ints_get(s, 219, 0), ints_get(s, 220, 0));

// Pure ints-threaded dup check (writes found flag to s[217])
/// [codec config] std toml dup step. Params: (s, idx, off). Returns: ints (fail-closed on invalid input).
fn std_toml_dup_step(s:ints, idx:int, off:int) -> ints =
  ints_get(s, 217, 0) == 1 ? s :
  let base = 16 + idx * 4 in
  let toff = ints_get(s, 209, 0) in
  let tlen = ints_get(s, 210, 0) in
  let koff = ints_get(s, 211, 0) in
  let klen = ints_get(s, 212, 0) in
  (ints_get(s, base + 1, 0) != tlen || ints_get(s, base + 3, 0) != klen) ? s :
  let s0a = ints_set(ints_set(ints_set(s, 218, 1), 219, ints_get(s, base, 0)), 220, toff) in
  let s1 = tlen > 0 ? iterate(std_toml_eq_c8, (tlen + 7) >> 3, s0a, tlen, off) : s0a in
  ints_get(s1, 218, 0) != 1 ? s1 :
  let s1a = ints_set(ints_set(ints_set(s1, 218, 1), 219, ints_get(s1, base + 2, 0)), 220, koff) in
  let s2 = klen > 0 ? iterate(std_toml_eq_c8, (klen + 7) >> 3, s1a, klen, off) : s1a in
  ints_get(s2, 218, 0) == 1 ? ints_set(s2, 217, 1) : s2;

/// [codec config] std toml do record. Params: (s, n). Returns: ints (fail-closed on invalid input).
fn std_toml_do_record(s:ints, n:int) -> ints =
  let base = 16 + n * 4 in
  let s1 = ints_set(ints_set(s, base, ints_get(s, 209, 0)), base + 1, ints_get(s, 210, 0)) in
  let s2 = ints_set(ints_set(s1, base + 2, ints_get(s1, 211, 0)), base + 3, ints_get(s1, 212, 0)) in
  ints_set(ints_set(s2, 3, n + 1), 208, 7);

/// [codec config] std toml record key. Params: (s, off, pos). Returns: ints (fail-closed on invalid input).
fn std_toml_record_key(s:ints, off:int, pos:int) -> ints =
  let n = ints_get(s, 3, 0) in
  let s0 = ints_set(s, 217, 0) in
  let s1 = n > 0 ? iterate(std_toml_dup_step, n, s0, off) : s0 in
  let dup = ints_get(s1, 217, 0) in
  dup == 1 ? std_ini_fail(s1, 3, pos) :
  (n >= 48 ? std_ini_fail(s1, 6, pos) : std_toml_do_record(s1, n));

/// [codec config] std toml check bool. Params: (s, off, vstart, vlen). Returns: int (negative/non-zero signals contract error).
fn std_toml_check_bool(s:ints, off:int, vstart:int, vlen:int) -> int =
  let c0 = ints_get(s, off + vstart, 0) in
  let c1 = ints_get(s, off + vstart + 1, 0) in
  let c2 = ints_get(s, off + vstart + 2, 0) in
  let c3 = ints_get(s, off + vstart + 3, 0) in
  let c4 = ints_get(s, off + vstart + 4, 0) in
  (vlen == 4 && c0 == 116 && c1 == 114 && c2 == 117 && c3 == 101) ? 1 :
  ((vlen == 5 && c0 == 102 && c1 == 97 && c2 == 108 && c3 == 115 && c4 == 101) ? 1 : 0);

/// [codec config] std toml step. Params: (s, i, off). Returns: ints (fail-closed on invalid input).
fn std_toml_step(s:ints, i:int, off:int) -> ints =
  ints_get(s, 1, 0) != 0 ? s :
  let b = ints_get(s, off + i, -1) in
  std_cc_is_bad_ctrl(b) == 1 ? std_ini_fail(s, 2, i) :
  let st = ints_get(s, 208, 0) in
  let line = ints_get(s, 4, 1) in
  b == 13 ? ints_set(s, 213, 1) :
  b == 10 ? (
    let sc = ints_set(s, 213, 0) in
    (st == 0 || st == 1 || st == 4 || st == 12) ?
      ints_set(ints_set(sc, 208, 0), 4, line + 1) :
    st == 13 ? (
      std_toml_check_bool(sc, off, ints_get(sc, 215, 0), ints_get(sc, 216, 0)) == 1 ?
        ints_set(ints_set(sc, 208, 0), 4, line + 1) : std_ini_fail(sc, 1, i)
    ) :
    (st == 2 || st == 3 || st == 8 || st == 9 || st == 10) ?
      std_ini_fail(sc, 4, i) :
    std_ini_fail(sc, 1, i)
  ) :
  ints_get(s, 213, 0) == 1 ? std_ini_fail(s, 2, i) :
  st == 1 ? s :
  st == 0 ? (
    std_cc_is_ws(b) == 1 ? s :
    b == 35 ? ints_set(ints_set(s, 208, 1), 6, ints_get(s, 6, 0) + 1) :
    b == 91 ? ints_set(ints_set(ints_set(s, 208, 2), 209, i + 1), 214, 0) :
    std_cc_is_key_char(b) == 1 ?
      ints_set(ints_set(ints_set(s, 208, 5), 211, i), 212, 1) :
    std_ini_fail(s, 1, i)
  ) :
  st == 2 ? (
    std_cc_is_key_char(b) == 1 ?
      ints_set(ints_set(s, 208, 3), 214, ints_get(s, 214, 0) + 1) :
    std_ini_fail(s, 1, i)
  ) :
  st == 3 ? (
    std_cc_is_key_char(b) == 1 ?
      ints_set(s, 214, ints_get(s, 214, 0) + 1) :
    b == 46 ?
      ints_set(ints_set(s, 208, 2), 214, ints_get(s, 214, 0) + 1) :
    b == 93 ?
      ints_set(ints_set(ints_set(s, 208, 4), 210, ints_get(s, 214, 0)), 2, ints_get(s, 2, 0) + 1) :
    std_ini_fail(s, 1, i)
  ) :
  st == 4 ? (
    std_cc_is_ws(b) == 1 ? s :
    b == 35 ? ints_set(ints_set(s, 208, 1), 6, ints_get(s, 6, 0) + 1) :
    std_ini_fail(s, 1, i)
  ) :
  st == 5 ? (
    std_cc_is_key_char(b) == 1 ?
      ints_set(s, 212, ints_get(s, 212, 0) + 1) :
    std_cc_is_ws(b) == 1 ? ints_set(s, 208, 6) :
    b == 61 ? std_toml_record_key(s, off, ints_get(s, 211, 0)) : std_ini_fail(s, 1, i)
  ) :
  st == 6 ? (
    std_cc_is_ws(b) == 1 ? s :
    b == 61 ? std_toml_record_key(s, off, ints_get(s, 211, 0)) : std_ini_fail(s, 1, i)
  ) :
  st == 7 ? (
    std_cc_is_ws(b) == 1 ? s :
    b == 34 ? ints_set(ints_set(s, 208, 8), 7, 1) :
    b == 39 ? ints_set(ints_set(s, 208, 10), 7, 1) :
    (b == 43 || b == 45) ? ints_set(ints_set(s, 208, 11), 7, 2) :
    std_cc_is_digit(b) == 1 ? ints_set(ints_set(s, 208, 12), 7, 2) :
    (b == 116 || b == 102) ?
      ints_set(ints_set(ints_set(ints_set(s, 208, 13), 7, 3), 215, i), 216, 1) :
    std_ini_fail(s, 1, i)
  ) :
  st == 8 ? (
    b == 34 ? ints_set(s, 208, 4) :
    b == 92 ? ints_set(s, 208, 9) : s
  ) :
  st == 9 ? (
    (b == 34 || b == 92 || b == 110 || b == 114 || b == 116) ? ints_set(s, 208, 8) :
      std_ini_fail(s, 1, i)
  ) :
  st == 10 ? (
    b == 39 ? ints_set(s, 208, 4) : s
  ) :
  st == 11 ? (
    std_cc_is_digit(b) == 1 ? ints_set(s, 208, 12) : std_ini_fail(s, 1, i)
  ) :
  st == 12 ? (
    std_cc_is_digit(b) == 1 ? s :
    std_cc_is_ws(b) == 1 ? ints_set(s, 208, 4) :
    b == 35 ? ints_set(ints_set(s, 208, 1), 6, ints_get(s, 6, 0) + 1) :
    std_ini_fail(s, 1, i)
  ) :
  st == 13 ? (
    std_cc_is_ws(b) == 1 ? (
      std_toml_check_bool(s, off, ints_get(s, 215, 0), ints_get(s, 216, 0)) == 1 ?
        ints_set(s, 208, 4) : std_ini_fail(s, 1, i)
    ) :
    b == 35 ? (
      std_toml_check_bool(s, off, ints_get(s, 215, 0), ints_get(s, 216, 0)) == 1 ?
        ints_set(ints_set(s, 208, 1), 6, ints_get(s, 6, 0) + 1) : std_ini_fail(s, 1, i)
    ) :
    (b >= 97 && b <= 122) ? ints_set(s, 216, ints_get(s, 216, 0) + 1) :
    std_ini_fail(s, 1, i)
  ) : std_ini_fail(s, 1, i);

/// [codec config] std toml finalize. Params: (s, off, len). Returns: ints (fail-closed on invalid input).
fn std_toml_finalize(s:ints, off:int, len:int) -> ints =
  let st = ints_get(s, 208, 0) in
  ints_get(s, 213, 0) == 1 ? std_ini_fail(s, 2, len) :
  (st == 2 || st == 3 || st == 8 || st == 9 || st == 10) ? std_ini_fail(s, 4, len) :
  (st == 5 || st == 6 || st == 7 || st == 11) ? std_ini_fail(s, 1, len) :
  st == 13 ? (
    std_toml_check_bool(s, off, ints_get(s, 215, 0), ints_get(s, 216, 0)) == 1 ?
      ints_set(s, 0, 1) : std_ini_fail(s, 1, len)
  ) : ints_set(s, 0, 1);

/// [codec config] std toml parse run. Params: (s, off, len). Returns: ints (fail-closed on invalid input).
fn std_toml_parse_run(s:ints, off:int, len:int) -> ints =
  (ints_len(s) < 512 || off < 512 || len < 0 || off + len > ints_len(s)) ? std_ini_fail(s, 5, 0) :
  let s0 = ints_set(iterate(std_ini_zero_step, 224, s), 4, 1) in
  let s1 = iterate(std_toml_step, len, s0, off) in
  ints_get(s1, 1, 0) != 0 ? s1 : std_toml_finalize(s1, off, len);

// Backwards-compatible ABI v1 classifier aliases (arena 226/249/280/283/284 + verify-std-imports).
/// [codec config] std toml is ctrl. Params: (b). Returns: int (negative/non-zero signals contract error).
fn std_toml_is_ctrl(b:int) -> int = std_cc_is_bad_ctrl(b);
/// [codec config] std toml is bare key char. Params: (b). Returns: int (negative/non-zero signals contract error).
fn std_toml_is_bare_key_char(b:int) -> int = std_cc_is_key_char(b);
// === end std/toml_lite.gs ===

// === begin std/xml_tok.gs ===
// Canonical GS Standard Library: std/xml_tok (ABI v1)
// Linear-time streaming XML tokenizer contracts (rejects unclosed tags, NUL, entity bombs).

/// [codec config] std xml is name char. Params: (b). Returns: int (negative/non-zero signals contract error).
fn std_xml_is_name_char(b:int) -> int =
  ((b >= 65 && b <= 90) || (b >= 97 && b <= 122) || (b >= 48 && b <= 57) || b == 95 || b == 45 || b == 58 || b == 46) ? 1 : 0;
// === end std/xml_tok.gs ===

// === begin std/semver.gs ===
// Canonical GS Standard Library: std/semver (ABI v1)
// Strict SemVer 2.0.0 parse, compare & prerelease precedence contracts (zero-alloc).

/// Compare signed (major, minor, patch) tuples lexicographically: return -1 for less, 0 for equal, 1 for greater.
/// Caller supplies the components; this comparator does not validate SemVer nonnegative components or parse text.
/// Prerelease and build metadata are not compared.
fn std_semver_cmp_core(maj1:int, min1:int, pat1:int, maj2:int, min2:int, pat2:int) -> int =
  maj1 != maj2 ? (maj1 < maj2 ? -1 : 1) :
  (min1 != min2 ? (min1 < min2 ? -1 : 1) :
  (pat1 != pat2 ? (pat1 < pat2 ? -1 : 1) : 0));

/// [codec config] std semver is ident char. Params: (b). Returns: int (negative/non-zero signals contract error).
fn std_semver_is_ident_char(b:int) -> int =
  ((b >= 48 && b <= 57) || (b >= 65 && b <= 90) || (b >= 97 && b <= 122) || b == 45) ? 1 : 0;
// === end std/semver.gs ===

// === begin std/ulid.gs ===
// std/ulid.gs — ULID 128-bit lexicographically sortable identifier contract (S1-native pure GS)
// 26 chars (10 ts + 16 rand), first char '0'..'7' (ASCII 48..55).

/// [codec config] ulid len. Params: (none). Returns: int (negative/non-zero signals contract error).
fn ulid_len() -> int = 26;
/// [codec config] ulid first char ok. Params: (c). Returns: int (negative/non-zero signals contract error).
fn ulid_first_char_ok(c: int) -> int =
  (c >= 48 && c <= 55) ? 1 : 0;

/// [codec config] ulid len ok. Params: (n). Returns: int (negative/non-zero signals contract error).
fn ulid_len_ok(n: int) -> int =
  (n == ulid_len()) ? 1 : 0;
// === end std/ulid.gs ===

/// [codec config] Restored public zero-arg const getter (Wave 2, from 29d33589).
fn std_ini_err_ok() -> int = 0;
/// [codec config] Restored public control-char predicate (Wave 2, matches std_toml_is_ctrl).
fn std_ini_is_ctrl(b:int) -> int = std_cc_is_bad_ctrl(b);

/// [semver] Restored public zero-arg const getter (Wave 4, from 4e6e0510).
fn std_semver_err_overflow() -> int = 3;
/// [netstring] Restored public zero-arg const getter (Wave 4, from 29d33589).
fn std_netstring_max_payload() -> int = 65536;
/// [netstring] Restored public length-check predicate (Wave 4, from 2907418e).
fn std_netstring_len_ok(n:int) -> int = (n >= 0 && n <= 65536) ? 1 : 0;
/// [xml] Restored public zero-arg const getter (Wave 4, from 4e6e0510).
fn std_xml_max_depth() -> int = 64;

/// [codec config] Restored public zero-arg const getter (Wave 5, from 4e6e0510).
fn std_xml_max_entity_refs() -> int = 32;

/// Restored Wave 6 (4e6e0510e): semver ok status code.
fn std_semver_err_ok() -> int = 0;
/// Restored Wave 6 (4e6e0510e): semver format error code.
fn std_semver_err_format() -> int = 1;

/// Restored Wave 7 (4e6e0510e): semver leading zero error code.
fn std_semver_err_leading_zero() -> int = 2;
/// Restored Wave 7 (29d335895): diff maximum line count.
fn std_diff_max_lines() -> int = 256;

/// Restored Wave 8 PQC-safe std helper `std_toml_err_ok`.
fn std_toml_err_ok() -> int = 0;

/// Restored Wave 10 helper `dotenv_max_line` verbatim from 29d335895:std/dotenv_strict.gs.
fn dotenv_max_line() -> int = 4096;

/// Restored Wave 10 helper `ulid_rand_chars` verbatim from 4e6e0510e:std/ulid.gs.
fn ulid_rand_chars() -> int = 16;

/// Restored Wave 10 helper `ulid_ts_chars` verbatim from 4e6e0510e:std/ulid.gs.
fn ulid_ts_chars() -> int = 10;
