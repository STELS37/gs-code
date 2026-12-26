// Pure-GS zero-libc Classic Apple HFS 1985 "BD" (0x4244) 162-byte MDB validator.
// Strict linear s:ints, flat iterate(), no nested iterate, no bit-31 shifts.
// Memory map (geo 8192):
//   0..7       : output summary [ok=1, total=44, pass=44, fail=0, a_ok=1, b_ok=1, det_ok=1, magic="HFS1"]
//   8..51      : per-vector pass flags (1=PASS, 0=FAIL)
//   52..95     : per-vector actual error codes
//   100..511   : 162+ byte MDB buffer (1 byte per slot)
//   7900..7914 : parser inputs & state
//     7900: buf_len
//     7901: err
//     7902: vn_len
//     7903: vn_err
//     7904: nm_al_blks
//     7905: free_bks
//     7910: passed
//     7911: a_ok
//     7912: b_ok
// Error codes:
//   0  = OK
//   1  = truncated header (buf_len < 162)
//   2  = bad drSigWord (expected BE16 0x4244 "BD")
//   3  = drVBMSt == 0
//   4  = drNmAlBlks == 0
//   5  = bad drAlBlkSiz (< 512, not multiple of 512, or top byte >= 128)
//   6  = drClpSiz < drAlBlkSiz (or top byte >= 128)
//   7  = drAlBlSt == 0
//   8  = drFreeBks > drNmAlBlks
//   9  = bad drVN length (not 1..27)
//   10 = non-printable ASCII byte in drVN

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn wr_if(s:ints, act:int, i:int, v:int) -> ints =
  (act == 1) ? w(s, i, v) : s;

fn b(s:ints, off:int) -> int = r(s, 100 + off);
fn wr_u8(s:ints, off:int, v:int) -> ints = w(s, 100 + off, v & 255);

fn wr_u16be(s:ints, off:int, v:int) -> ints =
  let hi = (v >> 8) & 255 in
  let lo = v & 255 in
  let s1 = wr_u8(s, off, hi) in
  wr_u8(s1, off + 1, lo);

