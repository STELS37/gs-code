// GitHub Actions workflow YAML subset validator (pure GS S1 zero-libc ELF64)
// Strict linear s:ints, single flat iterate, no bit-31 shifts, spaces-only indent.
//
// Memory layout in s:ints (8192 words):
//   0..7       : Summary (pass_all, total=44, passed, failed, yaml_ok, jobs_ok, steps_ok, 0x47484159 "GHAY")
//   100..143   : Per-test diagnostic codes (0 = PASS, 1000 + got*100 + exp = FAIL)
//   200..249   : Line scanner & validator state registers
//   1000..1511 : Input YAML byte buffer (1 byte per i32 slot)
//   2000..2511 : Staged valid YAML template for compact splice tests

fn rb(s:ints, pos:int) -> int = ints_get(s, 1000 + pos, 0);
fn wb(s:ints, pos:int, v:int) -> ints = ints_set(s, 1000 + pos, v);
fn is_ident_start(b:int) -> int = ((b >= 65 && b <= 90) || (b >= 97 && b <= 122) || b == 95) ? 1 : 0;
fn is_ident_char(b:int) -> int = (is_ident_start(b) == 1 || (b >= 48 && b <= 57) || b == 45) ? 1 : 0;

fn match_top_key(s:ints, off:int, n:int) -> int =
  ((n == 4) && (rb(s, off + 0) == 110) && (rb(s, off + 1) == 97) && (rb(s, off + 2) == 109) && (rb(s, off + 3) == 101)) ? 1 :
  ((n == 2) && (rb(s, off + 0) == 111) && (rb(s, off + 1) == 110)) ? 2 :
  ((n == 11) && (rb(s, off + 0) == 112) && (rb(s, off + 1) == 101) && (rb(s, off + 2) == 114) && (rb(s, off + 3) == 109) && (rb(s, off + 4) == 105) && (rb(s, off + 5) == 115) && (rb(s, off + 6) == 115) && (rb(s, off + 7) == 105) && (rb(s, off + 8) == 111) && (rb(s, off + 9) == 110) && (rb(s, off + 10) == 115)) ? 3 :
  ((n == 3) && (rb(s, off + 0) == 101) && (rb(s, off + 1) == 110) && (rb(s, off + 2) == 118)) ? 4 :
  ((n == 11) && (rb(s, off + 0) == 99) && (rb(s, off + 1) == 111) && (rb(s, off + 2) == 110) && (rb(s, off + 3) == 99) && (rb(s, off + 4) == 117) && (rb(s, off + 5) == 114) && (rb(s, off + 6) == 114) && (rb(s, off + 7) == 101) && (rb(s, off + 8) == 110) && (rb(s, off + 9) == 99) && (rb(s, off + 10) == 121)) ? 5 :
  ((n == 8) && (rb(s, off + 0) == 100) && (rb(s, off + 1) == 101) && (rb(s, off + 2) == 102) && (rb(s, off + 3) == 97) && (rb(s, off + 4) == 117) && (rb(s, off + 5) == 108) && (rb(s, off + 6) == 116) && (rb(s, off + 7) == 115)) ? 6 :
  ((n == 4) && (rb(s, off + 0) == 106) && (rb(s, off + 1) == 111) && (rb(s, off + 2) == 98) && (rb(s, off + 3) == 115)) ? 7 : 0;

fn is_runs_on(s:ints, off:int, n:int) -> int = ((n == 7) && (rb(s, off + 0) == 114) && (rb(s, off + 1) == 117) && (rb(s, off + 2) == 110) && (rb(s, off + 3) == 115) && (rb(s, off + 4) == 45) && (rb(s, off + 5) == 111) && (rb(s, off + 6) == 110)) ? 1 : 0;
fn is_steps(s:ints, off:int, n:int) -> int = ((n == 5) && (rb(s, off + 0) == 115) && (rb(s, off + 1) == 116) && (rb(s, off + 2) == 101) && (rb(s, off + 3) == 112) && (rb(s, off + 4) == 115)) ? 1 : 0;
fn is_uses(s:ints, off:int, n:int) -> int = ((n == 4) && (rb(s, off + 0) == 117) && (rb(s, off + 1) == 115) && (rb(s, off + 2) == 101) && (rb(s, off + 3) == 115)) ? 1 : 0;
fn is_run(s:ints, off:int, n:int) -> int = ((n == 3) && (rb(s, off + 0) == 114) && (rb(s, off + 1) == 117) && (rb(s, off + 2) == 110)) ? 1 : 0;

fn clr_state_step(s:ints, i:int, d:int) -> ints = ints_set(s, 200 + i, 0);
fn clr_buf_step(s:ints, i:int, d:int) -> ints = ints_set(s, 1000 + i, 0);
fn clr_buf(s:ints) -> ints = iterate(clr_buf_step, 512, s, 0);
fn reset_state(s:ints, n:int) -> ints =
  let s0 = iterate(clr_state_step, 50, s, 0) in
  let s1 = ints_set(s0, 201, n) in
  let s2 = ints_set(s1, 203, 1) in
  let s3 = ints_set(s2, 204, -1) in
  let s4 = ints_set(s3, 205, -1) in
  let s5 = ints_set(s4, 222, -1) in
  let s6 = ints_set(s5, 227, 1) in
  let s7 = ints_set(s6, 232, -1) in
  let s8 = ints_set(s7, 233, -1) in
  let s9 = ints_set(s8, 234, -1) in
  ints_set(s9, 235, -1);

fn flush_step_err(step_open:int, step_act:int) -> int =
  (step_open == 1 && step_act == 0) ? 11 : 0;

fn flush_job_err(job_open:int, runs_on:int, has_steps:int, step_cnt:int) -> int =
  job_open == 0 ? 0 :
  runs_on == 0 ? 8 :
  (has_steps == 0 || step_cnt < 1) ? 10 : 0;

fn reset_line_fields(s:ints) -> ints =
  let s1 = ints_set(s, 202, 0) in
  let s2 = ints_set(s1, 203, 1) in
  let s3 = ints_set(s2, 204, -1) in
  let s4 = ints_set(s3, 205, -1) in
  let s5 = ints_set(s4, 206, 0) in
  let s6 = ints_set(s5, 207, 0) in
  let s7 = ints_set(s6, 208, 0) in
  let s8 = ints_set(s7, 227, 1) in
  let s9 = ints_set(s8, 231, 0) in
  let s10 = ints_set(s9, 232, -1) in
  let s11 = ints_set(s10, 233, -1) in
  ints_set(s11, 234, -1);

fn process_top_line(s:ints, kstart:int, klen:int, cpos:int) -> ints =
  let e0 = ints_get(s, 200, 0) in
  let se = flush_step_err(ints_get(s, 230, 0), ints_get(s, 226, 0)) in
  let je = flush_job_err(ints_get(s, 229, 0), ints_get(s, 223, 0), ints_get(s, 224, 0), ints_get(s, 225, 0)) in
  let kid = (cpos > kstart) ? match_top_key(s, kstart, klen) : 0 in
  let dup = (kid >= 1 && kid <= 7 && ints_get(s, 209 + kid, 0) == 1) ? 1 : 0 in
  let ne = e0 != 0 ? e0 : se != 0 ? se : je != 0 ? je : cpos < 0 ? 4 : kid == 0 ? 5 : dup == 1 ? 6 : 0 in
  let s1 = ints_set(s, 200, ne) in
  let s2 = (kid >= 1 && kid <= 7) ? ints_set(s1, 209 + kid, 1) : s1 in
  let s3 = ints_set(s2, 220, kid == 7 ? 1 : 0) in
  let s4 = ints_set(s3, 222, -1) in
  let s5 = ints_set(s4, 229, 0) in
  let s6 = ints_set(s5, 230, 0) in
  let s7 = ints_set(s6, 228, 0) in
  ints_set(s7, 235, -1);

fn process_job_header(s:ints, indent:int, kstart:int, klen:int, cpos:int, ident_ok:int) -> ints =
  let e0 = ints_get(s, 200, 0) in
  let has_dash = ints_get(s, 206, 0) in
  let se = flush_step_err(ints_get(s, 230, 0), ints_get(s, 226, 0)) in
  let je = flush_job_err(ints_get(s, 229, 0), ints_get(s, 223, 0), ints_get(s, 224, 0), ints_get(s, 225, 0)) in
  let bad_name = (has_dash == 1 || cpos <= kstart || klen <= 0 || ident_ok == 0) ? 1 : 0 in
  let ne = e0 != 0 ? e0 : se != 0 ? se : je != 0 ? je : bad_name == 1 ? 9 : 0 in
  let jc = ints_get(s, 221, 0) in
  let s1 = ints_set(s, 200, ne) in
  let s2 = ints_set(s1, 221, jc + 1) in
  let s3 = ints_set(s2, 222, indent) in
  let s4 = ints_set(s3, 229, 1) in
  let s5 = ints_set(s4, 223, 0) in
  let s6 = ints_set(s5, 224, 0) in
  let s7 = ints_set(s6, 225, 0) in
  let s8 = ints_set(s7, 226, 0) in
  let s9 = ints_set(s8, 228, 0) in
  let s10 = ints_set(s9, 230, 0) in
  ints_set(s10, 235, -1);

fn process_job_body(s:ints, indent:int, kstart:int, klen:int, cpos:int) -> ints =
  let e0 = ints_get(s, 200, 0) in
  let has_dash = ints_get(s, 206, 0) in
  let in_steps = ints_get(s, 228, 0) in
  let step_open = ints_get(s, 230, 0) in
  let step_act = ints_get(s, 226, 0) in
  let step_cnt = ints_get(s, 225, 0) in
  let o_runs = ints_get(s, 223, 0) in
  let o_steps = ints_get(s, 224, 0) in
  let dks = ints_get(s, 232, -1) in
  let dcp = ints_get(s, 233, -1) in
  let dlen = (dcp > dks && dks >= 0) ? (dcp - dks) : 0 in
  let is_dash_step = (in_steps == 1 && has_dash == 1) ? 1 : 0 in
  let dash_has_act = (is_dash_step == 1 && dlen > 0 && (is_uses(s, dks, dlen) == 1 || is_run(s, dks, dlen) == 1)) ? 1 : 0 in
  let se = is_dash_step == 1 ? flush_step_err(step_open, step_act) : 0 in
  let ne = e0 != 0 ? e0 : se != 0 ? se : 0 in
  let key_ok = cpos > kstart ? 1 : 0 in
  let k_runs = (key_ok == 1 && is_runs_on(s, kstart, klen) == 1 && in_steps == 0) ? 1 : 0 in
  let k_steps = (key_ok == 1 && is_steps(s, kstart, klen) == 1 && in_steps == 0) ? 1 : 0 in
  let k_act = (in_steps == 1 && has_dash == 0 && step_open == 1 && key_ok == 1 && (is_uses(s, kstart, klen) == 1 || is_run(s, kstart, klen) == 1)) ? 1 : 0 in
  let s1 = ints_set(s, 200, ne) in
  let s2 = ints_set(s1, 223, k_runs == 1 ? 1 : o_runs) in
  let s3 = ints_set(s2, 224, k_steps == 1 ? 1 : o_steps) in
  let s4 = ints_set(s3, 228, k_steps == 1 ? 1 : in_steps) in
  let s5 = ints_set(s4, 225, is_dash_step == 1 ? (step_cnt + 1) : step_cnt) in
  let s6 = ints_set(s5, 230, is_dash_step == 1 ? 1 : step_open) in
  ints_set(s6, 226, is_dash_step == 1 ? dash_has_act : (k_act == 1 ? 1 : step_act));

fn on_newline(s:ints) -> ints =
  let has_nw = ints_get(s, 208, 0) in
  let is_cmt = ints_get(s, 207, 0) in
  let indent = ints_get(s, 202, 0) in
  let kstart = ints_get(s, 204, -1) in
  let cpos = ints_get(s, 205, -1) in
  let klen = (cpos > kstart && kstart >= 0) ? (cpos - kstart) : 0 in
  let in_jobs = ints_get(s, 220, 0) in
  let jind = ints_get(s, 222, -1) in
  let ident_ok = ints_get(s, 227, 1) in
  let s1 = (has_nw == 0 || is_cmt == 1) ? s :
    indent == 0 ? process_top_line(s, kstart, klen, cpos) :
    (in_jobs == 1 && (jind == -1 || indent == jind)) ? process_job_header(s, indent, kstart, klen, cpos, ident_ok) :
    (in_jobs == 1 && indent > jind) ? process_job_body(s, indent, kstart, klen, cpos) : s in
  reset_line_fields(s1);

