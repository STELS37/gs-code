// AutoCAD ASCII .DXF (0/SECTION/2/HEADER & $ACADVER) validator
// Pure-GS zero-libc static ELF64 self-test gate (44 vectors).
// Branchless snapshot + direct scalar-mux ints_set (eager-ternary safe).
// geo: 8192,0,0,0,0,0,0,0  region-result
// Output header: [0]=0x44584630 ("DXF0"), [1]=pass_count, [2]=44, [3]=det_sum (990)
// Per-test slot: [4000+t]=1 on pass, 0 on fail.
// Input buffer: [1024..1024+len-1], max len=256.
// State slots:
//   520=in_len, 521=err, 522=phase(0=gc,1=val), 523=cur_gc,
//   524=line_len, 525=line_hi(bytes 0..3), 526=line_lo(bytes 4..7),
//   527=prev_cr, 528=in_sec(0=none,1=HEADER,2=TABLES,3=BLOCKS,4=ENTITIES),
//   529=expect_sec_name, 530=expect_acadver, 531=saw_eof,
//   532=gc_digits, 533=gc_val, 534=gc_bad, 535=gc_done_digits,
//   536=line_count, 537=sec_count, 538=saw_acadver, 539=acadver_code,
//   540=after_eof

fn r(s:ints, idx:int) -> int = ints_get(s, idx, 0);
fn w(s:ints, idx:int, val:int) -> ints = ints_set(s, idx, val);
fn sel(cond:int, a:int, b:int) -> int = (cond != 0) ? a : b;

fn eq(a:int, b:int) -> int = (a == b) ? 1 : 0;
fn ne(a:int, b:int) -> int = (a != b) ? 1 : 0;
fn lt(a:int, b:int) -> int = (a < b) ? 1 : 0;
fn gt(a:int, b:int) -> int = (a > b) ? 1 : 0;
fn le(a:int, b:int) -> int = (a <= b) ? 1 : 0;
fn ge(a:int, b:int) -> int = (a >= b) ? 1 : 0;
fn b2(x:int) -> int = (x != 0) ? 1 : 0;

// Exact 32-bit split ASCII keyword matcher (max 8 bytes, zero overflow)
fn kw(ll:int, hi:int, lo:int, el:int, ehi:int, elo:int) -> int =
  eq(ll, el) * eq(hi, ehi) * eq(lo, elo);

// Precomputed hi = bytes[0..3] BE, lo = bytes[4..7] BE
fn is_eof(ll:int, hi:int, lo:int) -> int      = kw(ll, hi, lo, 3, 4542278, 0);
fn is_section(ll:int, hi:int, lo:int) -> int  = kw(ll, hi, lo, 7, 1397048148, 4804430);
fn is_endsec(ll:int, hi:int, lo:int) -> int   = kw(ll, hi, lo, 6, 1162757203, 17731);
fn is_header(ll:int, hi:int, lo:int) -> int   = kw(ll, hi, lo, 6, 1212498244, 17746);
fn is_tables(ll:int, hi:int, lo:int) -> int   = kw(ll, hi, lo, 6, 1413562956, 17747);
fn is_blocks(ll:int, hi:int, lo:int) -> int   = kw(ll, hi, lo, 6, 1112297283, 19283);
fn is_entities(ll:int, hi:int, lo:int) -> int = kw(ll, hi, lo, 8, 1162761289, 1414088019);
fn is_acadver(ll:int, hi:int, lo:int) -> int  = kw(ll, hi, lo, 8, 608256833, 1146504530);

fn acadver_num(ll:int, hi:int, lo:int) -> int =
  (eq(ll, 6) * eq(hi, 1094922544) == 0) ? 0 :
  (eq(lo, 12345) != 0) ? 9 :
  (eq(lo, 12594) != 0) ? 12 :
  (eq(lo, 12596) != 0) ? 14 :
  (eq(lo, 12597) != 0) ? 15 :
  (eq(lo, 12600) != 0) ? 18 :
  (eq(lo, 12849) != 0) ? 21 :
  (eq(lo, 12852) != 0) ? 24 :
  (eq(lo, 12855) != 0) ? 27 :
  (eq(lo, 13106) != 0) ? 32 : 0;

fn sec_id(ll:int, hi:int, lo:int) -> int =
  (is_header(ll, hi, lo) != 0) ? 1 :
  (is_tables(ll, hi, lo) != 0) ? 2 :
  (is_blocks(ll, hi, lo) != 0) ? 3 :
  (is_entities(ll, hi, lo) != 0) ? 4 : 0;

