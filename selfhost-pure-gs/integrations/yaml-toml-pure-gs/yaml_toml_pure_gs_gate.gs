// Standalone Pure-GS Zero-Libc Strict TOML v1.0 & Safe YAML 1.2 Subset Parser/Validator Gate
// Subsystem: selfhost-pure-gs/integrations/yaml-toml-pure-gs/yaml_toml_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Uses pure `iterate(...)` loops (zero recursion)
// and single-use linear `s:ints` parameter passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..1023]    : Input byte buffer (1 byte per i32 word, masked & 255)
//   s[1024..1055] : Parsed/validated output area
//     1024 = err_code (0=OK, 1=EMPTY, 2=NUL, 3=BARE_CR, 4=OVERSIZED_DOC, 5=OVERSIZED_LINE,
//                      6=UTF8, 7=BAD_ESCAPE, 8=TRUNC_ESCAPE, 9=UNCLOSED_STR,
//                      10=TOML_BAD_KEY, 11=TOML_BAD_HDR, 12=TOML_DUP_KEY, 13=TOML_DUP_TABLE,
//                      14=TOML_BAD_VAL, 15=TOML_BAD_ARR,
//                      16=YAML_TAB_INDENT, 17=YAML_BAD_INDENT, 18=YAML_BAD_SYNTAX,
//                      19=YAML_DUP_KEY, 20=YAML_AMBIG_BOOL, 21=YAML_MAX_DEPTH,
//                      22=YAML_ALIAS_BOMB, 23=YAML_UNCLOSED_FLOW)
//     1025 = doc_kind (1=TOML, 2=YAML)
//     1026 = key_count
//     1027 = table_count
//     1028 = aot_count
//     1029 = seq_count
//     1030 = max_depth_seen
//     1031 = scalar_type (1=str, 2=int, 3=bool, 4=null, 5=array, 6=map)
//     1032 = line_count
//     1033 = alias_count
//     1034 = anchor_count
//     1035 = comment_count
//     1036 = bool_val
//     1037 = int_val
//     1038 = err_line
//     1039 = dup_found
//     1040 = cursor
//     1041 = cur_line_start
//     1042 = cur_line_end
//     1043 = cur_indent
//     1044 = indent_depth
//     1045 = tok_off
//     1046 = tok_len
//     1047 = cur_table_id
//     1048 = is_aot_hdr
//     1049 = utf8_ok
//     1050 = flow_depth
//     1051 = entry_count
//     1052 = table_reg_count
//   s[1536..1599] : Loop scratch scalars
//   s[1600..1631] : YAML indent stack (up to 16 levels)
//   s[1664..1727] : Table registry (name_hash, kind pairs: 1=table, 2=aot, up to 32)
//   s[1728..1855] : Entry key registry (scope_id, key_hash pairs, up to 64)
//   s[7936..7943] : Gate summary (overall_ok, passed, total, last_fail, toml_ok, yaml_ok, abi_ver, magic)
//   s[7944..7977] : Per-check PASS(1)/FAIL(0) flags for checks 1..34

// ---------------------------------------------------------------------------
// Low-level single-use linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, i:int) -> int = r(s, i) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(w(s, 1024, code), 1038, r(s, 1032)) : s;

fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_upper(c:int) -> int = (c >= 65 && c <= 90) ? 1 : 0;
fn is_lower(c:int) -> int = (c >= 97 && c <= 122) ? 1 : 0;
fn is_alpha(c:int) -> int = (is_upper(c) == 1 || is_lower(c) == 1) ? 1 : 0;
fn is_bare_key_ch(c:int) -> int =
  (is_alpha(c) == 1 || is_digit(c) == 1 || c == 95 || c == 45) ? 1 : 0;
fn is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;

fn hash_step_w(s:ints, off:int, i:int, dst:int, h1:int) -> ints =
  w(s, dst, h1 == 0 ? 1 : h1);
fn hash_step(s:ints, i:int, off:int, dst:int) -> ints =
  hash_step_w(s, off, i, dst, ((r(s, dst) * 131) + b(s, off + i) + 7) & 2147483647);
fn hash_slice(s:ints, off:int, len:int, dst:int) -> ints =
  iterate(hash_step, len, w(s, dst, 5381), off, dst);

fn reset_state(s:ints, kind:int) -> ints =
  w(w(zero_range(zero_range(zero_range(zero_range(zero_range(s, 1024, 32), 1536, 32), 1600, 32), 1664, 64), 1728, 128), 1025, kind), 1049, 1);

// ---------------------------------------------------------------------------
// Common pre-scan: doc size, empty, NUL, bare CR, line size, strict UTF-8
// ---------------------------------------------------------------------------
fn utf8_check_2(s:ints, base:int, i:int, len:int) -> ints =
  (i + 1 < len && (b(s, base + i + 1) & 192) == 128)
    ? w(s, 1540, 1)
    : set_err(w(s, 1049, 0), 6);

fn utf8_check_3_hi(s:ints, base:int, i:int, c0:int, b1:int) -> ints =
  (c0 == 237 && b1 > 159) ? set_err(w(s, 1049, 0), 6) : w(s, 1540, 2);
fn utf8_check_3_lo(s:ints, base:int, i:int, c0:int, b1:int) -> ints =
  (c0 == 224 && b1 < 160) ? set_err(w(s, 1049, 0), 6) : utf8_check_3_hi(s, base, i, c0, b1);
fn utf8_check_3(s:ints, base:int, i:int, len:int, c0:int) -> ints =
  (i + 2 < len && (b(s, base + i + 1) & 192) == 128 && (b(s, base + i + 2) & 192) == 128)
    ? utf8_check_3_lo(s, base, i, c0, b(s, base + i + 1))
    : set_err(w(s, 1049, 0), 6);

fn utf8_check_4_hi(s:ints, base:int, i:int, c0:int, b1:int) -> ints =
  (c0 == 244 && b1 > 143) ? set_err(w(s, 1049, 0), 6) : w(s, 1540, 3);
fn utf8_check_4_lo(s:ints, base:int, i:int, c0:int, b1:int) -> ints =
  (c0 == 240 && b1 < 144) ? set_err(w(s, 1049, 0), 6) : utf8_check_4_hi(s, base, i, c0, b1);
fn utf8_check_4(s:ints, base:int, i:int, len:int, c0:int) -> ints =
  (i + 3 < len && (b(s, base + i + 1) & 192) == 128 && (b(s, base + i + 2) & 192) == 128 && (b(s, base + i + 3) & 192) == 128)
    ? utf8_check_4_lo(s, base, i, c0, b(s, base + i + 1))
    : set_err(w(s, 1049, 0), 6);

fn utf8_lead(s:ints, base:int, i:int, len:int, c0:int) -> ints =
  c0 < 128 ? s :
  (c0 >= 194 && c0 <= 223) ? utf8_check_2(s, base, i, len) :
  (c0 >= 224 && c0 <= 239) ? utf8_check_3(s, base, i, len, c0) :
  (c0 >= 240 && c0 <= 244) ? utf8_check_4(s, base, i, len, c0) :
  set_err(w(s, 1049, 0), 6);

fn scan_utf8_step(s:ints, i:int, base:int, len:int) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1540) > 0 ? w(s, 1540, r(s, 1540) - 1) :
  utf8_lead(s, base, i, len, b(s, base + i));

fn scan_ctrl_c(s:ints, base:int, i:int, len:int, c:int) -> ints =
  c == 0 ? set_err(s, 2) :
  (c == 13 && (i + 1 >= len || b(s, base + i + 1) != 10)) ? set_err(s, 3) :
  c == 10 ? w(s, 1536, 0) :
  (r(s, 1536) + 1 > 256 ? set_err(s, 5) : w(s, 1536, r(s, 1536) + 1));

