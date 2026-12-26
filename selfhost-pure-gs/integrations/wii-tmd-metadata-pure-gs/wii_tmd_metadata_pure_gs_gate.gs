// GS-CODE-PURE-GS-WII-TMD-METADATA-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc validator for Nintendo Wii (.tmd)
// v0 Title Metadata header (484 bytes) & 36-byte content record table.
//
// Region layout (8192 ints):
//   0..1087   : synthetic Wii .tmd byte buffer (484 + 16*36 = 1060 bytes max)
//   6000..6005: scratch slots (err, num_contents, boot_index, sig_type, recs_ok, last_cid)
//   7936..7943: summary <8i> [total, pass, fail, ok_cnt, rej_cnt, last_num_contents,
//               last_recs_ok, 0x544D4430]
//   7944..7987: 44 per-test pass flags (1 = PASS, 0 = FAIL)

fn wb(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v & 255);
fn ws(s:ints, idx:int, v:int) -> ints = ints_set(s, idx, v);
fn rb(s:ints, idx:int) -> int = ints_get(s, idx, 0) & 255;
fn rs(s:ints, idx:int) -> int = ints_get(s, idx, 0);

fn be16(s:ints, off:int) -> int =
  (rb(s, off) * 256) + rb(s, off + 1);

fn be32_hi_bad(s:ints, off:int) -> int =
  (rb(s, off) >= 128) ? 1 : 0;

fn be32_pos(s:ints, off:int) -> int =
  (rb(s, off) * 16777216) + (rb(s, off + 1) * 65536) + (rb(s, off + 2) * 256) + rb(s, off + 3);

fn w_be16(s:ints, off:int, v:int) -> ints =
  let s1 = wb(s, off, (v / 256) & 255) in
  wb(s1, off + 1, v & 255);

fn w_be32(s:ints, off:int, v:int) -> ints =
  let s1 = wb(s, off, (v / 16777216) & 255) in
  let s2 = wb(s1, off + 1, (v / 65536) & 255) in
  let s3 = wb(s2, off + 2, (v / 256) & 255) in
  wb(s3, off + 3, v & 255);

fn is_print(b:int) -> int =
  ((b >= 32) && (b <= 126)) ? 1 : 0;

// Validate 64-byte NUL-terminated printable ASCII issuer at 0x140..0x17F (320..383)
// scratch slot 6010 = saw_nul, 6011 = bad, 6012 = non_empty
fn issuer_step(s:ints, i:int, _arg:int) -> ints =
  let b = rb(s, 320 + i) in
  let nul = rs(s, 6010) in
  let bad = rs(s, 6011) in
  let ne = rs(s, 6012) in
  let nnul = (b == 0) ? 1 : nul in
  let nbad = ((nul == 0) && (b != 0) && (is_print(b) == 0)) ? 1 : bad in
  let nne = ((i == 0) && (b != 0) && (is_print(b) == 1)) ? 1 : ne in
  let s1 = ws(s, 6010, nnul) in
  let s2 = ws(s1, 6011, nbad) in
  ws(s2, 6012, nne);

fn check_issuer(s:ints) -> ints =
  let s1 = ws(s, 6010, 0) in
  let s2 = ws(s1, 6011, 0) in
  let s3 = ws(s2, 6012, 0) in
  iterate(issuer_step, 64, s3, 0);

fn title_id_nonzero(s:ints) -> int =
  let sum =
    rb(s, 396) + rb(s, 397) + rb(s, 398) + rb(s, 399) +
    rb(s, 400) + rb(s, 401) + rb(s, 402) + rb(s, 403) in
  (sum > 0) ? 1 : 0;

fn sig_type_ok(st:int) -> int =
  ((st == 65536) || (st == 65537) || (st == 65538)) ? 1 : 0;

