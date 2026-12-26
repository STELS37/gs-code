// Standalone Pure-GS Zero-Libc X11 XBM Monochrome Bitmap Header Validator
//
// Validates:
//   - Printable ASCII (32..126) + whitespace (tab=9, LF=10, CR=13, space=32) only
//   - Rejects XPM comments/magic ("/* XPM */")
//   - #define <name>_width <1..16384>  (required, unique)
//   - #define <name>_height <1..16384> (required, unique)
//   - #define <name>_x_hot <0..w-1>    (optional, paired with _y_hot, unique)
//   - #define <name>_y_hot <0..h-1>    (optional, paired with _x_hot, unique)
//   - static [unsigned] char <name>_bits[] = { 0xNN, ... };
//   - Consistent C identifier prefix <name> across all #define and _bits[]
//   - Exact hex byte count == ((width + 7) / 8) * height
//   - No leading, double, or trailing commas; closing "};" and whitespace-only tail
//
// Region ABI: --geo 8192,0,0,0,0,0,0,0 --region-result
// Strict linear single-use s:ints (no recursion, no nested iterate).
//
// Layout:
//   s[0..511]    : input byte buffer
//   s[1000..1024]: parser state (s[1022] = ok result 0/1, s[1023] = buf_len)
//   s[7936..7943]: summary (all_ok, passed, total, failed, first_fail, ver, det, magic)

fn is_hws(c:int) -> int = (c == 9 || c == 32) ? 1 : 0;
fn is_vws(c:int) -> int = (c == 10 || c == 13) ? 1 : 0;
fn is_ws(c:int) -> int = (c == 9 || c == 10 || c == 13 || c == 32) ? 1 : 0;
fn is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_alpha(c:int) -> int = ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ? 1 : 0;
fn is_id0(c:int) -> int = (is_alpha(c) == 1 || c == 95) ? 1 : 0;
fn is_id(c:int) -> int = (is_id0(c) == 1 || is_digit(c) == 1) ? 1 : 0;
fn is_hex(c:int) -> int = (is_digit(c) == 1 || (c >= 65 && c <= 70) || (c >= 97 && c <= 102)) ? 1 : 0;
fn is_ascii(c:int) -> int = ((c >= 32 && c <= 126) || c == 9 || c == 10 || c == 13) ? 1 : 0;

// 1="define"(6), 2="tatic"(5), 3="nsigned"(7), 4="har"(3)
fn kw_ch(kid:int, k:int) -> int =
  kid == 1 ? (k == 0 ? 100 : (k == 1 ? 101 : (k == 2 ? 102 : (k == 3 ? 105 : (k == 4 ? 110 : (k == 5 ? 101 : -1)))))) :
  kid == 2 ? (k == 0 ? 116 : (k == 1 ? 97  : (k == 2 ? 116 : (k == 3 ? 105 : (k == 4 ? 99  : -1))))) :
  kid == 3 ? (k == 0 ? 110 : (k == 1 ? 115 : (k == 2 ? 105 : (k == 3 ? 103 : (k == 4 ? 110 : (k == 5 ? 101 : (k == 6 ? 100 : -1))))))) :
  kid == 4 ? (k == 0 ? 104 : (k == 1 ? 97  : (k == 2 ? 114 : -1))) : -1;

fn sfx_width(s:ints, st:int, ln:int) -> int =
  (ln > 6 &&
   ints_get(s, st + ln - 6, 0) == 95 &&
   ints_get(s, st + ln - 5, 0) == 119 &&
   ints_get(s, st + ln - 4, 0) == 105 &&
   ints_get(s, st + ln - 3, 0) == 100 &&
   ints_get(s, st + ln - 2, 0) == 116 &&
   ints_get(s, st + ln - 1, 0) == 104) ? 1 : 0;

fn sfx_height(s:ints, st:int, ln:int) -> int =
  (ln > 7 &&
   ints_get(s, st + ln - 7, 0) == 95 &&
   ints_get(s, st + ln - 6, 0) == 104 &&
   ints_get(s, st + ln - 5, 0) == 101 &&
   ints_get(s, st + ln - 4, 0) == 105 &&
   ints_get(s, st + ln - 3, 0) == 103 &&
   ints_get(s, st + ln - 2, 0) == 104 &&
   ints_get(s, st + ln - 1, 0) == 116) ? 1 : 0;