fn scan_ctrl_step(s:ints, i:int, base:int, len:int) -> ints =
  r(s, 1024) != 0 ? s : scan_ctrl_c(s, base, i, len, b(s, base + i));

fn check_common_utf8_g(s:ints, base:int, len:int) -> ints =
  r(s, 1024) != 0 ? s : iterate(scan_utf8_step, len, w(s, 1540, 0), base, len);
fn check_common_ctrl(s:ints, base:int, len:int) -> ints =
  check_common_utf8_g(iterate(scan_ctrl_step, len, w(s, 1536, 0), base, len), base, len);
fn check_common(s:ints, base:int, len:int) -> ints =
  len <= 0 ? set_err(s, 1) :
  len > 1024 ? set_err(s, 4) :
  check_common_ctrl(s, base, len);

// ---------------------------------------------------------------------------
// Table & Key Registries (linear scan, duplicate detection)
// ---------------------------------------------------------------------------
fn find_table_step(s:ints, i:int, th:int) -> ints =
  i >= r(s, 1052) ? s :
  r(s, 1664 + i * 2) == th ? w(s, 1545, i + 1) : s;
fn find_table(s:ints, th:int) -> ints =
  iterate(find_table_step, 32, w(s, 1545, 0), th);

fn add_table_entry(s:ints, h:int, kind:int) -> ints =
  r(s, 1052) >= 32 ? set_err(s, 13) :
  w(w(w(s, 1664 + r(s, 1052) * 2, h), 1664 + r(s, 1052) * 2 + 1, kind), 1052, r(s, 1052) + 1);

fn find_key_step(s:ints, i:int, scope:int, h:int) -> ints =
  i >= r(s, 1051) ? s :
  (r(s, 1728 + i * 2) == scope && r(s, 1728 + i * 2 + 1) == h) ? w(s, 1039, 1) : s;

fn register_key_insert(s:ints, scope:int, h:int, dup_err:int) -> ints =
  r(s, 1051) >= 64 ? set_err(s, dup_err) :
  w(w(w(s, 1728 + r(s, 1051) * 2, scope), 1728 + r(s, 1051) * 2 + 1, h), 1051, r(s, 1051) + 1);

fn register_key_branch(s:ints, scope:int, h:int, dup_err:int) -> ints =
  r(s, 1039) == 1 ? set_err(s, dup_err) : register_key_insert(s, scope, h, dup_err);
fn register_key(s:ints, scope:int, h:int, dup_err:int) -> ints =
  register_key_branch(iterate(find_key_step, 64, w(s, 1039, 0), scope, h), scope, h, dup_err);

// ---------------------------------------------------------------------------
// Whitespace & Line helpers
// ---------------------------------------------------------------------------
fn skip_ws_step(s:ints, i:int, end:int) -> ints =
  r(s, 1040) >= end ? s :
  is_ws(b(s, r(s, 1040))) == 1 ? w(s, 1040, r(s, 1040) + 1) : s;
fn skip_ws(s:ints, end:int) -> ints =
  iterate(skip_ws_step, 256, s, end);

fn find_nl_step(s:ints, i:int, base:int, len:int) -> ints =
  r(s, 1538) == 1 ? s :
  r(s, 1042) >= base + len ? w(s, 1538, 1) :
  b(s, r(s, 1042)) == 10 ? w(s, 1538, 1) : w(s, 1042, r(s, 1042) + 1);

fn is_valid_esc(c:int) -> int =
  (c == 98 || c == 116 || c == 110 || c == 102 || c == 114 || c == 34 || c == 92) ? 1 : 0;

// ---------------------------------------------------------------------------
// String scanners
// ---------------------------------------------------------------------------
fn scan_dquote_body(s:ints, cur:int, esc:int, c:int) -> ints =
  esc == 1 ? (is_valid_esc(c) == 1 ? w(w(s, 1542, 0), 1040, cur + 1) : set_err(s, 7)) :
  c == 92 ? w(w(s, 1542, 1), 1040, cur + 1) :
  c == 34 ? w(w(s, 1541, 1), 1040, cur + 1) :
  w(s, 1040, cur + 1);
fn scan_dquote_step(s:ints, i:int, end:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1541) == 1) ? s :
  r(s, 1040) >= end ? (r(s, 1542) == 1 ? set_err(s, 8) : set_err(s, 9)) :
  scan_dquote_body(s, r(s, 1040), r(s, 1542), b(s, r(s, 1040)));
fn scan_dquote_fin(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1542) == 1 ? set_err(s, 8) :
  r(s, 1541) == 0 ? set_err(s, 9) : s;
fn scan_dquote_run(s:ints, cur:int, end:int) -> ints =
  scan_dquote_fin(iterate(scan_dquote_step, 260, w(w(w(s, 1040, cur + 1), 1541, 0), 1542, 0), end));
fn scan_dquote(s:ints, end:int) -> ints =
  (r(s, 1040) >= end || b(s, r(s, 1040)) != 34) ? set_err(s, 9) : scan_dquote_run(s, r(s, 1040), end);

fn scan_squote_step(s:ints, i:int, end:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1541) == 1) ? s :
  r(s, 1040) >= end ? set_err(s, 9) :
  b(s, r(s, 1040)) == 39 ? w(w(s, 1541, 1), 1040, r(s, 1040) + 1) :
  w(s, 1040, r(s, 1040) + 1);
fn scan_squote_fin(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1541) == 0 ? set_err(s, 9) : s;
fn scan_squote_run(s:ints, cur:int, end:int) -> ints =
  scan_squote_fin(iterate(scan_squote_step, 260, w(w(s, 1040, cur + 1), 1541, 0), end));
fn scan_squote(s:ints, end:int) -> ints =
  (r(s, 1040) >= end || b(s, r(s, 1040)) != 39) ? set_err(s, 9) : scan_squote_run(s, r(s, 1040), end);

// ---------------------------------------------------------------------------
// Section 1: TOML v1.0 Subset Parser / Validator
// ---------------------------------------------------------------------------
fn toml_scan_bare_step(s:ints, i:int, end:int) -> ints =
  r(s, 1040) >= end ? s :
  is_bare_key_ch(b(s, r(s, 1040))) == 1 ? w(s, 1040, r(s, 1040) + 1) : s;
fn toml_scan_key_seg_c(s:ints, end:int, c:int) -> ints =
  c == 34 ? scan_dquote(s, end) :
  c == 39 ? scan_squote(s, end) :
  is_bare_key_ch(c) == 1 ? iterate(toml_scan_bare_step, 128, s, end) :
  set_err(s, 10);
fn toml_scan_key_seg(s:ints, end:int) -> ints =
  r(s, 1040) >= end ? set_err(s, 10) : toml_scan_key_seg_c(s, end, b(s, r(s, 1040)));

fn toml_scan_key_cont_chk(s:ints, end:int) -> ints =
  (r(s, 1040) < end && b(s, r(s, 1040)) == 46)
    ? toml_scan_key_seg(skip_ws(w(s, 1040, r(s, 1040) + 1), end), end)
    : w(s, 1543, 1);
fn toml_scan_key_cont_do(s:ints, end:int) -> ints =
  toml_scan_key_cont_chk(skip_ws(w(s, 1046, r(s, 1040) - r(s, 1045)), end), end);
fn toml_scan_key_cont_step(s:ints, i:int, end:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1543) == 1) ? s : toml_scan_key_cont_do(s, end);
fn toml_scan_key_after(s:ints, end:int) -> ints =
  iterate(toml_scan_key_cont_step, 8, w(s, 1543, 0), end);