fn step_char(s:ints, pos:int, b:int) -> ints =
  let e0 = ints_get(s, 200, 0) in
  let lead = ints_get(s, 203, 1) in
  let ind = ints_get(s, 202, 0) in
  let is_cmt = ints_get(s, 207, 0) in
  let ks = ints_get(s, 204, -1) in
  let cp = ints_get(s, 205, -1) in
  let hdash = ints_get(s, 206, 0) in
  let adw = ints_get(s, 231, 0) in
  let dks = ints_get(s, 232, -1) in
  let dcp = ints_get(s, 233, -1) in
  let id_ok = ints_get(s, 227, 1) in
  let fnw = ints_get(s, 234, -1) in
  b == 13 ? s :
  b == 10 ? on_newline(s) :
  (b < 32 && b != 9) ? ints_set(s, 200, e0 == 0 ? 2 : e0) :
  (lead == 1 && b == 32) ? ints_set(s, 202, ind + 1) :
  (lead == 1 && b == 9) ? ints_set(s, 200, e0 == 0 ? 3 : e0) :
  (lead == 1 && b == 35) ? ints_set(ints_set(s, 203, 0), 207, 1) :
  (is_cmt == 1) ? s :
  let s1 = ints_set(s, 203, 0) in
  let s2 = ints_set(s1, 208, 1) in
  let is_first = fnw == -1 ? 1 : 0 in
  let s3 = ints_set(s2, 234, is_first == 1 ? pos : fnw) in
  let start_dash = (is_first == 1 && b == 45) ? 1 : 0 in
  let s4 = ints_set(s3, 206, start_dash == 1 ? 1 : hdash) in
  let s5 = ints_set(s4, 204, (ks == -1 && start_dash == 0) ? pos : ks) in
  let s6 = ints_set(s5, 205, (cp == -1 && b == 58) ? pos : cp) in
  let next_adw = (hdash == 1 && b == 32 && dks == -1) ? 1 : adw in
  let s7 = ints_set(s6, 231, next_adw) in
  let s8 = ints_set(s7, 232, (hdash == 1 && dks == -1 && b != 32 && adw == 1) ? pos : dks) in
  let s9 = ints_set(s8, 233, (hdash == 1 && dks >= 0 && dcp == -1 && b == 58) ? pos : dcp) in
  let chk_id = (cp == -1 && start_dash == 0 && b != 58) ? 1 : 0 in
  let bad_id = (chk_id == 1 && ((ks == -1 && is_ident_start(b) == 0) || (ks >= 0 && is_ident_char(b) == 0))) ? 1 : 0 in
  ints_set(s9, 227, bad_id == 1 ? 0 : id_ok);

fn step_byte(s:ints, i:int, d:int) -> ints =
  ints_get(s, 200, 0) != 0 ? s :
  let n = ints_get(s, 201, 0) in
  step_char(s, i, i == n ? 10 : rb(s, i));

fn finalize_gha(s:ints) -> ints =
  let e0 = ints_get(s, 200, 0) in
  let se = flush_step_err(ints_get(s, 230, 0), ints_get(s, 226, 0)) in
  let je = flush_job_err(ints_get(s, 229, 0), ints_get(s, 223, 0), ints_get(s, 224, 0), ints_get(s, 225, 0)) in
  let ne = e0 != 0 ? e0 :
    se != 0 ? se :
    je != 0 ? je :
    ints_get(s, 211, 0) != 1 ? 1 :
    ints_get(s, 216, 0) != 1 ? 1 :
    ints_get(s, 221, 0) < 1 ? 7 : 0 in
  ints_set(s, 200, ne);

fn gha_validate(s:ints, buf_len:int) -> ints =
  finalize_gha(iterate(step_byte, buf_len + 1, reset_state(s, buf_len), 0));

fn rec_test(s:ints, idx:int, expected:int) -> ints =
  let got = ints_get(s, 200, 0) in
  let ok = got == expected ? 1 : 0 in
  let s1 = ints_set(s, 100 + idx, ok == 1 ? 0 : (1000 + got * 100 + expected)) in
  let p = ints_get(s1, 2, 0) in
  let f = ints_get(s1, 3, 0) in
  let s2 = ints_set(s1, 2, p + ok) in
  ints_set(s2, 3, f + (1 - ok));

fn vb_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 110) in
  let c1 = wb(c0, off + 1, 97) in
  let c2 = wb(c1, off + 2, 109) in
  let c3 = wb(c2, off + 3, 101) in
  let c4 = wb(c3, off + 4, 58) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 67) in
  let c7 = wb(c6, off + 7, 73) in
  let c8 = wb(c7, off + 8, 10) in
  let c9 = wb(c8, off + 9, 111) in
  let c10 = wb(c9, off + 10, 110) in
  let c11 = wb(c10, off + 11, 58) in
  let c12 = wb(c11, off + 12, 32) in
  let c13 = wb(c12, off + 13, 112) in
  let c14 = wb(c13, off + 14, 117) in
  wb(c14, off + 15, 115);
fn vb_1(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 104) in
  let c1 = wb(c0, off + 1, 10) in
  let c2 = wb(c1, off + 2, 106) in
  let c3 = wb(c2, off + 3, 111) in
  let c4 = wb(c3, off + 4, 98) in
  let c5 = wb(c4, off + 5, 115) in
  let c6 = wb(c5, off + 6, 58) in
  let c7 = wb(c6, off + 7, 10) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 32) in
  let c10 = wb(c9, off + 10, 98) in
  let c11 = wb(c10, off + 11, 117) in
  let c12 = wb(c11, off + 12, 105) in
  let c13 = wb(c12, off + 13, 108) in
  let c14 = wb(c13, off + 14, 100) in
  wb(c14, off + 15, 58);
fn vb_2(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 10) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 32) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 32) in
  let c5 = wb(c4, off + 5, 114) in
  let c6 = wb(c5, off + 6, 117) in
  let c7 = wb(c6, off + 7, 110) in
  let c8 = wb(c7, off + 8, 115) in
  let c9 = wb(c8, off + 9, 45) in
  let c10 = wb(c9, off + 10, 111) in
  let c11 = wb(c10, off + 11, 110) in
  let c12 = wb(c11, off + 12, 58) in
  let c13 = wb(c12, off + 13, 32) in
  let c14 = wb(c13, off + 14, 117) in
  wb(c14, off + 15, 98);
fn vb_3(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 117) in
  let c1 = wb(c0, off + 1, 110) in
  let c2 = wb(c1, off + 2, 116) in
  let c3 = wb(c2, off + 3, 117) in
  let c4 = wb(c3, off + 4, 45) in
  let c5 = wb(c4, off + 5, 108) in
  let c6 = wb(c5, off + 6, 97) in
  let c7 = wb(c6, off + 7, 116) in
  let c8 = wb(c7, off + 8, 101) in
  let c9 = wb(c8, off + 9, 115) in
  let c10 = wb(c9, off + 10, 116) in
  let c11 = wb(c10, off + 11, 10) in
  let c12 = wb(c11, off + 12, 32) in
  let c13 = wb(c12, off + 13, 32) in
  let c14 = wb(c13, off + 14, 32) in
  wb(c14, off + 15, 32);
fn vb_4(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 115) in
  let c1 = wb(c0, off + 1, 116) in
  let c2 = wb(c1, off + 2, 101) in
  let c3 = wb(c2, off + 3, 112) in
  let c4 = wb(c3, off + 4, 115) in
  let c5 = wb(c4, off + 5, 58) in
  let c6 = wb(c5, off + 6, 10) in
  let c7 = wb(c6, off + 7, 32) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 32) in
  let c10 = wb(c9, off + 10, 32) in
  let c11 = wb(c10, off + 11, 32) in
  let c12 = wb(c11, off + 12, 32) in
  let c13 = wb(c12, off + 13, 45) in
  let c14 = wb(c13, off + 14, 32) in
  wb(c14, off + 15, 117);
fn vb_5(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 115) in
  let c1 = wb(c0, off + 1, 101) in
  let c2 = wb(c1, off + 2, 115) in
  let c3 = wb(c2, off + 3, 58) in
  let c4 = wb(c3, off + 4, 32) in
  let c5 = wb(c4, off + 5, 97) in
  let c6 = wb(c5, off + 6, 99) in
  let c7 = wb(c6, off + 7, 116) in
  let c8 = wb(c7, off + 8, 105) in
  let c9 = wb(c8, off + 9, 111) in
  let c10 = wb(c9, off + 10, 110) in
  let c11 = wb(c10, off + 11, 115) in
  let c12 = wb(c11, off + 12, 47) in
  let c13 = wb(c12, off + 13, 99) in
  let c14 = wb(c13, off + 14, 104) in
  wb(c14, off + 15, 101);
fn vb_6(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 99) in
  let c1 = wb(c0, off + 1, 107) in
  let c2 = wb(c1, off + 2, 111) in
  let c3 = wb(c2, off + 3, 117) in
  let c4 = wb(c3, off + 4, 116) in
  let c5 = wb(c4, off + 5, 64) in
  let c6 = wb(c5, off + 6, 118) in
  let c7 = wb(c6, off + 7, 52) in
  let c8 = wb(c7, off + 8, 10) in
  let c9 = wb(c8, off + 9, 32) in
  let c10 = wb(c9, off + 10, 32) in
  let c11 = wb(c10, off + 11, 32) in
  let c12 = wb(c11, off + 12, 32) in
  let c13 = wb(c12, off + 13, 32) in
  let c14 = wb(c13, off + 14, 32) in
  wb(c14, off + 15, 45);
fn vb_7(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 110) in
  let c2 = wb(c1, off + 2, 97) in
  let c3 = wb(c2, off + 3, 109) in
  let c4 = wb(c3, off + 4, 101) in
  let c5 = wb(c4, off + 5, 58) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 84) in
  let c8 = wb(c7, off + 8, 101) in
  let c9 = wb(c8, off + 9, 115) in
  let c10 = wb(c9, off + 10, 116) in
  let c11 = wb(c10, off + 11, 10) in
  let c12 = wb(c11, off + 12, 32) in
  let c13 = wb(c12, off + 13, 32) in
  let c14 = wb(c13, off + 14, 32) in
  wb(c14, off + 15, 32);
fn vb_8(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 32) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 114) in
  let c5 = wb(c4, off + 5, 117) in
  let c6 = wb(c5, off + 6, 110) in
  let c7 = wb(c6, off + 7, 58) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 101) in
  let c10 = wb(c9, off + 10, 99) in
  let c11 = wb(c10, off + 11, 104) in
  let c12 = wb(c11, off + 12, 111) in
  let c13 = wb(c12, off + 13, 32) in
  let c14 = wb(c13, off + 14, 111) in
  wb(c14, off + 15, 107);
fn vb_9(s:ints, off:int) -> ints =
  wb(s, off + 0, 10);
fn load_base(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let v0 = vb_0(s0, 0) in
  let v1 = vb_1(v0, 16) in
  let v2 = vb_2(v1, 32) in
  let v3 = vb_3(v2, 48) in
  let v4 = vb_4(v3, 64) in
  let v5 = vb_5(v4, 80) in
  let v6 = vb_6(v5, 96) in
  let v7 = vb_7(v6, 112) in
  let v8 = vb_8(v7, 128) in
  vb_9(v8, 144);
fn stage_base_step(s:ints, i:int, d:int) -> ints = ints_set(s, 2000 + i, rb(s, i));
fn stage_base(s:ints) -> ints = iterate(stage_base_step, 145, load_base(s), 0);
fn copy_base_step(s:ints, i:int, d:int) -> ints =
  wb(s, ints_get(s, 240, 0) + i, ints_get(s, 2000 + ints_get(s, 241, 0) + i, 0));
fn copy_base_slice(s:ints, dst:int, src:int, n:int) -> ints =
  iterate(copy_base_step, n, ints_set(ints_set(s, 240, dst), 241, src), 0);

fn run_t0(s:ints) -> ints = rec_test(gha_validate(load_base(s), 145), 0, 0);
fn m1_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 13) in
  let c1 = wb(c0, off + 1, 10) in
  let c2 = wb(c1, off + 2, 111) in
  let c3 = wb(c2, off + 3, 110) in
  let c4 = wb(c3, off + 4, 58) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 112) in
  let c7 = wb(c6, off + 7, 117) in
  let c8 = wb(c7, off + 8, 115) in
  let c9 = wb(c8, off + 9, 104) in
  let c10 = wb(c9, off + 10, 13) in
  let c11 = wb(c10, off + 11, 10) in
  let c12 = wb(c11, off + 12, 106) in
  let c13 = wb(c12, off + 13, 111) in
  let c14 = wb(c13, off + 14, 98) in
  wb(c14, off + 15, 115);