// Pure branchless step: read snapshot once, compute all next scalars, write once each.
fn step_byte(s:ints, i:int, len:int) -> ints =
  let err0 = r(s, 521) in
  let act = lt(i, len) * eq(err0, 0) in
  let ch = r(s, 1024 + (act * i)) in
  let phase = r(s, 522) in
  let cur_gc = r(s, 523) in
  let ll = r(s, 524) in
  let hi = r(s, 525) in
  let lo = r(s, 526) in
  let pcr = r(s, 527) in
  let in_sec = r(s, 528) in
  let exp_sn = r(s, 529) in
  let exp_av = r(s, 530) in
  let saw_eof = r(s, 531) in
  let gc_d = r(s, 532) in
  let gc_v = r(s, 533) in
  let gc_bad = r(s, 534) in
  let gc_done = r(s, 535) in
  let lc = r(s, 536) in
  let sec_c = r(s, 537) in
  let saw_av = r(s, 538) in
  let av_c = r(s, 539) in
  let after0 = r(s, 540) in

  let is_cr = eq(ch, 13) in
  let is_lf = eq(ch, 10) in
  let bare_cr = ne(pcr, 0) * eq(is_lf, 0) in
  let do_cr = act * eq(bare_cr, 0) * is_cr in
  let do_lf = act * eq(bare_cr, 0) * is_lf in
  let do_ch = act * eq(bare_cr, 0) * eq(is_cr, 0) * eq(is_lf, 0) in

  let bad_ctl = lt(ch, 32) + ge(ch, 127) in
  let ch_after = do_ch * eq(bad_ctl, 0) * ne(saw_eof, 0) in
  let ch_long = do_ch * eq(bad_ctl, 0) * eq(saw_eof, 0) * ge(ll, 63) in
  let ch_ok = do_ch * eq(bad_ctl, 0) * eq(saw_eof, 0) * lt(ll, 63) in
  let ch_gc = ch_ok * eq(phase, 0) in
  let is_sp = eq(ch, 32) in
  let take_dig = ge(ch, 48) * le(ch, 57) * eq(gc_done, 0) in
  let nv = gc_v * 10 + (ch - 48) in

  let nlc = lc + 1 in
  let lf_long = do_lf * gt(nlc, 64) in
  let lf_gc = do_lf * le(nlc, 64) * eq(phase, 0) in
  let lf_val = do_lf * le(nlc, 64) * ne(phase, 0) in

  let ok_gc = eq(gc_bad, 0) * gt(gc_d, 0) * le(gc_v, 1071) in
  let lgc_after = lf_gc * ne(saw_eof, 0) in
  let lgc_bad = lf_gc * eq(saw_eof, 0) * eq(ok_gc, 0) in
  let lgc_ok = lf_gc * eq(saw_eof, 0) * ok_gc in
  let bad_sn = lgc_ok * ne(exp_sn, 0) * ne(gc_v, 2) in
  let bad_av = lgc_ok * ne(exp_av, 0) * ne(gc_v, 1) in
  let lgc_good = lgc_ok * eq(bad_sn, 0) * eq(bad_av, 0) in

  let lv_sn = lf_val * ne(exp_sn, 0) in
  let lv_av = lf_val * eq(exp_sn, 0) * ne(exp_av, 0) in
  let lv_g0 = lf_val * eq(exp_sn, 0) * eq(exp_av, 0) * eq(cur_gc, 0) in
  let lv_g9 = lf_val * eq(exp_sn, 0) * eq(exp_av, 0) * eq(cur_gc, 9) * eq(in_sec, 1) in

  let sid = sec_id(ll, hi, lo) in
  let av = acadver_num(ll, hi, lo) in
  let m_eof = is_eof(ll, hi, lo) in
  let m_sec = is_section(ll, hi, lo) in
  let m_end = is_endsec(ll, hi, lo) in
  let m_avk = is_acadver(ll, hi, lo) in

  let new_err =
    (act * bare_cr != 0) ? 2 :
    (do_ch * bad_ctl != 0) ? 2 :
    (ch_after != 0) ? 6 :
    (ch_long != 0) ? 7 :
    (lf_long != 0) ? 7 :
    (lgc_after != 0) ? 6 :
    (lgc_bad != 0) ? 3 :
    (bad_sn != 0) ? 4 :
    (bad_av != 0) ? 5 :
    (lv_sn * eq(sid, 0) != 0) ? 4 :
    (lv_av * eq(av, 0) != 0) ? 5 :
    (lv_g0 * m_eof * ne(in_sec, 0) != 0) ? 4 :
    (lv_g0 * eq(m_eof, 0) * m_sec * ne(in_sec, 0) != 0) ? 4 :
    (lv_g0 * eq(m_eof, 0) * eq(m_sec, 0) * m_end * eq(in_sec, 0) != 0) ? 4 : 0 in

  let err_n = sel(eq(err0, 0) * ne(new_err, 0), new_err, err0) in
  let phase_n = sel(lgc_good, 1, sel(lf_val, 0, phase)) in
  let cur_gc_n = sel(lgc_good, gc_v, cur_gc) in
  let ll_n = sel(do_lf, 0, sel(ch_ok, ll + 1, ll)) in
  let hi_n = sel(do_lf, 0, sel(ch_ok * lt(ll, 4), hi * 256 + ch, hi)) in
  let lo_n = sel(do_lf, 0, sel(ch_ok * ge(ll, 4) * lt(ll, 8), lo * 256 + ch, lo)) in
  let pcr_n = sel(do_cr, 1, sel(do_lf, 0, pcr)) in
  let in_sec_n =
    sel(lv_sn * ne(sid, 0), sid,
    sel(lv_g0 * eq(m_eof, 0) * eq(m_sec, 0) * m_end * ne(in_sec, 0), 0, in_sec)) in
  let exp_sn_n =
    sel(lv_sn * ne(sid, 0), 0,
    sel(lv_g0 * eq(m_eof, 0) * m_sec * eq(in_sec, 0), 1, exp_sn)) in
  let exp_av_n =
    sel(lv_av * ne(av, 0), 0,
    sel(lv_g9 * m_avk, 1, exp_av)) in
  let saw_eof_n = sel(lv_g0 * m_eof * eq(in_sec, 0), 1, saw_eof) in
  let gc_d_n = sel(do_lf, 0, sel(ch_gc * eq(is_sp, 0) * take_dig, gc_d + 1, gc_d)) in
  let gc_v_n = sel(do_lf, 0, sel(ch_gc * eq(is_sp, 0) * take_dig, nv, gc_v)) in
  let gc_bad_n = sel(do_lf, 0, sel(ch_gc * eq(is_sp, 0) * (eq(take_dig, 0) + gt(nv, 1071)), 1, gc_bad)) in
  let gc_done_n = sel(do_lf, 0, sel(ch_gc * is_sp * gt(gc_d, 0), 1, gc_done)) in
  let lc_n = sel(do_lf, nlc, lc) in
  let sec_c_n = sel(lv_g0 * eq(m_eof, 0) * eq(m_sec, 0) * m_end * ne(in_sec, 0), sec_c + 1, sec_c) in
  let saw_av_n = sel(lv_av * ne(av, 0), 1, saw_av) in
  let av_c_n = sel(lv_av * ne(av, 0), av, av_c) in
  let after_n = sel(lgc_after, 1, after0) in

  let s1  = w(s,   521, err_n) in
  let s2  = w(s1,  522, phase_n) in
  let s3  = w(s2,  523, cur_gc_n) in
  let s4  = w(s3,  524, ll_n) in
  let s5  = w(s4,  525, hi_n) in
  let s6  = w(s5,  526, lo_n) in
  let s7  = w(s6,  527, pcr_n) in
  let s8  = w(s7,  528, in_sec_n) in
  let s9  = w(s8,  529, exp_sn_n) in
  let s10 = w(s9,  530, exp_av_n) in
  let s11 = w(s10, 531, saw_eof_n) in
  let s12 = w(s11, 532, gc_d_n) in
  let s13 = w(s12, 533, gc_v_n) in
  let s14 = w(s13, 534, gc_bad_n) in
  let s15 = w(s14, 535, gc_done_n) in
  let s16 = w(s15, 536, lc_n) in
  let s17 = w(s16, 537, sec_c_n) in
  let s18 = w(s17, 538, saw_av_n) in
  let s19 = w(s18, 539, av_c_n) in
  w(s19, 540, after_n);

