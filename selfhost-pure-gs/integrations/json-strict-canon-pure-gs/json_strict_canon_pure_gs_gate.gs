// Pure-GS zero-libc strict RFC 8259 JSON parser & RFC 8785 (JCS) canonical /
// duplicate-key / depth security validator gate.
// Strictly linear s:ints (every let-bound ints has refcount == 1 per
// docs/PURE_GS_LINEAR_INTS_GUIDE.md), zero recursion, zero nested iterate,
// zero external imports.

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);
fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

fn zero_step(s:ints, i:int, o:int) -> ints = w(s, o + i, 0);
fn zero_range(s:ints, o:int, n:int) -> ints = iterate(zero_step, n, s, o);

fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_num_char(c:int) -> int =
  (is_digit(c) == 1 || c == 46 || c == 101 || c == 69 || c == 43 || c == 45) ? 1 : 0;
fn is_valid_esc(c:int) -> int =
  (c == 34 || c == 92 || c == 47 || c == 98 || c == 102 || c == 110 || c == 114 || c == 116) ? 1 : 0;

fn hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  (c >= 65 && c <= 70) ? (c - 55) :
  (c >= 97 && c <= 102) ? (c - 87) : -1;

fn set_res(s:ints, ok:int, err:int, v1:int, v2:int) -> ints =
  put4(s, 1120, ok, err, v1, v2);

fn js_fail(s:ints, e:int) -> ints =
  r(s, 1200) == 0 ? w(s, 1200, e) : s;

// Unrolled lexicographical key compare (up to 16 bytes, zero nested iterate)
// Returns -1 if a<b, 0 if a==b, 1 if a>b
fn kcmp_at(s:ints, a:int, al:int, b:int, bl:int, i:int) -> int =
  (i >= al && i >= bl) ? 0 :
  i >= al ? -1 :
  i >= bl ? 1 :
  r(s, a + i) < r(s, b + i) ? -1 :
  r(s, a + i) > r(s, b + i) ? 1 : 2;

fn kcmp_step(acc:int, s:ints, a:int, al:int, b:int, bl:int, i:int) -> int =
  acc != 2 ? acc : kcmp_at(s, a, al, b, bl, i);

fn key_cmp(s:ints, a:int, al:int, b:int, bl:int) -> int =
  let c0 = kcmp_step(2, s, a, al, b, bl, 0) in
  let c1 = kcmp_step(c0, s, a, al, b, bl, 1) in
  let c2 = kcmp_step(c1, s, a, al, b, bl, 2) in
  let c3 = kcmp_step(c2, s, a, al, b, bl, 3) in
  let c4 = kcmp_step(c3, s, a, al, b, bl, 4) in
  let c5 = kcmp_step(c4, s, a, al, b, bl, 5) in
  let c6 = kcmp_step(c5, s, a, al, b, bl, 6) in
  let c7 = kcmp_step(c6, s, a, al, b, bl, 7) in
  let c8 = kcmp_step(c7, s, a, al, b, bl, 8) in
  let c9 = kcmp_step(c8, s, a, al, b, bl, 9) in
  let c10 = kcmp_step(c9, s, a, al, b, bl, 10) in
  let c11 = kcmp_step(c10, s, a, al, b, bl, 11) in
  let c12 = kcmp_step(c11, s, a, al, b, bl, 12) in
  let c13 = kcmp_step(c12, s, a, al, b, bl, 13) in
  let c14 = kcmp_step(c13, s, a, al, b, bl, 14) in
  let c15 = kcmp_step(c14, s, a, al, b, bl, 15) in
  c15 == 2 ? (al < bl ? -1 : al > bl ? 1 : 0) : c15;

// Check key at slot k of object depth d against new key (off, len)
fn chk_key_slot(s:ints, d:int, cnt:int, k:int, off:int, len:int, canon:int) -> ints =
  (r(s, 1200) != 0 || k >= cnt) ? s :
  let base = 1500 + d * 16 + k * 2 in
  let c = key_cmp(s, r(s, base), r(s, base + 1), off, len) in
  c == 0 ? js_fail(s, 11) :
  (canon == 1 && k == cnt - 1 && c > 0) ? js_fail(s, 12) : s;