fn sfx_xhot(s:ints, st:int, ln:int) -> int =
  (ln > 6 &&
   ints_get(s, st + ln - 6, 0) == 95 &&
   ints_get(s, st + ln - 5, 0) == 120 &&
   ints_get(s, st + ln - 4, 0) == 95 &&
   ints_get(s, st + ln - 3, 0) == 104 &&
   ints_get(s, st + ln - 2, 0) == 111 &&
   ints_get(s, st + ln - 1, 0) == 116) ? 1 : 0;

fn sfx_yhot(s:ints, st:int, ln:int) -> int =
  (ln > 6 &&
   ints_get(s, st + ln - 6, 0) == 95 &&
   ints_get(s, st + ln - 5, 0) == 121 &&
   ints_get(s, st + ln - 4, 0) == 95 &&
   ints_get(s, st + ln - 3, 0) == 104 &&
   ints_get(s, st + ln - 2, 0) == 111 &&
   ints_get(s, st + ln - 1, 0) == 116) ? 1 : 0;

fn sfx_bits(s:ints, st:int, ln:int) -> int =
  (ln > 5 &&
   ints_get(s, st + ln - 5, 0) == 95 &&
   ints_get(s, st + ln - 4, 0) == 98 &&
   ints_get(s, st + ln - 3, 0) == 105 &&
   ints_get(s, st + ln - 2, 0) == 116 &&
   ints_get(s, st + ln - 1, 0) == 115) ? 1 : 0;

fn pfx_eq_ch(s:ints, a:int, b:int, k:int, ln:int) -> int =
  k >= ln ? 1 : (ints_get(s, a + k, 0) == ints_get(s, b + k, 0) ? 1 : 0);

// Non-recursive prefix equality up to 16 chars
fn pfx_eq(s:ints, a:int, b:int, ln:int) -> int =
  (ln > 0 && ln <= 16 &&
   pfx_eq_ch(s, a, b, 0, ln) == 1 &&
   pfx_eq_ch(s, a, b, 1, ln) == 1 &&
   pfx_eq_ch(s, a, b, 2, ln) == 1 &&
   pfx_eq_ch(s, a, b, 3, ln) == 1 &&
   pfx_eq_ch(s, a, b, 4, ln) == 1 &&
   pfx_eq_ch(s, a, b, 5, ln) == 1 &&
   pfx_eq_ch(s, a, b, 6, ln) == 1 &&
   pfx_eq_ch(s, a, b, 7, ln) == 1 &&
   pfx_eq_ch(s, a, b, 8, ln) == 1 &&
   pfx_eq_ch(s, a, b, 9, ln) == 1 &&
   pfx_eq_ch(s, a, b, 10, ln) == 1 &&
   pfx_eq_ch(s, a, b, 11, ln) == 1 &&
   pfx_eq_ch(s, a, b, 12, ln) == 1 &&
   pfx_eq_ch(s, a, b, 13, ln) == 1 &&
   pfx_eq_ch(s, a, b, 14, ln) == 1 &&
   pfx_eq_ch(s, a, b, 15, ln) == 1) ? 1 : 0;

