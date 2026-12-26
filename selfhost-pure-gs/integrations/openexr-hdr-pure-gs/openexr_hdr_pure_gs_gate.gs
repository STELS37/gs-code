// OpenEXR Image Header strict parser & security verifier (BL-051)
// Pure-GS zero-libc deterministic gate. Linear ints ABI (geo=4096).
// Magic: "EXRH" = 1163416136
// Zero recursion, zero nested iterate, zero signed bit-31 shifts.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

// ---- State slots (s[3000..3025]) ----
// 3000 = err
// 3001 = mode (0=name_start, 1=name, 2=type, 3=size, 4=skip_val, 5=chlist, 6=done)
// 3002 = attr_cnt (output val on success)
// 3003 = max_name (31 or 255)
// 3004 = name_len
// 3005 = type_len
// 3006 = name_hash (29-bit rolling hash)
// 3007 = name_off
// 3008 = size_idx (0..3)
// 3009 = size_val
// 3010 = skip_rem
// 3011 = has_mask (bit0=comp, bit1=lineOrder, bit2=dataWin, bit3=dispWin, bit4=channels)
// 3012 = attr_kind (0=other, 1=comp, 2=lineOrder, 3=dataWin, 4=dispWin, 5=channels)
// 3013 = ch_mode (0=name_start, 1=name, 2=desc)
// 3014 = ch_cnt
// 3015 = ch_desc_idx (0..15)
// 3016 = ch_ptype_lo (byte 0 of pixel_type)
// 3017 = ch_ptype_bad (if bytes 1..3 != 0)
// 3018 = ch_done (saw trailing 0x00 in chlist)
// 3019 = done (saw header terminating 0x00)
// s[3200..3223]: seen attribute name hashes (up to 24 attributes)
// s[3101..3144]: selftest PASS(1)/FAIL(0) flags

fn set_err(s:ints, e:int) -> ints = r(s, 3000) != 0 ? s : w(s, 3000, e);
fn is_print(c:int) -> int = (c >= 32 && c <= 126) ? 1 : 0;

// Unrolled duplicate hash check across 24 slots (zero nested iterate)
fn eq_h(s:ints, idx:int, cnt:int, h:int) -> int =
  (idx < cnt && r(s, 3200 + idx) == h) ? 1 : 0;

fn is_dup_hash(s:ints, cnt:int, h:int) -> int =
  (eq_h(s, 0, cnt, h) + eq_h(s, 1, cnt, h) + eq_h(s, 2, cnt, h) + eq_h(s, 3, cnt, h) +
   eq_h(s, 4, cnt, h) + eq_h(s, 5, cnt, h) + eq_h(s, 6, cnt, h) + eq_h(s, 7, cnt, h) +
   eq_h(s, 8, cnt, h) + eq_h(s, 9, cnt, h) + eq_h(s, 10, cnt, h) + eq_h(s, 11, cnt, h) +
   eq_h(s, 12, cnt, h) + eq_h(s, 13, cnt, h) + eq_h(s, 14, cnt, h) + eq_h(s, 15, cnt, h) +
   eq_h(s, 16, cnt, h) + eq_h(s, 17, cnt, h) + eq_h(s, 18, cnt, h) + eq_h(s, 19, cnt, h) +
   eq_h(s, 20, cnt, h) + eq_h(s, 21, cnt, h) + eq_h(s, 22, cnt, h) + eq_h(s, 23, cnt, h)) > 0 ? 1 : 0;

// Fixed exact name matchers for mandatory OpenEXR attributes
fn eq_comp(s:ints, o:int, l:int) -> int =
  (l == 11 && r(s, 2064 + o) == 99 && r(s, 2064 + o + 1) == 111 && r(s, 2064 + o + 2) == 109 &&
   r(s, 2064 + o + 3) == 112 && r(s, 2064 + o + 4) == 114 && r(s, 2064 + o + 5) == 101 &&
   r(s, 2064 + o + 6) == 115 && r(s, 2064 + o + 7) == 115 && r(s, 2064 + o + 8) == 105 &&
   r(s, 2064 + o + 9) == 111 && r(s, 2064 + o + 10) == 110) ? 1 : 0;

fn eq_line(s:ints, o:int, l:int) -> int =
  (l == 9 && r(s, 2064 + o) == 108 && r(s, 2064 + o + 1) == 105 && r(s, 2064 + o + 2) == 110 &&
   r(s, 2064 + o + 3) == 101 && r(s, 2064 + o + 4) == 79 && r(s, 2064 + o + 5) == 114 &&
   r(s, 2064 + o + 6) == 100 && r(s, 2064 + o + 7) == 101 && r(s, 2064 + o + 8) == 114) ? 1 : 0;

