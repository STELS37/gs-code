// systemd_pcrlock_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 systemd pcrlock.d(5) TPM2 PCR policy JSON validator.
// Magic: 0x50435231 (1346589233 "PCR1"), ABI v1, 44 deterministic self-tests.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;
fn is_dig(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn is_hex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102)) ? 1 : 0;
fn is_ctrl(c:int) -> int = (c < 32 || c == 127) ? 1 : 0;
fn hstep(h:int, c:int) -> int = (h * 31 + c) % 536870912;

fn inc(s:ints, idx:int) -> ints =
  let v = r(s, idx) in
  w(s, idx, v + 1);

fn kbit(k:int) -> int =
  k == 1 ? 1 : k == 2 ? 2 : k == 3 ? 4 : k == 4 ? 8 :
  k == 5 ? 16 : k == 6 ? 32 : k == 7 ? 64 : k == 8 ? 128 : 0;

fn bit_set(mask:int, b:int) -> int = (b > 0 && ((mask / b) % 2 == 1)) ? 1 : 0;

fn key_id(kl:int, kh:int) -> int =
  (kl == 7 && kh == 8855106) ? 1 :
  (kl == 7 && kh == 142706666) ? 2 :
  (kl == 6 && kh == 91071794) ? 3 :
  (kl == 3 && kh == 110815) ? 4 :
  (kl == 7 && kh == 49748783) ? 5 :
  (kl == 6 && kh == 170112551) ? 6 :
  (kl == 11 && kh == 422937596) ? 7 :
  (kl == 9 && kh == 210705661) ? 8 : 0;

// Expect type: 1=arr, 2=int(nvIndex), 3=str, 4=pcr(0..23), 5=sha256(64 hex)
fn key_type(k:int) -> int =
  (k == 1 || k == 5) ? 1 :
  k == 2 ? 2 :
  (k == 3 || k == 7 || k == 8) ? 3 :
  k == 4 ? 4 :
  k == 6 ? 5 : 0;

// Slots:
// 1024 len
// 1025 ok (1=ok, 0=err)
// 1026 state: 0=START, 1=EXPECT_KEY_OR_END, 2=IN_KEY, 3=EXPECT_COLON, 4=EXPECT_VAL,
//             5=IN_STR, 6=IN_NUM, 7=AFTER_VAL, 8=DONE, 9=IN_LIT, 10=EXPECT_KEY_REQ
// 1027 depth (0..8)
// 1028 esc (0/1 inside string)
// 1029 th (token hash)
// 1030 tl (token len)
// 1031 cur_key (1..8)
// 1032 exp_type (0=any, 1=arr, 2=int, 3=str, 4=pcr, 5=sha256)
// 1033 num_val
// 1034 num_neg
// 1035 sha_ok (1 while all hex)
// 1036 lit_id (1=true, 2=false, 3=null)
// 1037 lit_pos
// 1038 comma_seen (0/1)
// 1039 top_seen (bitmask for 8 keys)
// 1040 str_is_val (0=key, 1=val)
// 1041 val_depth1 (1 if currently parsing a top-level value)
// 1042 num_digs
// 1050..1057 container stack (0=obj, 1=arr)

fn fail(s:ints) -> ints = w(s, 1025, 0);

fn push_c(s:ints, kind:int) -> ints =
  let d = r(s, 1027) in
  d >= 8 ? fail(s) :
  w(w(s, 1050 + d, kind), 1027, d + 1);

fn pop_c(s:ints, want:int) -> ints =
  let d = r(s, 1027) in
  (d <= 0 || r(s, 1050 + d - 1) != want) ? fail(s) :
  let d1 = d - 1 in
  w(w(s, 1027, d1), 1026, d1 == 0 ? 8 : 7);

fn top_kind(s:ints) -> int =
  let d = r(s, 1027) in
  d > 0 ? r(s, 1050 + d - 1) : -1;

fn fin_key(s:ints) -> ints =
  let d = r(s, 1027) in
  let kl = r(s, 1030) in
  let kh = r(s, 1029) in
  d == 1 ? (
    let kid = key_id(kl, kh) in
    let kb = kbit(kid) in
    let seen = r(s, 1039) in
    (kid == 0 || bit_set(seen, kb) == 1) ? fail(s) :
    w(w(w(w(s, 1031, kid), 1032, key_type(kid)), 1039, seen + kb), 1026, 3)
  ) : w(s, 1026, 3);

