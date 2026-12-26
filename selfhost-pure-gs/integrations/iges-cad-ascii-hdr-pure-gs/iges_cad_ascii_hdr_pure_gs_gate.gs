// IGES (.IGS/.IGES) 80-Column Fixed-Width ASCII Record Sequence & Terminate Counts Validator
// Pure-GS zero-libc static ELF64 | Strict linear s:ints | Flat iterate | No nested iterate
// Output HDR (s[0..7]): (magic=1229407571 "IGES", ver=1, err, total=44, passed, exp_pass=44, hdr_len=80, flags=16)
// State slots s[16..26]: 16=pos, 17=cur_sec, 18=cnt_s, 19=cnt_g, 20=cnt_d, 21=cnt_p, 22=cnt_t, 23=err, 24=done, 25=blen, 26=base
// Scratch byte buffer: s[400..1599] (1 ASCII byte per i32 slot)
// Per-vector diagnostics: s[300..343] (0=PASS, else got_err*100 + exp_err + 1)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn is_print(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;

fn chk10(s:ints, p:int) -> int =
  is_print(r(s, p)) & is_print(r(s, p + 1)) & is_print(r(s, p + 2)) & is_print(r(s, p + 3)) & is_print(r(s, p + 4)) &
  is_print(r(s, p + 5)) & is_print(r(s, p + 6)) & is_print(r(s, p + 7)) & is_print(r(s, p + 8)) & is_print(r(s, p + 9));

fn chk80(s:ints, p:int) -> int =
  chk10(s, p) & chk10(s, p + 10) & chk10(s, p + 20) & chk10(s, p + 30) &
  chk10(s, p + 40) & chk10(s, p + 50) & chk10(s, p + 60) & chk10(s, p + 70);

fn sec_rank(ch:int) -> int =
  ch == 83 ? 0 : (ch == 71 ? 1 : (ch == 68 ? 2 : (ch == 80 ? 3 : (ch == 84 ? 4 : -1))));

// Right-aligned 7-char decimal field parser (optional leading spaces, then 1+ ASCII digits)
// State encoding: started*20000000 + val, or -1 on error
fn pf_step(st:int, ch:int) -> int =
  let started = st >= 20000000 ? 1 : 0 in
  let val = started == 1 ? (st - 20000000) : st in
  st < 0 ? -1 :
    (ch == 32 ? (started == 1 ? -1 : st) :
      ((ch >= 48 && ch <= 57) ? (20000000 + val * 10 + (ch - 48)) : -1));

fn parse_field7(s:ints, p:int) -> int =
  let st0 = pf_step(0, r(s, p)) in
  let st1 = pf_step(st0, r(s, p + 1)) in
  let st2 = pf_step(st1, r(s, p + 2)) in
  let st3 = pf_step(st2, r(s, p + 3)) in
  let st4 = pf_step(st3, r(s, p + 4)) in
  let st5 = pf_step(st4, r(s, p + 5)) in
  let st6 = pf_step(st5, r(s, p + 6)) in
  st6 >= 20000000 ? (st6 - 20000000) : -1;

fn set_err(s:ints, code:int) -> ints =
  let s1 = w(s, 23, code) in
  w(s1, 24, 1);

fn check_terminate(s:ints, p:int) -> ints =
  let m_ok = (r(s, p) == 83 && r(s, p + 8) == 71 && r(s, p + 16) == 68 && r(s, p + 24) == 80) ? 1 : 0 in
  let ts = parse_field7(s, p + 1) in
  let tg = parse_field7(s, p + 9) in
  let td = parse_field7(s, p + 17) in
  let tp = parse_field7(s, p + 25) in
  let f_ok = (m_ok == 1 && ts >= 0 && tg >= 0 && td >= 0 && tp >= 0) ? 1 : 0 in
  let c_ok = (ts == r(s, 18) && tg == r(s, 19) && td == r(s, 20) && tp == r(s, 21)) ? 1 : 0 in
  let ecode = f_ok == 0 ? 9 : (c_ok == 0 ? 10 : 0) in
  let s1 = ecode == 0 ? w(s, 22, 1) : w(s, 23, ecode) in
  let fin = (ecode != 0 || r(s1, 16) >= r(s1, 25)) ? 1 : 0 in
  w(s1, 24, fin);