fn eq_dwin(s:ints, o:int, l:int) -> int =
  (l == 10 && r(s, 2064 + o) == 100 && r(s, 2064 + o + 1) == 97 && r(s, 2064 + o + 2) == 116 &&
   r(s, 2064 + o + 3) == 97 && r(s, 2064 + o + 4) == 87 && r(s, 2064 + o + 5) == 105 &&
   r(s, 2064 + o + 6) == 110 && r(s, 2064 + o + 7) == 100 && r(s, 2064 + o + 8) == 111 &&
   r(s, 2064 + o + 9) == 119) ? 1 : 0;

fn eq_disp(s:ints, o:int, l:int) -> int =
  (l == 13 && r(s, 2064 + o) == 100 && r(s, 2064 + o + 1) == 105 && r(s, 2064 + o + 2) == 115 &&
   r(s, 2064 + o + 3) == 112 && r(s, 2064 + o + 4) == 108 && r(s, 2064 + o + 5) == 97 &&
   r(s, 2064 + o + 6) == 121 && r(s, 2064 + o + 7) == 87 && r(s, 2064 + o + 8) == 105 &&
   r(s, 2064 + o + 9) == 110 && r(s, 2064 + o + 10) == 100 && r(s, 2064 + o + 11) == 111 &&
   r(s, 2064 + o + 12) == 119) ? 1 : 0;

fn eq_chan(s:ints, o:int, l:int) -> int =
  (l == 8 && r(s, 2064 + o) == 99 && r(s, 2064 + o + 1) == 104 && r(s, 2064 + o + 2) == 97 &&
   r(s, 2064 + o + 3) == 110 && r(s, 2064 + o + 4) == 110 && r(s, 2064 + o + 5) == 101 &&
   r(s, 2064 + o + 6) == 108 && r(s, 2064 + o + 7) == 115) ? 1 : 0;

fn attr_kind_of(s:ints, o:int, l:int) -> int =
  eq_comp(s, o, l) == 1 ? 1 :
  eq_line(s, o, l) == 1 ? 2 :
  eq_dwin(s, o, l) == 1 ? 3 :
  eq_disp(s, o, l) == 1 ? 4 :
  eq_chan(s, o, l) == 1 ? 5 : 0;

fn add_bit(mask:int, kind:int) -> int =
  kind == 1 ? (((mask % 2) == 0) ? mask + 1 : mask) :
  kind == 2 ? ((((mask / 2) % 2) == 0) ? mask + 2 : mask) :
  kind == 3 ? ((((mask / 4) % 2) == 0) ? mask + 4 : mask) :
  kind == 4 ? ((((mask / 8) % 2) == 0) ? mask + 8 : mask) :
  kind == 5 ? ((((mask / 16) % 2) == 0) ? mask + 16 : mask) : mask;

// Safe small LE32 signed decode for Box2i (accepts byte3 == 0 or 255, byte2 < 64 or >= 192)
fn s32_ok(s:ints, off:int) -> int =
  (r(s, 2064 + off + 3) == 0 && r(s, 2064 + off + 2) < 64) ? 1 :
  (r(s, 2064 + off + 3) == 255 && r(s, 2064 + off + 2) >= 192) ? 1 : 0;

fn s32_val(s:ints, off:int) -> int =
  r(s, 2064 + off + 3) == 0 ?
  (r(s, 2064 + off) + r(s, 2064 + off + 1) * 256 + r(s, 2064 + off + 2) * 65536) :
  ((r(s, 2064 + off) + r(s, 2064 + off + 1) * 256 + (r(s, 2064 + off + 2) - 192) * 65536) - 4194304);

fn check_box2i(s:ints, off:int, err_code:int) -> ints =
  (s32_ok(s, off) == 0 || s32_ok(s, off + 4) == 0 || s32_ok(s, off + 8) == 0 || s32_ok(s, off + 12) == 0) ?
  set_err(s, err_code) :
  __cb_dims(s, s32_val(s, off), s32_val(s, off + 4), s32_val(s, off + 8), s32_val(s, off + 12), err_code);

fn __cb_dims(s:ints, x0:int, y0:int, x1:int, y1:int, ec:int) -> ints =
  (x0 > x1 || y0 > y1 || (x1 - x0 + 1) < 1 || (x1 - x0 + 1) > 16384 || (y1 - y0 + 1) < 1 || (y1 - y0 + 1) > 16384) ?
  set_err(s, ec) : s;