fn step_xbm(s:ints, i:int) -> ints =
  let n = ints_get(s, 1023, 0) in
  let c = ints_get(s, i, 0) in
  let st = ints_get(s, 1000, 0) in
  let kpos = ints_get(s, 1001, 0) in
  let tst = ints_get(s, 1002, 0) in
  let tln = ints_get(s, 1003, 0) in
  let pst = ints_get(s, 1004, 0) in
  let pln = ints_get(s, 1005, 0) in
  let ckind = ints_get(s, 1006, 0) in
  let val = ints_get(s, 1007, 0) in
  let hw = ints_get(s, 1008, 0) in
  let w = ints_get(s, 1009, 0) in
  let hh = ints_get(s, 1010, 0) in
  let h = ints_get(s, 1011, 0) in
  let hxh = ints_get(s, 1012, 0) in
  let xh = ints_get(s, 1013, 0) in
  let hyh = ints_get(s, 1014, 0) in
  let yh = ints_get(s, 1015, 0) in
  let cnt = ints_get(s, 1016, 0) in
  let exp = ints_get(s, 1017, 0) in
  let ec = ints_get(s, 1018, 0) in
  let hp = ints_get(s, 1019, 0) in
  let sb = ints_get(s, 1020, 0) in
  let sc = ints_get(s, 1021, 0) in

  let active = (i < n && st != 99) ? 1 : 0 in
  let is_kw3_end = (active == 1 && st == 3 && is_hws(c) == 1) ? 1 : 0 in
  let k3 = is_kw3_end == 1 ? (
    sfx_width(s, tst, tln) == 1 ? 1 :
    sfx_height(s, tst, tln) == 1 ? 2 :
    sfx_xhot(s, tst, tln) == 1 ? 3 :
    sfx_yhot(s, tst, tln) == 1 ? 4 : 0
  ) : 0 in
  let k3_plen = k3 == 2 ? (tln - 7) : (k3 > 0 ? (tln - 6) : 0) in
  let k3_dup = k3 == 1 ? hw : (k3 == 2 ? hh : (k3 == 3 ? hxh : (k3 == 4 ? hyh : 0))) in
  let k3_pmatch = (is_kw3_end == 1 && k3 > 0) ? (hp == 0 ? 1 : (pln == k3_plen ? pfx_eq(s, pst, tst, pln) : 0)) : 1 in

  let is_b17_end = (active == 1 && st == 17 && (is_hws(c) == 1 || c == 91)) ? 1 : 0 in
  let b17_ok_sfx = is_b17_end == 1 ? sfx_bits(s, tst, tln) : 0 in
  let b17_plen = b17_ok_sfx == 1 ? (tln - 5) : 0 in
  let b17_pmatch = (is_b17_end == 1 && b17_ok_sfx == 1 && hp == 1 && pln == b17_plen) ? pfx_eq(s, pst, tst, pln) : 0 in

  let hws = is_hws(c) in
  let vws = is_vws(c) in
  let ws = is_ws(c) in
  let dig = is_digit(c) in
  let id0 = is_id0(c) in
  let idc = is_id(c) in
  let hx = is_hex(c) in

  let nst =
    active == 0 ? st :
    is_ascii(c) == 0 ? 99 :
    st == 0 ? (ws == 1 ? 0 : (c == 35 ? 1 : (c == 115 ? 10 : 99))) :
    st == 1 ? (c == kw_ch(1, kpos) ? (kpos == 5 ? 2 : 1) : 99) :
    st == 2 ? (hws == 1 ? 30 : 99) :
    st == 30 ? (hws == 1 ? 30 : (id0 == 1 ? 3 : 99)) :
    st == 3 ? (idc == 1 ? 3 : (hws == 1 ? ((k3 > 0 && k3_dup == 0 && k3_pmatch == 1) ? 4 : 99) : 99)) :
    st == 4 ? (hws == 1 ? 4 : (dig == 1 ? 5 : 99)) :
    st == 5 ? (dig == 1 ? ((val * 10 + (c - 48)) <= 16384 ? 5 : 99) : (hws == 1 ? 6 : (vws == 1 ? 0 : 99))) :
    st == 6 ? (hws == 1 ? 6 : (vws == 1 ? 0 : 99)) :
    st == 10 ? (c == kw_ch(2, kpos) ? (kpos == 4 ? 11 : 10) : 99) :
    st == 11 ? (hws == 1 ? 12 : 99) :
    st == 12 ? (hws == 1 ? 12 : (c == 117 ? 13 : (c == 99 ? 15 : 99))) :
    st == 13 ? (c == kw_ch(3, kpos) ? (kpos == 6 ? 14 : 13) : 99) :
    st == 14 ? (hws == 1 ? 31 : 99) :
    st == 31 ? (hws == 1 ? 31 : (c == 99 ? 15 : 99)) :
    st == 15 ? (c == kw_ch(4, kpos) ? (kpos == 2 ? 16 : 15) : 99) :
    st == 16 ? (hws == 1 ? 32 : 99) :
    st == 32 ? (hws == 1 ? 32 : (id0 == 1 ? 17 : 99)) :
    st == 17 ? (idc == 1 ? 17 : ((is_b17_end == 1 && b17_ok_sfx == 1 && b17_pmatch == 1) ? (c == 91 ? 19 : 18) : 99)) :
    st == 18 ? (hws == 1 ? 18 : (c == 91 ? 19 : 99)) :
    st == 19 ? (hws == 1 ? 19 : (c == 93 ? 20 : 99)) :
    st == 20 ? (hws == 1 ? 20 : (c == 61 ? 21 : 99)) :
    st == 21 ? (ws == 1 ? 21 : (c == 123 ? ((hw == 1 && hh == 1 && w >= 1 && h >= 1 && hxh == hyh && (hxh == 0 || (xh < w && yh < h))) ? 22 : 99) : 99)) :
    st == 22 ? (ws == 1 ? 22 : (c == 48 ? 23 : 99)) :
    st == 23 ? ((c == 120 || c == 88) ? 24 : 99) :
    st == 24 ? (hx == 1 ? 25 : 99) :
    st == 25 ? (hx == 1 ? 26 : (c == 44 ? 22 : (c == 125 ? 28 : (ws == 1 ? 27 : 99)))) :
    st == 26 ? (c == 44 ? 22 : (c == 125 ? 28 : (ws == 1 ? 27 : 99))) :
    st == 27 ? (ws == 1 ? 27 : (c == 44 ? 22 : (c == 125 ? 28 : 99))) :
    st == 28 ? (ws == 1 ? 28 : (c == 59 ? 29 : 99)) :
    st == 29 ? (ws == 1 ? 29 : 99) : 99 in

  let nkpos =
    active == 0 ? kpos :
    (st == 0 && (c == 35 || c == 115)) ? 0 :
    (st == 1 && c == kw_ch(1, kpos)) ? (kpos + 1) :
    (st == 10 && c == kw_ch(2, kpos)) ? (kpos + 1) :
    (st == 12 && (c == 117 || c == 99)) ? 0 :
    (st == 13 && c == kw_ch(3, kpos)) ? (kpos + 1) :
    (st == 31 && c == 99) ? 0 :
    (st == 15 && c == kw_ch(4, kpos)) ? (kpos + 1) : kpos in

  let ntst = (active == 1 && ((st == 30 && id0 == 1) || (st == 32 && id0 == 1))) ? i : tst in
  let ntln =
    active == 0 ? tln :
    ((st == 30 && id0 == 1) || (st == 32 && id0 == 1)) ? 1 :
    ((st == 3 || st == 17) && idc == 1) ? (tln + 1) : tln in

  let npst = (is_kw3_end == 1 && k3 > 0 && hp == 0) ? tst : pst in
  let npln = (is_kw3_end == 1 && k3 > 0 && hp == 0) ? k3_plen : pln in
  let nhp  = (is_kw3_end == 1 && k3 > 0 && hp == 0) ? 1 : hp in
  let nck  = is_kw3_end == 1 ? k3 : ckind in

  let nval =
    active == 0 ? val :
    (st == 4 && dig == 1) ? (c - 48) :
    (st == 5 && dig == 1) ? (val * 10 + (c - 48)) : val in

  let fin_val = (active == 1 && st == 5 && (hws == 1 || vws == 1)) ? 1 : 0 in
  let nhw  = (fin_val == 1 && ckind == 1) ? 1 : hw in
  let nw   = (fin_val == 1 && ckind == 1) ? val : w in
  let nhh  = (fin_val == 1 && ckind == 2) ? 1 : hh in
  let nh   = (fin_val == 1 && ckind == 2) ? val : h in
  let nhxh = (fin_val == 1 && ckind == 3) ? 1 : hxh in
  let nxh  = (fin_val == 1 && ckind == 3) ? val : xh in
  let nhyh = (fin_val == 1 && ckind == 4) ? 1 : hyh in
  let nyh  = (fin_val == 1 && ckind == 4) ? val : yh in

  let inc_cnt = (active == 1 && ((st == 25 && (c == 44 || c == 125 || ws == 1)) || (st == 26 && (c == 44 || c == 125 || ws == 1)))) ? 1 : 0 in
  let ncnt = cnt + inc_cnt in
  let nexp = (active == 1 && st == 21 && c == 123) ? (((w + 7) / 8) * h) : exp in
  let nsb  = (active == 1 && st == 17 && is_b17_end == 1 && b17_ok_sfx == 1 && b17_pmatch == 1) ? 1 : sb in
  let nsc  = (active == 1 && (st == 25 || st == 26 || st == 27) && c == 125) ? 1 : sc in
  let nec  = (active == 1 && ec == 0 && nst == 99) ? (st + 100) : ec in

  let s1  = ints_set(s,  1000, nst) in
  let s2  = ints_set(s1, 1001, nkpos) in
  let s3  = ints_set(s2, 1002, ntst) in
  let s4  = ints_set(s3, 1003, ntln) in
  let s5  = ints_set(s4, 1004, npst) in
  let s6  = ints_set(s5, 1005, npln) in
  let s7  = ints_set(s6, 1006, nck) in
  let s8  = ints_set(s7, 1007, nval) in
  let s9  = ints_set(s8, 1008, nhw) in
  let s10 = ints_set(s9, 1009, nw) in
  let s11 = ints_set(s10, 1010, nhh) in
  let s12 = ints_set(s11, 1011, nh) in
  let s13 = ints_set(s12, 1012, nhxh) in
  let s14 = ints_set(s13, 1013, nxh) in
  let s15 = ints_set(s14, 1014, nhyh) in
  let s16 = ints_set(s15, 1015, nyh) in
  let s17 = ints_set(s16, 1016, ncnt) in
  let s18 = ints_set(s17, 1017, nexp) in
  let s19 = ints_set(s18, 1018, nec) in
  let s20 = ints_set(s19, 1019, nhp) in
  let s21 = ints_set(s20, 1020, nsb) in
  ints_set(s21, 1021, nsc);

