// Standalone Pure-GS Zero-Libc RFC 4514 DN Parser & RFC 4515 LDAP Filter Injection Guard
// Subsystem: selfhost-pure-gs/integrations/ldap-filter-pure-gs/ldap_filter_pure_gs_gate.{gs,elf}
// Compiler: ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile <src> <out> \
//           --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, zero imports, deterministic, fail-closed.
// Strict single-use linear s:ints passing and flat iterate(...) loops (zero recursion,
// zero nested iterate) per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Error codes:
//   0  = OK
//   1  = ERR_DN_EMPTY
//   2  = ERR_DN_EMPTY_RDN
//   3  = ERR_DN_BAD_ATTR
//   4  = ERR_DN_MISSING_EQ
//   5  = ERR_DN_UNESCAPED_SPECIAL
//   6  = ERR_DN_BAD_ESCAPE
//   7  = ERR_DN_EDGE_SPACE
//   8  = ERR_FLT_OUTER_PARENS
//   9  = ERR_FLT_UNBALANCED
//   10 = ERR_FLT_EMPTY
//   11 = ERR_FLT_DEPTH_EXCEEDED
//   12 = ERR_FLT_NODES_EXCEEDED
//   13 = ERR_FLT_BAD_ARITY
//   14 = ERR_FLT_INJECTION_CHAR
//   15 = ERR_FLT_BAD_ESCAPE
//   16 = ERR_FLT_BAD_OP
//   17 = ERR_FLT_WILDCARD_DISALLOWED

// ---------------------------------------------------------------------------
// Basic linear ints helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

// Result slots: s[1120]=ok, s[1121]=err, s[1122]=aux1, s[1123]=aux2
fn set_res(s:ints, ok:int, err:int, aux1:int, aux2:int) -> ints =
  w(w(w(w(s, 1120, ok), 1121, err), 1122, aux1), 1123, aux2);

// Single-use linear check flag recorders (write only to s[7944..7981])
fn rec(s:ints, idx:int, ok:int) -> ints = w(s, 7944 + (idx - 1), ok);
fn rec_ok(s:ints, idx:int) -> ints = rec(s, idx, r(s, 1120) == 1 ? 1 : 0);
fn rec_err(s:ints, idx:int, err:int) -> ints = rec(s, idx, (r(s, 1120) == 0 && r(s, 1121) == err) ? 1 : 0);
fn rec_ok_acc(s:ints, acc:int) -> ints = w(s, acc, (r(s, acc) == 1 && r(s, 1120) == 1) ? 1 : 0);
fn rec_err_acc(s:ints, acc:int, err:int) -> ints = w(s, acc, (r(s, acc) == 1 && r(s, 1120) == 0 && r(s, 1121) == err) ? 1 : 0);
fn rec_eq(s:ints, idx:int, off:int, want:int) -> ints = rec(s, idx, r(s, off) == want ? 1 : 0);
fn rec_eq_acc(s:ints, acc:int, off:int, want:int) -> ints = w(s, acc, (r(s, acc) == 1 && r(s, off) == want) ? 1 : 0);

// ---------------------------------------------------------------------------
// Character classification helpers
// ---------------------------------------------------------------------------
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_hex(c:int) -> int = (is_digit(c) == 1 || (c >= 65 && c <= 70) || (c >= 97 && c <= 102)) ? 1 : 0;
fn to_lower(c:int) -> int = (c >= 65 && c <= 90) ? c + 32 : c;

// RFC 4514 special chars requiring backslash escape in DN values: , = + < > ; " \
fn is_dn_special(c:int) -> int =
  (c == 44 || c == 61 || c == 43 || c == 60 || c == 62 || c == 59 || c == 34 || c == 92) ? 1 : 0;