// ---- State machine step over header bytes [8..n) ----
fn st_name_start(s:ints, pos:int, b:int) -> ints =
  b == 0 ? w(w(s, 3019, 1), 3001, 6) :
  r(s, 3002) >= 24 ? set_err(s, 9) :
  is_print(b) == 0 ? set_err(s, 6) :
  w(w(w(w(s, 3007, pos), 3004, 1), 3006, (b % 65536) + 1), 3001, 1);

fn st_name(s:ints, b:int) -> ints =
  b == 0 ? __name_end(s) :
  is_print(b) == 0 ? set_err(s, 6) :
  r(s, 3004) + 1 > r(s, 3003) ? set_err(s, 6) :
  w(w(s, 3004, r(s, 3004) + 1), 3006, ((r(s, 3006) * 33 + b) % 536870911));

fn __name_end(s:ints) -> ints =
  is_dup_hash(s, r(s, 3002), r(s, 3006)) == 1 ? set_err(s, 10) :
  __name_commit(s, r(s, 3002), attr_kind_of(s, r(s, 3007), r(s, 3004)));

fn __name_commit(s:ints, cnt:int, kind:int) -> ints =
  w(w(w(w(w(s, 3200 + cnt, r(s, 3006)), 3002, cnt + 1), 3012, kind), 3011, add_bit(r(s, 3011), kind)), 3005, 0);

fn __name_next(s:ints) -> ints =
  r(s, 3000) != 0 ? s : (r(s, 3001) == 1 ? (r(s, 3005) == 0 ? w(s, 3001, 2) : s) : s);

fn st_type(s:ints, b:int) -> ints =
  b == 0 ? (r(s, 3005) == 0 ? set_err(s, 7) : w(w(w(s, 3008, 0), 3009, 0), 3001, 3)) :
  is_print(b) == 0 ? set_err(s, 7) :
  r(s, 3005) + 1 > r(s, 3003) ? set_err(s, 7) :
  w(s, 3005, r(s, 3005) + 1);

fn st_size(s:ints, pos:int, b:int, n:int) -> ints =
  r(s, 3008) == 0 ? w(w(s, 3009, b), 3008, 1) :
  r(s, 3008) == 1 ? w(w(s, 3009, r(s, 3009) + b * 256), 3008, 2) :
  r(s, 3008) == 2 ? (b != 0 ? set_err(s, 8) : w(s, 3008, 3)) :
  (b != 0 ? set_err(s, 8) : __size_done(s, pos + 1, r(s, 3009), n));

fn __size_done(s:ints, voff:int, sz:int, n:int) -> ints =
  (voff + sz > n) ? set_err(s, 8) :
  __val_dispatch(s, voff, sz, r(s, 3012));

fn __val_dispatch(s:ints, voff:int, sz:int, kind:int) -> ints =
  kind == 1 ? (sz != 1 ? set_err(s, 11) : r(s, 2064 + voff) > 9 ? set_err(s, 11) : __skip_start(s, sz)) :
  kind == 2 ? (sz != 1 ? set_err(s, 12) : r(s, 2064 + voff) > 2 ? set_err(s, 12) : __skip_start(s, sz)) :
  kind == 3 ? (sz != 16 ? set_err(s, 13) : __skip_after(check_box2i(s, voff, 13), sz)) :
  kind == 4 ? (sz != 16 ? set_err(s, 14) : __skip_after(check_box2i(s, voff, 14), sz)) :
  kind == 5 ? (sz < 1 ? set_err(s, 15) : __ch_start(s, sz)) :
  __skip_start(s, sz);

fn __skip_after(s:ints, sz:int) -> ints =
  r(s, 3000) != 0 ? s : __skip_start(s, sz);

fn __skip_start(s:ints, sz:int) -> ints =
  sz <= 0 ? w(s, 3001, 0) : w(w(s, 3010, sz), 3001, 4);

fn __ch_start(s:ints, sz:int) -> ints =
  w(w(w(w(w(s, 3010, sz), 3013, 0), 3014, 0), 3018, 0), 3001, 5);

fn st_skip(s:ints) -> ints =
  r(s, 3010) <= 1 ? w(w(s, 3010, 0), 3001, 0) :
  w(s, 3010, r(s, 3010) - 1);

