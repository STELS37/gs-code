// Standalone Pure-GS Zero-Libc IEC 60870-5-104 APCI/ASDU Parser & Security Verifier.
// Subsystem: selfhost-pure-gs/integrations/iec60870-104-pure-gs/iec60870_104_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Pure iterate(...) loops (zero recursion, zero nested iterate),
// strict single-use linear s:ints parameter passing, zero signed bit-31 shifts.

// ---------------------------------------------------------------------------
// Region layout (8192 i32 words / 32768 B LE)
// s[0..255]     : APDU wire bytes (1 byte per word, & 255)
// s[1024]       : error code (0=OK, 1=bad start, 2=bad apdu_len, 3=frame len mismatch,
//                 4=bad U-frame, 5=bad S-frame, 6=bad I-frame, 7=bad TypeID,
//                 8=blocked by ro_mode=1, 9=bad VSQ num_objects, 10=bad COT, 11=bad CA==0)
// s[1025]       : buf_len
// s[1026]       : ro_mode (0=RW, 1=RO anti-control-command guard)
// s[1027]       : frame_type (1=I, 2=S, 3=U)
// s[1028]       : tx_seq (15-bit)
// s[1029]       : rx_seq (15-bit)
// s[1030]       : type_id
// s[1031]       : vsq_num
// s[1032]       : cot (6-bit)
// s[1033]       : ca (16-bit LE)
// s[1044]       : fixture write cursor
// s[7936..7943] : summary (overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1229275956)
// s[7944..7985] : per-check PASS(1)/FAIL(0) for checks 1..42
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn rec(s:ints, id:int, ok:int) -> ints =
  let pass = (ok == 1) ? 1 : 0 in
  let total = r(s, 7938) in
  let passed = r(s, 7937) in
  let last_fail = r(s, 7939) in
  w(w(w(w(s, 7943 + id, pass), 7938, total + 1), 7937, passed + pass), 7939, pass == 1 ? last_fail : id);

fn rec_zero(s:ints, id:int) -> ints = rec(s, id, r(s, 1024) == 0 ? 1 : 0);
fn rec_err(s:ints, id:int, code:int) -> ints = rec(s, id, r(s, 1024) == code ? 1 : 0);

// ---------------------------------------------------------------------------
// IEC 60870-5-104 classification predicates (pure scalar)
// ---------------------------------------------------------------------------
fn is_valid_u_c1(c1:int) -> int =
  (c1 == 7 || c1 == 11 || c1 == 19 || c1 == 35 || c1 == 67 || c1 == 131) ? 1 : 0;

fn is_mon_type(t:int) -> int =
  (t == 1 || t == 3 || t == 5 || t == 7 || t == 9 || t == 11 || t == 13 || t == 30 || t == 36) ? 1 : 0;

fn is_ctrl_allowed(t:int) -> int =
  ((t >= 45 && t <= 51) || (t >= 100 && t <= 103)) ? 1 : 0;

fn is_ctrl_ro_blocked(t:int) -> int =
  ((t >= 45 && t <= 51) || (t >= 100 && t <= 107)) ? 1 : 0;

fn is_valid_cot(cot:int) -> int =
  ((cot >= 1 && cot <= 13) || cot == 20 || (cot >= 44 && cot <= 47)) ? 1 : 0;

// ---------------------------------------------------------------------------
// APCI / ASDU verifier (strict linear s:ints, zero recursion)
// ---------------------------------------------------------------------------
fn check_asdu_ca(s:ints) -> ints =
  let ca = r(s, 10) + r(s, 11) * 256 in
  (ca == 0) ? w(s, 1024, 11) : w(s, 1033, ca);

fn check_asdu_cot(s:ints) -> ints =
  let cot = r(s, 8) & 63 in
  (is_valid_cot(cot) == 0) ? w(s, 1024, 10) : check_asdu_ca(w(s, 1032, cot));

fn check_asdu_vsq(s:ints) -> ints =
  let num = r(s, 7) & 127 in
  (num == 0 || num > 32) ? w(s, 1024, 9) : check_asdu_cot(w(s, 1031, num));