fn fin_num(s:ints) -> ints =
  let vd1 = r(s, 1041) in
  let et = r(s, 1032) in
  let vn = r(s, 1033) in
  let neg = r(s, 1034) in
  let digs = r(s, 1042) in
  digs == 0 ? fail(s) :
  vd1 == 1 ? (
    et == 2 ? (neg == 0 ? w(w(s, 1026, 7), 1041, 0) : fail(s)) :
    et == 4 ? ((neg == 0 && vn >= 0 && vn <= 23) ? w(w(s, 1026, 7), 1041, 0) : fail(s)) :
    fail(s)
  ) : w(s, 1026, 7);

fn fin_str_val(s:ints) -> ints =
  let vd1 = r(s, 1041) in
  let et = r(s, 1032) in
  let sl = r(s, 1030) in
  let sok = r(s, 1035) in
  vd1 == 1 ? (
    et == 3 ? w(w(s, 1026, 7), 1041, 0) :
    et == 5 ? ((sl == 64 && sok == 1) ? w(w(s, 1026, 7), 1041, 0) : fail(s)) :
    fail(s)
  ) : w(s, 1026, 7);

fn step_str(s:ints, c:int) -> ints =
  let esc = r(s, 1028) in
  let isv = r(s, 1040) in
  let tl = r(s, 1030) in
  let th = r(s, 1029) in
  let sok = r(s, 1035) in
  is_ctrl(c) == 1 ? fail(s) :
  esc == 1 ? (
    (c == 34 || c == 92 || c == 47 || c == 98 || c == 102 || c == 110 || c == 114 || c == 116) ?
      w(w(w(s, 1028, 0), 1030, tl + 1), 1035, 0) : fail(s)
  ) :
  c == 92 ? w(s, 1028, 1) :
  c == 34 ? (isv == 0 ? fin_key(s) : fin_str_val(s)) :
  isv == 0 ? w(w(s, 1029, hstep(th, c)), 1030, tl + 1) :
  w(w(s, 1030, tl + 1), 1035, (sok == 1 && is_hex(c) == 1) ? 1 : 0);

fn lit_ch(lid:int, pos:int) -> int =
  lid == 1 ? (pos == 1 ? 114 : pos == 2 ? 117 : pos == 3 ? 101 : 0) :
  lid == 2 ? (pos == 1 ? 97 : pos == 2 ? 108 : pos == 3 ? 115 : pos == 4 ? 101 : 0) :
  lid == 3 ? (pos == 1 ? 117 : pos == 2 ? 108 : pos == 3 ? 108 : 0) : 0;

fn lit_len(lid:int) -> int = lid == 2 ? 5 : 4;

fn step_lit(s:ints, c:int) -> ints =
  let lid = r(s, 1036) in
  let pos = r(s, 1037) in
  let exp = lit_ch(lid, pos) in
  c != exp ? fail(s) :
  let p1 = pos + 1 in
  p1 == lit_len(lid) ? w(w(s, 1026, 7), 1041, 0) : w(s, 1037, p1);

fn start_val(s:ints, c:int) -> ints =
  let vd1 = (r(s, 1027) == 1 && top_kind(s) == 0) ? 1 : 0 in
  let et = vd1 == 1 ? r(s, 1032) : 0 in
  is_ws(c) == 1 ? s :
  c == 34 ? w(w(w(w(w(s, 1026, 5), 1040, 1), 1030, 0), 1035, 1), 1041, vd1) :
  c == 91 ? (
    (vd1 == 1 && et != 1) ? fail(s) :
    w(w(push_c(s, 1), 1026, 4), 1038, 0)
  ) :
  c == 123 ? (
    (vd1 == 1 && et != 0) ? fail(s) :
    w(w(push_c(s, 0), 1026, 1), 1038, 0)
  ) :
  (c == 93 && top_kind(s) == 1 && r(s, 1038) == 0) ? pop_c(s, 1) :
  c == 45 ? w(w(w(w(w(s, 1026, 6), 1033, 0), 1034, 1), 1042, 0), 1041, vd1) :
  is_dig(c) == 1 ? w(w(w(w(w(s, 1026, 6), 1033, c - 48), 1034, 0), 1042, 1), 1041, vd1) :
  (c == 116 && vd1 == 0) ? w(w(w(s, 1026, 9), 1036, 1), 1037, 1) :
  (c == 102 && vd1 == 0) ? w(w(w(s, 1026, 9), 1036, 2), 1037, 1) :
  (c == 110 && vd1 == 0) ? w(w(w(s, 1026, 9), 1036, 3), 1037, 1) :
  fail(s);