fn m1_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 58) in
  let c1 = wb(c0, off + 1, 13) in
  let c2 = wb(c1, off + 2, 10) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 32) in
  let c5 = wb(c4, off + 5, 98) in
  let c6 = wb(c5, off + 6, 117) in
  let c7 = wb(c6, off + 7, 105) in
  let c8 = wb(c7, off + 8, 108) in
  let c9 = wb(c8, off + 9, 100) in
  let c10 = wb(c9, off + 10, 58) in
  let c11 = wb(c10, off + 11, 13) in
  let c12 = wb(c11, off + 12, 10) in
  let c13 = wb(c12, off + 13, 32) in
  let c14 = wb(c13, off + 14, 32) in
  wb(c14, off + 15, 32);
fn m1_32(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 114) in
  let c2 = wb(c1, off + 2, 117) in
  let c3 = wb(c2, off + 3, 110) in
  let c4 = wb(c3, off + 4, 115) in
  let c5 = wb(c4, off + 5, 45) in
  let c6 = wb(c5, off + 6, 111) in
  let c7 = wb(c6, off + 7, 110) in
  let c8 = wb(c7, off + 8, 58) in
  let c9 = wb(c8, off + 9, 32) in
  let c10 = wb(c9, off + 10, 117) in
  let c11 = wb(c10, off + 11, 98) in
  let c12 = wb(c11, off + 12, 117) in
  let c13 = wb(c12, off + 13, 110) in
  let c14 = wb(c13, off + 14, 116) in
  wb(c14, off + 15, 117);
fn m1_48(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 45) in
  let c1 = wb(c0, off + 1, 108) in
  let c2 = wb(c1, off + 2, 97) in
  let c3 = wb(c2, off + 3, 116) in
  let c4 = wb(c3, off + 4, 101) in
  let c5 = wb(c4, off + 5, 115) in
  let c6 = wb(c5, off + 6, 116) in
  let c7 = wb(c6, off + 7, 13) in
  let c8 = wb(c7, off + 8, 10) in
  let c9 = wb(c8, off + 9, 32) in
  let c10 = wb(c9, off + 10, 32) in
  let c11 = wb(c10, off + 11, 32) in
  let c12 = wb(c11, off + 12, 32) in
  let c13 = wb(c12, off + 13, 115) in
  let c14 = wb(c13, off + 14, 116) in
  wb(c14, off + 15, 101);
fn m1_64(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 112) in
  let c1 = wb(c0, off + 1, 115) in
  let c2 = wb(c1, off + 2, 58) in
  let c3 = wb(c2, off + 3, 13) in
  let c4 = wb(c3, off + 4, 10) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 32) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 32) in
  let c10 = wb(c9, off + 10, 32) in
  let c11 = wb(c10, off + 11, 45) in
  let c12 = wb(c11, off + 12, 32) in
  let c13 = wb(c12, off + 13, 117) in
  let c14 = wb(c13, off + 14, 115) in
  wb(c14, off + 15, 101);
fn m1_80(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 115) in
  let c1 = wb(c0, off + 1, 58) in
  let c2 = wb(c1, off + 2, 32) in
  let c3 = wb(c2, off + 3, 97) in
  let c4 = wb(c3, off + 4, 99) in
  let c5 = wb(c4, off + 5, 116) in
  let c6 = wb(c5, off + 6, 105) in
  let c7 = wb(c6, off + 7, 111) in
  let c8 = wb(c7, off + 8, 110) in
  let c9 = wb(c8, off + 9, 115) in
  let c10 = wb(c9, off + 10, 47) in
  let c11 = wb(c10, off + 11, 99) in
  let c12 = wb(c11, off + 12, 104) in
  let c13 = wb(c12, off + 13, 101) in
  let c14 = wb(c13, off + 14, 99) in
  wb(c14, off + 15, 107);
fn m1_96(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 111) in
  let c1 = wb(c0, off + 1, 117) in
  let c2 = wb(c1, off + 2, 116) in
  let c3 = wb(c2, off + 3, 64) in
  let c4 = wb(c3, off + 4, 118) in
  let c5 = wb(c4, off + 5, 52) in
  let c6 = wb(c5, off + 6, 13) in
  let c7 = wb(c6, off + 7, 10) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 32) in
  let c10 = wb(c9, off + 10, 32) in
  let c11 = wb(c10, off + 11, 32) in
  let c12 = wb(c11, off + 12, 32) in
  let c13 = wb(c12, off + 13, 32) in
  let c14 = wb(c13, off + 14, 45) in
  wb(c14, off + 15, 32);
fn m1_112(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 110) in
  let c1 = wb(c0, off + 1, 97) in
  let c2 = wb(c1, off + 2, 109) in
  let c3 = wb(c2, off + 3, 101) in
  let c4 = wb(c3, off + 4, 58) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 84) in
  let c7 = wb(c6, off + 7, 101) in
  let c8 = wb(c7, off + 8, 115) in
  let c9 = wb(c8, off + 9, 116) in
  let c10 = wb(c9, off + 10, 13) in
  let c11 = wb(c10, off + 11, 10) in
  let c12 = wb(c11, off + 12, 32) in
  let c13 = wb(c12, off + 13, 32) in
  let c14 = wb(c13, off + 14, 32) in
  wb(c14, off + 15, 32);
fn m1_128(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 32) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 114) in
  let c5 = wb(c4, off + 5, 117) in
  let c6 = wb(c5, off + 6, 110) in
  let c7 = wb(c6, off + 7, 58) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 101) in
  let c10 = wb(c9, off + 10, 99) in
  let c11 = wb(c10, off + 11, 104) in
  let c12 = wb(c11, off + 12, 111) in
  let c13 = wb(c12, off + 13, 32) in
  let c14 = wb(c13, off + 14, 111) in
  wb(c14, off + 15, 107);
fn m1_144(s:ints, off:int) -> ints =
  wb(s, off + 0, 13);
fn run_t1(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 8) in
  let s2 = m1_144(m1_128(m1_112(m1_96(m1_80(m1_64(m1_48(m1_32(m1_16(m1_0(s1, 8), 24), 40), 56), 72), 88), 104), 120), 136), 152) in
  let s3 = copy_base_slice(s2, 153, 144, 1) in
  rec_test(gha_validate(s3, 154), 1, 0);
fn run_t2(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 144) in
  let s2 = s1 in
  let s3 = copy_base_slice(s2, 144, 145, 0) in
  rec_test(gha_validate(s3, 144), 2, 0);
fn m3_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 35) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 104) in
  let c3 = wb(c2, off + 3, 101) in
  let c4 = wb(c3, off + 4, 97) in
  let c5 = wb(c4, off + 5, 100) in
  let c6 = wb(c5, off + 6, 101) in
  let c7 = wb(c6, off + 7, 114) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 99) in
  let c10 = wb(c9, off + 10, 111) in
  let c11 = wb(c10, off + 11, 109) in
  let c12 = wb(c11, off + 12, 109) in
  let c13 = wb(c12, off + 13, 101) in
  let c14 = wb(c13, off + 14, 110) in
  wb(c14, off + 15, 116);
fn m3_16(s:ints, off:int) -> ints =
  wb(s, off + 0, 10);
fn run_t3(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 0) in
  let s2 = m3_16(m3_0(s1, 0), 16) in
  let s3 = copy_base_slice(s2, 17, 0, 145) in
  rec_test(gha_validate(s3, 162), 3, 0);
fn m4_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 10) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 32) in
  let c3 = wb(c2, off + 3, 35) in
  let c4 = wb(c3, off + 4, 32) in
  let c5 = wb(c4, off + 5, 116) in
  let c6 = wb(c5, off + 6, 114) in
  let c7 = wb(c6, off + 7, 97) in
  let c8 = wb(c7, off + 8, 105) in
  let c9 = wb(c8, off + 9, 108) in
  let c10 = wb(c9, off + 10, 105) in
  let c11 = wb(c10, off + 11, 110) in
  let c12 = wb(c11, off + 12, 103) in
  let c13 = wb(c12, off + 13, 32) in
  let c14 = wb(c13, off + 14, 99) in
  wb(c14, off + 15, 111);
fn m4_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 109) in
  let c1 = wb(c0, off + 1, 109) in
  let c2 = wb(c1, off + 2, 101) in
  let c3 = wb(c2, off + 3, 110) in
  let c4 = wb(c3, off + 4, 116) in
  let c5 = wb(c4, off + 5, 10) in
  wb(c5, off + 6, 10);
fn run_t4(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 145) in
  let s2 = m4_16(m4_0(s1, 145), 161) in
  let s3 = copy_base_slice(s2, 168, 145, 0) in
  rec_test(gha_validate(s3, 168), 4, 0);
fn run_t5(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 0) in
  let s2 = s1 in
  let s3 = copy_base_slice(s2, 0, 9, 136) in
  rec_test(gha_validate(s3, 136), 5, 0);
fn w6_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 111) in
  let c1 = wb(c0, off + 1, 110) in
  let c2 = wb(c1, off + 2, 58) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 112) in
  let c5 = wb(c4, off + 5, 117) in
  let c6 = wb(c5, off + 6, 115) in
  let c7 = wb(c6, off + 7, 104) in
  let c8 = wb(c7, off + 8, 10) in
  let c9 = wb(c8, off + 9, 112) in
  let c10 = wb(c9, off + 10, 101) in
  let c11 = wb(c10, off + 11, 114) in
  let c12 = wb(c11, off + 12, 109) in
  let c13 = wb(c12, off + 13, 105) in
  let c14 = wb(c13, off + 14, 115) in
  wb(c14, off + 15, 115);
fn w6_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 105) in
  let c1 = wb(c0, off + 1, 111) in
  let c2 = wb(c1, off + 2, 110) in
  let c3 = wb(c2, off + 3, 115) in
  let c4 = wb(c3, off + 4, 58) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 114) in
  let c7 = wb(c6, off + 7, 101) in
  let c8 = wb(c7, off + 8, 97) in
  let c9 = wb(c8, off + 9, 100) in
  let c10 = wb(c9, off + 10, 45) in
  let c11 = wb(c10, off + 11, 97) in
  let c12 = wb(c11, off + 12, 108) in
  let c13 = wb(c12, off + 13, 108) in
  let c14 = wb(c13, off + 14, 10) in
  wb(c14, off + 15, 101);
fn w6_32(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 110) in
  let c1 = wb(c0, off + 1, 118) in
  let c2 = wb(c1, off + 2, 58) in
  let c3 = wb(c2, off + 3, 10) in
  let c4 = wb(c3, off + 4, 32) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 70) in
  let c7 = wb(c6, off + 7, 79) in
  let c8 = wb(c7, off + 8, 79) in
  let c9 = wb(c8, off + 9, 58) in
  let c10 = wb(c9, off + 10, 32) in
  let c11 = wb(c10, off + 11, 98) in
  let c12 = wb(c11, off + 12, 97) in
  let c13 = wb(c12, off + 13, 114) in
  let c14 = wb(c13, off + 14, 10) in
  wb(c14, off + 15, 99);
fn w6_48(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 111) in
  let c1 = wb(c0, off + 1, 110) in
  let c2 = wb(c1, off + 2, 99) in
  let c3 = wb(c2, off + 3, 117) in
  let c4 = wb(c3, off + 4, 114) in
  let c5 = wb(c4, off + 5, 114) in
  let c6 = wb(c5, off + 6, 101) in
  let c7 = wb(c6, off + 7, 110) in
  let c8 = wb(c7, off + 8, 99) in
  let c9 = wb(c8, off + 9, 121) in
  let c10 = wb(c9, off + 10, 58) in
  let c11 = wb(c10, off + 11, 32) in
  let c12 = wb(c11, off + 12, 99) in
  let c13 = wb(c12, off + 13, 105) in
  let c14 = wb(c13, off + 14, 10) in
  wb(c14, off + 15, 100);
fn w6_64(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 101) in
  let c1 = wb(c0, off + 1, 102) in
  let c2 = wb(c1, off + 2, 97) in
  let c3 = wb(c2, off + 3, 117) in
  let c4 = wb(c3, off + 4, 108) in
  let c5 = wb(c4, off + 5, 116) in
  let c6 = wb(c5, off + 6, 115) in
  let c7 = wb(c6, off + 7, 58) in
  let c8 = wb(c7, off + 8, 10) in
  let c9 = wb(c8, off + 9, 32) in
  let c10 = wb(c9, off + 10, 32) in
  let c11 = wb(c10, off + 11, 114) in
  let c12 = wb(c11, off + 12, 117) in
  let c13 = wb(c12, off + 13, 110) in
  let c14 = wb(c13, off + 14, 58) in
  wb(c14, off + 15, 10);
fn w6_80(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 32) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 115) in
  let c5 = wb(c4, off + 5, 104) in
  let c6 = wb(c5, off + 6, 101) in
  let c7 = wb(c6, off + 7, 108) in
  let c8 = wb(c7, off + 8, 108) in
  let c9 = wb(c8, off + 9, 58) in
  let c10 = wb(c9, off + 10, 32) in
  let c11 = wb(c10, off + 11, 98) in
  let c12 = wb(c11, off + 12, 97) in
  let c13 = wb(c12, off + 13, 115) in
  let c14 = wb(c13, off + 14, 104) in
  wb(c14, off + 15, 10);