fn check_asdu_type(s:ints, ro:int) -> ints =
  let tid = r(s, 6) in
  (ro == 1 && is_ctrl_ro_blocked(tid) == 1) ? w(s, 1024, 8) :
  ((is_mon_type(tid) == 0 && is_ctrl_allowed(tid) == 0) ? w(s, 1024, 7) :
   check_asdu_vsq(w(s, 1030, tid)));

fn parse_i_frame(s:ints, apdu_len:int, c1:int, c2:int, c3:int, c4:int, ro:int) -> ints =
  (apdu_len < 10 || (c3 & 1) != 0) ? w(s, 1024, 6) :
  let tx = (c1 / 2) + c2 * 128 in
  let rx = (c3 / 2) + c4 * 128 in
  check_asdu_type(w(w(w(s, 1027, 1), 1028, tx), 1029, rx), ro);

fn parse_s_frame(s:ints, apdu_len:int, c1:int, c2:int, c3:int, c4:int) -> ints =
  (apdu_len != 4 || c1 != 1 || c2 != 0 || (c3 & 1) != 0) ? w(s, 1024, 5) :
  let rx = (c3 / 2) + c4 * 128 in
  w(w(s, 1027, 2), 1029, rx);

fn parse_u_frame(s:ints, apdu_len:int, c1:int, c2:int, c3:int, c4:int) -> ints =
  (apdu_len != 4 || is_valid_u_c1(c1) == 0 || c2 != 0 || c3 != 0 || c4 != 0) ? w(s, 1024, 4) :
  w(s, 1027, 3);

fn dispatch_ctrl(s:ints, apdu_len:int, ro:int) -> ints =
  let c1 = r(s, 2) in
  let c2 = r(s, 3) in
  let c3 = r(s, 4) in
  let c4 = r(s, 5) in
  ((c1 & 1) == 0) ? parse_i_frame(s, apdu_len, c1, c2, c3, c4, ro) :
  (((c1 & 3) == 1) ? parse_s_frame(s, apdu_len, c1, c2, c3, c4) :
   parse_u_frame(s, apdu_len, c1, c2, c3, c4));

fn verify_apdu_len(s:ints, blen:int, ro:int) -> ints =
  (blen < 2 || blen > 255) ? w(s, 1024, 3) :
  (r(s, 0) != 104) ? w(s, 1024, 1) :
  let alen = r(s, 1) in
  (alen < 4 || alen > 253) ? w(s, 1024, 2) :
  ((2 + alen != blen) ? w(s, 1024, 3) : dispatch_ctrl(s, alen, ro));

fn verify_104(s:ints, ro:int) -> ints =
  let blen = r(s, 1044) in
  verify_apdu_len(w(w(w(w(w(w(w(s, 1024, 0), 1025, blen), 1026, ro), 1027, 0), 1028, 0), 1029, 0), 1030, 0), blen, ro);

// ---------------------------------------------------------------------------
// Fixture builder helpers (append cursor at s[1044])
// ---------------------------------------------------------------------------
fn reset_buf(s:ints) -> ints = w(w(zero_range(s, 0, 64), 1044, 0), 1024, 0);

fn wb(s:ints, b:int) -> ints =
  let p = r(s, 1044) in
  w(w(s, p, b & 255), 1044, p + 1);

fn wb2(s:ints, a:int, b:int) -> ints = wb(wb(s, a), b);
fn wb3(s:ints, a:int, b:int, c:int) -> ints = wb(wb(wb(s, a), b), c);
fn wb4(s:ints, a:int, b:int, c:int, d:int) -> ints = wb(wb(wb(wb(s, a), b), c), d);

fn mk_u(s:ints, c1:int) -> ints = wb4(wb2(reset_buf(s), 104, 4), c1, 0, 0, 0);

fn mk_s(s:ints, rx:int) -> ints =
  let c3 = (rx & 127) * 2 in
  let c4 = (rx / 128) & 255 in
  wb4(wb2(reset_buf(s), 104, 4), 1, 0, c3, c4);