fn clear_state(s:ints, i:int, extra:int) -> ints = w(s, 520 + i, 0);

fn validate_dxf(s:ints, len:int) -> ints =
  let s0 = iterate(clear_state, 21, s, 0) in
  let s1 = w(s0, 520, len) in
  let e0 = (eq(len, 0) != 0) ? 1 : (gt(len, 256) != 0) ? 7 : 0 in
  let s2 = w(s1, 521, e0) in
  let s3 = iterate(step_byte, 96, s2, len) in
  let e1 = r(s3, 521) in
  let ef =
    (e1 != 0) ? e1 :
    (ne(r(s3, 527), 0) != 0) ? 2 :
    (ne(r(s3, 524), 0) != 0) ? 1 :
    (ne(r(s3, 522), 0) != 0) ? 1 :
    (ne(r(s3, 528), 0) != 0) ? 4 :
    (ne(r(s3, 529), 0) != 0) ? 4 :
    (ne(r(s3, 530), 0) != 0) ? 5 :
    (eq(r(s3, 531), 0) != 0) ? 6 : 0 in
  w(s3, 521, ef);

// Test recording & snapshot-safe summary aggregation
fn rec(s:ints, idx:int, ok:int) -> ints = w(s, 4000 + idx, b2(ok));
fn sum_pass(s:ints, i:int, extra:int) -> ints =
  let k = r(s, 4000 + i) in
  let p = r(s, 1) in
  let d = r(s, 3) in
  let s1 = w(s, 1, p + k) in
  w(s1, 3, d + k * (i + 1));