fn inc_sec_slot(s:ints, rv:int) -> ints =
  let slot = 18 + rv in
  let nv = r(s, slot) + 1 in
  let s1 = w(s, 17, rv) in
  w(s1, slot, nv);

fn iges_commit_sec(s:ints, p:int, rv:int, seq:int) -> ints =
  let prev = r(s, 17) in
  let old_t = r(s, 22) in
  let cs = r(s, 18) in
  let cg = r(s, 19) in
  let cd = r(s, 20) in
  let cp = r(s, 21) in
  let exp_seq = (rv == 0 ? cs : (rv == 1 ? cg : (rv == 2 ? cd : (rv == 3 ? cp : old_t)))) + 1 in
  let err = rv < 0 ? 4 : ((rv < prev || old_t > 0) ? 5 : (seq < 0 ? 6 : (seq != exp_seq ? 7 : 0))) in
  err != 0 ? set_err(s, err) : (rv == 4 ? check_terminate(w(s, 17, 4), p) : inc_sec_slot(s, rv));

fn iges_line_body(s:ints, p:int, next_pos:int) -> ints =
  let s0 = w(s, 16, next_pos) in
  let aok = chk80(s0, p) in
  let rv = sec_rank(r(s0, p + 72)) in
  let seq = parse_field7(s0, p + 73) in
  aok == 0 ? set_err(s0, 3) : iges_commit_sec(s0, p, rv, seq);

fn iges_step(s:ints, i:int) -> ints =
  let done = r(s, 24) in
  let off = r(s, 16) in
  let blen = r(s, 25) in
  let base = r(s, 26) in
  let p = base + off in
  let rem = blen - off in
  let b80 = rem >= 81 ? r(s, p + 80) : 0 in
  let b81 = rem >= 82 ? r(s, p + 81) : 0 in
  let is_lf = (rem >= 81 && b80 == 10) ? 1 : 0 in
  let is_crlf = (rem >= 82 && b80 == 13 && b81 == 10) ? 1 : 0 in
  done != 0 ? s :
    (off >= blen ? (r(s, 22) == 1 ? w(s, 24, 1) : set_err(s, 8)) :
      (is_lf == 1 ? iges_line_body(s, p, off + 81) :
        (is_crlf == 1 ? iges_line_body(s, p, off + 82) : set_err(s, 2))));

fn iges_validate(s:ints, base:int, blen:int) -> ints =
  let s0 = w(s, 16, 0) in
  let s1 = w(s0, 17, -1) in
  let s2 = w(s1, 18, 0) in
  let s3 = w(s2, 19, 0) in
  let s4 = w(s3, 20, 0) in
  let s5 = w(s4, 21, 0) in
  let s6 = w(s5, 22, 0) in
  let s7 = w(s6, 23, 0) in
  let s8 = w(s7, 24, 0) in
  let s9 = w(s8, 25, blen) in
  let s10 = w(s9, 26, base) in
  blen < 81 ? set_err(s10, 1) : iterate(iges_step, 16, s10);

fn sp10(s:ints, p:int) -> ints =
  let s0 = w(s, p, 32) in let s1 = w(s0, p + 1, 32) in let s2 = w(s1, p + 2, 32) in
  let s3 = w(s2, p + 3, 32) in let s4 = w(s3, p + 4, 32) in let s5 = w(s4, p + 5, 32) in
  let s6 = w(s5, p + 6, 32) in let s7 = w(s6, p + 7, 32) in let s8 = w(s7, p + 8, 32) in
  w(s8, p + 9, 32);

fn z10(s:ints, p:int) -> ints =
  let s0 = w(s, p, 48) in let s1 = w(s0, p + 1, 48) in let s2 = w(s1, p + 2, 48) in
  let s3 = w(s2, p + 3, 48) in let s4 = w(s3, p + 4, 48) in let s5 = w(s4, p + 5, 48) in
  let s6 = w(s5, p + 6, 48) in let s7 = w(s6, p + 7, 48) in let s8 = w(s7, p + 8, 48) in
  w(s8, p + 9, 48);

fn z6(s:ints, p:int) -> ints =
  let s0 = w(s, p, 48) in let s1 = w(s0, p + 1, 48) in let s2 = w(s1, p + 2, 48) in
  let s3 = w(s2, p + 3, 48) in let s4 = w(s3, p + 4, 48) in w(s4, p + 5, 48);