fn mk_i(s:ints, tx:int, rx:int, tid:int, vsq:int, cot:int, ca:int) -> ints =
  let c1 = (tx & 127) * 2 in
  let c2 = (tx / 128) & 255 in
  let c3 = (rx & 127) * 2 in
  let c4 = (rx / 128) & 255 in
  let ca_lo = ca & 255 in
  let ca_hi = (ca / 256) & 255 in
  wb2(wb4(wb4(wb2(reset_buf(s), 104, 10), c1, c2, c3, c4), tid, vsq, cot, 0), ca_lo, ca_hi);

// ---------------------------------------------------------------------------
// 42 Checks (1..24 valid, 25..42 framing/security rejects)
// ---------------------------------------------------------------------------
fn t01(s:ints) -> ints = rec_zero(verify_104(mk_u(s, 7), 1), 1);     // STARTDT act
fn t02(s:ints) -> ints = rec_zero(verify_104(mk_u(s, 11), 1), 2);    // STARTDT con
fn t03(s:ints) -> ints = rec_zero(verify_104(mk_u(s, 19), 1), 3);    // STOPDT act
fn t04(s:ints) -> ints = rec_zero(verify_104(mk_u(s, 35), 1), 4);    // STOPDT con
fn t05(s:ints) -> ints = rec_zero(verify_104(mk_u(s, 67), 1), 5);    // TESTFR act
fn t06(s:ints) -> ints = rec_zero(verify_104(mk_u(s, 131), 1), 6);   // TESTFR con

fn t07(s:ints) -> ints = rec_zero(verify_104(mk_s(s, 0), 1), 7);     // S-frame rx=0
fn t08(s:ints) -> ints = rec_zero(verify_104(mk_s(s, 1234), 1), 8);  // S-frame rx=1234
fn t09(s:ints) -> ints = rec_zero(verify_104(mk_s(s, 32767), 1), 9); // S-frame rx=32767

fn t10(s:ints) -> ints = rec_zero(verify_104(mk_i(s, 0, 0, 1, 1, 3, 1), 1), 10);       // M_SP_NA_1
fn t11(s:ints) -> ints = rec_zero(verify_104(mk_i(s, 1, 0, 3, 1, 3, 1), 1), 11);       // M_DP_NA_1
fn t12(s:ints) -> ints = rec_zero(verify_104(mk_i(s, 2, 1, 5, 1, 3, 1), 1), 12);       // M_ST_NA_1
fn t13(s:ints) -> ints = rec_zero(verify_104(mk_i(s, 3, 2, 7, 1, 3, 1), 1), 13);       // M_BO_NA_1
fn t14(s:ints) -> ints = rec_zero(verify_104(mk_i(s, 4, 2, 9, 2, 3, 10), 1), 14);      // M_ME_NA_1
fn t15(s:ints) -> ints = rec_zero(verify_104(mk_i(s, 5, 3, 11, 1, 3, 10), 1), 15);     // M_ME_NB_1
fn t16(s:ints) -> ints = rec_zero(verify_104(mk_i(s, 6, 3, 13, 1, 1, 10), 1), 16);     // M_ME_NC_1
fn t17(s:ints) -> ints = rec_zero(verify_104(mk_i(s, 7, 4, 30, 1, 3, 10), 1), 17);     // M_SP_TB_1
fn t18(s:ints) -> ints = rec_zero(verify_104(mk_i(s, 8, 5, 36, 1, 3, 10), 1), 18);     // M_ME_TF_1

fn t19(s:ints) -> ints = rec_zero(verify_104(mk_i(s, 9, 5, 45, 1, 6, 1), 0), 19);      // C_SC_NA_1 RW
fn t20(s:ints) -> ints = rec_zero(verify_104(mk_i(s, 10, 5, 50, 1, 6, 1), 0), 20);     // C_SE_NC_1 RW
fn t21(s:ints) -> ints = rec_zero(verify_104(mk_i(s, 11, 5, 100, 1, 6, 1), 0), 21);    // C_IC_NA_1 RW
fn t22(s:ints) -> ints = rec_zero(verify_104(mk_i(s, 12, 5, 103, 1, 6, 1), 0), 22);    // C_CS_NA_1 RW

