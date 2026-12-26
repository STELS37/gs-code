// Standalone Pure-GS Zero-Libc RFC 6570 URI Template Expander & URL Canonicalizer Gate
// Subsystem: selfhost-pure-gs/integrations/uri-template-rfc6570-pure-gs/uri_template_rfc6570_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Pure flat `iterate(...)` loops (zero recursion,
// zero `record`, zero bit-31 shifts, unconditional `wr()`, single-use linear `s:ints`).
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..511]     : Input template / URL byte buffer (1 byte per i32 word, & 255)
//   s[512..1023]  : Variable value byte arena
//   s[1024..1071] : State & outputs
//     1024 = err_code (0=OK, 1=EMPTY_TPL, 2=UNCLOSED_BRACE, 3=NESTED_BRACE,
//                      4=STRAY_CLOSE, 5=EMPTY_EXPR, 6=BAD_VARNAME, 7=BAD_PREFIX_ZERO,
//                      8=BAD_PREFIX_CHAR, 9=BAD_PREFIX_RANGE, 10=BAD_MOD_COMBO,
//                      11=OUT_OVERFLOW, 12=BAD_PCT)
//     1025 = out_len (expanded URI length in s[2048..])
//     1026 = expr_op (0=none, 1=+, 2=#, 3=., 4=/, 5=;, 6=?, 7=&)
//     1027 = first_sep
//     1028 = join_sep
//     1029 = named (0/1)
//     1030 = ifemp (0 or 61 '=')
//     1031 = allow_reserved (0/1)
//     1032 = has_emitted (0/1)
//     1033 = in_expr (0/1)
//     1034 = expr_start
//     1035 = canon_len (canonicalized URL length in s[3072..])
//     1036 = var_count
//   s[1536..1599] : Scratch scalars
//   s[1600..1695] : Variable table (up to 16 entries x 6 words:
//                   name_off, name_len, kind(0=undef,1=scalar,2=list,3=empty), val_off, val_len, list_base_or_cnt)
//   s[1700..1763] : List item (off, len) pairs (up to 32 items)
//   s[1764..1827] : Dot-segment stack (up to 32 (off, len) pairs)
//   s[2048..3071] : Template expander output buffer
//   s[3072..4095] : URL canonicalizer output buffer
//   s[7936..7943] : Summary (overall_ok, passed, total, last_fail, tpl_ok, canon_ok, abi_ver, magic)
//   s[7944..7991] : Per-check PASS(1)/FAIL(0) flags for checks 1..48
//   magic = 0x55543635 ("UT65") = 1431582261, abi_ver = 1