fn toml_scan_key_after_g(s:ints, end:int) -> ints =
  r(s, 1024) != 0 ? s : toml_scan_key_after(s, end);
fn toml_scan_key_start(s:ints, end:int) -> ints =
  toml_scan_key_after_g(toml_scan_key_seg(w(s, 1045, r(s, 1040)), end), end);
fn toml_scan_key(s:ints, end:int) -> ints =
  toml_scan_key_start(skip_ws(s, end), end);

fn toml_scan_int_body(s:ints, cur:int, c:int) -> ints =
  is_digit(c) == 1 ? w(w(w(s, 1037, r(s, 1037) * 10 + (c - 48)), 1040, cur + 1), 1546, 0) :
  c == 95 ? (r(s, 1546) == 1 ? set_err(s, 14) : w(w(s, 1040, cur + 1), 1546, 1)) :
  w(s, 1544, 1);
fn toml_scan_int_step(s:ints, i:int, end:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1544) == 1 || r(s, 1040) >= end) ? s :
  toml_scan_int_body(s, r(s, 1040), b(s, r(s, 1040)));
fn toml_scan_int_fin(s:ints, is_neg:int) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1546) == 1 ? set_err(s, 14) :
  is_neg == 1 ? w(s, 1037, 0 - r(s, 1037)) : s;
fn toml_scan_int_run(s:ints, end:int, is_neg:int) -> ints =
  toml_scan_int_fin(iterate(toml_scan_int_step, 32, w(w(w(w(s, 1037, 0), 1544, 0), 1546, 0), 1031, 2), end), is_neg);
fn toml_scan_int_chk(s:ints, end:int, is_neg:int) -> ints =
  (r(s, 1040) >= end || is_digit(b(s, r(s, 1040))) == 0) ? set_err(s, 14) : toml_scan_int_run(s, end, is_neg);
fn toml_scan_int_sign(s:ints, end:int, c0:int) -> ints =
  toml_scan_int_chk((c0 == 45 || c0 == 43) ? w(s, 1040, r(s, 1040) + 1) : s, end, c0 == 45 ? 1 : 0);
fn toml_scan_int(s:ints, end:int) -> ints =
  toml_scan_int_sign(s, end, b(s, r(s, 1040)));

fn match_true(s:ints, cur:int, end:int) -> int =
  (cur + 4 <= end && b(s, cur) == 116 && b(s, cur + 1) == 114 && b(s, cur + 2) == 117 && b(s, cur + 3) == 101) ? 1 : 0;
fn match_false(s:ints, cur:int, end:int) -> int =
  (cur + 5 <= end && b(s, cur) == 102 && b(s, cur + 1) == 97 && b(s, cur + 2) == 108 && b(s, cur + 3) == 115 && b(s, cur + 4) == 101) ? 1 : 0;

fn toml_scan_arr_item(s:ints, cur:int, end:int, c:int) -> ints =
  c == 93 ? w(w(s, 1040, cur + 1), 1548, 1) :
  c == 34 ? scan_dquote(s, end) :
  c == 39 ? scan_squote(s, end) :
  c == 44 ? w(s, 1040, cur + 1) :
  (is_digit(c) == 1 || c == 45 || c == 43) ? toml_scan_int(s, end) :
  match_true(s, cur, end) == 1 ? w(w(s, 1040, cur + 4), 1036, 1) :
  match_false(s, cur, end) == 1 ? w(w(s, 1040, cur + 5), 1036, 0) :
  set_err(s, 15);
fn toml_scan_arr_chk(s:ints, end:int) -> ints =
  r(s, 1040) >= end ? set_err(s, 15) : toml_scan_arr_item(s, r(s, 1040), end, b(s, r(s, 1040)));
fn toml_scan_arr_do(s:ints, end:int) -> ints =
  toml_scan_arr_chk(skip_ws(s, end), end);
fn toml_scan_arr_step(s:ints, i:int, end:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1548) == 1) ? s : toml_scan_arr_do(s, end);
fn toml_scan_arr_fin(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1548) == 0 ? set_err(s, 15) :
  w(s, 1031, 5);
fn toml_scan_arr(s:ints, end:int) -> ints =
  toml_scan_arr_fin(iterate(toml_scan_arr_step, 64, w(w(w(s, 1040, r(s, 1040) + 1), 1548, 0), 1031, 5), end));

fn toml_scan_val_c(s:ints, cur:int, end:int, c:int) -> ints =
  c == 34 ? w(scan_dquote(s, end), 1031, 1) :
  c == 39 ? w(scan_squote(s, end), 1031, 1) :
  c == 91 ? toml_scan_arr(s, end) :
  match_true(s, cur, end) == 1 ? w(w(w(s, 1040, cur + 4), 1031, 3), 1036, 1) :
  match_false(s, cur, end) == 1 ? w(w(w(s, 1040, cur + 5), 1031, 3), 1036, 0) :
  (is_digit(c) == 1 || c == 45 || c == 43) ? toml_scan_int(s, end) :
  set_err(s, 14);
fn toml_scan_val_chk(s:ints, end:int) -> ints =
  r(s, 1040) >= end ? set_err(s, 14) : toml_scan_val_c(s, r(s, 1040), end, b(s, r(s, 1040)));
fn toml_scan_val(s:ints, end:int) -> ints =
  toml_scan_val_chk(skip_ws(s, end), end);

fn toml_scan_eol_chk(s:ints, end:int) -> ints =
  r(s, 1040) >= end ? s :
  b(s, r(s, 1040)) == 35 ? w(w(s, 1035, r(s, 1035) + 1), 1040, end) :
  set_err(s, 14);
fn toml_scan_eol(s:ints, end:int) -> ints =
  toml_scan_eol_chk(skip_ws(s, end), end);

fn toml_hdr_existing(s:ints, is_aot:int, existing:int) -> ints =
  (is_aot == 1 && r(s, 1664 + (existing - 1) * 2 + 1) == 2)
    ? w(w(s, 1028, r(s, 1028) + 1), 1047, existing * 100 + r(s, 1028) + 1)
    : set_err(s, 13);
fn toml_hdr_new_fin(s:ints, is_aot:int) -> ints =
  r(s, 1024) != 0 ? s :
  is_aot == 1 ? w(w(s, 1028, r(s, 1028) + 1), 1047, r(s, 1052) * 100 + 1) :
  w(w(s, 1027, r(s, 1027) + 1), 1047, r(s, 1052));
fn toml_hdr_new(s:ints, th:int, is_aot:int) -> ints =
  toml_hdr_new_fin(add_table_entry(s, th, is_aot == 1 ? 2 : 1), is_aot);
fn toml_hdr_reg_pick(s:ints, th:int, is_aot:int) -> ints =
  r(s, 1545) != 0 ? toml_hdr_existing(s, is_aot, r(s, 1545)) : toml_hdr_new(s, th, is_aot);
fn toml_hdr_reg_tbl(s:ints, th:int, is_aot:int) -> ints =
  toml_hdr_reg_pick(find_table(s, th), th, is_aot);
fn toml_hdr_reg_g(s:ints, th:int, is_aot:int) -> ints =
  r(s, 1039) == 1 ? set_err(s, 13) : toml_hdr_reg_tbl(s, th, is_aot);
fn toml_hdr_reg_run(s:ints, is_aot:int) -> ints =
  toml_hdr_reg_g(iterate(find_key_step, 64, w(s, 1039, 0), 0, r(s, 1547)), r(s, 1547), is_aot);
fn toml_hdr_register(s:ints, is_aot:int) -> ints =
  toml_hdr_reg_run(hash_slice(s, r(s, 1045), r(s, 1046), 1547), is_aot);