fn __l_store_key(s:ints, d:int, cnt:int, off:int, len:int) -> ints =
  (r(s, 1200) != 0 || cnt >= 8) ? s :
  let base = 1500 + d * 16 + cnt * 2 in
  w(w(w(s, base, off), base + 1, len), 1400 + d, cnt + 1);

fn record_obj_key(s:ints, d:int, off:int, len:int, canon:int) -> ints =
  let cnt = r(s, 1400 + d) in
  let s1 = chk_key_slot(s, d, cnt, 0, off, len, canon) in
  let s2 = chk_key_slot(s1, d, cnt, 1, off, len, canon) in
  let s3 = chk_key_slot(s2, d, cnt, 2, off, len, canon) in
  let s4 = chk_key_slot(s3, d, cnt, 3, off, len, canon) in
  let s5 = chk_key_slot(s4, d, cnt, 4, off, len, canon) in
  let s6 = chk_key_slot(s5, d, cnt, 5, off, len, canon) in
  let s7 = chk_key_slot(s6, d, cnt, 6, off, len, canon) in
  let s8 = chk_key_slot(s7, d, cnt, 7, off, len, canon) in
  __l_store_key(s8, d, cnt, off, len);

// After completing a value, return to parent container or EOF mode
fn after_val_mode(s:ints) -> ints =
  let d = r(s, 1202) in
  d == 0 ? w(s, 1204, 5) :
  r(s, 1300 + d) == 1 ? w(s, 1204, 4) :
  w(s, 1204, 3);

// Container push/pop
fn __l_push_body(s:ints, nd:int, kind:int) -> ints =
  let sm = nd > r(s, 1217) ? w(s, 1217, nd) : s in
  let s1 = w(w(sm, 1202, nd), 1300 + nd, kind) in
  let s2 = kind == 2 ? w(s1, 1400 + nd, 0) : s1 in
  w(s2, 1204, kind == 1 ? 0 : 1);

fn push_cont(s:ints, kind:int) -> ints =
  let nd = r(s, 1202) + 1 in
  nd > 16 ? js_fail(s, 10) : __l_push_body(s, nd, kind);

fn pop_cont(s:ints, kind:int) -> ints =
  let d = r(s, 1202) in
  (d <= 0 || r(s, 1300 + d) != kind) ? js_fail(s, 2) :
  after_val_mode(w(s, 1202, d - 1));

// UTF-8 validator inside strings (s[1230]=rem, s[1231]=cp, s[1232]=min_cp)
fn utf8_start(s:ints, c:int) -> ints =
  c < 128 ? s :
  (c >= 194 && c <= 223) ? w(w(w(s, 1230, 1), 1231, u32_and(c, 31)), 1232, 128) :
  (c >= 224 && c <= 239) ? w(w(w(s, 1230, 2), 1231, u32_and(c, 15)), 1232, 2048) :
  (c >= 240 && c <= 244) ? w(w(w(s, 1230, 3), 1231, u32_and(c, 7)), 1232, 65536) :
  js_fail(s, 6);

fn __l_utf8_chk(s:ints, rem:int, cp:int) -> ints =
  rem > 0 ? s :
  (cp < r(s, 1232) || cp > 1114111 || (cp >= 55296 && cp <= 57343)) ? js_fail(s, 6) :
  s;

fn utf8_cont(s:ints, c:int) -> ints =
  (c < 128 || c > 191) ? js_fail(s, 6) :
  let rem = r(s, 1230) - 1 in
  let cp = u32_or(u32_shl(r(s, 1231), 6), u32_and(c, 63)) in
  __l_utf8_chk(w(w(s, 1230, rem), 1231, cp), rem, cp);

// String end helper (single-use s1 via __l_after_key)
fn __l_after_key(s:ints) -> ints =
  r(s, 1200) != 0 ? s : w(s, 1204, 2);

fn finish_key_str(s:ints, end_pos:int) -> ints =
  let st = r(s, 1207) in
  let s1 = record_obj_key(s, r(s, 1202), st, end_pos - st, r(s, 1203)) in
  __l_after_key(s1);

fn finish_str(s:ints, end_pos:int) -> ints =
  r(s, 1230) != 0 ? js_fail(s, 6) :
  r(s, 1205) == 1 ? finish_key_str(s, end_pos) :
  after_val_mode(s);