fn w6_96(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 106) in
  let c1 = wb(c0, off + 1, 111) in
  let c2 = wb(c1, off + 2, 98) in
  let c3 = wb(c2, off + 3, 115) in
  let c4 = wb(c3, off + 4, 58) in
  let c5 = wb(c4, off + 5, 10) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 32) in
  let c8 = wb(c7, off + 8, 116) in
  let c9 = wb(c8, off + 9, 101) in
  let c10 = wb(c9, off + 10, 115) in
  let c11 = wb(c10, off + 11, 116) in
  let c12 = wb(c11, off + 12, 95) in
  let c13 = wb(c12, off + 13, 49) in
  let c14 = wb(c13, off + 14, 45) in
  wb(c14, off + 15, 97);
fn w6_112(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 58) in
  let c1 = wb(c0, off + 1, 10) in
  let c2 = wb(c1, off + 2, 32) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 32) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 114) in
  let c7 = wb(c6, off + 7, 117) in
  let c8 = wb(c7, off + 8, 110) in
  let c9 = wb(c8, off + 9, 115) in
  let c10 = wb(c9, off + 10, 45) in
  let c11 = wb(c10, off + 11, 111) in
  let c12 = wb(c11, off + 12, 110) in
  let c13 = wb(c12, off + 13, 58) in
  let c14 = wb(c13, off + 14, 32) in
  wb(c14, off + 15, 117);
fn w6_128(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 98) in
  let c1 = wb(c0, off + 1, 117) in
  let c2 = wb(c1, off + 2, 110) in
  let c3 = wb(c2, off + 3, 116) in
  let c4 = wb(c3, off + 4, 117) in
  let c5 = wb(c4, off + 5, 45) in
  let c6 = wb(c5, off + 6, 50) in
  let c7 = wb(c6, off + 7, 50) in
  let c8 = wb(c7, off + 8, 46) in
  let c9 = wb(c8, off + 9, 48) in
  let c10 = wb(c9, off + 10, 52) in
  let c11 = wb(c10, off + 11, 10) in
  let c12 = wb(c11, off + 12, 32) in
  let c13 = wb(c12, off + 13, 32) in
  let c14 = wb(c13, off + 14, 32) in
  wb(c14, off + 15, 32);
fn w6_144(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 115) in
  let c1 = wb(c0, off + 1, 116) in
  let c2 = wb(c1, off + 2, 101) in
  let c3 = wb(c2, off + 3, 112) in
  let c4 = wb(c3, off + 4, 115) in
  let c5 = wb(c4, off + 5, 58) in
  let c6 = wb(c5, off + 6, 10) in
  let c7 = wb(c6, off + 7, 32) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 32) in
  let c10 = wb(c9, off + 10, 32) in
  let c11 = wb(c10, off + 11, 32) in
  let c12 = wb(c11, off + 12, 32) in
  let c13 = wb(c12, off + 13, 45) in
  let c14 = wb(c13, off + 14, 32) in
  wb(c14, off + 15, 114);
fn w6_160(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 117) in
  let c1 = wb(c0, off + 1, 110) in
  let c2 = wb(c1, off + 2, 58) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 116) in
  let c5 = wb(c4, off + 5, 114) in
  let c6 = wb(c5, off + 6, 117) in
  let c7 = wb(c6, off + 7, 101) in
  wb(c7, off + 8, 10);
fn run_t6(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = w6_160(w6_144(w6_128(w6_112(w6_96(w6_80(w6_64(w6_48(w6_32(w6_16(w6_0(s0, 0), 16), 32), 48), 64), 80), 96), 112), 128), 144), 160) in
  rec_test(gha_validate(s1, 169), 6, 0);
fn m7_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 108) in
  let c3 = wb(c2, off + 3, 105) in
  let c4 = wb(c3, off + 4, 110) in
  let c5 = wb(c4, off + 5, 116) in
  let c6 = wb(c5, off + 6, 58) in
  let c7 = wb(c6, off + 7, 10) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 32) in
  let c10 = wb(c9, off + 10, 32) in
  let c11 = wb(c10, off + 11, 32) in
  let c12 = wb(c11, off + 12, 114) in
  let c13 = wb(c12, off + 13, 117) in
  let c14 = wb(c13, off + 14, 110) in
  wb(c14, off + 15, 115);
fn m7_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 45) in
  let c1 = wb(c0, off + 1, 111) in
  let c2 = wb(c1, off + 2, 110) in
  let c3 = wb(c2, off + 3, 58) in
  let c4 = wb(c3, off + 4, 32) in
  let c5 = wb(c4, off + 5, 117) in
  let c6 = wb(c5, off + 6, 98) in
  let c7 = wb(c6, off + 7, 117) in
  let c8 = wb(c7, off + 8, 110) in
  let c9 = wb(c8, off + 9, 116) in
  let c10 = wb(c9, off + 10, 117) in
  let c11 = wb(c10, off + 11, 45) in
  let c12 = wb(c11, off + 12, 108) in
  let c13 = wb(c12, off + 13, 97) in
  let c14 = wb(c13, off + 14, 116) in
  wb(c14, off + 15, 101);
fn m7_32(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 115) in
  let c1 = wb(c0, off + 1, 116) in
  let c2 = wb(c1, off + 2, 10) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 32) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 115) in
  let c8 = wb(c7, off + 8, 116) in
  let c9 = wb(c8, off + 9, 101) in
  let c10 = wb(c9, off + 10, 112) in
  let c11 = wb(c10, off + 11, 115) in
  let c12 = wb(c11, off + 12, 58) in
  let c13 = wb(c12, off + 13, 10) in
  let c14 = wb(c13, off + 14, 32) in
  wb(c14, off + 15, 32);
fn m7_48(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 32) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 45) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 114) in
  let c7 = wb(c6, off + 7, 117) in
  let c8 = wb(c7, off + 8, 110) in
  let c9 = wb(c8, off + 9, 58) in
  let c10 = wb(c9, off + 10, 32) in
  let c11 = wb(c10, off + 11, 101) in
  let c12 = wb(c11, off + 12, 99) in
  let c13 = wb(c12, off + 13, 104) in
  let c14 = wb(c13, off + 14, 111) in
  wb(c14, off + 15, 32);
fn m7_64(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 108) in
  let c1 = wb(c0, off + 1, 105) in
  let c2 = wb(c1, off + 2, 110) in
  let c3 = wb(c2, off + 3, 116) in
  wb(c3, off + 4, 10);
fn run_t7(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 145) in
  let s2 = m7_64(m7_48(m7_32(m7_16(m7_0(s1, 145), 161), 177), 193), 209) in
  let s3 = copy_base_slice(s2, 214, 145, 0) in
  rec_test(gha_validate(s3, 214), 7, 0);
fn w8_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 111) in
  let c1 = wb(c0, off + 1, 110) in
  let c2 = wb(c1, off + 2, 58) in
  let c3 = wb(c2, off + 3, 10) in
  let c4 = wb(c3, off + 4, 32) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 112) in
  let c7 = wb(c6, off + 7, 117) in
  let c8 = wb(c7, off + 8, 115) in
  let c9 = wb(c8, off + 9, 104) in
  let c10 = wb(c9, off + 10, 58) in
  let c11 = wb(c10, off + 11, 10) in
  let c12 = wb(c11, off + 12, 32) in
  let c13 = wb(c12, off + 13, 32) in
  let c14 = wb(c13, off + 14, 32) in
  wb(c14, off + 15, 32);
fn w8_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 98) in
  let c1 = wb(c0, off + 1, 114) in
  let c2 = wb(c1, off + 2, 97) in
  let c3 = wb(c2, off + 3, 110) in
  let c4 = wb(c3, off + 4, 99) in
  let c5 = wb(c4, off + 5, 104) in
  let c6 = wb(c5, off + 6, 101) in
  let c7 = wb(c6, off + 7, 115) in
  let c8 = wb(c7, off + 8, 58) in
  let c9 = wb(c8, off + 9, 32) in
  let c10 = wb(c9, off + 10, 91) in
  let c11 = wb(c10, off + 11, 109) in
  let c12 = wb(c11, off + 12, 97) in
  let c13 = wb(c12, off + 13, 105) in
  let c14 = wb(c13, off + 14, 110) in
  wb(c14, off + 15, 93);
fn w8_32(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 10) in
  let c1 = wb(c0, off + 1, 106) in
  let c2 = wb(c1, off + 2, 111) in
  let c3 = wb(c2, off + 3, 98) in
  let c4 = wb(c3, off + 4, 115) in
  let c5 = wb(c4, off + 5, 58) in
  let c6 = wb(c5, off + 6, 10) in
  let c7 = wb(c6, off + 7, 32) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 95) in
  let c10 = wb(c9, off + 10, 106) in
  let c11 = wb(c10, off + 11, 111) in
  let c12 = wb(c11, off + 12, 98) in
  let c13 = wb(c12, off + 13, 49) in
  let c14 = wb(c13, off + 14, 58) in
  wb(c14, off + 15, 10);
fn w8_48(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 32) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 114) in
  let c5 = wb(c4, off + 5, 117) in
  let c6 = wb(c5, off + 6, 110) in
  let c7 = wb(c6, off + 7, 115) in
  let c8 = wb(c7, off + 8, 45) in
  let c9 = wb(c8, off + 9, 111) in
  let c10 = wb(c9, off + 10, 110) in
  let c11 = wb(c10, off + 11, 58) in
  let c12 = wb(c11, off + 12, 32) in
  let c13 = wb(c12, off + 13, 109) in
  let c14 = wb(c13, off + 14, 97) in
  wb(c14, off + 15, 99);
fn w8_64(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 111) in
  let c1 = wb(c0, off + 1, 115) in
  let c2 = wb(c1, off + 2, 45) in
  let c3 = wb(c2, off + 3, 49) in
  let c4 = wb(c3, off + 4, 52) in
  let c5 = wb(c4, off + 5, 10) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 32) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 32) in
  let c10 = wb(c9, off + 10, 115) in
  let c11 = wb(c10, off + 11, 116) in
  let c12 = wb(c11, off + 12, 101) in
  let c13 = wb(c12, off + 13, 112) in
  let c14 = wb(c13, off + 14, 115) in
  wb(c14, off + 15, 58);
fn w8_80(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 10) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 32) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 32) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 45) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 110) in
  let c10 = wb(c9, off + 10, 97) in
  let c11 = wb(c10, off + 11, 109) in
  let c12 = wb(c11, off + 12, 101) in
  let c13 = wb(c12, off + 13, 58) in
  let c14 = wb(c13, off + 14, 32) in
  wb(c14, off + 15, 67);
fn w8_96(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 104) in
  let c1 = wb(c0, off + 1, 101) in
  let c2 = wb(c1, off + 2, 99) in
  let c3 = wb(c2, off + 3, 107) in
  let c4 = wb(c3, off + 4, 111) in
  let c5 = wb(c4, off + 5, 117) in
  let c6 = wb(c5, off + 6, 116) in
  let c7 = wb(c6, off + 7, 10) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 32) in
  let c10 = wb(c9, off + 10, 32) in
  let c11 = wb(c10, off + 11, 32) in
  let c12 = wb(c11, off + 12, 32) in
  let c13 = wb(c12, off + 13, 32) in
  let c14 = wb(c13, off + 14, 32) in
  wb(c14, off + 15, 32);
fn w8_112(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 117) in
  let c1 = wb(c0, off + 1, 115) in
  let c2 = wb(c1, off + 2, 101) in
  let c3 = wb(c2, off + 3, 115) in
  let c4 = wb(c3, off + 4, 58) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 97) in
  let c7 = wb(c6, off + 7, 99) in
  let c8 = wb(c7, off + 8, 116) in
  let c9 = wb(c8, off + 9, 105) in
  let c10 = wb(c9, off + 10, 111) in
  let c11 = wb(c10, off + 11, 110) in
  let c12 = wb(c11, off + 12, 115) in
  let c13 = wb(c12, off + 13, 47) in
  let c14 = wb(c13, off + 14, 99) in
  wb(c14, off + 15, 104);
fn w8_128(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 101) in
  let c1 = wb(c0, off + 1, 99) in
  let c2 = wb(c1, off + 2, 107) in
  let c3 = wb(c2, off + 3, 111) in
  let c4 = wb(c3, off + 4, 117) in
  let c5 = wb(c4, off + 5, 116) in
  let c6 = wb(c5, off + 6, 64) in
  let c7 = wb(c6, off + 7, 118) in
  let c8 = wb(c7, off + 8, 52) in
  wb(c8, off + 9, 10);
