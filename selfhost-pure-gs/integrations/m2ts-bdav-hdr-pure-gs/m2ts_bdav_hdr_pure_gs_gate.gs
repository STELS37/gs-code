// Blu-ray BDAV MPEG-2 Transport Stream (.m2ts, 192-byte packet) Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (42 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts (30-bit arrival_timestamp via (hi16, lo16)).
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..3071]    : input M2TS wire bytes (up to 16 packets * 192 B)
//   s[4096..4111] : parser state & outputs
//     4096=err, 4097=npkts, 4098=last_cpi, 4099=last_ats_hi, 4100=last_ats_lo,
//     4101=last_pid, 4102=last_afc, 4103=last_tsc, 4104=last_cc,
//     4105=pat_count, 4106=null_count, 4107=in_len
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x4D325453)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) flags (0..41)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers (zero signed i32 bit-31 shifts)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a & 255), i + 1, b & 255), i + 2, c & 255), i + 3, d & 255);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

// ---------------------------------------------------------------------------
// M2TS 192-byte Packet Validator (single flat iterate, cap <= 16 packets)
// Error codes:
//   0 = OK
//   1 = empty / truncated (< 192 B)
//   2 = stream length not a multiple of 192
//   3 = packet count exceeds cap (> 16)
//   4 = invalid TS sync byte (!= 0x47 at packet offset + 4)
//   5 = transport_error_indicator != 0
//   6 = reserved adaptation_field_control == 0
//   7 = reserved transport_scrambling_control == 1
//   8 = invalid adaptation_field_length (afc==2 && afl!=183, afc==3 && afl>182)
//   9 = scrambled PAT (0x0000) or null PID (0x1FFF)
// ---------------------------------------------------------------------------
fn __l_fail(s:ints, code:int) -> ints = w(s, 4096, code);

fn __l_check_pkt_body(s:ints, o:int, pid:int, tsc:int, afc:int) -> ints =
  let afl = u8(s, o + 8) in
  (afc == 2 && afl != 183) ? __l_fail(s, 8) :
  (afc == 3 && afl > 182) ? __l_fail(s, 8) :
  ((pid == 0 || pid == 8191) && tsc != 0) ? __l_fail(s, 9) :
  let s1 = pid == 0 ? w(s, 4105, r(s, 4105) + 1) : s in
  let s2 = pid == 8191 ? w(s1, 4106, r(s1, 4106) + 1) : s1 in
  s2;

fn __l_check_pkt(s:ints, idx:int) -> ints =
  let o = idx * 192 in
  let b0 = u8(s, o) in
  let b4 = u8(s, o + 4) in
  let b5 = u8(s, o + 5) in
  let b7 = u8(s, o + 7) in
  let pid = (b5 & 31) * 256 + u8(s, o + 6) in
  let tsc = (b7 >> 6) & 3 in
  let afc = (b7 >> 4) & 3 in
  let s1 = w(w(w(w(w(w(w(s,
    4098, (b0 >> 6) & 3),
    4099, (b0 & 63) * 256 + u8(s, o + 1)),
    4100, u8(s, o + 2) * 256 + u8(s, o + 3)),
    4101, pid), 4102, afc), 4103, tsc), 4104, b7 & 15) in
  b4 != 71 ? __l_fail(s1, 4) :
  ((b5 >> 7) & 1) != 0 ? __l_fail(s1, 5) :
  afc == 0 ? __l_fail(s1, 6) :
  tsc == 1 ? __l_fail(s1, 7) :
  __l_check_pkt_body(s1, o, pid, tsc, afc);

fn walk_step(s:ints, i:int, _d:int) -> ints =
  (r(s, 4096) != 0 || i >= r(s, 4097)) ? s : __l_check_pkt(s, i);

fn parse_m2ts(s:ints, in_len:int) -> ints =
  let s1 = w(w(w(w(s, 4096, 0), 4105, 0), 4106, 0), 4107, in_len) in
  in_len < 192 ? __l_fail(s1, 1) :
  (in_len % 192) != 0 ? __l_fail(s1, 2) :
  let np = in_len / 192 in
  np > 16 ? __l_fail(s1, 3) :
  iterate(walk_step, 16, w(s1, 4097, np), 0);

// ---------------------------------------------------------------------------
// Synthetic M2TS packet builder
// ---------------------------------------------------------------------------
fn put_pkt(s:ints, idx:int, pid:int, tsc:int, afc:int, afl:int) -> ints =
  let o = idx * 192 in
  let b5 = (pid >> 8) & 31 in
  let b6 = pid & 255 in
  let b7 = ((tsc & 3) << 6) | ((afc & 3) << 4) | (idx & 15) in
  let s1 = wb4(s, o, 0, 1, 2, 3) in // cpi=0, ats=0x00010203
  let s2 = wb4(s1, o + 4, 71, b5, b6, b7) in
  wb1(s2, o + 8, afl);