fn fill_sp80(s:ints, p:int) -> ints =
  let s0 = sp10(s, p) in let s1 = sp10(s0, p + 10) in let s2 = sp10(s1, p + 20) in
  let s3 = sp10(s2, p + 30) in let s4 = sp10(s3, p + 40) in let s5 = sp10(s4, p + 50) in
  let s6 = sp10(s5, p + 60) in sp10(s6, p + 70);

fn put_crlf(s:ints, p:int) -> ints = w(w(s, p, 13), p + 1, 10);

fn wr_line(s:ints, p:int, sec:int, seq:int, eol:int) -> ints =
  let s0 = fill_sp80(s, p) in
  let s1 = w(s0, p + 72, sec) in
  let s2 = w(s1, p + 79, 48 + seq) in
  eol == 1 ? w(s2, p + 80, 10) : (eol == 2 ? put_crlf(s2, p + 80) : s2);

fn wr_tpad(s:ints, p:int) -> ints =
  let s0 = z10(s, p) in let s1 = z10(s0, p + 10) in let s2 = z10(s1, p + 20) in
  w(w(s2, p + 30, 48), p + 31, 48);

fn wr_tline(s:ints, p:int, cs:int, cg:int, cd:int, cp:int, seq:int, eol:int, zpad:int) -> ints =
  let s0 = wr_line(s, p, 84, seq, eol) in
  let s1 = zpad == 1 ? wr_tpad(s0, p) : s0 in
  let s2 = w(s1, p, 83) in
  let s3 = w(s2, p + 7, 48 + cs) in
  let s4 = w(s3, p + 8, 71) in
  let s5 = w(s4, p + 15, 48 + cg) in
  let s6 = w(s5, p + 16, 68) in
  let s7 = w(s6, p + 23, 48 + cd) in
  let s8 = w(s7, p + 24, 80) in
  let s9 = w(s8, p + 31, 48 + cp) in
  zpad == 1 ? z6(s9, p + 73) : s9;

fn bld_step(s:ints, i:int) -> ints =
  let step = r(s, 27) in
  let ns = r(s, 28) in
  let ng = r(s, 29) in
  let nd = r(s, 30) in
  let np = r(s, 31) in
  let eol = r(s, 32) in
  let zpad = r(s, 33) in
  let tot = ns + ng + nd + np in
  let p = 400 + i * step in
  i < ns ? wr_line(s, p, 83, i + 1, eol) :
    (i < ns + ng ? wr_line(s, p, 71, i - ns + 1, eol) :
      (i < ns + ng + nd ? wr_line(s, p, 68, i - ns - ng + 1, eol) :
        (i < tot ? wr_line(s, p, 80, i - ns - ng - nd + 1, eol) :
          (i == tot ? wr_tline(s, p, ns, ng, nd, np, 1, eol, zpad) : s))));

fn build_std(s:ints, ns:int, ng:int, nd:int, np:int, eol:int, zpad:int) -> ints =
  let step = eol == 2 ? 82 : 81 in
  let s0 = w(s, 27, step) in
  let s1 = w(s0, 28, ns) in
  let s2 = w(s1, 29, ng) in
  let s3 = w(s2, 30, nd) in
  let s4 = w(s3, 31, np) in
  let s5 = w(s4, 32, eol) in
  let s6 = w(s5, 33, zpad) in
  iterate(bld_step, 12, s6);

fn std_len(ns:int, ng:int, nd:int, np:int, eol:int) -> int =
  (ns + ng + nd + np + 1) * (eol == 2 ? 82 : 81);

fn rec_vec(s:ints, idx:int, got:int, exp:int) -> ints =
  let ok = got == exp ? 1 : 0 in
  let s1 = w(s, 300 + idx, ok == 1 ? 0 : (got * 100 + exp + 1)) in
  let np = r(s1, 4) + ok in
  w(s1, 4, np);

fn run_raw(s:ints, idx:int, blen:int, exp:int) -> ints =
  let sr = iges_validate(s, 400, blen) in
  rec_vec(sr, idx, r(sr, 23), exp);