fn run_t8(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = w8_128(w8_112(w8_96(w8_80(w8_64(w8_48(w8_32(w8_16(w8_0(s0, 0), 16), 32), 48), 64), 80), 96), 112), 128) in
  rec_test(gha_validate(s1, 138), 8, 0);
fn w9_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 111) in
  let c1 = wb(c0, off + 1, 110) in
  let c2 = wb(c1, off + 2, 58) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 119) in
  let c5 = wb(c4, off + 5, 111) in
  let c6 = wb(c5, off + 6, 114) in
  let c7 = wb(c6, off + 7, 107) in
  let c8 = wb(c7, off + 8, 102) in
  let c9 = wb(c8, off + 9, 108) in
  let c10 = wb(c9, off + 10, 111) in
  let c11 = wb(c10, off + 11, 119) in
  let c12 = wb(c11, off + 12, 95) in
  let c13 = wb(c12, off + 13, 100) in
  let c14 = wb(c13, off + 14, 105) in
  wb(c14, off + 15, 115);
fn w9_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 112) in
  let c1 = wb(c0, off + 1, 97) in
  let c2 = wb(c1, off + 2, 116) in
  let c3 = wb(c2, off + 3, 99) in
  let c4 = wb(c3, off + 4, 104) in
  let c5 = wb(c4, off + 5, 10) in
  let c6 = wb(c5, off + 6, 106) in
  let c7 = wb(c6, off + 7, 111) in
  let c8 = wb(c7, off + 8, 98) in
  let c9 = wb(c8, off + 9, 115) in
  let c10 = wb(c9, off + 10, 58) in
  let c11 = wb(c10, off + 11, 10) in
  let c12 = wb(c11, off + 12, 32) in
  let c13 = wb(c12, off + 13, 32) in
  let c14 = wb(c13, off + 14, 65) in
  wb(c14, off + 15, 49);
fn w9_32(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 95) in
  let c1 = wb(c0, off + 1, 98) in
  let c2 = wb(c1, off + 2, 45) in
  let c3 = wb(c2, off + 3, 50) in
  let c4 = wb(c3, off + 4, 58) in
  let c5 = wb(c4, off + 5, 10) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 32) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 32) in
  let c10 = wb(c9, off + 10, 114) in
  let c11 = wb(c10, off + 11, 117) in
  let c12 = wb(c11, off + 12, 110) in
  let c13 = wb(c12, off + 13, 115) in
  let c14 = wb(c13, off + 14, 45) in
  wb(c14, off + 15, 111);
fn w9_48(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 110) in
  let c1 = wb(c0, off + 1, 58) in
  let c2 = wb(c1, off + 2, 32) in
  let c3 = wb(c2, off + 3, 119) in
  let c4 = wb(c3, off + 4, 105) in
  let c5 = wb(c4, off + 5, 110) in
  let c6 = wb(c5, off + 6, 100) in
  let c7 = wb(c6, off + 7, 111) in
  let c8 = wb(c7, off + 8, 119) in
  let c9 = wb(c8, off + 9, 115) in
  let c10 = wb(c9, off + 10, 45) in
  let c11 = wb(c10, off + 11, 108) in
  let c12 = wb(c11, off + 12, 97) in
  let c13 = wb(c12, off + 13, 116) in
  let c14 = wb(c13, off + 14, 101) in
  wb(c14, off + 15, 115);
fn w9_64(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 116) in
  let c1 = wb(c0, off + 1, 10) in
  let c2 = wb(c1, off + 2, 32) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 32) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 115) in
  let c7 = wb(c6, off + 7, 116) in
  let c8 = wb(c7, off + 8, 101) in
  let c9 = wb(c8, off + 9, 112) in
  let c10 = wb(c9, off + 10, 115) in
  let c11 = wb(c10, off + 11, 58) in
  let c12 = wb(c11, off + 12, 10) in
  let c13 = wb(c12, off + 13, 32) in
  let c14 = wb(c13, off + 14, 32) in
  wb(c14, off + 15, 32);
fn w9_80(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 32) in
  let c3 = wb(c2, off + 3, 45) in
  let c4 = wb(c3, off + 4, 32) in
  let c5 = wb(c4, off + 5, 117) in
  let c6 = wb(c5, off + 6, 115) in
  let c7 = wb(c6, off + 7, 101) in
  let c8 = wb(c7, off + 8, 115) in
  let c9 = wb(c8, off + 9, 58) in
  let c10 = wb(c9, off + 10, 32) in
  let c11 = wb(c10, off + 11, 97) in
  let c12 = wb(c11, off + 12, 47) in
  let c13 = wb(c12, off + 13, 98) in
  let c14 = wb(c13, off + 14, 64) in
  wb(c14, off + 15, 118);
fn w9_96(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 49) in
  let c1 = wb(c0, off + 1, 10) in
  let c2 = wb(c1, off + 2, 32) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 32) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 32) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 32) in
  let c10 = wb(c9, off + 10, 114) in
  let c11 = wb(c10, off + 11, 117) in
  let c12 = wb(c11, off + 12, 110) in
  let c13 = wb(c12, off + 13, 58) in
  let c14 = wb(c13, off + 14, 32) in
  wb(c14, off + 15, 101);
fn w9_112(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 99) in
  let c1 = wb(c0, off + 1, 104) in
  let c2 = wb(c1, off + 2, 111) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 98) in
  let c5 = wb(c4, off + 5, 111) in
  let c6 = wb(c5, off + 6, 116) in
  let c7 = wb(c6, off + 7, 104) in
  wb(c7, off + 8, 10);
fn run_t9(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = w9_112(w9_96(w9_80(w9_64(w9_48(w9_32(w9_16(w9_0(s0, 0), 16), 32), 48), 64), 80), 96), 112) in
  rec_test(gha_validate(s1, 121), 9, 0);
fn m10_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 98) in
  let c3 = wb(c2, off + 3, 117) in
  let c4 = wb(c3, off + 4, 105) in
  let c5 = wb(c4, off + 5, 108) in
  let c6 = wb(c5, off + 6, 100) in
  let c7 = wb(c6, off + 7, 58) in
  let c8 = wb(c7, off + 8, 10) in
  let c9 = wb(c8, off + 9, 32) in
  let c10 = wb(c9, off + 10, 32) in
  let c11 = wb(c10, off + 11, 32) in
  let c12 = wb(c11, off + 12, 32) in
  let c13 = wb(c12, off + 13, 32) in
  let c14 = wb(c13, off + 14, 32) in
  wb(c14, off + 15, 114);
fn m10_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 117) in
  let c1 = wb(c0, off + 1, 110) in
  let c2 = wb(c1, off + 2, 115) in
  let c3 = wb(c2, off + 3, 45) in
  let c4 = wb(c3, off + 4, 111) in
  let c5 = wb(c4, off + 5, 110) in
  let c6 = wb(c5, off + 6, 58) in
  let c7 = wb(c6, off + 7, 32) in
  let c8 = wb(c7, off + 8, 117) in
  let c9 = wb(c8, off + 9, 98) in
  let c10 = wb(c9, off + 10, 117) in
  let c11 = wb(c10, off + 11, 110) in
  let c12 = wb(c11, off + 12, 116) in
  let c13 = wb(c12, off + 13, 117) in
  let c14 = wb(c13, off + 14, 45) in
  wb(c14, off + 15, 108);
fn m10_32(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 97) in
  let c1 = wb(c0, off + 1, 116) in
  let c2 = wb(c1, off + 2, 101) in
  let c3 = wb(c2, off + 3, 115) in
  let c4 = wb(c3, off + 4, 116) in
  let c5 = wb(c4, off + 5, 10) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 32) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 32) in
  let c10 = wb(c9, off + 10, 32) in
  let c11 = wb(c10, off + 11, 32) in
  let c12 = wb(c11, off + 12, 115) in
  let c13 = wb(c12, off + 13, 116) in
  let c14 = wb(c13, off + 14, 101) in
  wb(c14, off + 15, 112);
fn m10_48(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 115) in
  let c1 = wb(c0, off + 1, 58) in
  let c2 = wb(c1, off + 2, 10) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 32) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 32) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 32) in
  let c10 = wb(c9, off + 10, 32) in
  let c11 = wb(c10, off + 11, 45) in
  let c12 = wb(c11, off + 12, 32) in
  let c13 = wb(c12, off + 13, 117) in
  let c14 = wb(c13, off + 14, 115) in
  wb(c14, off + 15, 101);
fn m10_64(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 115) in
  let c1 = wb(c0, off + 1, 58) in
  let c2 = wb(c1, off + 2, 32) in
  let c3 = wb(c2, off + 3, 97) in
  let c4 = wb(c3, off + 4, 99) in
  let c5 = wb(c4, off + 5, 116) in
  let c6 = wb(c5, off + 6, 105) in
  let c7 = wb(c6, off + 7, 111) in
  let c8 = wb(c7, off + 8, 110) in
  let c9 = wb(c8, off + 9, 115) in
  let c10 = wb(c9, off + 10, 47) in
  let c11 = wb(c10, off + 11, 99) in
  let c12 = wb(c11, off + 12, 104) in
  let c13 = wb(c12, off + 13, 101) in
  let c14 = wb(c13, off + 14, 99) in
  wb(c14, off + 15, 107);
fn m10_80(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 111) in
  let c1 = wb(c0, off + 1, 117) in
  let c2 = wb(c1, off + 2, 116) in
  let c3 = wb(c2, off + 3, 64) in
  let c4 = wb(c3, off + 4, 118) in
  let c5 = wb(c4, off + 5, 52) in
  let c6 = wb(c5, off + 6, 10) in
  let c7 = wb(c6, off + 7, 32) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 32) in
  let c10 = wb(c9, off + 10, 32) in
  let c11 = wb(c10, off + 11, 32) in
  let c12 = wb(c11, off + 12, 32) in
  let c13 = wb(c12, off + 13, 32) in
  let c14 = wb(c13, off + 14, 32) in
  wb(c14, off + 15, 45);
fn m10_96(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 110) in
  let c2 = wb(c1, off + 2, 97) in
  let c3 = wb(c2, off + 3, 109) in
  let c4 = wb(c3, off + 4, 101) in
  let c5 = wb(c4, off + 5, 58) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 84) in
  let c8 = wb(c7, off + 8, 101) in
  let c9 = wb(c8, off + 9, 115) in
  let c10 = wb(c9, off + 10, 116) in
  let c11 = wb(c10, off + 11, 10) in
  let c12 = wb(c11, off + 12, 32) in
  wb(c12, off + 13, 32);
fn run_t10(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 26) in
  let s2 = m10_96(m10_80(m10_64(m10_48(m10_32(m10_16(m10_0(s1, 26), 42), 58), 74), 90), 106), 122) in
  let s3 = copy_base_slice(s2, 136, 124, 21) in
  rec_test(gha_validate(s3, 157), 10, 0);
fn m11_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 114) in
  let c1 = wb(c0, off + 1, 117) in
  let c2 = wb(c1, off + 2, 110) in
  let c3 = wb(c2, off + 3, 58) in
  let c4 = wb(c3, off + 4, 32) in
  let c5 = wb(c4, off + 5, 101) in
  let c6 = wb(c5, off + 6, 99) in
  let c7 = wb(c6, off + 7, 104) in
  let c8 = wb(c7, off + 8, 111) in
  let c9 = wb(c8, off + 9, 32) in
  let c10 = wb(c9, off + 10, 111) in
  let c11 = wb(c10, off + 11, 110) in
  let c12 = wb(c11, off + 12, 108) in
  let c13 = wb(c12, off + 13, 121) in
  let c14 = wb(c13, off + 14, 95) in
  wb(c14, off + 15, 114);
fn m11_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 117) in
  wb(c0, off + 1, 110);
fn run_t11(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 113) in
  let s2 = m11_16(m11_0(s1, 113), 129) in
  let s3 = copy_base_slice(s2, 131, 144, 1) in
  rec_test(gha_validate(s3, 132), 11, 0);
fn m12_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 111) in
  let c1 = wb(c0, off + 1, 114) in
  let c2 = wb(c1, off + 2, 103) in
  let c3 = wb(c2, off + 3, 47) in
  let c4 = wb(c3, off + 4, 114) in
  let c5 = wb(c4, off + 5, 101) in
  let c6 = wb(c5, off + 6, 112) in
  let c7 = wb(c6, off + 7, 111) in
  let c8 = wb(c7, off + 8, 47) in
  let c9 = wb(c8, off + 9, 46) in
  let c10 = wb(c9, off + 10, 103) in
  let c11 = wb(c10, off + 11, 105) in
  let c12 = wb(c11, off + 12, 116) in
  let c13 = wb(c12, off + 13, 104) in
  let c14 = wb(c13, off + 14, 117) in
  wb(c14, off + 15, 98);