fn toml_hdr_reg_ok(s:ints, is_aot:int) -> ints =
  r(s, 1024) != 0 ? s : toml_hdr_register(s, is_aot);
fn toml_hdr_close_eol(s:ints, end:int, is_aot:int) -> ints =
  toml_hdr_reg_ok(toml_scan_eol(w(s, 1040, r(s, 1040) + 1 + is_aot), end), is_aot);
fn toml_hdr_close_chk(s:ints, end:int, is_aot:int) -> ints =
  (is_aot == 1
    ? ((r(s, 1040) + 1 < end && b(s, r(s, 1040)) == 93 && b(s, r(s, 1040) + 1) == 93) ? 1 : 0)
    : ((r(s, 1040) < end && b(s, r(s, 1040)) == 93) ? 1 : 0)) == 0
    ? set_err(s, 11) : toml_hdr_close_eol(s, end, is_aot);
fn toml_hdr_close(s:ints, end:int, is_aot:int) -> ints =
  toml_hdr_close_chk(skip_ws(s, end), end, is_aot);
fn toml_hdr_check_len(s:ints, end:int, is_aot:int) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1046) <= 0 ? set_err(s, 11) : toml_hdr_close(s, end, is_aot);
fn toml_parse_header_go(s:ints, end:int, is_aot:int) -> ints =
  toml_hdr_check_len(toml_scan_key(w(w(s, 1048, is_aot), 1040, r(s, 1040) + 1 + is_aot), end), end, is_aot);
fn toml_parse_header(s:ints, end:int) -> ints =
  toml_parse_header_go(s, end, (r(s, 1040) + 1 < end && b(s, r(s, 1040) + 1) == 91) ? 1 : 0);

fn toml_kv_inc(s:ints) -> ints =
  r(s, 1024) != 0 ? s : w(s, 1026, r(s, 1026) + 1);
fn toml_kv_eol(s:ints, e:int) -> ints =
  r(s, 1024) != 0 ? s : toml_kv_inc(toml_scan_eol(s, e));
fn toml_kv_val(s:ints, eqpos:int, e:int) -> ints =
  r(s, 1024) != 0 ? s : toml_kv_eol(toml_scan_val(w(s, 1040, eqpos + 1), e), e);
fn toml_parse_kv_reg(s:ints, eqpos:int, e:int) -> ints =
  toml_kv_val(register_key(s, r(s, 1047), r(s, 1547), 12), eqpos, e);
fn toml_parse_kv_after(s:ints, eqpos:int, e:int) -> ints =
  toml_parse_kv_reg(hash_slice(s, r(s, 1045), r(s, 1046), 1547), eqpos, e);
fn toml_kv_eq(s:ints, e:int) -> ints =
  (r(s, 1040) >= e || b(s, r(s, 1040)) != 61) ? set_err(s, 14) : toml_parse_kv_after(s, r(s, 1040), e);
fn toml_kv_after_key(s:ints, e:int) -> ints =
  r(s, 1024) != 0 ? s : toml_kv_eq(skip_ws(s, e), e);
fn toml_parse_kv(s:ints, e:int) -> ints =
  toml_kv_after_key(toml_scan_key(s, e), e);

fn toml_parse_line_c(s:ints, e:int, c:int) -> ints =
  c == 35 ? w(s, 1035, r(s, 1035) + 1) :
  c == 91 ? toml_parse_header(s, e) :
  toml_parse_kv(s, e);
fn toml_parse_line_chk(s:ints, e:int) -> ints =
  r(s, 1040) >= e ? s : toml_parse_line_c(s, e, b(s, r(s, 1040)));
fn toml_parse_line_e(s:ints, start:int, e:int) -> ints =
  toml_parse_line_chk(skip_ws(w(s, 1040, start), e), e);
fn toml_parse_line(s:ints, start:int, end:int) -> ints =
  toml_parse_line_e(s, start, (end > start && b(s, end - 1) == 13) ? (end - 1) : end);

fn toml_loop_step_line(s:ints) -> ints =
  toml_parse_line(w(s, 1032, r(s, 1032) + 1), r(s, 1041), r(s, 1042));
fn toml_loop_adv(s:ints) -> ints =
  w(s, 1041, r(s, 1042) + 1);
fn toml_loop_body(s:ints, base:int, len:int) -> ints =
  toml_loop_adv(toml_loop_step_line(iterate(find_nl_step, 260, w(w(s, 1042, r(s, 1041)), 1538, 0), base, len)));
fn toml_loop_step(s:ints, i:int, base:int, len:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1041) >= base + len) ? s : toml_loop_body(s, base, len);
fn parse_toml_run(s:ints, base:int, len:int) -> ints =
  r(s, 1024) != 0 ? s : iterate(toml_loop_step, 64, w(s, 1041, base), base, len);
fn parse_toml(s:ints, base:int, len:int) -> ints =
  parse_toml_run(check_common(reset_state(s, 1), base, len), base, len);

// ---------------------------------------------------------------------------
// Section 2: YAML 1.2 Strict Subset Parser / Validator
// ---------------------------------------------------------------------------
fn match_word4(s:ints, off:int, len:int, c0:int, c1:int, c2:int, c3:int) -> int =
  (len == 4 && b(s, off) == c0 && b(s, off + 1) == c1 && b(s, off + 2) == c2 && b(s, off + 3) == c3) ? 1 : 0;
fn match_word5(s:ints, off:int, len:int, c0:int, c1:int, c2:int, c3:int, c4:int) -> int =
  (len == 5 && b(s, off) == c0 && b(s, off + 1) == c1 && b(s, off + 2) == c2 && b(s, off + 3) == c3 && b(s, off + 4) == c4) ? 1 : 0;
fn match_word3(s:ints, off:int, len:int, c0:int, c1:int, c2:int) -> int =
  (len == 3 && b(s, off) == c0 && b(s, off + 1) == c1 && b(s, off + 2) == c2) ? 1 : 0;
fn match_word2(s:ints, off:int, len:int, c0:int, c1:int) -> int =
  (len == 2 && b(s, off) == c0 && b(s, off + 1) == c1) ? 1 : 0;

fn is_yaml11_bool(s:ints, off:int, len:int) -> int =
  (match_word3(s, off, len, 121, 101, 115) == 1 ||
   match_word3(s, off, len, 89, 101, 115) == 1 ||
   match_word3(s, off, len, 89, 69, 83) == 1 ||
   match_word2(s, off, len, 110, 111) == 1 ||
   match_word2(s, off, len, 78, 111) == 1 ||
   match_word2(s, off, len, 78, 79) == 1 ||
   match_word2(s, off, len, 111, 110) == 1 ||
   match_word3(s, off, len, 111, 102, 102) == 1) ? 1 : 0;

fn yaml_indent_c(s:ints, cur:int, c:int) -> ints =
  c == 9 ? set_err(s, 16) :
  c == 32 ? w(w(s, 1043, r(s, 1043) + 1), 1040, cur + 1) :
  w(s, 1550, 1);
fn yaml_indent_step(s:ints, i:int, end:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1550) == 1 || r(s, 1040) >= end) ? s :
  yaml_indent_c(s, r(s, 1040), b(s, r(s, 1040)));

fn yaml_pop_indent_step(s:ints, i:int, indent:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1044) <= 0) ? s :
  indent < r(s, 1600 + r(s, 1044) - 1) ? w(s, 1044, r(s, 1044) - 1) : s;

fn yaml_push_indent(s:ints, indent:int, d:int) -> ints =
  d >= 8 ? set_err(s, 21) :
  w(w(w(s, 1600 + d, indent), 1044, d + 1), 1030, r(s, 1030) < d + 1 ? d + 1 : r(s, 1030));