fn run_std(s:ints, idx:int, ns:int, ng:int, nd:int, np:int, eol:int, zpad:int, exp:int) -> ints =
  let sb = build_std(s, ns, ng, nd, np, eol, zpad) in
  run_raw(sb, idx, std_len(ns, ng, nd, np, eol), exp);

fn test_p1(s:ints) -> ints =
  let s0 = run_std(s, 0, 1, 1, 2, 1, 1, 0, 0) in
  let s1 = run_std(s0, 1, 1, 1, 2, 1, 2, 0, 0) in
  let s2 = run_std(s1, 2, 2, 2, 4, 2, 1, 0, 0) in
  let m0 = wr_line(s2, 400, 83, 1, 2) in
  let m1 = wr_line(m0, 482, 71, 1, 1) in
  let m2 = wr_line(m1, 563, 68, 1, 2) in
  let m3 = wr_line(m2, 645, 68, 2, 1) in
  let m4 = wr_line(m3, 726, 80, 1, 1) in
  let m5 = wr_tline(m4, 807, 1, 1, 2, 1, 1, 2, 0) in
  let s3 = run_raw(m5, 3, 489, 0) in
  let s4 = run_std(s3, 4, 0, 0, 0, 0, 1, 0, 0) in
  let s5 = run_std(s4, 5, 1, 1, 0, 0, 1, 0, 0) in
  let s6 = run_std(s5, 6, 1, 1, 0, 0, 1, 1, 0) in
  let zb = build_std(s6, 1, 1, 2, 1, 1, 1) in
  let z1 = z6(zb, 473) in
  let s7 = run_raw(z1, 7, 486, 0) in
  let ab = build_std(s7, 1, 0, 0, 0, 1, 0) in
  let a1 = w(w(ab, 401, 126), 470, 126) in
  let s8 = run_raw(a1, 8, 162, 0) in
  let s9 = run_std(s8, 9, 0, 1, 2, 1, 1, 0, 0) in
  let s10 = run_std(s9, 10, 1, 0, 2, 1, 1, 0, 0) in
  run_std(s10, 11, 1, 1, 0, 1, 1, 0, 0);

fn test_p2(s:ints) -> ints =
  let s12 = run_raw(s, 12, 0, 1) in
  let b13 = wr_tline(s12, 400, 0, 0, 0, 0, 1, 0, 0) in
  let s13 = run_raw(b13, 13, 80, 1) in
  let b14a = w(wr_line(s13, 400, 83, 1, 0), 479, 10) in
  let b14b = wr_tline(b14a, 480, 1, 0, 0, 0, 1, 1, 0) in
  let s14 = run_raw(b14b, 14, 161, 2) in
  let b15a = w(w(wr_line(s14, 400, 83, 1, 0), 480, 65), 481, 10) in
  let s15 = run_raw(b15a, 15, 82, 2) in
  let b16 = build_std(s15, 1, 0, 0, 0, 1, 0) in
  let s16 = run_raw(b16, 16, 161, 2) in
  let b17 = w(build_std(s16, 1, 0, 0, 0, 1, 0), 480, 13) in
  let s17 = run_raw(b17, 17, 162, 2) in
  let b18 = w(w(wr_line(s17, 400, 83, 1, 0), 480, 13), 481, 88) in
  let s18 = run_raw(b18, 18, 82, 2) in
  let b19 = w(build_std(s18, 1, 0, 0, 0, 1, 0), 400, 31) in
  let s19 = run_raw(b19, 19, 162, 3) in
  let b20 = w(build_std(s19, 1, 0, 0, 0, 1, 0), 404, 127) in
  let s20 = run_raw(b20, 20, 162, 3) in
  let b21 = w(build_std(s20, 1, 0, 0, 0, 1, 0), 409, 128) in
  let s21 = run_raw(b21, 21, 162, 3) in
  let b22 = w(build_std(s21, 1, 0, 0, 0, 1, 0), 414, 9) in
  run_raw(b22, 22, 162, 3);