// ---------------------------------------------------------------------------
// RFC 4514 DN Parser & Canonicalizer
// State slots s[1200..1211]:
//   1200=mode (0=attr_start, 1=attr_alpha, 2=attr_oid, 3=val_start, 4=val, 5=esc1, 6=hex2)
//   1201=err, 1202=rdn_count, 1203=ava_count, 1204=last_esc_pos, 1205=oid_prev_dot
//   1206=canon_len, 1207=val_last_was_unesc_space, 1208=hex_hi
// Canonical output written to s[1300..]
// ---------------------------------------------------------------------------
fn dn_fail(s:ints, err:int) -> ints = r(s, 1201) == 0 ? w(s, 1201, err) : s;

fn dn_emit(s:ints, ch:int) -> ints =
  let cl = r(s, 1206) in
  w(w(s, 1300 + cl, ch), 1206, cl + 1);

fn dn_step_attr_start(s:ints, c:int) -> ints =
  is_alpha(c) == 1 ? dn_emit(w(s, 1200, 1), to_lower(c)) :
  is_digit(c) == 1 ? dn_emit(w(w(s, 1200, 2), 1205, 0), c) :
  c == 32 ? dn_fail(s, 7) :
  (c == 44 || c == 43) ? dn_fail(s, 2) :
  c == 61 ? dn_fail(s, 3) :
  dn_fail(s, 3);

fn dn_step_attr_alpha(s:ints, c:int) -> ints =
  (is_alpha(c) == 1 || is_digit(c) == 1 || c == 45) ? dn_emit(s, to_lower(c)) :
  c == 61 ? dn_emit(w(s, 1200, 3), 61) :
  (c == 44 || c == 43) ? dn_fail(s, 4) :
  dn_fail(s, 3);

fn dn_step_attr_oid(s:ints, c:int) -> ints =
  is_digit(c) == 1 ? dn_emit(w(s, 1205, 0), c) :
  c == 46 ? (r(s, 1205) == 1 ? dn_fail(s, 3) : dn_emit(w(s, 1205, 1), 46)) :
  c == 61 ? (r(s, 1205) == 1 ? dn_fail(s, 3) : dn_emit(w(s, 1200, 3), 61)) :
  dn_fail(s, 3);

fn dn_step_val_start(s:ints, c:int) -> ints =
  c == 32 ? dn_fail(s, 7) :
  c == 92 ? dn_emit(w(w(s, 1200, 5), 1207, 0), 92) :
  (c == 44 || c == 43) ? dn_fail(s, 2) :
  (c == 0 || is_dn_special(c) == 1) ? dn_fail(s, 5) :
  dn_emit(w(w(s, 1200, 4), 1207, 0), c);

fn dn_step_val(s:ints, c:int) -> ints =
  c == 92 ? dn_emit(w(w(s, 1200, 5), 1207, 0), 92) :
  c == 44 ? (r(s, 1207) == 1 ? dn_fail(s, 7) :
             dn_emit(w(w(w(s, 1200, 0), 1202, r(s, 1202) + 1), 1203, r(s, 1203) + 1), 44)) :
  c == 43 ? (r(s, 1207) == 1 ? dn_fail(s, 7) :
             dn_emit(w(w(s, 1200, 0), 1203, r(s, 1203) + 1), 43)) :
  (c == 0 || is_dn_special(c) == 1) ? dn_fail(s, 5) :
  dn_emit(w(s, 1207, c == 32 ? 1 : 0), c);

fn dn_step_esc1(s:ints, c:int) -> ints =
  (is_dn_special(c) == 1 || c == 32 || c == 35) ? dn_emit(w(w(s, 1200, 4), 1207, 0), c) :
  is_hex(c) == 1 ? dn_emit(w(s, 1200, 6), to_lower(c)) :
  dn_fail(s, 6);

fn dn_step_hex2(s:ints, c:int) -> ints =
  is_hex(c) == 1 ? dn_emit(w(w(s, 1200, 4), 1207, 0), to_lower(c)) :
  dn_fail(s, 6);

fn dn_step(s:ints, i:int, off:int) -> ints =
  r(s, 1201) != 0 ? s :
  let c = r(s, off + i) in
  let m = r(s, 1200) in
  m == 0 ? dn_step_attr_start(s, c) :
  m == 1 ? dn_step_attr_alpha(s, c) :
  m == 2 ? dn_step_attr_oid(s, c) :
  m == 3 ? dn_step_val_start(s, c) :
  m == 4 ? dn_step_val(s, c) :
  m == 5 ? dn_step_esc1(s, c) :
  dn_step_hex2(s, c);