fn m12_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 47) in
  let c1 = wb(c0, off + 1, 97) in
  let c2 = wb(c1, off + 2, 99) in
  let c3 = wb(c2, off + 3, 116) in
  let c4 = wb(c3, off + 4, 105) in
  let c5 = wb(c4, off + 5, 111) in
  let c6 = wb(c5, off + 6, 110) in
  let c7 = wb(c6, off + 7, 115) in
  let c8 = wb(c7, off + 8, 47) in
  let c9 = wb(c8, off + 9, 120) in
  let c10 = wb(c9, off + 10, 64) in
  let c11 = wb(c10, off + 11, 115) in
  let c12 = wb(c11, off + 12, 104) in
  wb(c12, off + 13, 97);
fn run_t12(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 85) in
  let s2 = m12_16(m12_0(s1, 85), 101) in
  let s3 = copy_base_slice(s2, 115, 104, 41) in
  rec_test(gha_validate(s3, 156), 12, 0);
fn w13_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 110) in
  let c1 = wb(c0, off + 1, 97) in
  let c2 = wb(c1, off + 2, 109) in
  let c3 = wb(c2, off + 3, 101) in
  let c4 = wb(c3, off + 4, 58) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 77) in
  let c7 = wb(c6, off + 7, 105) in
  let c8 = wb(c7, off + 8, 110) in
  let c9 = wb(c8, off + 9, 105) in
  let c10 = wb(c9, off + 10, 109) in
  let c11 = wb(c10, off + 11, 97) in
  let c12 = wb(c11, off + 12, 108) in
  let c13 = wb(c12, off + 13, 10) in
  let c14 = wb(c13, off + 14, 111) in
  wb(c14, off + 15, 110);
fn w13_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 58) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 112) in
  let c3 = wb(c2, off + 3, 117) in
  let c4 = wb(c3, off + 4, 108) in
  let c5 = wb(c4, off + 5, 108) in
  let c6 = wb(c5, off + 6, 95) in
  let c7 = wb(c6, off + 7, 114) in
  let c8 = wb(c7, off + 8, 101) in
  let c9 = wb(c8, off + 9, 113) in
  let c10 = wb(c9, off + 10, 117) in
  let c11 = wb(c10, off + 11, 101) in
  let c12 = wb(c11, off + 12, 115) in
  let c13 = wb(c12, off + 13, 116) in
  let c14 = wb(c13, off + 14, 10) in
  wb(c14, off + 15, 106);
fn w13_32(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 111) in
  let c1 = wb(c0, off + 1, 98) in
  let c2 = wb(c1, off + 2, 115) in
  let c3 = wb(c2, off + 3, 58) in
  let c4 = wb(c3, off + 4, 10) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 106) in
  let c8 = wb(c7, off + 8, 58) in
  let c9 = wb(c8, off + 9, 10) in
  let c10 = wb(c9, off + 10, 32) in
  let c11 = wb(c10, off + 11, 32) in
  let c12 = wb(c11, off + 12, 32) in
  let c13 = wb(c12, off + 13, 32) in
  let c14 = wb(c13, off + 14, 114) in
  wb(c14, off + 15, 117);
fn w13_48(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 110) in
  let c1 = wb(c0, off + 1, 115) in
  let c2 = wb(c1, off + 2, 45) in
  let c3 = wb(c2, off + 3, 111) in
  let c4 = wb(c3, off + 4, 110) in
  let c5 = wb(c4, off + 5, 58) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 117) in
  let c8 = wb(c7, off + 8, 98) in
  let c9 = wb(c8, off + 9, 117) in
  let c10 = wb(c9, off + 10, 110) in
  let c11 = wb(c10, off + 11, 116) in
  let c12 = wb(c11, off + 12, 117) in
  let c13 = wb(c12, off + 13, 45) in
  let c14 = wb(c13, off + 14, 108) in
  wb(c14, off + 15, 97);
fn w13_64(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 116) in
  let c1 = wb(c0, off + 1, 101) in
  let c2 = wb(c1, off + 2, 115) in
  let c3 = wb(c2, off + 3, 116) in
  let c4 = wb(c3, off + 4, 10) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 32) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 115) in
  let c10 = wb(c9, off + 10, 116) in
  let c11 = wb(c10, off + 11, 101) in
  let c12 = wb(c11, off + 12, 112) in
  let c13 = wb(c12, off + 13, 115) in
  let c14 = wb(c13, off + 14, 58) in
  wb(c14, off + 15, 10);
fn w13_80(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 32) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 32) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 45) in
  let c7 = wb(c6, off + 7, 32) in
  let c8 = wb(c7, off + 8, 114) in
  let c9 = wb(c8, off + 9, 117) in
  let c10 = wb(c9, off + 10, 110) in
  let c11 = wb(c10, off + 11, 58) in
  let c12 = wb(c11, off + 12, 32) in
  let c13 = wb(c12, off + 13, 101) in
  let c14 = wb(c13, off + 14, 120) in
  wb(c14, off + 15, 105);
fn w13_96(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 116) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 48) in
  wb(c2, off + 3, 10);
fn run_t13(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = w13_96(w13_80(w13_64(w13_48(w13_32(w13_16(w13_0(s0, 0), 16), 32), 48), 64), 80), 96) in
  rec_test(gha_validate(s1, 100), 13, 0);
fn run_t14(s:ints) -> ints = rec_test(gha_validate(clr_buf(s), 0), 14, 1);
fn w15_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 32) in
  let c3 = wb(c2, off + 3, 10) in
  let c4 = wb(c3, off + 4, 35) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 111) in
  let c7 = wb(c6, off + 7, 110) in
  let c8 = wb(c7, off + 8, 108) in
  let c9 = wb(c8, off + 9, 121) in
  let c10 = wb(c9, off + 10, 32) in
  let c11 = wb(c10, off + 11, 99) in
  let c12 = wb(c11, off + 12, 111) in
  let c13 = wb(c12, off + 13, 109) in
  let c14 = wb(c13, off + 14, 109) in
  wb(c14, off + 15, 101);
fn w15_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 110) in
  let c1 = wb(c0, off + 1, 116) in
  let c2 = wb(c1, off + 2, 10) in
  wb(c2, off + 3, 10);
fn run_t15(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = w15_16(w15_0(s0, 0), 16) in
  rec_test(gha_validate(s1, 20), 15, 1);
fn run_t16(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 9) in
  let s2 = s1 in
  let s3 = copy_base_slice(s2, 9, 18, 127) in
  rec_test(gha_validate(s3, 136), 16, 1);
fn w17_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 110) in
  let c1 = wb(c0, off + 1, 97) in
  let c2 = wb(c1, off + 2, 109) in
  let c3 = wb(c2, off + 3, 101) in
  let c4 = wb(c3, off + 4, 58) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 78) in
  let c7 = wb(c6, off + 7, 111) in
  let c8 = wb(c7, off + 8, 74) in
  let c9 = wb(c8, off + 9, 111) in
  let c10 = wb(c9, off + 10, 98) in
  let c11 = wb(c10, off + 11, 115) in
  let c12 = wb(c11, off + 12, 10) in
  let c13 = wb(c12, off + 13, 111) in
  let c14 = wb(c13, off + 14, 110) in
  wb(c14, off + 15, 58);
fn w17_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 112) in
  let c2 = wb(c1, off + 2, 117) in
  let c3 = wb(c2, off + 3, 115) in
  let c4 = wb(c3, off + 4, 104) in
  wb(c4, off + 5, 10);
fn run_t17(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = w17_16(w17_0(s0, 0), 16) in
  rec_test(gha_validate(s1, 22), 17, 1);
fn w18_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 110) in
  let c1 = wb(c0, off + 1, 97) in
  let c2 = wb(c1, off + 2, 109) in
  let c3 = wb(c2, off + 3, 101) in
  let c4 = wb(c3, off + 4, 58) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 79) in
  let c7 = wb(c6, off + 7, 110) in
  let c8 = wb(c7, off + 8, 108) in
  let c9 = wb(c8, off + 9, 121) in
  let c10 = wb(c9, off + 10, 78) in
  let c11 = wb(c10, off + 11, 97) in
  let c12 = wb(c11, off + 12, 109) in
  let c13 = wb(c12, off + 13, 101) in
  wb(c13, off + 14, 10);
fn run_t18(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = w18_0(s0, 0) in
  rec_test(gha_validate(s1, 15), 18, 1);
fn m19_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 1) in
  let c1 = wb(c0, off + 1, 73) in
  let c2 = wb(c1, off + 2, 10) in
  let c3 = wb(c2, off + 3, 110) in
  let c4 = wb(c3, off + 4, 97) in
  let c5 = wb(c4, off + 5, 109) in
  let c6 = wb(c5, off + 6, 101) in
  let c7 = wb(c6, off + 7, 58) in
  let c8 = wb(c7, off + 8, 32) in
  wb(c8, off + 9, 67);
fn run_t19(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 7) in
  let s2 = m19_0(s1, 7) in
  let s3 = copy_base_slice(s2, 17, 7, 138) in
  rec_test(gha_validate(s3, 155), 19, 2);
fn m20_0(s:ints, off:int) -> ints =
  wb(s, off + 0, 7);
fn run_t20(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 145) in
  let s2 = m20_0(s1, 145) in
  let s3 = copy_base_slice(s2, 146, 145, 0) in
  rec_test(gha_validate(s3, 146), 20, 2);
fn m21_0(s:ints, off:int) -> ints =
  wb(s, off + 0, 27);
fn run_t21(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 0) in
  let s2 = m21_0(s1, 0) in
  let s3 = copy_base_slice(s2, 1, 0, 145) in
  rec_test(gha_validate(s3, 146), 21, 2);
fn m22_0(s:ints, off:int) -> ints =
  wb(s, off + 0, 9);
fn run_t22(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 24) in
  let s2 = m22_0(s1, 24) in
  let s3 = copy_base_slice(s2, 25, 26, 119) in
  rec_test(gha_validate(s3, 144), 22, 3);
fn m23_0(s:ints, off:int) -> ints =
  wb(s, off + 0, 9);
fn run_t23(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 33) in
  let s2 = m23_0(s1, 33) in
  let s3 = copy_base_slice(s2, 34, 37, 108) in
  rec_test(gha_validate(s3, 142), 23, 3);
fn m24_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 9) in
  let c1 = wb(c0, off + 1, 110) in
  let c2 = wb(c1, off + 2, 97) in
  let c3 = wb(c2, off + 3, 109) in
  let c4 = wb(c3, off + 4, 101) in
  let c5 = wb(c4, off + 5, 58) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 84) in
  let c8 = wb(c7, off + 8, 97) in
  let c9 = wb(c8, off + 9, 98) in
  wb(c9, off + 10, 10);
fn run_t24(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 0) in
  let s2 = m24_0(s1, 0) in
  let s3 = copy_base_slice(s2, 11, 0, 145) in
  rec_test(gha_validate(s3, 156), 24, 3);
fn m25_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 98) in
  let c1 = wb(c0, off + 1, 97) in
  let c2 = wb(c1, off + 2, 100) in
  let c3 = wb(c2, off + 3, 108) in
  let c4 = wb(c3, off + 4, 105) in
  let c5 = wb(c4, off + 5, 110) in
  let c6 = wb(c5, off + 6, 101) in
  wb(c6, off + 7, 10);
fn run_t25(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 0) in
  let s2 = m25_0(s1, 0) in
  let s3 = copy_base_slice(s2, 8, 0, 145) in
  rec_test(gha_validate(s3, 153), 25, 4);
fn m26_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 116) in
  let c1 = wb(c0, off + 1, 114) in
  let c2 = wb(c1, off + 2, 97) in
  let c3 = wb(c2, off + 3, 105) in
  let c4 = wb(c3, off + 4, 108) in
  let c5 = wb(c4, off + 5, 105) in
  let c6 = wb(c5, off + 6, 110) in
  let c7 = wb(c6, off + 7, 103) in
  let c8 = wb(c7, off + 8, 95) in
  let c9 = wb(c8, off + 9, 110) in
  let c10 = wb(c9, off + 10, 111) in
  let c11 = wb(c10, off + 11, 95) in
  let c12 = wb(c11, off + 12, 99) in
  let c13 = wb(c12, off + 13, 111) in
  let c14 = wb(c13, off + 14, 108) in
  wb(c14, off + 15, 111);
fn m26_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 110) in
  wb(c0, off + 1, 10);
fn run_t26(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 145) in
  let s2 = m26_16(m26_0(s1, 145), 161) in
  let s3 = copy_base_slice(s2, 163, 145, 0) in
  rec_test(gha_validate(s3, 163), 26, 4);
fn m27_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 117) in
  let c1 = wb(c0, off + 1, 110) in
  let c2 = wb(c1, off + 2, 107) in
  let c3 = wb(c2, off + 3, 110) in
  let c4 = wb(c3, off + 4, 111) in
  let c5 = wb(c4, off + 5, 119) in
  let c6 = wb(c5, off + 6, 110) in
  let c7 = wb(c6, off + 7, 58) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 49) in
  wb(c9, off + 10, 10);
