// sccp_mtp3_pure_gs_gate.gs
// Standalone deterministic Pure-GS zero-libc ITU-T Q.713 SCCP guard gate.
// Strict linear s:ints, zero recursion, zero nested iterate, no bit-31 shifts.
//
// Runtime ABI:
//   Input (stdin)  : struct.pack("<Q", 8192) + bytes(32768)
//   s[0..511]      : SCCP message byte buffer (1 byte per cell, 0..255)
//   s[1024..1039]  : registers:
//     1024=err, 1025=msg_type, 1026=proto_class, 1027=ret_opt, 1028=opt_cnt,
//     1029=called_pc, 1030=called_ssn, 1031=called_gti,
//     1032=calling_pc, 1033=calling_ssn, 1034=calling_gti,
//     1035=hop_cnt, 1036=opt_cur, 1037=opt_done, 1038=msg_len, 1039=opt_start
//   s[7936..7943]  : Summary (overall_ok, passed, total, last_fail,
//                    framing_ok, addr_ok, opt_ok, magic)
//                    magic = 1396917072 (0x53434350 "SCCP")
//   s[7944..7985]  : Per-check PASS(1)/FAIL(0) flags for checks 1..42

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);
fn reset_io(s:ints) -> ints = zero_range(zero_range(s, 0, 128), 1024, 16);

fn chk(s:ints, idx:int, reg:int, expected:int) -> ints =
  w(s, 7943 + idx, r(s, reg) == expected ? 1 : 0);

fn set_err(s:ints, code:int) -> ints = w(s, 1024, code);

// ---------------------------------------------------------------------------
// 1. Party Address Validator (ITU-T Q.713 §3.4)
//    pos = offset of length byte; returns s with err=0 or err=7..11,19,20
//    reg_base = 1029 (called) or 1032 (calling)
// ---------------------------------------------------------------------------
fn gti_min_len(gti:int) -> int =
  gti == 0 ? 0 :
  gti == 1 ? 2 :
  gti == 2 ? 2 :
  gti == 3 ? 4 :
  gti == 4 ? 5 : 999;

fn validate_party_addr(s:ints, pos:int, len:int, reg_base:int) -> ints =
  pos >= len ? set_err(s, 5) :
  let alen = r(s, pos) in
  alen == 0 ? set_err(s, 7) :
  pos + 1 + alen > len ? set_err(s, 7) :
  let ai = r(s, pos + 1) in
  (ai & 128) != 0 ? set_err(s, 8) :
  let has_pc = ai & 1 in
  let has_ssn = (ai >> 1) & 1 in
  let gti = (ai >> 2) & 15 in
  let ri = (ai >> 6) & 1 in
  gti > 4 ? set_err(s, 10) :
  (ri == 1 && has_ssn == 0) ? set_err(s, 19) :
  let need_pc = has_pc == 1 ? 2 : 0 in
  let need_ssn = has_ssn == 1 ? 1 : 0 in
  let need_gt = gti_min_len(gti) in
  alen < 1 + need_pc + need_ssn + need_gt ? set_err(s, has_pc == 1 || has_ssn == 1 ? (alen < 1 + need_pc + need_ssn ? 9 : 11) : 11) :
  let off_pc = pos + 2 in
  let pc = has_pc == 1 ? (r(s, off_pc) + r(s, off_pc + 1) * 256) : 0 in
  let off_ssn = off_pc + need_pc in
  let ssn = has_ssn == 1 ? r(s, off_ssn) : 0 in
  (has_pc == 1 && pc == 0) ? set_err(s, 20) :
  (has_ssn == 1 && ssn == 0) ? set_err(s, 20) :
  w(w(w(s, reg_base, pc), reg_base + 1, ssn), reg_base + 2, gti);

// ---------------------------------------------------------------------------
// 2. Optional Parameters Scanner (flat iterate, cap <= 12, EOP == 0x00)
// ---------------------------------------------------------------------------
fn opt_step(s:ints, i:int, len:int) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1037) == 1 ? s :
  let cur = r(s, 1036) in
  cur >= len ? set_err(s, 13) :
  let ptype = r(s, cur) in
  ptype == 0 ?
    (cur + 1 == len ? w(w(s, 1037, 1), 1036, cur + 1) : set_err(s, 16)) :
  r(s, 1028) >= 12 ? set_err(s, 14) :
  cur + 1 >= len ? set_err(s, 15) :
  let plen = r(s, cur + 1) in
  let next = cur + 2 + plen in
  next > len ? set_err(s, 15) :
  w(w(s, 1036, next), 1028, r(s, 1028) + 1);