fn dn_parse(s:ints, off:int, len:int) -> ints =
  len <= 0 ? set_res(s, 0, 1, 0, 0) :
  let s0 = put8(s, 1200, 0, 0, 0, 0, 0, 0, 0, 0) in
  let s1 = iterate(dn_step, len, s0, off) in
  let err = r(s1, 1201) in
  err != 0 ? set_res(s1, 0, err, r(s1, 1202), r(s1, 1203)) :
  let m = r(s1, 1200) in
  (m == 5 || m == 6) ? set_res(s1, 0, 6, 0, 0) :
  m == 0 ? set_res(s1, 0, 2, 0, 0) :
  (m == 1 || m == 2) ? set_res(s1, 0, 4, 0, 0) :
  r(s1, 1207) == 1 ? set_res(s1, 0, 7, 0, 0) :
  set_res(s1, 1, 0, r(s1, 1202) + 1, r(s1, 1203) + 1);

// ---------------------------------------------------------------------------
// RFC 4515 LDAP Search Filter Parser & Injection Guard (bounded depth/nodes)
// Explicit stack at s[1400..1463]: frame_kind (1=AND, 2=OR, 3=NOT, 4=ITEM)
// Stack child counts at s[1464..1527]
// State at s[1220..1231]:
//   1220=mode (0=expect_lparen, 1=after_lparen, 2=in_attr, 3=after_op_pfx, 4=in_val, 5=esc1, 6=hex2)
//   1221=err, 1222=sp (depth), 1223=max_seen_depth, 1224=nodes, 1225=max_depth, 1226=max_nodes
//   1227=allow_wildcard, 1228=saw_val_char, 1229=done_top
// ---------------------------------------------------------------------------
fn flt_fail(s:ints, err:int) -> ints = r(s, 1221) == 0 ? w(s, 1221, err) : s;

fn flt_push_bool_ok(s:ints, kind:int, sp:int, nd:int, nodes:int) -> ints =
  let s1 = w(w(s, 1400 + sp, kind), 1464 + sp, 0) in
  let s2 = w(w(s1, 1222, nd), 1224, nodes) in
  let s3 = nd > r(s2, 1223) ? w(s2, 1223, nd) : s2 in
  w(s3, 1220, 0);

fn flt_push_bool(s:ints, kind:int) -> ints =
  r(s, 1222) + 1 > r(s, 1225) ? flt_fail(s, 11) :
  r(s, 1224) + 1 > r(s, 1226) ? flt_fail(s, 12) :
  flt_push_bool_ok(s, kind, r(s, 1222), r(s, 1222) + 1, r(s, 1224) + 1);

fn flt_close_bool_ok(s:ints, top:int) -> ints =
  let s1 = w(s, 1222, top) in
  top == 0 ? w(w(s1, 1229, 1), 1220, 0) :
  let s2 = w(s1, 1464 + (top - 1), r(s1, 1464 + (top - 1)) + 1) in
  w(s2, 1220, 0);

fn flt_close_bool_chk(s:ints, top:int) -> ints =
  let kind = r(s, 1400 + top) in
  let cnt = r(s, 1464 + top) in
  (kind == 1 || kind == 2) && cnt < 1 ? flt_fail(s, 10) :
  kind == 3 && cnt != 1 ? flt_fail(s, 13) :
  flt_close_bool_ok(s, top);

fn flt_close_bool(s:ints) -> ints =
  r(s, 1222) <= 0 ? flt_fail(s, 9) :
  flt_close_bool_chk(s, r(s, 1222) - 1);

fn flt_close_item(s:ints) -> ints =
  let sp = r(s, 1222) in
  let s1 = w(s, 1228, 0) in
  sp == 0 ? w(w(s1, 1229, 1), 1220, 0) :
  let s2 = w(s1, 1464 + (sp - 1), r(s1, 1464 + (sp - 1)) + 1) in
  w(s2, 1220, 0);