fn check_ok(s:ints, idx:int, len:int) -> ints =
  let s1 = validate_dxf(s, len) in
  rec(s1, idx, eq(r(s1, 521), 0));

fn check_err(s:ints, idx:int, len:int, want:int) -> ints =
  let s1 = validate_dxf(s, len) in
  rec(s1, idx, eq(r(s1, 521), want));

fn check_ok_av(s:ints, idx:int, len:int, av:int) -> ints =
  let s1 = validate_dxf(s, len) in
  rec(s1, idx, eq(r(s1, 521), 0) * eq(r(s1, 539), av));

fn check_ok_sec(s:ints, idx:int, len:int, sc:int) -> ints =
  let s1 = validate_dxf(s, len) in
  rec(s1, idx, eq(r(s1, 521), 0) * eq(r(s1, 537), sc));

// Compact byte emitters into buffer [1024..]
fn p1(s:ints, o:int, a:int) -> ints = w(s, 1024 + o, a);
fn p2(s:ints, o:int, a:int, b:int) -> ints = p1(p1(s, o, a), o + 1, b);
fn p3(s:ints, o:int, a:int, b:int, c:int) -> ints = p1(p2(s, o, a, b), o + 2, c);
fn p4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints = p2(p2(s, o, a, b), o + 2, c, d);
fn p6(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int) -> ints =
  p2(p4(s, o, a, b, c, d), o + 4, e, f);
fn p8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  p4(p4(s, o, a, b, c, d), o + 4, e, f, g, h);

// Common DXF line tokens (LF-terminated)
fn tok_0(s:ints, o:int) -> ints = p2(s, o, 48, 10);
fn tok_0_crlf(s:ints, o:int) -> ints = p3(s, o, 48, 13, 10);
fn tok_2(s:ints, o:int) -> ints = p2(s, o, 50, 10);
fn tok_9(s:ints, o:int) -> ints = p2(s, o, 57, 10);
fn tok_1(s:ints, o:int) -> ints = p2(s, o, 49, 10);
fn tok_eof(s:ints, o:int) -> ints = p4(s, o, 69, 79, 70, 10);
fn tok_eof_crlf(s:ints, o:int) -> ints = p4(p1(s, o + 4, 10), o, 69, 79, 70, 13);
fn tok_section(s:ints, o:int) -> ints = p8(s, o, 83, 69, 67, 84, 73, 79, 78, 10);
fn tok_endsec(s:ints, o:int) -> ints = p1(p6(s, o, 69, 78, 68, 83, 69, 67), o + 6, 10);
fn tok_header(s:ints, o:int) -> ints = p1(p6(s, o, 72, 69, 65, 68, 69, 82), o + 6, 10);
fn tok_tables(s:ints, o:int) -> ints = p1(p6(s, o, 84, 65, 66, 76, 69, 83), o + 6, 10);
fn tok_blocks(s:ints, o:int) -> ints = p1(p6(s, o, 66, 76, 79, 67, 75, 83), o + 6, 10);
fn tok_entities(s:ints, o:int) -> ints = p1(p8(s, o, 69, 78, 84, 73, 84, 73, 69, 83), o + 8, 10);
fn tok_acadver(s:ints, o:int) -> ints = p1(p8(s, o, 36, 65, 67, 65, 68, 86, 69, 82), o + 8, 10);
fn tok_ac(s:ints, o:int, d1:int, d2:int) -> ints =
  p1(p6(s, o, 65, 67, 49, 48, d1, d2), o + 6, 10);