fn content_step_active(s:ints, i:int, ncon:int) -> ints =
  let off = 484 + (i * 36) in
  let cidx = be16(s, off + 4) in
  let sz_hi_bad = ((rb(s, off + 8) + rb(s, off + 9) + rb(s, off + 10) + rb(s, off + 11)) != 0) ? 1 : 0 in
  let lo_msb_bad = be32_hi_bad(s, off + 12) in
  let lo = (lo_msb_bad == 0) ? be32_pos(s, off + 12) : 0 in
  let cid = (be32_hi_bad(s, off) == 0) ? be32_pos(s, off) : 0 in
  let bad =
    (cidx >= ncon) ? 1 :
    (sz_hi_bad != 0) ? 1 :
    (lo_msb_bad != 0) ? 1 :
    (lo == 0) ? 1 :
    0 in
  let prev_ro = rs(s, 6004) in
  let next_ro = (bad != 0) ? prev_ro : (i + 1) in
  let s1 = ws(s, 6000, (bad != 0) ? 8 : 0) in
  let s2 = ws(s1, 6004, next_ro) in
  ws(s2, 6005, cid);

fn content_step(s:ints, i:int, ncon:int) -> ints =
  let err = rs(s, 6000) in
  ((err != 0) || (i >= ncon)) ? s : content_step_active(s, i, ncon);

fn validate_tmd_core(s:ints, buf_len:int) -> ints =
  let s_iss = check_issuer(s) in
  let iss_bad = rs(s_iss, 6011) in
  let iss_ne = rs(s_iss, 6012) in
  let st_hi = be32_hi_bad(s_iss, 0) in
  let st = (st_hi == 0) ? be32_pos(s_iss, 0) : 0 in
  let ver = rb(s_iss, 384) in
  let tid_ok = title_id_nonzero(s_iss) in
  let bidx = be16(s_iss, 476) in
  let ncon = be16(s_iss, 478) in
  let exp_len = 484 + (ncon * 36) in
  let h_err =
    (buf_len < 484) ? 1 :
    ((st_hi != 0) || (sig_type_ok(st) == 0)) ? 2 :
    ((iss_ne == 0) || (iss_bad != 0)) ? 3 :
    (ver != 0) ? 4 :
    (tid_ok == 0) ? 5 :
    ((ncon == 0) || (ncon > 512) || (bidx >= ncon)) ? 6 :
    (buf_len != exp_len) ? 7 :
    0 in
  let s1 = ws(s_iss, 6000, h_err) in
  let s2 = ws(s1, 6001, ncon) in
  let s3 = ws(s2, 6002, bidx) in
  let s4 = ws(s3, 6003, st) in
  let s5 = ws(s4, 6004, 0) in
  let s6 = ws(s5, 6005, 0) in
  iterate(content_step, 16, s6, ncon);

// Buffer helpers
fn zero_step(s:ints, i:int, _arg:int) -> ints = wb(s, i, 0);
fn zero_buf(s:ints) -> ints = iterate(zero_step, 1088, s, 0);

// Write issuer "Root-CA00000001" at 0x140 (320)
fn write_issuer(s:ints) -> ints =
  let s1 = wb(s, 320, 82) in
  let s2 = wb(s1, 321, 111) in
  let s3 = wb(s2, 322, 111) in
  let s4 = wb(s3, 323, 116) in
  let s5 = wb(s4, 324, 45) in
  let s6 = wb(s5, 325, 67) in
  let s7 = wb(s6, 326, 65) in
  let s8 = wb(s7, 327, 48) in
  wb(s8, 328, 49);

fn write_content_rec(s:ints, i:int, cid:int, cidx:int, ctype:int, sz_lo:int) -> ints =
  let off = 484 + (i * 36) in
  let s1 = w_be32(s, off, cid) in
  let s2 = w_be16(s1, off + 4, cidx) in
  let s3 = w_be16(s2, off + 6, ctype) in
  let s4 = w_be32(s3, off + 8, 0) in
  w_be32(s4, off + 12, sz_lo);

fn write_content_step(s:ints, i:int, _arg:int) -> ints =
  write_content_rec(s, i, i + 1, i, 1, 4096);

