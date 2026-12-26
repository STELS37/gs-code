// Pure-GS static zero-libc ELF64 validator for OpenBSD relayd.conf(5) configs.
// Allowlisted blocks/directives: log, interval, timeout, table, redirect, relay,
//   protocol, http, tls, listen, forward.
// Balanced braces, # comments (LF/CRLF), duplicate directive/block rejection, control-byte rejection.
// Pure unconditional-write state transition (no side-effecting wr inside ternaries).
// 48 deterministic self-tests T00..T47, MOD=65521.

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_kw_char(c:int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;
fn is_name_char(c:int) -> int = (c > 32 && c < 127 && c != 123 && c != 125 && c != 35) ? 1 : 0;
fn is_bad_ctrl(c:int) -> int = ((c >= 0 && c < 32 && c != 10 && c != 13) || c == 127) ? 1 : 0;

fn kw_lookup(h:int, l:int) -> int =
  (l == 3 && h == 41811) ? 1 :
  (l == 8 && h == 18105) ? 2 :
  (l == 7 && h == 52304) ? 3 :
  (l == 5 && h == 40510) ? 4 :
  (l == 8 && h == 54992) ? 5 :
  (l == 5 && h == 25467) ? 6 :
  (l == 8 && h == 42565) ? 7 :
  (l == 4 && h == 2919) ? 8 :
  (l == 3 && h == 49418) ? 9 :
  (l == 6 && h == 13491) ? 10 :
  (l == 7 && h == 18570) ? 11 :
  0;

fn is_blk_kw(id:int) -> int = (id == 4 || id == 5 || id == 6 || id == 7) ? 1 : 0;
fn is_hyb_kw(id:int) -> int = (id == 8 || id == 9) ? 1 : 0;

// Pure unconditional state update per byte — zero wr() inside ternary branches.
fn step_byte(s:ints, i:int, ln:int) -> ints =
  let c = rd(s, i) in
  let ph = rd(s, 7900) in
  let err0 = rd(s, 7901) in
  let h0 = rd(s, 7903) in
  let l0 = rd(s, 7904) in
  let kid0 = rd(s, 7905) in
  let dep0 = rd(s, 7906) in
  let bc0 = rd(s, 7907) in
  let dir0 = rd(s, 7908) in
  let nh0 = rd(s, 7909) in
  let nl0 = rd(s, 7910) in
  let inn0 = rd(s, 7911) in
  let retp0 = rd(s, 7912) in
  let saw0 = rd(s, 7913) in
  let log0 = rd(s, 7926) in
  let intv0 = rd(s, 7927) in
  let to0 = rd(s, 7928) in
  let act = (err0 == 0) ? 1 : 0 in
  let bad_c = (act == 1 && is_bad_ctrl(c) == 1) ? 1 : 0 in
  let run = (act == 1 && bad_c == 0) ? 1 : 0 in
  let is_sp = (c == 32) ? 1 : 0 in
  let is_lf = (c == 10) ? 1 : 0 in
  let is_cr = (c == 13) ? 1 : 0 in
  let is_hash = (c == 35) ? 1 : 0 in
  let is_lb = (c == 123) ? 1 : 0 in
  let is_rb = (c == 125) ? 1 : 0 in
  let is_kc = is_kw_char(c) in
  let is_nc = is_name_char(c) in
  let p0 = (run == 1 && ph == 0) ? 1 : 0 in
  let p1 = (run == 1 && ph == 1) ? 1 : 0 in
  let p2 = (run == 1 && ph == 2) ? 1 : 0 in
  let p3 = (run == 1 && ph == 3) ? 1 : 0 in
  let p4 = (run == 1 && ph == 4) ? 1 : 0 in
  let p5 = (run == 1 && ph == 5) ? 1 : 0 in
  let p1_done = (p1 == 1 && is_kc == 0) ? 1 : 0 in
  let p1_kid = (p1_done == 1) ? kw_lookup(h0, l0) : 0 in
  let kid_eff = (p1_done == 1) ? p1_kid : kid0 in
  let do_open = ((p1_done == 1 && p1_kid > 0 && is_lb == 1) || (p2 == 1 && is_lb == 1)) ? 1 : 0 in
  let do_dir = ((p1_done == 1 && p1_kid > 0 && is_lf == 1) || (p2 == 1 && (is_hash == 1 || is_lf == 1)) || (p5 == 1 && is_lf == 1 && retp0 == 2)) ? 1 : 0 in
  let do_reset = ((p1_done == 1 && p1_kid > 0 && is_lf == 1) || (p2 == 1 && is_lf == 1) || (p3 == 1 && is_lf == 1 && dep0 == 0) || (p4 == 1 && is_rb == 1) || (p5 == 1 && is_lf == 1 && retp0 != 4)) ? 1 : 0 in
  let need_n = is_blk_kw(kid_eff) in
  let allow_b = (need_n == 1 || is_hyb_kw(kid_eff) == 1) ? 1 : 0 in
  let e0 = (bad_c == 1) ? 2 :
    (p0 == 1 && is_rb == 1) ? 4 :
    (p0 == 1 && (is_lb == 1 || (is_sp == 0 && is_lf == 0 && is_cr == 0 && is_hash == 0 && is_kc == 0))) ? 3 :
    (p1_done == 1 && p1_kid == 0) ? 3 :
    (p1_done == 1 && is_rb == 1) ? 4 :
    (p1_done == 1 && is_sp == 0 && is_hash == 0 && is_lf == 0 && is_cr == 0 && is_lb == 0) ? 3 :
    (p2 == 1 && is_rb == 1) ? 4 :
    (do_open == 1 && allow_b == 0) ? 3 :
    (do_open == 1 && need_n == 1 && nl0 == 0) ? 7 :
    (p4 == 1 && is_lb == 1) ? 5 :
    (p5 == 1 && is_lf == 0) ? 2 : 0 in
  let err1 = (err0 == 0) ? e0 : err0 in
  let ph1 = (do_reset == 1) ? 0 :
    (do_open == 1) ? 4 :
    (p0 == 1 && is_hash == 1) ? 3 :
    (p0 == 1 && is_cr == 1) ? 5 :
    (p0 == 1 && is_kc == 1) ? 1 :
    (p1_done == 1 && is_sp == 1) ? 2 :
    (p1_done == 1 && is_hash == 1) ? 3 :
    (p1_done == 1 && is_cr == 1) ? 5 :
    (p2 == 1 && is_hash == 1) ? 3 :
    (p2 == 1 && is_cr == 1) ? 5 :
    (p3 == 1 && is_lf == 1 && dep0 == 1) ? 4 :
    (p3 == 1 && is_cr == 1) ? 5 :
    (p4 == 1 && is_hash == 1) ? 3 :
    (p4 == 1 && is_cr == 1) ? 5 :
    (p5 == 1 && is_lf == 1 && retp0 == 4) ? 4 : ph in
  let retp1 = (p0 == 1 && is_cr == 1) ? 0 :
    (p1_done == 1 && is_cr == 1) ? 2 :
    (p2 == 1 && is_cr == 1) ? 2 :
    (p3 == 1 && is_cr == 1) ? ((dep0 == 0) ? 0 : 4) :
    (p4 == 1 && is_cr == 1) ? 4 : retp0 in
  let h1 = (do_reset == 1) ? 0 :
    (p0 == 1 && is_kc == 1) ? (c % 65521) :
    (p1 == 1 && is_kc == 1) ? (((h0 * 31) + c) % 65521) : h0 in
  let l1 = (do_reset == 1) ? 0 :
    (p0 == 1 && is_kc == 1) ? 1 :
    (p1 == 1 && is_kc == 1) ? (l0 + 1) : l0 in
  let kid1 = (do_reset == 1) ? 0 : (p1_done == 1 && p1_kid > 0) ? p1_kid : kid0 in
  let inn1 = (do_reset == 1) ? 0 :
    (p2 == 1 && is_nc == 1 && inn0 == 0) ? 1 :
    (p2 == 1 && is_sp == 1 && inn0 == 1) ? 2 : inn0 in
  let nh1 = (do_reset == 1) ? 0 :
    (p2 == 1 && is_nc == 1 && inn0 == 0) ? (c % 65521) :
    (p2 == 1 && is_nc == 1 && inn0 == 1) ? (((nh0 * 31) + c) % 65521) : nh0 in
  let nl1 = (do_reset == 1) ? 0 :
    (p2 == 1 && is_nc == 1 && inn0 == 0) ? 1 :
    (p2 == 1 && is_nc == 1 && inn0 == 1) ? (nl0 + 1) : nl0 in
  let dep1 = (do_open == 1) ? 1 : (p4 == 1 && is_rb == 1) ? 0 : dep0 in
  let bc1 = (do_open == 1) ? (bc0 + 1) : bc0 in
  let sig = (kid_eff * 65536) + nh0 in
  let bslot = (do_open == 1 && bc0 < 8) ? (7800 + bc0) : 7922 in
  let saw1 = ((do_open == 1) || (do_dir == 1 && kid_eff >= 1)) ? 1 : saw0 in
  let dir1 = dir0 + ((do_dir == 1 && kid_eff >= 1) ? 1 : 0) in
  let log1 = log0 + ((do_dir == 1 && kid_eff == 1) ? 1 : 0) in
  let intv1 = intv0 + ((do_dir == 1 && kid_eff == 2) ? 1 : 0) in
  let to1 = to0 + ((do_dir == 1 && kid_eff == 3) ? 1 : 0) in
  let w0 = wr(s, bslot, sig) in
  let w1 = wr(w0, 7900, ph1) in
  let w2 = wr(w1, 7901, err1) in
  let w3 = wr(w2, 7903, h1) in
  let w4 = wr(w3, 7904, l1) in
  let w5 = wr(w4, 7905, kid1) in
  let w6 = wr(w5, 7906, dep1) in
  let w7 = wr(w6, 7907, bc1) in
  let w8 = wr(w7, 7908, dir1) in
  let w9 = wr(w8, 7909, nh1) in
  let w10 = wr(w9, 7910, nl1) in
  let w11 = wr(w10, 7911, inn1) in
  let w12 = wr(w11, 7912, retp1) in
  let w13 = wr(w12, 7913, saw1) in
  let w14 = wr(w13, 7926, log1) in
  let w15 = wr(w14, 7927, intv1) in
  wr(w15, 7928, to1);

fn check_dup_blocks(s:ints) -> int =
  let n = rd(s, 7907) in
  let d0 = (n > 1 && rd(s, 7800) == rd(s, 7801)) ? 1 : 0 in
  let d1 = (n > 2 && rd(s, 7800) == rd(s, 7802)) ? 1 : 0 in
  let d2 = (n > 3 && rd(s, 7800) == rd(s, 7803)) ? 1 : 0 in
  let d3 = (n > 4 && rd(s, 7800) == rd(s, 7804)) ? 1 : 0 in
  let d4 = (n > 5 && rd(s, 7800) == rd(s, 7805)) ? 1 : 0 in
  let d5 = (n > 6 && rd(s, 7800) == rd(s, 7806)) ? 1 : 0 in
  let d6 = (n > 7 && rd(s, 7800) == rd(s, 7807)) ? 1 : 0 in
  let d7 = (n > 2 && rd(s, 7801) == rd(s, 7802)) ? 1 : 0 in
  let d8 = (n > 3 && rd(s, 7801) == rd(s, 7803)) ? 1 : 0 in
  let d9 = (n > 4 && rd(s, 7801) == rd(s, 7804)) ? 1 : 0 in
  let d10 = (n > 5 && rd(s, 7801) == rd(s, 7805)) ? 1 : 0 in
  let d11 = (n > 6 && rd(s, 7801) == rd(s, 7806)) ? 1 : 0 in
  let d12 = (n > 7 && rd(s, 7801) == rd(s, 7807)) ? 1 : 0 in
  let d13 = (n > 3 && rd(s, 7802) == rd(s, 7803)) ? 1 : 0 in
  let d14 = (n > 4 && rd(s, 7802) == rd(s, 7804)) ? 1 : 0 in
  let d15 = (n > 5 && rd(s, 7802) == rd(s, 7805)) ? 1 : 0 in
  let d16 = (n > 6 && rd(s, 7802) == rd(s, 7806)) ? 1 : 0 in
  let d17 = (n > 7 && rd(s, 7802) == rd(s, 7807)) ? 1 : 0 in
  let d18 = (n > 4 && rd(s, 7803) == rd(s, 7804)) ? 1 : 0 in
  let d19 = (n > 5 && rd(s, 7803) == rd(s, 7805)) ? 1 : 0 in
  let d20 = (n > 6 && rd(s, 7803) == rd(s, 7806)) ? 1 : 0 in
  let d21 = (n > 7 && rd(s, 7803) == rd(s, 7807)) ? 1 : 0 in
  let d22 = (n > 5 && rd(s, 7804) == rd(s, 7805)) ? 1 : 0 in
  let d23 = (n > 6 && rd(s, 7804) == rd(s, 7806)) ? 1 : 0 in
  let d24 = (n > 7 && rd(s, 7804) == rd(s, 7807)) ? 1 : 0 in
  let d25 = (n > 6 && rd(s, 7805) == rd(s, 7806)) ? 1 : 0 in
  let d26 = (n > 7 && rd(s, 7805) == rd(s, 7807)) ? 1 : 0 in
  let d27 = (n > 7 && rd(s, 7806) == rd(s, 7807)) ? 1 : 0 in
  ((d0 + d1 + d2 + d3 + d4 + d5 + d6 + d7 + d8 + d9 + d10 + d11 + d12 + d13 + d14 + d15 + d16 + d17 + d18 + d19 + d20 + d21 + d22 + d23 + d24 + d25 + d26 + d27) > 0) ? 1 : 0;

fn finalize_eof(s:ints) -> ints =
  let ph = rd(s, 7900) in
  let err0 = rd(s, 7901) in
  let kid0 = rd(s, 7905) in
  let dep0 = rd(s, 7906) in
  let saw0 = rd(s, 7913) in
  let log0 = rd(s, 7926) in
  let intv0 = rd(s, 7927) in
  let to0 = rd(s, 7928) in
  let p1_kid = (ph == 1) ? kw_lookup(rd(s, 7903), rd(s, 7904)) : kid0 in
  let do_dir = (ph == 1 || ph == 2) ? 1 : 0 in
  let log1 = log0 + ((do_dir == 1 && p1_kid == 1) ? 1 : 0) in
  let intv1 = intv0 + ((do_dir == 1 && p1_kid == 2) ? 1 : 0) in
  let to1 = to0 + ((do_dir == 1 && p1_kid == 3) ? 1 : 0) in
  let saw1 = (do_dir == 1 && p1_kid >= 1) ? 1 : saw0 in
  let dup_top = (log1 > 1 || intv1 > 1 || to1 > 1) ? 1 : 0 in
  let dup_blk = check_dup_blocks(s) in
  let e1 = (ph == 5) ? 2 :
    (ph == 1 && p1_kid == 0) ? 3 :
    (dep0 != 0) ? 4 :
    (saw1 == 0) ? 1 :
    (dup_top == 1) ? 6 :
    (dup_blk == 1) ? 6 : 0 in
  let err1 = (err0 == 0) ? e1 : err0 in
  wr(s, 7901, err1);

fn clr_blk_step(s:ints, i:int, ln:int) -> ints = wr(s, 7800 + i, 0);
fn clr_st_step(s:ints, i:int, ln:int) -> ints = wr(s, 7900 + i, 0);
fn clear_state(s:ints) -> ints =
  let s1 = iterate(clr_blk_step, 8, s, 8) in
  iterate(clr_st_step, 32, s1, 32);

fn validate(s:ints, n:int) -> ints =
  let s1 = clear_state(s) in
  let s2 = iterate(step_byte, n, s1, n) in
  finalize_eof(s2);

fn rec_test(s:ints, idx:int, exp:int) -> ints =
  let got = rd(s, 7901) in
  wr(s, 8000 + idx, (got == exp) ? 1 : 0);

fn load_t0(s:ints) -> ints =
  let a0 = wr(s, 0, 108) in
  let a1 = wr(a0, 1, 111) in
  let a2 = wr(a1, 2, 103) in
  let a3 = wr(a2, 3, 32) in
  let a4 = wr(a3, 4, 99) in
  let a5 = wr(a4, 5, 111) in
  let a6 = wr(a5, 6, 110) in
  let a7 = wr(a6, 7, 110) in
  let a8 = wr(a7, 8, 101) in
  let a9 = wr(a8, 9, 99) in
  let a10 = wr(a9, 10, 116) in
  let a11 = wr(a10, 11, 105) in
  let a12 = wr(a11, 12, 111) in
  let a13 = wr(a12, 13, 110) in
  let a14 = wr(a13, 14, 10) in
  a14;

fn load_t1(s:ints) -> ints =
  let a0 = wr(s, 0, 105) in
  let a1 = wr(a0, 1, 110) in
  let a2 = wr(a1, 2, 116) in
  let a3 = wr(a2, 3, 101) in
  let a4 = wr(a3, 4, 114) in
  let a5 = wr(a4, 5, 118) in
  let a6 = wr(a5, 6, 97) in
  let a7 = wr(a6, 7, 108) in
  let a8 = wr(a7, 8, 32) in
  let a9 = wr(a8, 9, 49) in
  let a10 = wr(a9, 10, 48) in
  let a11 = wr(a10, 11, 10) in
  a11;

fn load_t2(s:ints) -> ints =
  let a0 = wr(s, 0, 116) in
  let a1 = wr(a0, 1, 105) in
  let a2 = wr(a1, 2, 109) in
  let a3 = wr(a2, 3, 101) in
  let a4 = wr(a3, 4, 111) in
  let a5 = wr(a4, 5, 117) in
  let a6 = wr(a5, 6, 116) in
  let a7 = wr(a6, 7, 32) in
  let a8 = wr(a7, 8, 49) in
  let a9 = wr(a8, 9, 48) in
  let a10 = wr(a9, 10, 48) in
  let a11 = wr(a10, 11, 48) in
  let a12 = wr(a11, 12, 10) in
  a12;

fn load_t3(s:ints) -> ints =
  let a0 = wr(s, 0, 108) in
  let a1 = wr(a0, 1, 111) in
  let a2 = wr(a1, 2, 103) in
  let a3 = wr(a2, 3, 32) in
  let a4 = wr(a3, 4, 115) in
  let a5 = wr(a4, 5, 116) in
  let a6 = wr(a5, 6, 97) in
  let a7 = wr(a6, 7, 116) in
  let a8 = wr(a7, 8, 101) in
  let a9 = wr(a8, 9, 32) in
  let a10 = wr(a9, 10, 99) in
  let a11 = wr(a10, 11, 104) in
  let a12 = wr(a11, 12, 97) in
  let a13 = wr(a12, 13, 110) in
  let a14 = wr(a13, 14, 103) in
  let a15 = wr(a14, 15, 101) in
  let a16 = wr(a15, 16, 115) in
  let a17 = wr(a16, 17, 10) in
  let a18 = wr(a17, 18, 105) in
  let a19 = wr(a18, 19, 110) in
  let a20 = wr(a19, 20, 116) in
  let a21 = wr(a20, 21, 101) in
  let a22 = wr(a21, 22, 114) in
  let a23 = wr(a22, 23, 118) in
  let a24 = wr(a23, 24, 97) in
  let a25 = wr(a24, 25, 108) in
  let a26 = wr(a25, 26, 32) in
  let a27 = wr(a26, 27, 53) in
  let a28 = wr(a27, 28, 10) in
  let a29 = wr(a28, 29, 116) in
  let a30 = wr(a29, 30, 105) in
  let a31 = wr(a30, 31, 109) in
  let a32 = wr(a31, 32, 101) in
  let a33 = wr(a32, 33, 111) in
  let a34 = wr(a33, 34, 117) in
  let a35 = wr(a34, 35, 116) in
  let a36 = wr(a35, 36, 32) in
  let a37 = wr(a36, 37, 50) in
  let a38 = wr(a37, 38, 48) in
  let a39 = wr(a38, 39, 48) in
  let a40 = wr(a39, 40, 48) in
  let a41 = wr(a40, 41, 10) in
  a41;

fn load_t4(s:ints) -> ints =
  let a0 = wr(s, 0, 116) in
  let a1 = wr(a0, 1, 97) in
  let a2 = wr(a1, 2, 98) in
  let a3 = wr(a2, 3, 108) in
  let a4 = wr(a3, 4, 101) in
  let a5 = wr(a4, 5, 32) in
  let a6 = wr(a5, 6, 60) in
  let a7 = wr(a6, 7, 119) in
  let a8 = wr(a7, 8, 101) in
  let a9 = wr(a8, 9, 98) in
  let a10 = wr(a9, 10, 62) in
  let a11 = wr(a10, 11, 32) in
  let a12 = wr(a11, 12, 123) in
  let a13 = wr(a12, 13, 10) in
  let a14 = wr(a13, 14, 32) in
  let a15 = wr(a14, 15, 32) in
  let a16 = wr(a15, 16, 49) in
  let a17 = wr(a16, 17, 48) in
  let a18 = wr(a17, 18, 46) in
  let a19 = wr(a18, 19, 48) in
  let a20 = wr(a19, 20, 46) in
  let a21 = wr(a20, 21, 48) in
  let a22 = wr(a21, 22, 46) in
  let a23 = wr(a22, 23, 49) in
  let a24 = wr(a23, 24, 10) in
  let a25 = wr(a24, 25, 125) in
  let a26 = wr(a25, 26, 10) in
  a26;

fn load_t5(s:ints) -> ints =
  let a0 = wr(s, 0, 116) in
  let a1 = wr(a0, 1, 97) in
  let a2 = wr(a1, 2, 98) in
  let a3 = wr(a2, 3, 108) in
  let a4 = wr(a3, 4, 101) in
  let a5 = wr(a4, 5, 32) in
  let a6 = wr(a5, 6, 60) in
  let a7 = wr(a6, 7, 97) in
  let a8 = wr(a7, 8, 112) in
  let a9 = wr(a8, 9, 105) in
  let a10 = wr(a9, 10, 62) in
  let a11 = wr(a10, 11, 32) in
  let a12 = wr(a11, 12, 123) in
  let a13 = wr(a12, 13, 10) in
  let a14 = wr(a13, 14, 32) in
  let a15 = wr(a14, 15, 32) in
  let a16 = wr(a15, 16, 49) in
  let a17 = wr(a16, 17, 48) in
  let a18 = wr(a17, 18, 46) in
  let a19 = wr(a18, 19, 48) in
  let a20 = wr(a19, 20, 46) in
  let a21 = wr(a20, 21, 48) in
  let a22 = wr(a21, 22, 46) in
  let a23 = wr(a22, 23, 49) in
  let a24 = wr(a23, 24, 10) in
  let a25 = wr(a24, 25, 32) in
  let a26 = wr(a25, 26, 32) in
  let a27 = wr(a26, 27, 49) in
  let a28 = wr(a27, 28, 48) in
  let a29 = wr(a28, 29, 46) in
  let a30 = wr(a29, 30, 48) in
  let a31 = wr(a30, 31, 46) in
  let a32 = wr(a31, 32, 48) in
  let a33 = wr(a32, 33, 46) in
  let a34 = wr(a33, 34, 50) in
  let a35 = wr(a34, 35, 10) in
  let a36 = wr(a35, 36, 125) in
  let a37 = wr(a36, 37, 10) in
  a37;

fn load_t6(s:ints) -> ints =
  let a0 = wr(s, 0, 116) in
  let a1 = wr(a0, 1, 97) in
  let a2 = wr(a1, 2, 98) in
  let a3 = wr(a2, 3, 108) in
  let a4 = wr(a3, 4, 101) in
  let a5 = wr(a4, 5, 32) in
  let a6 = wr(a5, 6, 60) in
  let a7 = wr(a6, 7, 100) in
  let a8 = wr(a7, 8, 98) in
  let a9 = wr(a8, 9, 62) in
  let a10 = wr(a9, 10, 32) in
  let a11 = wr(a10, 11, 123) in
  let a12 = wr(a11, 12, 10) in
  let a13 = wr(a12, 13, 32) in
  let a14 = wr(a13, 14, 32) in
  let a15 = wr(a14, 15, 49) in
  let a16 = wr(a15, 16, 48) in
  let a17 = wr(a16, 17, 46) in
  let a18 = wr(a17, 18, 48) in
  let a19 = wr(a18, 19, 46) in
  let a20 = wr(a19, 20, 48) in
  let a21 = wr(a20, 21, 46) in
  let a22 = wr(a21, 22, 51) in
  let a23 = wr(a22, 23, 10) in
  let a24 = wr(a23, 24, 32) in
  let a25 = wr(a24, 25, 32) in
  let a26 = wr(a25, 26, 99) in
  let a27 = wr(a26, 27, 104) in
  let a28 = wr(a27, 28, 101) in
  let a29 = wr(a28, 29, 99) in
  let a30 = wr(a29, 30, 107) in
  let a31 = wr(a30, 31, 32) in
  let a32 = wr(a31, 32, 116) in
  let a33 = wr(a32, 33, 99) in
  let a34 = wr(a33, 34, 112) in
  let a35 = wr(a34, 35, 10) in
  let a36 = wr(a35, 36, 125) in
  let a37 = wr(a36, 37, 10) in
  a37;

fn load_t7(s:ints) -> ints =
  let a0 = wr(s, 0, 114) in
  let a1 = wr(a0, 1, 101) in
  let a2 = wr(a1, 2, 100) in
  let a3 = wr(a2, 3, 105) in
  let a4 = wr(a3, 4, 114) in
  let a5 = wr(a4, 5, 101) in
  let a6 = wr(a5, 6, 99) in
  let a7 = wr(a6, 7, 116) in
  let a8 = wr(a7, 8, 32) in
  let a9 = wr(a8, 9, 34) in
  let a10 = wr(a9, 10, 119) in
  let a11 = wr(a10, 11, 119) in
  let a12 = wr(a11, 12, 119) in
  let a13 = wr(a12, 13, 34) in
  let a14 = wr(a13, 14, 32) in
  let a15 = wr(a14, 15, 123) in
  let a16 = wr(a15, 16, 10) in
  let a17 = wr(a16, 17, 32) in
  let a18 = wr(a17, 18, 32) in
  let a19 = wr(a18, 19, 108) in
  let a20 = wr(a19, 20, 105) in
  let a21 = wr(a20, 21, 115) in
  let a22 = wr(a21, 22, 116) in
  let a23 = wr(a22, 23, 101) in
  let a24 = wr(a23, 24, 110) in
  let a25 = wr(a24, 25, 32) in
  let a26 = wr(a25, 26, 111) in
  let a27 = wr(a26, 27, 110) in
  let a28 = wr(a27, 28, 32) in
  let a29 = wr(a28, 29, 48) in
  let a30 = wr(a29, 30, 46) in
  let a31 = wr(a30, 31, 48) in
  let a32 = wr(a31, 32, 46) in
  let a33 = wr(a32, 33, 48) in
  let a34 = wr(a33, 34, 46) in
  let a35 = wr(a34, 35, 48) in
  let a36 = wr(a35, 36, 32) in
  let a37 = wr(a36, 37, 112) in
  let a38 = wr(a37, 38, 111) in
  let a39 = wr(a38, 39, 114) in
  let a40 = wr(a39, 40, 116) in
  let a41 = wr(a40, 41, 32) in
  let a42 = wr(a41, 42, 56) in
  let a43 = wr(a42, 43, 48) in
  let a44 = wr(a43, 44, 10) in
  let a45 = wr(a44, 45, 32) in
  let a46 = wr(a45, 46, 32) in
  let a47 = wr(a46, 47, 102) in
  let a48 = wr(a47, 48, 111) in
  let a49 = wr(a48, 49, 114) in
  let a50 = wr(a49, 50, 119) in
  let a51 = wr(a50, 51, 97) in
  let a52 = wr(a51, 52, 114) in
  let a53 = wr(a52, 53, 100) in
  let a54 = wr(a53, 54, 32) in
  let a55 = wr(a54, 55, 116) in
  let a56 = wr(a55, 56, 111) in
  let a57 = wr(a56, 57, 32) in
  let a58 = wr(a57, 58, 60) in
  let a59 = wr(a58, 59, 119) in
  let a60 = wr(a59, 60, 101) in
  let a61 = wr(a60, 61, 98) in
  let a62 = wr(a61, 62, 62) in
  let a63 = wr(a62, 63, 32) in
  let a64 = wr(a63, 64, 112) in
  let a65 = wr(a64, 65, 111) in
  let a66 = wr(a65, 66, 114) in
  let a67 = wr(a66, 67, 116) in
  let a68 = wr(a67, 68, 32) in
  let a69 = wr(a68, 69, 56) in
  let a70 = wr(a69, 70, 48) in
  let a71 = wr(a70, 71, 56) in
  let a72 = wr(a71, 72, 48) in
  let a73 = wr(a72, 73, 10) in
  let a74 = wr(a73, 74, 125) in
  let a75 = wr(a74, 75, 10) in
  a75;

fn load_t8(s:ints) -> ints =
  let a0 = wr(s, 0, 114) in
  let a1 = wr(a0, 1, 101) in
  let a2 = wr(a1, 2, 108) in
  let a3 = wr(a2, 3, 97) in
  let a4 = wr(a3, 4, 121) in
  let a5 = wr(a4, 5, 32) in
  let a6 = wr(a5, 6, 34) in
  let a7 = wr(a6, 7, 104) in
  let a8 = wr(a7, 8, 116) in
  let a9 = wr(a8, 9, 116) in
  let a10 = wr(a9, 10, 112) in
  let a11 = wr(a10, 11, 95) in
  let a12 = wr(a11, 12, 112) in
  let a13 = wr(a12, 13, 114) in
  let a14 = wr(a13, 14, 111) in
  let a15 = wr(a14, 15, 120) in
  let a16 = wr(a15, 16, 121) in
  let a17 = wr(a16, 17, 34) in
  let a18 = wr(a17, 18, 32) in
  let a19 = wr(a18, 19, 123) in
  let a20 = wr(a19, 20, 10) in
  let a21 = wr(a20, 21, 32) in
  let a22 = wr(a21, 22, 32) in
  let a23 = wr(a22, 23, 108) in
  let a24 = wr(a23, 24, 105) in
  let a25 = wr(a24, 25, 115) in
  let a26 = wr(a25, 26, 116) in
  let a27 = wr(a26, 27, 101) in
  let a28 = wr(a27, 28, 110) in
  let a29 = wr(a28, 29, 32) in
  let a30 = wr(a29, 30, 111) in
  let a31 = wr(a30, 31, 110) in
  let a32 = wr(a31, 32, 32) in
  let a33 = wr(a32, 33, 49) in
  let a34 = wr(a33, 34, 50) in
  let a35 = wr(a34, 35, 55) in
  let a36 = wr(a35, 36, 46) in
  let a37 = wr(a36, 37, 48) in
  let a38 = wr(a37, 38, 46) in
  let a39 = wr(a38, 39, 48) in
  let a40 = wr(a39, 40, 46) in
  let a41 = wr(a40, 41, 49) in
  let a42 = wr(a41, 42, 32) in
  let a43 = wr(a42, 43, 112) in
  let a44 = wr(a43, 44, 111) in
  let a45 = wr(a44, 45, 114) in
  let a46 = wr(a45, 46, 116) in
  let a47 = wr(a46, 47, 32) in
  let a48 = wr(a47, 48, 56) in
  let a49 = wr(a48, 49, 48) in
  let a50 = wr(a49, 50, 56) in
  let a51 = wr(a50, 51, 48) in
  let a52 = wr(a51, 52, 10) in
  let a53 = wr(a52, 53, 32) in
  let a54 = wr(a53, 54, 32) in
  let a55 = wr(a54, 55, 102) in
  let a56 = wr(a55, 56, 111) in
  let a57 = wr(a56, 57, 114) in
  let a58 = wr(a57, 58, 119) in
  let a59 = wr(a58, 59, 97) in
  let a60 = wr(a59, 60, 114) in
  let a61 = wr(a60, 61, 100) in
  let a62 = wr(a61, 62, 32) in
  let a63 = wr(a62, 63, 116) in
  let a64 = wr(a63, 64, 111) in
  let a65 = wr(a64, 65, 32) in
  let a66 = wr(a65, 66, 49) in
  let a67 = wr(a66, 67, 48) in
  let a68 = wr(a67, 68, 46) in
  let a69 = wr(a68, 69, 48) in
  let a70 = wr(a69, 70, 46) in
  let a71 = wr(a70, 71, 48) in
  let a72 = wr(a71, 72, 46) in
  let a73 = wr(a72, 73, 49) in
  let a74 = wr(a73, 74, 32) in
  let a75 = wr(a74, 75, 112) in
  let a76 = wr(a75, 76, 111) in
  let a77 = wr(a76, 77, 114) in
  let a78 = wr(a77, 78, 116) in
  let a79 = wr(a78, 79, 32) in
  let a80 = wr(a79, 80, 56) in
  let a81 = wr(a80, 81, 48) in
  let a82 = wr(a81, 82, 10) in
  let a83 = wr(a82, 83, 125) in
  let a84 = wr(a83, 84, 10) in
  a84;

fn load_t9(s:ints) -> ints =
  let a0 = wr(s, 0, 112) in
  let a1 = wr(a0, 1, 114) in
  let a2 = wr(a1, 2, 111) in
  let a3 = wr(a2, 3, 116) in
  let a4 = wr(a3, 4, 111) in
  let a5 = wr(a4, 5, 99) in
  let a6 = wr(a5, 6, 111) in
  let a7 = wr(a6, 7, 108) in
  let a8 = wr(a7, 8, 32) in
  let a9 = wr(a8, 9, 34) in
  let a10 = wr(a9, 10, 109) in
  let a11 = wr(a10, 11, 121) in
  let a12 = wr(a11, 12, 104) in
  let a13 = wr(a12, 13, 116) in
  let a14 = wr(a13, 14, 116) in
  let a15 = wr(a14, 15, 112) in
  let a16 = wr(a15, 16, 34) in
  let a17 = wr(a16, 17, 32) in
  let a18 = wr(a17, 18, 123) in
  let a19 = wr(a18, 19, 10) in
  let a20 = wr(a19, 20, 32) in
  let a21 = wr(a20, 21, 32) in
  let a22 = wr(a21, 22, 104) in
  let a23 = wr(a22, 23, 116) in
  let a24 = wr(a23, 24, 116) in
  let a25 = wr(a24, 25, 112) in
  let a26 = wr(a25, 26, 32) in
  let a27 = wr(a26, 27, 104) in
  let a28 = wr(a27, 28, 101) in
  let a29 = wr(a28, 29, 97) in
  let a30 = wr(a29, 30, 100) in
  let a31 = wr(a30, 31, 101) in
  let a32 = wr(a31, 32, 114) in
  let a33 = wr(a32, 33, 32) in
  let a34 = wr(a33, 34, 108) in
  let a35 = wr(a34, 35, 101) in
  let a36 = wr(a35, 36, 110) in
  let a37 = wr(a36, 37, 32) in
  let a38 = wr(a37, 38, 52) in
  let a39 = wr(a38, 39, 48) in
  let a40 = wr(a39, 40, 57) in
  let a41 = wr(a40, 41, 54) in
  let a42 = wr(a41, 42, 10) in
  let a43 = wr(a42, 43, 32) in
  let a44 = wr(a43, 44, 32) in
  let a45 = wr(a44, 45, 116) in
  let a46 = wr(a45, 46, 108) in
  let a47 = wr(a46, 47, 115) in
  let a48 = wr(a47, 48, 32) in
  let a49 = wr(a48, 49, 107) in
  let a50 = wr(a49, 50, 101) in
  let a51 = wr(a50, 51, 121) in
  let a52 = wr(a51, 52, 112) in
  let a53 = wr(a52, 53, 97) in
  let a54 = wr(a53, 54, 105) in
  let a55 = wr(a54, 55, 114) in
  let a56 = wr(a55, 56, 32) in
  let a57 = wr(a56, 57, 34) in
  let a58 = wr(a57, 58, 101) in
  let a59 = wr(a58, 59, 120) in
  let a60 = wr(a59, 60, 97) in
  let a61 = wr(a60, 61, 109) in
  let a62 = wr(a61, 62, 112) in
  let a63 = wr(a62, 63, 108) in
  let a64 = wr(a63, 64, 101) in
  let a65 = wr(a64, 65, 46) in
  let a66 = wr(a65, 66, 99) in
  let a67 = wr(a66, 67, 111) in
  let a68 = wr(a67, 68, 109) in
  let a69 = wr(a68, 69, 34) in
  let a70 = wr(a69, 70, 10) in
  let a71 = wr(a70, 71, 125) in
  let a72 = wr(a71, 72, 10) in
  a72;

fn load_t10(s:ints) -> ints =
  let a0 = wr(s, 0, 108) in
  let a1 = wr(a0, 1, 111) in
  let a2 = wr(a1, 2, 103) in
  let a3 = wr(a2, 3, 32) in
  let a4 = wr(a3, 4, 99) in
  let a5 = wr(a4, 5, 111) in
  let a6 = wr(a5, 6, 110) in
  let a7 = wr(a6, 7, 110) in
  let a8 = wr(a7, 8, 101) in
  let a9 = wr(a8, 9, 99) in
  let a10 = wr(a9, 10, 116) in
  let a11 = wr(a10, 11, 105) in
  let a12 = wr(a11, 12, 111) in
  let a13 = wr(a12, 13, 110) in
  let a14 = wr(a13, 14, 10) in
  let a15 = wr(a14, 15, 105) in
  let a16 = wr(a15, 16, 110) in
  let a17 = wr(a16, 17, 116) in
  let a18 = wr(a17, 18, 101) in
  let a19 = wr(a18, 19, 114) in
  let a20 = wr(a19, 20, 118) in
  let a21 = wr(a20, 21, 97) in
  let a22 = wr(a21, 22, 108) in
  let a23 = wr(a22, 23, 32) in
  let a24 = wr(a23, 24, 49) in
  let a25 = wr(a24, 25, 48) in
  let a26 = wr(a25, 26, 10) in
  let a27 = wr(a26, 27, 116) in
  let a28 = wr(a27, 28, 105) in
  let a29 = wr(a28, 29, 109) in
  let a30 = wr(a29, 30, 101) in
  let a31 = wr(a30, 31, 111) in
  let a32 = wr(a31, 32, 117) in
  let a33 = wr(a32, 33, 116) in
  let a34 = wr(a33, 34, 32) in
  let a35 = wr(a34, 35, 49) in
  let a36 = wr(a35, 36, 48) in
  let a37 = wr(a36, 37, 48) in
  let a38 = wr(a37, 38, 48) in
  let a39 = wr(a38, 39, 10) in
  let a40 = wr(a39, 40, 116) in
  let a41 = wr(a40, 41, 97) in
  let a42 = wr(a41, 42, 98) in
  let a43 = wr(a42, 43, 108) in
  let a44 = wr(a43, 44, 101) in
  let a45 = wr(a44, 45, 32) in
  let a46 = wr(a45, 46, 60) in
  let a47 = wr(a46, 47, 119) in
  let a48 = wr(a47, 48, 101) in
  let a49 = wr(a48, 49, 98) in
  let a50 = wr(a49, 50, 62) in
  let a51 = wr(a50, 51, 32) in
  let a52 = wr(a51, 52, 123) in
  let a53 = wr(a52, 53, 10) in
  let a54 = wr(a53, 54, 32) in
  let a55 = wr(a54, 55, 32) in
  let a56 = wr(a55, 56, 49) in
  let a57 = wr(a56, 57, 48) in
  let a58 = wr(a57, 58, 46) in
  let a59 = wr(a58, 59, 48) in
  let a60 = wr(a59, 60, 46) in
  let a61 = wr(a60, 61, 48) in
  let a62 = wr(a61, 62, 46) in
  let a63 = wr(a62, 63, 49) in
  let a64 = wr(a63, 64, 10) in
  let a65 = wr(a64, 65, 125) in
  let a66 = wr(a65, 66, 10) in
  let a67 = wr(a66, 67, 114) in
  let a68 = wr(a67, 68, 101) in
  let a69 = wr(a68, 69, 100) in
  let a70 = wr(a69, 70, 105) in
  let a71 = wr(a70, 71, 114) in
  let a72 = wr(a71, 72, 101) in
  let a73 = wr(a72, 73, 99) in
  let a74 = wr(a73, 74, 116) in
  let a75 = wr(a74, 75, 32) in
  let a76 = wr(a75, 76, 34) in
  let a77 = wr(a76, 77, 119) in
  let a78 = wr(a77, 78, 119) in
  let a79 = wr(a78, 79, 119) in
  let a80 = wr(a79, 80, 34) in
  let a81 = wr(a80, 81, 32) in
  let a82 = wr(a81, 82, 123) in
  let a83 = wr(a82, 83, 10) in
  let a84 = wr(a83, 84, 32) in
  let a85 = wr(a84, 85, 32) in
  let a86 = wr(a85, 86, 108) in
  let a87 = wr(a86, 87, 105) in
  let a88 = wr(a87, 88, 115) in
  let a89 = wr(a88, 89, 116) in
  let a90 = wr(a89, 90, 101) in
  let a91 = wr(a90, 91, 110) in
  let a92 = wr(a91, 92, 32) in
  let a93 = wr(a92, 93, 111) in
  let a94 = wr(a93, 94, 110) in
  let a95 = wr(a94, 95, 32) in
  let a96 = wr(a95, 96, 48) in
  let a97 = wr(a96, 97, 46) in
  let a98 = wr(a97, 98, 48) in
  let a99 = wr(a98, 99, 46) in
  let a100 = wr(a99, 100, 48) in
  let a101 = wr(a100, 101, 46) in
  let a102 = wr(a101, 102, 48) in
  let a103 = wr(a102, 103, 32) in
  let a104 = wr(a103, 104, 112) in
  let a105 = wr(a104, 105, 111) in
  let a106 = wr(a105, 106, 114) in
  let a107 = wr(a106, 107, 116) in
  let a108 = wr(a107, 108, 32) in
  let a109 = wr(a108, 109, 56) in
  let a110 = wr(a109, 110, 48) in
  let a111 = wr(a110, 111, 10) in
  let a112 = wr(a111, 112, 32) in
  let a113 = wr(a112, 113, 32) in
  let a114 = wr(a113, 114, 102) in
  let a115 = wr(a114, 115, 111) in
  let a116 = wr(a115, 116, 114) in
  let a117 = wr(a116, 117, 119) in
  let a118 = wr(a117, 118, 97) in
  let a119 = wr(a118, 119, 114) in
  let a120 = wr(a119, 120, 100) in
  let a121 = wr(a120, 121, 32) in
  let a122 = wr(a121, 122, 116) in
  let a123 = wr(a122, 123, 111) in
  let a124 = wr(a123, 124, 32) in
  let a125 = wr(a124, 125, 60) in
  let a126 = wr(a125, 126, 119) in
  let a127 = wr(a126, 127, 101) in
  let a128 = wr(a127, 128, 98) in
  let a129 = wr(a128, 129, 62) in
  let a130 = wr(a129, 130, 32) in
  let a131 = wr(a130, 131, 112) in
  let a132 = wr(a131, 132, 111) in
  let a133 = wr(a132, 133, 114) in
  let a134 = wr(a133, 134, 116) in
  let a135 = wr(a134, 135, 32) in
  let a136 = wr(a135, 136, 56) in
  let a137 = wr(a136, 137, 48) in
  let a138 = wr(a137, 138, 10) in
  let a139 = wr(a138, 139, 125) in
  let a140 = wr(a139, 140, 10) in
  let a141 = wr(a140, 141, 114) in
  let a142 = wr(a141, 142, 101) in
  let a143 = wr(a142, 143, 108) in
  let a144 = wr(a143, 144, 97) in
  let a145 = wr(a144, 145, 121) in
  let a146 = wr(a145, 146, 32) in
  let a147 = wr(a146, 147, 34) in
  let a148 = wr(a147, 148, 114) in
  let a149 = wr(a148, 149, 49) in
  let a150 = wr(a149, 150, 34) in
  let a151 = wr(a150, 151, 32) in
  let a152 = wr(a151, 152, 123) in
  let a153 = wr(a152, 153, 10) in
  let a154 = wr(a153, 154, 32) in
  let a155 = wr(a154, 155, 32) in
  let a156 = wr(a155, 156, 108) in
  let a157 = wr(a156, 157, 105) in
  let a158 = wr(a157, 158, 115) in
  let a159 = wr(a158, 159, 116) in
  let a160 = wr(a159, 160, 101) in
  let a161 = wr(a160, 161, 110) in
  let a162 = wr(a161, 162, 32) in
  let a163 = wr(a162, 163, 111) in
  let a164 = wr(a163, 164, 110) in
  let a165 = wr(a164, 165, 32) in
  let a166 = wr(a165, 166, 48) in
  let a167 = wr(a166, 167, 46) in
  let a168 = wr(a167, 168, 48) in
  let a169 = wr(a168, 169, 46) in
  let a170 = wr(a169, 170, 48) in
  let a171 = wr(a170, 171, 46) in
  let a172 = wr(a171, 172, 48) in
  let a173 = wr(a172, 173, 32) in
  let a174 = wr(a173, 174, 112) in
  let a175 = wr(a174, 175, 111) in
  let a176 = wr(a175, 176, 114) in
  let a177 = wr(a176, 177, 116) in
  let a178 = wr(a177, 178, 32) in
  let a179 = wr(a178, 179, 52) in
  let a180 = wr(a179, 180, 52) in
  let a181 = wr(a180, 181, 51) in
  let a182 = wr(a181, 182, 32) in
  let a183 = wr(a182, 183, 116) in
  let a184 = wr(a183, 184, 108) in
  let a185 = wr(a184, 185, 115) in
  let a186 = wr(a185, 186, 10) in
  let a187 = wr(a186, 187, 32) in
  let a188 = wr(a187, 188, 32) in
  let a189 = wr(a188, 189, 102) in
  let a190 = wr(a189, 190, 111) in
  let a191 = wr(a190, 191, 114) in
  let a192 = wr(a191, 192, 119) in
  let a193 = wr(a192, 193, 97) in
  let a194 = wr(a193, 194, 114) in
  let a195 = wr(a194, 195, 100) in
  let a196 = wr(a195, 196, 32) in
  let a197 = wr(a196, 197, 116) in
  let a198 = wr(a197, 198, 111) in
  let a199 = wr(a198, 199, 32) in
  let a200 = wr(a199, 200, 60) in
  let a201 = wr(a200, 201, 119) in
  let a202 = wr(a201, 202, 101) in
  let a203 = wr(a202, 203, 98) in
  let a204 = wr(a203, 204, 62) in
  let a205 = wr(a204, 205, 32) in
  let a206 = wr(a205, 206, 112) in
  let a207 = wr(a206, 207, 111) in
  let a208 = wr(a207, 208, 114) in
  let a209 = wr(a208, 209, 116) in
  let a210 = wr(a209, 210, 32) in
  let a211 = wr(a210, 211, 56) in
  let a212 = wr(a211, 212, 52) in
  let a213 = wr(a212, 213, 52) in
  let a214 = wr(a213, 214, 51) in
  let a215 = wr(a214, 215, 10) in
  let a216 = wr(a215, 216, 125) in
  let a217 = wr(a216, 217, 10) in
  let a218 = wr(a217, 218, 112) in
  let a219 = wr(a218, 219, 114) in
  let a220 = wr(a219, 220, 111) in
  let a221 = wr(a220, 221, 116) in
  let a222 = wr(a221, 222, 111) in
  let a223 = wr(a222, 223, 99) in
  let a224 = wr(a223, 224, 111) in
  let a225 = wr(a224, 225, 108) in
  let a226 = wr(a225, 226, 32) in
  let a227 = wr(a226, 227, 34) in
  let a228 = wr(a227, 228, 112) in
  let a229 = wr(a228, 229, 49) in
  let a230 = wr(a229, 230, 34) in
  let a231 = wr(a230, 231, 32) in
  let a232 = wr(a231, 232, 123) in
  let a233 = wr(a232, 233, 10) in
  let a234 = wr(a233, 234, 32) in
  let a235 = wr(a234, 235, 32) in
  let a236 = wr(a235, 236, 104) in
  let a237 = wr(a236, 237, 116) in
  let a238 = wr(a237, 238, 116) in
  let a239 = wr(a238, 239, 112) in
  let a240 = wr(a239, 240, 10) in
  let a241 = wr(a240, 241, 32) in
  let a242 = wr(a241, 242, 32) in
  let a243 = wr(a242, 243, 116) in
  let a244 = wr(a243, 244, 108) in
  let a245 = wr(a244, 245, 115) in
  let a246 = wr(a245, 246, 10) in
  let a247 = wr(a246, 247, 125) in
  let a248 = wr(a247, 248, 10) in
  a248;

fn load_t11(s:ints) -> ints =
  let a0 = wr(s, 0, 35) in
  let a1 = wr(a0, 1, 32) in
  let a2 = wr(a1, 2, 116) in
  let a3 = wr(a2, 3, 111) in
  let a4 = wr(a3, 4, 112) in
  let a5 = wr(a4, 5, 32) in
  let a6 = wr(a5, 6, 99) in
  let a7 = wr(a6, 7, 111) in
  let a8 = wr(a7, 8, 109) in
  let a9 = wr(a8, 9, 109) in
  let a10 = wr(a9, 10, 101) in
  let a11 = wr(a10, 11, 110) in
  let a12 = wr(a11, 12, 116) in
  let a13 = wr(a12, 13, 10) in
  let a14 = wr(a13, 14, 108) in
  let a15 = wr(a14, 15, 111) in
  let a16 = wr(a15, 16, 103) in
  let a17 = wr(a16, 17, 32) in
  let a18 = wr(a17, 18, 97) in
  let a19 = wr(a18, 19, 108) in
  let a20 = wr(a19, 20, 108) in
  let a21 = wr(a20, 21, 10) in
  let a22 = wr(a21, 22, 35) in
  let a23 = wr(a22, 23, 32) in
  let a24 = wr(a23, 24, 109) in
  let a25 = wr(a24, 25, 105) in
  let a26 = wr(a25, 26, 100) in
  let a27 = wr(a26, 27, 10) in
  let a28 = wr(a27, 28, 105) in
  let a29 = wr(a28, 29, 110) in
  let a30 = wr(a29, 30, 116) in
  let a31 = wr(a30, 31, 101) in
  let a32 = wr(a31, 32, 114) in
  let a33 = wr(a32, 33, 118) in
  let a34 = wr(a33, 34, 97) in
  let a35 = wr(a34, 35, 108) in
  let a36 = wr(a35, 36, 32) in
  let a37 = wr(a36, 37, 49) in
  let a38 = wr(a37, 38, 48) in
  let a39 = wr(a38, 39, 10) in
  let a40 = wr(a39, 40, 116) in
  let a41 = wr(a40, 41, 97) in
  let a42 = wr(a41, 42, 98) in
  let a43 = wr(a42, 43, 108) in
  let a44 = wr(a43, 44, 101) in
  let a45 = wr(a44, 45, 32) in
  let a46 = wr(a45, 46, 60) in
  let a47 = wr(a46, 47, 119) in
  let a48 = wr(a47, 48, 62) in
  let a49 = wr(a48, 49, 32) in
  let a50 = wr(a49, 50, 123) in
  let a51 = wr(a50, 51, 10) in
  let a52 = wr(a51, 52, 32) in
  let a53 = wr(a52, 53, 32) in
  let a54 = wr(a53, 54, 35) in
  let a55 = wr(a54, 55, 32) in
  let a56 = wr(a55, 56, 105) in
  let a57 = wr(a56, 57, 110) in
  let a58 = wr(a57, 58, 115) in
  let a59 = wr(a58, 59, 105) in
  let a60 = wr(a59, 60, 100) in
  let a61 = wr(a60, 61, 101) in
  let a62 = wr(a61, 62, 10) in
  let a63 = wr(a62, 63, 32) in
  let a64 = wr(a63, 64, 32) in
  let a65 = wr(a64, 65, 49) in
  let a66 = wr(a65, 66, 48) in
  let a67 = wr(a66, 67, 46) in
  let a68 = wr(a67, 68, 48) in
  let a69 = wr(a68, 69, 46) in
  let a70 = wr(a69, 70, 48) in
  let a71 = wr(a70, 71, 46) in
  let a72 = wr(a71, 72, 49) in
  let a73 = wr(a72, 73, 10) in
  let a74 = wr(a73, 74, 125) in
  let a75 = wr(a74, 75, 10) in
  a75;

fn load_t12(s:ints) -> ints =
  let a0 = wr(s, 0, 108) in
  let a1 = wr(a0, 1, 111) in
  let a2 = wr(a1, 2, 103) in
  let a3 = wr(a2, 3, 32) in
  let a4 = wr(a3, 4, 99) in
  let a5 = wr(a4, 5, 111) in
  let a6 = wr(a5, 6, 110) in
  let a7 = wr(a6, 7, 110) in
  let a8 = wr(a7, 8, 101) in
  let a9 = wr(a8, 9, 99) in
  let a10 = wr(a9, 10, 116) in
  let a11 = wr(a10, 11, 105) in
  let a12 = wr(a11, 12, 111) in
  let a13 = wr(a12, 13, 110) in
  let a14 = wr(a13, 14, 13) in
  let a15 = wr(a14, 15, 10) in
  let a16 = wr(a15, 16, 105) in
  let a17 = wr(a16, 17, 110) in
  let a18 = wr(a17, 18, 116) in
  let a19 = wr(a18, 19, 101) in
  let a20 = wr(a19, 20, 114) in
  let a21 = wr(a20, 21, 118) in
  let a22 = wr(a21, 22, 97) in
  let a23 = wr(a22, 23, 108) in
  let a24 = wr(a23, 24, 32) in
  let a25 = wr(a24, 25, 49) in
  let a26 = wr(a25, 26, 48) in
  let a27 = wr(a26, 27, 13) in
  let a28 = wr(a27, 28, 10) in
  let a29 = wr(a28, 29, 116) in
  let a30 = wr(a29, 30, 97) in
  let a31 = wr(a30, 31, 98) in
  let a32 = wr(a31, 32, 108) in
  let a33 = wr(a32, 33, 101) in
  let a34 = wr(a33, 34, 32) in
  let a35 = wr(a34, 35, 60) in
  let a36 = wr(a35, 36, 119) in
  let a37 = wr(a36, 37, 62) in
  let a38 = wr(a37, 38, 32) in
  let a39 = wr(a38, 39, 123) in
  let a40 = wr(a39, 40, 13) in
  let a41 = wr(a40, 41, 10) in
  let a42 = wr(a41, 42, 32) in
  let a43 = wr(a42, 43, 32) in
  let a44 = wr(a43, 44, 49) in
  let a45 = wr(a44, 45, 48) in
  let a46 = wr(a45, 46, 46) in
  let a47 = wr(a46, 47, 48) in
  let a48 = wr(a47, 48, 46) in
  let a49 = wr(a48, 49, 48) in
  let a50 = wr(a49, 50, 46) in
  let a51 = wr(a50, 51, 49) in
  let a52 = wr(a51, 52, 13) in
  let a53 = wr(a52, 53, 10) in
  let a54 = wr(a53, 54, 125) in
  let a55 = wr(a54, 55, 13) in
  let a56 = wr(a55, 56, 10) in
  a56;

fn load_t13(s:ints) -> ints =
  let a0 = wr(s, 0, 108) in
  let a1 = wr(a0, 1, 111) in
  let a2 = wr(a1, 2, 103) in
  let a3 = wr(a2, 3, 32) in
  let a4 = wr(a3, 4, 99) in
  let a5 = wr(a4, 5, 111) in
  let a6 = wr(a5, 6, 110) in
  let a7 = wr(a6, 7, 110) in
  let a8 = wr(a7, 8, 101) in
  let a9 = wr(a8, 9, 99) in
  let a10 = wr(a9, 10, 116) in
  let a11 = wr(a10, 11, 105) in
  let a12 = wr(a11, 12, 111) in
  let a13 = wr(a12, 13, 110) in
  let a14 = wr(a13, 14, 32) in
  let a15 = wr(a14, 15, 35) in
  let a16 = wr(a15, 16, 32) in
  let a17 = wr(a16, 17, 105) in
  let a18 = wr(a17, 18, 110) in
  let a19 = wr(a18, 19, 108) in
  let a20 = wr(a19, 20, 105) in
  let a21 = wr(a20, 21, 110) in
  let a22 = wr(a21, 22, 101) in
  let a23 = wr(a22, 23, 10) in
  let a24 = wr(a23, 24, 105) in
  let a25 = wr(a24, 25, 110) in
  let a26 = wr(a25, 26, 116) in
  let a27 = wr(a26, 27, 101) in
  let a28 = wr(a27, 28, 114) in
  let a29 = wr(a28, 29, 118) in
  let a30 = wr(a29, 30, 97) in
  let a31 = wr(a30, 31, 108) in
  let a32 = wr(a31, 32, 32) in
  let a33 = wr(a32, 33, 49) in
  let a34 = wr(a33, 34, 48) in
  let a35 = wr(a34, 35, 32) in
  let a36 = wr(a35, 36, 35) in
  let a37 = wr(a36, 37, 32) in
  let a38 = wr(a37, 38, 115) in
  let a39 = wr(a38, 39, 101) in
  let a40 = wr(a39, 40, 99) in
  let a41 = wr(a40, 41, 10) in
  a41;

fn load_t14(s:ints) -> ints =
  let a0 = wr(s, 0, 10) in
  let a1 = wr(a0, 1, 10) in
  let a2 = wr(a1, 2, 108) in
  let a3 = wr(a2, 3, 111) in
  let a4 = wr(a3, 4, 103) in
  let a5 = wr(a4, 5, 32) in
  let a6 = wr(a5, 6, 99) in
  let a7 = wr(a6, 7, 111) in
  let a8 = wr(a7, 8, 110) in
  let a9 = wr(a8, 9, 110) in
  let a10 = wr(a9, 10, 101) in
  let a11 = wr(a10, 11, 99) in
  let a12 = wr(a11, 12, 116) in
  let a13 = wr(a12, 13, 105) in
  let a14 = wr(a13, 14, 111) in
  let a15 = wr(a14, 15, 110) in
  let a16 = wr(a15, 16, 10) in
  let a17 = wr(a16, 17, 10) in
  let a18 = wr(a17, 18, 10) in
  let a19 = wr(a18, 19, 105) in
  let a20 = wr(a19, 20, 110) in
  let a21 = wr(a20, 21, 116) in
  let a22 = wr(a21, 22, 101) in
  let a23 = wr(a22, 23, 114) in
  let a24 = wr(a23, 24, 118) in
  let a25 = wr(a24, 25, 97) in
  let a26 = wr(a25, 26, 108) in
  let a27 = wr(a26, 27, 32) in
  let a28 = wr(a27, 28, 49) in
  let a29 = wr(a28, 29, 48) in
  let a30 = wr(a29, 30, 10) in
  let a31 = wr(a30, 31, 10) in
  a31;

fn load_t15(s:ints) -> ints =
  let a0 = wr(s, 0, 108) in
  let a1 = wr(a0, 1, 111) in
  let a2 = wr(a1, 2, 103) in
  let a3 = wr(a2, 3, 32) in
  let a4 = wr(a3, 4, 99) in
  let a5 = wr(a4, 5, 111) in
  let a6 = wr(a5, 6, 110) in
  let a7 = wr(a6, 7, 110) in
  let a8 = wr(a7, 8, 101) in
  let a9 = wr(a8, 9, 99) in
  let a10 = wr(a9, 10, 116) in
  let a11 = wr(a10, 11, 105) in
  let a12 = wr(a11, 12, 111) in
  let a13 = wr(a12, 13, 110) in
  let a14 = wr(a13, 14, 10) in
  let a15 = wr(a14, 15, 105) in
  let a16 = wr(a15, 16, 110) in
  let a17 = wr(a16, 17, 116) in
  let a18 = wr(a17, 18, 101) in
  let a19 = wr(a18, 19, 114) in
  let a20 = wr(a19, 20, 118) in
  let a21 = wr(a20, 21, 97) in
  let a22 = wr(a21, 22, 108) in
  let a23 = wr(a22, 23, 32) in
  let a24 = wr(a23, 24, 49) in
  let a25 = wr(a24, 25, 48) in
  let a26 = wr(a25, 26, 10) in
  let a27 = wr(a26, 27, 116) in
  let a28 = wr(a27, 28, 105) in
  let a29 = wr(a28, 29, 109) in
  let a30 = wr(a29, 30, 101) in
  let a31 = wr(a30, 31, 111) in
  let a32 = wr(a31, 32, 117) in
  let a33 = wr(a32, 33, 116) in
  let a34 = wr(a33, 34, 32) in
  let a35 = wr(a34, 35, 53) in
  let a36 = wr(a35, 36, 48) in
  let a37 = wr(a36, 37, 48) in
  a37;

fn load_t16(s:ints) -> ints =
  let a0 = wr(s, 0, 116) in
  let a1 = wr(a0, 1, 97) in
  let a2 = wr(a1, 2, 98) in
  let a3 = wr(a2, 3, 108) in
  let a4 = wr(a3, 4, 101) in
  let a5 = wr(a4, 5, 32) in
  let a6 = wr(a5, 6, 60) in
  let a7 = wr(a6, 7, 119) in
  let a8 = wr(a7, 8, 62) in
  let a9 = wr(a8, 9, 32) in
  let a10 = wr(a9, 10, 123) in
  let a11 = wr(a10, 11, 32) in
  let a12 = wr(a11, 12, 49) in
  let a13 = wr(a12, 13, 48) in
  let a14 = wr(a13, 14, 46) in
  let a15 = wr(a14, 15, 48) in
  let a16 = wr(a15, 16, 46) in
  let a17 = wr(a16, 17, 48) in
  let a18 = wr(a17, 18, 46) in
  let a19 = wr(a18, 19, 49) in
  let a20 = wr(a19, 20, 32) in
  let a21 = wr(a20, 21, 125) in
  let a22 = wr(a21, 22, 10) in
  a22;

fn load_t17(s:ints) -> ints =
  let a0 = wr(s, 0, 116) in
  let a1 = wr(a0, 1, 97) in
  let a2 = wr(a1, 2, 98) in
  let a3 = wr(a2, 3, 108) in
  let a4 = wr(a3, 4, 101) in
  let a5 = wr(a4, 5, 32) in
  let a6 = wr(a5, 6, 60) in
  let a7 = wr(a6, 7, 97) in
  let a8 = wr(a7, 8, 62) in
  let a9 = wr(a8, 9, 32) in
  let a10 = wr(a9, 10, 123) in
  let a11 = wr(a10, 11, 10) in
  let a12 = wr(a11, 12, 32) in
  let a13 = wr(a12, 13, 32) in
  let a14 = wr(a13, 14, 49) in
  let a15 = wr(a14, 15, 48) in
  let a16 = wr(a15, 16, 46) in
  let a17 = wr(a16, 17, 48) in
  let a18 = wr(a17, 18, 46) in
  let a19 = wr(a18, 19, 48) in
  let a20 = wr(a19, 20, 46) in
  let a21 = wr(a20, 21, 49) in
  let a22 = wr(a21, 22, 10) in
  let a23 = wr(a22, 23, 125) in
  let a24 = wr(a23, 24, 10) in
  let a25 = wr(a24, 25, 116) in
  let a26 = wr(a25, 26, 97) in
  let a27 = wr(a26, 27, 98) in
  let a28 = wr(a27, 28, 108) in
  let a29 = wr(a28, 29, 101) in
  let a30 = wr(a29, 30, 32) in
  let a31 = wr(a30, 31, 60) in
  let a32 = wr(a31, 32, 98) in
  let a33 = wr(a32, 33, 62) in
  let a34 = wr(a33, 34, 32) in
  let a35 = wr(a34, 35, 123) in
  let a36 = wr(a35, 36, 10) in
  let a37 = wr(a36, 37, 32) in
  let a38 = wr(a37, 38, 32) in
  let a39 = wr(a38, 39, 49) in
  let a40 = wr(a39, 40, 48) in
  let a41 = wr(a40, 41, 46) in
  let a42 = wr(a41, 42, 48) in
  let a43 = wr(a42, 43, 46) in
  let a44 = wr(a43, 44, 48) in
  let a45 = wr(a44, 45, 46) in
  let a46 = wr(a45, 46, 50) in
  let a47 = wr(a46, 47, 10) in
  let a48 = wr(a47, 48, 125) in
  let a49 = wr(a48, 49, 10) in
  a49;

fn load_t18(s:ints) -> ints =
  let a0 = wr(s, 0, 114) in
  let a1 = wr(a0, 1, 101) in
  let a2 = wr(a1, 2, 100) in
  let a3 = wr(a2, 3, 105) in
  let a4 = wr(a3, 4, 114) in
  let a5 = wr(a4, 5, 101) in
  let a6 = wr(a5, 6, 99) in
  let a7 = wr(a6, 7, 116) in
  let a8 = wr(a7, 8, 32) in
  let a9 = wr(a8, 9, 34) in
  let a10 = wr(a9, 10, 114) in
  let a11 = wr(a10, 11, 49) in
  let a12 = wr(a11, 12, 34) in
  let a13 = wr(a12, 13, 32) in
  let a14 = wr(a13, 14, 123) in
  let a15 = wr(a14, 15, 10) in
  let a16 = wr(a15, 16, 32) in
  let a17 = wr(a16, 17, 32) in
  let a18 = wr(a17, 18, 108) in
  let a19 = wr(a18, 19, 105) in
  let a20 = wr(a19, 20, 115) in
  let a21 = wr(a20, 21, 116) in
  let a22 = wr(a21, 22, 101) in
  let a23 = wr(a22, 23, 110) in
  let a24 = wr(a23, 24, 32) in
  let a25 = wr(a24, 25, 111) in
  let a26 = wr(a25, 26, 110) in
  let a27 = wr(a26, 27, 32) in
  let a28 = wr(a27, 28, 48) in
  let a29 = wr(a28, 29, 46) in
  let a30 = wr(a29, 30, 48) in
  let a31 = wr(a30, 31, 46) in
  let a32 = wr(a31, 32, 48) in
  let a33 = wr(a32, 33, 46) in
  let a34 = wr(a33, 34, 48) in
  let a35 = wr(a34, 35, 32) in
  let a36 = wr(a35, 36, 112) in
  let a37 = wr(a36, 37, 111) in
  let a38 = wr(a37, 38, 114) in
  let a39 = wr(a38, 39, 116) in
  let a40 = wr(a39, 40, 32) in
  let a41 = wr(a40, 41, 56) in
  let a42 = wr(a41, 42, 48) in
  let a43 = wr(a42, 43, 10) in
  let a44 = wr(a43, 44, 32) in
  let a45 = wr(a44, 45, 32) in
  let a46 = wr(a45, 46, 102) in
  let a47 = wr(a46, 47, 111) in
  let a48 = wr(a47, 48, 114) in
  let a49 = wr(a48, 49, 119) in
  let a50 = wr(a49, 50, 97) in
  let a51 = wr(a50, 51, 114) in
  let a52 = wr(a51, 52, 100) in
  let a53 = wr(a52, 53, 32) in
  let a54 = wr(a53, 54, 116) in
  let a55 = wr(a54, 55, 111) in
  let a56 = wr(a55, 56, 32) in
  let a57 = wr(a56, 57, 60) in
  let a58 = wr(a57, 58, 97) in
  let a59 = wr(a58, 59, 62) in
  let a60 = wr(a59, 60, 32) in
  let a61 = wr(a60, 61, 112) in
  let a62 = wr(a61, 62, 111) in
  let a63 = wr(a62, 63, 114) in
  let a64 = wr(a63, 64, 116) in
  let a65 = wr(a64, 65, 32) in
  let a66 = wr(a65, 66, 56) in
  let a67 = wr(a66, 67, 48) in
  let a68 = wr(a67, 68, 10) in
  let a69 = wr(a68, 69, 125) in
  let a70 = wr(a69, 70, 10) in
  let a71 = wr(a70, 71, 114) in
  let a72 = wr(a71, 72, 101) in
  let a73 = wr(a72, 73, 100) in
  let a74 = wr(a73, 74, 105) in
  let a75 = wr(a74, 75, 114) in
  let a76 = wr(a75, 76, 101) in
  let a77 = wr(a76, 77, 99) in
  let a78 = wr(a77, 78, 116) in
  let a79 = wr(a78, 79, 32) in
  let a80 = wr(a79, 80, 34) in
  let a81 = wr(a80, 81, 114) in
  let a82 = wr(a81, 82, 50) in
  let a83 = wr(a82, 83, 34) in
  let a84 = wr(a83, 84, 32) in
  let a85 = wr(a84, 85, 123) in
  let a86 = wr(a85, 86, 10) in
  let a87 = wr(a86, 87, 32) in
  let a88 = wr(a87, 88, 32) in
  let a89 = wr(a88, 89, 108) in
  let a90 = wr(a89, 90, 105) in
  let a91 = wr(a90, 91, 115) in
  let a92 = wr(a91, 92, 116) in
  let a93 = wr(a92, 93, 101) in
  let a94 = wr(a93, 94, 110) in
  let a95 = wr(a94, 95, 32) in
  let a96 = wr(a95, 96, 111) in
  let a97 = wr(a96, 97, 110) in
  let a98 = wr(a97, 98, 32) in
  let a99 = wr(a98, 99, 48) in
  let a100 = wr(a99, 100, 46) in
  let a101 = wr(a100, 101, 48) in
  let a102 = wr(a101, 102, 46) in
  let a103 = wr(a102, 103, 48) in
  let a104 = wr(a103, 104, 46) in
  let a105 = wr(a104, 105, 48) in
  let a106 = wr(a105, 106, 32) in
  let a107 = wr(a106, 107, 112) in
  let a108 = wr(a107, 108, 111) in
  let a109 = wr(a108, 109, 114) in
  let a110 = wr(a109, 110, 116) in
  let a111 = wr(a110, 111, 32) in
  let a112 = wr(a111, 112, 56) in
  let a113 = wr(a112, 113, 49) in
  let a114 = wr(a113, 114, 10) in
  let a115 = wr(a114, 115, 32) in
  let a116 = wr(a115, 116, 32) in
  let a117 = wr(a116, 117, 102) in
  let a118 = wr(a117, 118, 111) in
  let a119 = wr(a118, 119, 114) in
  let a120 = wr(a119, 120, 119) in
  let a121 = wr(a120, 121, 97) in
  let a122 = wr(a121, 122, 114) in
  let a123 = wr(a122, 123, 100) in
  let a124 = wr(a123, 124, 32) in
  let a125 = wr(a124, 125, 116) in
  let a126 = wr(a125, 126, 111) in
  let a127 = wr(a126, 127, 32) in
  let a128 = wr(a127, 128, 60) in
  let a129 = wr(a128, 129, 98) in
  let a130 = wr(a129, 130, 62) in
  let a131 = wr(a130, 131, 32) in
  let a132 = wr(a131, 132, 112) in
  let a133 = wr(a132, 133, 111) in
  let a134 = wr(a133, 134, 114) in
  let a135 = wr(a134, 135, 116) in
  let a136 = wr(a135, 136, 32) in
  let a137 = wr(a136, 137, 56) in
  let a138 = wr(a137, 138, 49) in
  let a139 = wr(a138, 139, 10) in
  let a140 = wr(a139, 140, 125) in
  let a141 = wr(a140, 141, 10) in
  a141;

fn load_t19(s:ints) -> ints =
  let a0 = wr(s, 0, 114) in
  let a1 = wr(a0, 1, 101) in
  let a2 = wr(a1, 2, 108) in
  let a3 = wr(a2, 3, 97) in
  let a4 = wr(a3, 4, 121) in
  let a5 = wr(a4, 5, 32) in
  let a6 = wr(a5, 6, 34) in
  let a7 = wr(a6, 7, 120) in
  let a8 = wr(a7, 8, 49) in
  let a9 = wr(a8, 9, 34) in
  let a10 = wr(a9, 10, 32) in
  let a11 = wr(a10, 11, 123) in
  let a12 = wr(a11, 12, 10) in
  let a13 = wr(a12, 13, 32) in
  let a14 = wr(a13, 14, 32) in
  let a15 = wr(a14, 15, 108) in
  let a16 = wr(a15, 16, 105) in
  let a17 = wr(a16, 17, 115) in
  let a18 = wr(a17, 18, 116) in
  let a19 = wr(a18, 19, 101) in
  let a20 = wr(a19, 20, 110) in
  let a21 = wr(a20, 21, 32) in
  let a22 = wr(a21, 22, 111) in
  let a23 = wr(a22, 23, 110) in
  let a24 = wr(a23, 24, 32) in
  let a25 = wr(a24, 25, 48) in
  let a26 = wr(a25, 26, 46) in
  let a27 = wr(a26, 27, 48) in
  let a28 = wr(a27, 28, 46) in
  let a29 = wr(a28, 29, 48) in
  let a30 = wr(a29, 30, 46) in
  let a31 = wr(a30, 31, 48) in
  let a32 = wr(a31, 32, 32) in
  let a33 = wr(a32, 33, 112) in
  let a34 = wr(a33, 34, 111) in
  let a35 = wr(a34, 35, 114) in
  let a36 = wr(a35, 36, 116) in
  let a37 = wr(a36, 37, 32) in
  let a38 = wr(a37, 38, 56) in
  let a39 = wr(a38, 39, 48) in
  let a40 = wr(a39, 40, 56) in
  let a41 = wr(a40, 41, 48) in
  let a42 = wr(a41, 42, 10) in
  let a43 = wr(a42, 43, 32) in
  let a44 = wr(a43, 44, 32) in
  let a45 = wr(a44, 45, 102) in
  let a46 = wr(a45, 46, 111) in
  let a47 = wr(a46, 47, 114) in
  let a48 = wr(a47, 48, 119) in
  let a49 = wr(a48, 49, 97) in
  let a50 = wr(a49, 50, 114) in
  let a51 = wr(a50, 51, 100) in
  let a52 = wr(a51, 52, 32) in
  let a53 = wr(a52, 53, 116) in
  let a54 = wr(a53, 54, 111) in
  let a55 = wr(a54, 55, 32) in
  let a56 = wr(a55, 56, 60) in
  let a57 = wr(a56, 57, 97) in
  let a58 = wr(a57, 58, 62) in
  let a59 = wr(a58, 59, 32) in
  let a60 = wr(a59, 60, 112) in
  let a61 = wr(a60, 61, 111) in
  let a62 = wr(a61, 62, 114) in
  let a63 = wr(a62, 63, 116) in
  let a64 = wr(a63, 64, 32) in
  let a65 = wr(a64, 65, 56) in
  let a66 = wr(a65, 66, 48) in
  let a67 = wr(a66, 67, 10) in
  let a68 = wr(a67, 68, 125) in
  let a69 = wr(a68, 69, 10) in
  let a70 = wr(a69, 70, 114) in
  let a71 = wr(a70, 71, 101) in
  let a72 = wr(a71, 72, 108) in
  let a73 = wr(a72, 73, 97) in
  let a74 = wr(a73, 74, 121) in
  let a75 = wr(a74, 75, 32) in
  let a76 = wr(a75, 76, 34) in
  let a77 = wr(a76, 77, 120) in
  let a78 = wr(a77, 78, 50) in
  let a79 = wr(a78, 79, 34) in
  let a80 = wr(a79, 80, 32) in
  let a81 = wr(a80, 81, 123) in
  let a82 = wr(a81, 82, 10) in
  let a83 = wr(a82, 83, 32) in
  let a84 = wr(a83, 84, 32) in
  let a85 = wr(a84, 85, 108) in
  let a86 = wr(a85, 86, 105) in
  let a87 = wr(a86, 87, 115) in
  let a88 = wr(a87, 88, 116) in
  let a89 = wr(a88, 89, 101) in
  let a90 = wr(a89, 90, 110) in
  let a91 = wr(a90, 91, 32) in
  let a92 = wr(a91, 92, 111) in
  let a93 = wr(a92, 93, 110) in
  let a94 = wr(a93, 94, 32) in
  let a95 = wr(a94, 95, 48) in
  let a96 = wr(a95, 96, 46) in
  let a97 = wr(a96, 97, 48) in
  let a98 = wr(a97, 98, 46) in
  let a99 = wr(a98, 99, 48) in
  let a100 = wr(a99, 100, 46) in
  let a101 = wr(a100, 101, 48) in
  let a102 = wr(a101, 102, 32) in
  let a103 = wr(a102, 103, 112) in
  let a104 = wr(a103, 104, 111) in
  let a105 = wr(a104, 105, 114) in
  let a106 = wr(a105, 106, 116) in
  let a107 = wr(a106, 107, 32) in
  let a108 = wr(a107, 108, 56) in
  let a109 = wr(a108, 109, 48) in
  let a110 = wr(a109, 110, 56) in
  let a111 = wr(a110, 111, 49) in
  let a112 = wr(a111, 112, 10) in
  let a113 = wr(a112, 113, 32) in
  let a114 = wr(a113, 114, 32) in
  let a115 = wr(a114, 115, 102) in
  let a116 = wr(a115, 116, 111) in
  let a117 = wr(a116, 117, 114) in
  let a118 = wr(a117, 118, 119) in
  let a119 = wr(a118, 119, 97) in
  let a120 = wr(a119, 120, 114) in
  let a121 = wr(a120, 121, 100) in
  let a122 = wr(a121, 122, 32) in
  let a123 = wr(a122, 123, 116) in
  let a124 = wr(a123, 124, 111) in
  let a125 = wr(a124, 125, 32) in
  let a126 = wr(a125, 126, 60) in
  let a127 = wr(a126, 127, 98) in
  let a128 = wr(a127, 128, 62) in
  let a129 = wr(a128, 129, 32) in
  let a130 = wr(a129, 130, 112) in
  let a131 = wr(a130, 131, 111) in
  let a132 = wr(a131, 132, 114) in
  let a133 = wr(a132, 133, 116) in
  let a134 = wr(a133, 134, 32) in
  let a135 = wr(a134, 135, 56) in
  let a136 = wr(a135, 136, 49) in
  let a137 = wr(a136, 137, 10) in
  let a138 = wr(a137, 138, 125) in
  let a139 = wr(a138, 139, 10) in
  a139;

fn load_t20(s:ints) -> ints =
  let a0 = wr(s, 0, 112) in
  let a1 = wr(a0, 1, 114) in
  let a2 = wr(a1, 2, 111) in
  let a3 = wr(a2, 3, 116) in
  let a4 = wr(a3, 4, 111) in
  let a5 = wr(a4, 5, 99) in
  let a6 = wr(a5, 6, 111) in
  let a7 = wr(a6, 7, 108) in
  let a8 = wr(a7, 8, 32) in
  let a9 = wr(a8, 9, 34) in
  let a10 = wr(a9, 10, 112) in
  let a11 = wr(a10, 11, 49) in
  let a12 = wr(a11, 12, 34) in
  let a13 = wr(a12, 13, 32) in
  let a14 = wr(a13, 14, 123) in
  let a15 = wr(a14, 15, 10) in
  let a16 = wr(a15, 16, 32) in
  let a17 = wr(a16, 17, 32) in
  let a18 = wr(a17, 18, 104) in
  let a19 = wr(a18, 19, 116) in
  let a20 = wr(a19, 20, 116) in
  let a21 = wr(a20, 21, 112) in
  let a22 = wr(a21, 22, 10) in
  let a23 = wr(a22, 23, 125) in
  let a24 = wr(a23, 24, 10) in
  let a25 = wr(a24, 25, 112) in
  let a26 = wr(a25, 26, 114) in
  let a27 = wr(a26, 27, 111) in
  let a28 = wr(a27, 28, 116) in
  let a29 = wr(a28, 29, 111) in
  let a30 = wr(a29, 30, 99) in
  let a31 = wr(a30, 31, 111) in
  let a32 = wr(a31, 32, 108) in
  let a33 = wr(a32, 33, 32) in
  let a34 = wr(a33, 34, 34) in
  let a35 = wr(a34, 35, 112) in
  let a36 = wr(a35, 36, 50) in
  let a37 = wr(a36, 37, 34) in
  let a38 = wr(a37, 38, 32) in
  let a39 = wr(a38, 39, 123) in
  let a40 = wr(a39, 40, 10) in
  let a41 = wr(a40, 41, 32) in
  let a42 = wr(a41, 42, 32) in
  let a43 = wr(a42, 43, 116) in
  let a44 = wr(a43, 44, 108) in
  let a45 = wr(a44, 45, 115) in
  let a46 = wr(a45, 46, 10) in
  let a47 = wr(a46, 47, 125) in
  let a48 = wr(a47, 48, 10) in
  a48;

fn load_t21(s:ints) -> ints =
  let a0 = wr(s, 0, 104) in
  let a1 = wr(a0, 1, 116) in
  let a2 = wr(a1, 2, 116) in
  let a3 = wr(a2, 3, 112) in
  let a4 = wr(a3, 4, 32) in
  let a5 = wr(a4, 5, 123) in
  let a6 = wr(a5, 6, 10) in
  let a7 = wr(a6, 7, 32) in
  let a8 = wr(a7, 8, 32) in
  let a9 = wr(a8, 9, 109) in
  let a10 = wr(a9, 10, 97) in
  let a11 = wr(a10, 11, 116) in
  let a12 = wr(a11, 12, 99) in
  let a13 = wr(a12, 13, 104) in
  let a14 = wr(a13, 14, 32) in
  let a15 = wr(a14, 15, 114) in
  let a16 = wr(a15, 16, 101) in
  let a17 = wr(a16, 17, 113) in
  let a18 = wr(a17, 18, 117) in
  let a19 = wr(a18, 19, 101) in
  let a20 = wr(a19, 20, 115) in
  let a21 = wr(a20, 21, 116) in
  let a22 = wr(a21, 22, 32) in
  let a23 = wr(a22, 23, 104) in
  let a24 = wr(a23, 24, 101) in
  let a25 = wr(a24, 25, 97) in
  let a26 = wr(a25, 26, 100) in
  let a27 = wr(a26, 27, 101) in
  let a28 = wr(a27, 28, 114) in
  let a29 = wr(a28, 29, 32) in
  let a30 = wr(a29, 30, 115) in
  let a31 = wr(a30, 31, 101) in
  let a32 = wr(a31, 32, 116) in
  let a33 = wr(a32, 33, 32) in
  let a34 = wr(a33, 34, 34) in
  let a35 = wr(a34, 35, 88) in
  let a36 = wr(a35, 36, 45) in
  let a37 = wr(a36, 37, 84) in
  let a38 = wr(a37, 38, 101) in
  let a39 = wr(a38, 39, 115) in
  let a40 = wr(a39, 40, 116) in
  let a41 = wr(a40, 41, 34) in
  let a42 = wr(a41, 42, 32) in
  let a43 = wr(a42, 43, 118) in
  let a44 = wr(a43, 44, 97) in
  let a45 = wr(a44, 45, 108) in
  let a46 = wr(a45, 46, 117) in
  let a47 = wr(a46, 47, 101) in
  let a48 = wr(a47, 48, 32) in
  let a49 = wr(a48, 49, 34) in
  let a50 = wr(a49, 50, 49) in
  let a51 = wr(a50, 51, 34) in
  let a52 = wr(a51, 52, 10) in
  let a53 = wr(a52, 53, 125) in
  let a54 = wr(a53, 54, 10) in
  a54;

fn load_t22(s:ints) -> ints =
  let a0 = wr(s, 0, 116) in
  let a1 = wr(a0, 1, 108) in
  let a2 = wr(a1, 2, 115) in
  let a3 = wr(a2, 3, 32) in
  let a4 = wr(a3, 4, 123) in
  let a5 = wr(a4, 5, 10) in
  let a6 = wr(a5, 6, 32) in
  let a7 = wr(a6, 7, 32) in
  let a8 = wr(a7, 8, 110) in
  let a9 = wr(a8, 9, 111) in
  let a10 = wr(a9, 10, 32) in
  let a11 = wr(a10, 11, 116) in
  let a12 = wr(a11, 12, 108) in
  let a13 = wr(a12, 13, 115) in
  let a14 = wr(a13, 14, 118) in
  let a15 = wr(a14, 15, 49) in
  let a16 = wr(a15, 16, 46) in
  let a17 = wr(a16, 17, 48) in
  let a18 = wr(a17, 18, 10) in
  let a19 = wr(a18, 19, 125) in
  let a20 = wr(a19, 20, 10) in
  a20;

fn load_t23(s:ints) -> ints =
  let a0 = wr(s, 0, 108) in
  let a1 = wr(a0, 1, 105) in
  let a2 = wr(a1, 2, 115) in
  let a3 = wr(a2, 3, 116) in
  let a4 = wr(a3, 4, 101) in
  let a5 = wr(a4, 5, 110) in
  let a6 = wr(a5, 6, 32) in
  let a7 = wr(a6, 7, 111) in
  let a8 = wr(a7, 8, 110) in
  let a9 = wr(a8, 9, 32) in
  let a10 = wr(a9, 10, 48) in
  let a11 = wr(a10, 11, 46) in
  let a12 = wr(a11, 12, 48) in
  let a13 = wr(a12, 13, 46) in
  let a14 = wr(a13, 14, 48) in
  let a15 = wr(a14, 15, 46) in
  let a16 = wr(a15, 16, 48) in
  let a17 = wr(a16, 17, 32) in
  let a18 = wr(a17, 18, 112) in
  let a19 = wr(a18, 19, 111) in
  let a20 = wr(a19, 20, 114) in
  let a21 = wr(a20, 21, 116) in
  let a22 = wr(a21, 22, 32) in
  let a23 = wr(a22, 23, 56) in
  let a24 = wr(a23, 24, 48) in
  let a25 = wr(a24, 25, 10) in
  let a26 = wr(a25, 26, 102) in
  let a27 = wr(a26, 27, 111) in
  let a28 = wr(a27, 28, 114) in
  let a29 = wr(a28, 29, 119) in
  let a30 = wr(a29, 30, 97) in
  let a31 = wr(a30, 31, 114) in
  let a32 = wr(a31, 32, 100) in
  let a33 = wr(a32, 33, 32) in
  let a34 = wr(a33, 34, 116) in
  let a35 = wr(a34, 35, 111) in
  let a36 = wr(a35, 36, 32) in
  let a37 = wr(a36, 37, 49) in
  let a38 = wr(a37, 38, 48) in
  let a39 = wr(a38, 39, 46) in
  let a40 = wr(a39, 40, 48) in
  let a41 = wr(a40, 41, 46) in
  let a42 = wr(a41, 42, 48) in
  let a43 = wr(a42, 43, 46) in
  let a44 = wr(a43, 44, 49) in
  let a45 = wr(a44, 45, 32) in
  let a46 = wr(a45, 46, 112) in
  let a47 = wr(a46, 47, 111) in
  let a48 = wr(a47, 48, 114) in
  let a49 = wr(a48, 49, 116) in
  let a50 = wr(a49, 50, 32) in
  let a51 = wr(a50, 51, 56) in
  let a52 = wr(a51, 52, 48) in
  let a53 = wr(a52, 53, 10) in
  a53;

fn load_t24(s:ints) -> ints =
  s;

fn load_t25(s:ints) -> ints =
  let a0 = wr(s, 0, 32) in
  let a1 = wr(a0, 1, 32) in
  let a2 = wr(a1, 2, 32) in
  let a3 = wr(a2, 3, 10) in
  let a4 = wr(a3, 4, 10) in
  let a5 = wr(a4, 5, 32) in
  let a6 = wr(a5, 6, 32) in
  let a7 = wr(a6, 7, 10) in
  a7;

fn load_t26(s:ints) -> ints =
  let a0 = wr(s, 0, 35) in
  let a1 = wr(a0, 1, 32) in
  let a2 = wr(a1, 2, 111) in
  let a3 = wr(a2, 3, 110) in
  let a4 = wr(a3, 4, 108) in
  let a5 = wr(a4, 5, 121) in
  let a6 = wr(a5, 6, 32) in
  let a7 = wr(a6, 7, 97) in
  let a8 = wr(a7, 8, 32) in
  let a9 = wr(a8, 9, 99) in
  let a10 = wr(a9, 10, 111) in
  let a11 = wr(a10, 11, 109) in
  let a12 = wr(a11, 12, 109) in
  let a13 = wr(a12, 13, 101) in
  let a14 = wr(a13, 14, 110) in
  let a15 = wr(a14, 15, 116) in
  let a16 = wr(a15, 16, 10) in
  let a17 = wr(a16, 17, 35) in
  let a18 = wr(a17, 18, 32) in
  let a19 = wr(a18, 19, 115) in
  let a20 = wr(a19, 20, 101) in
  let a21 = wr(a20, 21, 99) in
  let a22 = wr(a21, 22, 111) in
  let a23 = wr(a22, 23, 110) in
  let a24 = wr(a23, 24, 100) in
  let a25 = wr(a24, 25, 10) in
  a25;

fn load_t27(s:ints) -> ints =
  let a0 = wr(s, 0, 108) in
  let a1 = wr(a0, 1, 111) in
  let a2 = wr(a1, 2, 103) in
  let a3 = wr(a2, 3, 0) in
  let a4 = wr(a3, 4, 32) in
  let a5 = wr(a4, 5, 99) in
  let a6 = wr(a5, 6, 111) in
  let a7 = wr(a6, 7, 110) in
  let a8 = wr(a7, 8, 110) in
  let a9 = wr(a8, 9, 101) in
  let a10 = wr(a9, 10, 99) in
  let a11 = wr(a10, 11, 116) in
  let a12 = wr(a11, 12, 105) in
  let a13 = wr(a12, 13, 111) in
  let a14 = wr(a13, 14, 110) in
  let a15 = wr(a14, 15, 10) in
  a15;

fn load_t28(s:ints) -> ints =
  let a0 = wr(s, 0, 108) in
  let a1 = wr(a0, 1, 111) in
  let a2 = wr(a1, 2, 103) in
  let a3 = wr(a2, 3, 32) in
  let a4 = wr(a3, 4, 7) in
  let a5 = wr(a4, 5, 97) in
  let a6 = wr(a5, 6, 108) in
  let a7 = wr(a6, 7, 108) in
  let a8 = wr(a7, 8, 10) in
  a8;

fn load_t29(s:ints) -> ints =
  let a0 = wr(s, 0, 108) in
  let a1 = wr(a0, 1, 111) in
  let a2 = wr(a1, 2, 103) in
  let a3 = wr(a2, 3, 32) in
  let a4 = wr(a3, 4, 97) in
  let a5 = wr(a4, 5, 108) in
  let a6 = wr(a5, 6, 108) in
  let a7 = wr(a6, 7, 127) in
  let a8 = wr(a7, 8, 10) in
  a8;

fn load_t30(s:ints) -> ints =
  let a0 = wr(s, 0, 108) in
  let a1 = wr(a0, 1, 111) in
  let a2 = wr(a1, 2, 103) in
  let a3 = wr(a2, 3, 32) in
  let a4 = wr(a3, 4, 97) in
  let a5 = wr(a4, 5, 108) in
  let a6 = wr(a5, 6, 108) in
  let a7 = wr(a6, 7, 13) in
  let a8 = wr(a7, 8, 105) in
  let a9 = wr(a8, 9, 110) in
  let a10 = wr(a9, 10, 116) in
  let a11 = wr(a10, 11, 101) in
  let a12 = wr(a11, 12, 114) in
  let a13 = wr(a12, 13, 118) in
  let a14 = wr(a13, 14, 97) in
  let a15 = wr(a14, 15, 108) in
  let a16 = wr(a15, 16, 32) in
  let a17 = wr(a16, 17, 49) in
  let a18 = wr(a17, 18, 48) in
  let a19 = wr(a18, 19, 10) in
  a19;

fn load_t31(s:ints) -> ints =
  let a0 = wr(s, 0, 108) in
  let a1 = wr(a0, 1, 111) in
  let a2 = wr(a1, 2, 103) in
  let a3 = wr(a2, 3, 32) in
  let a4 = wr(a3, 4, 27) in
  let a5 = wr(a4, 5, 91) in
  let a6 = wr(a5, 6, 51) in
  let a7 = wr(a6, 7, 49) in
  let a8 = wr(a7, 8, 109) in
  let a9 = wr(a8, 9, 10) in
  a9;

fn load_t32(s:ints) -> ints =
  let a0 = wr(s, 0, 108) in
  let a1 = wr(a0, 1, 111) in
  let a2 = wr(a1, 2, 103) in
  let a3 = wr(a2, 3, 9) in
  let a4 = wr(a3, 4, 97) in
  let a5 = wr(a4, 5, 108) in
  let a6 = wr(a5, 6, 108) in
  let a7 = wr(a6, 7, 10) in
  a7;

fn load_t33(s:ints) -> ints =
  let a0 = wr(s, 0, 102) in
  let a1 = wr(a0, 1, 111) in
  let a2 = wr(a1, 2, 111) in
  let a3 = wr(a2, 3, 98) in
  let a4 = wr(a3, 4, 97) in
  let a5 = wr(a4, 5, 114) in
  let a6 = wr(a5, 6, 32) in
  let a7 = wr(a6, 7, 49) in
  let a8 = wr(a7, 8, 50) in
  let a9 = wr(a8, 9, 51) in
  let a10 = wr(a9, 10, 10) in
  a10;

fn load_t34(s:ints) -> ints =
  let a0 = wr(s, 0, 118) in
  let a1 = wr(a0, 1, 114) in
  let a2 = wr(a1, 2, 114) in
  let a3 = wr(a2, 3, 112) in
  let a4 = wr(a3, 4, 95) in
  let a5 = wr(a4, 5, 105) in
  let a6 = wr(a5, 6, 110) in
  let a7 = wr(a6, 7, 115) in
  let a8 = wr(a7, 8, 116) in
  let a9 = wr(a8, 9, 97) in
  let a10 = wr(a9, 10, 110) in
  let a11 = wr(a10, 11, 99) in
  let a12 = wr(a11, 12, 101) in
  let a13 = wr(a12, 13, 32) in
  let a14 = wr(a13, 14, 86) in
  let a15 = wr(a14, 15, 73) in
  let a16 = wr(a15, 16, 95) in
  let a17 = wr(a16, 17, 49) in
  let a18 = wr(a17, 18, 32) in
  let a19 = wr(a18, 19, 123) in
  let a20 = wr(a19, 20, 10) in
  let a21 = wr(a20, 21, 32) in
  let a22 = wr(a21, 22, 32) in
  let a23 = wr(a22, 23, 115) in
  let a24 = wr(a23, 24, 116) in
  let a25 = wr(a24, 25, 97) in
  let a26 = wr(a25, 26, 116) in
  let a27 = wr(a26, 27, 101) in
  let a28 = wr(a27, 28, 32) in
  let a29 = wr(a28, 29, 77) in
  let a30 = wr(a29, 30, 65) in
  let a31 = wr(a30, 31, 83) in
  let a32 = wr(a31, 32, 84) in
  let a33 = wr(a32, 33, 69) in
  let a34 = wr(a33, 34, 82) in
  let a35 = wr(a34, 35, 10) in
  let a36 = wr(a35, 36, 125) in
  let a37 = wr(a36, 37, 10) in
  a37;

fn load_t35(s:ints) -> ints =
  let a0 = wr(s, 0, 120) in
  let a1 = wr(a0, 1, 121) in
  let a2 = wr(a1, 2, 32) in
  let a3 = wr(a2, 3, 49) in
  let a4 = wr(a3, 4, 10) in
  a4;

fn load_t36(s:ints) -> ints =
  let a0 = wr(s, 0, 61) in
  let a1 = wr(a0, 1, 98) in
  let a2 = wr(a1, 2, 97) in
  let a3 = wr(a2, 3, 100) in
  let a4 = wr(a3, 4, 10) in
  a4;

fn load_t37(s:ints) -> ints =
  let a0 = wr(s, 0, 108) in
  let a1 = wr(a0, 1, 111) in
  let a2 = wr(a1, 2, 103) in
  let a3 = wr(a2, 3, 32) in
  let a4 = wr(a3, 4, 99) in
  let a5 = wr(a4, 5, 111) in
  let a6 = wr(a5, 6, 110) in
  let a7 = wr(a6, 7, 110) in
  let a8 = wr(a7, 8, 101) in
  let a9 = wr(a8, 9, 99) in
  let a10 = wr(a9, 10, 116) in
  let a11 = wr(a10, 11, 105) in
  let a12 = wr(a11, 12, 111) in
  let a13 = wr(a12, 13, 110) in
  let a14 = wr(a13, 14, 10) in
  let a15 = wr(a14, 15, 125) in
  let a16 = wr(a15, 16, 10) in
  a16;

fn load_t38(s:ints) -> ints =
  let a0 = wr(s, 0, 116) in
  let a1 = wr(a0, 1, 97) in
  let a2 = wr(a1, 2, 98) in
  let a3 = wr(a2, 3, 108) in
  let a4 = wr(a3, 4, 101) in
  let a5 = wr(a4, 5, 32) in
  let a6 = wr(a5, 6, 60) in
  let a7 = wr(a6, 7, 119) in
  let a8 = wr(a7, 8, 101) in
  let a9 = wr(a8, 9, 98) in
  let a10 = wr(a9, 10, 62) in
  let a11 = wr(a10, 11, 32) in
  let a12 = wr(a11, 12, 123) in
  let a13 = wr(a12, 13, 10) in
  let a14 = wr(a13, 14, 32) in
  let a15 = wr(a14, 15, 32) in
  let a16 = wr(a15, 16, 49) in
  let a17 = wr(a16, 17, 48) in
  let a18 = wr(a17, 18, 46) in
  let a19 = wr(a18, 19, 48) in
  let a20 = wr(a19, 20, 46) in
  let a21 = wr(a20, 21, 48) in
  let a22 = wr(a21, 22, 46) in
  let a23 = wr(a22, 23, 49) in
  let a24 = wr(a23, 24, 10) in
  a24;

fn load_t39(s:ints) -> ints =
  let a0 = wr(s, 0, 116) in
  let a1 = wr(a0, 1, 97) in
  let a2 = wr(a1, 2, 98) in
  let a3 = wr(a2, 3, 108) in
  let a4 = wr(a3, 4, 101) in
  let a5 = wr(a4, 5, 32) in
  let a6 = wr(a5, 6, 60) in
  let a7 = wr(a6, 7, 119) in
  let a8 = wr(a7, 8, 101) in
  let a9 = wr(a8, 9, 98) in
  let a10 = wr(a9, 10, 62) in
  let a11 = wr(a10, 11, 32) in
  let a12 = wr(a11, 12, 123) in
  let a13 = wr(a12, 13, 10) in
  let a14 = wr(a13, 14, 32) in
  let a15 = wr(a14, 15, 32) in
  let a16 = wr(a15, 16, 114) in
  let a17 = wr(a16, 17, 101) in
  let a18 = wr(a17, 18, 100) in
  let a19 = wr(a18, 19, 105) in
  let a20 = wr(a19, 20, 114) in
  let a21 = wr(a20, 21, 101) in
  let a22 = wr(a21, 22, 99) in
  let a23 = wr(a22, 23, 116) in
  let a24 = wr(a23, 24, 32) in
  let a25 = wr(a24, 25, 34) in
  let a26 = wr(a25, 26, 105) in
  let a27 = wr(a26, 27, 110) in
  let a28 = wr(a27, 28, 110) in
  let a29 = wr(a28, 29, 101) in
  let a30 = wr(a29, 30, 114) in
  let a31 = wr(a30, 31, 34) in
  let a32 = wr(a31, 32, 32) in
  let a33 = wr(a32, 33, 123) in
  let a34 = wr(a33, 34, 10) in
  let a35 = wr(a34, 35, 32) in
  let a36 = wr(a35, 36, 32) in
  let a37 = wr(a36, 37, 32) in
  let a38 = wr(a37, 38, 32) in
  let a39 = wr(a38, 39, 108) in
  let a40 = wr(a39, 40, 105) in
  let a41 = wr(a40, 41, 115) in
  let a42 = wr(a41, 42, 116) in
  let a43 = wr(a42, 43, 101) in
  let a44 = wr(a43, 44, 110) in
  let a45 = wr(a44, 45, 32) in
  let a46 = wr(a45, 46, 111) in
  let a47 = wr(a46, 47, 110) in
  let a48 = wr(a47, 48, 32) in
  let a49 = wr(a48, 49, 48) in
  let a50 = wr(a49, 50, 46) in
  let a51 = wr(a50, 51, 48) in
  let a52 = wr(a51, 52, 46) in
  let a53 = wr(a52, 53, 48) in
  let a54 = wr(a53, 54, 46) in
  let a55 = wr(a54, 55, 48) in
  let a56 = wr(a55, 56, 32) in
  let a57 = wr(a56, 57, 112) in
  let a58 = wr(a57, 58, 111) in
  let a59 = wr(a58, 59, 114) in
  let a60 = wr(a59, 60, 116) in
  let a61 = wr(a60, 61, 32) in
  let a62 = wr(a61, 62, 56) in
  let a63 = wr(a62, 63, 48) in
  let a64 = wr(a63, 64, 10) in
  let a65 = wr(a64, 65, 32) in
  let a66 = wr(a65, 66, 32) in
  let a67 = wr(a66, 67, 125) in
  let a68 = wr(a67, 68, 10) in
  let a69 = wr(a68, 69, 125) in
  let a70 = wr(a69, 70, 10) in
  a70;

fn load_t40(s:ints) -> ints =
  let a0 = wr(s, 0, 116) in
  let a1 = wr(a0, 1, 97) in
  let a2 = wr(a1, 2, 98) in
  let a3 = wr(a2, 3, 108) in
  let a4 = wr(a3, 4, 101) in
  let a5 = wr(a4, 5, 32) in
  let a6 = wr(a5, 6, 60) in
  let a7 = wr(a6, 7, 119) in
  let a8 = wr(a7, 8, 101) in
  let a9 = wr(a8, 9, 98) in
  let a10 = wr(a9, 10, 62) in
  let a11 = wr(a10, 11, 32) in
  let a12 = wr(a11, 12, 123) in
  let a13 = wr(a12, 13, 10) in
  let a14 = wr(a13, 14, 32) in
  let a15 = wr(a14, 15, 32) in
  let a16 = wr(a15, 16, 49) in
  let a17 = wr(a16, 17, 48) in
  let a18 = wr(a17, 18, 46) in
  let a19 = wr(a18, 19, 48) in
  let a20 = wr(a19, 20, 46) in
  let a21 = wr(a20, 21, 48) in
  let a22 = wr(a21, 22, 46) in
  let a23 = wr(a22, 23, 49) in
  let a24 = wr(a23, 24, 10) in
  let a25 = wr(a24, 25, 125) in
  let a26 = wr(a25, 26, 10) in
  let a27 = wr(a26, 27, 116) in
  let a28 = wr(a27, 28, 97) in
  let a29 = wr(a28, 29, 98) in
  let a30 = wr(a29, 30, 108) in
  let a31 = wr(a30, 31, 101) in
  let a32 = wr(a31, 32, 32) in
  let a33 = wr(a32, 33, 60) in
  let a34 = wr(a33, 34, 119) in
  let a35 = wr(a34, 35, 101) in
  let a36 = wr(a35, 36, 98) in
  let a37 = wr(a36, 37, 62) in
  let a38 = wr(a37, 38, 32) in
  let a39 = wr(a38, 39, 123) in
  let a40 = wr(a39, 40, 10) in
  let a41 = wr(a40, 41, 32) in
  let a42 = wr(a41, 42, 32) in
  let a43 = wr(a42, 43, 49) in
  let a44 = wr(a43, 44, 48) in
  let a45 = wr(a44, 45, 46) in
  let a46 = wr(a45, 46, 48) in
  let a47 = wr(a46, 47, 46) in
  let a48 = wr(a47, 48, 48) in
  let a49 = wr(a48, 49, 46) in
  let a50 = wr(a49, 50, 50) in
  let a51 = wr(a50, 51, 10) in
  let a52 = wr(a51, 52, 125) in
  let a53 = wr(a52, 53, 10) in
  a53;

fn load_t41(s:ints) -> ints =
  let a0 = wr(s, 0, 114) in
  let a1 = wr(a0, 1, 101) in
  let a2 = wr(a1, 2, 100) in
  let a3 = wr(a2, 3, 105) in
  let a4 = wr(a3, 4, 114) in
  let a5 = wr(a4, 5, 101) in
  let a6 = wr(a5, 6, 99) in
  let a7 = wr(a6, 7, 116) in
  let a8 = wr(a7, 8, 32) in
  let a9 = wr(a8, 9, 34) in
  let a10 = wr(a9, 10, 119) in
  let a11 = wr(a10, 11, 119) in
  let a12 = wr(a11, 12, 119) in
  let a13 = wr(a12, 13, 34) in
  let a14 = wr(a13, 14, 32) in
  let a15 = wr(a14, 15, 123) in
  let a16 = wr(a15, 16, 10) in
  let a17 = wr(a16, 17, 32) in
  let a18 = wr(a17, 18, 32) in
  let a19 = wr(a18, 19, 108) in
  let a20 = wr(a19, 20, 105) in
  let a21 = wr(a20, 21, 115) in
  let a22 = wr(a21, 22, 116) in
  let a23 = wr(a22, 23, 101) in
  let a24 = wr(a23, 24, 110) in
  let a25 = wr(a24, 25, 32) in
  let a26 = wr(a25, 26, 111) in
  let a27 = wr(a26, 27, 110) in
  let a28 = wr(a27, 28, 32) in
  let a29 = wr(a28, 29, 48) in
  let a30 = wr(a29, 30, 46) in
  let a31 = wr(a30, 31, 48) in
  let a32 = wr(a31, 32, 46) in
  let a33 = wr(a32, 33, 48) in
  let a34 = wr(a33, 34, 46) in
  let a35 = wr(a34, 35, 48) in
  let a36 = wr(a35, 36, 32) in
  let a37 = wr(a36, 37, 112) in
  let a38 = wr(a37, 38, 111) in
  let a39 = wr(a38, 39, 114) in
  let a40 = wr(a39, 40, 116) in
  let a41 = wr(a40, 41, 32) in
  let a42 = wr(a41, 42, 56) in
  let a43 = wr(a42, 43, 48) in
  let a44 = wr(a43, 44, 10) in
  let a45 = wr(a44, 45, 125) in
  let a46 = wr(a45, 46, 10) in
  let a47 = wr(a46, 47, 114) in
  let a48 = wr(a47, 48, 101) in
  let a49 = wr(a48, 49, 100) in
  let a50 = wr(a49, 50, 105) in
  let a51 = wr(a50, 51, 114) in
  let a52 = wr(a51, 52, 101) in
  let a53 = wr(a52, 53, 99) in
  let a54 = wr(a53, 54, 116) in
  let a55 = wr(a54, 55, 32) in
  let a56 = wr(a55, 56, 34) in
  let a57 = wr(a56, 57, 119) in
  let a58 = wr(a57, 58, 119) in
  let a59 = wr(a58, 59, 119) in
  let a60 = wr(a59, 60, 34) in
  let a61 = wr(a60, 61, 32) in
  let a62 = wr(a61, 62, 123) in
  let a63 = wr(a62, 63, 10) in
  let a64 = wr(a63, 64, 32) in
  let a65 = wr(a64, 65, 32) in
  let a66 = wr(a65, 66, 108) in
  let a67 = wr(a66, 67, 105) in
  let a68 = wr(a67, 68, 115) in
  let a69 = wr(a68, 69, 116) in
  let a70 = wr(a69, 70, 101) in
  let a71 = wr(a70, 71, 110) in
  let a72 = wr(a71, 72, 32) in
  let a73 = wr(a72, 73, 111) in
  let a74 = wr(a73, 74, 110) in
  let a75 = wr(a74, 75, 32) in
  let a76 = wr(a75, 76, 48) in
  let a77 = wr(a76, 77, 46) in
  let a78 = wr(a77, 78, 48) in
  let a79 = wr(a78, 79, 46) in
  let a80 = wr(a79, 80, 48) in
  let a81 = wr(a80, 81, 46) in
  let a82 = wr(a81, 82, 48) in
  let a83 = wr(a82, 83, 32) in
  let a84 = wr(a83, 84, 112) in
  let a85 = wr(a84, 85, 111) in
  let a86 = wr(a85, 86, 114) in
  let a87 = wr(a86, 87, 116) in
  let a88 = wr(a87, 88, 32) in
  let a89 = wr(a88, 89, 56) in
  let a90 = wr(a89, 90, 49) in
  let a91 = wr(a90, 91, 10) in
  let a92 = wr(a91, 92, 125) in
  let a93 = wr(a92, 93, 10) in
  a93;

fn load_t42(s:ints) -> ints =
  let a0 = wr(s, 0, 114) in
  let a1 = wr(a0, 1, 101) in
  let a2 = wr(a1, 2, 108) in
  let a3 = wr(a2, 3, 97) in
  let a4 = wr(a3, 4, 121) in
  let a5 = wr(a4, 5, 32) in
  let a6 = wr(a5, 6, 34) in
  let a7 = wr(a6, 7, 114) in
  let a8 = wr(a7, 8, 49) in
  let a9 = wr(a8, 9, 34) in
  let a10 = wr(a9, 10, 32) in
  let a11 = wr(a10, 11, 123) in
  let a12 = wr(a11, 12, 10) in
  let a13 = wr(a12, 13, 32) in
  let a14 = wr(a13, 14, 32) in
  let a15 = wr(a14, 15, 108) in
  let a16 = wr(a15, 16, 105) in
  let a17 = wr(a16, 17, 115) in
  let a18 = wr(a17, 18, 116) in
  let a19 = wr(a18, 19, 101) in
  let a20 = wr(a19, 20, 110) in
  let a21 = wr(a20, 21, 32) in
  let a22 = wr(a21, 22, 111) in
  let a23 = wr(a22, 23, 110) in
  let a24 = wr(a23, 24, 32) in
  let a25 = wr(a24, 25, 48) in
  let a26 = wr(a25, 26, 46) in
  let a27 = wr(a26, 27, 48) in
  let a28 = wr(a27, 28, 46) in
  let a29 = wr(a28, 29, 48) in
  let a30 = wr(a29, 30, 46) in
  let a31 = wr(a30, 31, 48) in
  let a32 = wr(a31, 32, 32) in
  let a33 = wr(a32, 33, 112) in
  let a34 = wr(a33, 34, 111) in
  let a35 = wr(a34, 35, 114) in
  let a36 = wr(a35, 36, 116) in
  let a37 = wr(a36, 37, 32) in
  let a38 = wr(a37, 38, 56) in
  let a39 = wr(a38, 39, 48) in
  let a40 = wr(a39, 40, 56) in
  let a41 = wr(a40, 41, 48) in
  let a42 = wr(a41, 42, 10) in
  let a43 = wr(a42, 43, 125) in
  let a44 = wr(a43, 44, 10) in
  let a45 = wr(a44, 45, 114) in
  let a46 = wr(a45, 46, 101) in
  let a47 = wr(a46, 47, 108) in
  let a48 = wr(a47, 48, 97) in
  let a49 = wr(a48, 49, 121) in
  let a50 = wr(a49, 50, 32) in
  let a51 = wr(a50, 51, 34) in
  let a52 = wr(a51, 52, 114) in
  let a53 = wr(a52, 53, 49) in
  let a54 = wr(a53, 54, 34) in
  let a55 = wr(a54, 55, 32) in
  let a56 = wr(a55, 56, 123) in
  let a57 = wr(a56, 57, 10) in
  let a58 = wr(a57, 58, 32) in
  let a59 = wr(a58, 59, 32) in
  let a60 = wr(a59, 60, 108) in
  let a61 = wr(a60, 61, 105) in
  let a62 = wr(a61, 62, 115) in
  let a63 = wr(a62, 63, 116) in
  let a64 = wr(a63, 64, 101) in
  let a65 = wr(a64, 65, 110) in
  let a66 = wr(a65, 66, 32) in
  let a67 = wr(a66, 67, 111) in
  let a68 = wr(a67, 68, 110) in
  let a69 = wr(a68, 69, 32) in
  let a70 = wr(a69, 70, 48) in
  let a71 = wr(a70, 71, 46) in
  let a72 = wr(a71, 72, 48) in
  let a73 = wr(a72, 73, 46) in
  let a74 = wr(a73, 74, 48) in
  let a75 = wr(a74, 75, 46) in
  let a76 = wr(a75, 76, 48) in
  let a77 = wr(a76, 77, 32) in
  let a78 = wr(a77, 78, 112) in
  let a79 = wr(a78, 79, 111) in
  let a80 = wr(a79, 80, 114) in
  let a81 = wr(a80, 81, 116) in
  let a82 = wr(a81, 82, 32) in
  let a83 = wr(a82, 83, 56) in
  let a84 = wr(a83, 84, 48) in
  let a85 = wr(a84, 85, 56) in
  let a86 = wr(a85, 86, 49) in
  let a87 = wr(a86, 87, 10) in
  let a88 = wr(a87, 88, 125) in
  let a89 = wr(a88, 89, 10) in
  a89;

fn load_t43(s:ints) -> ints =
  let a0 = wr(s, 0, 112) in
  let a1 = wr(a0, 1, 114) in
  let a2 = wr(a1, 2, 111) in
  let a3 = wr(a2, 3, 116) in
  let a4 = wr(a3, 4, 111) in
  let a5 = wr(a4, 5, 99) in
  let a6 = wr(a5, 6, 111) in
  let a7 = wr(a6, 7, 108) in
  let a8 = wr(a7, 8, 32) in
  let a9 = wr(a8, 9, 34) in
  let a10 = wr(a9, 10, 112) in
  let a11 = wr(a10, 11, 49) in
  let a12 = wr(a11, 12, 34) in
  let a13 = wr(a12, 13, 32) in
  let a14 = wr(a13, 14, 123) in
  let a15 = wr(a14, 15, 10) in
  let a16 = wr(a15, 16, 32) in
  let a17 = wr(a16, 17, 32) in
  let a18 = wr(a17, 18, 104) in
  let a19 = wr(a18, 19, 116) in
  let a20 = wr(a19, 20, 116) in
  let a21 = wr(a20, 21, 112) in
  let a22 = wr(a21, 22, 10) in
  let a23 = wr(a22, 23, 125) in
  let a24 = wr(a23, 24, 10) in
  let a25 = wr(a24, 25, 112) in
  let a26 = wr(a25, 26, 114) in
  let a27 = wr(a26, 27, 111) in
  let a28 = wr(a27, 28, 116) in
  let a29 = wr(a28, 29, 111) in
  let a30 = wr(a29, 30, 99) in
  let a31 = wr(a30, 31, 111) in
  let a32 = wr(a31, 32, 108) in
  let a33 = wr(a32, 33, 32) in
  let a34 = wr(a33, 34, 34) in
  let a35 = wr(a34, 35, 112) in
  let a36 = wr(a35, 36, 49) in
  let a37 = wr(a36, 37, 34) in
  let a38 = wr(a37, 38, 32) in
  let a39 = wr(a38, 39, 123) in
  let a40 = wr(a39, 40, 10) in
  let a41 = wr(a40, 41, 32) in
  let a42 = wr(a41, 42, 32) in
  let a43 = wr(a42, 43, 116) in
  let a44 = wr(a43, 44, 108) in
  let a45 = wr(a44, 45, 115) in
  let a46 = wr(a45, 46, 10) in
  let a47 = wr(a46, 47, 125) in
  let a48 = wr(a47, 48, 10) in
  a48;

fn load_t44(s:ints) -> ints =
  let a0 = wr(s, 0, 108) in
  let a1 = wr(a0, 1, 111) in
  let a2 = wr(a1, 2, 103) in
  let a3 = wr(a2, 3, 32) in
  let a4 = wr(a3, 4, 99) in
  let a5 = wr(a4, 5, 111) in
  let a6 = wr(a5, 6, 110) in
  let a7 = wr(a6, 7, 110) in
  let a8 = wr(a7, 8, 101) in
  let a9 = wr(a8, 9, 99) in
  let a10 = wr(a9, 10, 116) in
  let a11 = wr(a10, 11, 105) in
  let a12 = wr(a11, 12, 111) in
  let a13 = wr(a12, 13, 110) in
  let a14 = wr(a13, 14, 10) in
  let a15 = wr(a14, 15, 108) in
  let a16 = wr(a15, 16, 111) in
  let a17 = wr(a16, 17, 103) in
  let a18 = wr(a17, 18, 32) in
  let a19 = wr(a18, 19, 97) in
  let a20 = wr(a19, 20, 108) in
  let a21 = wr(a20, 21, 108) in
  let a22 = wr(a21, 22, 10) in
  a22;

fn load_t45(s:ints) -> ints =
  let a0 = wr(s, 0, 105) in
  let a1 = wr(a0, 1, 110) in
  let a2 = wr(a1, 2, 116) in
  let a3 = wr(a2, 3, 101) in
  let a4 = wr(a3, 4, 114) in
  let a5 = wr(a4, 5, 118) in
  let a6 = wr(a5, 6, 97) in
  let a7 = wr(a6, 7, 108) in
  let a8 = wr(a7, 8, 32) in
  let a9 = wr(a8, 9, 49) in
  let a10 = wr(a9, 10, 48) in
  let a11 = wr(a10, 11, 10) in
  let a12 = wr(a11, 12, 105) in
  let a13 = wr(a12, 13, 110) in
  let a14 = wr(a13, 14, 116) in
  let a15 = wr(a14, 15, 101) in
  let a16 = wr(a15, 16, 114) in
  let a17 = wr(a16, 17, 118) in
  let a18 = wr(a17, 18, 97) in
  let a19 = wr(a18, 19, 108) in
  let a20 = wr(a19, 20, 32) in
  let a21 = wr(a20, 21, 50) in
  let a22 = wr(a21, 22, 48) in
  let a23 = wr(a22, 23, 10) in
  a23;

fn load_t46(s:ints) -> ints =
  let a0 = wr(s, 0, 116) in
  let a1 = wr(a0, 1, 105) in
  let a2 = wr(a1, 2, 109) in
  let a3 = wr(a2, 3, 101) in
  let a4 = wr(a3, 4, 111) in
  let a5 = wr(a4, 5, 117) in
  let a6 = wr(a5, 6, 116) in
  let a7 = wr(a6, 7, 32) in
  let a8 = wr(a7, 8, 49) in
  let a9 = wr(a8, 9, 48) in
  let a10 = wr(a9, 10, 48) in
  let a11 = wr(a10, 11, 48) in
  let a12 = wr(a11, 12, 10) in
  let a13 = wr(a12, 13, 116) in
  let a14 = wr(a13, 14, 105) in
  let a15 = wr(a14, 15, 109) in
  let a16 = wr(a15, 16, 101) in
  let a17 = wr(a16, 17, 111) in
  let a18 = wr(a17, 18, 117) in
  let a19 = wr(a18, 19, 116) in
  let a20 = wr(a19, 20, 32) in
  let a21 = wr(a20, 21, 50) in
  let a22 = wr(a21, 22, 48) in
  let a23 = wr(a22, 23, 48) in
  let a24 = wr(a23, 24, 48) in
  let a25 = wr(a24, 25, 10) in
  a25;

fn load_t47(s:ints) -> ints =
  let a0 = wr(s, 0, 116) in
  let a1 = wr(a0, 1, 97) in
  let a2 = wr(a1, 2, 98) in
  let a3 = wr(a2, 3, 108) in
  let a4 = wr(a3, 4, 101) in
  let a5 = wr(a4, 5, 32) in
  let a6 = wr(a5, 6, 123) in
  let a7 = wr(a6, 7, 10) in
  let a8 = wr(a7, 8, 32) in
  let a9 = wr(a8, 9, 32) in
  let a10 = wr(a9, 10, 49) in
  let a11 = wr(a10, 11, 48) in
  let a12 = wr(a11, 12, 46) in
  let a13 = wr(a12, 13, 48) in
  let a14 = wr(a13, 14, 46) in
  let a15 = wr(a14, 15, 48) in
  let a16 = wr(a15, 16, 46) in
  let a17 = wr(a16, 17, 49) in
  let a18 = wr(a17, 18, 10) in
  let a19 = wr(a18, 19, 125) in
  let a20 = wr(a19, 20, 10) in
  a20;

fn run_g0(s:ints) -> ints =
  let t0_a = load_t0(s) in
  let t0_b = validate(t0_a, 15) in
  let t0_c = rec_test(t0_b, 0, 0) in
  let t1_a = load_t1(t0_c) in
  let t1_b = validate(t1_a, 12) in
  let t1_c = rec_test(t1_b, 1, 0) in
  let t2_a = load_t2(t1_c) in
  let t2_b = validate(t2_a, 13) in
  let t2_c = rec_test(t2_b, 2, 0) in
  let t3_a = load_t3(t2_c) in
  let t3_b = validate(t3_a, 42) in
  let t3_c = rec_test(t3_b, 3, 0) in
  let t4_a = load_t4(t3_c) in
  let t4_b = validate(t4_a, 27) in
  let t4_c = rec_test(t4_b, 4, 0) in
  let t5_a = load_t5(t4_c) in
  let t5_b = validate(t5_a, 38) in
  let t5_c = rec_test(t5_b, 5, 0) in
  let t6_a = load_t6(t5_c) in
  let t6_b = validate(t6_a, 38) in
  let t6_c = rec_test(t6_b, 6, 0) in
  let t7_a = load_t7(t6_c) in
  let t7_b = validate(t7_a, 76) in
  let t7_c = rec_test(t7_b, 7, 0) in
  let t8_a = load_t8(t7_c) in
  let t8_b = validate(t8_a, 85) in
  let t8_c = rec_test(t8_b, 8, 0) in
  let t9_a = load_t9(t8_c) in
  let t9_b = validate(t9_a, 73) in
  let t9_c = rec_test(t9_b, 9, 0) in
  let t10_a = load_t10(t9_c) in
  let t10_b = validate(t10_a, 249) in
  let t10_c = rec_test(t10_b, 10, 0) in
  let t11_a = load_t11(t10_c) in
  let t11_b = validate(t11_a, 76) in
  let t11_c = rec_test(t11_b, 11, 0) in
  t11_c;

fn run_g1(s:ints) -> ints =
  let t12_a = load_t12(s) in
  let t12_b = validate(t12_a, 57) in
  let t12_c = rec_test(t12_b, 12, 0) in
  let t13_a = load_t13(t12_c) in
  let t13_b = validate(t13_a, 42) in
  let t13_c = rec_test(t13_b, 13, 0) in
  let t14_a = load_t14(t13_c) in
  let t14_b = validate(t14_a, 32) in
  let t14_c = rec_test(t14_b, 14, 0) in
  let t15_a = load_t15(t14_c) in
  let t15_b = validate(t15_a, 38) in
  let t15_c = rec_test(t15_b, 15, 0) in
  let t16_a = load_t16(t15_c) in
  let t16_b = validate(t16_a, 23) in
  let t16_c = rec_test(t16_b, 16, 0) in
  let t17_a = load_t17(t16_c) in
  let t17_b = validate(t17_a, 50) in
  let t17_c = rec_test(t17_b, 17, 0) in
  let t18_a = load_t18(t17_c) in
  let t18_b = validate(t18_a, 142) in
  let t18_c = rec_test(t18_b, 18, 0) in
  let t19_a = load_t19(t18_c) in
  let t19_b = validate(t19_a, 140) in
  let t19_c = rec_test(t19_b, 19, 0) in
  let t20_a = load_t20(t19_c) in
  let t20_b = validate(t20_a, 49) in
  let t20_c = rec_test(t20_b, 20, 0) in
  let t21_a = load_t21(t20_c) in
  let t21_b = validate(t21_a, 55) in
  let t21_c = rec_test(t21_b, 21, 0) in
  let t22_a = load_t22(t21_c) in
  let t22_b = validate(t22_a, 21) in
  let t22_c = rec_test(t22_b, 22, 0) in
  let t23_a = load_t23(t22_c) in
  let t23_b = validate(t23_a, 54) in
  let t23_c = rec_test(t23_b, 23, 0) in
  t23_c;

fn run_g2(s:ints) -> ints =
  let t24_a = load_t24(s) in
  let t24_b = validate(t24_a, 0) in
  let t24_c = rec_test(t24_b, 24, 1) in
  let t25_a = load_t25(t24_c) in
  let t25_b = validate(t25_a, 8) in
  let t25_c = rec_test(t25_b, 25, 1) in
  let t26_a = load_t26(t25_c) in
  let t26_b = validate(t26_a, 26) in
  let t26_c = rec_test(t26_b, 26, 1) in
  let t27_a = load_t27(t26_c) in
  let t27_b = validate(t27_a, 16) in
  let t27_c = rec_test(t27_b, 27, 2) in
  let t28_a = load_t28(t27_c) in
  let t28_b = validate(t28_a, 9) in
  let t28_c = rec_test(t28_b, 28, 2) in
  let t29_a = load_t29(t28_c) in
  let t29_b = validate(t29_a, 9) in
  let t29_c = rec_test(t29_b, 29, 2) in
  let t30_a = load_t30(t29_c) in
  let t30_b = validate(t30_a, 20) in
  let t30_c = rec_test(t30_b, 30, 2) in
  let t31_a = load_t31(t30_c) in
  let t31_b = validate(t31_a, 10) in
  let t31_c = rec_test(t31_b, 31, 2) in
  let t32_a = load_t32(t31_c) in
  let t32_b = validate(t32_a, 8) in
  let t32_c = rec_test(t32_b, 32, 2) in
  let t33_a = load_t33(t32_c) in
  let t33_b = validate(t33_a, 11) in
  let t33_c = rec_test(t33_b, 33, 3) in
  let t34_a = load_t34(t33_c) in
  let t34_b = validate(t34_a, 38) in
  let t34_c = rec_test(t34_b, 34, 3) in
  let t35_a = load_t35(t34_c) in
  let t35_b = validate(t35_a, 5) in
  let t35_c = rec_test(t35_b, 35, 3) in
  t35_c;

fn run_g3(s:ints) -> ints =
  let t36_a = load_t36(s) in
  let t36_b = validate(t36_a, 5) in
  let t36_c = rec_test(t36_b, 36, 3) in
  let t37_a = load_t37(t36_c) in
  let t37_b = validate(t37_a, 17) in
  let t37_c = rec_test(t37_b, 37, 4) in
  let t38_a = load_t38(t37_c) in
  let t38_b = validate(t38_a, 25) in
  let t38_c = rec_test(t38_b, 38, 4) in
  let t39_a = load_t39(t38_c) in
  let t39_b = validate(t39_a, 71) in
  let t39_c = rec_test(t39_b, 39, 5) in
  let t40_a = load_t40(t39_c) in
  let t40_b = validate(t40_a, 54) in
  let t40_c = rec_test(t40_b, 40, 6) in
  let t41_a = load_t41(t40_c) in
  let t41_b = validate(t41_a, 94) in
  let t41_c = rec_test(t41_b, 41, 6) in
  let t42_a = load_t42(t41_c) in
  let t42_b = validate(t42_a, 90) in
  let t42_c = rec_test(t42_b, 42, 6) in
  let t43_a = load_t43(t42_c) in
  let t43_b = validate(t43_a, 49) in
  let t43_c = rec_test(t43_b, 43, 6) in
  let t44_a = load_t44(t43_c) in
  let t44_b = validate(t44_a, 23) in
  let t44_c = rec_test(t44_b, 44, 6) in
  let t45_a = load_t45(t44_c) in
  let t45_b = validate(t45_a, 24) in
  let t45_c = rec_test(t45_b, 45, 6) in
  let t46_a = load_t46(t45_c) in
  let t46_b = validate(t46_a, 26) in
  let t46_c = rec_test(t46_b, 46, 6) in
  let t47_a = load_t47(t46_c) in
  let t47_b = validate(t47_a, 21) in
  let t47_c = rec_test(t47_b, 47, 7) in
  t47_c;

fn sum_step(s:ints, i:int, ln:int) -> ints =
  let cur = rd(s, 7923) in
  let v = rd(s, 8000 + i) in
  wr(s, 7923, cur + v);

fn sum_pass(s:ints) -> ints =
  let s0 = wr(s, 7923, 0) in
  iterate(sum_step, 48, s0, 48);

fn run_tests(s:ints) -> ints =
  let g0 = run_g0(s) in
  let g1 = run_g1(g0) in
  let g2 = run_g2(g1) in
  let g3 = run_g3(g2) in
  let g4 = sum_pass(g3) in
  let total = 48 in
  let passed = rd(g4, 7923) in
  let failed = total - passed in
  let ok_all = failed == 0 ? 1 : 0 in
  let r0 = wr(g4, 7936, 1380729905) in
  let r1 = wr(r0, 7937, passed) in
  let r2 = wr(r1, 7938, total) in
  let r3 = wr(r2, 7939, failed) in
  let r4 = wr(r3, 7940, ok_all) in
  let r5 = wr(r4, 7941, 65521) in
  let r6 = wr(r5, 7942, 11) in
  wr(r6, 7943, 0);

fn main(s:ints) -> ints = run_tests(s);