fn run_t27(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 0) in
  let s2 = m27_0(s1, 0) in
  let s3 = copy_base_slice(s2, 11, 0, 145) in
  rec_test(gha_validate(s3, 156), 27, 5);
fn m28_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 115) in
  let c1 = wb(c0, off + 1, 116) in
  let c2 = wb(c1, off + 2, 101) in
  let c3 = wb(c2, off + 3, 112) in
  let c4 = wb(c3, off + 4, 115) in
  let c5 = wb(c4, off + 5, 58) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 91) in
  let c8 = wb(c7, off + 8, 93) in
  wb(c8, off + 9, 10);
fn run_t28(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 0) in
  let s2 = m28_0(s1, 0) in
  let s3 = copy_base_slice(s2, 10, 0, 145) in
  rec_test(gha_validate(s3, 155), 28, 5);
fn m29_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 118) in
  let c1 = wb(c0, off + 1, 101) in
  let c2 = wb(c1, off + 2, 114) in
  let c3 = wb(c2, off + 3, 115) in
  let c4 = wb(c3, off + 4, 105) in
  let c5 = wb(c4, off + 5, 111) in
  let c6 = wb(c5, off + 6, 110) in
  let c7 = wb(c6, off + 7, 58) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 50) in
  wb(c9, off + 10, 10);
fn run_t29(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 0) in
  let s2 = m29_0(s1, 0) in
  let s3 = copy_base_slice(s2, 11, 0, 145) in
  rec_test(gha_validate(s3, 156), 29, 5);
fn w30_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 111) in
  let c1 = wb(c0, off + 1, 110) in
  let c2 = wb(c1, off + 2, 58) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 112) in
  let c5 = wb(c4, off + 5, 117) in
  let c6 = wb(c5, off + 6, 115) in
  let c7 = wb(c6, off + 7, 104) in
  let c8 = wb(c7, off + 8, 10) in
  let c9 = wb(c8, off + 9, 111) in
  let c10 = wb(c9, off + 10, 110) in
  let c11 = wb(c10, off + 11, 58) in
  let c12 = wb(c11, off + 12, 32) in
  let c13 = wb(c12, off + 13, 112) in
  let c14 = wb(c13, off + 14, 117) in
  wb(c14, off + 15, 108);
fn w30_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 108) in
  let c1 = wb(c0, off + 1, 95) in
  let c2 = wb(c1, off + 2, 114) in
  let c3 = wb(c2, off + 3, 101) in
  let c4 = wb(c3, off + 4, 113) in
  let c5 = wb(c4, off + 5, 117) in
  let c6 = wb(c5, off + 6, 101) in
  let c7 = wb(c6, off + 7, 115) in
  let c8 = wb(c7, off + 8, 116) in
  let c9 = wb(c8, off + 9, 10) in
  let c10 = wb(c9, off + 10, 106) in
  let c11 = wb(c10, off + 11, 111) in
  let c12 = wb(c11, off + 12, 98) in
  let c13 = wb(c12, off + 13, 115) in
  let c14 = wb(c13, off + 14, 58) in
  wb(c14, off + 15, 10);
fn w30_32(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 98) in
  let c3 = wb(c2, off + 3, 58) in
  let c4 = wb(c3, off + 4, 10) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 32) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 114) in
  let c10 = wb(c9, off + 10, 117) in
  let c11 = wb(c10, off + 11, 110) in
  let c12 = wb(c11, off + 12, 115) in
  let c13 = wb(c12, off + 13, 45) in
  let c14 = wb(c13, off + 14, 111) in
  wb(c14, off + 15, 110);
fn w30_48(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 58) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 117) in
  let c3 = wb(c2, off + 3, 10) in
  let c4 = wb(c3, off + 4, 32) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 32) in
  let c8 = wb(c7, off + 8, 115) in
  let c9 = wb(c8, off + 9, 116) in
  let c10 = wb(c9, off + 10, 101) in
  let c11 = wb(c10, off + 11, 112) in
  let c12 = wb(c11, off + 12, 115) in
  let c13 = wb(c12, off + 13, 58) in
  let c14 = wb(c13, off + 14, 10) in
  wb(c14, off + 15, 32);
fn w30_64(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 32) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 32) in
  let c5 = wb(c4, off + 5, 45) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 114) in
  let c8 = wb(c7, off + 8, 117) in
  let c9 = wb(c8, off + 9, 110) in
  let c10 = wb(c9, off + 10, 58) in
  let c11 = wb(c10, off + 11, 32) in
  let c12 = wb(c11, off + 12, 120) in
  wb(c12, off + 13, 10);
fn run_t30(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = w30_64(w30_48(w30_32(w30_16(w30_0(s0, 0), 16), 32), 48), 64) in
  rec_test(gha_validate(s1, 78), 30, 6);
fn w31_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 110) in
  let c1 = wb(c0, off + 1, 97) in
  let c2 = wb(c1, off + 2, 109) in
  let c3 = wb(c2, off + 3, 101) in
  let c4 = wb(c3, off + 4, 58) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 65) in
  let c7 = wb(c6, off + 7, 10) in
  let c8 = wb(c7, off + 8, 110) in
  let c9 = wb(c8, off + 9, 97) in
  let c10 = wb(c9, off + 10, 109) in
  let c11 = wb(c10, off + 11, 101) in
  let c12 = wb(c11, off + 12, 58) in
  let c13 = wb(c12, off + 13, 32) in
  let c14 = wb(c13, off + 14, 66) in
  wb(c14, off + 15, 10);
fn w31_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 111) in
  let c1 = wb(c0, off + 1, 110) in
  let c2 = wb(c1, off + 2, 58) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 112) in
  let c5 = wb(c4, off + 5, 117) in
  let c6 = wb(c5, off + 6, 115) in
  let c7 = wb(c6, off + 7, 104) in
  let c8 = wb(c7, off + 8, 10) in
  let c9 = wb(c8, off + 9, 106) in
  let c10 = wb(c9, off + 10, 111) in
  let c11 = wb(c10, off + 11, 98) in
  let c12 = wb(c11, off + 12, 115) in
  let c13 = wb(c12, off + 13, 58) in
  let c14 = wb(c13, off + 14, 10) in
  wb(c14, off + 15, 32);
fn w31_32(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 98) in
  let c2 = wb(c1, off + 2, 58) in
  let c3 = wb(c2, off + 3, 10) in
  let c4 = wb(c3, off + 4, 32) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 32) in
  let c8 = wb(c7, off + 8, 114) in
  let c9 = wb(c8, off + 9, 117) in
  let c10 = wb(c9, off + 10, 110) in
  let c11 = wb(c10, off + 11, 115) in
  let c12 = wb(c11, off + 12, 45) in
  let c13 = wb(c12, off + 13, 111) in
  let c14 = wb(c13, off + 14, 110) in
  wb(c14, off + 15, 58);
fn w31_48(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 117) in
  let c2 = wb(c1, off + 2, 10) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 32) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 115) in
  let c8 = wb(c7, off + 8, 116) in
  let c9 = wb(c8, off + 9, 101) in
  let c10 = wb(c9, off + 10, 112) in
  let c11 = wb(c10, off + 11, 115) in
  let c12 = wb(c11, off + 12, 58) in
  let c13 = wb(c12, off + 13, 10) in
  let c14 = wb(c13, off + 14, 32) in
  wb(c14, off + 15, 32);
fn w31_64(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 32) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 45) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 114) in
  let c7 = wb(c6, off + 7, 117) in
  let c8 = wb(c7, off + 8, 110) in
  let c9 = wb(c8, off + 9, 58) in
  let c10 = wb(c9, off + 10, 32) in
  let c11 = wb(c10, off + 11, 120) in
  wb(c11, off + 12, 10);
fn run_t31(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = w31_64(w31_48(w31_32(w31_16(w31_0(s0, 0), 16), 32), 48), 64) in
  rec_test(gha_validate(s1, 77), 31, 6);
fn m32_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 106) in
  let c1 = wb(c0, off + 1, 111) in
  let c2 = wb(c1, off + 2, 98) in
  let c3 = wb(c2, off + 3, 115) in
  let c4 = wb(c3, off + 4, 58) in
  let c5 = wb(c4, off + 5, 10) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 32) in
  let c8 = wb(c7, off + 8, 99) in
  let c9 = wb(c8, off + 9, 58) in
  let c10 = wb(c9, off + 10, 10) in
  let c11 = wb(c10, off + 11, 32) in
  let c12 = wb(c11, off + 12, 32) in
  let c13 = wb(c12, off + 13, 32) in
  let c14 = wb(c13, off + 14, 32) in
  wb(c14, off + 15, 114);
fn m32_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 117) in
  let c1 = wb(c0, off + 1, 110) in
  let c2 = wb(c1, off + 2, 115) in
  let c3 = wb(c2, off + 3, 45) in
  let c4 = wb(c3, off + 4, 111) in
  let c5 = wb(c4, off + 5, 110) in
  let c6 = wb(c5, off + 6, 58) in
  let c7 = wb(c6, off + 7, 32) in
  let c8 = wb(c7, off + 8, 117) in
  let c9 = wb(c8, off + 9, 10) in
  let c10 = wb(c9, off + 10, 32) in
  let c11 = wb(c10, off + 11, 32) in
  let c12 = wb(c11, off + 12, 32) in
  let c13 = wb(c12, off + 13, 32) in
  let c14 = wb(c13, off + 14, 115) in
  wb(c14, off + 15, 116);
fn m32_32(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 101) in
  let c1 = wb(c0, off + 1, 112) in
  let c2 = wb(c1, off + 2, 115) in
  let c3 = wb(c2, off + 3, 58) in
  let c4 = wb(c3, off + 4, 10) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 32) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 32) in
  let c10 = wb(c9, off + 10, 32) in
  let c11 = wb(c10, off + 11, 45) in
  let c12 = wb(c11, off + 12, 32) in
  let c13 = wb(c12, off + 13, 114) in
  let c14 = wb(c13, off + 14, 117) in
  wb(c14, off + 15, 110);
fn m32_48(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 58) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 120) in
  wb(c2, off + 3, 10);
fn run_t32(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 145) in
  let s2 = m32_48(m32_32(m32_16(m32_0(s1, 145), 161), 177), 193) in
  let s3 = copy_base_slice(s2, 197, 145, 0) in
  rec_test(gha_validate(s3, 197), 32, 6);
fn w33_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 110) in
  let c1 = wb(c0, off + 1, 97) in
  let c2 = wb(c1, off + 2, 109) in
  let c3 = wb(c2, off + 3, 101) in
  let c4 = wb(c3, off + 4, 58) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 69) in
  let c7 = wb(c6, off + 7, 10) in
  let c8 = wb(c7, off + 8, 111) in
  let c9 = wb(c8, off + 9, 110) in
  let c10 = wb(c9, off + 10, 58) in
  let c11 = wb(c10, off + 11, 32) in
  let c12 = wb(c11, off + 12, 112) in
  let c13 = wb(c12, off + 13, 117) in
  let c14 = wb(c13, off + 14, 115) in
  wb(c14, off + 15, 104);
fn w33_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 10) in
  let c1 = wb(c0, off + 1, 106) in
  let c2 = wb(c1, off + 2, 111) in
  let c3 = wb(c2, off + 3, 98) in
  let c4 = wb(c3, off + 4, 115) in
  let c5 = wb(c4, off + 5, 58) in
  wb(c5, off + 6, 10);
fn run_t33(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = w33_16(w33_0(s0, 0), 16) in
  rec_test(gha_validate(s1, 23), 33, 7);
fn w34_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 111) in
  let c1 = wb(c0, off + 1, 110) in
  let c2 = wb(c1, off + 2, 58) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 112) in
  let c5 = wb(c4, off + 5, 117) in
  let c6 = wb(c5, off + 6, 115) in
  let c7 = wb(c6, off + 7, 104) in
  let c8 = wb(c7, off + 8, 10) in
  let c9 = wb(c8, off + 9, 106) in
  let c10 = wb(c9, off + 10, 111) in
  let c11 = wb(c10, off + 11, 98) in
  let c12 = wb(c11, off + 12, 115) in
  let c13 = wb(c12, off + 13, 58) in
  let c14 = wb(c13, off + 14, 10) in
  wb(c14, off + 15, 32);
fn w34_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 35) in
  let c2 = wb(c1, off + 2, 32) in
  let c3 = wb(c2, off + 3, 99) in
  let c4 = wb(c3, off + 4, 111) in
  let c5 = wb(c4, off + 5, 109) in
  let c6 = wb(c5, off + 6, 109) in
  let c7 = wb(c6, off + 7, 101) in
  let c8 = wb(c7, off + 8, 110) in
  let c9 = wb(c8, off + 9, 116) in
  let c10 = wb(c9, off + 10, 32) in
  let c11 = wb(c10, off + 11, 111) in
  let c12 = wb(c11, off + 12, 110) in
  let c13 = wb(c12, off + 13, 108) in
  let c14 = wb(c13, off + 14, 121) in
  wb(c14, off + 15, 10);