fn test_p3(s:ints) -> ints =
  let b23 = w(build_std(s, 1, 0, 0, 0, 1, 0), 472, 88) in
  let s23 = run_raw(b23, 23, 162, 4) in
  let b24 = w(build_std(s23, 1, 0, 0, 0, 1, 0), 472, 115) in
  let s24 = run_raw(b24, 24, 162, 4) in
  let b25 = w(build_std(s24, 1, 0, 0, 0, 1, 0), 472, 32) in
  let s25 = run_raw(b25, 25, 162, 4) in
  let b26 = wr_tline(wr_line(wr_line(s25, 400, 71, 1, 1), 481, 83, 1, 1), 562, 1, 1, 0, 0, 1, 1, 0) in
  let s26 = run_raw(b26, 26, 243, 5) in
  let b27 = wr_tline(wr_line(wr_line(s26, 400, 68, 1, 1), 481, 71, 1, 1), 562, 0, 1, 1, 0, 1, 1, 0) in
  let s27 = run_raw(b27, 27, 243, 5) in
  let b28 = wr_tline(wr_line(wr_line(s27, 400, 80, 1, 1), 481, 68, 1, 1), 562, 0, 0, 1, 1, 1, 1, 0) in
  let s28 = run_raw(b28, 28, 243, 5) in
  let b29 = wr_tline(build_std(s28, 1, 0, 0, 0, 1, 0), 562, 1, 0, 0, 0, 1, 1, 0) in
  let s29 = run_raw(b29, 29, 243, 5) in
  let b30 = wr_line(build_std(s29, 1, 0, 0, 0, 1, 0), 562, 83, 2, 1) in
  let s30 = run_raw(b30, 30, 243, 5) in
  let b31 = w(build_std(s30, 1, 0, 0, 0, 1, 0), 479, 32) in
  let s31 = run_raw(b31, 31, 162, 6) in
  let b32 = w(w(build_std(s31, 1, 0, 0, 0, 1, 0), 478, 49), 479, 32) in
  let s32 = run_raw(b32, 32, 162, 6) in
  let b33 = w(w(build_std(s32, 1, 0, 0, 0, 1, 0), 478, 49), 479, 65) in
  run_raw(b33, 33, 162, 6);

fn test_p4(s:ints) -> ints =
  let b34 = w(build_std(s, 1, 0, 0, 0, 1, 0), 478, 45) in
  let s34 = run_raw(b34, 34, 162, 6) in
  let b35 = w(build_std(s34, 1, 0, 0, 0, 1, 0), 479, 48) in
  let s35 = run_raw(b35, 35, 162, 7) in
  let b36 = w(build_std(s35, 1, 0, 0, 0, 1, 0), 479, 50) in
  let s36 = run_raw(b36, 36, 162, 7) in
  let b37 = w(build_std(s36, 2, 0, 0, 0, 1, 0), 560, 51) in
  let s37 = run_raw(b37, 37, 243, 7) in
  let b38 = w(build_std(s37, 2, 0, 0, 0, 1, 0), 560, 49) in
  let s38 = run_raw(b38, 38, 243, 7) in
  let b39 = w(build_std(s38, 1, 0, 0, 0, 1, 0), 560, 50) in
  let s39 = run_raw(b39, 39, 162, 7) in
  let b40 = wr_line(wr_line(s39, 400, 83, 1, 1), 481, 71, 1, 1) in
  let s40 = run_raw(b40, 40, 162, 8) in
  let b41 = w(build_std(s40, 1, 0, 0, 0, 1, 0), 481, 88) in
  let s41 = run_raw(b41, 41, 162, 9) in
  let b42 = w(build_std(s41, 1, 0, 0, 0, 1, 0), 488, 88) in
  let s42 = run_raw(b42, 42, 162, 9) in
  let b43 = w(build_std(s42, 1, 0, 0, 0, 1, 0), 488, 50) in
  run_raw(b43, 43, 162, 10);

fn main(s:ints) -> ints =
  let s0 = w(s, 0, 1229407571) in
  let s1 = w(s0, 1, 1) in
  let s2 = w(s1, 2, 0) in
  let s3 = w(s2, 3, 44) in
  let s4 = w(s3, 4, 0) in
  let s5 = w(s4, 5, 44) in
  let s6 = w(s5, 6, 80) in
  let s7 = w(s6, 7, 16) in
  let t1 = test_p1(s7) in
  let t2 = test_p2(t1) in
  let t3 = test_p3(t2) in
  let t4 = test_p4(t3) in
  r(t4, 4) == 44 ? t4 : w(t4, 2, 1);