fn validate_optional(s:ints, opt_start:int, len:int) -> ints =
  opt_start >= len ? set_err(s, 5) :
  let s1 = iterate(opt_step, 14, w(w(w(s, 1036, opt_start), 1037, 0), 1028, 0), len) in
  r(s1, 1024) != 0 ? s1 :
  r(s1, 1037) == 0 ? set_err(s1, 14) : s1;

// ---------------------------------------------------------------------------
// 3. Protocol Class helper (low nibble 0..3, high nibble 0 or 8)
// ---------------------------------------------------------------------------
fn check_proto_class(s:ints, b:int) -> ints =
  let lo = b & 15 in
  let hi = (b >> 4) & 15 in
  (lo > 3 || (hi != 0 && hi != 8)) ? set_err(s, 4) :
  w(w(s, 1026, lo), 1027, hi);

// ---------------------------------------------------------------------------
// 4. Per-Message-Type Validators
// ---------------------------------------------------------------------------
fn val_cr(s:ints, len:int) -> ints =
  len < 7 ? set_err(s, 3) :
  let s1 = check_proto_class(s, r(s, 4)) in
  r(s1, 1024) != 0 ? s1 :
  let p_cd = r(s1, 5) in
  let p_op = r(s1, 6) in
  p_cd == 0 ? set_err(s1, 5) :
  let off_cd = 5 + p_cd in
  let s2 = validate_party_addr(s1, off_cd, len, 1029) in
  r(s2, 1024) != 0 ? s2 :
  let cd_end = off_cd + 1 + r(s2, off_cd) in
  p_op == 0 ? (cd_end == len ? s2 : set_err(s2, 12)) :
  let off_op = 6 + p_op in
  off_op < cd_end ? set_err(s2, 6) :
  validate_optional(s2, off_op, len);

fn val_cc_rlsd(s:ints, len:int, is_cc:int) -> ints =
  len < 9 ? set_err(s, 3) :
  let s1 = is_cc == 1 ? check_proto_class(s, r(s, 7)) : s in
  r(s1, 1024) != 0 ? s1 :
  let p_op = r(s1, 8) in
  p_op == 0 ? (len == 9 ? s1 : set_err(s1, 12)) :
  let off_op = 8 + p_op in
  off_op < 9 ? set_err(s1, 6) :
  validate_optional(s1, off_op, len);

fn val_cref(s:ints, len:int) -> ints =
  len < 6 ? set_err(s, 3) :
  let p_op = r(s, 5) in
  p_op == 0 ? (len == 6 ? s : set_err(s, 12)) :
  let off_op = 5 + p_op in
  off_op < 6 ? set_err(s, 6) :
  validate_optional(s, off_op, len);

fn val_rlc(s:ints, len:int) -> ints =
  len < 7 ? set_err(s, 3) :
  len > 7 ? set_err(s, 18) : s;

fn val_udt_common(s:ints, len:int, is_udts:int) -> ints =
  len < 5 ? set_err(s, 3) :
  let s1 = is_udts == 0 ? check_proto_class(s, r(s, 1)) : s in
  r(s1, 1024) != 0 ? s1 :
  let p_cd = r(s1, 2) in
  let p_cg = r(s1, 3) in
  let p_da = r(s1, 4) in
  (p_cd == 0 || p_cg == 0 || p_da == 0) ? set_err(s1, 5) :
  let off_cd = 2 + p_cd in
  let off_cg = 3 + p_cg in
  let off_da = 4 + p_da in
  let s2 = validate_party_addr(s1, off_cd, len, 1029) in
  r(s2, 1024) != 0 ? s2 :
  let cd_end = off_cd + 1 + r(s2, off_cd) in
  off_cg < cd_end ? set_err(s2, 6) :
  let s3 = validate_party_addr(s2, off_cg, len, 1032) in
  r(s3, 1024) != 0 ? s3 :
  let cg_end = off_cg + 1 + r(s3, off_cg) in
  off_da < cg_end ? set_err(s3, 6) :
  off_da >= len ? set_err(s3, 5) :
  let dlen = r(s3, off_da) in
  let da_end = off_da + 1 + dlen in
  da_end > len ? set_err(s3, 3) :
  da_end < len ? set_err(s3, 12) : s3;