fn run_t34(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = w34_16(w34_0(s0, 0), 16) in
  rec_test(gha_validate(s1, 32), 34, 7);
fn run_t35(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 37) in
  let s2 = s1 in
  let s3 = copy_base_slice(s2, 37, 64, 81) in
  rec_test(gha_validate(s3, 118), 35, 8);
fn m36_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 106) in
  let c3 = wb(c2, off + 3, 50) in
  let c4 = wb(c3, off + 4, 58) in
  let c5 = wb(c4, off + 5, 10) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 32) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 32) in
  let c10 = wb(c9, off + 10, 115) in
  let c11 = wb(c10, off + 11, 116) in
  let c12 = wb(c11, off + 12, 101) in
  let c13 = wb(c12, off + 13, 112) in
  let c14 = wb(c13, off + 14, 115) in
  wb(c14, off + 15, 58);
fn m36_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 10) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 32) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 32) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 45) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 114) in
  let c10 = wb(c9, off + 10, 117) in
  let c11 = wb(c10, off + 11, 110) in
  let c12 = wb(c11, off + 12, 58) in
  let c13 = wb(c12, off + 13, 32) in
  let c14 = wb(c13, off + 14, 120) in
  wb(c14, off + 15, 10);
fn run_t36(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 145) in
  let s2 = m36_16(m36_0(s1, 145), 161) in
  let s3 = copy_base_slice(s2, 177, 145, 0) in
  rec_test(gha_validate(s3, 177), 36, 8);
fn m37_0(s:ints, off:int) -> ints =
  wb(s, off + 0, 49);
fn run_t37(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 26) in
  let s2 = m37_0(s1, 26) in
  let s3 = copy_base_slice(s2, 27, 26, 119) in
  rec_test(gha_validate(s3, 146), 37, 9);
fn m38_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 45) in
  let c1 = wb(c0, off + 1, 98) in
  wb(c1, off + 2, 97);
fn run_t38(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 26) in
  let s2 = m38_0(s1, 26) in
  let s3 = copy_base_slice(s2, 29, 30, 115) in
  rec_test(gha_validate(s3, 144), 38, 9);
fn m39_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 97) in
  let c1 = wb(c0, off + 1, 100) in
  let c2 = wb(c1, off + 2, 46) in
  let c3 = wb(c2, off + 3, 110) in
  let c4 = wb(c3, off + 4, 97) in
  let c5 = wb(c4, off + 5, 109) in
  wb(c5, off + 6, 101);
fn run_t39(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 27) in
  let s2 = m39_0(s1, 27) in
  let s3 = copy_base_slice(s2, 34, 31, 114) in
  rec_test(gha_validate(s3, 148), 39, 9);
fn w40_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 111) in
  let c1 = wb(c0, off + 1, 110) in
  let c2 = wb(c1, off + 2, 58) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 112) in
  let c5 = wb(c4, off + 5, 117) in
  let c6 = wb(c5, off + 6, 115) in
  let c7 = wb(c6, off + 7, 104) in
  let c8 = wb(c7, off + 8, 10) in
  let c9 = wb(c8, off + 9, 106) in
  let c10 = wb(c9, off + 10, 111) in
  let c11 = wb(c10, off + 11, 98) in
  let c12 = wb(c11, off + 12, 115) in
  let c13 = wb(c12, off + 13, 58) in
  let c14 = wb(c13, off + 14, 10) in
  wb(c14, off + 15, 32);
fn w40_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 98) in
  let c2 = wb(c1, off + 2, 58) in
  let c3 = wb(c2, off + 3, 10) in
  let c4 = wb(c3, off + 4, 32) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 32) in
  let c8 = wb(c7, off + 8, 114) in
  let c9 = wb(c8, off + 9, 117) in
  let c10 = wb(c9, off + 10, 110) in
  let c11 = wb(c10, off + 11, 115) in
  let c12 = wb(c11, off + 12, 45) in
  let c13 = wb(c12, off + 13, 111) in
  let c14 = wb(c13, off + 14, 110) in
  wb(c14, off + 15, 58);
fn w40_32(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 117) in
  let c2 = wb(c1, off + 2, 98) in
  let c3 = wb(c2, off + 3, 117) in
  let c4 = wb(c3, off + 4, 110) in
  let c5 = wb(c4, off + 5, 116) in
  let c6 = wb(c5, off + 6, 117) in
  let c7 = wb(c6, off + 7, 45) in
  let c8 = wb(c7, off + 8, 108) in
  let c9 = wb(c8, off + 9, 97) in
  let c10 = wb(c9, off + 10, 116) in
  let c11 = wb(c10, off + 11, 101) in
  let c12 = wb(c11, off + 12, 115) in
  let c13 = wb(c12, off + 13, 116) in
  wb(c13, off + 14, 10);
fn run_t40(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = w40_32(w40_16(w40_0(s0, 0), 16), 32) in
  rec_test(gha_validate(s1, 47), 40, 10);
fn w41_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 111) in
  let c1 = wb(c0, off + 1, 110) in
  let c2 = wb(c1, off + 2, 58) in
  let c3 = wb(c2, off + 3, 32) in
  let c4 = wb(c3, off + 4, 112) in
  let c5 = wb(c4, off + 5, 117) in
  let c6 = wb(c5, off + 6, 115) in
  let c7 = wb(c6, off + 7, 104) in
  let c8 = wb(c7, off + 8, 10) in
  let c9 = wb(c8, off + 9, 106) in
  let c10 = wb(c9, off + 10, 111) in
  let c11 = wb(c10, off + 11, 98) in
  let c12 = wb(c11, off + 12, 115) in
  let c13 = wb(c12, off + 13, 58) in
  let c14 = wb(c13, off + 14, 10) in
  wb(c14, off + 15, 32);
fn w41_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 98) in
  let c2 = wb(c1, off + 2, 58) in
  let c3 = wb(c2, off + 3, 10) in
  let c4 = wb(c3, off + 4, 32) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 32) in
  let c8 = wb(c7, off + 8, 114) in
  let c9 = wb(c8, off + 9, 117) in
  let c10 = wb(c9, off + 10, 110) in
  let c11 = wb(c10, off + 11, 115) in
  let c12 = wb(c11, off + 12, 45) in
  let c13 = wb(c12, off + 13, 111) in
  let c14 = wb(c13, off + 14, 110) in
  wb(c14, off + 15, 58);
fn w41_32(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 117) in
  let c2 = wb(c1, off + 2, 98) in
  let c3 = wb(c2, off + 3, 117) in
  let c4 = wb(c3, off + 4, 110) in
  let c5 = wb(c4, off + 5, 116) in
  let c6 = wb(c5, off + 6, 117) in
  let c7 = wb(c6, off + 7, 45) in
  let c8 = wb(c7, off + 8, 108) in
  let c9 = wb(c8, off + 9, 97) in
  let c10 = wb(c9, off + 10, 116) in
  let c11 = wb(c10, off + 11, 101) in
  let c12 = wb(c11, off + 12, 115) in
  let c13 = wb(c12, off + 13, 116) in
  let c14 = wb(c13, off + 14, 10) in
  wb(c14, off + 15, 32);
fn w41_48(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 32) in
  let c1 = wb(c0, off + 1, 32) in
  let c2 = wb(c1, off + 2, 32) in
  let c3 = wb(c2, off + 3, 115) in
  let c4 = wb(c3, off + 4, 116) in
  let c5 = wb(c4, off + 5, 101) in
  let c6 = wb(c5, off + 6, 112) in
  let c7 = wb(c6, off + 7, 115) in
  let c8 = wb(c7, off + 8, 58) in
  wb(c8, off + 9, 10);
fn run_t41(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = w41_48(w41_32(w41_16(w41_0(s0, 0), 16), 32), 48) in
  rec_test(gha_validate(s1, 58), 41, 10);
fn m42_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 110) in
  let c1 = wb(c0, off + 1, 97) in
  let c2 = wb(c1, off + 2, 109) in
  let c3 = wb(c2, off + 3, 101) in
  let c4 = wb(c3, off + 4, 58) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 78) in
  let c7 = wb(c6, off + 7, 111) in
  let c8 = wb(c7, off + 8, 65) in
  let c9 = wb(c8, off + 9, 99) in
  let c10 = wb(c9, off + 10, 116) in
  let c11 = wb(c10, off + 11, 105) in
  let c12 = wb(c11, off + 12, 111) in
  wb(c12, off + 13, 110);
fn run_t42(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 79) in
  let s2 = m42_0(s1, 79) in
  let s3 = copy_base_slice(s2, 93, 104, 41) in
  rec_test(gha_validate(s3, 134), 42, 11);
fn m43_0(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 101) in
  let c1 = wb(c0, off + 1, 110) in
  let c2 = wb(c1, off + 2, 118) in
  let c3 = wb(c2, off + 3, 58) in
  let c4 = wb(c3, off + 4, 10) in
  let c5 = wb(c4, off + 5, 32) in
  let c6 = wb(c5, off + 6, 32) in
  let c7 = wb(c6, off + 7, 32) in
  let c8 = wb(c7, off + 8, 32) in
  let c9 = wb(c8, off + 9, 32) in
  let c10 = wb(c9, off + 10, 32) in
  let c11 = wb(c10, off + 11, 32) in
  let c12 = wb(c11, off + 12, 32) in
  let c13 = wb(c12, off + 13, 32) in
  let c14 = wb(c13, off + 14, 32) in
  wb(c14, off + 15, 88);
fn m43_16(s:ints, off:int) -> ints =
  let c0 = wb(s, off + 0, 58) in
  let c1 = wb(c0, off + 1, 32) in
  wb(c1, off + 2, 49);
fn run_t43(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = copy_base_slice(s0, 0, 0, 132) in
  let s2 = m43_16(m43_0(s1, 132), 148) in
  let s3 = copy_base_slice(s2, 151, 144, 1) in
  rec_test(gha_validate(s3, 152), 43, 11);

fn run_batch0(s:ints) -> ints =
  let v0 = run_t0(s) in
  let v1 = run_t1(v0) in
  let v2 = run_t2(v1) in
  let v3 = run_t3(v2) in
  let v4 = run_t4(v3) in
  let v5 = run_t5(v4) in
  let v6 = run_t6(v5) in
  let v7 = run_t7(v6) in
  let v8 = run_t8(v7) in
  let v9 = run_t9(v8) in
  run_t10(v9);

fn run_batch1(s:ints) -> ints =
  let v11 = run_t11(s) in
  let v12 = run_t12(v11) in
  let v13 = run_t13(v12) in
  let v14 = run_t14(v13) in
  let v15 = run_t15(v14) in
  let v16 = run_t16(v15) in
  let v17 = run_t17(v16) in
  let v18 = run_t18(v17) in
  let v19 = run_t19(v18) in
  let v20 = run_t20(v19) in
  run_t21(v20);

fn run_batch2(s:ints) -> ints =
  let v22 = run_t22(s) in
  let v23 = run_t23(v22) in
  let v24 = run_t24(v23) in
  let v25 = run_t25(v24) in
  let v26 = run_t26(v25) in
  let v27 = run_t27(v26) in
  let v28 = run_t28(v27) in
  let v29 = run_t29(v28) in
  let v30 = run_t30(v29) in
  let v31 = run_t31(v30) in
  run_t32(v31);

fn run_batch3(s:ints) -> ints =
  let v33 = run_t33(s) in
  let v34 = run_t34(v33) in
  let v35 = run_t35(v34) in
  let v36 = run_t36(v35) in
  let v37 = run_t37(v36) in
  let v38 = run_t38(v37) in
  let v39 = run_t39(v38) in
  let v40 = run_t40(v39) in
  let v41 = run_t41(v40) in
  let v42 = run_t42(v41) in
  run_t43(v42);

fn main(s:ints) -> ints =
  let sb = stage_base(s) in
  let s0 = ints_set(sb, 2, 0) in
  let s1 = ints_set(s0, 3, 0) in
  let s2 = run_batch3(run_batch2(run_batch1(run_batch0(s1)))) in
  let passed = ints_get(s2, 2, 0) in
  let failed = ints_get(s2, 3, 0) in
  let ok = (passed == 44 && failed == 0) ? 1 : 0 in
  let r0 = ints_set(s2, 0, ok) in
  let r1 = ints_set(r0, 1, 44) in
  let r2 = ints_set(r1, 4, ok) in
  let r3 = ints_set(r2, 5, ok) in
  let r4 = ints_set(r3, 6, ok) in
  ints_set(r4, 7, 1195917657);