fn yaml_dedent_chk(s:ints, indent:int) -> ints =
  (r(s, 1044) <= 0 || r(s, 1600 + r(s, 1044) - 1) != indent) ? set_err(s, 17) : s;
fn yaml_dedent(s:ints, indent:int) -> ints =
  yaml_dedent_chk(iterate(yaml_pop_indent_step, 16, s, indent), indent);

fn yaml_adjust_indent_nz(s:ints, indent:int, d:int) -> ints =
  indent == r(s, 1600 + d - 1) ? s :
  indent > r(s, 1600 + d - 1) ? yaml_push_indent(s, indent, d) :
  yaml_dedent(s, indent);
fn yaml_adjust_indent_d(s:ints, indent:int, d:int) -> ints =
  d == 0 ? w(w(w(s, 1600, indent), 1044, 1), 1030, r(s, 1030) < 1 ? 1 : r(s, 1030)) :
  yaml_adjust_indent_nz(s, indent, d);
fn yaml_adjust_indent(s:ints, indent:int) -> ints =
  yaml_adjust_indent_d(s, indent, r(s, 1044));

fn yaml_flow_open(s:ints, cur:int, d:int) -> ints =
  d >= 8 ? set_err(s, 21) :
  w(w(w(s, 1050, d + 1), 1030, r(s, 1030) < d + 1 ? d + 1 : r(s, 1030)), 1040, cur + 1);
fn yaml_flow_alias(s:ints, cur:int) -> ints =
  r(s, 1033) + 1 > 4 ? set_err(s, 22) : w(w(s, 1033, r(s, 1033) + 1), 1040, cur + 1);
fn yaml_flow_anchor(s:ints, cur:int) -> ints =
  r(s, 1034) + 1 > 8 ? set_err(s, 22) : w(w(s, 1034, r(s, 1034) + 1), 1040, cur + 1);

fn yaml_flow_body(s:ints, cur:int, end:int, d:int, c:int) -> ints =
  c == 34 ? scan_dquote(s, end) :
  c == 39 ? scan_squote(s, end) :
  (c == 91 || c == 123) ? yaml_flow_open(s, cur, d) :
  (c == 93 || c == 125) ? w(w(s, 1050, d - 1), 1040, cur + 1) :
  c == 42 ? yaml_flow_alias(s, cur) :
  c == 38 ? yaml_flow_anchor(s, cur) :
  w(s, 1040, cur + 1);
fn yaml_flow_step(s:ints, i:int, end:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1040) >= end || r(s, 1050) == 0) ? s :
  yaml_flow_body(s, r(s, 1040), end, r(s, 1050), b(s, r(s, 1040)));
fn yaml_scan_flow_fin(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1050) != 0 ? set_err(s, 23) :
  w(s, 1031, r(s, 1560) == 91 ? 5 : 6);
fn yaml_scan_flow_start(s:ints, end:int) -> ints =
  yaml_scan_flow_fin(iterate(yaml_flow_step, 128, w(w(w(s, 1050, 1), 1040, r(s, 1040) + 1), 1030, r(s, 1030) < 1 ? 1 : r(s, 1030)), end));
fn yaml_scan_flow(s:ints, end:int) -> ints =
  yaml_scan_flow_start(w(s, 1560, b(s, r(s, 1040))), end);

fn yaml_trim_plain_step(s:ints, i:int, off:int) -> ints =
  r(s, 1553) <= off ? s :
  b(s, r(s, 1553) - 1) == 32 ? w(s, 1553, r(s, 1553) - 1) : s;
fn yaml_scan_plain_v(s:ints, cur:int, vlen:int, c:int) -> ints =
  is_yaml11_bool(s, cur, vlen) == 1 ? set_err(s, 20) :
  match_word4(s, cur, vlen, 116, 114, 117, 101) == 1 ? w(w(s, 1031, 3), 1036, 1) :
  match_word5(s, cur, vlen, 102, 97, 108, 115, 101) == 1 ? w(w(s, 1031, 3), 1036, 0) :
  (match_word4(s, cur, vlen, 110, 117, 108, 108) == 1 || (vlen == 1 && c == 126)) ? w(s, 1031, 4) :
  w(s, 1031, 1);
fn yaml_scan_plain_chk(s:ints, cur:int, c:int) -> ints =
  yaml_scan_plain_v(s, cur, r(s, 1553) - cur, c);
fn yaml_scan_plain(s:ints, cur:int, end:int, c:int) -> ints =
  yaml_scan_plain_chk(iterate(yaml_trim_plain_step, 64, w(s, 1553, end), cur), cur, c);

fn yaml_scan_val_c(s:ints, cur:int, end:int, c:int) -> ints =
  c == 35 ? w(s, 1035, r(s, 1035) + 1) :
  c == 34 ? w(scan_dquote(s, end), 1031, 1) :
  c == 39 ? w(scan_squote(s, end), 1031, 1) :
  (c == 91 || c == 123) ? yaml_scan_flow(s, end) :
  c == 38 ? yaml_flow_anchor(s, cur) :
  c == 42 ? yaml_flow_alias(s, cur) :
  yaml_scan_plain(s, cur, end, c);
fn yaml_scan_val_chk(s:ints, end:int) -> ints =
  r(s, 1040) >= end ? s : yaml_scan_val_c(s, r(s, 1040), end, b(s, r(s, 1040)));
fn yaml_scan_val(s:ints, end:int) -> ints =
  yaml_scan_val_chk(skip_ws(s, end), end);

fn yaml_find_colon_step(s:ints, i:int, end:int) -> ints =
  (r(s, 1551) == 1 || r(s, 1552) >= end) ? s :
  (b(s, r(s, 1552)) == 58 && (r(s, 1552) + 1 >= end || b(s, r(s, 1552) + 1) == 32)) ? w(s, 1551, 1) :
  w(s, 1552, r(s, 1552) + 1);

fn yaml_seq_inc(s:ints) -> ints =
  r(s, 1024) != 0 ? s : w(s, 1029, r(s, 1029) + 1);
fn yaml_parse_seq(s:ints, cur:int, e:int) -> ints =
  yaml_seq_inc(yaml_scan_val(w(s, 1040, cur + 1), e));

fn yaml_map_inc(s:ints) -> ints =
  r(s, 1024) != 0 ? s : w(s, 1026, r(s, 1026) + 1);
fn yaml_map_val(s:ints, cpos:int, e:int) -> ints =
  r(s, 1024) != 0 ? s : yaml_map_inc(yaml_scan_val(w(s, 1040, cpos + 1), e));
fn yaml_parse_map_reg(s:ints, cpos:int, e:int) -> ints =
  yaml_map_val(register_key(s, r(s, 1044), r(s, 1547), 19), cpos, e);
fn yaml_parse_map_after(s:ints, cur:int, cpos:int, e:int) -> ints =
  yaml_parse_map_reg(hash_slice(s, cur, cpos - cur, 1547), cpos, e);
fn yaml_parse_map_chk(s:ints, cur:int, e:int) -> ints =
  (r(s, 1551) == 0 || r(s, 1552) <= cur) ? set_err(s, 18) : yaml_parse_map_after(s, cur, r(s, 1552), e);
fn yaml_parse_map(s:ints, cur:int, e:int) -> ints =
  yaml_parse_map_chk(iterate(yaml_find_colon_step, 128, w(w(s, 1551, 0), 1552, cur), e), cur, e);

fn yaml_parse_body_g(s:ints, cur:int, e:int, c:int) -> ints =
  r(s, 1024) != 0 ? s :
  (c == 45 && (cur + 1 >= e || b(s, cur + 1) == 32))
    ? yaml_parse_seq(s, cur, e)
    : yaml_parse_map(s, cur, e);