fn flt_step_expect_lp(s:ints, c:int) -> ints =
  r(s, 1229) == 1 ? flt_fail(s, 9) :
  c == 40 ? w(s, 1220, 1) :
  c == 41 ? flt_close_bool(s) :
  flt_fail(s, 8);

fn flt_start_item_ok(s:ints, nd:int, nodes:int) -> ints =
  let s1 = w(w(s, 1224, nodes), 1220, 2) in
  nd > r(s1, 1223) ? w(s1, 1223, nd) : s1;

fn flt_step_after_lp(s:ints, c:int) -> ints =
  c == 38 ? flt_push_bool(s, 1) :
  c == 124 ? flt_push_bool(s, 2) :
  c == 33 ? flt_push_bool(s, 3) :
  c == 41 ? flt_fail(s, 10) :
  is_alpha(c) == 1 ? (
    r(s, 1222) + 1 > r(s, 1225) ? flt_fail(s, 11) :
    r(s, 1224) + 1 > r(s, 1226) ? flt_fail(s, 12) :
    flt_start_item_ok(s, r(s, 1222) + 1, r(s, 1224) + 1)
  ) :
  flt_fail(s, 16);

fn flt_step_in_attr(s:ints, c:int) -> ints =
  (is_alpha(c) == 1 || is_digit(c) == 1 || c == 45 || c == 46) ? s :
  c == 61 ? w(w(s, 1220, 4), 1228, 0) :
  (c == 126 || c == 62 || c == 60) ? w(s, 1220, 3) :
  flt_fail(s, 16);

fn flt_step_after_op_pfx(s:ints, c:int) -> ints =
  c == 61 ? w(w(s, 1220, 4), 1228, 0) : flt_fail(s, 16);

fn flt_step_in_val(s:ints, c:int) -> ints =
  c == 41 ? (r(s, 1228) == 0 ? flt_fail(s, 10) : flt_close_item(s)) :
  c == 40 ? flt_fail(s, 14) :
  c == 0 ? flt_fail(s, 14) :
  c == 92 ? w(w(s, 1220, 5), 1228, 1) :
  c == 42 ? (r(s, 1227) == 0 ? flt_fail(s, 17) : w(s, 1228, 1)) :
  w(s, 1228, 1);

fn flt_step_esc1(s:ints, c:int) -> ints =
  is_hex(c) == 1 ? w(s, 1220, 6) : flt_fail(s, 15);

fn flt_step_hex2(s:ints, c:int) -> ints =
  is_hex(c) == 1 ? w(s, 1220, 4) : flt_fail(s, 15);

fn flt_step(s:ints, i:int, off:int) -> ints =
  r(s, 1221) != 0 ? s :
  let c = r(s, off + i) in
  let m = r(s, 1220) in
  m == 0 ? flt_step_expect_lp(s, c) :
  m == 1 ? flt_step_after_lp(s, c) :
  m == 2 ? flt_step_in_attr(s, c) :
  m == 3 ? flt_step_after_op_pfx(s, c) :
  m == 4 ? flt_step_in_val(s, c) :
  m == 5 ? flt_step_esc1(s, c) :
  flt_step_hex2(s, c);

fn flt_parse(s:ints, off:int, len:int, max_depth:int, max_nodes:int, allow_wc:int) -> ints =
  len <= 0 ? set_res(s, 0, 10, 0, 0) :
  r(s, off) != 40 ? set_res(s, 0, 8, 0, 0) :
  let s0 = put8(s, 1220, 0, 0, 0, 0, 0, max_depth, max_nodes, allow_wc) in
  let s1 = w(w(s0, 1228, 0), 1229, 0) in
  let s2 = iterate(flt_step, len, s1, off) in
  let err = r(s2, 1221) in
  err != 0 ? set_res(s2, 0, err, r(s2, 1223), r(s2, 1224)) :
  (r(s2, 1220) == 5 || r(s2, 1220) == 6) ? set_res(s2, 0, 15, 0, 0) :
  (r(s2, 1222) != 0 || r(s2, 1229) != 1) ? set_res(s2, 0, 9, r(s2, 1222), r(s2, 1224)) :
  set_res(s2, 1, 0, r(s2, 1223), r(s2, 1224));