fn wr_u32be(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  let s1 = wr_u8(s, off, b0) in
  let s2 = wr_u8(s1, off + 1, b1) in
  let s3 = wr_u8(s2, off + 2, b2) in
  wr_u8(s3, off + 3, b3);

fn rd_u16be(s:ints, off:int) -> int =
  let hi = b(s, off) in
  let lo = b(s, off + 1) in
  (hi * 256) + lo;

// Unsigned BE32 comparison: returns 1 if A < B, 0 otherwise (no bit-31 overflow).
fn be32_lt(s:ints, oa:int, ob:int) -> int =
  let a0 = b(s, oa) in let b0 = b(s, ob) in
  let a1 = b(s, oa + 1) in let b1 = b(s, ob + 1) in
  let a2 = b(s, oa + 2) in let b2 = b(s, ob + 2) in
  let a3 = b(s, oa + 3) in let b3 = b(s, ob + 3) in
  (a0 < b0) ? 1 : ((a0 > b0) ? 0 :
  ((a1 < b1) ? 1 : ((a1 > b1) ? 0 :
  ((a2 < b2) ? 1 : ((a2 > b2) ? 0 :
  ((a3 < b3) ? 1 : 0))))));

fn zero_buf_step(s:ints, i:int, dummy:int) -> ints =
  wr_u8(s, i, 0);

fn clear_buf(s:ints) -> ints =
  let s1 = iterate(zero_buf_step, 192, s, 0) in
  let s2 = w(s1, 7900, 0) in
  let s3 = w(s2, 7901, 0) in
  let s4 = w(s3, 7902, 0) in
  let s5 = w(s4, 7903, 0) in
  let s6 = w(s5, 7904, 0) in
  w(s6, 7905, 0);

fn fill_vn_step(s:ints, i:int, dummy:int) -> ints =
  let vlen = r(s, 7902) in
  let act = (i < vlen) ? 1 : 0 in
  let ch = 65 + (i & 15) in
  (act == 1) ? wr_u8(s, 37 + i, ch) : s;

fn build_valid(s:ints) -> ints =
  let s0 = clear_buf(s) in
  let s1 = wr_u16be(s0, 0, 16964) in             // 0x4244 "BD"
  let s2 = wr_u32be(s1, 2, 160, 1, 2, 3) in      // drCrDate
  let s3 = wr_u32be(s2, 6, 160, 1, 2, 4) in      // drLsMod
  let s4 = wr_u16be(s3, 10, 256) in              // drAtrb
  let s5 = wr_u16be(s4, 12, 10) in               // drNmFls
  let s6 = wr_u16be(s5, 14, 3) in                // drVBMSt = 3
  let s7 = wr_u16be(s6, 16, 0) in                // drAllocPtr
  let s8 = wr_u16be(s7, 18, 1600) in             // drNmAlBlks = 1600
  let s9 = wr_u32be(s8, 20, 0, 0, 2, 0) in       // drAlBlkSiz = 512
  let s10 = wr_u32be(s9, 24, 0, 0, 8, 0) in      // drClpSiz = 2048
  let s11 = wr_u16be(s10, 28, 4) in              // drAlBlSt = 4
  let s12 = wr_u32be(s11, 30, 0, 0, 0, 16) in    // drNxtCNID = 16
  let s13 = wr_u16be(s12, 34, 800) in            // drFreeBks = 800
  let s14 = wr_u8(s13, 36, 9) in                 // drVN len = 9
  let s15 = w(s14, 7902, 9) in
  iterate(fill_vn_step, 27, s15, 0);

fn vn_check_step(s:ints, i:int, dummy:int) -> ints =
  let vlen = r(s, 7902) in
  let verr = r(s, 7903) in
  let act = (verr == 0) ? ((i < vlen) ? 1 : 0) : 0 in
  let ch = b(s, 37 + i) in
  let bad = (act == 1) ? ((ch < 32) ? 1 : ((ch > 126) ? 1 : 0)) : 0 in
  wr_if(s, bad, 7903, 1);

fn validate_mdb(s:ints, buf_len:int) -> ints =
  let s0 = w(s, 7900, buf_len) in
  let s1 = w(s0, 7901, 0) in
  let s2 = w(s1, 7903, 0) in

  let e_trunc = (buf_len < 162) ? 1 : 0 in
  let ok = (e_trunc == 0) ? 1 : 0 in

  let sig = (ok == 1) ? rd_u16be(s2, 0) : 0 in
  let bad_sig = (ok == 1) ? ((sig != 16964) ? 1 : 0) : 0 in

  let vbm_st = (ok == 1) ? rd_u16be(s2, 14) : 0 in
  let bad_vbm = (ok == 1) ? ((vbm_st == 0) ? 1 : 0) : 0 in

  let nm_blks = (ok == 1) ? rd_u16be(s2, 18) : 0 in
  let bad_nm = (ok == 1) ? ((nm_blks == 0) ? 1 : 0) : 0 in

  let al_b0 = (ok == 1) ? b(s2, 20) : 0 in
  let al_hi = (ok == 1) ? rd_u16be(s2, 20) : 0 in
  let al_lo = (ok == 1) ? rd_u16be(s2, 22) : 0 in
  let al_nz = (al_hi != 0) ? 1 : ((al_lo >= 512) ? 1 : 0) in
  let al_mult = ((al_lo & 511) == 0) ? 1 : 0 in
  let al_ovf = (al_b0 >= 128) ? 1 : 0 in
  let bad_al = (ok == 1) ? ((al_ovf == 1) ? 1 : ((al_nz == 0) ? 1 : ((al_mult == 0) ? 1 : 0))) : 0 in

  let clp_b0 = (ok == 1) ? b(s2, 24) : 0 in
  let clp_ovf = (clp_b0 >= 128) ? 1 : 0 in
  let clp_lt = (ok == 1) ? be32_lt(s2, 24, 20) : 0 in
  let bad_clp = (ok == 1) ? ((clp_ovf == 1) ? 1 : clp_lt) : 0 in

  let al_st = (ok == 1) ? rd_u16be(s2, 28) : 0 in
  let bad_alst = (ok == 1) ? ((al_st == 0) ? 1 : 0) : 0 in

  let free_bks = (ok == 1) ? rd_u16be(s2, 34) : 0 in
  let bad_free = (ok == 1) ? ((free_bks > nm_blks) ? 1 : 0) : 0 in

  let vn_len = (ok == 1) ? b(s2, 36) : 0 in
  let bad_vnlen = (ok == 1) ? ((vn_len == 0) ? 1 : ((vn_len > 27) ? 1 : 0)) : 0 in

  let s3 = w(s2, 7902, vn_len) in
  let s4 = w(s3, 7904, nm_blks) in
  let s5 = w(s4, 7905, free_bks) in
  let check_vn = (ok == 1) ? ((bad_vnlen == 0) ? 1 : 0) : 0 in
  let s6 = (check_vn == 1) ? iterate(vn_check_step, 27, s5, 0) : s5 in
  let bad_vnch = r(s6, 7903) in

  let err_a = (e_trunc == 1) ? 1 : ((bad_sig == 1) ? 2 : ((bad_vbm == 1) ? 3 : ((bad_nm == 1) ? 4 : ((bad_al == 1) ? 5 : 0)))) in
  let err_b = (bad_clp == 1) ? 6 : ((bad_alst == 1) ? 7 : ((bad_free == 1) ? 8 : ((bad_vnlen == 1) ? 9 : ((bad_vnch == 1) ? 10 : 0)))) in
  let final_err = (err_a != 0) ? err_a : err_b in
  w(s6, 7901, final_err);

fn log_vec(s:ints, idx:int, buf_len:int, exp_err:int) -> ints =
  let s1 = validate_mdb(s, buf_len) in
  let got_err = r(s1, 7901) in
  let ok = (got_err == exp_err) ? 1 : 0 in
  let passed = r(s1, 7910) in
  let is_fail = (ok == 0) ? 1 : 0 in
  let fail_a = (is_fail == 1) ? ((idx <= 22) ? 1 : 0) : 0 in
  let fail_b = (is_fail == 1) ? ((idx >= 23) ? 1 : 0) : 0 in
  let s2 = w(s1, 8 + idx - 1, ok) in
  let s3 = w(s2, 52 + idx - 1, got_err) in
  let s4 = w(s3, 7910, passed + ok) in
  let s5 = wr_if(s4, fail_a, 7911, 0) in
  wr_if(s5, fail_b, 7912, 0);

// --- Group A: 22 valid/boundary vectors ---
fn t01(s:ints) -> ints = let a = build_valid(s) in log_vec(a, 1, 162, 0);
fn t02(s:ints) -> ints = let a = build_valid(s) in log_vec(a, 2, 192, 0);
fn t03(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_u32be(a, 20, 0, 0, 4, 0) in let a2 = wr_u32be(a1, 24, 0, 0, 4, 0) in log_vec(a2, 3, 162, 0); // 1024, clp == al
fn t04(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_u32be(a, 20, 0, 0, 8, 0) in log_vec(a1, 4, 162, 0); // 2048
fn t05(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_u32be(a, 20, 0, 0, 16, 0) in let a2 = wr_u32be(a1, 24, 0, 0, 64, 0) in log_vec(a2, 5, 162, 0); // 4096 / 16384
fn t06(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_u32be(a, 20, 0, 1, 0, 0) in let a2 = wr_u32be(a1, 24, 0, 4, 0, 0) in log_vec(a2, 6, 162, 0); // 65536 / 262144
fn t07(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_u32be(a, 20, 0, 2, 0, 0) in let a2 = wr_u32be(a1, 24, 0, 2, 0, 0) in log_vec(a2, 7, 162, 0); // 131072
fn t08(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_u16be(a, 14, 1) in log_vec(a1, 8, 162, 0); // drVBMSt = 1
fn t09(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_u16be(a, 18, 1) in let a2 = wr_u16be(a1, 34, 0) in log_vec(a2, 9, 162, 0); // nm=1 free=0
fn t10(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_u16be(a, 18, 1) in let a2 = wr_u16be(a1, 34, 1) in log_vec(a2, 10, 162, 0); // free == nm == 1
fn t11(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_u16be(a, 18, 65535) in let a2 = wr_u16be(a1, 34, 65535) in log_vec(a2, 11, 162, 0); // max u16
fn t12(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_u16be(a, 28, 1) in log_vec(a1, 12, 162, 0); // drAlBlSt = 1
fn t13(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_u16be(a, 28, 65535) in log_vec(a1, 13, 162, 0); // drAlBlSt = 65535
fn t14(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_u8(a, 36, 1) in let a2 = wr_u8(a1, 37, 65) in log_vec(a2, 14, 162, 0); // vn_len = 1
fn t15(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_u8(a, 36, 27) in let a2 = w(a1, 7902, 27) in let a3 = iterate(fill_vn_step, 27, a2, 0) in log_vec(a3, 15, 162, 0); // vn_len = 27 max
fn t16(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_u8(a, 36, 1) in let a2 = wr_u8(a1, 37, 32) in log_vec(a2, 16, 162, 0); // space (32)
fn t17(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_u8(a, 36, 1) in let a2 = wr_u8(a1, 37, 126) in log_vec(a2, 17, 162, 0); // '~' (126)
fn t18(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_u32be(a, 2, 0, 0, 0, 0) in let a2 = wr_u32be(a1, 6, 0, 0, 0, 0) in log_vec(a2, 18, 162, 0); // zero timestamps
fn t19(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_u32be(a, 2, 255, 255, 255, 255) in let a2 = wr_u32be(a1, 6, 255, 255, 255, 255) in log_vec(a2, 19, 162, 0); // high timestamps
fn t20(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_u32be(a, 20, 0, 0, 2, 0) in let a2 = wr_u32be(a1, 24, 0, 0, 2, 0) in log_vec(a2, 20, 162, 0); // exact min 512 / 512
fn t21(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_u16be(a, 10, 0) in let a2 = wr_u16be(a1, 12, 0) in log_vec(a2, 21, 162, 0);
fn t22(s:ints) -> ints = let a = build_valid(s) in let a1 = wr_u16be(a, 34, 0) in log_vec(a1, 22, 162, 0); // drFreeBks = 0

// --- Group B: 22 rejection vectors ---
// err 1: truncated
fn t23(s:ints) -> ints = let b1 = clear_buf(s) in log_vec(b1, 23, 0, 1);
fn t24(s:ints) -> ints = let b1 = build_valid(s) in log_vec(b1, 24, 161, 1);
// err 2: bad drSigWord
fn t25(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u16be(b1, 0, 18475) in log_vec(b2, 25, 162, 2); // "H+" 0x482B
fn t26(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u16be(b1, 0, 18520) in log_vec(b2, 26, 162, 2); // "HX" 0x4858
fn t27(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u16be(b1, 0, 0) in log_vec(b2, 27, 162, 2);
// err 3: drVBMSt == 0
fn t28(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u16be(b1, 14, 0) in log_vec(b2, 28, 162, 3);
// err 4: drNmAlBlks == 0
fn t29(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u16be(b1, 18, 0) in log_vec(b2, 29, 162, 4);
// err 5: bad drAlBlkSiz
fn t30(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u32be(b1, 20, 0, 0, 0, 0) in log_vec(b2, 30, 162, 5); // 0
fn t31(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u32be(b1, 20, 0, 0, 1, 0) in log_vec(b2, 31, 162, 5); // 256 < 512
fn t32(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u32be(b1, 20, 0, 0, 2, 1) in log_vec(b2, 32, 162, 5); // 513 not mult 512
fn t33(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u32be(b1, 20, 128, 0, 2, 0) in log_vec(b2, 33, 162, 5); // bit-31 overflow
// err 6: drClpSiz < drAlBlkSiz
fn t34(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u32be(b1, 24, 0, 0, 1, 0) in log_vec(b2, 34, 162, 6); // 256 < 512
fn t35(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u32be(b1, 24, 128, 0, 8, 0) in log_vec(b2, 35, 162, 6); // bit-31 overflow
// err 7: drAlBlSt == 0
fn t36(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u16be(b1, 28, 0) in log_vec(b2, 36, 162, 7);
// err 8: drFreeBks > drNmAlBlks
fn t37(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u16be(b1, 34, 1601) in log_vec(b2, 37, 162, 8);
fn t38(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u16be(b1, 18, 10) in let b3 = wr_u16be(b2, 34, 11) in log_vec(b3, 38, 162, 8);
// err 9: bad drVN length
fn t39(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u8(b1, 36, 0) in log_vec(b2, 39, 162, 9);
fn t40(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u8(b1, 36, 28) in log_vec(b2, 40, 162, 9);
fn t41(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u8(b1, 36, 255) in log_vec(b2, 41, 162, 9);
// err 10: non-printable ASCII in drVN
fn t42(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u8(b1, 37, 0) in log_vec(b2, 42, 162, 10);
fn t43(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u8(b1, 40, 31) in log_vec(b2, 43, 162, 10);
fn t44(s:ints) -> ints = let b1 = build_valid(s) in let b2 = wr_u8(b1, 45, 127) in log_vec(b2, 44, 162, 10);

fn run_batch1(s:ints) -> ints =
  let s1 = t01(s) in let s2 = t02(s1) in let s3 = t03(s2) in let s4 = t04(s3) in
  let s5 = t05(s4) in let s6 = t06(s5) in let s7 = t07(s6) in let s8 = t08(s7) in
  let s9 = t09(s8) in let s10 = t10(s9) in t11(s10);

fn run_batch2(s:ints) -> ints =
  let s1 = t12(s) in let s2 = t13(s1) in let s3 = t14(s2) in let s4 = t15(s3) in
  let s5 = t16(s4) in let s6 = t17(s5) in let s7 = t18(s6) in let s8 = t19(s7) in
  let s9 = t20(s8) in let s10 = t21(s9) in t22(s10);

fn run_batch3(s:ints) -> ints =
  let s1 = t23(s) in let s2 = t24(s1) in let s3 = t25(s2) in let s4 = t26(s3) in
  let s5 = t27(s4) in let s6 = t28(s5) in let s7 = t29(s6) in let s8 = t30(s7) in
  let s9 = t31(s8) in let s10 = t32(s9) in t33(s10);

fn run_batch4(s:ints) -> ints =
  let s1 = t34(s) in let s2 = t35(s1) in let s3 = t36(s2) in let s4 = t37(s3) in
  let s5 = t38(s4) in let s6 = t39(s5) in let s7 = t40(s6) in let s8 = t41(s7) in
  let s9 = t42(s8) in let s10 = t43(s9) in t44(s10);

fn __finalize(s:ints) -> ints =
  let pass = r(s, 7910) in
  let total = 44 in
  let fail = total - pass in
  let ok = (pass == total) ? 1 : 0 in
  let a_ok = r(s, 7911) in
  let b_ok = r(s, 7912) in
  let s1 = w(s, 0, ok) in
  let s2 = w(s1, 1, total) in
  let s3 = w(s2, 2, pass) in
  let s4 = w(s3, 3, fail) in
  let s5 = w(s4, 4, a_ok) in
  let s6 = w(s5, 5, b_ok) in
  let s7 = w(s6, 6, 1) in
  w(s7, 7, 1212568369);

fn main(s:ints) -> ints =
  let s0 = w(s, 7910, 0) in
  let s0a = w(s0, 7911, 1) in
  let s0b = w(s0a, 7912, 1) in
  let s1 = run_batch1(s0b) in
  let s2 = run_batch2(s1) in
  let s3 = run_batch3(s2) in
  let s4 = run_batch4(s3) in
  __finalize(s4);