fn t23(s:ints) -> ints = rec_zero(verify_104(mk_i(s, 32767, 16384, 1, 32, 20, 65535), 1), 23); // max bounds
fn t24(s:ints) -> ints = rec_zero(verify_104(mk_i(s, 13, 6, 1, 133, 44, 1), 1), 24);           // SQ=1, num=5, COT=44

fn t25(s:ints) -> ints = rec_err(verify_104(wb4(wb2(reset_buf(s), 105, 4), 7, 0, 0, 0), 1), 25, 1);  // bad start byte
fn t26(s:ints) -> ints = rec_err(verify_104(wb3(wb2(reset_buf(s), 104, 3), 7, 0, 0), 1), 26, 2);     // apdu_len < 4
fn t27(s:ints) -> ints = rec_err(verify_104(wb4(wb2(reset_buf(s), 104, 254), 7, 0, 0, 0), 1), 27, 2);// apdu_len > 253
fn t28(s:ints) -> ints = rec_err(verify_104(wb4(wb2(reset_buf(s), 104, 6), 7, 0, 0, 0), 1), 28, 3);  // truncated
fn t29(s:ints) -> ints = rec_err(verify_104(wb(mk_u(s, 7), 0), 1), 29, 3);                            // trailing garbage

fn t30(s:ints) -> ints = rec_err(verify_104(wb2(wb4(wb2(reset_buf(s), 104, 6), 7, 0, 0, 0), 0, 0), 1), 30, 4); // U len=6
fn t31(s:ints) -> ints = rec_err(verify_104(mk_u(s, 15), 1), 31, 4);                                 // U multi-bit 0x0F
fn t32(s:ints) -> ints = rec_err(verify_104(wb4(wb2(reset_buf(s), 104, 4), 7, 1, 0, 0), 1), 32, 4);  // U non-zero c2

fn t33(s:ints) -> ints = rec_err(verify_104(wb4(wb2(reset_buf(s), 104, 4), 5, 0, 0, 0), 1), 33, 5);  // S bad c1=0x05
fn t34(s:ints) -> ints = rec_err(verify_104(wb4(wb2(reset_buf(s), 104, 4), 1, 0, 1, 0), 1), 34, 5);  // S c3 LSB=1

fn t35(s:ints) -> ints = rec_err(verify_104(wb(wb4(wb4(wb2(reset_buf(s), 104, 9), 0, 0, 0, 0), 1, 1, 3, 0), 1), 1), 35, 6); // I len=9
fn t36(s:ints) -> ints = rec_err(verify_104(wb2(wb4(wb4(wb2(reset_buf(s), 104, 10), 0, 0, 1, 0), 1, 1, 3, 0), 1, 0), 1), 36, 6); // I c3 LSB=1

fn t37(s:ints) -> ints = rec_err(verify_104(mk_i(s, 0, 0, 99, 1, 3, 1), 1), 37, 7);   // unknown TypeID=99
fn t38(s:ints) -> ints = rec_err(verify_104(mk_i(s, 0, 0, 45, 1, 6, 1), 1), 38, 8);   // ro_mode blocks 45
fn t39(s:ints) -> ints = rec_err(verify_104(mk_i(s, 0, 0, 105, 1, 6, 1), 1), 39, 8);  // ro_mode blocks 105
fn t40(s:ints) -> ints = rec_err(verify_104(mk_i(s, 0, 0, 1, 33, 3, 1), 1), 40, 9);   // VSQ num=33 > 32
fn t41(s:ints) -> ints = rec_err(verify_104(mk_i(s, 0, 0, 1, 1, 15, 1), 1), 41, 10);  // invalid COT=15
fn t42(s:ints) -> ints = rec_err(verify_104(mk_i(s, 0, 0, 1, 1, 3, 0), 1), 42, 11);   // invalid CA=0

fn run_p1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(s)))))))))));
fn run_p2(s:ints) -> ints = t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s)))))))))));
fn run_p3(s:ints) -> ints = t32(t31(t30(t29(t28(t27(t26(t25(t24(t23(s))))))))));
fn run_p4(s:ints) -> ints = t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(s))))))))));

fn finalize(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1229275956);

fn main(s:ints) -> ints =
  finalize(run_p4(run_p3(run_p2(run_p1(zero_range(s, 7936, 50))))));