fn b_eof(s:ints, o:int) -> ints = tok_eof(tok_0(s, o), o + 2);
fn b_open_hdr(s:ints, o:int) -> ints =
  tok_header(tok_2(tok_section(tok_0(s, o), o + 2), o + 10), o + 12);
fn b_endsec(s:ints, o:int) -> ints = tok_endsec(tok_0(s, o), o + 2);
fn b_av(s:ints, o:int, d1:int, d2:int) -> ints =
  tok_ac(tok_1(tok_acadver(tok_9(s, o), o + 2), o + 11), o + 13, d1, d2);
fn b_hdr_av(s:ints, d1:int, d2:int) -> ints =
  b_eof(b_endsec(b_av(b_open_hdr(s, 0), 19, d1, d2), 39), 48);

fn b_sec_tables(s:ints, o:int) -> ints =
  b_endsec(tok_tables(tok_2(tok_section(tok_0(s, o), o + 2), o + 10), o + 12), o + 19);
fn b_sec_blocks(s:ints, o:int) -> ints =
  b_endsec(tok_blocks(tok_2(tok_section(tok_0(s, o), o + 2), o + 10), o + 12), o + 19);
fn b_sec_entities(s:ints, o:int) -> ints =
  b_endsec(tok_entities(tok_2(tok_section(tok_0(s, o), o + 2), o + 10), o + 12), o + 21);

// Batch 1: valid EOF, CRLF, spaces, all 9 $ACADVER tags (t0..t11)
fn run_b1(s:ints) -> ints =
  let s0  = check_ok(b_eof(s, 0), 0, 6) in
  let s1  = check_ok(tok_eof_crlf(tok_0_crlf(s0, 0), 3), 1, 8) in
  let s2  = check_ok_av(b_hdr_av(s1, 48, 57), 2, 54, 9) in
  let s3  = check_ok_av(b_hdr_av(s2, 49, 50), 3, 54, 12) in
  let s4  = check_ok_av(b_hdr_av(s3, 49, 52), 4, 54, 14) in
  let s5  = check_ok_av(b_hdr_av(s4, 49, 53), 5, 54, 15) in
  let s6  = check_ok_av(b_hdr_av(s5, 49, 56), 6, 54, 18) in
  let s7  = check_ok_av(b_hdr_av(s6, 50, 49), 7, 54, 21) in
  let s8  = check_ok_av(b_hdr_av(s7, 50, 52), 8, 54, 24) in
  let s9  = check_ok_av(b_hdr_av(s8, 50, 55), 9, 54, 27) in
  let s10 = check_ok_av(b_hdr_av(s9, 51, 50), 10, 54, 32) in
  let t11 = tok_eof(p4(p1(s10, 4, 10), 0, 32, 32, 48, 32), 5) in
  check_ok(t11, 11, 9);

// Batch 2: multi-section combinations, group codes 0..1071, empty HEADER (t12..t21)
fn run_b2(s:ints) -> ints =
  let s12 = check_ok_sec(b_eof(b_sec_entities(b_sec_blocks(b_sec_tables(s, 0), 28), 56), 86), 12, 92, 3) in
  let s13 = check_ok_sec(b_eof(b_endsec(b_open_hdr(s12, 0), 19), 28), 13, 34, 1) in
  let s14 = check_ok_sec(b_eof(b_sec_tables(s13, 0), 28), 14, 34, 1) in
  let s15 = check_ok_sec(b_eof(b_sec_blocks(s14, 0), 28), 15, 34, 1) in
  let s16 = check_ok_sec(b_eof(b_sec_entities(s15, 0), 30), 16, 36, 1) in
  let s17 = check_ok(b_eof(p3(p4(s16, 0, 49, 48, 55, 49), 4, 10, 88, 10), 7), 17, 13) in
  let s18 = check_ok(b_eof(p1(p8(s17, 0, 49, 48, 48, 10, 65, 99, 68, 98), 8, 10), 9), 18, 15) in
  let s19 = check_ok(b_eof(p3(s18, 0, 49, 10, 10), 3), 19, 9) in
  let t20 = b_eof(b_endsec(b_av(p8(b_open_hdr(s19, 0), 19, 57, 10, 36, 88, 10, 49, 10, 10), 27, 51, 50), 47), 56) in
  let s20 = check_ok_av(t20, 20, 62, 32) in
  let t21 = tok_eof_crlf(tok_0_crlf(p6(s20, 0, 56, 13, 10, 48, 13, 10), 6), 9) in
  check_ok(t21, 21, 14);

