// varnish_vcl_hdr_pure_gs_gate.gs
// Pure-GS zero-libc ELF64 Varnish Cache default.vcl validator.
// Strict linear s:ints, flat iterate, zero recursion, zero eager wr() in nested ternaries.
// Run ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

fn rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn wr_if(s:ints, cond:int, idx:int, val:int) -> ints =
  let slot = (cond == 1) ? idx : 7922 in
  wr(s, slot, val);

fn is_digit(c:int) -> int = ((c >= 48) && (c <= 57)) ? 1 : 0;
fn is_alpha(c:int) -> int = (((c >= 65) && (c <= 90)) || ((c >= 97) && (c <= 122))) ? 1 : 0;
fn is_id_start(c:int) -> int = ((is_alpha(c) == 1) || (c == 95)) ? 1 : 0;
fn is_id_char(c:int) -> int = ((is_alpha(c) == 1) || (is_digit(c) == 1) || (c == 95) || (c == 45)) ? 1 : 0;
fn is_tok_char(c:int) -> int = ((is_alpha(c) == 1) || (is_digit(c) == 1) || (c == 95) || (c == 45) || (c == 46)) ? 1 : 0;
fn is_host_char(c:int) -> int = ((is_alpha(c) == 1) || (is_digit(c) == 1) || (c == 95) || (c == 45) || (c == 46) || (c == 58)) ? 1 : 0;
fn is_safe_byte(c:int) -> int = ((c == 9) || (c == 10) || (c == 13) || ((c >= 32) && (c <= 126))) ? 1 : 0;

// State slots:
// 7900: err, 7901: depth (0|1), 7902: btype (0|1=backend|2=sub), 7903: has_vcl
// 7904: has_host, 7905: has_port, 7906: in_cmt (0|1=cmt|2=saw_slash), 7907: in_quote
// 7908: prev_cr, 7909: tok_n (0..4), 7910: cur_len (0..64), 7911: in_tok
// 7912: in_stmt, 7913: q_closed, 7914: q_len, 7915: saw_eq, 7916: saw_lp, 7917: saw_rp
// 7918: t0_len, 7919: t1_len, 7920: t2_len, 7921: t3_len, 7922: dummy_sink
// Buffers: t0=7400..7463, t1=7500..7563, t2=7600..7663, t3=7700..7763, qbuf=7800..7863

fn is_t0_vcl(s:ints, kl:int) -> int = ((kl == 3) && (rd(s, 7400) == 118) && (rd(s, 7401) == 99) && (rd(s, 7402) == 108)) ? 1 : 0;
fn is_t0_backend(s:ints, kl:int) -> int = ((kl == 7) && (rd(s, 7400) == 98) && (rd(s, 7401) == 97) && (rd(s, 7402) == 99) && (rd(s, 7403) == 107) && (rd(s, 7404) == 101) && (rd(s, 7405) == 110) && (rd(s, 7406) == 100)) ? 1 : 0;
fn is_t0_sub(s:ints, kl:int) -> int = ((kl == 3) && (rd(s, 7400) == 115) && (rd(s, 7401) == 117) && (rd(s, 7402) == 98)) ? 1 : 0;
fn is_t0_dothost(s:ints, kl:int) -> int = ((kl == 5) && (rd(s, 7400) == 46) && (rd(s, 7401) == 104) && (rd(s, 7402) == 111) && (rd(s, 7403) == 115) && (rd(s, 7404) == 116)) ? 1 : 0;
fn is_t0_dotport(s:ints, kl:int) -> int = ((kl == 5) && (rd(s, 7400) == 46) && (rd(s, 7401) == 112) && (rd(s, 7402) == 111) && (rd(s, 7403) == 114) && (rd(s, 7404) == 116)) ? 1 : 0;
fn is_t0_return(s:ints, kl:int) -> int = ((kl == 6) && (rd(s, 7400) == 114) && (rd(s, 7401) == 101) && (rd(s, 7402) == 116) && (rd(s, 7403) == 117) && (rd(s, 7404) == 114) && (rd(s, 7405) == 110)) ? 1 : 0;

fn is_t1_ver(s:ints, kl:int) -> int = (((kl == 3) && (rd(s, 7500) == 52) && (rd(s, 7501) == 46) && (rd(s, 7502) == 48)) || ((kl == 3) && (rd(s, 7500) == 52) && (rd(s, 7501) == 46) && (rd(s, 7502) == 49))) ? 1 : 0;
fn is_t1_sub_name(s:ints, kl:int) -> int = (((kl == 8) && (rd(s, 7500) == 118) && (rd(s, 7501) == 99) && (rd(s, 7502) == 108) && (rd(s, 7503) == 95) && (rd(s, 7504) == 114) && (rd(s, 7505) == 101) && (rd(s, 7506) == 99) && (rd(s, 7507) == 118)) || ((kl == 20) && (rd(s, 7500) == 118) && (rd(s, 7501) == 99) && (rd(s, 7502) == 108) && (rd(s, 7503) == 95) && (rd(s, 7504) == 98) && (rd(s, 7505) == 97) && (rd(s, 7506) == 99) && (rd(s, 7507) == 107) && (rd(s, 7508) == 101) && (rd(s, 7509) == 110) && (rd(s, 7510) == 100) && (rd(s, 7511) == 95) && (rd(s, 7512) == 114) && (rd(s, 7513) == 101) && (rd(s, 7514) == 115) && (rd(s, 7515) == 112) && (rd(s, 7516) == 111) && (rd(s, 7517) == 110) && (rd(s, 7518) == 115) && (rd(s, 7519) == 101)) || ((kl == 11) && (rd(s, 7500) == 118) && (rd(s, 7501) == 99) && (rd(s, 7502) == 108) && (rd(s, 7503) == 95) && (rd(s, 7504) == 100) && (rd(s, 7505) == 101) && (rd(s, 7506) == 108) && (rd(s, 7507) == 105) && (rd(s, 7508) == 118) && (rd(s, 7509) == 101) && (rd(s, 7510) == 114))) ? 1 : 0;
fn is_t1_action(s:ints, kl:int) -> int = (((kl == 4) && (rd(s, 7500) == 112) && (rd(s, 7501) == 97) && (rd(s, 7502) == 115) && (rd(s, 7503) == 115)) || ((kl == 4) && (rd(s, 7500) == 112) && (rd(s, 7501) == 105) && (rd(s, 7502) == 112) && (rd(s, 7503) == 101)) || ((kl == 4) && (rd(s, 7500) == 104) && (rd(s, 7501) == 97) && (rd(s, 7502) == 115) && (rd(s, 7503) == 104)) || ((kl == 7) && (rd(s, 7500) == 100) && (rd(s, 7501) == 101) && (rd(s, 7502) == 108) && (rd(s, 7503) == 105) && (rd(s, 7504) == 118) && (rd(s, 7505) == 101) && (rd(s, 7506) == 114))) ? 1 : 0;

fn valid_ident_t1(s:ints, kl:int) -> int =
  let ok0 = ((kl >= 1) && (kl <= 64) && (is_id_start(rd(s, 7500)) == 1)) ? 1 : 0 in
  let ok1 = ((kl < 2) || (is_id_char(rd(s, 7501)) == 1)) ? 1 : 0 in
  let ok2 = ((kl < 3) || (is_id_char(rd(s, 7502)) == 1)) ? 1 : 0 in
  let ok3 = ((kl < 4) || (is_id_char(rd(s, 7503)) == 1)) ? 1 : 0 in
  let ok4 = ((kl < 5) || (is_id_char(rd(s, 7504)) == 1)) ? 1 : 0 in
  let ok5 = ((kl < 6) || (is_id_char(rd(s, 7505)) == 1)) ? 1 : 0 in
  let ok6 = ((kl < 7) || (is_id_char(rd(s, 7506)) == 1)) ? 1 : 0 in
  let ok7 = ((kl < 8) || (is_id_char(rd(s, 7507)) == 1)) ? 1 : 0 in
  ((ok0 == 1) && (ok1 == 1) && (ok2 == 1) && (ok3 == 1) && (ok4 == 1) && (ok5 == 1) && (ok6 == 1) && (ok7 == 1)) ? 1 : 0;

fn hch_ok(s:ints, ql:int, k:int) -> int = (k >= ql) ? 1 : is_host_char(rd(s, 7800 + k));

fn valid_q_host(s:ints, ql:int) -> int =
  ((ql >= 1) && (ql <= 64)
   && (hch_ok(s,ql,0)==1) && (hch_ok(s,ql,1)==1) && (hch_ok(s,ql,2)==1) && (hch_ok(s,ql,3)==1)
   && (hch_ok(s,ql,4)==1) && (hch_ok(s,ql,5)==1) && (hch_ok(s,ql,6)==1) && (hch_ok(s,ql,7)==1)
   && (hch_ok(s,ql,8)==1) && (hch_ok(s,ql,9)==1) && (hch_ok(s,ql,10)==1) && (hch_ok(s,ql,11)==1)
   && (hch_ok(s,ql,12)==1) && (hch_ok(s,ql,13)==1) && (hch_ok(s,ql,14)==1) && (hch_ok(s,ql,15)==1)) ? 1 : 0;

fn valid_q_port(s:ints, ql:int) -> int =
  let d0 = (ql >= 1) ? is_digit(rd(s, 7800)) : 0 in
  let d1 = (ql >= 2) ? is_digit(rd(s, 7801)) : 1 in
  let d2 = (ql >= 3) ? is_digit(rd(s, 7802)) : 1 in
  let d3 = (ql >= 4) ? is_digit(rd(s, 7803)) : 1 in
  let d4 = (ql >= 5) ? is_digit(rd(s, 7804)) : 1 in
  let ok = ((ql >= 1) && (ql <= 5) && (d0 == 1) && (d1 == 1) && (d2 == 1) && (d3 == 1) && (d4 == 1)) ? 1 : 0 in
  let v0 = (ql >= 1) ? (rd(s, 7800) - 48) : 0 in
  let v1 = (ql >= 2) ? (v0 * 10 + (rd(s, 7801) - 48)) : v0 in
  let v2 = (ql >= 3) ? (v1 * 10 + (rd(s, 7802) - 48)) : v1 in
  let v3 = (ql >= 4) ? (v2 * 10 + (rd(s, 7803) - 48)) : v2 in
  let v4 = (ql >= 5) ? (v3 * 10 + (rd(s, 7804) - 48)) : v3 in
  ((ok == 1) && (v4 >= 1) && (v4 <= 65535)) ? 1 : 0;