fn st_chlist(s:ints, b:int) -> ints =
  r(s, 3018) != 0 ? set_err(s, 15) :
  __ch_body(s, b, r(s, 3013));

fn __ch_body(s:ints, b:int, cm:int) -> ints =
  cm == 0 ? (b == 0 ? __ch_end_list(s) : (is_print(b) == 0 ? set_err(s, 15) : w(s, 3013, 1))) :
  cm == 1 ? (b == 0 ? w(w(w(w(s, 3013, 2), 3015, 0), 3016, 0), 3017, 0) : (is_print(b) == 0 ? set_err(s, 15) : s)) :
  __ch_desc(s, b, r(s, 3015));

fn __ch_desc(s:ints, b:int, di:int) -> ints =
  di == 0 ? w(w(s, 3016, b), 3015, 1) :
  di < 3 ? w(w(s, 3017, r(s, 3017) + b), 3015, di + 1) :
  di == 3 ? ((r(s, 3017) + b != 0 || r(s, 3016) > 2) ? set_err(s, 16) : w(s, 3015, 4)) :
  di < 15 ? w(s, 3015, di + 1) :
  w(w(s, 3014, r(s, 3014) + 1), 3013, 0);

fn __ch_end_list(s:ints) -> ints =
  r(s, 3014) < 1 ? set_err(s, 15) :
  w(s, 3018, 1);

fn __ch_tick(s:ints) -> ints =
  r(s, 3000) != 0 ? s :
  r(s, 3010) <= 1 ? (r(s, 3018) == 0 ? set_err(s, 15) : w(w(s, 3010, 0), 3001, 0)) :
  w(s, 3010, r(s, 3010) - 1);

fn hdr_step(s:ints, i:int, n:int) -> ints =
  (r(s, 3000) != 0 || r(s, 3019) != 0) ? s :
  __hs_disp(s, 8 + i, r(s, 2064 + 8 + i), r(s, 3001), n);

fn __hs_disp(s:ints, pos:int, b:int, m:int, n:int) -> ints =
  m == 0 ? st_name_start(s, pos, b) :
  m == 1 ? (b == 0 ? __name_next(st_name(s, 0)) : st_name(s, b)) :
  m == 2 ? st_type(s, b) :
  m == 3 ? st_size(s, pos, b, n) :
  m == 4 ? st_skip(s) :
  m == 5 ? __ch_tick(st_chlist(s, b)) :
  s;

fn check_exr_hdr(s:ints, n:int) -> ints =
  (n < 9 || n > 900) ? set_err(s, 5) :
  (r(s, 2064) != 118 || r(s, 2065) != 47 || r(s, 2066) != 49 || r(s, 2067) != 1) ? set_err(s, 2) :
  r(s, 2068) != 2 ? set_err(s, 3) :
  ((r(s, 2069) % 2) != 0 || r(s, 2069) >= 32 || r(s, 2070) != 0 || r(s, 2071) != 0) ? set_err(s, 4) :
  __exr_run(w(s, 3003, ((r(s, 2069) / 4) % 2) == 1 ? 255 : 31), n);

fn __exr_run(s:ints, n:int) -> ints =
  __exr_fin(iterate(hdr_step, n - 8, s, n));

fn __exr_fin(s:ints) -> ints =
  r(s, 3000) != 0 ? s :
  r(s, 3019) == 0 ? set_err(s, 5) :
  r(s, 3011) != 31 ? set_err(s, 17) : s;

fn reset_st(s:ints) -> ints =
  w(w(w(w(w(w(w(w(s, 3000, 0), 3001, 0), 3002, 0), 3011, 0), 3012, 0), 3018, 0), 3019, 0), 3010, 0);

fn eval_op(s:ints, op:int, n:int) -> ints =
  op == 1 ? check_exr_hdr(reset_st(s), n) : set_err(reset_st(s), 1);

fn wr_out(s:ints, ok:int, err:int, val:int, pass:int, total:int) -> ints =
  w(w(w(w(w(w(s, 0, 1163416136), 1, ok), 2, err), 3, val), 4, pass), 5, total);

// ---- Fixture builders ----
fn z_step(s:ints, i:int) -> ints = w(s, 2064 + i, 0);
fn w2(s:ints, p:int, a:int, b:int) -> ints = w(w(s, 2064 + p, a), 2064 + p + 1, b);
fn w3(s:ints, p:int, a:int, b:int, c:int) -> ints = w(w2(s, p, a, b), 2064 + p + 2, c);
fn w4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints = w(w3(s, p, a, b, c), 2064 + p + 3, d);
fn w5(s:ints, p:int, a:int, b:int, c:int, d:int, e:int) -> ints = w(w4(s, p, a, b, c, d), 2064 + p + 4, e);