fn reset_st_step(s:ints, i:int) -> ints =
  ints_set(s, 1000 + i, 0);

fn parse_xbm(s:ints, n:int) -> ints =
  let s0 = iterate(reset_st_step, 24, s) in
  let s1 = ints_set(s0, 1023, n) in
  let sf = iterate(step_xbm, n, s1) in
  let st = ints_get(sf, 1000, 0) in
  let hw = ints_get(sf, 1008, 0) in
  let hh = ints_get(sf, 1010, 0) in
  let hxh = ints_get(sf, 1012, 0) in
  let hyh = ints_get(sf, 1014, 0) in
  let cnt = ints_get(sf, 1016, 0) in
  let exp = ints_get(sf, 1017, 0) in
  let sb = ints_get(sf, 1020, 0) in
  let sc = ints_get(sf, 1021, 0) in
  let ok = (n > 0 && st == 29 && hw == 1 && hh == 1 && hxh == hyh && sb == 1 && sc == 1 && cnt == exp) ? 1 : 0 in
  ints_set(sf, 1022, ok);

fn clr_buf_step(s:ints, i:int) -> ints = ints_set(s, i, 0);
fn clear_buf(s:ints) -> ints = iterate(clr_buf_step, 160, s);

fn put1(s:ints, p:int, a:int) -> ints = ints_set(s, p, a);
fn put4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, p, a), p + 1, b), p + 2, c), p + 3, d);
fn put8(s:ints, p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, p, a, b, c, d), p + 4, e, f, g, h);