fn start_str(s:ints, pos:int, is_key:int) -> ints =
  w(w(w(w(s, 1204, 6), 1205, is_key), 1207, pos + 1), 1230, 0);

// String state handlers
fn str_regular(s:ints, c:int, pos:int) -> ints =
  r(s, 1230) > 0 ? utf8_cont(s, c) :
  c < 32 ? js_fail(s, 3) :
  c == 34 ? finish_str(s, pos) :
  c == 92 ? w(s, 1204, 7) :
  utf8_start(s, c);

fn str_escape(s:ints, c:int) -> ints =
  c == 117 ? w(w(w(w(s, 1204, 8), 1208, 0), 1209, 0), 1210, 0) :
  is_valid_esc(c) == 1 ? w(s, 1204, 6) :
  js_fail(s, 4);

fn str_uhex_done(s:ints, v:int, is_low:int) -> ints =
  (is_low == 1 && v >= 56320 && v <= 57343) ? w(s, 1204, 6) :
  is_low == 1 ? js_fail(s, 5) :
  (v >= 55296 && v <= 56319) ? w(w(s, 1204, 9), 1210, 1) :
  (v >= 56320 && v <= 57343) ? js_fail(s, 5) :
  w(s, 1204, 6);

fn str_uhex(s:ints, c:int) -> ints =
  let hv = hex_val(c) in
  hv < 0 ? js_fail(s, 4) :
  let nv = u32_or(u32_shl(r(s, 1209), 4), hv) in
  let cnt = r(s, 1208) + 1 in
  cnt < 4 ? w(w(s, 1209, nv), 1208, cnt) :
  str_uhex_done(s, nv, r(s, 1210) == 3 ? 1 : 0);

fn str_surr_wait(s:ints, c:int) -> ints =
  let ph = r(s, 1210) in
  ph == 1 ? (c == 92 ? w(s, 1210, 2) : js_fail(s, 5)) :
  c == 117 ? w(w(w(w(s, 1204, 8), 1208, 0), 1209, 0), 1210, 3) :
  js_fail(s, 5);

// Number canonical check before closing number token
fn num_canon_ok(s:ints) -> int =
  r(s, 1203) == 0 ? 1 :
  (r(s, 1212) == 1 && r(s, 1222) == 1) ? 0 :
  r(s, 1221) == 1 ? 0 :
  (r(s, 1220) == 1 && r(s, 1213) == 48) ? 0 : 1;

fn finish_num(s:ints) -> ints =
  let ph = r(s, 1211) in
  (ph != 1 && ph != 2 && ph != 4 && ph != 7) ? js_fail(s, 7) :
  num_canon_ok(s) == 0 ? js_fail(s, 13) :
  after_val_mode(s);

fn __l_start_num_body(s:ints, c:int) -> ints =
  c == 45 ? w(w(s, 1211, 0), 1212, 1) :
  c == 48 ? w(w(w(s, 1211, 1), 1212, 0), 1213, 48) :
  w(w(w(w(s, 1211, 2), 1212, 0), 1213, c), 1222, 0);

fn start_num(s:ints, c:int) -> ints =
  __l_start_num_body(put4(w(s, 1204, 10), 1220, 0, 0, 1, 0), c);

fn num_digit(s:ints, c:int, ph:int) -> ints =
  let nz = c == 48 ? r(s, 1222) : 0 in
  (ph == 0 && c == 48) ? w(w(s, 1211, 1), 1213, 48) :
  ph == 0 ? w(w(w(s, 1211, 2), 1213, c), 1222, 0) :
  ph == 1 ? js_fail(s, 7) :
  ph == 2 ? w(w(s, 1213, c), 1222, nz) :
  (ph == 3 || ph == 4) ? w(w(w(s, 1211, 4), 1213, c), 1222, nz) :
  w(s, 1211, 7);

fn num_step_char(s:ints, c:int) -> ints =
  let ph = r(s, 1211) in
  is_digit(c) == 1 ? num_digit(s, c, ph) :
  (c == 46 && (ph == 1 || ph == 2)) ? w(w(s, 1211, 3), 1220, 1) :
  ((c == 101 || c == 69) && (ph == 1 || ph == 2 || ph == 4)) ? w(w(s, 1211, 5), 1221, 1) :
  ((c == 43 || c == 45) && ph == 5) ? w(s, 1211, 6) :
  js_fail(s, 7);

