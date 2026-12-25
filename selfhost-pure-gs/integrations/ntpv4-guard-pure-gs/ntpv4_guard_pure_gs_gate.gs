// Standalone Pure-GS Zero-Libc RFC 5905 NTPv4 Parser & Clock Security Guard
// Subsystem: selfhost-pure-gs/integrations/ntpv4-guard-pure-gs/ntpv4_guard_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Uses pure `iterate(...)` loops (zero recursion)
// and STRICT single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..511]     : Input NTPv4 packet bytes (1 byte per i32 word, masked & 255)
//   s[1024..1079] : Parsed header fields, error code, extension & clock-math results
//     1024 = err_code (0=OK, 1=TRUNCATED, 2=BAD_VN, 3=AMPLIFICATION_MODE, 4=BAD_MODE,
//                      5=UNSYNC_LI, 6=STRATUM_KOD, 7=STRATUM_INVALID, 8=BAD_POLL,
//                      9=EXT_TRUNCATED, 10=REPLAY_T1_MISMATCH, 11=NEGATIVE_DELAY,
//                      12=EXCESSIVE_SKEW, 13=EXCESSIVE_DELAY)
//     1025 = li, 1026 = vn, 1027 = mode, 1028 = stratum, 1029 = poll, 1030 = precision (signed i8)
//     1031 = root_delay, 1032 = root_disp, 1033 = ref_id, 1034 = kod_code (0=none,1=DENY,2=RSTR,3=RATE,4=OTHER)
//     1035 = ext_count, 1036 = ext_end_off
//     1040..1047 = RefTS(s,f), T1(s,f), T2(s,f), T3(s,f)
//     1048..1049 = expected T1(s,f), 1050..1051 = local T4(s,f)
//     1052 = delay_q16, 1053 = offset_q16, 1054 = abs_offset_q16, 1055 = t1_match
//     1056 = ext_type_last, 1057 = ext_len_last, 1058 = is_amp_risk, 1059 = mac_present
//   s[7936..7943] : Summary tuple (overall_ok, passed, total, last_fail, parse_ok, math_ok, abi_ver, magic)
//     magic = 1314148404 (0x4E545034 "NTP4"), abi_ver = 1
//   s[7944..7983] : Per-check PASS(1)/FAIL(0) flags for checks 1..40

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, i:int) -> int = r(s, i) & 255;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn set_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn reset_state(s:ints) -> ints =
  zero_range(zero_range(s, 0, 128), 1024, 56);

fn u16_be(s:ints, off:int) -> int = (b(s, off) * 256) + b(s, off + 1);
fn u32_be(s:ints, off:int) -> int =
  let hi = (b(s, off) * 256) + b(s, off + 1) in
  let lo = (b(s, off + 2) * 256) + b(s, off + 3) in
  (hi >= 32768 ? (((hi - 32768) * 65536) - 2147483648) : (hi * 65536)) + lo;

fn u32_hi(v:int) -> int =
  let lo31 = v & 2147483647 in
  v < 0 ? ((lo31 >> 16) + 32768) : (lo31 >> 16);

fn put_u32_be(s:ints, off:int, v:int) -> ints =
  let hi = u32_hi(v) in
  let lo = v & 65535 in
  w(w(w(w(s, off, (hi >> 8) & 255), off + 1, hi & 255), off + 2, (lo >> 8) & 255), off + 3, lo & 255);

fn put_u16_be(s:ints, off:int, v:int) -> ints =
  w(w(s, off, (v >> 8) & 255), off + 1, v & 255);

// ---------------------------------------------------------------------------
// 1. RFC 5905 NTPv4 Header, KoD & Extension Field Parser
// ---------------------------------------------------------------------------
fn kod_classify(ref_id:int) -> int =
  ref_id == 1145392729 ? 1 : // "DENY"
  ref_id == 1381192786 ? 2 : // "RSTR"
  ref_id == 1380013125 ? 3 : // "RATE"
  4;

fn parse_header_fields(s:ints) -> ints =
  let b0 = b(s, 0) in
  let li = (b0 >> 6) & 3 in
  let vn = (b0 >> 3) & 7 in
  let mode = b0 & 7 in
  let stratum = b(s, 1) in
  let poll = b(s, 2) in
  let p_raw = b(s, 3) in
  let prec = p_raw >= 128 ? (p_raw - 256) : p_raw in
  let rd = u32_be(s, 4) in
  let rp = u32_be(s, 8) in
  let rf = u32_be(s, 12) in
  w(w(w(w(w(w(w(w(w(s, 1025, li), 1026, vn), 1027, mode), 1028, stratum), 1029, poll),
    1030, prec), 1031, rd), 1032, rp), 1033, rf);