fn yaml_parse_body(s:ints, cur:int, e:int, c:int) -> ints =
  yaml_parse_body_g(yaml_adjust_indent(s, r(s, 1043)), cur, e, c);

fn yaml_parse_line_c(s:ints, e:int) -> ints =
  r(s, 1040) >= e ? s :
  b(s, r(s, 1040)) == 35 ? w(s, 1035, r(s, 1035) + 1) : yaml_parse_body(s, r(s, 1040), e, b(s, r(s, 1040)));
fn yaml_parse_line_g(s:ints, e:int) -> ints =
  r(s, 1024) != 0 ? s : yaml_parse_line_c(s, e);
fn yaml_parse_line_e(s:ints, start:int, e:int) -> ints =
  yaml_parse_line_g(iterate(yaml_indent_step, 128, w(w(w(s, 1040, start), 1043, 0), 1550, 0), e), e);
fn yaml_parse_line(s:ints, start:int, end:int) -> ints =
  yaml_parse_line_e(s, start, (end > start && b(s, end - 1) == 13) ? (end - 1) : end);

fn yaml_loop_step_line(s:ints) -> ints =
  yaml_parse_line(w(s, 1032, r(s, 1032) + 1), r(s, 1041), r(s, 1042));
fn yaml_loop_adv(s:ints) -> ints =
  w(s, 1041, r(s, 1042) + 1);
fn yaml_loop_body(s:ints, base:int, len:int) -> ints =
  yaml_loop_adv(yaml_loop_step_line(iterate(find_nl_step, 260, w(w(s, 1042, r(s, 1041)), 1538, 0), base, len)));
fn yaml_loop_step(s:ints, i:int, base:int, len:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1041) >= base + len) ? s : yaml_loop_body(s, base, len);
fn parse_yaml_run(s:ints, base:int, len:int) -> ints =
  r(s, 1024) != 0 ? s : iterate(yaml_loop_step, 64, w(s, 1041, base), base, len);
fn parse_yaml(s:ints, base:int, len:int) -> ints =
  parse_yaml_run(check_common(reset_state(s, 2), base, len), base, len);

// ---------------------------------------------------------------------------
// Gate recording & buffer-writer helpers (all single-use linear!)
// ---------------------------------------------------------------------------
fn rec_fail(s:ints, idx:int, ok:int) -> ints =
  ok == 0 ? w(s, 7939, idx) : s;
fn rec_w(s:ints, idx:int, ok:int) -> ints =
  rec_fail(w(w(s, 7944 + idx - 1, ok), 7938, r(s, 7938) + 1), idx, ok);
fn rec(s:ints, idx:int, ok:int) -> ints = rec_w(s, idx, ok);

fn p(s:ints, off:int, val:int) -> ints = w(s, off, val);
fn fill_step(s:ints, i:int, off:int, val:int) -> ints = w(s, off + i, val);
fn fill_bytes(s:ints, off:int, n:int, val:int) -> ints = iterate(fill_step, n, s, off, val);

fn put_str_name_app(s:ints, o:int) -> ints =
  p(p(p(p(p(p(p(p(p(p(p(p(p(s,
    o, 110), o+1, 97), o+2, 109), o+3, 101), o+4, 32), o+5, 61), o+6, 32),
    o+7, 34), o+8, 97), o+9, 112), o+10, 112), o+11, 34), o+12, 10);
fn put_port_8080(s:ints, o:int) -> ints =
  p(p(p(p(p(p(p(p(p(p(p(p(s,
    o, 112), o+1, 111), o+2, 114), o+3, 116), o+4, 32), o+5, 61), o+6, 32),
    o+7, 56), o+8, 48), o+9, 56), o+10, 48), o+11, 10);
fn put_en_true(s:ints, o:int) -> ints =
  p(p(p(p(p(p(p(p(p(p(s,
    o, 101), o+1, 110), o+2, 32), o+3, 61), o+4, 32),
    o+5, 116), o+6, 114), o+7, 117), o+8, 101), o+9, 10);
fn put_hdr_t(s:ints, o:int) -> ints =
  p(p(p(p(s, o, 91), o+1, 116), o+2, 93), o+3, 10);
fn put_a_eq_1(s:ints, o:int) -> ints =
  p(p(p(p(p(p(s, o, 97), o+1, 32), o+2, 61), o+3, 32), o+4, 49), o+5, 10);
fn put_b_eq_2(s:ints, o:int) -> ints =
  p(p(p(p(p(p(s, o, 98), o+1, 32), o+2, 61), o+3, 32), o+4, 50), o+5, 10);

fn chk_err_eq(s:ints, idx:int, exp:int) -> ints =
  rec(s, idx, r(s, 1024) == exp ? 1 : 0);

// ---------------------------------------------------------------------------
// TOML v1.0 Checks (1..18)
// ---------------------------------------------------------------------------
fn r01(a:ints) -> ints = rec(a, 1, (r(a, 1024) == 0 && r(a, 1026) == 3 && r(a, 1037) == 8080 && r(a, 1036) == 1) ? 1 : 0);
fn chk_01(s:ints) -> ints = r01(parse_toml(put_en_true(put_port_8080(put_str_name_app(s, 0), 13), 25), 0, 35));

fn r02(a:ints) -> ints = rec(a, 2, (r(a, 1024) == 0 && r(a, 1027) == 1 && r(a, 1026) == 2) ? 1 : 0);
fn chk_02(s:ints) -> ints = r02(parse_toml(put_b_eq_2(put_a_eq_1(put_hdr_t(s, 0), 4), 10), 0, 16));

fn r03(a:ints) -> ints = rec(a, 3, (r(a, 1024) == 0 && r(a, 1026) == 1 && r(a, 1037) == 1) ? 1 : 0);
fn chk_03(s:ints) -> ints = r03(parse_toml(p(p(p(p(p(p(p(p(s, 0, 97), 1, 46), 2, 98), 3, 32), 4, 61), 5, 32), 6, 49), 7, 10), 0, 8));

fn r04(a:ints) -> ints = rec(a, 4, (r(a, 1024) == 0 && r(a, 1026) == 2) ? 1 : 0);
fn chk_04(s:ints) -> ints = r04(parse_toml(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(s,
  0, 34), 1, 97), 2, 46), 3, 98), 4, 34), 5, 32), 6, 61), 7, 32), 8, 49), 9, 10),
  10, 39), 11, 99), 12, 32), 13, 100), 14, 39), 15, 32), 16, 61), 17, 32), 18, 50), 19, 10), 0, 20));

fn r05(a:ints) -> ints = rec(a, 5, (r(a, 1024) == 0 && r(a, 1028) == 2 && r(a, 1026) == 2) ? 1 : 0);
fn chk_05(s:ints) -> ints = r05(parse_toml(
  put_a_eq_1(p(p(p(p(p(p(put_a_eq_1(p(p(p(p(p(p(s,
    0, 91), 1, 91), 2, 116), 3, 93), 4, 93), 5, 10), 6),
    12, 91), 13, 91), 14, 116), 15, 93), 16, 93), 17, 10), 18), 0, 24));

fn r06(a:ints) -> ints = rec(a, 6, (r(a, 1024) == 0 && r(a, 1031) == 1) ? 1 : 0);
fn chk_06(s:ints) -> ints = r06(parse_toml(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(s,
  0, 97), 1, 32), 2, 61), 3, 32), 4, 34), 5, 104), 6, 92), 7, 110),
  8, 105), 9, 92), 10, 34), 11, 92), 12, 92), 13, 34), 14, 10), 15, 10), 0, 15));