// ---------------------------------------------------------------------------
// Fixtures in s[2048..]
// ---------------------------------------------------------------------------
fn load_str_step(s:ints, i:int, dst:int) -> ints = s;

fn load_fixtures(s:ints) -> ints =
  // DN 1: "CN=Alice,DC=com" (15 B) at s[2048]
  let a1 = put8(put8(s, 2048, 67, 78, 61, 65, 108, 105, 99, 101), 2056, 44, 68, 67, 61, 99, 111, 109, 0) in
  // DN 2: "CN=A+UID=4,DC=x" (15 B) at s[2080]
  let a2 = put8(put8(a1, 2080, 67, 78, 61, 65, 43, 85, 73, 68), 2088, 61, 52, 44, 68, 67, 61, 120, 0) in
  // DN 3: "1.2.3=a" (7 B) at s[2112]
  let a3 = put8(a2, 2112, 49, 46, 50, 46, 51, 61, 97, 0) in
  // DN 4: "CN=A\20B" (8 B) at s[2128]
  let a4 = put8(a3, 2128, 67, 78, 61, 65, 92, 50, 48, 66) in
  // DN 5: "CN=A\,B" (7 B) at s[2144]
  let a5 = put8(a4, 2144, 67, 78, 61, 65, 92, 44, 66, 0) in
  // DN 6: " CN=a" (5 B) leading space at s[2160]
  let a6 = put8(a5, 2160, 32, 67, 78, 61, 97, 0, 0, 0) in
  // DN 7: "CN=a " (5 B) trailing space at s[2168]
  let a7 = put8(a6, 2168, 67, 78, 61, 97, 32, 0, 0, 0) in
  // DN 8: "CN=a,,DC=b" (10 B) empty RDN at s[2176]
  let a8 = put8(put4(a7, 2176, 67, 78, 61, 97), 2180, 44, 44, 68, 67, 61, 98, 0, 0) in
  // DN 9: "1a=b" (4 B) bad OID at s[2192]
  let a9 = put4(a8, 2192, 49, 97, 61, 98) in
  // DN 10: "CN" (2 B) missing '=' at s[2200]
  let a10 = w(w(a9, 2200, 67), 2201, 78) in
  // DN 11: "CN=a;b" (6 B) unescaped ';' at s[2208]
  let a11 = put8(a10, 2208, 67, 78, 61, 97, 59, 98, 0, 0) in
  // DN 12: "CN=a\ZZ" (7 B) bad hex escape at s[2224]
  let a12 = put8(a11, 2224, 67, 78, 61, 97, 92, 90, 90, 0) in
  // DN 13: "CN=a\2" (6 B) truncated escape at s[2240]
  let a13 = put8(a12, 2240, 67, 78, 61, 97, 92, 50, 0, 0) in
  // DN 14: "CN=a+" (5 B) empty multi-valued segment at s[2256]
  let a14 = put8(a13, 2256, 67, 78, 61, 97, 43, 0, 0, 0) in
  // Filters at s[2400..]
  // F1: "(uid=a)" (7 B) at s[2400]
  let f1 = put8(a14, 2400, 40, 117, 105, 100, 61, 97, 41, 0) in
  // F2: "(cn=*)" (6 B) presence at s[2416]
  let f2 = put8(f1, 2416, 40, 99, 110, 61, 42, 41, 0, 0) in
  // F3: "(cn=a*b)" (8 B) substring at s[2432]
  let f3 = put8(f2, 2432, 40, 99, 110, 61, 97, 42, 98, 41) in
  // F4: "(cn~=a)" (7 B) approx at s[2448]
  let f4 = put8(f3, 2448, 40, 99, 110, 126, 61, 97, 41, 0) in
  // F5: "(a>=1)" (6 B) at s[2464]
  let f5 = put8(f4, 2464, 40, 97, 62, 61, 49, 41, 0, 0) in
  // F6: "(a<=9)" (6 B) at s[2480]
  let f6 = put8(f5, 2480, 40, 97, 60, 61, 57, 41, 0, 0) in
  // F7: "(&(a=1)(b=2))" (13 B) at s[2496]
  let f7 = put8(put8(f6, 2496, 40, 38, 40, 97, 61, 49, 41, 40), 2504, 98, 61, 50, 41, 41, 0, 0, 0) in
  // F8: "(|(a=1)(b=2))" (13 B) at s[2512]
  let f8 = put8(put8(f7, 2512, 40, 124, 40, 97, 61, 49, 41, 40), 2520, 98, 61, 50, 41, 41, 0, 0, 0) in
  // F9: "(!(a=1))" (8 B) at s[2528]
  let f9 = put8(f8, 2528, 40, 33, 40, 97, 61, 49, 41, 41) in
  // F10: "(&(a=1)(!(b=2)))" (16 B) depth=3 at s[2544]
  let f10 = put8(put8(f9, 2544, 40, 38, 40, 97, 61, 49, 41, 40), 2552, 33, 40, 98, 61, 50, 41, 41, 41) in
  // F11: "(cn=a\28b\29)" (13 B) valid hex escape at s[2560]
  let f11 = put8(put8(f10, 2560, 40, 99, 110, 61, 97, 92, 50, 56), 2568, 98, 92, 50, 57, 41, 0, 0, 0) in
  // F12: "uid=a" (5 B) no outer parens at s[2576]
  let f12 = put8(f11, 2576, 117, 105, 100, 61, 97, 0, 0, 0) in
  // F13: "(&(a=1)" (7 B) unbalanced at s[2592]
  let f13 = put8(f12, 2592, 40, 38, 40, 97, 61, 49, 41, 0) in
  // F14: "()" (2 B) empty at s[2608]
  let f14 = w(w(f13, 2608, 40), 2609, 41) in
  // F15: "(&)" (3 B) empty bool at s[2616]
  let f15 = w(w(w(f14, 2616, 40), 2617, 38), 2618, 41) in
  // F16: "(!(a=1)(b=2))" (13 B) NOT arity 2 at s[2624]
  let f16 = put8(put8(f15, 2624, 40, 33, 40, 97, 61, 49, 41, 40), 2632, 98, 61, 50, 41, 41, 0, 0, 0) in
  // F17: "(uid=a(b)" (9 B) unescaped '(' injection at s[2640]
  let f17 = put8(w(f16, 2648, 41), 2640, 40, 117, 105, 100, 61, 97, 40, 98) in
  // F18: "(uid=a\0b)" (9 B) NUL byte injection at s[2656]
  let f18 = put8(w(f17, 2664, 41), 2656, 40, 117, 105, 100, 61, 97, 0, 98) in
  // F19: "(uid=a\2G)" (9 B) bad hex escape at s[2672]
  let f19 = put8(w(f18, 2680, 41), 2672, 40, 117, 105, 100, 61, 97, 92, 50) in
  let f19b = w(w(f19, 2679, 50), 2680, 71) in
  let f19c = w(f19b, 2681, 41) in
  // F20: "(uid=a\2)" (8 B) truncated escape at s[2688]
  let f20 = put8(f19c, 2688, 40, 117, 105, 100, 61, 97, 92, 50) in
  let f20b = w(f20, 2696, 41) in
  // F21: "(!(!(!(!(a=1)))))" (17 B) depth=5 at s[2704]
  let f21 = put8(put8(f20b, 2704, 40, 33, 40, 33, 40, 33, 40, 33), 2712, 40, 97, 61, 49, 41, 41, 41, 41) in
  let f21b = w(f21, 2720, 41) in
  // F22: "(uid=*)(|(uid=*))" injection payload inside uid value: "(uid=a)(b=c)" (12 B) at s[2736]
  put8(put4(f21b, 2744, 98, 61, 99, 41), 2736, 40, 117, 105, 100, 61, 97, 41, 40);