fn parse_timestamps(s:ints) -> ints =
  w(w(w(w(w(w(w(w(s,
    1040, u32_be(s, 16)), 1041, u32_be(s, 20)),
    1042, u32_be(s, 24)), 1043, u32_be(s, 28)),
    1044, u32_be(s, 32)), 1045, u32_be(s, 36)),
    1046, u32_be(s, 40)), 1047, u32_be(s, 44));

fn validate_stratum_poll(s:ints) -> ints =
  let mode = r(s, 1027) in
  let li = r(s, 1025) in
  let stratum = r(s, 1028) in
  let poll = r(s, 1029) in
  mode == 3 ? s :
  li == 3 ? set_err(s, 5) :
  stratum == 0 ? set_err(w(s, 1034, kod_classify(r(s, 1033))), 6) :
  stratum >= 16 ? set_err(s, 7) :
  (poll < 4 || poll > 17) ? set_err(s, 8) : s;

fn validate_header(s:ints) -> ints =
  let vn = r(s, 1026) in
  let mode = r(s, 1027) in
  (mode == 6 || mode == 7) ? set_err(w(s, 1058, 1), 3) :
  vn != 4 ? set_err(s, 2) :
  (mode != 3 && mode != 4 && mode != 5) ? set_err(s, 4) :
  validate_stratum_poll(s);

fn parse_ext_step(s:ints, i:int, pkt_len:int) -> ints =
  let off = r(s, 1036) in
  let rem = pkt_len - off in
  (r(s, 1024) != 0 || rem == 0) ? s :
  rem < 16 ? set_err(s, 9) :
  let ft = u16_be(s, off) in
  let fl = u16_be(s, off + 2) in
  ((rem == 20 || rem == 24) && ft == 0 && fl == 0) ? w(w(s, 1059, 1), 1036, pkt_len) :
  (fl < 16 || (fl & 3) != 0 || off + fl > pkt_len) ? set_err(s, 9) :
  w(w(w(w(s, 1056, ft), 1057, fl), 1035, r(s, 1035) + 1), 1036, off + fl);

fn parse_ntp_packet(s:ints, pkt_len:int) -> ints =
  pkt_len < 48 ? set_err(s, 1) :
  let s1 = parse_timestamps(parse_header_fields(s)) in
  let s2 = validate_header(w(s1, 1036, 48)) in
  iterate(parse_ext_step, 8, s2, pkt_len);

// ---------------------------------------------------------------------------
// 2. 64-bit NTP Timestamp Delta Math (Q16.16 signed, borrow-safe) & Guards
// ---------------------------------------------------------------------------
fn delta_q16(sA:int, fA:int, sB:int, fB:int) -> int =
  let fA_hi = u32_hi(fA) in
  let fA_lo = fA & 65535 in
  let fB_hi = u32_hi(fB) in
  let fB_lo = fB & 65535 in
  let lo_borrow = fB_lo < fA_lo ? 1 : 0 in
  let need_borrow = (fB_hi < fA_hi || (fB_hi == fA_hi && lo_borrow == 1)) ? 1 : 0 in
  let ds = (sB - sA) - need_borrow in
  let df_hi = need_borrow == 1 ? ((fB_hi - fA_hi + 65536) - lo_borrow) : (fB_hi - fA_hi - lo_borrow) in
  (ds * 65536) + df_hi;

fn check_t1_replay(s:ints) -> ints =
  let ok = (r(s, 1042) == r(s, 1048) && r(s, 1043) == r(s, 1049)) ? 1 : 0 in
  ok == 1 ? w(s, 1055, 1) : set_err(w(s, 1055, 0), 10);