fn r07(a:ints) -> ints = rec(a, 7, (r(a, 1024) == 0 && r(a, 1031) == 1) ? 1 : 0);
fn chk_07(s:ints) -> ints = r07(parse_toml(p(p(p(p(p(p(p(p(p(p(p(p(s,
  0, 97), 1, 32), 2, 61), 3, 32), 4, 39), 5, 99), 6, 58), 7, 92),
  8, 110), 9, 111), 10, 39), 11, 10), 0, 12));

fn r08(a:ints) -> ints = rec(a, 8, (r(a, 1024) == 0 && r(a, 1031) == 5) ? 1 : 0);
fn chk_08(s:ints) -> ints = r08(parse_toml(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(s,
  0, 97), 1, 32), 2, 61), 3, 32), 4, 91), 5, 49), 6, 44), 7, 32),
  8, 50), 9, 44), 10, 32), 11, 34), 12, 120), 13, 34), 14, 93), 15, 10), 0, 16));

fn r09(a:ints) -> ints = rec(a, 9, (r(a, 1024) == 0 && r(a, 1026) == 2 && r(a, 1037) == 1000) ? 1 : 0);
fn chk_09(s:ints) -> ints = r09(parse_toml(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(s,
  0, 97), 1, 32), 2, 61), 3, 32), 4, 45), 5, 52), 6, 50), 7, 10),
  8, 98), 9, 32), 10, 61), 11, 32), 12, 43), 13, 49), 14, 95), 15, 48), 16, 48), 17, 48), 18, 10), 0, 19));

fn r10(a:ints) -> ints = rec(a, 10, (r(a, 1024) == 0 && r(a, 1035) == 2 && r(a, 1026) == 1) ? 1 : 0);
fn chk_10(s:ints) -> ints = r10(parse_toml(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(s,
  0, 35), 1, 32), 2, 99), 3, 10),
  4, 97), 5, 32), 6, 61), 7, 32), 8, 49), 9, 32), 10, 35), 11, 32), 12, 111), 13, 107), 14, 10), 0, 15));

fn chk_11(s:ints) -> ints = chk_err_eq(parse_toml(put_a_eq_1(put_a_eq_1(s, 0), 6), 0, 12), 11, 12);
fn chk_12(s:ints) -> ints = chk_err_eq(parse_toml(put_hdr_t(put_a_eq_1(put_hdr_t(s, 0), 4), 10), 0, 14), 12, 13);
fn chk_13(s:ints) -> ints = chk_err_eq(parse_toml(put_hdr_t(p(p(p(p(p(p(s, 0, 116), 1, 32), 2, 61), 3, 32), 4, 49), 5, 10), 6), 0, 10), 13, 13);
fn chk_14(s:ints) -> ints = chk_err_eq(parse_toml(p(p(p(p(p(p(s, 0, 33), 1, 32), 2, 61), 3, 32), 4, 49), 5, 10), 0, 6), 14, 10);

fn c15_b(a:ints, e1:int) -> ints = rec(a, 15, (e1 == 7 && r(a, 1024) == 8) ? 1 : 0);
fn c15_a(a:ints) -> ints = c15_b(parse_toml(p(p(p(p(p(p(a, 0, 97), 1, 32), 2, 61), 3, 32), 4, 34), 5, 92), 0, 6), r(a, 1024));
fn chk_15(s:ints) -> ints = c15_a(parse_toml(p(p(p(p(p(p(p(p(s, 0, 97), 1, 32), 2, 61), 3, 32), 4, 34), 5, 92), 6, 113), 7, 34), 0, 8));

fn chk_16(s:ints) -> ints = chk_err_eq(parse_toml(p(p(p(p(p(p(p(p(p(p(s, 0, 97), 1, 32), 2, 61), 3, 32), 4, 91), 5, 49), 6, 44), 7, 32), 8, 50), 9, 10), 0, 10), 16, 15);

fn c17_b(a:ints, e1:int) -> ints = rec(a, 17, (e1 == 2 && r(a, 1024) == 3) ? 1 : 0);
fn c17_a(a:ints) -> ints = c17_b(parse_toml(p(put_a_eq_1(a, 0), 5, 13), 0, 6), r(a, 1024));
fn chk_17(s:ints) -> ints = c17_a(parse_toml(p(put_a_eq_1(s, 0), 5, 0), 0, 6));

fn c18_b(a:ints, e1:int) -> ints = rec(a, 18, (e1 == 5 && r(a, 1024) == 4) ? 1 : 0);
fn c18_a(a:ints) -> ints = c18_b(parse_toml(a, 0, 1025), r(a, 1024));
fn chk_18(s:ints) -> ints = c18_a(parse_toml(fill_bytes(s, 0, 260, 97), 0, 260));

// ---------------------------------------------------------------------------
// YAML 1.2 Strict Subset Checks (19..34)
// ---------------------------------------------------------------------------
fn r19(a:ints) -> ints = rec(a, 19, (r(a, 1024) == 0 && r(a, 1026) == 2) ? 1 : 0);
fn chk_19(s:ints) -> ints = r19(parse_yaml(p(p(p(p(p(p(p(p(p(p(s, 0, 107), 1, 58), 2, 32), 3, 49), 4, 10), 5, 109), 6, 58), 7, 32), 8, 50), 9, 10), 0, 10));

fn r20(a:ints) -> ints = rec(a, 20, (r(a, 1024) == 0 && r(a, 1026) == 3 && r(a, 1030) >= 2) ? 1 : 0);
fn chk_20(s:ints) -> ints = r20(parse_yaml(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(s,
  0, 100), 1, 98), 2, 58), 3, 10),
  4, 32), 5, 32), 6, 104), 7, 58), 8, 32), 9, 120), 10, 10),
  11, 32), 12, 32), 13, 112), 14, 58), 15, 32), 16, 49), 17, 10), 0, 18));

fn r21(a:ints) -> ints = rec(a, 21, (r(a, 1024) == 0 && r(a, 1029) == 2) ? 1 : 0);
fn chk_21(s:ints) -> ints = r21(parse_yaml(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(s,
  0, 115), 1, 58), 2, 10),
  3, 32), 4, 32), 5, 45), 6, 32), 7, 97), 8, 10),
  9, 32), 10, 32), 11, 45), 12, 32), 13, 98), 14, 10), 0, 15));

fn r22(a:ints) -> ints = rec(a, 22, (r(a, 1024) == 0 && r(a, 1026) == 2) ? 1 : 0);
fn chk_22(s:ints) -> ints = r22(parse_yaml(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(s,
  0, 97), 1, 58), 2, 32), 3, 91), 4, 49), 5, 44), 6, 50), 7, 93), 8, 10),
  9, 98), 10, 58), 11, 32), 12, 123), 13, 107), 14, 58), 15, 32), 16, 49), 17, 125), 18, 10), 0, 19));

fn r23(a:ints) -> ints = rec(a, 23, (r(a, 1024) == 0 && r(a, 1026) == 2 && r(a, 1031) == 1) ? 1 : 0);
fn chk_23(s:ints) -> ints = r23(parse_yaml(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(s,
  0, 113), 1, 58), 2, 32), 3, 34), 4, 104), 5, 105), 6, 34), 7, 10),
  8, 114), 9, 58), 10, 32), 11, 39), 12, 121), 13, 101), 14, 115), 15, 39), 16, 10), 17, 10), 0, 17));