fn step_after(s:ints, c:int) -> ints =
  let tk = top_kind(s) in
  is_ws(c) == 1 ? s :
  c == 44 ? w(w(s, 1026, tk == 0 ? 10 : 4), 1038, 1) :
  (c == 125 && tk == 0) ? pop_c(s, 0) :
  (c == 93 && tk == 1) ? pop_c(s, 1) :
  fail(s);

fn step_num(s:ints, c:int) -> ints =
  let vn = r(s, 1033) in
  let digs = r(s, 1042) in
  (is_dig(c) == 1 && digs < 9) ? w(w(s, 1033, vn * 10 + (c - 48)), 1042, digs + 1) :
  let s1 = fin_num(s) in
  r(s1, 1025) == 0 ? s1 : step_after(s1, c);

fn step_j(s:ints, c:int) -> ints =
  let st = r(s, 1026) in
  st == 0 ? (is_ws(c) == 1 ? s : (c == 123 ? w(w(push_c(s, 0), 1026, 1), 1038, 0) : fail(s))) :
  st == 1 ? (
    is_ws(c) == 1 ? s :
    c == 125 ? pop_c(s, 0) :
    c == 34 ? w(w(w(w(w(s, 1026, 5), 1040, 0), 1029, 0), 1030, 0), 1028, 0) :
    fail(s)
  ) :
  st == 10 ? (
    is_ws(c) == 1 ? s :
    c == 34 ? w(w(w(w(w(s, 1026, 5), 1040, 0), 1029, 0), 1030, 0), 1028, 0) :
    fail(s)
  ) :
  st == 3 ? (is_ws(c) == 1 ? s : (c == 58 ? w(w(s, 1026, 4), 1038, 0) : fail(s))) :
  st == 4 ? start_val(s, c) :
  st == 5 ? step_str(s, c) :
  st == 6 ? step_num(s, c) :
  st == 7 ? step_after(s, c) :
  st == 8 ? (is_ws(c) == 1 ? s : fail(s)) :
  st == 9 ? step_lit(s, c) :
  fail(s);

fn step_byte(s:ints, i:int, dummy:int) -> ints =
  r(s, 1025) == 0 ? s : step_j(s, r(s, i));

fn init_a(s:ints) -> ints = w(w(w(w(s, 1025, 1), 1026, 0), 1027, 0), 1028, 0);
fn init_b(s:ints) -> ints = w(w(w(w(s, 1029, 0), 1030, 0), 1031, 0), 1032, 0);
fn init_c(s:ints) -> ints = w(w(w(w(s, 1038, 0), 1039, 0), 1040, 0), 1041, 0);
fn init_p(s:ints) -> ints = init_c(init_b(init_a(s)));

fn rec_flag(s:ints, idx:int, ok:int) -> ints =
  let slot = 7944 + idx - 1 in
  ok == 1 ? inc(w(s, slot, 1), 7937) : w(w(s, slot, 0), 7939, idx);

fn rec_eof(s:ints, idx:int, want:int) -> ints =
  let ok = (r(s, 1025) == 1 && r(s, 1026) == 8 && r(s, 1027) == 0) ? 1 : 0 in
  rec_flag(s, idx, ok == want ? 1 : 0);

fn chk(s:ints, idx:int, want:int) -> ints =
  let n = r(s, 1024) in
  (n == 0 || n > 256) ? rec_flag(s, idx, want == 0 ? 1 : 0) :
  rec_eof(iterate(step_byte, n, init_p(s), 0), idx, want);