fn eval_clock_math(s:ints, max_delay_q16:int, max_skew_q16:int) -> ints =
  let d41 = delta_q16(r(s, 1042), r(s, 1043), r(s, 1050), r(s, 1051)) in
  let d32 = delta_q16(r(s, 1044), r(s, 1045), r(s, 1046), r(s, 1047)) in
  let d21 = delta_q16(r(s, 1042), r(s, 1043), r(s, 1044), r(s, 1045)) in
  let d34 = delta_q16(r(s, 1050), r(s, 1051), r(s, 1046), r(s, 1047)) in
  let delay = d41 - d32 in
  let off = (d21 + d34) / 2 in
  let aoff = off < 0 ? (0 - off) : off in
  let s1 = w(w(w(s, 1052, delay), 1053, off), 1054, aoff) in
  delay < 0 ? set_err(s1, 11) :
  delay > max_delay_q16 ? set_err(s1, 13) :
  aoff > max_skew_q16 ? set_err(s1, 12) : s1;

fn verify_step2(s:ints, max_delay_q16:int, max_skew_q16:int) -> ints =
  r(s, 1024) != 0 ? s : eval_clock_math(s, max_delay_q16, max_skew_q16);

fn verify_step1(s:ints, max_delay_q16:int, max_skew_q16:int) -> ints =
  r(s, 1024) != 0 ? s : verify_step2(check_t1_replay(s), max_delay_q16, max_skew_q16);

fn verify_ntp_response(s:ints, pkt_len:int, max_delay_q16:int, max_skew_q16:int) -> ints =
  verify_step1(parse_ntp_packet(s, pkt_len), max_delay_q16, max_skew_q16);

// ---------------------------------------------------------------------------
// Test packet builders & assertion helpers
// ---------------------------------------------------------------------------
fn set_hdr(s:ints, li:int, vn:int, mode:int, strat:int, poll:int, prec:int) -> ints =
  w(w(w(w(s, 0, ((li & 3) << 6) | ((vn & 7) << 3) | (mode & 7)), 1, strat & 255), 2, poll & 255), 3, prec & 255);

fn build_valid_srv(s:ints) -> ints =
  put_u32_be(put_u32_be(put_u32_be(
    set_hdr(reset_state(s), 0, 4, 4, 2, 6, 236),
    4, 66051), 8, 131076), 12, 1196446464);

fn set_ts(s:ints, off:int, sec:int, frac:int) -> ints =
  put_u32_be(put_u32_be(s, off, sec), off + 4, frac);

fn set_exp_t1_t4(s:ints, e_s:int, e_f:int, t4_s:int, t4_f:int) -> ints =
  w(w(w(w(s, 1048, e_s), 1049, e_f), 1050, t4_s), 1051, t4_f);

fn chk_eq(s:ints, idx:int, slot:int, exp:int) -> ints =
  w(s, 7943 + idx, r(s, slot) == exp ? 1 : 0);

fn chk_eq2(s:ints, idx:int, sl1:int, e1:int, sl2:int, e2:int) -> ints =
  w(s, 7943 + idx, (r(s, sl1) == e1 && r(s, sl2) == e2) ? 1 : 0);

fn chk_eq3(s:ints, idx:int, sl1:int, e1:int, sl2:int, e2:int, sl3:int, e3:int) -> ints =
  w(s, 7943 + idx, (r(s, sl1) == e1 && r(s, sl2) == e2 && r(s, sl3) == e3) ? 1 : 0);

// Checks 1..10: Header parsing
fn run_c1_c10(s:ints) -> ints =
  let s1 = chk_eq3(parse_ntp_packet(build_valid_srv(s), 48), 1, 1024, 0, 1026, 4, 1027, 4) in
  let s2 = chk_eq2(parse_ntp_packet(set_hdr(build_valid_srv(s1), 1, 4, 4, 2, 6, 236), 48), 2, 1024, 0, 1025, 1) in
  let s3 = chk_eq2(parse_ntp_packet(set_hdr(build_valid_srv(s2), 2, 4, 4, 2, 6, 236), 48), 3, 1024, 0, 1025, 2) in
  let s4 = chk_eq(parse_ntp_packet(build_valid_srv(s3), 48), 4, 1030, -20) in
  let s5 = chk_eq(parse_ntp_packet(set_hdr(build_valid_srv(s4), 0, 4, 4, 2, 6, 2), 48), 5, 1030, 2) in
  let s6 = chk_eq(parse_ntp_packet(build_valid_srv(s5), 48), 6, 1031, 66051) in
  let s7 = chk_eq(parse_ntp_packet(build_valid_srv(s6), 48), 7, 1032, 131076) in
  let s8 = chk_eq(parse_ntp_packet(build_valid_srv(s7), 48), 8, 1033, 1196446464) in
  let s9 = chk_eq2(parse_ntp_packet(set_hdr(reset_state(s8), 0, 4, 3, 0, 0, 0), 48), 9, 1024, 0, 1027, 3) in
  chk_eq2(parse_ntp_packet(set_hdr(reset_state(s9), 0, 4, 5, 1, 6, 236), 48), 10, 1024, 0, 1027, 5);