fn r24(a:ints) -> ints = rec(a, 24, (r(a, 1024) == 0 && r(a, 1026) == 4 && r(a, 1031) == 4) ? 1 : 0);
fn chk_24(s:ints) -> ints = r24(parse_yaml(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(s,
  0, 97), 1, 58), 2, 32), 3, 116), 4, 114), 5, 117), 6, 101), 7, 10),
  8, 98), 9, 58), 10, 32), 11, 102), 12, 97), 13, 108), 14, 115), 15, 101), 16, 10),
  17, 99), 18, 58), 19, 32), 20, 110), 21, 117), 22, 108), 23, 108), 24, 10),
  25, 100), 26, 58), 27, 32), 28, 126), 29, 10), 0, 30));

fn c25_d(a:ints, e1:int, e2:int, e3:int) -> ints = rec(a, 25, (e1 == 20 && e2 == 20 && e3 == 20 && r(a, 1024) == 20) ? 1 : 0);
fn c25_c(a:ints, e1:int, e2:int) -> ints = c25_d(parse_yaml(p(p(p(p(p(p(p(a, 0, 102), 1, 58), 2, 32), 3, 111), 4, 102), 5, 102), 6, 10), 0, 7), e1, e2, r(a, 1024));
fn c25_b(a:ints, e1:int) -> ints = c25_c(parse_yaml(p(p(p(p(p(p(a, 0, 102), 1, 58), 2, 32), 3, 111), 4, 110), 5, 10), 0, 6), e1, r(a, 1024));
fn c25_a(a:ints) -> ints = c25_b(parse_yaml(p(p(p(p(p(p(a, 0, 102), 1, 58), 2, 32), 3, 110), 4, 111), 5, 10), 0, 6), r(a, 1024));
fn chk_25(s:ints) -> ints = c25_a(parse_yaml(p(p(p(p(p(p(p(s, 0, 102), 1, 58), 2, 32), 3, 121), 4, 101), 5, 115), 6, 10), 0, 7));

fn r26(a:ints) -> ints = rec(a, 26, (r(a, 1024) == 0 && r(a, 1049) == 1) ? 1 : 0);
fn chk_26(s:ints) -> ints = r26(parse_yaml(p(p(p(p(p(p(p(p(p(p(p(p(s,
  0, 107), 1, 58), 2, 32), 3, 195), 4, 169), 5, 10),
  6, 109), 7, 58), 8, 32), 9, 208), 10, 176), 11, 10), 0, 12));

fn c27_c(a:ints, e1:int, e2:int) -> ints = rec(a, 27, (e1 == 6 && e2 == 6 && r(a, 1024) == 6) ? 1 : 0);
fn c27_b(a:ints, e1:int) -> ints = c27_c(parse_yaml(p(p(p(p(p(p(p(a, 0, 107), 1, 58), 2, 32), 3, 224), 4, 128), 5, 128), 6, 10), 0, 7), e1, r(a, 1024));
fn c27_a(a:ints) -> ints = c27_b(parse_yaml(p(p(p(p(p(p(a, 0, 107), 1, 58), 2, 32), 3, 192), 4, 175), 5, 10), 0, 6), r(a, 1024));
fn chk_27(s:ints) -> ints = c27_a(parse_yaml(p(p(p(p(p(s, 0, 107), 1, 58), 2, 32), 3, 255), 4, 10), 0, 5));

fn chk_28(s:ints) -> ints = chk_err_eq(parse_yaml(p(p(p(p(p(s, 0, 9), 1, 97), 2, 58), 3, 49), 4, 10), 0, 5), 28, 16);
fn chk_29(s:ints) -> ints = chk_err_eq(parse_yaml(p(p(p(p(p(p(p(p(p(p(s, 0, 97), 1, 58), 2, 32), 3, 49), 4, 10), 5, 97), 6, 58), 7, 32), 8, 50), 9, 10), 0, 10), 29, 19);

fn chk_30(s:ints) -> ints = chk_err_eq(parse_yaml(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(s,
  0, 97), 1, 58), 2, 10),
  3, 32), 4, 32), 5, 32), 6, 32), 7, 98), 8, 58), 9, 32), 10, 49), 11, 10),
  12, 32), 13, 32), 14, 99), 15, 58), 16, 32), 17, 50), 0, 18), 30, 17);

fn chk_31(s:ints) -> ints = chk_err_eq(parse_yaml(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(s,
  0, 97), 1, 58), 2, 32), 3, 91), 4, 91), 5, 91), 6, 91), 7, 91), 8, 91), 9, 91), 10, 91), 11, 91),
  12, 93), 13, 93), 14, 93), 15, 93), 16, 93), 17, 93), 18, 93), 0, 19), 31, 21);

fn chk_32(s:ints) -> ints = chk_err_eq(parse_yaml(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(p(s,
  0, 97), 1, 58), 2, 32), 3, 91),
  4, 42), 5, 120), 6, 44), 7, 42), 8, 120), 9, 44), 10, 42), 11, 120), 12, 44),
  13, 42), 14, 120), 15, 44), 16, 42), 17, 120), 18, 93), 19, 10), 20, 10), 0, 20), 32, 22);

fn c33_b(a:ints, e1:int) -> ints = rec(a, 33, (e1 == 23 && r(a, 1024) == 23) ? 1 : 0);
fn c33_a(a:ints) -> ints = c33_b(parse_yaml(p(p(p(p(p(p(p(a, 0, 97), 1, 58), 2, 32), 3, 123), 4, 107), 5, 58), 6, 32), 0, 7), r(a, 1024));
fn chk_33(s:ints) -> ints = c33_a(parse_yaml(p(p(p(p(p(p(s, 0, 97), 1, 58), 2, 32), 3, 91), 4, 49), 5, 44), 0, 6));

fn c34_c(a:ints, e1:int, e2:int) -> ints = rec(a, 34, (e1 == 2 && e2 == 3 && r(a, 1024) == 5) ? 1 : 0);
fn c34_b(a:ints, e1:int) -> ints = c34_c(parse_yaml(fill_bytes(a, 0, 260, 120), 0, 260), e1, r(a, 1024));
fn c34_a(a:ints) -> ints = c34_b(parse_yaml(p(p(p(p(p(p(a, 0, 107), 1, 58), 2, 32), 3, 49), 4, 13), 5, 107), 0, 6), r(a, 1024));
fn chk_34(s:ints) -> ints = c34_a(parse_yaml(p(p(p(p(p(s, 0, 107), 1, 58), 2, 32), 3, 0), 4, 10), 0, 5));

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn finish_w(s:ints, passed:int, total:int, toml_ok:int, yaml_ok:int) -> ints =
  w(w(w(w(w(w(w(s, 7937, passed), 7938, total), 7940, toml_ok), 7941, yaml_ok),
    7942, 1), 7943, 1498697036),
    7936, (passed == 34 && total == 34 && toml_ok == 1 && yaml_ok == 1) ? 1 : 0);
fn finish_s2(s:ints) -> ints =
  finish_w(s, r(s, 1598) + r(s, 1597), r(s, 7938), r(s, 1598) == 18 ? 1 : 0, r(s, 1597) == 16 ? 1 : 0);
fn finish(s:ints) -> ints =
  finish_s2(iterate(sum_range_step, 16, w(iterate(sum_range_step, 18, w(s, 1598, 0), 7944, 1598), 1597, 0), 7962, 1597));

fn run_toml_1(s:ints) -> ints = chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s)))))))));
fn run_toml_2(s:ints) -> ints = chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(chk_12(chk_11(chk_10(s)))))))));
fn run_yaml_1(s:ints) -> ints = chk_26(chk_25(chk_24(chk_23(chk_22(chk_21(chk_20(chk_19(s))))))));
fn run_yaml_2(s:ints) -> ints = chk_34(chk_33(chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(s))))))));

fn main(s:ints) -> ints =
  finish(run_yaml_2(run_yaml_1(run_toml_2(run_toml_1(zero_range(zero_range(s, 7936, 48), 0, 1024))))));