// ---------------------------------------------------------------------------
// Group 1: RFC 4514 DN Checks 1-16
// ---------------------------------------------------------------------------
fn run_group1(s:ints) -> ints =
  let s1 = rec_ok(dn_parse(s, 2048, 15), 1) in
  let s2 = rec_ok(dn_parse(s1, 2080, 15), 2) in
  let s3 = rec_ok(dn_parse(s2, 2112, 7), 3) in
  let s4 = rec_ok(dn_parse(s3, 2128, 8), 4) in
  let s5 = rec_ok(dn_parse(s4, 2144, 7), 5) in
  // 6. canonicalizer lowercases "CN=" -> "cn="
  let s6p = dn_parse(w(s5, 1128, 1), 2048, 15) in
  let s6a = rec_eq_acc(s6p, 1128, 1300, 99) in
  let s6 = rec_eq(rec_eq_acc(s6a, 1128, 1301, 110), 6, 1128, 1) in
  let s7 = rec_err(dn_parse(s6, 2048, 0), 7, 1) in
  let s8 = rec_err(dn_parse(s7, 2160, 5), 8, 7) in
  let s9 = rec_err(dn_parse(s8, 2168, 5), 9, 7) in
  let s10 = rec_err(dn_parse(s9, 2176, 10), 10, 2) in
  let s11 = rec_err(dn_parse(s10, 2192, 4), 11, 3) in
  let s12 = rec_err(dn_parse(s11, 2200, 2), 12, 4) in
  let s13 = rec_err(dn_parse(s12, 2208, 6), 13, 5) in
  let s14 = rec_err(dn_parse(s13, 2224, 7), 14, 6) in
  let s15 = rec_err(dn_parse(s14, 2240, 6), 15, 6) in
  rec_err(dn_parse(s15, 2256, 5), 16, 2);