fn clr(s:ints) -> ints = w(s, 1024, 0);
fn pb(s:ints, c:int) -> ints = let p = r(s, 1024) in w(w(s, p, c), 1024, p + 1);
fn ap4(s:ints, a:int, b:int, c:int, d:int) -> ints = pb(pb(pb(pb(s, a), b), c), d);
fn ap8(s:ints, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  ap4(ap4(s, a, b, c, d), e, f, g, h);
fn ob(s:ints) -> ints = pb(clr(s), 123);
fn cb(s:ints) -> ints = pb(s, 125);
fn pq(s:ints) -> ints = pb(s, 34);
fn pcol(s:ints) -> ints = pb(s, 58);
fn pcom(s:ints) -> ints = pb(s, 44);
fn phex8(s:ints) -> ints = ap8(s, 48, 49, 50, 51, 52, 53, 54, 55);
fn phex8b(s:ints) -> ints = ap8(s, 97, 98, 99, 100, 101, 102, 56, 57);
fn phex64(s:ints) -> ints = phex8b(phex8(phex8b(phex8(phex8b(phex8(phex8b(phex8(s))))))));

// Key builders with quotes and colon
fn k_pcr(s:ints) -> ints = pcol(pq(pb(pb(pb(pq(s), 112), 99), 114)));
fn k_nv(s:ints) -> ints = pcol(pq(ap4(pb(pb(pb(pq(s), 110), 118), 73), 110, 100, 101, 120)));
fn k_pol(s:ints) -> ints = pcol(pq(pb(pb(ap4(pq(s), 112, 111, 108, 105), 99), 121)));
fn k_rec(s:ints) -> ints = pcol(pq(pb(pb(pb(ap4(pq(s), 114, 101, 99, 111), 114), 100), 115)));
fn k_dig(s:ints) -> ints = pcol(pq(pb(pb(pb(ap4(pq(s), 100, 105, 103, 101), 115), 116), 115)));
fn k_sha(s:ints) -> ints = pcol(pq(pb(pb(ap4(pq(s), 115, 104, 97, 50), 53), 54)));
fn k_desc(s:ints) -> ints = pcol(pq(pb(pb(pb(ap8(pq(s), 100, 101, 115, 99, 114, 105, 112, 116), 105), 111), 110)));
fn k_comp(s:ints) -> ints = pcol(pq(pb(ap8(pq(s), 99, 111, 109, 112, 111, 110, 101, 110), 116)));
fn k_bad(s:ints) -> ints = pcol(pq(pb(pb(pb(pq(s), 120), 121), 122)));
fn p_str_ok(s:ints) -> ints = pq(pb(pb(pq(s), 111), 107));
fn p_arr_e(s:ints) -> ints = pb(pb(s, 91), 93);

fn t1(s:ints) -> ints = chk(cb(ob(s)), 1, 1);
fn t2(s:ints) -> ints = chk(cb(pb(k_pcr(ob(s)), 48)), 2, 1);
fn t3(s:ints) -> ints = chk(cb(pb(k_pcr(ob(s)), 55)), 3, 1);
fn t4(s:ints) -> ints = chk(cb(pb(pb(k_pcr(ob(s)), 49), 49)), 4, 1);
fn t5(s:ints) -> ints = chk(cb(pb(pb(k_pcr(ob(s)), 50), 51)), 5, 1);
fn t6(s:ints) -> ints = chk(cb(ap4(k_nv(ob(s)), 52, 48, 57, 54)), 6, 1);
fn t7(s:ints) -> ints = chk(cb(p_str_ok(k_pol(ob(s)))), 7, 1);
fn t8(s:ints) -> ints = chk(cb(p_str_ok(k_desc(ob(s)))), 8, 1);
fn t9(s:ints) -> ints = chk(cb(p_str_ok(k_comp(ob(s)))), 9, 1);
fn t10(s:ints) -> ints = chk(cb(p_arr_e(k_rec(ob(s)))), 10, 1);
fn t11(s:ints) -> ints = chk(cb(p_arr_e(k_dig(ob(s)))), 11, 1);

fn t12(s:ints) -> ints = chk(cb(pq(phex64(pq(k_sha(ob(s)))))), 12, 1);
fn t13(s:ints) -> ints = chk(cb(p_str_ok(k_pol(pcom(pb(k_pcr(ob(s)), 55))))), 13, 1);
fn t14(s:ints) -> ints = chk(cb(pb(pb(pb(pb(k_rec(ob(s)), 91), 123), 125), 93)), 14, 1);
fn t15(s:ints) -> ints = chk(cb(pb(ap4(k_dig(ob(s)), 91, 116, 114, 117), 101)), 15, 0);
fn t16(s:ints) -> ints = chk(cb(pb(pb(ap4(k_dig(ob(s)), 91, 116, 114, 117), 101), 93)), 16, 1);
fn t17(s:ints) -> ints = chk(cb(pb(pb(pb(ap4(k_dig(ob(s)), 91, 102, 97, 108), 115), 101), 93)), 17, 1);
fn t18(s:ints) -> ints = chk(cb(pb(ap4(k_dig(ob(s)), 91, 110, 117, 108), 108)), 18, 0);
fn t19(s:ints) -> ints = chk(cb(pb(pb(ap4(k_dig(ob(s)), 91, 110, 117, 108), 108), 93)), 19, 1);
fn t20(s:ints) -> ints = chk(cb(pb(pb(pb(k_rec(ob(s)), 91), 52), 93)), 20, 1);
fn t21(s:ints) -> ints = chk(cb(pb(p_str_ok(pb(k_rec(ob(s)), 91)), 93)), 21, 1);
fn t22(s:ints) -> ints = chk(cb(pb(pb(pb(pb(k_rec(ob(s)), 91), 91), 93), 93)), 22, 1);

fn t23(s:ints) -> ints = chk(cb(pb(ap4(pq(pb(pb(pq(k_desc(ob(s))), 97), 92)), 110, 98, 34, 125), 10)), 23, 0);
fn t24(s:ints) -> ints = chk(cb(pq(pb(pb(pb(pb(pq(k_desc(ob(s))), 97), 92), 110), 98))), 24, 1);
fn t25(s:ints) -> ints = chk(cb(pb(pb(pb(pb(k_pcr(ob(s)), 32), 55), 32), 10)), 25, 1);
fn t26(s:ints) -> ints = chk(clr(s), 26, 0);
fn t27(s:ints) -> ints = chk(w(clr(s), 1024, 257), 27, 0);
fn t28(s:ints) -> ints = chk(p_arr_e(clr(s)), 28, 0);
fn t29(s:ints) -> ints = chk(ob(s), 29, 0);
fn t30(s:ints) -> ints = chk(pb(cb(ob(s)), 120), 30, 0);
fn t31(s:ints) -> ints = chk(cb(pcom(pb(k_pcr(ob(s)), 55))), 31, 0);
fn t32(s:ints) -> ints = chk(cb(pb(k_pcr(pcom(pb(k_pcr(ob(s)), 55))), 55)), 32, 0);
fn t33(s:ints) -> ints = chk(cb(pb(k_bad(ob(s)), 49)), 33, 0);

fn t34(s:ints) -> ints = chk(cb(pb(pb(k_pcr(ob(s)), 50), 52)), 34, 0);
fn t35(s:ints) -> ints = chk(cb(pb(pb(k_pcr(ob(s)), 45), 49)), 35, 0);
fn t36(s:ints) -> ints = chk(cb(p_str_ok(k_pcr(ob(s)))), 36, 0);
fn t37(s:ints) -> ints = chk(cb(pb(k_pol(ob(s)), 49)), 37, 0);
fn t38(s:ints) -> ints = chk(cb(pb(k_rec(ob(s)), 49)), 38, 0);
fn t39(s:ints) -> ints = chk(cb(pq(phex8(pq(k_sha(ob(s)))))), 39, 0);
fn t40(s:ints) -> ints = chk(cb(pq(pb(phex8b(phex8(phex8b(phex8(phex8b(phex8(phex8b(ap4(pq(k_sha(ob(s))), 122, 49, 50, 51)))))))), 52))), 40, 0);
fn t41(s:ints) -> ints = chk(cb(pb(ap4(k_dig(ob(s)), 91, 49, 44, 93), 32)), 41, 0);
fn t42(s:ints) -> ints = chk(cb(pb(k_nv(ob(s)), 45)), 42, 0);
fn t43(s:ints) -> ints = chk(cb(pb(pq(pb(pq(k_desc(ob(s))), 7)), 32)), 43, 0);
fn t44(s:ints) -> ints = chk(ap8(ap8(clr(s), 123, 34, 97, 34, 58, 91, 91, 91), 91, 91, 91, 91, 91, 91, 93, 125), 44, 0);

fn run_a(s:ints) -> ints = t11(t10(t9(t8(t7(t6(t5(t4(t3(t2(t1(s)))))))))));
fn run_b(s:ints) -> ints = t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s)))))))))));
fn run_c(s:ints) -> ints = t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(s)))))))))));
fn run_d(s:ints) -> ints = t44(t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(s)))))))))));

fn finalize(s:ints) -> ints =
  let p = r(s, 7937) in
  let ok = p == 44 ? 1 : 0 in
  w(w(w(w(w(w(s, 7936, ok), 7938, 44), 7940, ok), 7941, ok), 7942, 1), 7943, 1346589233);

fn main(s:ints) -> ints =
  finalize(run_d(run_c(run_b(run_a(w(w(s, 7937, 0), 7939, 0))))));