// Keyword matching: 1="true", 2="false", 3="null"
fn kw_char(kw:int, idx:int) -> int =
  (kw == 1 && idx == 0) ? 116 : (kw == 1 && idx == 1) ? 114 : (kw == 1 && idx == 2) ? 117 : kw == 1 ? 101 :
  (kw == 2 && idx == 0) ? 102 : (kw == 2 && idx == 1) ? 97 : (kw == 2 && idx == 2) ? 108 : (kw == 2 && idx == 3) ? 115 : kw == 2 ? 101 :
  idx == 0 ? 110 : idx == 1 ? 117 : 108;

fn kw_len(kw:int) -> int = kw == 1 ? 4 : kw == 2 ? 5 : 4;

fn kw_step(s:ints, c:int) -> ints =
  let kw = r(s, 1214) in
  let idx = r(s, 1215) in
  c != kw_char(kw, idx) ? js_fail(s, 2) :
  idx + 1 >= kw_len(kw) ? after_val_mode(s) :
  w(s, 1215, idx + 1);

fn start_kw(s:ints, kw:int) -> ints =
  w(w(w(s, 1204, 11), 1214, kw), 1215, 1);

// Structural mode handlers
fn mode_val(s:ints, c:int, pos:int) -> ints =
  (is_ws(c) == 1 && r(s, 1203) == 1) ? js_fail(s, 14) :
  is_ws(c) == 1 ? s :
  c == 123 ? push_cont(s, 2) :
  c == 91 ? push_cont(s, 1) :
  (c == 93 && r(s, 1202) > 0 && r(s, 1300 + r(s, 1202)) == 1 && r(s, 1225) == 0) ? pop_cont(s, 1) :
  c == 93 ? js_fail(s, 8) :
  c == 34 ? start_str(s, pos, 0) :
  (c == 45 || is_digit(c) == 1) ? start_num(s, c) :
  c == 116 ? start_kw(s, 1) :
  c == 102 ? start_kw(s, 2) :
  c == 110 ? start_kw(s, 3) :
  js_fail(s, 2);

fn mode_obj_key(s:ints, c:int, pos:int) -> ints =
  (is_ws(c) == 1 && r(s, 1203) == 1) ? js_fail(s, 14) :
  is_ws(c) == 1 ? s :
  (c == 125 && r(s, 1225) == 0) ? pop_cont(s, 2) :
  c == 125 ? js_fail(s, 8) :
  c == 34 ? start_str(s, pos, 1) :
  js_fail(s, 2);

fn mode_colon(s:ints, c:int) -> ints =
  (is_ws(c) == 1 && r(s, 1203) == 1) ? js_fail(s, 14) :
  is_ws(c) == 1 ? s :
  c == 58 ? w(w(s, 1204, 0), 1225, 0) :
  js_fail(s, 2);

fn mode_obj_after(s:ints, c:int) -> ints =
  (is_ws(c) == 1 && r(s, 1203) == 1) ? js_fail(s, 14) :
  is_ws(c) == 1 ? s :
  c == 44 ? w(w(s, 1204, 1), 1225, 1) :
  c == 125 ? pop_cont(s, 2) :
  js_fail(s, 2);

fn mode_arr_after(s:ints, c:int) -> ints =
  (is_ws(c) == 1 && r(s, 1203) == 1) ? js_fail(s, 14) :
  is_ws(c) == 1 ? s :
  c == 44 ? w(w(s, 1204, 0), 1225, 1) :
  c == 93 ? pop_cont(s, 1) :
  js_fail(s, 2);

fn mode_eof(s:ints, c:int) -> ints =
  (is_ws(c) == 1 && r(s, 1203) == 1) ? js_fail(s, 14) :
  is_ws(c) == 1 ? s :
  js_fail(s, 9);