fn put_ok1(s:ints) -> ints =
  put_pkt(zero_range(s, 0, 3072), 0, 256, 0, 1, 0);

fn fill_ok_step(s:ints, i:int, _d:int) -> ints =
  put_pkt(s, i, 256, 0, 1, 0);

fn put_ok_n(s:ints, n:int) -> ints =
  iterate(fill_ok_step, n, zero_range(s, 0, 3072), 0);

fn chk_eq(s:ints, idx:int, slot:int, want:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == want ? 1 : 0);

// ---------------------------------------------------------------------------
// 42 deterministic unit checks (0..41)
// ---------------------------------------------------------------------------
fn run_h0(s:ints) -> ints =
  // 0: valid 1-packet M2TS (192 B, PID=0x0100, afc=1)
  let s0 = chk_eq(parse_m2ts(put_ok1(s), 192), 0, 4096, 0) in
  // 1: reject empty stream (0 B)
  let s1 = chk_eq(parse_m2ts(put_ok1(s0), 0), 1, 4096, 1) in
  // 2: reject truncated packet (191 B)
  let s2 = chk_eq(parse_m2ts(put_ok1(s1), 191), 2, 4096, 1) in
  // 3: reject trailing garbage (193 B, not multiple of 192)
  let s3 = chk_eq(parse_m2ts(put_ok1(s2), 193), 3, 4096, 2) in
  // 4: reject 188-byte TS stream passed as M2TS (376 B)
  let s4 = chk_eq(parse_m2ts(put_ok_n(s3, 2), 376), 4, 4096, 2) in
  // 5: accept exact 16 packets (3072 B)
  let s5 = chk_eq(parse_m2ts(put_ok_n(s4, 16), 3072), 5, 4096, 0) in
  // 6: reject 17 packets (3264 B > cap 16)
  let s6 = chk_eq(parse_m2ts(put_ok_n(s5, 16), 3264), 6, 4096, 3) in
  // 7: reject bad sync byte at packet 0 (0x48 instead of 0x47)
  let s7 = chk_eq(parse_m2ts(wb1(put_ok1(s6), 4, 72), 192), 7, 4096, 4) in
  // 8: reject zero sync byte at packet 0
  let s8 = chk_eq(parse_m2ts(wb1(put_ok1(s7), 4, 0), 192), 8, 4096, 4) in
  // 9: reject bad sync byte at packet 1 (offset 196)
  let s9 = chk_eq(parse_m2ts(wb1(put_ok_n(s8, 2), 196, 255), 384), 9, 4096, 4) in
  // 10: reject TEI=1 at packet 0
  chk_eq(parse_m2ts(wb1(put_ok1(s9), 5, 129), 192), 10, 4096, 5);

fn run_h1(s:ints) -> ints =
  // 11: reject TEI=1 at packet 2
  let s11 = chk_eq(parse_m2ts(wb1(put_ok_n(s, 3), 389, 128), 576), 11, 4096, 5) in
  // 12: reject reserved afc == 0
  let s12 = chk_eq(parse_m2ts(put_pkt(zero_range(s11, 0, 192), 0, 256, 0, 0, 0), 192), 12, 4096, 6) in
  // 13: reject reserved tsc == 1
  let s13 = chk_eq(parse_m2ts(put_pkt(zero_range(s12, 0, 192), 0, 256, 1, 1, 0), 192), 13, 4096, 7) in
  // 14: accept tsc == 2 (even key scrambled, non-PAT/non-null)
  let s14 = chk_eq(parse_m2ts(put_pkt(zero_range(s13, 0, 192), 0, 256, 2, 1, 0), 192), 14, 4096, 0) in
  // 15: accept tsc == 3 (odd key scrambled, non-PAT/non-null)
  let s15 = chk_eq(parse_m2ts(put_pkt(zero_range(s14, 0, 192), 0, 256, 3, 1, 0), 192), 15, 4096, 0) in
  // 16: accept afc == 2 with exact afl == 183
  let s16 = chk_eq(parse_m2ts(put_pkt(zero_range(s15, 0, 192), 0, 256, 0, 2, 183), 192), 16, 4096, 0) in
  // 17: reject afc == 2 with afl == 182
  let s17 = chk_eq(parse_m2ts(put_pkt(zero_range(s16, 0, 192), 0, 256, 0, 2, 182), 192), 17, 4096, 8) in
  // 18: reject afc == 2 with afl == 184
  let s18 = chk_eq(parse_m2ts(put_pkt(zero_range(s17, 0, 192), 0, 256, 0, 2, 184), 192), 18, 4096, 8) in
  // 19: accept afc == 3 with afl == 0
  let s19 = chk_eq(parse_m2ts(put_pkt(zero_range(s18, 0, 192), 0, 256, 0, 3, 0), 192), 19, 4096, 0) in
  // 20: accept afc == 3 with afl == 182
  chk_eq(parse_m2ts(put_pkt(zero_range(s19, 0, 192), 0, 256, 0, 3, 182), 192), 20, 4096, 0);