// ---------------------------------------------------------------------------
// Group 2: RFC 4515 LDAP Filter Checks 17-30
// ---------------------------------------------------------------------------
fn run_group2(s:ints) -> ints =
  let s17 = rec_ok(flt_parse(s, 2400, 7, 6, 16, 1), 17) in
  let s18 = rec_ok(flt_parse(s17, 2416, 6, 6, 16, 1), 18) in
  let s19 = rec_ok(flt_parse(s18, 2432, 8, 6, 16, 1), 19) in
  let s20a = rec_ok_acc(flt_parse(w(s19, 1128, 1), 2448, 7, 6, 16, 1), 1128) in
  let s20b = rec_ok_acc(flt_parse(s20a, 2464, 6, 6, 16, 1), 1128) in
  let s20 = rec_eq(rec_ok_acc(flt_parse(s20b, 2480, 6, 6, 16, 1), 1128), 20, 1128, 1) in
  let s21a = rec_ok_acc(flt_parse(w(s20, 1128, 1), 2496, 13, 6, 16, 1), 1128) in
  let s21b = rec_ok_acc(flt_parse(s21a, 2512, 13, 6, 16, 1), 1128) in
  let s21 = rec_eq(rec_ok_acc(flt_parse(s21b, 2528, 8, 6, 16, 1), 1128), 21, 1128, 1) in
  let s22 = rec_ok(flt_parse(s21, 2544, 16, 3, 16, 1), 22) in
  let s23 = rec_ok(flt_parse(s22, 2560, 13, 6, 16, 1), 23) in
  let s24 = rec_err(flt_parse(s23, 2576, 5, 6, 16, 1), 24, 8) in
  let s25 = rec_err(flt_parse(s24, 2592, 7, 6, 16, 1), 25, 9) in
  let s26a = rec_err_acc(flt_parse(w(s25, 1128, 1), 2608, 2, 6, 16, 1), 1128, 10) in
  let s26 = rec_eq(rec_err_acc(flt_parse(s26a, 2616, 3, 6, 16, 1), 1128, 10), 26, 1128, 1) in
  let s27 = rec_err(flt_parse(s26, 2624, 13, 6, 16, 1), 27, 13) in
  let s28 = rec_err(flt_parse(s27, 2640, 9, 6, 16, 1), 28, 14) in
  let s29 = rec_err(flt_parse(s28, 2656, 9, 6, 16, 1), 29, 14) in
  let s30a = rec_err_acc(flt_parse(w(s29, 1128, 1), 2672, 10, 6, 16, 1), 1128, 15) in
  rec_eq(rec_err_acc(flt_parse(s30a, 2688, 9, 6, 16, 1), 1128, 15), 30, 1128, 1);