fn js_dispatch(s:ints, c:int, pos:int) -> ints =
  let m = r(s, 1204) in
  m == 0 ? mode_val(s, c, pos) :
  m == 1 ? mode_obj_key(s, c, pos) :
  m == 2 ? mode_colon(s, c) :
  m == 3 ? mode_obj_after(s, c) :
  m == 4 ? mode_arr_after(s, c) :
  m == 5 ? mode_eof(s, c) :
  m == 6 ? str_regular(s, c, pos) :
  m == 7 ? str_escape(s, c) :
  m == 8 ? str_uhex(s, c) :
  m == 9 ? str_surr_wait(s, c) :
  m == 11 ? kw_step(s, c) :
  s;

fn __l_after_fnum(s:ints, c:int, pos:int) -> ints =
  r(s, 1200) != 0 ? s : js_dispatch(s, c, pos);

fn js_num_delim(s:ints, c:int, pos:int) -> ints =
  __l_after_fnum(finish_num(s), c, pos);

fn js_step_num(s:ints, c:int, pos:int) -> ints =
  is_num_char(c) == 1 ? num_step_char(s, c) :
  js_num_delim(s, c, pos);

fn js_step_eof(s:ints) -> ints =
  r(s, 1204) == 10 ? finish_num(s) : s;

fn js_step(s:ints, i:int, off:int, len:int) -> ints =
  r(s, 1200) != 0 ? s :
  i == len ? js_step_eof(s) :
  let pos = off + i in
  let c = r(s, pos) in
  r(s, 1204) == 10 ? js_step_num(s, c, pos) :
  js_dispatch(s, c, pos);

fn js_finish(s:ints) -> ints =
  r(s, 1200) != 0 ? set_res(s, 0, r(s, 1200), r(s, 1217), 0) :
  (r(s, 1204) != 5 || r(s, 1202) != 0) ? set_res(s, 0, 15, r(s, 1217), 0) :
  set_res(s, 1, 0, r(s, 1217), 0);

// ---------------------------------------------------------------------------
// Fixture strings placed in s[2000..]
// ---------------------------------------------------------------------------
fn load_fix_a(s:ints) -> ints =
  // 2000: {"a":1,"b":[true,false,null]} (29 B)
  let a1 = put8(put8(s, 2000, 123,34,97,34,58,49,44,34), 2008, 98,34,58,91,116,114,117,101) in
  let a2 = put8(put8(a1, 2024, 117,108,108,93,125,0,0,0), 2016, 44,102,97,108,115,101,44,110) in
  // 2032: "" (2 B)
  let a3 = put4(a2, 2032, 34,34,0,0) in
  // 2040: "hello\n\t\"\\\/\b\f\r" (23 B)
  let a4 = put8(put8(a3, 2040, 34,104,101,108,108,111,92,110), 2048, 92,116,92,34,92,92,92,47) in
  let a5 = put8(a4, 2056, 92,98,92,102,92,114,34,0) in
  // 2072: "\u0041" (8 B)
  let a6 = put8(a5, 2072, 34,92,117,48,48,52,49,34) in
  // 2088: "\uD83D\uDE00" (14 B)
  let a7 = put8(put8(a6, 2088, 34,92,117,68,56,51,68,92), 2096, 117,68,69,48,48,34,0,0) in
  // 2112: 0 (1 B), 2116: -12.34e+5 (9 B), 2128: [1,2,3] (7 B)
  let a8 = put8(put4(a7, 2120, 51,52,101,43), 2112, 48,0,0,0,45,49,50,46) in
  let a9 = put8(w(a8, 2124, 53), 2128, 91,49,44,50,44,51,93,0) in
  // 2144: 16x '[' + 16x ']' (32 B, depth=16 OK)
  let b1 = put8(put8(a9, 2144, 91,91,91,91,91,91,91,91), 2152, 91,91,91,91,91,91,91,91) in
  let b2 = put8(put8(b1, 2160, 93,93,93,93,93,93,93,93), 2168, 93,93,93,93,93,93,93,93) in
  // 2184: 17x '[' + 17x ']' (34 B, depth=17 -> err=10)
  let b3 = put8(put8(b2, 2184, 91,91,91,91,91,91,91,91), 2192, 91,91,91,91,91,91,91,91) in
  let b4 = put8(put8(w(b3, 2200, 91), 2201, 93,93,93,93,93,93,93,93), 2209, 93,93,93,93,93,93,93,93) in
  w(b4, 2217, 93);