fn clear_stmt_if(s:ints, go:int) -> ints =
  let s1 = wr_if(s, go, 7909, 0) in
  let s2 = wr_if(s1, go, 7910, 0) in
  let s3 = wr_if(s2, go, 7911, 0) in
  let s4 = wr_if(s3, go, 7912, 0) in
  let s5 = wr_if(s4, go, 7913, 0) in
  let s6 = wr_if(s5, go, 7914, 0) in
  let s7 = wr_if(s6, go, 7915, 0) in
  let s8 = wr_if(s7, go, 7916, 0) in
  let s9 = wr_if(s8, go, 7917, 0) in
  let s10 = wr_if(s9, go, 7918, 0) in
  let s11 = wr_if(s10, go, 7919, 0) in
  let s12 = wr_if(s11, go, 7920, 0) in
  wr_if(s12, go, 7921, 0);

fn end_tok_if(s:ints, go:int) -> ints =
  let in_t = rd(s, 7911) in
  let tn = rd(s, 7909) in
  let cl = rd(s, 7910) in
  let do_end = ((go == 1) && (in_t == 1)) ? 1 : 0 in
  let slot = (tn == 0) ? 7918 : ((tn == 1) ? 7919 : ((tn == 2) ? 7920 : 7921)) in
  let s1 = wr_if(s, ((do_end == 1) && (tn < 4)) ? 1 : 0, slot, cl) in
  let s2 = wr_if(s1, do_end, 7909, tn + 1) in
  let s3 = wr_if(s2, do_end, 7910, 0) in
  wr_if(s3, do_end, 7911, 0);

fn push_tok_if(s:ints, go:int, c:int) -> ints =
  let tn = rd(s, 7909) in
  let cl = rd(s, 7910) in
  let bad = ((go == 1) && ((tn >= 4) || (cl >= 64))) ? 1 : 0 in
  let ok = ((go == 1) && (bad == 0)) ? 1 : 0 in
  let base = (tn == 0) ? 7400 : ((tn == 1) ? 7500 : ((tn == 2) ? 7600 : 7700)) in
  let s1 = wr_if(s, ok, base + cl, c) in
  let s2 = wr_if(s1, ok, 7910, cl + 1) in
  let s3 = wr_if(s2, ok, 7911, 1) in
  let s4 = wr_if(s3, ok, 7912, 1) in
  wr_if(s4, bad, 7900, 1);

fn push_q_if(s:ints, go:int, c:int) -> ints =
  let ql = rd(s, 7914) in
  let bad = ((go == 1) && (ql >= 64)) ? 1 : 0 in
  let ok = ((go == 1) && (bad == 0)) ? 1 : 0 in
  let s1 = wr_if(s, ok, 7800 + ql, c) in
  let s2 = wr_if(s1, ok, 7914, ql + 1) in
  wr_if(s2, bad, 7900, 1);

fn handle_semi_if(s:ints, go:int) -> ints =
  let s1 = end_tok_if(s, go) in
  let depth = rd(s1, 7901) in
  let btype = rd(s1, 7902) in
  let has_vcl = rd(s1, 7903) in
  let tn = rd(s1, 7909) in
  let t0l = rd(s1, 7918) in
  let t1l = rd(s1, 7919) in
  let qc = rd(s1, 7913) in
  let ql = rd(s1, 7914) in
  let eq = rd(s1, 7915) in
  let lp = rd(s1, 7916) in
  let rp = rd(s1, 7917) in
  let top_ok = ((go == 1) && (depth == 0) && (has_vcl == 0) && (tn == 2) && (eq == 0) && (lp == 0) && (rp == 0) && (qc == 0)
                && (is_t0_vcl(s1, t0l) == 1) && (is_t1_ver(s1, t1l) == 1)) ? 1 : 0 in
  let be_h = ((go == 1) && (depth == 1) && (btype == 1) && (tn == 1) && (eq == 1) && (lp == 0) && (rp == 0) && (qc == 1)
              && (is_t0_dothost(s1, t0l) == 1) && (valid_q_host(s1, ql) == 1)) ? 1 : 0 in
  let be_p = ((go == 1) && (depth == 1) && (btype == 1) && (tn == 1) && (eq == 1) && (lp == 0) && (rp == 0) && (qc == 1)
              && (is_t0_dotport(s1, t0l) == 1) && (valid_q_port(s1, ql) == 1)) ? 1 : 0 in
  let sub_ok = ((go == 1) && (depth == 1) && (btype == 2) && (tn == 2) && (eq == 0) && (lp == 1) && (rp == 1) && (qc == 0)
                && (is_t0_return(s1, t0l) == 1) && (is_t1_action(s1, t1l) == 1)) ? 1 : 0 in
  let any_ok = ((top_ok == 1) || (be_h == 1) || (be_p == 1) || (sub_ok == 1)) ? 1 : 0 in
  let bad = ((go == 1) && (any_ok == 0)) ? 1 : 0 in
  let s2 = wr_if(s1, top_ok, 7903, 1) in
  let s3 = wr_if(s2, be_h, 7904, 1) in
  let s4 = wr_if(s3, be_p, 7905, 1) in
  let s5 = wr_if(s4, bad, 7900, 1) in
  clear_stmt_if(s5, any_ok);

fn handle_lbrace_if(s:ints, go:int) -> ints =
  let s1 = end_tok_if(s, go) in
  let depth = rd(s1, 7901) in
  let has_vcl = rd(s1, 7903) in
  let tn = rd(s1, 7909) in
  let eq = rd(s1, 7915) in
  let lp = rd(s1, 7916) in
  let rp = rd(s1, 7917) in
  let qc = rd(s1, 7913) in
  let t0l = rd(s1, 7918) in
  let t1l = rd(s1, 7919) in
  let hdr_ok = ((go == 1) && (depth == 0) && (has_vcl == 1) && (tn == 2) && (eq == 0) && (lp == 0) && (rp == 0) && (qc == 0)) ? 1 : 0 in
  let is_be = ((hdr_ok == 1) && (is_t0_backend(s1, t0l) == 1) && (valid_ident_t1(s1, t1l) == 1)) ? 1 : 0 in
  let is_sub = ((hdr_ok == 1) && (is_t0_sub(s1, t0l) == 1) && (is_t1_sub_name(s1, t1l) == 1)) ? 1 : 0 in
  let any_ok = ((is_be == 1) || (is_sub == 1)) ? 1 : 0 in
  let bad = ((go == 1) && (any_ok == 0)) ? 1 : 0 in
  let s2 = wr_if(s1, any_ok, 7901, 1) in
  let s3 = wr_if(s2, any_ok, 7902, (is_be == 1) ? 1 : 2) in
  let s4 = wr_if(s3, any_ok, 7904, 0) in
  let s5 = wr_if(s4, any_ok, 7905, 0) in
  let s6 = wr_if(s5, bad, 7900, 1) in
  clear_stmt_if(s6, any_ok);

fn handle_rbrace_if(s:ints, go:int) -> ints =
  let s1 = end_tok_if(s, go) in
  let depth = rd(s1, 7901) in
  let btype = rd(s1, 7902) in
  let in_s = rd(s1, 7912) in
  let hh = rd(s1, 7904) in
  let hp = rd(s1, 7905) in
  let bad_cond = ((depth != 1) || (in_s != 0) || ((btype == 1) && ((hh == 0) || (hp == 0)))) ? 1 : 0 in
  let ok = ((go == 1) && (bad_cond == 0)) ? 1 : 0 in
  let bad = ((go == 1) && (bad_cond == 1)) ? 1 : 0 in
  let s2 = wr_if(s1, ok, 7901, 0) in
  let s3 = wr_if(s2, ok, 7902, 0) in
  let s4 = wr_if(s3, ok, 7904, 0) in
  let s5 = wr_if(s4, ok, 7905, 0) in
  let s6 = wr_if(s5, bad, 7900, 1) in
  clear_stmt_if(s6, ok);