fn put_def(s:ints, p:int) -> ints = put8(s, p, 35, 100, 101, 102, 105, 110, 101, 32);
fn put_static(s:ints, p:int) -> ints = put1(put1(put1(put4(s, p, 115, 116, 97, 116), p + 4, 105), p + 5, 99), p + 6, 32);
fn put_unsig(s:ints, p:int) -> ints = put1(put8(s, p, 117, 110, 115, 105, 103, 110, 101, 100), p + 8, 32);
fn put_char(s:ints, p:int) -> ints = put1(put4(s, p, 99, 104, 97, 114), p + 4, 32);
fn put_width(s:ints, p:int) -> ints = put4(put1(put1(put1(s, p, 95), p + 1, 119), p + 2, 105), p + 3, 100, 116, 104, 32);
fn put_height(s:ints, p:int) -> ints = put8(s, p, 95, 104, 101, 105, 103, 104, 116, 32);
fn put_xhot(s:ints, p:int) -> ints = put4(put1(put1(put1(s, p, 95), p + 1, 120), p + 2, 95), p + 3, 104, 111, 116, 32);
fn put_yhot(s:ints, p:int) -> ints = put4(put1(put1(put1(s, p, 95), p + 1, 121), p + 2, 95), p + 3, 104, 111, 116, 32);
fn put_bits_arr(s:ints, p:int) -> ints = put4(put1(put1(put1(s, p, 95), p + 1, 98), p + 2, 105), p + 3, 116, 115, 91, 93);
fn put_eq_ob(s:ints, p:int) -> ints = put1(put4(s, p, 32, 61, 32, 123), p + 4, 32);
fn put_cb_sc(s:ints, p:int) -> ints = put1(put1(put1(s, p, 32), p + 1, 125), p + 2, 59);
fn put_0x1a(s:ints, p:int) -> ints = put4(s, p, 48, 120, 49, 97);
fn put_0xff(s:ints, p:int) -> ints = put4(s, p, 48, 120, 102, 102);