fn load_fix_b(s:ints) -> ints =
  // 2232: [1,2,3,] (8 B)
  let a1 = put8(s, 2232, 91,49,44,50,44,51,44,93) in
  // 2248: {"a":1,} (8 B)
  let a2 = put8(a1, 2248, 123,34,97,34,58,49,44,125) in
  // 2264: 123 456 (7 B)
  let a3 = put8(a2, 2264, 49,50,51,32,52,53,54,0) in
  // 2280: {} x (4 B)
  let a4 = put4(a3, 2280, 123,125,32,120) in
  // 2288: [1,2 (4 B)
  let a5 = put4(a4, 2288, 91,49,44,50) in
  // 2300: "\x00" (3 B)
  let a6 = put4(a5, 2300, 34,0,34,0) in
  // 2308: "\n"(raw 0x0a) (3 B)
  let a7 = put4(a6, 2308, 34,10,34,0) in
  // 2316: "\x" (4 B)
  let a8 = put4(a7, 2316, 34,92,120,34) in
  // 2328: "\u123G" (8 B)
  let a9 = put8(a8, 2328, 34,92,117,49,50,51,71,34) in
  // 2344: "\uD800" (8 B)
  let b1 = put8(a9, 2344, 34,92,117,68,56,48,48,34) in
  // 2360: "\uD800a" (9 B)
  let b2 = put8(w(b1, 2368, 34), 2360, 34,92,117,68,56,48,48,97) in
  // 2376: "\uD800\u0041" (14 B)
  let b3 = put8(put8(b2, 2376, 34,92,117,68,56,48,48,92), 2384, 117,48,48,52,49,34,0,0) in
  // 2400: "\uDC00" (8 B)
  put8(b3, 2400, 34,92,117,68,67,48,48,34);

fn load_fix_c(s:ints) -> ints =
  // 2416: "\xc0\xaf" (4 B, overlong UTF-8)
  let a1 = put4(s, 2416, 34,192,175,34) in
  // 2424: "\xc3\xa9" (4 B, valid UTF-8 é)
  let a2 = put4(a1, 2424, 34,195,169,34) in
  // 2440: 01 (2 B)
  let a3 = put4(a2, 2440, 48,49,0,0) in
  // 2448: -01 (3 B)
  let a4 = put4(a3, 2448, 45,48,49,0) in
  // 2456: 1. (2 B)
  let a5 = put4(a4, 2456, 49,46,0,0) in
  // 2464: 1e (2 B)
  let a6 = put4(a5, 2464, 49,101,0,0) in
  // 2472: {"a":1,"a":2} (13 B)
  let a7 = put8(put8(a6, 2472, 123,34,97,34,58,49,44,34), 2480, 97,34,58,50,125,0,0,0) in
  // 2496: {"a":1,"b":2,"a":3} (19 B)
  let a8 = put8(put8(a7, 2496, 123,34,97,34,58,49,44,34), 2504, 98,34,58,50,44,34,97,34) in
  let a9 = put4(a8, 2512, 58,51,125,0) in
  // 2520: {"a":{"a":1},"b":2} (19 B)
  let b1 = put8(put8(a9, 2520, 123,34,97,34,58,123,34,97), 2528, 34,58,49,125,44,34,98,34) in
  let b2 = put4(b1, 2536, 58,50,125,0) in
  // 2544: {"a":1,"b":2} (13 B)
  let b3 = put8(put8(b2, 2544, 123,34,97,34,58,49,44,34), 2552, 98,34,58,50,125,0,0,0) in
  // 2568: {"b":2,"a":1} (13 B)
  let b4 = put8(put8(b3, 2568, 123,34,98,34,58,50,44,34), 2576, 97,34,58,49,125,0,0,0) in
  // 2592: -0 (2 B), 2600: 1.0 (3 B), 2608: 1.20 (4 B), 2616: 1e2 (3 B)
  let b5 = put8(put8(b4, 2592, 45,48,0,0,0,0,0,0), 2600, 49,46,48,0,0,0,0,0) in
  let b6 = put8(b5, 2608, 49,46,50,48,0,0,0,0) in
  let b7 = put4(b6, 2616, 49,101,50,0) in
  // 2624: {"a": 1} (8 B)
  let b8 = put8(b7, 2624, 123,34,97,34,58,32,49,125) in
  // 2640: {"a":[1,2.5,true],"z":{"k":"ok"}} (33 B)
  let b9 = put8(put8(b8, 2640, 123,34,97,34,58,91,49,44), 2648, 50,46,53,44,116,114,117,101) in
  let c1 = put8(put8(b9, 2656, 93,44,34,122,34,58,123,34), 2664, 107,34,58,34,111,107,34,125) in
  w(c1, 2672, 125);