// ---------------------------------------------------------------------------
// Low-level linear helpers (unconditional wr/rd)
// ---------------------------------------------------------------------------
fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn rb(s:ints, i:int) -> int = rd(s, i) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = wr(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn set_err(s:ints, code:int) -> ints =
  rd(s, 1024) == 0 ? wr(s, 1024, code) : s;

fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_upper(c:int) -> int = (c >= 65 && c <= 90) ? 1 : 0;
fn is_lower(c:int) -> int = (c >= 97 && c <= 122) ? 1 : 0;
fn is_alpha(c:int) -> int = (is_upper(c) == 1 || is_lower(c) == 1) ? 1 : 0;
fn is_hex(c:int) -> int = (is_digit(c) == 1 || (c >= 65 && c <= 70) || (c >= 97 && c <= 102)) ? 1 : 0;
fn to_lower(c:int) -> int = is_upper(c) == 1 ? (c + 32) : c;
fn to_upper(c:int) -> int = is_lower(c) == 1 ? (c - 32) : c;

fn hex_val(c:int) -> int =
  is_digit(c) == 1 ? (c - 48) :
  (c >= 65 && c <= 70) ? (c - 55) : (c - 87);

fn hex_up(v:int) -> int =
  let x = v & 15 in
  x < 10 ? (48 + x) : (55 + x);

// RFC 3986 unreserved: ALPHA / DIGIT / "-" / "." / "_" / "~"
fn is_unreserved(c:int) -> int =
  (is_alpha(c) == 1 || is_digit(c) == 1 || c == 45 || c == 46 || c == 95 || c == 126) ? 1 : 0;

// RFC 3986 reserved: gen-delims / sub-delims
fn is_reserved(c:int) -> int =
  (c == 58 || c == 47 || c == 63 || c == 35 || c == 91 || c == 93 || c == 64 ||
   c == 33 || c == 36 || c == 38 || c == 39 || c == 40 || c == 41 || c == 42 ||
   c == 43 || c == 44 || c == 59 || c == 61) ? 1 : 0;

fn emit_byte(s:ints, dst_base:int, len_slot:int, c:int) -> ints =
  let p = rd(s, len_slot) in
  p >= 1020 ? set_err(s, 11) :
  let s1 = wr(s, dst_base + p, c & 255) in
  wr(s1, len_slot, p + 1);

fn emit_pct(s:ints, dst_base:int, len_slot:int, c:int) -> ints =
  let hi = hex_up((c >> 4) & 15) in
  let lo = hex_up(c & 15) in
  let s1 = emit_byte(s, dst_base, len_slot, 37) in
  let s2 = emit_byte(s1, dst_base, len_slot, hi) in
  emit_byte(s2, dst_base, len_slot, lo);

fn emit_enc_step(s:ints, i:int, src:int, allow_res:int) -> ints =
  let c = rb(s, src + i) in
  is_unreserved(c) == 1 ? emit_byte(s, 2048, 1025, c) :
  (allow_res == 1 && is_reserved(c) == 1) ? emit_byte(s, 2048, 1025, c) :
  emit_pct(s, 2048, 1025, c);

fn emit_encoded(s:ints, src:int, n:int, allow_res:int) -> ints =
  n <= 0 ? s : iterate(emit_enc_step, n, s, src, allow_res);

fn emit_raw_step(s:ints, i:int, src:int, dst_base:int, len_slot:int) -> ints =
  emit_byte(s, dst_base, len_slot, rb(s, src + i));

fn emit_raw(s:ints, src:int, n:int, dst_base:int, len_slot:int) -> ints =
  n <= 0 ? s : iterate(emit_raw_step, n, s, src, dst_base, len_slot);

// ---------------------------------------------------------------------------
// Variable table lookup (exact match against s[1600..1695])
// Scratch: 1536=match_idx (-1 if not found), 1537=eq_flag
// ---------------------------------------------------------------------------
fn cmp_eq_step(s:ints, i:int, off_a:int, off_b:int) -> ints =
  rb(s, off_a + i) == rb(s, off_b + i) ? s : wr(s, 1537, 0);

fn match_var_finish(s:ints, i:int) -> ints =
  rd(s, 1537) == 1 ? wr(s, 1536, i) : s;

fn match_var_step(s:ints, i:int, q_off:int, q_len:int) -> ints =
  rd(s, 1536) != -1 ? s :
  let base = 1600 + i * 6 in
  let v_len = rd(s, base + 1) in
  v_len != q_len ? s :
  match_var_finish(iterate(cmp_eq_step, q_len, wr(s, 1537, 1), rd(s, base), q_off), i);

fn find_var(s:ints, q_off:int, q_len:int) -> ints =
  let vc = rd(s, 1036) in
  iterate(match_var_step, vc, wr(s, 1536, -1), q_off, q_len);

// ---------------------------------------------------------------------------
// Operator configuration (RFC 6570 §2.2 & Appendix A)
// ---------------------------------------------------------------------------
fn cfg_op(s:ints, op:int, fsep:int, jsep:int, named:int, ifemp:int, ares:int) -> ints =
  wr(wr(wr(wr(wr(wr(s, 1026, op), 1027, fsep), 1028, jsep), 1029, named), 1030, ifemp), 1031, ares);

fn parse_expr_op(s:ints, off:int, len:int) -> ints =
  let c = rb(s, off) in
  c == 43 ? cfg_op(s, 1, 0, 44, 0, 0, 1) :    // '+'
  c == 35 ? cfg_op(s, 2, 35, 44, 0, 0, 1) :   // '#'
  c == 46 ? cfg_op(s, 3, 46, 46, 0, 0, 0) :   // '.'
  c == 47 ? cfg_op(s, 4, 47, 47, 0, 0, 0) :   // '/'
  c == 59 ? cfg_op(s, 5, 59, 59, 1, 0, 0) :   // ';'
  c == 63 ? cfg_op(s, 6, 63, 38, 1, 61, 0) :  // '?'
  c == 38 ? cfg_op(s, 7, 38, 38, 1, 61, 0) :  // '&'
  cfg_op(s, 0, 0, 44, 0, 0, 0);

// ---------------------------------------------------------------------------
// Varname & modifier validator/parser
// Scratch: 1540=colon_pos(-1), 1541=star_pos(-1), 1542=prefix_val, 1543=prev_dot
// ---------------------------------------------------------------------------
fn find_mod_step(s:ints, i:int, off:int) -> ints =
  let c = rb(s, off + i) in
  c == 58 ? (rd(s, 1540) == -1 ? wr(s, 1540, i) : set_err(s, 8)) :
  c == 42 ? (rd(s, 1541) == -1 ? wr(s, 1541, i) : set_err(s, 10)) : s;

fn varname_chk_step(s:ints, i:int, off:int, nlen:int) -> ints =
  let c = rb(s, off + i) in
  i == 0 ? ((is_alpha(c) == 1 || c == 95) ? wr(s, 1543, 0) : set_err(s, 6)) :
  c == 46 ? ((rd(s, 1543) == 1 || i + 1 == nlen) ? set_err(s, 6) : wr(s, 1543, 1)) :
  (is_alpha(c) == 1 || is_digit(c) == 1 || c == 95) ? wr(s, 1543, 0) : set_err(s, 6);

fn prefix_parse_step(s:ints, i:int, off:int) -> ints =
  let c = rb(s, off + i) in
  is_digit(c) == 0 ? set_err(s, 8) :
  let v = rd(s, 1542) * 10 + (c - 48) in
  v > 9999 ? set_err(s, 9) : wr(s, 1542, v);

fn parse_prefix_len(s:ints, off:int, plen:int) -> ints =
  (plen <= 0 || plen > 4) ? set_err(s, 8) :
  rb(s, off) == 48 ? set_err(s, 7) :
  iterate(prefix_parse_step, plen, wr(s, 1542, 0), off);

// ---------------------------------------------------------------------------
// Expand one variable value (scalar or list, with optional prefix or explode)
// ---------------------------------------------------------------------------
fn emit_sep(s:ints) -> ints =
  let he = rd(s, 1032) in
  let sep = he == 0 ? rd(s, 1027) : rd(s, 1028) in
  let s1 = sep > 0 ? emit_byte(s, 2048, 1025, sep) : s in
  wr(s1, 1032, 1);

fn emit_named_suffix(s:ints, eff_len:int) -> ints =
  eff_len == 0 ? (rd(s, 1030) > 0 ? emit_byte(s, 2048, 1025, rd(s, 1030)) : s) :
  emit_byte(s, 2048, 1025, 61);

fn emit_named_prefix(s:ints, n_off:int, n_len:int, eff_len:int) -> ints =
  rd(s, 1029) == 0 ? s :
  emit_named_suffix(emit_raw(s, n_off, n_len, 2048, 1025), eff_len);

fn emit_encoded_cur(s:ints, v_off:int, eff_len:int) -> ints =
  emit_encoded(s, v_off, eff_len, rd(s, 1031));

fn emit_scalar_val(s:ints, n_off:int, n_len:int, v_off:int, v_len:int, prefix:int) -> ints =
  let eff_len = (prefix > 0 && prefix < v_len) ? prefix : v_len in
  emit_encoded_cur(emit_named_prefix(emit_sep(s), n_off, n_len, eff_len), v_off, eff_len);

fn emit_list_unexploded_step(s:ints, i:int, lbase:int) -> ints =
  let item_off = rd(s, 1700 + (lbase + i) * 2) in
  let item_len = rd(s, 1700 + (lbase + i) * 2 + 1) in
  emit_encoded_cur(i > 0 ? emit_byte(s, 2048, 1025, 44) : s, item_off, item_len);

fn emit_list_exploded_step(s:ints, i:int, lbase:int, n_off:int, n_len:int) -> ints =
  let item_off = rd(s, 1700 + (lbase + i) * 2) in
  let item_len = rd(s, 1700 + (lbase + i) * 2 + 1) in
  emit_scalar_val(s, n_off, n_len, item_off, item_len, 0);

fn emit_list_after_sep(s:ints, n_off:int, n_len:int, lbase:int, lcnt:int) -> ints =
  let s1 = rd(s, 1029) == 1 ? emit_byte(emit_raw(s, n_off, n_len, 2048, 1025), 2048, 1025, 61) : s in
  iterate(emit_list_unexploded_step, lcnt, s1, lbase);

fn emit_list_val(s:ints, n_off:int, n_len:int, lbase:int, lcnt:int, explode:int) -> ints =
  lcnt <= 0 ? s :
  explode == 1 ? iterate(emit_list_exploded_step, lcnt, s, lbase, n_off, n_len) :
  emit_list_after_sep(emit_sep(s), n_off, n_len, lbase, lcnt);

fn expand_var_by_idx(s:ints, idx:int, prefix:int, explode:int) -> ints =
  let base = 1600 + idx * 6 in
  let kind = rd(s, base + 2) in
  let n_off = rd(s, base) in
  let n_len = rd(s, base + 1) in
  let v_off = rd(s, base + 3) in
  let v_len = rd(s, base + 4) in
  let lcnt = rd(s, base + 5) in
  kind == 0 ? s :
  kind == 1 ? emit_scalar_val(s, n_off, n_len, v_off, v_len, prefix) :
  kind == 2 ? emit_list_val(s, n_off, n_len, v_off, lcnt, explode) :
  kind == 3 ? emit_scalar_val(s, n_off, n_len, 0, 0, 0) : s;

fn maybe_parse_prefix(s:ints, off:int, len:int, cp:int) -> ints =
  rd(s, 1024) != 0 ? s :
  cp != -1 ? parse_prefix_len(s, off + cp + 1, len - cp - 1) : s;

fn maybe_expand_idx(s:ints, sp:int) -> ints =
  let idx = rd(s, 1536) in
  idx == -1 ? s : expand_var_by_idx(s, idx, rd(s, 1542), sp != -1 ? 1 : 0);

fn maybe_expand_found(s:ints, off:int, nlen:int, sp:int) -> ints =
  rd(s, 1024) != 0 ? s :
  maybe_expand_idx(find_var(s, off, nlen), sp);

fn varspec_after_mods(s:ints, off:int, len:int) -> ints =
  rd(s, 1024) != 0 ? s :
  let cp = rd(s, 1540) in
  let sp = rd(s, 1541) in
  (cp != -1 && sp != -1) ? set_err(s, 10) :
  (sp != -1 && sp + 1 != len) ? set_err(s, 10) :
  let nlen = cp != -1 ? cp : (sp != -1 ? sp : len) in
  nlen <= 0 ? set_err(s, 6) :
  maybe_expand_found(maybe_parse_prefix(iterate(varname_chk_step, nlen, wr(s, 1543, 0), off, nlen), off, len, cp), off, nlen, sp);

fn expand_one_varspec_core(s:ints, off:int, len:int) -> ints =
  varspec_after_mods(iterate(find_mod_step, len, wr(wr(wr(s, 1540, -1), 1541, -1), 1542, 0), off), off, len);

fn expand_one_varspec(s:ints, off:int, len:int) -> ints =
  rd(s, 1024) != 0 ? s :
  len <= 0 ? set_err(s, 6) :
  expand_one_varspec_core(s, off, len);

// Split varspecs on ',' inside expression [v_off, v_off + v_len)
// Scratch: 1548=cur_start
fn expr_split_step(s:ints, i:int, v_off:int) -> ints =
  let c = rb(s, v_off + i) in
  c == 44 ?
    let st = rd(s, 1548) in
    wr(expand_one_varspec(s, v_off + st, i - st), 1548, i + 1) : s;

fn eeb_tail(s:ints, v_off:int, v_len:int) -> ints =
  let st = rd(s, 1548) in
  expand_one_varspec(s, v_off + st, v_len - st);

fn eeb_after_op(s:ints, off:int, len:int) -> ints =
  let has_op = rd(s, 1026) > 0 ? 1 : 0 in
  let v_off = off + has_op in
  let v_len = len - has_op in
  v_len <= 0 ? set_err(s, 5) :
  eeb_tail(iterate(expr_split_step, v_len, wr(s, 1548, 0), v_off), v_off, v_len);

fn expand_expr_body(s:ints, off:int, len:int) -> ints =
  len <= 0 ? set_err(s, 5) :
  eeb_after_op(wr(parse_expr_op(s, off, len), 1032, 0), off, len);

// Top-level template scanner
fn tpl_scan_step(s:ints, i:int, base:int) -> ints =
  rd(s, 1024) != 0 ? s :
  let c = rb(s, base + i) in
  let in_e = rd(s, 1033) in
  in_e == 0 ?
    (c == 123 ? wr(wr(s, 1033, 1), 1034, i + 1) :
     c == 125 ? set_err(s, 4) :
     emit_byte(s, 2048, 1025, c)) :
    (c == 123 ? set_err(s, 3) :
     c == 125 ?
       let est = rd(s, 1034) in
       wr(expand_expr_body(s, base + est, i - est), 1033, 0) : s);

fn tpl_check_unclosed(s:ints) -> ints =
  rd(s, 1033) == 1 ? set_err(s, 2) : s;

fn expand_template(s:ints, base:int, n:int) -> ints =
  let s0 = zero_range(s, 1024, 12) in
  n <= 0 ? set_err(s0, 1) :
  tpl_check_unclosed(iterate(tpl_scan_step, n, s0, base));

// ---------------------------------------------------------------------------
// URL Canonicalizer (RFC 3986 §6.2) -> s[3072..4095], len in s[1035]
// Scratch: 1560=colon_pos, 1561=auth_end, 1562=port_colon, 1563=port_val,
//          1564=scheme_kind(1=http,2=https,0=other), 1565=seg_depth, 1566=seg_start
// ---------------------------------------------------------------------------
fn find1_step(s:ints, i:int, base:int, target:int, dst:int) -> ints =
  (rd(s, dst) == -1 && rb(s, base + i) == target) ? wr(s, dst, i) : s;

fn find1(s:ints, base:int, n:int, target:int, dst:int) -> ints =
  iterate(find1_step, n, wr(s, dst, -1), base, target, dst);

fn find_auth_end_step(s:ints, i:int, base:int, dst:int) -> ints =
  let c = rb(s, base + i) in
  (rd(s, dst) == -1 && (c == 47 || c == 63 || c == 35)) ? wr(s, dst, i) : s;

fn canon_lower_step(s:ints, i:int, src:int) -> ints =
  emit_byte(s, 3072, 1035, to_lower(rb(s, src + i)));

// Canonicalize percent-encoded stream: decode unreserved, uppercase %XX, reject bad %
// Scratch: 1570=skip_cnt
fn canon_pct_step(s:ints, i:int, src:int, n:int) -> ints =
  let sk = rd(s, 1570) in
  sk > 0 ? wr(s, 1570, sk - 1) :
  let c = rb(s, src + i) in
  c != 37 ? emit_byte(s, 3072, 1035, c) :
  (i + 2 >= n) ? set_err(s, 12) :
  let h1 = rb(s, src + i + 1) in
  let h2 = rb(s, src + i + 2) in
  (is_hex(h1) == 0 || is_hex(h2) == 0) ? set_err(s, 12) :
  let dec = hex_val(h1) * 16 + hex_val(h2) in
  let s1 = is_unreserved(dec) == 1 ?
    emit_byte(s, 3072, 1035, dec) :
    emit_byte(emit_byte(emit_byte(s, 3072, 1035, 37), 3072, 1035, to_upper(h1)), 3072, 1035, to_upper(h2)) in
  wr(s1, 1570, 2);

fn canon_pct(s:ints, src:int, n:int) -> ints =
  n <= 0 ? s : iterate(canon_pct_step, n, wr(s, 1570, 0), src, n);

// Path dot-segment normalization emitting directly with canon_pct
fn is_dot(s:ints, off:int, len:int) -> int =
  (len == 1 && rb(s, off) == 46) ? 1 : 0;

fn is_dotdot(s:ints, off:int, len:int) -> int =
  (len == 2 && rb(s, off) == 46 && rb(s, off + 1) == 46) ? 1 : 0;

fn cseg_push_pop(s:ints, off:int, len:int) -> ints =
  len == 0 ? s :
  is_dot(s, off, len) == 1 ? s :
  is_dotdot(s, off, len) == 1 ?
    (rd(s, 1565) > 0 ? wr(s, 1565, rd(s, 1565) - 1) : s) :
  let d = rd(s, 1565) in
  d >= 32 ? set_err(s, 11) :
  wr(wr(wr(s, 1764 + d * 2, off), 1764 + d * 2 + 1, len), 1565, d + 1);

fn cpath_split_step(s:ints, i:int, off:int) -> ints =
  rb(s, off + i) == 47 ?
    let st = rd(s, 1566) in
    wr(cseg_push_pop(s, off + st, i - st), 1566, i + 1) : s;

fn cpath_emit_step(s:ints, i:int) -> ints =
  let so = rd(s, 1764 + i * 2) in
  let sl = rd(s, 1764 + i * 2 + 1) in
  canon_pct(emit_byte(s, 3072, 1035, 47), so, sl);

fn cpath_after_push(s:ints) -> ints =
  let d = rd(s, 1565) in
  d == 0 ? emit_byte(s, 3072, 1035, 47) : iterate(cpath_emit_step, d, s);

fn cpath_after_split(s:ints, off:int, len:int) -> ints =
  let st = rd(s, 1566) in
  cpath_after_push(cseg_push_pop(s, off + st, len - st));

fn canon_path(s:ints, off:int, len:int) -> ints =
  let s0 = wr(wr(s, 1565, 0), 1566, 0) in
  len <= 0 ? emit_byte(s0, 3072, 1035, 47) :
  cpath_after_split(iterate(cpath_split_step, len, s0, off), off, len);

fn canon_port_step(s:ints, i:int, off:int) -> ints =
  wr(s, 1563, rd(s, 1563) * 10 + (rb(s, off + i) - 48));

fn chp_after_port(s:ints, off:int, cp:int, p_len:int) -> ints =
  let sk = rd(s, 1564) in
  let pv = rd(s, 1563) in
  ((sk == 1 && pv == 80) || (sk == 2 && pv == 443)) ? s :
  emit_raw(emit_byte(s, 3072, 1035, 58), off + cp + 1, p_len, 3072, 1035);

fn chp_after_find(s:ints, off:int, len:int) -> ints =
  let cp = rd(s, 1562) in
  cp == -1 ? iterate(canon_lower_step, len, s, off) :
  let p_len = len - cp - 1 in
  chp_after_port(iterate(canon_port_step, p_len, wr(iterate(canon_lower_step, cp, s, off), 1563, 0), off + cp + 1), off, cp, p_len);

fn canon_host_port(s:ints, off:int, len:int) -> ints =
  chp_after_find(find1(s, off, len, 58, 1562), off, len);

fn cpqf_after_qp(s:ints, off:int, len:int, pq_len:int, fp:int) -> ints =
  let qp = rd(s, 1568) in
  let p_len = qp == -1 ? pq_len : qp in
  let s1 = canon_path(s, off, p_len) in
  let s2 = qp == -1 ? s1 : canon_pct(emit_byte(s1, 3072, 1035, 63), off + qp + 1, pq_len - qp - 1) in
  fp == -1 ? s2 : canon_pct(emit_byte(s2, 3072, 1035, 35), off + fp + 1, len - fp - 1);

fn cpqf_after_fp(s:ints, off:int, len:int) -> ints =
  let fp = rd(s, 1567) in
  let pq_len = fp == -1 ? len : fp in
  cpqf_after_qp(find1(s, off, pq_len, 63, 1568), off, len, pq_len, fp);

fn canon_pqf(s:ints, off:int, len:int) -> ints =
  cpqf_after_fp(find1(s, off, len, 35, 1567), off, len);

fn classify_canon_scheme(s:ints, off:int, slen:int) -> ints =
  (slen == 4 && to_lower(rb(s, off)) == 104 && to_lower(rb(s, off + 1)) == 116 &&
   to_lower(rb(s, off + 2)) == 116 && to_lower(rb(s, off + 3)) == 112) ? wr(s, 1564, 1) :
  (slen == 5 && to_lower(rb(s, off)) == 104 && to_lower(rb(s, off + 1)) == 116 &&
   to_lower(rb(s, off + 2)) == 116 && to_lower(rb(s, off + 3)) == 112 &&
   to_lower(rb(s, off + 4)) == 115) ? wr(s, 1564, 2) :
  wr(s, 1564, 0);

fn emit_canon_scheme_sep(s:ints) -> ints =
  let s1 = emit_byte(s, 3072, 1035, 58) in
  let s2 = emit_byte(s1, 3072, 1035, 47) in
  emit_byte(s2, 3072, 1035, 47);

fn canon_after_hp(s:ints, a_off:int, a_rem:int, ae:int) -> ints =
  ae == -1 ? canon_path(s, a_off + a_rem, 0) :
  canon_pqf(s, a_off + ae, a_rem - ae);

fn canon_after_ae(s:ints, a_off:int, a_rem:int) -> ints =
  let ae = rd(s, 1561) in
  let auth_len = ae == -1 ? a_rem : ae in
  canon_after_hp(canon_host_port(s, a_off, auth_len), a_off, a_rem, ae);

fn canonicalize_url_core(s:ints, base:int, n:int, sc:int) -> ints =
  let a_off = base + sc + 3 in
  let a_rem = n - sc - 3 in
  canon_after_ae(
    iterate(find_auth_end_step, a_rem,
      wr(emit_canon_scheme_sep(iterate(canon_lower_step, sc, classify_canon_scheme(s, base, sc), base)), 1561, -1),
      a_off, 1561),
    a_off, a_rem);

fn canon_after_sc(s:ints, base:int, n:int) -> ints =
  let sc = rd(s, 1560) in
  sc <= 0 ? set_err(s, 12) : canonicalize_url_core(s, base, n, sc);

fn canonicalize_url(s:ints, base:int, n:int) -> ints =
  canon_after_sc(find1(wr(wr(s, 1024, 0), 1035, 0), base, n, 58, 1560), base, n);

// ---------------------------------------------------------------------------
// Check recording & byte helpers (48 checks: 1..36 RFC 6570, 37..48 Canonicalizer)
// ---------------------------------------------------------------------------
fn rec(s:ints, id:int, ok:int) -> ints =
  let s1 = wr(s, 7944 + id - 1, ok) in
  ok == 0 ? wr(s1, 7939, id) : s1;

fn p4(s:ints, i:int, a:int, b1:int, c:int, d:int) -> ints =
  wr(wr(wr(wr(s, i, a), i + 1, b1), i + 2, c), i + 3, d);

fn match_str_step(s:ints, i:int, off:int, exp_off:int) -> ints =
  rb(s, off + i) == rb(s, exp_off + i) ? s : wr(s, 1590, 0);

fn out_eq(s:ints, base:int, len_slot:int, exp_off:int, exp_len:int) -> int =
  rd(s, len_slot) != exp_len ? 0 :
  rd(iterate(match_str_step, exp_len, wr(s, 1590, 1), base, exp_off), 1590);

// Seed variable table once into s[512..] and s[1600..1695], s[1700..1763]
// Var 0: "var" = "value" (scalar)
// Var 1: "hello" = "Hello World!" (scalar)
// Var 2: "path" = "/foo/bar" (scalar)
// Var 3: "empty" = "" (empty)
// Var 4: "list" = ["red", "green", "blue"] (list, 3 items)
// Var 5: "x" = "1024" (scalar)
// Var 6: "y" = "768" (scalar)
fn reg_var(s:ints, idx:int, noff:int, nlen:int, kind:int, voff:int, vlen:int, lcnt:int) -> ints =
  let b = 1600 + idx * 6 in
  wr(wr(wr(wr(wr(wr(s, b, noff), b + 1, nlen), b + 2, kind), b + 3, voff), b + 4, vlen), b + 5, lcnt);

fn seed_vars(s:ints) -> ints =
  // names in s[512..]
  let s1 = p4(s, 512, 118, 97, 114, 0) in                        // 512: "var" (3)
  let s2 = wr(p4(s1, 516, 104, 101, 108, 108), 520, 111) in      // 516: "hello" (5)
  let s3 = p4(s2, 524, 112, 97, 116, 104) in                     // 524: "path" (4)
  let s4 = wr(p4(s3, 528, 101, 109, 112, 116), 532, 121) in      // 528: "empty" (5)
  let s5 = p4(s4, 536, 108, 105, 115, 116) in                    // 536: "list" (4)
  let s6 = wr(wr(s5, 540, 120), 541, 121) in                     // 540: "x"(1), 541: "y"(1)
  // values in s[560..]
  let s7 = wr(p4(s6, 560, 118, 97, 108, 117), 564, 101) in       // 560: "value" (5)
  let s8 = p4(p4(p4(s7, 568, 72, 101, 108, 108), 572, 111, 32, 87, 111), 576, 114, 108, 100, 33) in // 568: "Hello World!" (12)
  let s9 = p4(p4(s8, 584, 47, 102, 111, 111), 588, 47, 98, 97, 114) in // 584: "/foo/bar" (8)
  let s10 = p4(s9, 596, 114, 101, 100, 0) in                     // 596: "red" (3)
  let s11 = wr(p4(s10, 600, 103, 114, 101, 101), 604, 110) in    // 600: "green" (5)
  let s12 = p4(s11, 608, 98, 108, 117, 101) in                   // 608: "blue" (4)
  let s13 = p4(s12, 616, 49, 48, 50, 52) in                      // 616: "1024" (4)
  let s14 = wr(wr(wr(s13, 624, 55), 625, 54), 626, 56) in        // 624: "768" (3)
  // list item descriptors in s[1700..1705]
  let s15 = wr(wr(wr(wr(wr(wr(s14, 1700, 596), 1701, 3), 1702, 600), 1703, 5), 1704, 608), 1705, 4) in
  // register 7 vars
  let s16 = reg_var(s15, 0, 512, 3, 1, 560, 5, 0) in
  let s17 = reg_var(s16, 1, 516, 5, 1, 568, 12, 0) in
  let s18 = reg_var(s17, 2, 524, 4, 1, 584, 8, 0) in
  let s19 = reg_var(s18, 3, 528, 5, 3, 0, 0, 0) in
  let s20 = reg_var(s19, 4, 536, 4, 2, 0, 0, 3) in
  let s21 = reg_var(s20, 5, 540, 1, 1, 616, 4, 0) in
  let s22 = reg_var(s21, 6, 541, 1, 1, 624, 3, 0) in
  wr(s22, 1036, 7);

// ---------------------------------------------------------------------------
// RFC 6570 Level 1-4 Checks (1..24)
// ---------------------------------------------------------------------------
// 1: {var} -> "value"
fn chk_01(s:ints) -> ints =
  let a = expand_template(wr(p4(s, 0, 123, 118, 97, 114), 4, 125), 0, 5) in
  rec(a, 1, (rd(a, 1024) == 0 && rd(a, 1025) == 5 && rb(a, 2048) == 118 && rb(a, 2052) == 101) ? 1 : 0);

// 2: {hello} -> "Hello%20World%21" (len 16)
fn chk_02(s:ints) -> ints =
  let s1 = p4(p4(s, 0, 123, 104, 101, 108), 4, 108, 111, 125, 0) in
  let a = expand_template(s1, 0, 7) in
  rec(a, 2, (rd(a, 1024) == 0 && rd(a, 1025) == 16 && rb(a, 2053) == 37 && rb(a, 2054) == 50 && rb(a, 2055) == 48 && rb(a, 2061) == 37 && rb(a, 2062) == 50 && rb(a, 2063) == 49) ? 1 : 0);

// 3: {+hello} -> "Hello%20World!" (len 14, reserved '!' preserved)
fn chk_03(s:ints) -> ints =
  let s1 = p4(p4(s, 0, 123, 43, 104, 101), 4, 108, 108, 111, 125) in
  let a = expand_template(s1, 0, 8) in
  rec(a, 3, (rd(a, 1024) == 0 && rd(a, 1025) == 14 && rb(a, 2061) == 33) ? 1 : 0);

// 4: {+path} -> "/foo/bar" (len 8, '/' preserved)
fn chk_04(s:ints) -> ints =
  let a = expand_template(p4(p4(s, 0, 123, 43, 112, 97), 4, 116, 104, 125, 0), 0, 7) in
  rec(a, 4, (rd(a, 1024) == 0 && rd(a, 1025) == 8 && rb(a, 2048) == 47 && rb(a, 2052) == 47) ? 1 : 0);

// 5: {#hello} -> "#Hello%20World!" (len 15)
fn chk_05(s:ints) -> ints =
  let s1 = p4(p4(s, 0, 123, 35, 104, 101), 4, 108, 108, 111, 125) in
  let a = expand_template(s1, 0, 8) in
  rec(a, 5, (rd(a, 1024) == 0 && rd(a, 1025) == 15 && rb(a, 2048) == 35 && rb(a, 2062) == 33) ? 1 : 0);

// 6: {.var} -> ".value" (len 6)
fn chk_06(s:ints) -> ints =
  let a = expand_template(wr(wr(p4(s, 0, 123, 46, 118, 97), 4, 114), 5, 125), 0, 6) in
  rec(a, 6, (rd(a, 1024) == 0 && rd(a, 1025) == 6 && rb(a, 2048) == 46 && rb(a, 2049) == 118) ? 1 : 0);

// 7: {/var} -> "/value" (len 6)
fn chk_07(s:ints) -> ints =
  let a = expand_template(wr(wr(p4(s, 0, 123, 47, 118, 97), 4, 114), 5, 125), 0, 6) in
  rec(a, 7, (rd(a, 1024) == 0 && rd(a, 1025) == 6 && rb(a, 2048) == 47 && rb(a, 2049) == 118) ? 1 : 0);

// 8: {;var} -> ";var=value" (len 10)
fn chk_08(s:ints) -> ints =
  let a = expand_template(wr(wr(p4(s, 0, 123, 59, 118, 97), 4, 114), 5, 125), 0, 6) in
  rec(a, 8, (rd(a, 1024) == 0 && rd(a, 1025) == 10 && rb(a, 2048) == 59 && rb(a, 2052) == 61) ? 1 : 0);

// 9: {;empty} -> ";empty" (len 6, no '=' for semicolon ifemp=0)
fn chk_09(s:ints) -> ints =
  let a = expand_template(p4(p4(s, 0, 123, 59, 101, 109), 4, 112, 116, 121, 125), 0, 8) in
  rec(a, 9, (rd(a, 1024) == 0 && rd(a, 1025) == 6 && rb(a, 2048) == 59 && rb(a, 2053) == 121) ? 1 : 0);

// 10: {?var} -> "?var=value" (len 10)
fn chk_10(s:ints) -> ints =
  let a = expand_template(wr(wr(p4(s, 0, 123, 63, 118, 97), 4, 114), 5, 125), 0, 6) in
  rec(a, 10, (rd(a, 1024) == 0 && rd(a, 1025) == 10 && rb(a, 2048) == 63 && rb(a, 2052) == 61) ? 1 : 0);

// 11: {?empty} -> "?empty=" (len 7, '=' for query ifemp='=')
fn chk_11(s:ints) -> ints =
  let a = expand_template(p4(p4(s, 0, 123, 63, 101, 109), 4, 112, 116, 121, 125), 0, 8) in
  rec(a, 11, (rd(a, 1024) == 0 && rd(a, 1025) == 7 && rb(a, 2048) == 63 && rb(a, 2054) == 61) ? 1 : 0);

// 12: {&var} -> "&var=value" (len 10)
fn chk_12(s:ints) -> ints =
  let a = expand_template(wr(wr(p4(s, 0, 123, 38, 118, 97), 4, 114), 5, 125), 0, 6) in
  rec(a, 12, (rd(a, 1024) == 0 && rd(a, 1025) == 10 && rb(a, 2048) == 38 && rb(a, 2052) == 61) ? 1 : 0);

// 13: {?x,y} -> "?x=1024&y=768" (len 13)
fn chk_13(s:ints) -> ints =
  let a = expand_template(wr(wr(p4(s, 0, 123, 63, 120, 44), 4, 121), 5, 125), 0, 6) in
  rec(a, 13, (rd(a, 1024) == 0 && rd(a, 1025) == 13 && rb(a, 2048) == 63 && rb(a, 2055) == 38) ? 1 : 0);

// 14: {&x,y} -> "&x=1024&y=768" (len 13)
fn chk_14(s:ints) -> ints =
  let a = expand_template(wr(wr(p4(s, 0, 123, 38, 120, 44), 4, 121), 5, 125), 0, 6) in
  rec(a, 14, (rd(a, 1024) == 0 && rd(a, 1025) == 13 && rb(a, 2048) == 38 && rb(a, 2055) == 38) ? 1 : 0);

// 15: {var:3} -> "val" (len 3)
fn chk_15(s:ints) -> ints =
  let a = expand_template(p4(p4(s, 0, 123, 118, 97, 114), 4, 58, 51, 125, 0), 0, 7) in
  rec(a, 15, (rd(a, 1024) == 0 && rd(a, 1025) == 3 && rb(a, 2048) == 118 && rb(a, 2050) == 108) ? 1 : 0);

// 16: {var:30} -> "value" (prefix > len keeps full value, len 5)
fn chk_16(s:ints) -> ints =
  let a = expand_template(p4(p4(s, 0, 123, 118, 97, 114), 4, 58, 51, 48, 125), 0, 8) in
  rec(a, 16, (rd(a, 1024) == 0 && rd(a, 1025) == 5) ? 1 : 0);

// 17: {list} -> "red,green,blue" (len 14)
fn chk_17(s:ints) -> ints =
  let a = expand_template(wr(wr(p4(s, 0, 123, 108, 105, 115), 4, 116), 5, 125), 0, 6) in
  rec(a, 17, (rd(a, 1024) == 0 && rd(a, 1025) == 14 && rb(a, 2051) == 44 && rb(a, 2057) == 44) ? 1 : 0);

// 18: {list*} -> "red,green,blue" (len 14)
fn chk_18(s:ints) -> ints =
  let a = expand_template(wr(wr(wr(p4(s, 0, 123, 108, 105, 115), 4, 116), 5, 42), 6, 125), 0, 7) in
  rec(a, 18, (rd(a, 1024) == 0 && rd(a, 1025) == 14 && rb(a, 2051) == 44) ? 1 : 0);

// 19: {/list*} -> "/red/green/blue" (len 15)
fn chk_19(s:ints) -> ints =
  let a = expand_template(p4(p4(s, 0, 123, 47, 108, 105), 4, 115, 116, 42, 125), 0, 8) in
  rec(a, 19, (rd(a, 1024) == 0 && rd(a, 1025) == 15 && rb(a, 2048) == 47 && rb(a, 2052) == 47 && rb(a, 2058) == 47) ? 1 : 0);

// 20: {?list*} -> "?list=red&list=green&list=blue" (len 30)
fn chk_20(s:ints) -> ints =
  let a = expand_template(p4(p4(s, 0, 123, 63, 108, 105), 4, 115, 116, 42, 125), 0, 8) in
  rec(a, 20, (rd(a, 1024) == 0 && rd(a, 1025) == 30 && rb(a, 2048) == 63 && rb(a, 2057) == 38) ? 1 : 0);

// 21: {?list} -> "?list=red,green,blue" (len 20)
fn chk_21(s:ints) -> ints =
  let a = expand_template(wr(wr(wr(p4(s, 0, 123, 63, 108, 105), 4, 115), 5, 116), 6, 125), 0, 7) in
  rec(a, 21, (rd(a, 1024) == 0 && rd(a, 1025) == 20 && rb(a, 2048) == 63 && rb(a, 2057) == 44) ? 1 : 0);

// 22: Undefined var {undef} -> "" (len 0)
fn chk_22(s:ints) -> ints =
  let a = expand_template(wr(wr(wr(p4(s, 0, 123, 117, 110, 100), 4, 101), 5, 102), 6, 125), 0, 7) in
  rec(a, 22, (rd(a, 1024) == 0 && rd(a, 1025) == 0) ? 1 : 0);

// 23: Literal + expr: /a/{var}/b -> "/a/value/b" (len 10)
fn chk_23(s:ints) -> ints =
  let a = expand_template(p4(p4(wr(wr(s, 8, 47), 9, 98), 0, 47, 97, 47, 123), 4, 118, 97, 114, 125), 0, 10) in
  rec(a, 23, (rd(a, 1024) == 0 && rd(a, 1025) == 10 && rb(a, 2048) == 47 && rb(a, 2057) == 98) ? 1 : 0);

// 24: {path} percent-encodes '/' -> "%2Ffoo%2Fbar" (len 12)
fn chk_24(s:ints) -> ints =
  let a = expand_template(wr(wr(p4(s, 0, 123, 112, 97, 116), 4, 104), 5, 125), 0, 6) in
  rec(a, 24, (rd(a, 1024) == 0 && rd(a, 1025) == 12 && rb(a, 2048) == 37 && rb(a, 2049) == 50 && rb(a, 2050) == 70) ? 1 : 0);

// ---------------------------------------------------------------------------
// RFC 6570 Syntax Error Rejection Checks (25..36)
// ---------------------------------------------------------------------------
// 25: Unclosed '{var' -> err=2
fn chk_25(s:ints) -> ints =
  let a = expand_template(p4(s, 0, 123, 118, 97, 114), 0, 4) in
  rec(a, 25, rd(a, 1024) == 2 ? 1 : 0);

// 26: Nested '{a{b}}' -> err=3
fn chk_26(s:ints) -> ints =
  let a = expand_template(wr(wr(p4(s, 0, 123, 97, 123, 98), 4, 125), 5, 125), 0, 6) in
  rec(a, 26, rd(a, 1024) == 3 ? 1 : 0);

// 27: Stray '}' -> err=4
fn chk_27(s:ints) -> ints =
  let a = expand_template(wr(s, 0, 125), 0, 1) in
  rec(a, 27, rd(a, 1024) == 4 ? 1 : 0);

// 28: Empty expression '{}' -> err=5
fn chk_28(s:ints) -> ints =
  let a = expand_template(wr(wr(s, 0, 123), 1, 125), 0, 2) in
  rec(a, 28, rd(a, 1024) == 5 ? 1 : 0);

// 29: Operator only '{?}' -> err=5
fn chk_29(s:ints) -> ints =
  let a = expand_template(wr(wr(wr(s, 0, 123), 1, 63), 2, 125), 0, 3) in
  rec(a, 29, rd(a, 1024) == 5 ? 1 : 0);

// 30: Varname starting with digit '{1a}' -> err=6
fn chk_30(s:ints) -> ints =
  let a = expand_template(p4(s, 0, 123, 49, 97, 125), 0, 4) in
  rec(a, 30, rd(a, 1024) == 6 ? 1 : 0);

// 31: Varname with hyphen '{a-b}' -> err=6
fn chk_31(s:ints) -> ints =
  let a = expand_template(wr(p4(s, 0, 123, 97, 45, 98), 4, 125), 0, 5) in
  rec(a, 31, rd(a, 1024) == 6 ? 1 : 0);

// 32: Varname trailing dot '{a.}' -> err=6
fn chk_32(s:ints) -> ints =
  let a = expand_template(p4(s, 0, 123, 97, 46, 125), 0, 4) in
  rec(a, 32, rd(a, 1024) == 6 ? 1 : 0);

// 33: Prefix zero '{var:0}' -> err=7
fn chk_33(s:ints) -> ints =
  let a = expand_template(p4(p4(s, 0, 123, 118, 97, 114), 4, 58, 48, 125, 0), 0, 7) in
  rec(a, 33, rd(a, 1024) == 7 ? 1 : 0);

// 34: Non-digit prefix '{var:ab}' -> err=8
fn chk_34(s:ints) -> ints =
  let a = expand_template(p4(p4(s, 0, 123, 118, 97, 114), 4, 58, 97, 98, 125), 0, 8) in
  rec(a, 34, rd(a, 1024) == 8 ? 1 : 0);

// 35: Prefix + explode combo '{var:3*}' -> err=10
fn chk_35(s:ints) -> ints =
  let a = expand_template(p4(p4(s, 0, 123, 118, 97, 114), 4, 58, 51, 42, 125), 0, 8) in
  rec(a, 35, rd(a, 1024) == 10 ? 1 : 0);

// 36: Empty template -> err=1
fn chk_36(s:ints) -> ints =
  let a = expand_template(s, 0, 0) in
  rec(a, 36, rd(a, 1024) == 1 ? 1 : 0);

// ---------------------------------------------------------------------------
// URL Canonicalizer Checks (37..48)
// ---------------------------------------------------------------------------
// Helper: write "http://EX.COM" or "https://EX.COM"
fn p_cap_http_ex(s:ints) -> ints =
  p4(p4(p4(s, 0, 72, 84, 84, 80), 4, 58, 47, 47, 69), 8, 88, 46, 67, 79);
// 37: Lowercase scheme & host: HTTP://EX.COM -> http://ex.com/ (len 14)
fn chk_37(s:ints) -> ints =
  let a = canonicalize_url(wr(p_cap_http_ex(s), 12, 77), 0, 13) in
  rec(a, 37, (rd(a, 1024) == 0 && rd(a, 1035) == 14 && rb(a, 3072) == 104 && rb(a, 3079) == 101 && rb(a, 3085) == 47) ? 1 : 0);

// 38: Strip default http :80: http://ex.com:80/a -> http://ex.com/a (len 15)
fn chk_38(s:ints) -> ints =
  let s1 = p4(p4(p4(s, 0, 104, 116, 116, 112), 4, 58, 47, 47, 101), 8, 120, 46, 99, 111) in
  let s2 = p4(wr(s1, 12, 109), 13, 58, 56, 48, 47) in
  let a = canonicalize_url(wr(s2, 17, 97), 0, 18) in
  rec(a, 38, (rd(a, 1024) == 0 && rd(a, 1035) == 15 && rb(a, 3085) == 47 && rb(a, 3086) == 97) ? 1 : 0);

// 39: Strip default https :443: https://ex.com:443/ -> https://ex.com/ (len 15)
fn chk_39(s:ints) -> ints =
  let s1 = p4(p4(p4(s, 0, 104, 116, 116, 112), 4, 115, 58, 47, 47), 8, 101, 120, 46, 99) in
  let s2 = p4(p4(s1, 12, 111, 109, 58, 52), 16, 52, 51, 47, 0) in
  let a = canonicalize_url(s2, 0, 19) in
  rec(a, 39, (rd(a, 1024) == 0 && rd(a, 1035) == 15 && rb(a, 3086) == 47) ? 1 : 0);

// 40: Keep non-default port :8080: http://ex.com:8080/ -> http://ex.com:8080/ (len 19)
fn chk_40(s:ints) -> ints =
  let s1 = p4(p4(p4(s, 0, 104, 116, 116, 112), 4, 58, 47, 47, 101), 8, 120, 46, 99, 111) in
  let s2 = p4(wr(s1, 12, 109), 13, 58, 56, 48, 56) in
  let a = canonicalize_url(wr(wr(s2, 17, 48), 18, 47), 0, 19) in
  rec(a, 40, (rd(a, 1024) == 0 && rd(a, 1035) == 19 && rb(a, 3085) == 58) ? 1 : 0);

// 41: Uppercase hex in %2f: http://ex.com/%2f -> http://ex.com/%2F (len 17)
fn chk_41(s:ints) -> ints =
  let s1 = p4(p4(p4(s, 0, 104, 116, 116, 112), 4, 58, 47, 47, 101), 8, 120, 46, 99, 111) in
  let s2 = p4(wr(s1, 12, 109), 13, 47, 37, 50, 102) in
  let a = canonicalize_url(s2, 0, 17) in
  rec(a, 41, (rd(a, 1024) == 0 && rd(a, 1035) == 17 && rb(a, 3086) == 37 && rb(a, 3087) == 50 && rb(a, 3088) == 70) ? 1 : 0);

// 42: Decode unreserved %41 -> 'A': http://ex.com/%41 -> http://ex.com/A (len 15)
fn chk_42(s:ints) -> ints =
  let s1 = p4(p4(p4(s, 0, 104, 116, 116, 112), 4, 58, 47, 47, 101), 8, 120, 46, 99, 111) in
  let s2 = p4(wr(s1, 12, 109), 13, 47, 37, 52, 49) in
  let a = canonicalize_url(s2, 0, 17) in
  rec(a, 42, (rd(a, 1024) == 0 && rd(a, 1035) == 15 && rb(a, 3086) == 65) ? 1 : 0);

// 43: Decode unreserved %7e -> '~': http://ex.com/%7e -> http://ex.com/~ (len 15)
fn chk_43(s:ints) -> ints =
  let s1 = p4(p4(p4(s, 0, 104, 116, 116, 112), 4, 58, 47, 47, 101), 8, 120, 46, 99, 111) in
  let s2 = p4(wr(s1, 12, 109), 13, 47, 37, 55, 101) in
  let a = canonicalize_url(s2, 0, 17) in
  rec(a, 43, (rd(a, 1024) == 0 && rd(a, 1035) == 15 && rb(a, 3086) == 126) ? 1 : 0);

// 44: Dot-segment normalization: http://ex.com/a/b/../c -> http://ex.com/a/c (len 17)
fn chk_44(s:ints) -> ints =
  let s1 = p4(p4(p4(s, 0, 104, 116, 116, 112), 4, 58, 47, 47, 101), 8, 120, 46, 99, 111) in
  let s2 = p4(p4(wr(s1, 12, 109), 13, 47, 97, 47, 98), 17, 47, 46, 46, 47) in
  let a = canonicalize_url(wr(s2, 21, 99), 0, 22) in
  rec(a, 44, (rd(a, 1024) == 0 && rd(a, 1035) == 17 && rb(a, 3086) == 97 && rb(a, 3087) == 47 && rb(a, 3088) == 99) ? 1 : 0);

// 45: Leading dot-dot clamp: http://ex.com/../../x -> http://ex.com/x (len 15)
fn chk_45(s:ints) -> ints =
  let s1 = p4(p4(p4(s, 0, 104, 116, 116, 112), 4, 58, 47, 47, 101), 8, 120, 46, 99, 111) in
  let s2 = p4(p4(wr(s1, 12, 109), 13, 47, 46, 46, 47), 17, 46, 46, 47, 120) in
  let a = canonicalize_url(s2, 0, 21) in
  rec(a, 45, (rd(a, 1024) == 0 && rd(a, 1035) == 15 && rb(a, 3086) == 120) ? 1 : 0);

// 46: Query & fragment percent-encoding canonicalized: http://ex.com/?k=%2f#%41 -> http://ex.com/?k=%2F#A (len 22)
fn chk_46(s:ints) -> ints =
  let s1 = p4(p4(p4(s, 0, 104, 116, 116, 112), 4, 58, 47, 47, 101), 8, 120, 46, 99, 111) in
  let s2 = p4(p4(wr(s1, 12, 109), 13, 47, 63, 107, 61), 17, 37, 50, 102, 35) in
  let a = canonicalize_url(wr(wr(wr(s2, 21, 37), 22, 52), 23, 49), 0, 24) in
  rec(a, 46, (rd(a, 1024) == 0 && rd(a, 1035) == 22 && rb(a, 3091) == 70 && rb(a, 3093) == 65) ? 1 : 0);

// 47: Invalid %ZZ rejected in canonicalizer -> err=12
fn chk_47(s:ints) -> ints =
  let s1 = p4(p4(p4(s, 0, 104, 116, 116, 112), 4, 58, 47, 47, 101), 8, 120, 46, 99, 111) in
  let s2 = p4(wr(s1, 12, 109), 13, 47, 37, 90, 90) in
  let a = canonicalize_url(s2, 0, 17) in
  rec(a, 47, rd(a, 1024) == 12 ? 1 : 0);

// 48: Truncated %2 rejected in canonicalizer -> err=12
fn chk_48(s:ints) -> ints =
  let s1 = p4(p4(p4(s, 0, 104, 116, 116, 112), 4, 58, 47, 47, 101), 8, 120, 46, 99, 111) in
  let s2 = wr(wr(wr(wr(s1, 12, 109), 13, 47), 14, 37), 15, 50) in
  let a = canonicalize_url(s2, 0, 16) in
  rec(a, 48, rd(a, 1024) == 12 ? 1 : 0);

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints =
  wr(s, dst, rd(s, dst) + rd(s, base + i));

fn run_a(s:ints) -> ints =
  chk_12(chk_11(chk_10(chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))))))));