fn run_s0(s:ints) -> ints =
  // 21: reject afc == 3 with afl == 183 (overflow)
  let s21 = chk_eq(parse_m2ts(put_pkt(zero_range(s, 0, 192), 0, 256, 0, 3, 183), 192), 21, 4096, 8) in
  // 22: reject afc == 3 with afl == 255
  let s22 = chk_eq(parse_m2ts(put_pkt(zero_range(s21, 0, 192), 0, 256, 0, 3, 255), 192), 22, 4096, 8) in
  // 23: accept unscrambled PAT (PID 0x0000)
  let s23 = chk_eq(parse_m2ts(put_pkt(zero_range(s22, 0, 192), 0, 0, 0, 1, 0), 192), 23, 4096, 0) in
  // 24: reject scrambled PAT (PID 0x0000, tsc=2)
  let s24 = chk_eq(parse_m2ts(put_pkt(zero_range(s23, 0, 192), 0, 0, 2, 1, 0), 192), 24, 4096, 9) in
  // 25: accept unscrambled null packet (PID 0x1FFF)
  let s25 = chk_eq(parse_m2ts(put_pkt(zero_range(s24, 0, 192), 0, 8191, 0, 1, 0), 192), 25, 4096, 0) in
  // 26: reject scrambled null packet (PID 0x1FFF, tsc=3)
  let s26 = chk_eq(parse_m2ts(put_pkt(zero_range(s25, 0, 192), 0, 8191, 3, 1, 0), 192), 26, 4096, 9) in
  // 27: accept TP_extra_header with cpi=3 and bit-29 arrival timestamp (0xFF...)
  let s27 = chk_eq(parse_m2ts(wb4(put_ok1(s26), 0, 255, 255, 255, 255), 192), 27, 4098, 3) in
  // 28: verify arrival_timestamp hi16 = 0x3FFF (16383)
  let s28 = chk_eq(s27, 28, 4099, 16383) in
  // 29: verify arrival_timestamp lo16 = 0xFFFF (65535)
  let s29 = chk_eq(s28, 29, 4100, 65535) in
  // 30: verify PUSI=1 and transport_priority=1 do not trip TEI
  chk_eq(parse_m2ts(wb1(put_ok1(s29), 5, 97), 192), 30, 4096, 0);

fn run_s1(s:ints) -> ints =
  // 31: multi-packet stream: PAT + video + null
  let m0 = put_pkt(zero_range(s, 0, 576), 0, 0, 0, 1, 0) in
  let m1 = put_pkt(m0, 1, 4113, 0, 3, 7) in
  let m2 = put_pkt(m1, 2, 8191, 0, 1, 0) in
  let s31 = chk_eq(parse_m2ts(m2, 576), 31, 4096, 0) in
  // 32..36: verify counts and last packet fields
  let s32 = chk_eq(s31, 32, 4097, 3) in
  let s33 = chk_eq(s32, 33, 4105, 1) in
  let s34 = chk_eq(s33, 34, 4106, 1) in
  let s35 = chk_eq(s34, 35, 4101, 8191) in
  let s36 = chk_eq(s35, 36, 4104, 2) in
  // 37: reject afc==0 hidden in packet 2 of 3
  let s37 = chk_eq(parse_m2ts(put_pkt(put_ok_n(s36, 3), 2, 4113, 0, 0, 0), 576), 37, 4096, 6) in
  // 38: reject scrambled PAT hidden in packet 1 of 2
  let s38 = chk_eq(parse_m2ts(put_pkt(put_ok_n(s37, 2), 1, 0, 2, 1, 0), 384), 38, 4096, 9) in
  // 39: verify PID extraction 0x1011 (4113)
  let s39 = chk_eq(parse_m2ts(put_pkt(zero_range(s38, 0, 192), 0, 4113, 0, 3, 12), 192), 39, 4101, 4113) in
  // 40: verify afc extraction (3)
  let s40 = chk_eq(s39, 40, 4102, 3) in
  // 41: verify tsc extraction (0)
  chk_eq(s40, 41, 4103, 0);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985] (42 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1295144019);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_s1(run_s0(run_h1(run_h0(zero_range(s, 7936, 50))))), 0));