// ---------------------------------------------------------------------------
// Group 3: Bounds, Injection Payloads & Full E2E Checks 31-38
// ---------------------------------------------------------------------------
fn run_group3(s:ints) -> ints =
  // 31. Depth bomb rejected (depth=5 > max_depth=4)
  let s31 = rec_err(flt_parse(s, 2704, 17, 4, 16, 1), 31, 11) in
  // 32. Node count bomb rejected (nodes=4 > max_nodes=3 on "(&(a=1)(!(b=2)))")
  let s32 = rec_err(flt_parse(s31, 2544, 16, 6, 3, 1), 32, 12) in
  // 33. Classic injection "(uid=a)(b=c)" rejected
  let s33 = rec_err(flt_parse(s32, 2736, 12, 6, 16, 1), 33, 9) in
  // 34. Wildcard rejected when allow_wildcard=0
  let s34 = rec_err(flt_parse(s33, 2432, 8, 6, 16, 0), 34, 17) in
  // 35. Full E2E valid bind DN + valid search filter PASS
  let e35a = rec_ok_acc(dn_parse(w(s34, 1128, 1), 2048, 15), 1128) in
  let e35b = rec_ok_acc(flt_parse(e35a, 2544, 16, 4, 8, 1), 1128) in
  let s35 = rec_eq(e35b, 35, 1128, 1) in
  // 36. Full E2E adversarial bind DN unescaped ';' rejected
  let s36 = rec_err(dn_parse(s35, 2208, 6), 36, 5) in
  // 37. Full E2E depth bomb inside nested filter rejected
  let s37 = rec_err(flt_parse(s36, 2704, 17, 4, 32, 1), 37, 11) in
  // 38. Full E2E escaped parens in filter PASS (safe user input)
  rec_ok(flt_parse(s37, 2560, 13, 4, 8, 0), 38);

fn sum_flag_step(s:ints, i:int, start:int, n_off:int) -> ints =
  let v = r(s, 7944 + start + i) in
  w(s, n_off, r(s, n_off) + (v == 1 ? 1 : 0));

fn first_fail_step(s:ints, i:int) -> ints =
  (r(s, 7939) == 0 && r(s, 7944 + i) != 1) ? w(s, 7939, i + 1) : s;

fn main(s:ints) -> ints =
  let s0 = zero_range(s, 7936, 48) in
  let s1 = load_fixtures(s0) in
  let s2 = run_group1(s1) in
  let s3 = run_group2(s2) in
  let s4 = run_group3(s3) in
  let s5 = iterate(sum_flag_step, 16, w(s4, 7940, 0), 0, 7940) in
  let s6 = iterate(sum_flag_step, 14, w(s5, 7941, 0), 16, 7941) in
  let s7 = iterate(sum_flag_step, 8, w(s6, 7942, 0), 30, 7942) in
  let g1 = r(s7, 7940) == 16 ? 1 : 0 in
  let g2 = r(s7, 7941) == 14 ? 1 : 0 in
  let g3 = r(s7, 7942) == 8 ? 1 : 0 in
  let passed = r(s7, 7940) + r(s7, 7941) + r(s7, 7942) in
  let s8 = iterate(first_fail_step, 38, w(s7, 7939, 0)) in
  let all_ok = (passed == 38 && r(s8, 7939) == 0) ? 1 : 0 in
  let s9 = w(w(w(s8, 7936, all_ok), 7937, passed), 7938, 38) in
  w(w(w(w(s9, 7940, g1), 7941, g2), 7942, g3), 7943, 1279541584);