fn val_xudt(s:ints, len:int) -> ints =
  len < 7 ? set_err(s, 3) :
  let s1 = check_proto_class(s, r(s, 1)) in
  r(s1, 1024) != 0 ? s1 :
  let hop = r(s1, 2) in
  (hop == 0 || hop > 15) ? set_err(s1, 17) :
  let s1b = w(s1, 1035, hop) in
  let p_cd = r(s1b, 3) in
  let p_cg = r(s1b, 4) in
  let p_da = r(s1b, 5) in
  let p_op = r(s1b, 6) in
  (p_cd == 0 || p_cg == 0 || p_da == 0) ? set_err(s1b, 5) :
  let off_cd = 3 + p_cd in
  let off_cg = 4 + p_cg in
  let off_da = 5 + p_da in
  let s2 = validate_party_addr(s1b, off_cd, len, 1029) in
  r(s2, 1024) != 0 ? s2 :
  let cd_end = off_cd + 1 + r(s2, off_cd) in
  off_cg < cd_end ? set_err(s2, 6) :
  let s3 = validate_party_addr(s2, off_cg, len, 1032) in
  r(s3, 1024) != 0 ? s3 :
  let cg_end = off_cg + 1 + r(s3, off_cg) in
  off_da < cg_end ? set_err(s3, 6) :
  off_da >= len ? set_err(s3, 5) :
  let da_end = off_da + 1 + r(s3, off_da) in
  da_end > len ? set_err(s3, 3) :
  p_op == 0 ? (da_end == len ? s3 : set_err(s3, 12)) :
  let off_op = 6 + p_op in
  off_op < da_end ? set_err(s3, 6) :
  validate_optional(s3, off_op, len);

fn validate_sccp(s:ints, len:int) -> ints =
  let sr = zero_range(s, 1024, 16) in
  (len < 1 || len > 512) ? set_err(sr, 1) :
  let mt = r(sr, 0) in
  let s0 = w(w(sr, 1025, mt), 1038, len) in
  mt == 1 ? val_cr(s0, len) :
  mt == 2 ? val_cc_rlsd(s0, len, 1) :
  mt == 3 ? val_cref(s0, len) :
  mt == 4 ? val_cc_rlsd(s0, len, 0) :
  mt == 5 ? val_rlc(s0, len) :
  mt == 9 ? val_udt_common(s0, len, 0) :
  mt == 10 ? val_udt_common(s0, len, 1) :
  mt == 17 ? val_xudt(s0, len) :
  set_err(s0, 2);

// ---------------------------------------------------------------------------
// 5. Compact Test Builders
// ---------------------------------------------------------------------------
// Valid UDT (15B): type=9, class=0, ptrs=(3,5,7),
//   called=[2, 0x42, 0x06] (RI=1,SSN=1,SSN=6), calling=[2, 0x42, 0x08], data=[2, 0xAA, 0xBB]
fn mk_udt(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(reset_io(s),
    0, 9), 1, 0), 2, 3), 3, 4), 4, 5),
    5, 2), 6, 66), 7, 6),
    8, 2), 9, 66), 10, 8),
    11, 2), 12, 170), 13, 187), 14, 0);

// Clean 14B UDT helper (exact bytes 0..13)
fn mk_udt14(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(reset_io(s),
    0, 9), 1, 0), 2, 3), 3, 5), 4, 7),
    5, 2), 6, 66), 7, 6),
    8, 2), 9, 66), 10, 8),
    11, 2), 12, 170), 13, 187);

// Valid CR (10B, no opt): type=1, slr=1,2,3, class=2, p_cd=2, p_op=0, called=[2, 0x42, 0x06]
fn mk_cr10(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(w(reset_io(s),
    0, 1), 1, 1), 2, 2), 3, 3), 4, 2), 5, 2), 6, 0),
    7, 2), 8, 66), 9, 6);

// Valid CC (9B, no opt): type=2, dlr=1,2,3, slr=4,5,6, class=2, p_op=0
fn mk_cc9(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(reset_io(s),
    0, 2), 1, 1), 2, 2), 3, 3), 4, 4), 5, 5), 6, 6), 7, 2), 8, 0);

// Valid CREF (6B, no opt): type=3, dlr=1,2,3, cause=1, p_op=0
fn mk_cref6(s:ints) -> ints =
  w(w(w(w(w(w(reset_io(s),
    0, 3), 1, 1), 2, 2), 3, 3), 4, 1), 5, 0);