// "#define a_width 8\n#define a_height 1\nstatic unsigned char a_bits[] = { 0x1a };" (78 B)
fn build_std_a(s:ints) -> ints =
  let s0  = clear_buf(s) in
  let s1  = put_def(s0, 0) in
  let s2  = put1(s1, 8, 97) in
  let s3  = put_width(s2, 9) in
  let s4  = put1(put1(s3, 16, 56), 17, 10) in
  let s5  = put_def(s4, 18) in
  let s6  = put1(s5, 26, 97) in
  let s7  = put_height(s6, 27) in
  let s8  = put1(put1(s7, 35, 49), 36, 10) in
  let s9  = put_static(s8, 37) in
  let s10 = put_unsig(s9, 44) in
  let s11 = put_char(s10, 53) in
  let s12 = put1(s11, 58, 97) in
  let s13 = put_bits_arr(s12, 59) in
  let s14 = put_eq_ob(s13, 66) in
  let s15 = put_0x1a(s14, 71) in
  put_cb_sc(s15, 75);

// 8x2: 2 bytes (84 B)
fn build_8x2(s:ints) -> ints =
  let s1 = put1(build_std_a(s), 35, 50) in
  let s2 = put1(put1(s1, 75, 44), 76, 32) in
  put_cb_sc(put_0xff(s2, 77), 81);

fn rec(s:ints, tid:int, want:int) -> ints =
  let got = ints_get(s, 1022, 0) in
  let ok = got == want ? 1 : 0 in
  let p = ints_get(s, 7937, 0) in
  let t = ints_get(s, 7938, 0) in
  let f = ints_get(s, 7939, 0) in
  let ff = ints_get(s, 7940, 0) in
  let s1 = ints_set(s, 7937, p + ok) in
  let s2 = ints_set(s1, 7938, t + 1) in
  let s3 = ints_set(s2, 7939, f + (1 - ok)) in
  ints_set(s3, 7940, (ok == 0 && ff == 0) ? tid : ff);

fn t01(s:ints) -> ints = rec(parse_xbm(build_std_a(s), 78), 1, 1);
fn t02(s:ints) -> ints = rec(parse_xbm(build_8x2(s), 84), 2, 1);
fn t03(s:ints) -> ints = rec(parse_xbm(clear_buf(s), 0), 3, 0);
fn t04(s:ints) -> ints = rec(parse_xbm(build_std_a(s), 77), 4, 0);
fn t05(s:ints) -> ints = rec(parse_xbm(build_std_a(s), 75), 5, 0);
fn t06(s:ints) -> ints = rec(parse_xbm(build_std_a(s), 73), 6, 0);
fn t07(s:ints) -> ints = rec(parse_xbm(put1(build_std_a(s), 72, 88), 78), 7, 1);
fn t08(s:ints) -> ints = rec(parse_xbm(put1(build_std_a(s), 74, 65), 78), 8, 1);
fn t09(s:ints) -> ints = rec(parse_xbm(put_cb_sc(put4(build_std_a(s), 71, 48, 120, 53, 32), 74), 77), 9, 1);
fn t10(s:ints) -> ints = rec(parse_xbm(put1(build_std_a(s), 74, 103), 78), 10, 0);
fn t11(s:ints) -> ints = rec(parse_xbm(put1(build_std_a(s), 72, 99), 78), 11, 0);
fn t12(s:ints) -> ints = rec(parse_xbm(put1(build_std_a(s), 71, 49), 78), 12, 0);
fn t13(s:ints) -> ints = rec(parse_xbm(put_cb_sc(put1(put4(build_std_a(s), 71, 48, 120, 49, 50), 75, 51), 76), 79), 13, 0);
fn t14(s:ints) -> ints = rec(parse_xbm(put1(put1(build_std_a(s), 78, 10), 79, 32), 80), 14, 1);
fn t15(s:ints) -> ints = rec(parse_xbm(put1(build_std_a(s), 78, 33), 79), 15, 0);
fn t16(s:ints) -> ints = rec(parse_xbm(put1(build_std_a(s), 77, 32), 78), 16, 0);
fn t17(s:ints) -> ints =
  let b = put_cb_sc(put_0x1a(put_eq_ob(put_bits_arr(put1(put_char(put_unsig(put_static(put1(put1(put_height(put1(put_def(put1(put1(put_width(put1(put_def(put1(clear_buf(s), 0, 10), 1), 9, 97), 10), 17, 56), 18, 10), 19), 27, 97), 28), 36, 49), 37, 10), 38), 45), 54), 59, 97), 60), 67), 72), 76) in
  rec(parse_xbm(b, 79), 17, 1);