fn build_tmd(s:ints, sig_t:int, ncon:int, bidx:int) -> ints =
  let s0 = zero_buf(s) in
  let s1 = w_be32(s0, 0, sig_t) in
  let s2 = write_issuer(s1) in
  let s3 = wb(s2, 384, 0) in
  let s4 = wb(s3, 396, 0) in
  let s5 = wb(s4, 397, 1) in
  let s6 = w_be16(s5, 476, bidx) in
  let s7 = w_be16(s6, 478, ncon) in
  write_content_rec(s7, 0, 1, 0, 1, 4096);

fn build_tmd_n(s:ints, ncon:int) -> ints =
  let s1 = build_tmd(s, 65537, ncon, 0) in
  iterate(write_content_step, 16, s1, 0);

fn rec_test(s:ints, tid:int, exp_err:int) -> ints =
  let got = rs(s, 6000) in
  let ok = (got == exp_err) ? 1 : 0 in
  let s1 = ws(s, 7944 + tid, ok) in
  let prev_tot = rs(s1, 7936) in
  let prev_pass = rs(s1, 7937) in
  let prev_fail = rs(s1, 7938) in
  let prev_ok = rs(s1, 7939) in
  let prev_rej = rs(s1, 7940) in
  let add_ok = ((ok == 1) && (exp_err == 0)) ? 1 : 0 in
  let add_rej = ((ok == 1) && (exp_err != 0)) ? 1 : 0 in
  let s2 = ws(s1, 7936, prev_tot + 1) in
  let s3 = ws(s2, 7937, prev_pass + ok) in
  let s4 = ws(s3, 7938, prev_fail + (1 - ok)) in
  let s5 = ws(s4, 7939, prev_ok + add_ok) in
  ws(s5, 7940, prev_rej + add_rej);

fn run_case(s:ints, tid:int, buf_len:int, exp_err:int) -> ints =
  let s1 = validate_tmd_core(s, buf_len) in
  rec_test(s1, tid, exp_err);

fn run_pos_batch(s:ints) -> ints =
  let s0  = run_case(build_tmd(s, 65536, 1, 0), 0, 520, 0) in
  let s1  = run_case(build_tmd(s0, 65537, 1, 0), 1, 520, 0) in
  let s2  = run_case(build_tmd(s1, 65538, 1, 0), 2, 520, 0) in
  let s3  = run_case(build_tmd_n(s2, 2), 3, 484 + 72, 0) in
  let s4  = run_case(build_tmd_n(s3, 4), 4, 484 + 144, 0) in
  let s5  = run_case(build_tmd_n(s4, 8), 5, 484 + 288, 0) in
  let s6  = run_case(build_tmd_n(s5, 16), 6, 484 + 576, 0) in
  let s7  = run_case(build_tmd_n(s6, 32), 7, 484 + 1152, 0) in
  let s8  = run_case(build_tmd_n(s7, 512), 8, 484 + 18432, 0) in
  let s9  = run_case(w_be16(build_tmd_n(s8, 4), 476, 3), 9, 484 + 144, 0) in
  let s10 = run_case(wb(build_tmd(s9, 65537, 1, 0), 396, 1), 10, 520, 0) in
  let s11 = run_case(wb(build_tmd(s10, 65537, 1, 0), 403, 255), 11, 520, 0) in
  let s12 = run_case(write_content_rec(build_tmd(s11, 65537, 1, 0), 0, 99, 0, 32769, 1), 12, 520, 0) in
  let s13 = run_case(write_content_rec(build_tmd(s12, 65537, 1, 0), 0, 100, 0, 0, 65536), 13, 520, 0) in
  let s14 = run_case(wb(build_tmd(s13, 65537, 1, 0), 320, 65), 14, 520, 0) in
  run_case(wb(build_tmd(s14, 65537, 1, 0), 329, 126), 15, 520, 0);