// Minimal valid OpenEXR header (179 bytes):
// [0..7]:    76 2F 31 01 02 00 00 00
// [8..36]:   "compression\0compression\0" (24B) + size=1 (4B) + val=0 (1B) = 29B
// [37..61]:  "lineOrder\0lineOrder\0" (20B) + size=1 (4B) + val=0 (1B) = 25B
// [62..98]:  "dataWindow\0box2i\0" (17B) + size=16 (4B) + (0,0,7,7) (16B) = 37B
// [99..138]: "displayWindow\0box2i\0" (20B) + size=16 (4B) + (0,0,7,7) (16B) = 40B
// [139..177]: "channels\0chlist\0" (16B) + size=19 (4B) + ("R\0" + ptype=1(HALF) + 12B + "\0") (19B) = 39B
// [178]:     0x00 header terminator
fn mk_comp(s:ints, p:int, v:int) -> ints =
  w5(w4(w4(w4(w4(w4(w4(s, p, 99, 111, 109, 112), p + 4, 114, 101, 115, 115), p + 8, 105, 111, 110, 0), p + 12, 99, 111, 109, 112), p + 16, 114, 101, 115, 115), p + 20, 105, 111, 110, 0), p + 24, 1, 0, 0, 0, v);

fn mk_line(s:ints, p:int, v:int) -> ints =
  w5(w4(w4(w4(w4(w4(s, p, 108, 105, 110, 101), p + 4, 79, 114, 100, 101), p + 8, 114, 0, 108, 105), p + 12, 110, 101, 79, 114), p + 16, 100, 101, 114, 0), p + 20, 1, 0, 0, 0, v);

fn mk_dwin(s:ints, p:int) -> ints =
  w4(w4(w4(w4(w4(w4(s, p, 100, 97, 116, 97), p + 4, 87, 105, 110, 100), p + 8, 111, 119, 0, 98), p + 12, 111, 120, 50, 105), p + 16, 0, 16, 0, 0), p + 29, 7, 0, 0, 0);

fn mk_dwin_fix(s:ints, p:int) -> ints =
  w(mk_dwin(s, p), 2064 + p + 33, 7);

fn mk_disp(s:ints, p:int) -> ints =
  w4(w4(w4(w4(w4(w4(s, p, 100, 105, 115, 112), p + 4, 108, 97, 121, 87), p + 8, 105, 110, 100, 111), p + 12, 119, 0, 98, 111), p + 16, 120, 50, 105, 0), p + 20, 16, 0, 0, 0);

fn mk_disp_box(s:ints, p:int) -> ints =
  w(w(mk_disp(s, p), 2064 + p + 32, 7), 2064 + p + 36, 7);

fn mk_chan(s:ints, p:int, ptype:int) -> ints =
  w4(w4(w4(w4(w4(s, p, 99, 104, 97, 110), p + 4, 110, 101, 108, 115), p + 8, 0, 99, 104, 108), p + 12, 105, 115, 116, 0), p + 16, 19, 0, 0, 0);

fn mk_chan_body(s:ints, p:int, ptype:int) -> ints =
  w3(mk_chan(s, p, ptype), p + 20, 82, 0, ptype);

fn mk_exr(s:ints) -> ints =
  mk_chan_body(mk_disp_box(mk_dwin_fix(mk_line(mk_comp(w5(iterate(z_step, 220, s), 0, 118, 47, 49, 1, 2), 8, 0), 37, 0), 62), 99), 139, 1);

fn rec(s:ints, idx:int, n:int, exp_err:int, exp_val:int) -> ints =
  __rec_end(eval_op(s, 1, n), idx, exp_err, exp_val);

fn __rec_end(s:ints, idx:int, exp_err:int, exp_val:int) -> ints =
  w(s, 3100 + idx, (r(s, 3000) == exp_err && (exp_val < 0 || r(s, 3002) == exp_val)) ? 1 : 0);