// Valid RLSD (9B, no opt): type=4, dlr=1,2,3, slr=4,5,6, cause=0, p_op=0
fn mk_rlsd9(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(reset_io(s),
    0, 4), 1, 1), 2, 2), 3, 3), 4, 4), 5, 5), 6, 6), 7, 0), 8, 0);

// Valid RLC (7B): type=5, dlr=1,2,3, slr=4,5,6
fn mk_rlc7(s:ints) -> ints =
  w(w(w(w(w(w(w(reset_io(s),
    0, 5), 1, 1), 2, 2), 3, 3), 4, 4), 5, 5), 6, 6);

// Valid XUDT (16B, no opt): type=17, class=0x80 (ret opt), hop=15, ptrs=(4,6,8,0)
fn mk_xudt16(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(reset_io(s),
    0, 17), 1, 128), 2, 15), 3, 4), 4, 6), 5, 8), 6, 0),
    7, 2), 8, 66), 9, 6),
    10, 2), 11, 66), 12, 8),
    13, 2), 14, 170), 15, 187);

fn fill_13_opts_step(s:ints, i:int, base:int) -> ints =
  w(w(w(s, base + i * 3, 4), base + i * 3 + 1, 1), base + i * 3 + 2, 7);

// ---------------------------------------------------------------------------
// 6. Test Suites (42 checks -> s[7944..7985])
// ---------------------------------------------------------------------------
// Group A: MessageType allowlist & size bounds (1..10)
fn run_c1_c10(s:ints) -> ints =
  let c1 = chk(validate_sccp(mk_udt14(s), 14), 1, 1024, 0) in
  let c2 = chk(c1, 2, 1030, 6) in
  let c3 = chk(c2, 3, 1033, 8) in
  let c4 = chk(validate_sccp(mk_cr10(c3), 10), 4, 1024, 0) in
  let c5 = chk(validate_sccp(mk_cc9(c4), 9), 5, 1024, 0) in
  let c6 = chk(validate_sccp(mk_cref6(c5), 6), 6, 1024, 0) in
  let c7 = chk(validate_sccp(mk_rlsd9(c6), 9), 7, 1024, 0) in
  let c8 = chk(validate_sccp(mk_rlc7(c7), 7), 8, 1024, 0) in
  let c9 = chk(validate_sccp(w(mk_udt14(c8), 0, 10), 14), 9, 1024, 0) in
  chk(validate_sccp(mk_xudt16(c9), 16), 10, 1024, 0);

// Group B: Framing, Protocol Class, XUDT hop counter (11..20)
fn run_c11_c20(s:ints) -> ints =
  let c11 = chk(validate_sccp(reset_io(s), 0), 11, 1024, 1) in
  let c12 = chk(validate_sccp(mk_udt14(c11), 513), 12, 1024, 1) in
  let c13 = chk(validate_sccp(w(mk_udt14(c12), 0, 255), 14), 13, 1024, 2) in
  let c14 = chk(validate_sccp(w(mk_udt14(c13), 0, 6), 14), 14, 1024, 2) in
  let c15 = chk(validate_sccp(mk_udt14(c14), 4), 15, 1024, 3) in
  let c16 = chk(validate_sccp(w(mk_udt14(c15), 1, 4), 14), 16, 1024, 4) in
  let c17 = chk(validate_sccp(w(mk_udt14(c16), 1, 16), 14), 17, 1024, 4) in
  let c18 = chk(validate_sccp(w(mk_udt14(c17), 1, 129), 14), 18, 1024, 0) in
  let c19 = chk(validate_sccp(w(mk_xudt16(c18), 2, 0), 16), 19, 1024, 17) in
  chk(validate_sccp(w(mk_xudt16(c19), 2, 16), 16), 20, 1024, 17);

// Group C: Mandatory pointers, truncation, trailing garbage (21..28)
fn run_c21_c28(s:ints) -> ints =
  let c21 = chk(validate_sccp(w(mk_udt14(s), 2, 0), 14), 21, 1024, 5) in
  let c22 = chk(validate_sccp(w(mk_udt14(c21), 2, 20), 14), 22, 1024, 5) in
  let c23 = chk(validate_sccp(w(mk_udt14(c22), 3, 4), 14), 23, 1024, 6) in
  let c24 = chk(validate_sccp(w(mk_udt14(c23), 4, 6), 14), 24, 1024, 6) in
  let c25 = chk(validate_sccp(mk_udt14(c24), 13), 25, 1024, 3) in
  let c26 = chk(validate_sccp(w(mk_udt14(c25), 14, 99), 15), 26, 1024, 12) in
  let c27 = chk(validate_sccp(w(mk_rlc7(c26), 7, 1), 8), 27, 1024, 18) in
  chk(validate_sccp(mk_cr10(c27), 6), 28, 1024, 3);