fn scan_step(s:ints, i:int, ln:int) -> ints =
  let err = rd(s, 7900) in
  let c = rd(s, i) in
  let prev_cr = rd(s, 7908) in
  let cmt = rd(s, 7906) in
  let inq = rd(s, 7907) in

  let active = (err == 0) ? 1 : 0 in
  let bad_byte = ((active == 1) && (is_safe_byte(c) == 0)) ? 1 : 0 in
  let stray_cr = ((active == 1) && (prev_cr == 1) && (c != 10)) ? 1 : 0 in
  let is_cr = ((active == 1) && (bad_byte == 0) && (stray_cr == 0) && (c == 13)) ? 1 : 0 in
  let clr_cr = ((active == 1) && (bad_byte == 0) && (stray_cr == 0) && (prev_cr == 1) && (c == 10)) ? 1 : 0 in
  let norm = ((active == 1) && (bad_byte == 0) && (stray_cr == 0) && (is_cr == 0)) ? 1 : 0 in

  // Quote mode
  let q_nl = ((norm == 1) && (inq == 1) && (c == 10)) ? 1 : 0 in
  let q_end = ((norm == 1) && (inq == 1) && (c == 34)) ? 1 : 0 in
  let q_ch = ((norm == 1) && (inq == 1) && (c != 10) && (c != 34)) ? 1 : 0 in

  // Comment modes
  let c1_end = ((norm == 1) && (inq == 0) && (cmt == 1) && (c == 10)) ? 1 : 0 in
  let c2_ok = ((norm == 1) && (inq == 0) && (cmt == 2) && (c == 47)) ? 1 : 0 in
  let c2_bad = ((norm == 1) && (inq == 0) && (cmt == 2) && (c != 47)) ? 1 : 0 in

  // Code mode
  let code = ((norm == 1) && (inq == 0) && (cmt == 0)) ? 1 : 0 in
  let go_hash = ((code == 1) && (c == 35)) ? 1 : 0 in
  let go_slash = ((code == 1) && (c == 47)) ? 1 : 0 in
  let go_ws = ((code == 1) && ((c == 32) || (c == 9) || (c == 10))) ? 1 : 0 in
  let go_q = ((code == 1) && (c == 34)) ? 1 : 0 in
  let go_eq = ((code == 1) && (c == 61)) ? 1 : 0 in
  let go_lp = ((code == 1) && (c == 40)) ? 1 : 0 in
  let go_rp = ((code == 1) && (c == 41)) ? 1 : 0 in
  let go_semi = ((code == 1) && (c == 59)) ? 1 : 0 in
  let go_lb = ((code == 1) && (c == 123)) ? 1 : 0 in
  let go_rb = ((code == 1) && (c == 125)) ? 1 : 0 in
  let is_any_spec = ((go_hash == 1) || (go_slash == 1) || (go_ws == 1) || (go_q == 1)
                     || (go_eq == 1) || (go_lp == 1) || (go_rp == 1)
                     || (go_semi == 1) || (go_lb == 1) || (go_rb == 1)) ? 1 : 0 in
  let go_tok = ((code == 1) && (is_any_spec == 0) && (is_tok_char(c) == 1)) ? 1 : 0 in
  let go_bad = ((code == 1) && (is_any_spec == 0) && (is_tok_char(c) == 0)) ? 1 : 0 in

  // Apply mutations linearly (100% eager-safe!)
  let s0 = wr_if(s, ((bad_byte == 1) || (stray_cr == 1) || (q_nl == 1) || (c2_bad == 1) || (go_bad == 1)) ? 1 : 0, 7900, 1) in
  let s1 = wr_if(s0, clr_cr, 7908, 0) in
  let s2 = wr_if(s1, is_cr, 7908, 1) in

  let s3 = wr_if(s2, q_end, 7907, 0) in
  let s4 = wr_if(s3, q_end, 7913, 1) in
  let s5 = push_q_if(s4, q_ch, c) in

  let s6 = wr_if(s5, c1_end, 7906, 0) in
  let s7 = wr_if(s6, c2_ok, 7906, 1) in

  let s8 = end_tok_if(s7, ((go_hash == 1) || (go_slash == 1) || (go_ws == 1) || (go_q == 1)
                           || (go_eq == 1) || (go_lp == 1) || (go_rp == 1)) ? 1 : 0) in
  let s9 = wr_if(s8, go_hash, 7906, 1) in
  let s10 = wr_if(s9, go_slash, 7906, 2) in

  let s11 = wr_if(s10, go_q, 7907, 1) in
  let s12 = wr_if(s11, go_q, 7914, 0) in
  let s13 = wr_if(s12, go_q, 7913, 0) in
  let s14 = wr_if(s13, go_q, 7912, 1) in

  let eq0 = rd(s14, 7915) in
  let lp0 = rd(s14, 7916) in
  let rp0 = rd(s14, 7917) in
  let dup_punct = (((go_eq == 1) && (eq0 == 1)) || ((go_lp == 1) && (lp0 == 1))
                   || ((go_rp == 1) && ((lp0 == 0) || (rp0 == 1)))) ? 1 : 0 in
  let s15 = wr_if(s14, go_eq, 7915, 1) in
  let s16 = wr_if(s15, go_lp, 7916, 1) in
  let s17 = wr_if(s16, go_rp, 7917, 1) in
  let s18 = wr_if(s17, ((go_eq == 1) || (go_lp == 1) || (go_rp == 1)) ? 1 : 0, 7912, 1) in
  let s19 = wr_if(s18, dup_punct, 7900, 1) in

  let s20 = push_tok_if(s19, go_tok, c) in
  let s21 = handle_semi_if(s20, go_semi) in
  let s22 = handle_lbrace_if(s21, go_lb) in
  handle_rbrace_if(s22, go_rb);

fn init_state(s:ints) -> ints =
  let s0 = wr(s, 7900, 0) in let s1 = wr(s0, 7901, 0) in let s2 = wr(s1, 7902, 0) in
  let s3 = wr(s2, 7903, 0) in let s4 = wr(s3, 7904, 0) in let s5 = wr(s4, 7905, 0) in
  let s6 = wr(s5, 7906, 0) in let s7 = wr(s6, 7907, 0) in let s8 = wr(s7, 7908, 0) in
  clear_stmt_if(s8, 1);

fn validate_vcl(s:ints, ln:int) -> ints =
  let s0 = init_state(s) in
  let run_ln = ((ln >= 1) && (ln <= 4096)) ? ln : 0 in
  let sf = iterate(scan_step, run_ln, s0, run_ln) in
  let err = rd(sf, 7900) in let depth = rd(sf, 7901) in let has_vcl = rd(sf, 7903) in
  let cmt = rd(sf, 7906) in let inq = rd(sf, 7907) in let prev_cr = rd(sf, 7908) in
  let in_s = rd(sf, 7912) in
  let ok = ((ln >= 1) && (ln <= 4096) && (err == 0) && (depth == 0) && (has_vcl == 1)
            && (cmt != 2) && (inq == 0) && (prev_cr == 0) && (in_s == 0)) ? 1 : 0 in
  let res = (ok == 1) ? 0 : 1 in
  wr(sf, 7900, res);

fn run_case(s:ints, tid:int, ln:int, expect_ok:int) -> ints =
  let sv = validate_vcl(s, ln) in
  let got_ok = (rd(sv, 7900) == 0) ? 1 : 0 in
  let pass = (got_ok == expect_ok) ? 1 : 0 in
  wr(sv, 7944 + tid, pass);

fn sum_pass(s:ints) -> int =
  rd(s, 7944) + rd(s, 7945) + rd(s, 7946) + rd(s, 7947) + rd(s, 7948) + rd(s, 7949) + rd(s, 7950) + rd(s, 7951) + rd(s, 7952) + rd(s, 7953) + rd(s, 7954) + rd(s, 7955) + rd(s, 7956) + rd(s, 7957) + rd(s, 7958) + rd(s, 7959) + rd(s, 7960) + rd(s, 7961) + rd(s, 7962) + rd(s, 7963) + rd(s, 7964) + rd(s, 7965) + rd(s, 7966) + rd(s, 7967) + rd(s, 7968) + rd(s, 7969) + rd(s, 7970) + rd(s, 7971) + rd(s, 7972) + rd(s, 7973) + rd(s, 7974) + rd(s, 7975) + rd(s, 7976) + rd(s, 7977) + rd(s, 7978) + rd(s, 7979) + rd(s, 7980) + rd(s, 7981) + rd(s, 7982) + rd(s, 7983) + rd(s, 7984) + rd(s, 7985) + rd(s, 7986) + rd(s, 7987) + rd(s, 7988) + rd(s, 7989) + rd(s, 7990) + rd(s, 7991);