// Test case descriptor table at s[3000..]: 6 ints per case
// (off, len, canon, want_ok, want_err_or_depth, check_idx)
fn case_row(s:ints, idx:int, off:int, len:int, canon:int, wok:int, wv:int) -> ints =
  let b = 3000 + (idx - 1) * 6 in
  put4(put4(s, b, off, len, canon, wok), b + 4, wv, idx, 0, 0);

fn load_cases_1(s:ints) -> ints =
  let s1 = case_row(s, 1, 2000, 29, 0, 1, -1) in
  let s2 = case_row(s1, 2, 2032, 2, 0, 1, -1) in
  let s3 = case_row(s2, 3, 2040, 23, 0, 1, -1) in
  let s4 = case_row(s3, 4, 2072, 8, 0, 1, -1) in
  let s5 = case_row(s4, 5, 2088, 14, 0, 1, -1) in
  let s6 = case_row(s5, 6, 2112, 1, 0, 1, -1) in
  let s7 = case_row(s6, 7, 2116, 9, 0, 1, -1) in
  let s8 = case_row(s7, 8, 2128, 7, 0, 1, -1) in
  let s9 = case_row(s8, 9, 2144, 32, 0, 1, 16) in
  let s10 = case_row(s9, 10, 2184, 34, 0, 0, 10) in
  let s11 = case_row(s10, 11, 2000, 0, 0, 0, 1) in
  let s12 = case_row(s11, 12, 2232, 8, 0, 0, 8) in
  let s13 = case_row(s12, 13, 2248, 8, 0, 0, 8) in
  case_row(s13, 14, 2264, 7, 0, 0, 9);

fn load_cases_2(s:ints) -> ints =
  let s1 = case_row(s, 15, 2280, 4, 0, 0, 9) in
  let s2 = case_row(s1, 16, 2288, 4, 0, 0, 15) in
  let s3 = case_row(s2, 17, 2300, 3, 0, 0, 3) in
  let s4 = case_row(s3, 18, 2308, 3, 0, 0, 3) in
  let s5 = case_row(s4, 19, 2316, 4, 0, 0, 4) in
  let s6 = case_row(s5, 20, 2328, 8, 0, 0, 4) in
  let s7 = case_row(s6, 21, 2344, 8, 0, 0, 5) in
  let s8 = case_row(s7, 22, 2360, 9, 0, 0, 5) in
  let s9 = case_row(s8, 23, 2376, 14, 0, 0, 5) in
  let s10 = case_row(s9, 24, 2400, 8, 0, 0, 5) in
  let s11 = case_row(s10, 25, 2416, 4, 0, 0, 6) in
  let s12 = case_row(s11, 26, 2424, 4, 0, 1, -1) in
  let s13 = case_row(s12, 27, 2440, 2, 0, 0, 7) in
  case_row(s13, 28, 2448, 3, 0, 0, 7);

fn load_cases_3(s:ints) -> ints =
  let s1 = case_row(s, 29, 2456, 2, 0, 0, 7) in
  let s2 = case_row(s1, 30, 2464, 2, 0, 0, 7) in
  let s3 = case_row(s2, 31, 2472, 13, 0, 0, 11) in
  let s4 = case_row(s3, 32, 2496, 19, 0, 0, 11) in
  let s5 = case_row(s4, 33, 2520, 19, 0, 1, 2) in
  let s6 = case_row(s5, 34, 2544, 13, 1, 1, 1) in
  let s7 = case_row(s6, 35, 2568, 13, 1, 0, 12) in
  let s8 = case_row(s7, 36, 2568, 13, 0, 1, 1) in
  let s9 = case_row(s8, 37, 2592, 2, 1, 0, 13) in
  let s10 = case_row(s9, 38, 2600, 3, 1, 0, 13) in
  let s11 = case_row(s10, 39, 2608, 4, 1, 0, 13) in
  let s12 = case_row(s11, 40, 2616, 3, 1, 0, 13) in
  let s13 = case_row(s12, 41, 2624, 8, 1, 0, 14) in
  case_row(s13, 42, 2640, 33, 1, 1, 2);