fn run_b(s:ints) -> ints =
  chk_24(chk_23(chk_22(chk_21(chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(s))))))))))));

fn run_c(s:ints) -> ints =
  chk_36(chk_35(chk_34(chk_33(chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(chk_26(chk_25(s))))))))))));

fn run_d(s:ints) -> ints =
  chk_48(chk_47(chk_46(chk_45(chk_44(chk_43(chk_42(chk_41(chk_40(chk_39(chk_38(chk_37(s))))))))))));

fn finish(s:ints) -> ints =
  let s1 = iterate(sum_range_step, 36, wr(s, 1598, 0), 7944, 1598) in
  let s2 = iterate(sum_range_step, 12, wr(s1, 1597, 0), 7980, 1597) in
  let tpl_ok = rd(s2, 1598) == 36 ? 1 : 0 in
  let canon_ok = rd(s2, 1597) == 12 ? 1 : 0 in
  let passed = rd(s2, 1598) + rd(s2, 1597) in
  let total = 48 in
  let ok = (passed == 48 && tpl_ok == 1 && canon_ok == 1) ? 1 : 0 in
  wr(wr(wr(wr(wr(wr(wr(s2, 7936, ok), 7937, passed), 7938, total), 7940, tpl_ok), 7941, canon_ok), 7942, 1), 7943, 1431582261);

fn main(s:ints) -> ints =
  finish(run_d(run_c(run_b(run_a(seed_vars(zero_range(s, 7936, 56)))))));