fn run_neg_batch1(s:ints) -> ints =
  let s16 = run_case(build_tmd(s, 65537, 1, 0), 16, 0, 1) in
  let s17 = run_case(build_tmd(s16, 65537, 1, 0), 17, 256, 1) in
  let s18 = run_case(build_tmd(s17, 65537, 1, 0), 18, 483, 1) in
  let s19 = run_case(build_tmd(s18, 65535, 1, 0), 19, 520, 2) in
  let s20 = run_case(build_tmd(s19, 65539, 1, 0), 20, 520, 2) in
  let s21 = run_case(build_tmd(s20, 0, 1, 0), 21, 520, 2) in
  let s22 = run_case(wb(build_tmd(s21, 65537, 1, 0), 0, 128), 22, 520, 2) in
  let s23 = run_case(wb(build_tmd(s22, 65537, 1, 0), 320, 0), 23, 520, 3) in
  let s24 = run_case(wb(build_tmd(s23, 65537, 1, 0), 320, 7), 24, 520, 3) in
  let s25 = run_case(wb(build_tmd(s24, 65537, 1, 0), 324, 127), 25, 520, 3) in
  let s26 = run_case(wb(build_tmd(s25, 65537, 1, 0), 328, 200), 26, 520, 3) in
  let s27 = run_case(wb(build_tmd(s26, 65537, 1, 0), 384, 1), 27, 520, 4) in
  let s28 = run_case(wb(build_tmd(s27, 65537, 1, 0), 384, 255), 28, 520, 4) in
  run_case(wb(build_tmd(s28, 65537, 1, 0), 397, 0), 29, 520, 5);

fn run_neg_batch2(s:ints) -> ints =
  let s30 = run_case(build_tmd(s, 65537, 0, 0), 30, 484, 6) in
  let s31 = run_case(build_tmd(s30, 65537, 513, 0), 31, 484 + (513 * 36), 6) in
  let s32 = run_case(build_tmd(s31, 65537, 1, 1), 32, 520, 6) in
  let s33 = run_case(build_tmd(s32, 65537, 4, 4), 33, 484 + 144, 6) in
  let s34 = run_case(build_tmd(s33, 65537, 1, 0), 34, 519, 7) in
  let s35 = run_case(build_tmd(s34, 65537, 1, 0), 35, 521, 7) in
  let s36 = run_case(build_tmd(s35, 65537, 2, 0), 36, 520, 7) in
  let s37 = run_case(build_tmd(s36, 65537, 1, 0), 37, 484, 7) in
  let s38 = run_case(write_content_rec(build_tmd(s37, 65537, 1, 0), 0, 1, 1, 1, 4096), 38, 520, 8) in
  let s39 = run_case(write_content_rec(build_tmd(s38, 65537, 1, 0), 0, 1, 0, 1, 0), 39, 520, 8) in
  let s40 = run_case(wb(build_tmd(s39, 65537, 1, 0), 484 + 11, 1), 40, 520, 8) in
  let s41 = run_case(wb(build_tmd(s40, 65537, 1, 0), 484 + 8, 1), 41, 520, 8) in
  let s42 = run_case(wb(build_tmd(s41, 65537, 1, 0), 484 + 12, 128), 42, 520, 8) in
  run_case(write_content_rec(build_tmd_n(s42, 2), 1, 2, 2, 1, 4096), 43, 484 + 72, 8);

fn init_summary(s:ints) -> ints =
  let s1 = ws(s,  7936, 0) in
  let s2 = ws(s1, 7937, 0) in
  let s3 = ws(s2, 7938, 0) in
  let s4 = ws(s3, 7939, 0) in
  let s5 = ws(s4, 7940, 0) in
  let s6 = ws(s5, 7941, 0) in
  let s7 = ws(s6, 7942, 0) in
  ws(s7, 7943, 1414349872);

fn finalize_summary(s:ints) -> ints =
  let nc = rs(s, 6001) in
  let ro = rs(s, 6004) in
  let s1 = ws(s,  7941, nc) in
  let s2 = ws(s1, 7942, ro) in
  ws(s2, 7943, 1414349872);

fn main(s:ints) -> ints =
  let s0 = init_summary(s) in
  let s1 = run_pos_batch(s0) in
  let s2 = run_neg_batch1(s1) in
  let s3 = run_neg_batch2(s2) in
  finalize_summary(s3);