fn zero_parser_state(s:ints) -> ints =
  let a = put8(put8(s, 1200, 0,0,0,0,0,0,0,0), 1208, 0,0,0,0,0,0,0,0) in
  let b = put8(put8(a, 1216, 0,0,0,0,0,0,0,0), 1224, 0,0,0,0,0,0,0,0) in
  put4(b, 1232, 0,0,0,0);

fn __l_rec_write(s:ints, idx:int, wok:int, wv:int, ci:int) -> ints =
  let ok = r(s, 1120) in
  let err = r(s, 1121) in
  let dep = r(s, 1122) in
  let pass = wok == 1 ? ((ok == 1 && (wv < 0 || dep == wv)) ? 1 : 0) : ((ok == 0 && err == wv) ? 1 : 0) in
  w(w(w(w(s, 7944 + (idx - 1), pass), 1290, ci + 1), 1291, 0), 1292, 0);

fn __l_after_step(s:ints, pos:int, len:int, wok:int, wv:int, idx:int, ci:int) -> ints =
  (r(s, 1200) != 0 || pos >= len) ? __l_rec_write(js_finish(s), idx, wok, wv, ci) :
  w(s, 1291, pos + 1);

fn harness_step(s:ints, tick:int) -> ints =
  let ci = r(s, 1290) in
  ci >= 42 ? s :
  let b = 3000 + ci * 6 in
  let off = r(s, b) in
  let len = r(s, b + 1) in
  let canon = r(s, b + 2) in
  let wok = r(s, b + 3) in
  let wv = r(s, b + 4) in
  let idx = r(s, b + 5) in
  let active = r(s, 1292) in
  let pos = r(s, 1291) in
  (active == 0 && len <= 0) ? w(w(w(w(s, 7944 + (idx - 1), (wok == 0 && wv == 1) ? 1 : 0), 1290, ci + 1), 1291, 0), 1292, 0) :
  active == 0 ? w(w(zero_parser_state(s), 1203, canon), 1292, 1) :
  __l_after_step(js_step(s, pos, off, len), pos, len, wok, wv, idx, ci);

fn sum_flag_step(s:ints, i:int, start:int, n_off:int) -> ints =
  let v = r(s, 7944 + start + i) in
  w(s, n_off, r(s, n_off) + (v == 1 ? 1 : 0));

fn first_fail_step(s:ints, i:int) -> ints =
  (r(s, 7939) == 0 && r(s, 7944 + i) != 1) ? w(s, 7939, i + 1) : s;

fn __l_emit_hdr(s:ints) -> ints =
  let passed = r(s, 7937) in
  let ff = r(s, 7939) in
  let g1 = r(s, 7940) == 16 ? 1 : 0 in
  let g2 = r(s, 7941) == 12 ? 1 : 0 in
  let g3 = r(s, 7942) == 14 ? 1 : 0 in
  let all = (passed == 42 && ff == 0) ? 1 : 0 in
  put4(put4(s, 7936, all, passed, 42, ff), 7940, g1, g2, g3, 1246973774);

fn summarize(s:ints) -> ints =
  let s1 = iterate(sum_flag_step, 42, s, 0, 7937) in
  let s2 = iterate(sum_flag_step, 16, s1, 0, 7940) in
  let s3 = iterate(sum_flag_step, 12, s2, 16, 7941) in
  let s4 = iterate(sum_flag_step, 14, s3, 28, 7942) in
  __l_emit_hdr(iterate(first_fail_step, 42, s4));

fn main(s:ints) -> ints =
  let s0 = zero_range(s, 7936, 56) in
  let s1 = load_fix_c(load_fix_b(load_fix_a(s0))) in
  let s2 = load_cases_3(load_cases_2(load_cases_1(s1))) in
  let s2a = w(w(w(s2, 1290, 0), 1291, 0), 1292, 0) in
  summarize(iterate(harness_step, 1200, s2a));