// Batch 3: truncation, control chars, bare CR, bad group codes (t22..t33)
fn run_b3(s:ints) -> ints =
  let s22 = check_err(s, 22, 0, 1) in
  let s23 = check_err(p4(s22, 0, 48, 10, 69, 79), 23, 4, 1) in
  let s24 = check_err(tok_0(s23, 0), 24, 2, 1) in
  let s25 = check_err(p2(s24, 0, 48, 13), 25, 2, 2) in
  let s26 = check_err(p6(s25, 0, 48, 13, 69, 79, 70, 10), 26, 6, 2) in
  let s27 = check_err(b_eof(p4(s26, 0, 49, 10, 1, 10), 4), 27, 10, 2) in
  let s28 = check_err(b_eof(p4(s27, 0, 49, 10, 9, 10), 4), 28, 10, 2) in
  let s29 = check_err(b_eof(p4(s28, 0, 49, 10, 127, 10), 4), 29, 10, 2) in
  let s30 = check_err(b_eof(p6(s29, 0, 65, 66, 67, 10, 88, 10), 6), 30, 12, 3) in
  let s31 = check_err(b_eof(p3(s30, 0, 10, 88, 10), 3), 31, 9, 3) in
  let s32 = check_err(b_eof(p3(p4(s31, 0, 49, 48, 55, 50), 4, 10, 88, 10), 7), 32, 13, 3) in
  check_err(b_eof(p4(p1(s32, 4, 10), 0, 45, 49, 10, 88), 5), 33, 11, 3);

// Batch 4: section/ENDSEC, $ACADVER, EOF, trailing bytes, line length (t34..t43)
fn run_b4(s:ints) -> ints =
  let s34 = check_err(b_eof(p6(s, 0, 49, 32, 50, 10, 88, 10), 6), 34, 12, 3) in
  let s35 = check_err(b_eof(b_open_hdr(s34, 0), 19), 35, 25, 4) in
  let s36 = check_err(b_eof(b_endsec(s35, 0), 9), 36, 15, 4) in
  let s37 = check_err(b_eof(b_open_hdr(b_open_hdr(s36, 0), 19), 38), 37, 44, 4) in
  let s38 = check_err(b_eof(p4(tok_2(tok_section(tok_0(s37, 0), 2), 10), 12, 66, 65, 68, 10), 16), 38, 22, 4) in
  let s39 = check_err(b_eof(tok_header(p2(tok_section(tok_0(s38, 0), 2), 10, 51, 10), 12), 19), 39, 25, 4) in
  let s40 = check_err(b_hdr_av(s39, 57, 57), 40, 54, 5) in
  let t41 = b_eof(b_endsec(tok_ac(tok_2(tok_acadver(tok_9(b_open_hdr(s40, 0), 19), 21), 30), 32, 51, 50), 39), 48) in
  let s41 = check_err(t41, 41, 54, 5) in
  let s42 = check_err(b_endsec(b_open_hdr(s41, 0), 19), 42, 28, 6) in
  check_err(b_eof(b_eof(s42, 0), 6), 43, 12, 6);

fn main(mem:ints) -> ints =
  let s0 = w(mem, 0, 1146635824) in // 0x44584630 ("DXF0")
  let s1 = w(s0, 1, 0) in
  let s2 = w(s1, 2, 44) in
  let s3 = w(s2, 3, 0) in
  let s4 = run_b1(s3) in
  let s5 = run_b2(s4) in
  let s6 = run_b3(s5) in
  let s7 = run_b4(s6) in
  let s8 = iterate(sum_pass, 44, s7, 0) in
  s8;