// 44 checks (179 bytes base valid header)
fn t01(s:ints) -> ints = rec(mk_exr(s), 1, 179, 0, 5);
fn t02(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 5, 2), 2, 179, 0, 5);
fn t03(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 5, 4), 3, 179, 0, 5);
fn t04(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 5, 8), 4, 179, 0, 5);
fn t05(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 5, 16), 5, 179, 0, 5);
fn t06(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 36, 9), 6, 179, 0, 5);
fn t07(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 61, 1), 7, 179, 0, 5);
fn t08(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 61, 2), 8, 179, 0, 5);
fn t09(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 161, 0), 9, 179, 0, 5);
fn t10(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 161, 2), 10, 179, 0, 5);
fn t11(s:ints) -> ints = rec(w4(mk_exr(s), 178, 97, 0, 116, 0), 11, 187, 0, 6);
fn t12(s:ints) -> ints = rec(w2(mk_exr(s), 91, 255, 63), 12, 179, 0, 5);

fn t13(s:ints) -> ints = rec(mk_exr(s), 13, 8, 5, -1);
fn t14(s:ints) -> ints = rec(mk_exr(s), 14, 901, 5, -1);
fn t15(s:ints) -> ints = rec(w(mk_exr(s), 2064, 0), 15, 179, 2, -1);
fn t16(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 3, 2), 16, 179, 2, -1);
fn t17(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 4, 1), 17, 179, 3, -1);
fn t18(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 4, 3), 18, 179, 3, -1);
fn t19(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 5, 1), 19, 179, 4, -1);
fn t20(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 5, 32), 20, 179, 4, -1);
fn t21(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 6, 1), 21, 179, 4, -1);
fn t22(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 7, 1), 22, 179, 4, -1);

fn t23(s:ints) -> ints = rec(mk_exr(s), 23, 178, 5, -1);
fn t24(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 8, 7), 24, 179, 6, -1);
fn t25(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 20, 0), 25, 179, 7, -1);
fn t26(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 20, 7), 26, 179, 7, -1);
fn t27(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 34, 1), 27, 179, 8, -1);
fn t28(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 35, 1), 28, 179, 8, -1);
fn t29(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 155, 50), 29, 179, 8, -1);
fn t30(s:ints) -> ints = rec(w4(w4(mk_exr(s), 178, 97, 0, 116, 0), 186, 97, 0, 116, 0), 30, 195, 10, -1);
fn t31(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 36, 10), 31, 179, 11, -1);
fn t32(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 32, 2), 32, 179, 11, -1);
fn t33(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 61, 3), 33, 179, 12, -1);

fn t34(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 83, 10), 34, 179, 13, -1);
fn t35(s:ints) -> ints = rec(w2(mk_exr(s), 91, 0, 64), 35, 179, 13, -1);
fn t36(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 94, 128), 36, 179, 13, -1);
fn t37(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 123, 10), 37, 179, 14, -1);
fn t38(s:ints) -> ints = rec(w2(mk_exr(s), 131, 0, 64), 38, 179, 14, -1);
fn t39(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 161, 3), 39, 179, 16, -1);
fn t40(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 162, 1), 40, 179, 16, -1);
fn t41(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 159, 0), 41, 179, 15, -1);
fn t42(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 177, 1), 42, 179, 15, -1);
fn t43(s:ints) -> ints = rec(w(mk_exr(s), 2064 + 8, 88), 43, 179, 17, -1);
fn t44(s:ints) -> ints = rec(w(w5(iterate(z_step, 16, s), 0, 118, 47, 49, 1, 2), 2064 + 8, 0), 44, 9, 17, -1);

fn run_a(s:ints) -> ints = t15(t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s)))))))))))))));
fn run_b(s:ints) -> ints = t30(t29(t28(t27(t26(t25(t24(t23(t22(t21(t20(t19(t18(t17(t16(s)))))))))))))));
fn run_c(s:ints) -> ints = t44(t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(s))))))))))))));

fn sum_step(s:ints, i:int) -> ints = w(s, 3099, r(s, 3099) + r(s, 3101 + i));

fn run_selftest(s:ints) -> ints =
  __st_done(iterate(sum_step, 44, w(run_c(run_b(run_a(s))), 3099, 0)));

fn __st_done(s:ints) -> ints =
  wr_out(s, r(s, 3099) == 44 ? 1 : 0, r(s, 3099) == 44 ? 0 : 1, 0, r(s, 3099), 44);

fn __eval_done(s:ints) -> ints =
  wr_out(s, r(s, 3000) == 0 ? 1 : 0, r(s, 3000), r(s, 3002), 0, 0);

fn main(s:ints) -> ints =
  r(s, 2048) != 1163416136 ? wr_out(s, 0, 1, 0, 0, 0) :
  r(s, 2049) == 99 ? run_selftest(s) :
  __eval_done(eval_op(s, r(s, 2049), r(s, 2050)));