fn t18(s:ints) -> ints =
  let b = put_cb_sc(put_0x1a(put_eq_ob(put_bits_arr(put1(put_char(put_unsig(put_static(put1(put1(put1(put_height(put1(put_def(put1(put1(put1(put_width(put1(put_def(clear_buf(s), 0), 8, 97), 9), 16, 56), 17, 13), 18, 10), 19), 27, 97), 28), 36, 49), 37, 13), 38, 10), 39), 46), 55), 60, 97), 61), 68), 73), 77) in
  rec(parse_xbm(b, 80), 18, 1);
fn t19(s:ints) -> ints = rec(parse_xbm(put1(build_std_a(s), 26, 98), 78), 19, 0);
fn t20(s:ints) -> ints = rec(parse_xbm(put1(build_std_a(s), 58, 98), 78), 20, 0);
fn t21(s:ints) -> ints = rec(parse_xbm(put1(build_std_a(s), 16, 48), 78), 21, 0);
fn t22(s:ints) -> ints = rec(parse_xbm(put1(build_std_a(s), 35, 48), 78), 22, 0);
fn t23(s:ints) -> ints = rec(parse_xbm(put1(build_std_a(s), 16, 120), 78), 23, 0);
fn t24(s:ints) -> ints = rec(parse_xbm(put1(build_std_a(s), 6, 88), 78), 24, 0);
fn t25(s:ints) -> ints = rec(parse_xbm(put1(build_std_a(s), 42, 88), 78), 25, 0);
fn t26(s:ints) -> ints = rec(parse_xbm(put1(build_std_a(s), 51, 88), 78), 26, 0);
fn t27(s:ints) -> ints = rec(parse_xbm(put1(build_std_a(s), 56, 88), 78), 27, 0);
fn t28(s:ints) -> ints = rec(parse_xbm(put1(build_std_a(s), 35, 50), 78), 28, 0);
fn t29(s:ints) -> ints = rec(parse_xbm(put1(build_8x2(s), 35, 49), 84), 29, 0);
fn t30(s:ints) -> ints = rec(parse_xbm(put1(put1(build_8x2(s), 16, 57), 35, 49), 84), 30, 1);
fn t31(s:ints) -> ints = rec(parse_xbm(put1(build_std_a(s), 16, 57), 78), 31, 0);
fn t32(s:ints) -> ints = rec(parse_xbm(put1(build_std_a(s), 78, 1), 79), 32, 0);
fn t33(s:ints) -> ints = rec(parse_xbm(put1(build_std_a(s), 78, 128), 79), 33, 0);
fn t34(s:ints) -> ints = rec(parse_xbm(put8(clear_buf(s), 0, 47, 42, 32, 88, 80, 77, 32, 42), 8), 34, 0);
fn t35(s:ints) -> ints =
  let b = put_cb_sc(put_0x1a(put_eq_ob(put_bits_arr(put1(put_char(put_static(put1(put1(put_height(put1(put_def(put1(put1(put_width(put1(put_def(clear_buf(s), 0), 8, 97), 9), 16, 56), 17, 10), 18), 26, 97), 27), 35, 49), 36, 10), 37), 44), 49, 97), 50), 57), 62), 66) in
  rec(parse_xbm(b, 69), 35, 1);
fn t36(s:ints) -> ints =
  let b = put_cb_sc(put_0x1a(put_eq_ob(put_bits_arr(put1(put_char(put_unsig(put_static(put1(put1(put_height(put1(put_def(put1(put1(put_width(put1(put_def(put1(put1(put_width(put1(put_def(clear_buf(s), 0), 8, 97), 9), 16, 56), 17, 10), 18), 26, 97), 27), 34, 56), 35, 10), 36), 44, 97), 45), 53, 49), 54, 10), 55), 62), 71), 76, 97), 77), 84), 89), 93) in
  rec(parse_xbm(b, 96), 36, 0);