// Checks 11..19: Rejections & amplification guard
fn run_c11_c19(s:ints) -> ints =
  let s1 = chk_eq(parse_ntp_packet(build_valid_srv(s), 47), 11, 1024, 1) in
  let s2 = chk_eq(parse_ntp_packet(reset_state(s1), 0), 12, 1024, 1) in
  let s3 = chk_eq2(parse_ntp_packet(set_hdr(reset_state(s2), 0, 4, 6, 0, 0, 0), 48), 13, 1024, 3, 1058, 1) in
  let s4 = chk_eq2(parse_ntp_packet(set_hdr(reset_state(s3), 0, 4, 7, 0, 0, 0), 48), 14, 1024, 3, 1058, 1) in
  let s5 = chk_eq(parse_ntp_packet(set_hdr(reset_state(s4), 0, 3, 4, 2, 6, 236), 48), 15, 1024, 2) in
  let s6 = chk_eq(parse_ntp_packet(set_hdr(reset_state(s5), 0, 2, 4, 2, 6, 236), 48), 16, 1024, 2) in
  let s7 = chk_eq(parse_ntp_packet(set_hdr(reset_state(s6), 0, 4, 0, 2, 6, 236), 48), 17, 1024, 4) in
  let s8 = chk_eq(parse_ntp_packet(set_hdr(reset_state(s7), 3, 4, 4, 2, 6, 236), 48), 18, 1024, 5) in
  chk_eq(parse_ntp_packet(set_hdr(reset_state(s8), 0, 4, 4, 16, 6, 236), 48), 19, 1024, 7);

// Checks 20..24: Kiss-o'-Death & Poll bounds
fn run_c20_c24(s:ints) -> ints =
  let s1 = chk_eq2(parse_ntp_packet(put_u32_be(set_hdr(reset_state(s), 0, 4, 4, 0, 6, 236), 12, 1145392729), 48), 20, 1024, 6, 1034, 1) in
  let s2 = chk_eq2(parse_ntp_packet(put_u32_be(set_hdr(reset_state(s1), 0, 4, 4, 0, 6, 236), 12, 1381192786), 48), 21, 1024, 6, 1034, 2) in
  let s3 = chk_eq2(parse_ntp_packet(put_u32_be(set_hdr(reset_state(s2), 0, 4, 4, 0, 6, 236), 12, 1380013125), 48), 22, 1024, 6, 1034, 3) in
  let s4 = chk_eq2(parse_ntp_packet(put_u32_be(set_hdr(reset_state(s3), 0, 4, 4, 0, 6, 236), 12, 1229867348), 48), 23, 1024, 6, 1034, 4) in
  chk_eq(parse_ntp_packet(set_hdr(reset_state(s4), 0, 4, 4, 2, 3, 236), 48), 24, 1024, 8);

// Checks 25..30: Extension fields (RFC 5905 / RFC 7822)
fn run_c25_c30(s:ints) -> ints =
  let s1 = chk_eq3(parse_ntp_packet(put_u16_be(put_u16_be(build_valid_srv(s), 48, 260), 50, 16), 64), 25, 1024, 0, 1035, 1, 1036, 64) in
  let s2 = chk_eq3(parse_ntp_packet(put_u16_be(put_u16_be(put_u16_be(put_u16_be(build_valid_srv(s1), 48, 260), 50, 16), 64, 516), 66, 24), 88), 26, 1024, 0, 1035, 2, 1036, 88) in
  let s3 = chk_eq3(parse_ntp_packet(put_u16_be(put_u16_be(build_valid_srv(s2), 48, 260), 50, 16), 84), 27, 1024, 0, 1035, 1, 1059, 1) in
  let s4 = chk_eq(parse_ntp_packet(put_u16_be(put_u16_be(build_valid_srv(s3), 48, 260), 50, 12), 64), 28, 1024, 9) in
  let s5 = chk_eq(parse_ntp_packet(put_u16_be(put_u16_be(build_valid_srv(s4), 48, 260), 50, 18), 68), 29, 1024, 9) in
  chk_eq(parse_ntp_packet(put_u16_be(put_u16_be(build_valid_srv(s5), 48, 260), 50, 32), 64), 30, 1024, 9);