fn run_g0(s:ints) -> ints =
  let c0_0 = wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c0_1 = wr(c0_0, 8, 10) in
  let t0 = run_case(c0_1, 0, 9, 1) in
  let c1_0 = wr(wr(wr(wr(wr(wr(wr(wr(t0, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 49), 7, 59) in
  let c1_1 = wr(c1_0, 8, 10) in
  let t1 = run_case(c1_1, 1, 9, 1) in
  let c2_0 = wr(wr(wr(wr(wr(wr(wr(wr(t1, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c2_1 = wr(wr(wr(wr(wr(wr(wr(wr(c2_0, 8, 10), 9, 98), 10, 97), 11, 99), 12, 107), 13, 101), 14, 110), 15, 100) in
  let c2_2 = wr(wr(wr(wr(wr(wr(wr(wr(c2_1, 16, 32), 17, 100), 18, 101), 19, 102), 20, 97), 21, 117), 22, 108), 23, 116) in
  let c2_3 = wr(wr(wr(wr(wr(wr(wr(wr(c2_2, 24, 32), 25, 123), 26, 32), 27, 46), 28, 104), 29, 111), 30, 115), 31, 116) in
  let c2_4 = wr(wr(wr(wr(wr(wr(wr(wr(c2_3, 32, 32), 33, 61), 34, 32), 35, 34), 36, 49), 37, 50), 38, 55), 39, 46) in
  let c2_5 = wr(wr(wr(wr(wr(wr(wr(wr(c2_4, 40, 48), 41, 46), 42, 48), 43, 46), 44, 49), 45, 34), 46, 59), 47, 32) in
  let c2_6 = wr(wr(wr(wr(wr(wr(wr(wr(c2_5, 48, 46), 49, 112), 50, 111), 51, 114), 52, 116), 53, 32), 54, 61), 55, 32) in
  let c2_7 = wr(wr(wr(wr(wr(wr(wr(wr(c2_6, 56, 34), 57, 56), 58, 48), 59, 56), 60, 48), 61, 34), 62, 59), 63, 32) in
  let c2_8 = wr(wr(c2_7, 64, 125), 65, 10) in
  let t2 = run_case(c2_8, 2, 66, 1) in
  let c3_0 = wr(wr(wr(wr(wr(wr(wr(wr(t2, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 49), 7, 59) in
  let c3_1 = wr(wr(wr(wr(wr(wr(wr(wr(c3_0, 8, 10), 9, 98), 10, 97), 11, 99), 12, 107), 13, 101), 14, 110), 15, 100) in
  let c3_2 = wr(wr(wr(wr(wr(wr(wr(wr(c3_1, 16, 32), 17, 97), 18, 112), 19, 112), 20, 95), 21, 49), 22, 32), 23, 123) in
  let c3_3 = wr(wr(wr(wr(wr(wr(wr(wr(c3_2, 24, 32), 25, 46), 26, 104), 27, 111), 28, 115), 29, 116), 30, 32), 31, 61) in
  let c3_4 = wr(wr(wr(wr(wr(wr(wr(wr(c3_3, 32, 32), 33, 34), 34, 98), 35, 97), 36, 99), 37, 107), 38, 101), 39, 110) in
  let c3_5 = wr(wr(wr(wr(wr(wr(wr(wr(c3_4, 40, 100), 41, 46), 42, 105), 43, 110), 44, 116), 45, 101), 46, 114), 47, 110) in
  let c3_6 = wr(wr(wr(wr(wr(wr(wr(wr(c3_5, 48, 97), 49, 108), 50, 34), 51, 59), 52, 32), 53, 46), 54, 112), 55, 111) in
  let c3_7 = wr(wr(wr(wr(wr(wr(wr(wr(c3_6, 56, 114), 57, 116), 58, 32), 59, 61), 60, 32), 61, 34), 62, 52), 63, 52) in
  let c3_8 = wr(wr(wr(wr(wr(wr(c3_7, 64, 51), 65, 34), 66, 59), 67, 32), 68, 125), 69, 10) in
  let t3 = run_case(c3_8, 3, 70, 1) in
  let c4_0 = wr(wr(wr(wr(wr(wr(wr(wr(t3, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c4_1 = wr(wr(wr(wr(wr(wr(wr(wr(c4_0, 8, 10), 9, 98), 10, 97), 11, 99), 12, 107), 13, 101), 14, 110), 15, 100) in
  let c4_2 = wr(wr(wr(wr(wr(wr(wr(wr(c4_1, 16, 32), 17, 98), 18, 32), 19, 123), 20, 32), 21, 46), 22, 104), 23, 111) in
  let c4_3 = wr(wr(wr(wr(wr(wr(wr(wr(c4_2, 24, 115), 25, 116), 26, 32), 27, 61), 28, 32), 29, 34), 30, 49), 31, 48) in
  let c4_4 = wr(wr(wr(wr(wr(wr(wr(wr(c4_3, 32, 46), 33, 48), 34, 46), 35, 48), 36, 46), 37, 49), 38, 34), 39, 59) in
  let c4_5 = wr(wr(wr(wr(wr(wr(wr(wr(c4_4, 40, 32), 41, 46), 42, 112), 43, 111), 44, 114), 45, 116), 46, 32), 47, 61) in
  let c4_6 = wr(wr(wr(wr(wr(wr(wr(wr(c4_5, 48, 32), 49, 34), 50, 49), 51, 34), 52, 59), 53, 32), 54, 125), 55, 10) in
  let t4 = run_case(c4_6, 4, 56, 1) in
  let c5_0 = wr(wr(wr(wr(wr(wr(wr(wr(t4, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c5_1 = wr(wr(wr(wr(wr(wr(wr(wr(c5_0, 8, 10), 9, 98), 10, 97), 11, 99), 12, 107), 13, 101), 14, 110), 15, 100) in
  let c5_2 = wr(wr(wr(wr(wr(wr(wr(wr(c5_1, 16, 32), 17, 98), 18, 32), 19, 123), 20, 32), 21, 46), 22, 104), 23, 111) in
  let c5_3 = wr(wr(wr(wr(wr(wr(wr(wr(c5_2, 24, 115), 25, 116), 26, 32), 27, 61), 28, 32), 29, 34), 30, 49), 31, 48) in
  let c5_4 = wr(wr(wr(wr(wr(wr(wr(wr(c5_3, 32, 46), 33, 48), 34, 46), 35, 48), 36, 46), 37, 49), 38, 34), 39, 59) in
  let c5_5 = wr(wr(wr(wr(wr(wr(wr(wr(c5_4, 40, 32), 41, 46), 42, 112), 43, 111), 44, 114), 45, 116), 46, 32), 47, 61) in
  let c5_6 = wr(wr(wr(wr(wr(wr(wr(wr(c5_5, 48, 32), 49, 34), 50, 54), 51, 53), 52, 53), 53, 51), 54, 53), 55, 34) in
  let c5_7 = wr(wr(wr(wr(c5_6, 56, 59), 57, 32), 58, 125), 59, 10) in
  let t5 = run_case(c5_7, 5, 60, 1) in
  let c6_0 = wr(wr(wr(wr(wr(wr(wr(wr(t5, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c6_1 = wr(wr(wr(wr(wr(wr(wr(wr(c6_0, 8, 10), 9, 98), 10, 97), 11, 99), 12, 107), 13, 101), 14, 110), 15, 100) in
  let c6_2 = wr(wr(wr(wr(wr(wr(wr(wr(c6_1, 16, 32), 17, 98), 18, 32), 19, 123), 20, 32), 21, 46), 22, 112), 23, 111) in
  let c6_3 = wr(wr(wr(wr(wr(wr(wr(wr(c6_2, 24, 114), 25, 116), 26, 32), 27, 61), 28, 32), 29, 34), 30, 56), 31, 48) in
  let c6_4 = wr(wr(wr(wr(wr(wr(wr(wr(c6_3, 32, 34), 33, 59), 34, 32), 35, 46), 36, 104), 37, 111), 38, 115), 39, 116) in
  let c6_5 = wr(wr(wr(wr(wr(wr(wr(wr(c6_4, 40, 32), 41, 61), 42, 32), 43, 34), 44, 101), 45, 120), 46, 97), 47, 109) in
  let c6_6 = wr(wr(wr(wr(wr(wr(wr(wr(c6_5, 48, 112), 49, 108), 50, 101), 51, 46), 52, 99), 53, 111), 54, 109), 55, 34) in
  let c6_7 = wr(wr(wr(wr(c6_6, 56, 59), 57, 32), 58, 125), 59, 10) in
  let t6 = run_case(c6_7, 6, 60, 1) in
  let c7_0 = wr(wr(wr(wr(wr(wr(wr(wr(t6, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c7_1 = wr(wr(wr(wr(wr(wr(wr(wr(c7_0, 8, 10), 9, 115), 10, 117), 11, 98), 12, 32), 13, 118), 14, 99), 15, 108) in
  let c7_2 = wr(wr(wr(wr(wr(wr(wr(wr(c7_1, 16, 95), 17, 114), 18, 101), 19, 99), 20, 118), 21, 32), 22, 123), 23, 32) in
  let c7_3 = wr(wr(wr(wr(wr(wr(wr(wr(c7_2, 24, 114), 25, 101), 26, 116), 27, 117), 28, 114), 29, 110), 30, 32), 31, 40) in
  let c7_4 = wr(wr(wr(wr(wr(wr(wr(wr(c7_3, 32, 112), 33, 97), 34, 115), 35, 115), 36, 41), 37, 59), 38, 32), 39, 125) in
  let c7_5 = wr(c7_4, 40, 10) in
  let t7 = run_case(c7_5, 7, 41, 1) in
  let c8_0 = wr(wr(wr(wr(wr(wr(wr(wr(t7, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c8_1 = wr(wr(wr(wr(wr(wr(wr(wr(c8_0, 8, 10), 9, 115), 10, 117), 11, 98), 12, 32), 13, 118), 14, 99), 15, 108) in
  let c8_2 = wr(wr(wr(wr(wr(wr(wr(wr(c8_1, 16, 95), 17, 114), 18, 101), 19, 99), 20, 118), 21, 32), 22, 123), 23, 32) in
  let c8_3 = wr(wr(wr(wr(wr(wr(wr(wr(c8_2, 24, 114), 25, 101), 26, 116), 27, 117), 28, 114), 29, 110), 30, 32), 31, 40) in
  let c8_4 = wr(wr(wr(wr(wr(wr(wr(wr(c8_3, 32, 112), 33, 105), 34, 112), 35, 101), 36, 41), 37, 59), 38, 32), 39, 125) in
  let c8_5 = wr(c8_4, 40, 10) in
  let t8 = run_case(c8_5, 8, 41, 1) in
  let c9_0 = wr(wr(wr(wr(wr(wr(wr(wr(t8, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c9_1 = wr(wr(wr(wr(wr(wr(wr(wr(c9_0, 8, 10), 9, 115), 10, 117), 11, 98), 12, 32), 13, 118), 14, 99), 15, 108) in
  let c9_2 = wr(wr(wr(wr(wr(wr(wr(wr(c9_1, 16, 95), 17, 114), 18, 101), 19, 99), 20, 118), 21, 32), 22, 123), 23, 32) in
  let c9_3 = wr(wr(wr(wr(wr(wr(wr(wr(c9_2, 24, 114), 25, 101), 26, 116), 27, 117), 28, 114), 29, 110), 30, 32), 31, 40) in
  let c9_4 = wr(wr(wr(wr(wr(wr(wr(wr(c9_3, 32, 104), 33, 97), 34, 115), 35, 104), 36, 41), 37, 59), 38, 32), 39, 125) in
  let c9_5 = wr(c9_4, 40, 10) in
  let t9 = run_case(c9_5, 9, 41, 1) in
  let c10_0 = wr(wr(wr(wr(wr(wr(wr(wr(t9, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c10_1 = wr(wr(wr(wr(wr(wr(wr(wr(c10_0, 8, 10), 9, 115), 10, 117), 11, 98), 12, 32), 13, 118), 14, 99), 15, 108) in
  let c10_2 = wr(wr(wr(wr(wr(wr(wr(wr(c10_1, 16, 95), 17, 100), 18, 101), 19, 108), 20, 105), 21, 118), 22, 101), 23, 114) in
  let c10_3 = wr(wr(wr(wr(wr(wr(wr(wr(c10_2, 24, 32), 25, 123), 26, 32), 27, 114), 28, 101), 29, 116), 30, 117), 31, 114) in
  let c10_4 = wr(wr(wr(wr(wr(wr(wr(wr(c10_3, 32, 110), 33, 32), 34, 40), 35, 100), 36, 101), 37, 108), 38, 105), 39, 118) in
  let c10_5 = wr(wr(wr(wr(wr(wr(wr(c10_4, 40, 101), 41, 114), 42, 41), 43, 59), 44, 32), 45, 125), 46, 10) in
  let t10 = run_case(c10_5, 10, 47, 1) in
  let c11_0 = wr(wr(wr(wr(wr(wr(wr(wr(t10, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c11_1 = wr(wr(wr(wr(wr(wr(wr(wr(c11_0, 8, 10), 9, 115), 10, 117), 11, 98), 12, 32), 13, 118), 14, 99), 15, 108) in
  let c11_2 = wr(wr(wr(wr(wr(wr(wr(wr(c11_1, 16, 95), 17, 98), 18, 97), 19, 99), 20, 107), 21, 101), 22, 110), 23, 100) in
  let c11_3 = wr(wr(wr(wr(wr(wr(wr(wr(c11_2, 24, 95), 25, 114), 26, 101), 27, 115), 28, 112), 29, 111), 30, 110), 31, 115) in
  let c11_4 = wr(wr(wr(wr(wr(wr(wr(wr(c11_3, 32, 101), 33, 32), 34, 123), 35, 32), 36, 114), 37, 101), 38, 116), 39, 117) in
  let c11_5 = wr(wr(wr(wr(wr(wr(wr(wr(c11_4, 40, 114), 41, 110), 42, 32), 43, 40), 44, 100), 45, 101), 46, 108), 47, 105) in
  let c11_6 = wr(wr(wr(wr(wr(wr(wr(wr(c11_5, 48, 118), 49, 101), 50, 114), 51, 41), 52, 59), 53, 32), 54, 125), 55, 10) in
  let t11 = run_case(c11_6, 11, 56, 1) in
  t11;
fn run_g1(s:ints) -> ints =
  let c12_0 = wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 49), 7, 59) in
  let c12_1 = wr(wr(wr(wr(wr(wr(wr(wr(c12_0, 8, 10), 9, 98), 10, 97), 11, 99), 12, 107), 13, 101), 14, 110), 15, 100) in
  let c12_2 = wr(wr(wr(wr(wr(wr(wr(wr(c12_1, 16, 32), 17, 100), 18, 32), 19, 123), 20, 32), 21, 46), 22, 104), 23, 111) in
  let c12_3 = wr(wr(wr(wr(wr(wr(wr(wr(c12_2, 24, 115), 25, 116), 26, 32), 27, 61), 28, 32), 29, 34), 30, 49), 31, 50) in
  let c12_4 = wr(wr(wr(wr(wr(wr(wr(wr(c12_3, 32, 55), 33, 46), 34, 48), 35, 46), 36, 48), 37, 46), 38, 49), 39, 34) in
  let c12_5 = wr(wr(wr(wr(wr(wr(wr(wr(c12_4, 40, 59), 41, 32), 42, 46), 43, 112), 44, 111), 45, 114), 46, 116), 47, 32) in
  let c12_6 = wr(wr(wr(wr(wr(wr(wr(wr(c12_5, 48, 61), 49, 32), 50, 34), 51, 56), 52, 48), 53, 48), 54, 48), 55, 34) in
  let c12_7 = wr(wr(wr(wr(wr(wr(wr(wr(c12_6, 56, 59), 57, 32), 58, 125), 59, 10), 60, 115), 61, 117), 62, 98), 63, 32) in
  let c12_8 = wr(wr(wr(wr(wr(wr(wr(wr(c12_7, 64, 118), 65, 99), 66, 108), 67, 95), 68, 114), 69, 101), 70, 99), 71, 118) in
  let c12_9 = wr(wr(wr(wr(wr(wr(wr(wr(c12_8, 72, 32), 73, 123), 74, 32), 75, 114), 76, 101), 77, 116), 78, 117), 79, 114) in
  let c12_10 = wr(wr(wr(wr(wr(wr(wr(wr(c12_9, 80, 110), 81, 32), 82, 40), 83, 104), 84, 97), 85, 115), 86, 104), 87, 41) in
  let c12_11 = wr(wr(wr(wr(wr(wr(wr(wr(c12_10, 88, 59), 89, 32), 90, 125), 91, 10), 92, 115), 93, 117), 94, 98), 95, 32) in
  let c12_12 = wr(wr(wr(wr(wr(wr(wr(wr(c12_11, 96, 118), 97, 99), 98, 108), 99, 95), 100, 98), 101, 97), 102, 99), 103, 107) in
  let c12_13 = wr(wr(wr(wr(wr(wr(wr(wr(c12_12, 104, 101), 105, 110), 106, 100), 107, 95), 108, 114), 109, 101), 110, 115), 111, 112) in
  let c12_14 = wr(wr(wr(wr(wr(wr(wr(wr(c12_13, 112, 111), 113, 110), 114, 115), 115, 101), 116, 32), 117, 123), 118, 32), 119, 114) in
  let c12_15 = wr(wr(wr(wr(wr(wr(wr(wr(c12_14, 120, 101), 121, 116), 122, 117), 123, 114), 124, 110), 125, 32), 126, 40), 127, 100) in
  let c12_16 = wr(wr(wr(wr(wr(wr(wr(wr(c12_15, 128, 101), 129, 108), 130, 105), 131, 118), 132, 101), 133, 114), 134, 41), 135, 59) in
  let c12_17 = wr(wr(wr(wr(wr(wr(wr(wr(c12_16, 136, 32), 137, 125), 138, 10), 139, 115), 140, 117), 141, 98), 142, 32), 143, 118) in
  let c12_18 = wr(wr(wr(wr(wr(wr(wr(wr(c12_17, 144, 99), 145, 108), 146, 95), 147, 100), 148, 101), 149, 108), 150, 105), 151, 118) in
  let c12_19 = wr(wr(wr(wr(wr(wr(wr(wr(c12_18, 152, 101), 153, 114), 154, 32), 155, 123), 156, 32), 157, 114), 158, 101), 159, 116) in
  let c12_20 = wr(wr(wr(wr(wr(wr(wr(wr(c12_19, 160, 117), 161, 114), 162, 110), 163, 32), 164, 40), 165, 100), 166, 101), 167, 108) in
  let c12_21 = wr(wr(wr(wr(wr(wr(wr(wr(c12_20, 168, 105), 169, 118), 170, 101), 171, 114), 172, 41), 173, 59), 174, 32), 175, 125) in
  let c12_22 = wr(c12_21, 176, 10) in
  let t12 = run_case(c12_22, 12, 177, 1) in
  let c13_0 = wr(wr(wr(wr(wr(wr(wr(wr(t12, 0, 35), 1, 32), 2, 104), 3, 101), 4, 97), 5, 100), 6, 101), 7, 114) in
  let c13_1 = wr(wr(wr(wr(wr(wr(wr(wr(c13_0, 8, 32), 9, 99), 10, 111), 11, 109), 12, 109), 13, 101), 14, 110), 15, 116) in
  let c13_2 = wr(wr(wr(wr(wr(wr(wr(wr(c13_1, 16, 10), 17, 118), 18, 99), 19, 108), 20, 32), 21, 52), 22, 46), 23, 48) in
  let c13_3 = wr(wr(c13_2, 24, 59), 25, 10) in
  let t13 = run_case(c13_3, 13, 26, 1) in
  let c14_0 = wr(wr(wr(wr(wr(wr(wr(wr(t13, 0, 47), 1, 47), 2, 32), 3, 115), 4, 108), 5, 97), 6, 115), 7, 104) in
  let c14_1 = wr(wr(wr(wr(wr(wr(wr(wr(c14_0, 8, 32), 9, 99), 10, 111), 11, 109), 12, 109), 13, 101), 14, 110), 15, 116) in
  let c14_2 = wr(wr(wr(wr(wr(wr(wr(wr(c14_1, 16, 10), 17, 118), 18, 99), 19, 108), 20, 32), 21, 52), 22, 46), 23, 49) in
  let c14_3 = wr(wr(c14_2, 24, 59), 25, 10) in
  let t14 = run_case(c14_3, 14, 26, 1) in
  let c15_0 = wr(wr(wr(wr(wr(wr(wr(wr(t14, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c15_1 = wr(wr(wr(wr(wr(wr(wr(wr(c15_0, 8, 32), 9, 35), 10, 32), 11, 116), 12, 114), 13, 97), 14, 105), 15, 108) in
  let c15_2 = wr(wr(wr(wr(c15_1, 16, 105), 17, 110), 18, 103), 19, 10) in
  let t15 = run_case(c15_2, 15, 20, 1) in
  let c16_0 = wr(wr(wr(wr(wr(wr(wr(wr(t15, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c16_1 = wr(wr(wr(wr(wr(wr(wr(wr(c16_0, 8, 10), 9, 115), 10, 117), 11, 98), 12, 32), 13, 118), 14, 99), 15, 108) in
  let c16_2 = wr(wr(wr(wr(wr(wr(wr(wr(c16_1, 16, 95), 17, 114), 18, 101), 19, 99), 20, 118), 21, 32), 22, 123), 23, 32) in
  let c16_3 = wr(wr(wr(wr(wr(wr(wr(wr(c16_2, 24, 114), 25, 101), 26, 116), 27, 117), 28, 114), 29, 110), 30, 32), 31, 40) in
  let c16_4 = wr(wr(wr(wr(wr(wr(wr(wr(c16_3, 32, 112), 33, 97), 34, 115), 35, 115), 36, 41), 37, 59), 38, 32), 39, 47) in
  let c16_5 = wr(wr(wr(wr(wr(wr(wr(wr(c16_4, 40, 47), 41, 32), 42, 116), 43, 114), 44, 97), 45, 105), 46, 108), 47, 105) in
  let c16_6 = wr(wr(wr(wr(wr(c16_5, 48, 110), 49, 103), 50, 10), 51, 125), 52, 10) in
  let t16 = run_case(c16_6, 16, 53, 1) in
  let c17_0 = wr(wr(wr(wr(wr(wr(wr(wr(t16, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c17_1 = wr(wr(wr(wr(wr(wr(wr(wr(c17_0, 8, 13), 9, 10), 10, 98), 11, 97), 12, 99), 13, 107), 14, 101), 15, 110) in
  let c17_2 = wr(wr(wr(wr(wr(wr(wr(wr(c17_1, 16, 100), 17, 32), 18, 100), 19, 32), 20, 123), 21, 13), 22, 10), 23, 32) in
  let c17_3 = wr(wr(wr(wr(wr(wr(wr(wr(c17_2, 24, 32), 25, 46), 26, 104), 27, 111), 28, 115), 29, 116), 30, 32), 31, 61) in
  let c17_4 = wr(wr(wr(wr(wr(wr(wr(wr(c17_3, 32, 32), 33, 34), 34, 49), 35, 50), 36, 55), 37, 46), 38, 48), 39, 46) in
  let c17_5 = wr(wr(wr(wr(wr(wr(wr(wr(c17_4, 40, 48), 41, 46), 42, 49), 43, 34), 44, 59), 45, 13), 46, 10), 47, 32) in
  let c17_6 = wr(wr(wr(wr(wr(wr(wr(wr(c17_5, 48, 32), 49, 46), 50, 112), 51, 111), 52, 114), 53, 116), 54, 32), 55, 61) in
  let c17_7 = wr(wr(wr(wr(wr(wr(wr(wr(c17_6, 56, 32), 57, 34), 58, 56), 59, 48), 60, 56), 61, 48), 62, 34), 63, 59) in
  let c17_8 = wr(wr(wr(wr(wr(c17_7, 64, 13), 65, 10), 66, 125), 67, 13), 68, 10) in
  let t17 = run_case(c17_8, 17, 69, 1) in
  let c18_0 = wr(wr(wr(wr(wr(wr(wr(wr(t17, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c18_1 = wr(wr(wr(wr(wr(wr(wr(wr(c18_0, 8, 10), 9, 115), 10, 117), 11, 98), 12, 32), 13, 118), 14, 99), 15, 108) in
  let c18_2 = wr(wr(wr(wr(wr(wr(wr(wr(c18_1, 16, 95), 17, 114), 18, 101), 19, 99), 20, 118), 21, 32), 22, 123), 23, 32) in
  let c18_3 = wr(wr(c18_2, 24, 125), 25, 10) in
  let t18 = run_case(c18_3, 18, 26, 1) in
  let c19_0 = wr(wr(wr(wr(wr(wr(wr(wr(t18, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c19_1 = wr(wr(wr(wr(wr(wr(wr(wr(c19_0, 8, 10), 9, 98), 10, 97), 11, 99), 12, 107), 13, 101), 14, 110), 15, 100) in
  let c19_2 = wr(wr(wr(wr(wr(wr(wr(wr(c19_1, 16, 32), 17, 97), 18, 32), 19, 123), 20, 32), 21, 46), 22, 104), 23, 111) in
  let c19_3 = wr(wr(wr(wr(wr(wr(wr(wr(c19_2, 24, 115), 25, 116), 26, 32), 27, 61), 28, 32), 29, 34), 30, 49), 31, 48) in
  let c19_4 = wr(wr(wr(wr(wr(wr(wr(wr(c19_3, 32, 46), 33, 48), 34, 46), 35, 48), 36, 46), 37, 49), 38, 34), 39, 59) in
  let c19_5 = wr(wr(wr(wr(wr(wr(wr(wr(c19_4, 40, 32), 41, 46), 42, 112), 43, 111), 44, 114), 45, 116), 46, 32), 47, 61) in
  let c19_6 = wr(wr(wr(wr(wr(wr(wr(wr(c19_5, 48, 32), 49, 34), 50, 56), 51, 48), 52, 34), 53, 59), 54, 32), 55, 125) in
  let c19_7 = wr(wr(wr(wr(wr(wr(wr(wr(c19_6, 56, 10), 57, 98), 58, 97), 59, 99), 60, 107), 61, 101), 62, 110), 63, 100) in
  let c19_8 = wr(wr(wr(wr(wr(wr(wr(wr(c19_7, 64, 32), 65, 98), 66, 32), 67, 123), 68, 32), 69, 46), 70, 104), 71, 111) in
  let c19_9 = wr(wr(wr(wr(wr(wr(wr(wr(c19_8, 72, 115), 73, 116), 74, 32), 75, 61), 76, 32), 77, 34), 78, 49), 79, 48) in
  let c19_10 = wr(wr(wr(wr(wr(wr(wr(wr(c19_9, 80, 46), 81, 48), 82, 46), 83, 48), 84, 46), 85, 50), 86, 34), 87, 59) in
  let c19_11 = wr(wr(wr(wr(wr(wr(wr(wr(c19_10, 88, 32), 89, 46), 90, 112), 91, 111), 92, 114), 93, 116), 94, 32), 95, 61) in
  let c19_12 = wr(wr(wr(wr(wr(wr(wr(wr(c19_11, 96, 32), 97, 34), 98, 56), 99, 49), 100, 34), 101, 59), 102, 32), 103, 125) in
  let c19_13 = wr(c19_12, 104, 10) in
  let t19 = run_case(c19_13, 19, 105, 1) in
  let c20_0 = wr(wr(wr(wr(wr(wr(wr(wr(t19, 0, 118), 1, 99), 2, 108), 3, 9), 4, 52), 5, 46), 6, 48), 7, 32) in
  let c20_1 = wr(wr(wr(wr(wr(wr(wr(wr(c20_0, 8, 59), 9, 10), 10, 98), 11, 97), 12, 99), 13, 107), 14, 101), 15, 110) in
  let c20_2 = wr(wr(wr(wr(wr(wr(wr(wr(c20_1, 16, 100), 17, 9), 18, 100), 19, 9), 20, 123), 21, 9), 22, 46), 23, 104) in
  let c20_3 = wr(wr(wr(wr(wr(wr(wr(wr(c20_2, 24, 111), 25, 115), 26, 116), 27, 9), 28, 61), 29, 9), 30, 34), 31, 49) in
  let c20_4 = wr(wr(wr(wr(wr(wr(wr(wr(c20_3, 32, 50), 33, 55), 34, 46), 35, 48), 36, 46), 37, 48), 38, 46), 39, 49) in
  let c20_5 = wr(wr(wr(wr(wr(wr(wr(wr(c20_4, 40, 34), 41, 9), 42, 59), 43, 9), 44, 46), 45, 112), 46, 111), 47, 114) in
  let c20_6 = wr(wr(wr(wr(wr(wr(wr(wr(c20_5, 48, 116), 49, 9), 50, 61), 51, 9), 52, 34), 53, 56), 54, 48), 55, 34) in
  let c20_7 = wr(wr(wr(wr(wr(c20_6, 56, 9), 57, 59), 58, 9), 59, 125), 60, 10) in
  let t20 = run_case(c20_7, 20, 61, 1) in
  let c21_0 = wr(wr(wr(wr(wr(wr(wr(wr(t20, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c21_1 = wr(wr(wr(wr(wr(wr(wr(wr(c21_0, 8, 10), 9, 98), 10, 97), 11, 99), 12, 107), 13, 101), 14, 110), 15, 100) in
  let c21_2 = wr(wr(wr(wr(wr(wr(wr(wr(c21_1, 16, 32), 17, 109), 18, 121), 19, 45), 20, 111), 21, 114), 22, 105), 23, 103) in
  let c21_3 = wr(wr(wr(wr(wr(wr(wr(wr(c21_2, 24, 105), 25, 110), 26, 32), 27, 123), 28, 32), 29, 46), 30, 104), 31, 111) in
  let c21_4 = wr(wr(wr(wr(wr(wr(wr(wr(c21_3, 32, 115), 33, 116), 34, 32), 35, 61), 36, 32), 37, 34), 38, 49), 39, 48) in
  let c21_5 = wr(wr(wr(wr(wr(wr(wr(wr(c21_4, 40, 46), 41, 48), 42, 46), 43, 48), 44, 46), 45, 50), 46, 34), 47, 59) in
  let c21_6 = wr(wr(wr(wr(wr(wr(wr(wr(c21_5, 48, 32), 49, 46), 50, 112), 51, 111), 52, 114), 53, 116), 54, 32), 55, 61) in
  let c21_7 = wr(wr(wr(wr(wr(wr(wr(wr(c21_6, 56, 32), 57, 34), 58, 56), 59, 48), 60, 34), 61, 59), 62, 32), 63, 125) in
  let c21_8 = wr(c21_7, 64, 10) in
  let t21 = run_case(c21_8, 21, 65, 1) in
  let t22 = run_case(t21, 22, 0, 0) in
  let c23_0 = wr(wr(wr(wr(wr(wr(wr(wr(t22, 0, 35), 1, 32), 2, 99), 3, 111), 4, 109), 5, 109), 6, 101), 7, 110) in
  let c23_1 = wr(wr(wr(wr(wr(wr(wr(c23_0, 8, 116), 9, 32), 10, 111), 11, 110), 12, 108), 13, 121), 14, 10) in
  let t23 = run_case(c23_1, 23, 15, 0) in
  t23;
fn run_g2(s:ints) -> ints =
  let c24_0 = wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 47), 1, 47), 2, 32), 3, 99), 4, 111), 5, 109), 6, 109), 7, 101) in
  let c24_1 = wr(wr(wr(wr(wr(wr(wr(wr(c24_0, 8, 110), 9, 116), 10, 32), 11, 111), 12, 110), 13, 108), 14, 121), 15, 10) in
  let t24 = run_case(c24_1, 24, 16, 0) in
  let c25_0 = wr(wr(wr(wr(wr(wr(wr(wr(t24, 0, 98), 1, 97), 2, 99), 3, 107), 4, 101), 5, 110), 6, 100), 7, 32) in
  let c25_1 = wr(wr(wr(wr(wr(wr(wr(wr(c25_0, 8, 100), 9, 32), 10, 123), 11, 32), 12, 46), 13, 104), 14, 111), 15, 115) in
  let c25_2 = wr(wr(wr(wr(wr(wr(wr(wr(c25_1, 16, 116), 17, 32), 18, 61), 19, 32), 20, 34), 21, 49), 22, 50), 23, 55) in
  let c25_3 = wr(wr(wr(wr(wr(wr(wr(wr(c25_2, 24, 46), 25, 48), 26, 46), 27, 48), 28, 46), 29, 49), 30, 34), 31, 59) in
  let c25_4 = wr(wr(wr(wr(wr(wr(wr(wr(c25_3, 32, 32), 33, 46), 34, 112), 35, 111), 36, 114), 37, 116), 38, 32), 39, 61) in
  let c25_5 = wr(wr(wr(wr(wr(wr(wr(wr(c25_4, 40, 32), 41, 34), 42, 56), 43, 48), 44, 34), 45, 59), 46, 32), 47, 125) in
  let c25_6 = wr(c25_5, 48, 10) in
  let t25 = run_case(c25_6, 25, 49, 0) in
  let c26_0 = wr(wr(wr(wr(wr(wr(wr(wr(t25, 0, 118), 1, 99), 2, 108), 3, 32), 4, 51), 5, 46), 6, 48), 7, 59) in
  let c26_1 = wr(c26_0, 8, 10) in
  let t26 = run_case(c26_1, 26, 9, 0) in
  let c27_0 = wr(wr(wr(wr(wr(wr(wr(wr(t26, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 50), 7, 59) in
  let c27_1 = wr(c27_0, 8, 10) in
  let t27 = run_case(c27_1, 27, 9, 0) in
  let c28_0 = wr(wr(wr(wr(wr(wr(wr(wr(t27, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c28_1 = wr(wr(wr(wr(wr(wr(wr(wr(c28_0, 8, 10), 9, 118), 10, 99), 11, 108), 12, 32), 13, 52), 14, 46), 15, 48) in
  let c28_2 = wr(wr(c28_1, 16, 59), 17, 10) in
  let t28 = run_case(c28_2, 28, 18, 0) in
  let c29_0 = wr(wr(wr(wr(wr(wr(wr(wr(t28, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 10) in
  let t29 = run_case(c29_0, 29, 8, 0) in
  let c30_0 = wr(wr(wr(wr(wr(wr(wr(wr(t29, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c30_1 = wr(wr(wr(wr(wr(wr(wr(wr(c30_0, 8, 10), 9, 112), 10, 114), 11, 111), 12, 98), 13, 101), 14, 32), 15, 112) in
  let c30_2 = wr(wr(wr(wr(wr(c30_1, 16, 32), 17, 123), 18, 32), 19, 125), 20, 10) in
  let t30 = run_case(c30_2, 30, 21, 0) in
  let c31_0 = wr(wr(wr(wr(wr(wr(wr(wr(t30, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c31_1 = wr(wr(wr(wr(wr(wr(wr(wr(c31_0, 8, 10), 9, 98), 10, 97), 11, 99), 12, 107), 13, 101), 14, 110), 15, 100) in
  let c31_2 = wr(wr(wr(wr(wr(wr(wr(wr(c31_1, 16, 32), 17, 100), 18, 32), 19, 123), 20, 32), 21, 46), 22, 104), 23, 111) in
  let c31_3 = wr(wr(wr(wr(wr(wr(wr(wr(c31_2, 24, 115), 25, 116), 26, 32), 27, 61), 28, 32), 29, 34), 30, 49), 31, 50) in
  let c31_4 = wr(wr(wr(wr(wr(wr(wr(wr(c31_3, 32, 55), 33, 46), 34, 48), 35, 46), 36, 48), 37, 46), 38, 49), 39, 34) in
  let c31_5 = wr(wr(wr(wr(wr(wr(wr(wr(c31_4, 40, 59), 41, 32), 42, 46), 43, 112), 44, 111), 45, 114), 46, 116), 47, 32) in
  let c31_6 = wr(wr(wr(wr(wr(wr(wr(wr(c31_5, 48, 61), 49, 32), 50, 34), 51, 56), 52, 48), 53, 34), 54, 59), 55, 10) in
  let t31 = run_case(c31_6, 31, 56, 0) in
  let c32_0 = wr(wr(wr(wr(wr(wr(wr(wr(t31, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c32_1 = wr(wr(wr(c32_0, 8, 10), 9, 125), 10, 10) in
  let t32 = run_case(c32_1, 32, 11, 0) in
  let c33_0 = wr(wr(wr(wr(wr(wr(wr(wr(t32, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c33_1 = wr(wr(wr(wr(wr(wr(wr(wr(c33_0, 8, 10), 9, 115), 10, 117), 11, 98), 12, 32), 13, 118), 14, 99), 15, 108) in
  let c33_2 = wr(wr(wr(wr(wr(wr(wr(wr(c33_1, 16, 95), 17, 114), 18, 101), 19, 99), 20, 118), 21, 32), 22, 123), 23, 32) in
  let c33_3 = wr(wr(wr(wr(wr(wr(c33_2, 24, 123), 25, 32), 26, 125), 27, 32), 28, 125), 29, 10) in
  let t33 = run_case(c33_3, 33, 30, 0) in
  let c34_0 = wr(wr(wr(wr(wr(wr(wr(wr(t33, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c34_1 = wr(wr(wr(wr(wr(wr(wr(wr(c34_0, 8, 10), 9, 98), 10, 97), 11, 99), 12, 107), 13, 101), 14, 110), 15, 100) in
  let c34_2 = wr(wr(wr(wr(wr(wr(wr(wr(c34_1, 16, 32), 17, 100), 18, 32), 19, 123), 20, 32), 21, 46), 22, 112), 23, 111) in
  let c34_3 = wr(wr(wr(wr(wr(wr(wr(wr(c34_2, 24, 114), 25, 116), 26, 32), 27, 61), 28, 32), 29, 34), 30, 56), 31, 48) in
  let c34_4 = wr(wr(wr(wr(wr(c34_3, 32, 34), 33, 59), 34, 32), 35, 125), 36, 10) in
  let t34 = run_case(c34_4, 34, 37, 0) in
  let c35_0 = wr(wr(wr(wr(wr(wr(wr(wr(t34, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c35_1 = wr(wr(wr(wr(wr(wr(wr(wr(c35_0, 8, 10), 9, 98), 10, 97), 11, 99), 12, 107), 13, 101), 14, 110), 15, 100) in
  let c35_2 = wr(wr(wr(wr(wr(wr(wr(wr(c35_1, 16, 32), 17, 100), 18, 32), 19, 123), 20, 32), 21, 46), 22, 104), 23, 111) in
  let c35_3 = wr(wr(wr(wr(wr(wr(wr(wr(c35_2, 24, 115), 25, 116), 26, 32), 27, 61), 28, 32), 29, 34), 30, 49), 31, 50) in
  let c35_4 = wr(wr(wr(wr(wr(wr(wr(wr(c35_3, 32, 55), 33, 46), 34, 48), 35, 46), 36, 48), 37, 46), 38, 49), 39, 34) in
  let c35_5 = wr(wr(wr(wr(c35_4, 40, 59), 41, 32), 42, 125), 43, 10) in
  let t35 = run_case(c35_5, 35, 44, 0) in
  t35;
fn run_g3(s:ints) -> ints =
  let c36_0 = wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c36_1 = wr(wr(wr(wr(wr(wr(wr(wr(c36_0, 8, 10), 9, 98), 10, 97), 11, 99), 12, 107), 13, 101), 14, 110), 15, 100) in
  let c36_2 = wr(wr(wr(wr(wr(wr(wr(wr(c36_1, 16, 32), 17, 100), 18, 32), 19, 123), 20, 32), 21, 46), 22, 104), 23, 111) in
  let c36_3 = wr(wr(wr(wr(wr(wr(wr(wr(c36_2, 24, 115), 25, 116), 26, 32), 27, 61), 28, 32), 29, 34), 30, 49), 31, 50) in
  let c36_4 = wr(wr(wr(wr(wr(wr(wr(wr(c36_3, 32, 55), 33, 46), 34, 48), 35, 46), 36, 48), 37, 46), 38, 49), 39, 34) in
  let c36_5 = wr(wr(wr(wr(wr(wr(wr(wr(c36_4, 40, 59), 41, 32), 42, 46), 43, 112), 44, 111), 45, 114), 46, 116), 47, 32) in
  let c36_6 = wr(wr(wr(wr(wr(wr(wr(wr(c36_5, 48, 61), 49, 32), 50, 34), 51, 48), 52, 34), 53, 59), 54, 32), 55, 125) in
  let c36_7 = wr(c36_6, 56, 10) in
  let t36 = run_case(c36_7, 36, 57, 0) in
  let c37_0 = wr(wr(wr(wr(wr(wr(wr(wr(t36, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c37_1 = wr(wr(wr(wr(wr(wr(wr(wr(c37_0, 8, 10), 9, 98), 10, 97), 11, 99), 12, 107), 13, 101), 14, 110), 15, 100) in
  let c37_2 = wr(wr(wr(wr(wr(wr(wr(wr(c37_1, 16, 32), 17, 100), 18, 32), 19, 123), 20, 32), 21, 46), 22, 104), 23, 111) in
  let c37_3 = wr(wr(wr(wr(wr(wr(wr(wr(c37_2, 24, 115), 25, 116), 26, 32), 27, 61), 28, 32), 29, 34), 30, 49), 31, 50) in
  let c37_4 = wr(wr(wr(wr(wr(wr(wr(wr(c37_3, 32, 55), 33, 46), 34, 48), 35, 46), 36, 48), 37, 46), 38, 49), 39, 34) in
  let c37_5 = wr(wr(wr(wr(wr(wr(wr(wr(c37_4, 40, 59), 41, 32), 42, 46), 43, 112), 44, 111), 45, 114), 46, 116), 47, 32) in
  let c37_6 = wr(wr(wr(wr(wr(wr(wr(wr(c37_5, 48, 61), 49, 32), 50, 34), 51, 54), 52, 53), 53, 53), 54, 51), 55, 54) in
  let c37_7 = wr(wr(wr(wr(wr(c37_6, 56, 34), 57, 59), 58, 32), 59, 125), 60, 10) in
  let t37 = run_case(c37_7, 37, 61, 0) in
  let c38_0 = wr(wr(wr(wr(wr(wr(wr(wr(t37, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c38_1 = wr(wr(wr(wr(wr(wr(wr(wr(c38_0, 8, 10), 9, 98), 10, 97), 11, 99), 12, 107), 13, 101), 14, 110), 15, 100) in
  let c38_2 = wr(wr(wr(wr(wr(wr(wr(wr(c38_1, 16, 32), 17, 100), 18, 32), 19, 123), 20, 32), 21, 46), 22, 104), 23, 111) in
  let c38_3 = wr(wr(wr(wr(wr(wr(wr(wr(c38_2, 24, 115), 25, 116), 26, 32), 27, 61), 28, 32), 29, 34), 30, 49), 31, 50) in
  let c38_4 = wr(wr(wr(wr(wr(wr(wr(wr(c38_3, 32, 55), 33, 46), 34, 48), 35, 46), 36, 48), 37, 46), 38, 49), 39, 34) in
  let c38_5 = wr(wr(wr(wr(wr(wr(wr(wr(c38_4, 40, 59), 41, 32), 42, 46), 43, 112), 44, 111), 45, 114), 46, 116), 47, 32) in
  let c38_6 = wr(wr(wr(wr(wr(wr(wr(wr(c38_5, 48, 61), 49, 32), 50, 34), 51, 97), 52, 98), 53, 99), 54, 34), 55, 59) in
  let c38_7 = wr(wr(wr(c38_6, 56, 32), 57, 125), 58, 10) in
  let t38 = run_case(c38_7, 38, 59, 0) in
  let c39_0 = wr(wr(wr(wr(wr(wr(wr(wr(t38, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c39_1 = wr(wr(wr(wr(wr(wr(wr(wr(c39_0, 8, 10), 9, 98), 10, 97), 11, 99), 12, 107), 13, 101), 14, 110), 15, 100) in
  let c39_2 = wr(wr(wr(wr(wr(wr(wr(wr(c39_1, 16, 32), 17, 100), 18, 32), 19, 123), 20, 32), 21, 46), 22, 104), 23, 111) in
  let c39_3 = wr(wr(wr(wr(wr(wr(wr(wr(c39_2, 24, 115), 25, 116), 26, 32), 27, 61), 28, 32), 29, 34), 30, 34), 31, 59) in
  let c39_4 = wr(wr(wr(wr(wr(wr(wr(wr(c39_3, 32, 32), 33, 46), 34, 112), 35, 111), 36, 114), 37, 116), 38, 32), 39, 61) in
  let c39_5 = wr(wr(wr(wr(wr(wr(wr(wr(c39_4, 40, 32), 41, 34), 42, 56), 43, 48), 44, 34), 45, 59), 46, 32), 47, 125) in
  let c39_6 = wr(c39_5, 48, 10) in
  let t39 = run_case(c39_6, 39, 49, 0) in
  let c40_0 = wr(wr(wr(wr(wr(wr(wr(wr(t39, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c40_1 = wr(wr(wr(wr(wr(wr(wr(wr(c40_0, 8, 10), 9, 98), 10, 97), 11, 99), 12, 107), 13, 101), 14, 110), 15, 100) in
  let c40_2 = wr(wr(wr(wr(wr(wr(wr(wr(c40_1, 16, 32), 17, 100), 18, 32), 19, 123), 20, 32), 21, 46), 22, 104), 23, 111) in
  let c40_3 = wr(wr(wr(wr(wr(wr(wr(wr(c40_2, 24, 115), 25, 116), 26, 32), 27, 61), 28, 32), 29, 34), 30, 49), 31, 50) in
  let c40_4 = wr(wr(wr(wr(wr(wr(wr(wr(c40_3, 32, 55), 33, 46), 34, 48), 35, 46), 36, 48), 37, 46), 38, 49), 39, 34) in
  let c40_5 = wr(wr(wr(wr(wr(wr(wr(wr(c40_4, 40, 59), 41, 32), 42, 46), 43, 112), 44, 111), 45, 114), 46, 116), 47, 32) in
  let c40_6 = wr(wr(wr(wr(wr(wr(wr(wr(c40_5, 48, 61), 49, 32), 50, 34), 51, 56), 52, 48), 53, 34), 54, 59), 55, 32) in
  let c40_7 = wr(wr(wr(wr(wr(wr(wr(wr(c40_6, 56, 46), 57, 102), 58, 111), 59, 111), 60, 32), 61, 61), 62, 32), 63, 34) in
  let c40_8 = wr(wr(wr(wr(wr(wr(wr(wr(c40_7, 64, 98), 65, 97), 66, 114), 67, 34), 68, 59), 69, 32), 70, 125), 71, 10) in
  let t40 = run_case(c40_8, 40, 72, 0) in
  let c41_0 = wr(wr(wr(wr(wr(wr(wr(wr(t40, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c41_1 = wr(wr(wr(wr(wr(wr(wr(wr(c41_0, 8, 10), 9, 115), 10, 117), 11, 98), 12, 32), 13, 118), 14, 99), 15, 108) in
  let c41_2 = wr(wr(wr(wr(wr(wr(wr(wr(c41_1, 16, 95), 17, 117), 18, 110), 19, 107), 20, 110), 21, 111), 22, 119), 23, 110) in
  let c41_3 = wr(wr(wr(wr(wr(wr(wr(wr(c41_2, 24, 32), 25, 123), 26, 32), 27, 114), 28, 101), 29, 116), 30, 117), 31, 114) in
  let c41_4 = wr(wr(wr(wr(wr(wr(wr(wr(c41_3, 32, 110), 33, 32), 34, 40), 35, 112), 36, 97), 37, 115), 38, 115), 39, 41) in
  let c41_5 = wr(wr(wr(wr(c41_4, 40, 59), 41, 32), 42, 125), 43, 10) in
  let t41 = run_case(c41_5, 41, 44, 0) in
  let c42_0 = wr(wr(wr(wr(wr(wr(wr(wr(t41, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c42_1 = wr(wr(wr(wr(wr(wr(wr(wr(c42_0, 8, 10), 9, 115), 10, 117), 11, 98), 12, 32), 13, 118), 14, 99), 15, 108) in
  let c42_2 = wr(wr(wr(wr(wr(wr(wr(wr(c42_1, 16, 95), 17, 114), 18, 101), 19, 99), 20, 118), 21, 32), 22, 123), 23, 32) in
  let c42_3 = wr(wr(wr(wr(wr(wr(wr(wr(c42_2, 24, 114), 25, 101), 26, 116), 27, 117), 28, 114), 29, 110), 30, 32), 31, 40) in
  let c42_4 = wr(wr(wr(wr(wr(wr(wr(wr(c42_3, 32, 115), 33, 121), 34, 110), 35, 116), 36, 104), 37, 41), 38, 59), 39, 32) in
  let c42_5 = wr(wr(c42_4, 40, 125), 41, 10) in
  let t42 = run_case(c42_5, 42, 42, 0) in
  let c43_0 = wr(wr(wr(wr(wr(wr(wr(wr(t42, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c43_1 = wr(wr(wr(wr(wr(wr(wr(wr(c43_0, 8, 10), 9, 98), 10, 97), 11, 99), 12, 107), 13, 101), 14, 110), 15, 100) in
  let c43_2 = wr(wr(wr(wr(wr(wr(wr(wr(c43_1, 16, 32), 17, 100), 18, 32), 19, 123), 20, 32), 21, 46), 22, 104), 23, 111) in
  let c43_3 = wr(wr(wr(wr(wr(wr(wr(wr(c43_2, 24, 115), 25, 116), 26, 32), 27, 61), 28, 32), 29, 34), 30, 49), 31, 50) in
  let c43_4 = wr(wr(wr(wr(wr(wr(wr(wr(c43_3, 32, 55), 33, 46), 34, 48), 35, 46), 36, 48), 37, 46), 38, 49), 39, 59) in
  let c43_5 = wr(wr(wr(wr(wr(wr(wr(wr(c43_4, 40, 32), 41, 46), 42, 112), 43, 111), 44, 114), 45, 116), 46, 32), 47, 61) in
  let c43_6 = wr(wr(wr(wr(wr(wr(wr(wr(c43_5, 48, 32), 49, 34), 50, 56), 51, 48), 52, 34), 53, 59), 54, 32), 55, 125) in
  let c43_7 = wr(c43_6, 56, 10) in
  let t43 = run_case(c43_7, 43, 57, 0) in
  let c44_0 = wr(wr(wr(wr(wr(wr(wr(wr(t43, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c44_1 = wr(wr(wr(wr(wr(wr(wr(wr(c44_0, 8, 10), 9, 47), 10, 32), 11, 110), 12, 111), 13, 116), 14, 32), 15, 97) in
  let c44_2 = wr(wr(wr(wr(wr(wr(wr(wr(c44_1, 16, 32), 17, 99), 18, 111), 19, 109), 20, 109), 21, 101), 22, 110), 23, 116) in
  let c44_3 = wr(c44_2, 24, 10) in
  let t44 = run_case(c44_3, 44, 25, 0) in
  let c45_0 = wr(wr(wr(wr(wr(wr(wr(wr(t44, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c45_1 = wr(c45_0, 8, 13) in
  let t45 = run_case(c45_1, 45, 9, 0) in
  let c46_0 = wr(wr(wr(wr(wr(wr(wr(wr(t45, 0, 118), 1, 99), 2, 108), 3, 32), 4, 52), 5, 46), 6, 48), 7, 59) in
  let c46_1 = wr(wr(c46_0, 8, 1), 9, 10) in
  let t46 = run_case(c46_1, 46, 10, 0) in
  let t47 = run_case(t46, 47, 4097, 0) in
  t47;

fn run_tests(s:ints) -> ints =
  let g0 = run_g0(s) in
  let g1 = run_g1(g0) in
  let g2 = run_g2(g1) in
  let g3 = run_g3(g2) in
  let total = 48 in
  let passed = sum_pass(g3) in
  let failed = total - passed in
  let r0 = wr(g3, 7936, 1447250996) in
  let r1 = wr(r0, 7937, passed) in
  let r2 = wr(r1, 7938, total) in
  let r3 = wr(r2, 7939, failed) in
  let r4 = wr(r3, 7940, 1) in
  let r5 = wr(r4, 7941, 0) in
  let r6 = wr(r5, 7942, 0) in
  wr(r6, 7943, 0);

fn main(s:ints) -> ints = run_tests(s);