fn t37(s:ints) -> ints = rec(parse_xbm(put1(build_std_a(s), 63, 122), 78), 37, 0);
fn t38(s:ints) -> ints =
  let b = put_cb_sc(put_0x1a(put_eq_ob(put_bits_arr(put1(put_char(put_unsig(put_static(put1(put1(put_xhot(put1(put_def(put1(put1(put_height(put1(put_def(put1(put1(put_width(put1(put_def(clear_buf(s), 0), 8, 97), 9), 16, 56), 17, 10), 18), 26, 97), 27), 35, 49), 36, 10), 37), 45, 97), 46), 53, 48), 54, 10), 55), 62), 71), 76, 97), 77), 84), 89), 93) in
  rec(parse_xbm(b, 96), 38, 0);
fn t39(s:ints) -> ints =
  let b = put_cb_sc(put_0x1a(put_eq_ob(put_bits_arr(put1(put_char(put_unsig(put_static(put1(put1(put_yhot(put1(put_def(put1(put1(put_xhot(put1(put_def(put1(put1(put_height(put1(put_def(put1(put1(put_width(put1(put_def(clear_buf(s), 0), 8, 97), 9), 16, 56), 17, 10), 18), 26, 97), 27), 35, 49), 36, 10), 37), 45, 97), 46), 53, 51), 54, 10), 55), 63, 97), 64), 71, 48), 72, 10), 73), 80), 89), 94, 97), 95), 102), 107), 111) in
  rec(parse_xbm(b, 114), 39, 1);
fn t40(s:ints) -> ints =
  let b = put_cb_sc(put_0x1a(put_eq_ob(put_bits_arr(put1(put_char(put_unsig(put_static(put1(put1(put_yhot(put1(put_def(put1(put1(put_xhot(put1(put_def(put1(put1(put_height(put1(put_def(put1(put1(put_width(put1(put_def(clear_buf(s), 0), 8, 97), 9), 16, 56), 17, 10), 18), 26, 97), 27), 35, 49), 36, 10), 37), 45, 97), 46), 53, 56), 54, 10), 55), 63, 97), 64), 71, 48), 72, 10), 73), 80), 89), 94, 97), 95), 102), 107), 111) in
  rec(parse_xbm(b, 114), 40, 0);
fn t41(s:ints) -> ints =
  let b = put_cb_sc(put_0x1a(put_eq_ob(put_bits_arr(put1(put_char(put_unsig(put_static(put1(put1(put_yhot(put1(put_def(put1(put1(put_xhot(put1(put_def(put1(put1(put_height(put1(put_def(put1(put1(put_width(put1(put_def(clear_buf(s), 0), 8, 97), 9), 16, 56), 17, 10), 18), 26, 97), 27), 35, 49), 36, 10), 37), 45, 97), 46), 53, 51), 54, 10), 55), 63, 97), 64), 71, 49), 72, 10), 73), 80), 89), 94, 97), 95), 102), 107), 111) in
  rec(parse_xbm(b, 114), 41, 0);
fn t42(s:ints) -> ints = rec(parse_xbm(put_cb_sc(put1(build_std_a(s), 75, 44), 76), 79), 42, 0);
fn t43(s:ints) -> ints = rec(parse_xbm(put1(build_8x2(s), 76, 44), 84), 43, 0);
fn t44(s:ints) -> ints = rec(parse_xbm(put1(build_std_a(s), 67, 32), 78), 44, 0);

fn run_a(s:ints) -> ints =
  t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s))))))))))))))))))))));

fn run_b(s:ints) -> ints =
  t44(t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(s))))))))))))))))))))));

fn main(s:ints) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 7937, 0), 7938, 0), 7939, 0), 7940, 0) in
  let sf = run_b(run_a(s0)) in
  let passed = ints_get(sf, 7937, 0) in
  let total  = ints_get(sf, 7938, 0) in
  let failed = ints_get(sf, 7939, 0) in
  let all_ok = (failed == 0 && passed == total && total == 44) ? 1 : 0 in
  let s1 = ints_set(sf, 7936, all_ok) in
  let s2 = ints_set(s1, 7941, 1) in
  let s3 = ints_set(s2, 7942, 1) in
  ints_set(s3, 7943, 1480740145);