// Checks 31..40: T1 replay guard, delay/offset Q16.16 math & skew/delay caps
fn mk_math_pkt(s:ints, t1s:int, t1f:int, t2s:int, t2f:int, t3s:int, t3f:int, es:int, ef:int, t4s:int, t4f:int) -> ints =
  set_exp_t1_t4(set_ts(set_ts(set_ts(build_valid_srv(s), 24, t1s, t1f), 32, t2s, t2f), 40, t3s, t3f), es, ef, t4s, t4f);

fn run_c31_c40(s:ints) -> ints =
  // 31: T1 match (100.0x40000000)
  let s1 = chk_eq2(verify_ntp_response(mk_math_pkt(s, 100, 1073741824, 100, 1610612736, 100, 1610612736, 100, 1073741824, 100, (-2147483648)), 48, 131072, 327680), 31, 1024, 0, 1055, 1) in
  // 32: T1 sec mismatch
  let s2 = chk_eq2(verify_ntp_response(mk_math_pkt(s1, 101, 0, 100, 0, 100, 0, 100, 0, 100, 16384), 48, 131072, 327680), 32, 1024, 10, 1055, 0) in
  // 33: T1 frac mismatch
  let s3 = chk_eq2(verify_ntp_response(mk_math_pkt(s2, 100, 1, 100, 0, 100, 0, 100, 2, 100, 16384), 48, 131072, 327680), 33, 1024, 10, 1055, 0) in
  // 34: zero offset, 0.5s delay (32768)
  let s4 = chk_eq3(verify_ntp_response(mk_math_pkt(s3, 100, 0, 100, 1073741824, 100, 1073741824, 100, 0, 100, (-2147483648)), 48, 131072, 327680), 34, 1024, 0, 1052, 32768, 1053, 0) in
  // 35: +2.0s offset (131072), 0.25s delay (16384)
  let s5 = chk_eq3(verify_ntp_response(mk_math_pkt(s4, 100, 0, 102, 536870912, 102, 536870912, 100, 0, 100, 1073741824), 48, 131072, 327680), 35, 1024, 0, 1052, 16384, 1053, 131072) in
  // 36: -1.5s offset (-98304), 0.5s delay (32768)
  let s6 = chk_eq3(verify_ntp_response(mk_math_pkt(s5, 100, 0, 98, (-1073741824), 98, (-1073741824), 100, 0, 100, (-2147483648)), 48, 131072, 327680), 36, 1024, 0, 1052, 32768, 1053, -98304) in
  // 37: fractional borrow across second boundary (T1=100.75, T2=101.0, T3=101.25, T4=101.5 -> delay=0.5s, offset=0)
  let s7 = chk_eq3(verify_ntp_response(mk_math_pkt(s6, 100, (-1073741824), 101, 0, 101, 1073741824, 100, (-1073741824), 101, (-2147483648)), 48, 131072, 327680), 37, 1024, 0, 1052, 32768, 1053, 0) in
  // 38: negative delay (T3-T2=2s > T4-T1=1s) -> ERR_NEGATIVE_DELAY (11)
  let s8 = chk_eq(verify_ntp_response(mk_math_pkt(s7, 100, 0, 100, 0, 102, 0, 100, 0, 101, 0), 48, 131072, 327680), 38, 1024, 11) in
  // 39: excessive skew (|offset|=10s > 5s) -> ERR_EXCESSIVE_SKEW (12)
  let s9 = chk_eq(verify_ntp_response(mk_math_pkt(s8, 100, 0, 110, 0, 110, 0, 100, 0, 100, 16384), 48, 131072, 327680), 39, 1024, 12) in
  // 40: excessive delay (delay=4s > 2s) -> ERR_EXCESSIVE_DELAY (13)
  chk_eq(verify_ntp_response(mk_math_pkt(s9, 100, 0, 102, 0, 102, 0, 100, 0, 104, 0), 48, 131072, 327680), 40, 1024, 13);

fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 40 && r(s, 7938) == 40 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1314148404);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 40,
    run_c31_c40(run_c25_c30(run_c20_c24(run_c11_c19(run_c1_c10(zero_range(s, 7936, 48)))))), 0));