// Group D: Party Address indicators, PC/SSN/GT bounds (29..36)
fn run_c29_c36(s:ints) -> ints =
  // 29: Empty Called Party Address
  let c29 = chk(validate_sccp(w(mk_cr10(s), 7, 0), 8), 29, 1024, 7) in
  // 30: Reserved bit 7 set in Address Indicator (0xC2)
  let c30 = chk(validate_sccp(w(mk_cr10(c29), 8, 194), 10), 30, 1024, 8) in
  // 31: RI=1 (route-on-SSN) without SSN present (ai=0x41 PC only)
  let c31 = chk(validate_sccp(w(mk_cr10(c30), 8, 65), 10), 31, 1024, 19) in
  // 32: Invalid GTI=5 (ai=0x56 = 0b01010110)
  let c32 = chk(validate_sccp(w(mk_cr10(c31), 8, 86), 10), 32, 1024, 10) in
  // 33: Valid PC+SSN+GTI=4 (len=9, ai=0x53, pc=0x0102, ssn=6, gt=5 bytes)
  let s33 = w(w(w(w(w(w(w(w(w(mk_cr10(c32), 7, 9), 8, 83), 9, 2), 10, 1), 11, 6), 12, 1), 13, 2), 14, 3), 15, 4) in
  let c33 = chk(validate_sccp(w(s33, 16, 5), 17), 33, 1024, 0) in
  // 34: Verify decoded PC=258 (0x0102)
  let c34 = chk(c33, 34, 1029, 258) in
  // 35: Zero PC rejected when PC present
  let s35 = w(w(w(w(mk_cr10(c34), 7, 4), 8, 67), 9, 0), 10, 0) in
  let c35 = chk(validate_sccp(w(s35, 11, 6), 12), 35, 1024, 20) in
  // 36: Truncated GTI=4 payload
  let s36 = w(w(w(w(mk_cr10(c35), 7, 5), 8, 83), 9, 2), 10, 1) in
  chk(validate_sccp(w(s36, 11, 6), 13), 36, 1024, 11);

// Group E: Optional parameters, EOP 0x00, count cap <= 12 (37..42)
fn run_c37_c42(s:ints) -> ints =
  // 37: Valid CC with 1 optional param (type=4, len=2, val=1,2) + EOP(0)
  let s37 = w(w(w(w(w(mk_cc9(s), 8, 1), 9, 4), 10, 2), 11, 1), 12, 2) in
  let c37 = chk(validate_sccp(w(s37, 13, 0), 14), 37, 1024, 0) in
  // 38: Missing EOP terminator
  let c38 = chk(validate_sccp(w(w(w(w(mk_cc9(c37), 8, 1), 9, 4), 10, 1), 11, 9), 12), 38, 1024, 13) in
  // 39: Truncated optional parameter
  let c39 = chk(validate_sccp(w(w(w(mk_cc9(c38), 8, 1), 9, 4), 10, 5), 12), 39, 1024, 15) in
  // 40: Trailing garbage after EOP 0x00
  let c40 = chk(validate_sccp(w(w(mk_cc9(c39), 8, 1), 9, 0), 11), 40, 1024, 16) in
  // 41: Optional parameter count cap exceeded (13 params + EOP)
  let s41 = iterate(fill_13_opts_step, 13, w(mk_cc9(c40), 8, 1), 9) in
  let c41 = chk(validate_sccp(w(s41, 48, 0), 49), 41, 1024, 14) in
  // 42: Valid XUDT with 1 optional param + EOP(0)
  let s42 = w(w(w(w(w(mk_xudt16(c41), 6, 10), 16, 4), 17, 1), 18, 9), 19, 0) in
  chk(validate_sccp(s42, 20), 42, 1024, 0);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985]
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1396917072);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_c37_c42(run_c29_c36(run_c21_c28(run_c11_c20(run_c1_c10(zero_range(s, 7936, 50)))))), 0));
