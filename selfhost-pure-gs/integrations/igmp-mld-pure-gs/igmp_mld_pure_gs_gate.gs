// igmp_mld_pure_gs_gate.gs
// Standalone deterministic Pure-GS zero-libc RFC 3376 IGMPv3 & RFC 3810 MLDv2 guard gate:
//   1. RFC 1071 ones'-complement checksum (even/odd length, carry fold, bit-flip detect)
//   2. RFC 3376 IGMPv3 8-bit float decode (Max Resp Code & QQIC)
//   3. RFC 3376 IGMPv3 Membership Query (0x11) & Report (0x22) strict validator
//      (legacy type reject, reserved==0, 224.0.0.0/4 / 0.0.0.0 guard, bounds/anti-amp)
//   4. RFC 3810 MLDv2 16-bit float decode (Max Resp Code, milliseconds)
//   5. RFC 3810 MLDv2 Query (130) & Report (143) framing guard
//      (legacy MLDv1 reject, Code==0, reserved==0, 0xFF00::/8 / :: guard, aux/src bounds)
// Strict linear `s:ints`: no recursion, no linear binding reuse, no bit-31 signed shifts.
//
// Runtime ABI:
//   Input (stdin)  : struct.pack("<Q", 8192) + bytes(32768)
//   s[0..255]      : packet byte buffer (1 byte per cell, 0..255)
//   s[1024..1039]  : working registers (1024=err, 1025=out, 1026=acc, 1027=len,
//                    1028=off, 1029=cnt, 1030=flag, 1031=tmp)
//   s[1040..1047]  : persistent saved scratch (preserved across reset_io)
//   s[7936..7943]  : Summary (overall_ok, passed, total, last_fail,
//                    csum_float_ok, igmp_ok, mld_ok, magic)
//                    magic = 1229409616 (0x49474D50 "IGMP")
//   s[7944..7985]  : Per-check PASS(1)/FAIL(0) flags for checks 1..42

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);
fn reset_io(s:ints) -> ints = zero_range(zero_range(s, 0, 128), 1024, 16);

fn be16(s:ints, off:int) -> int = ((r(s, off) & 255) * 256) + (r(s, off + 1) & 255);
fn w16(s:ints, off:int, val:int) -> ints =
  w(w(s, off, (val >> 8) & 255), off + 1, val & 255);

fn chk(s:ints, idx:int, reg:int, expected:int) -> ints =
  w(s, 7943 + idx, r(s, reg) == expected ? 1 : 0);

fn chk_ne(s:ints, idx:int, reg:int, bad:int) -> ints =
  w(s, 7943 + idx, r(s, reg) != bad ? 1 : 0);

// ---------------------------------------------------------------------------
// 1. RFC 1071 ones'-complement checksum over s[0..len-1]
//    Result (folded ones'-complement 0..65535) stored in s[1025].
// ---------------------------------------------------------------------------
fn fold16(x:int) -> int =
  let a = (x & 65535) + (x >> 16) in
  let b = (a & 65535) + (a >> 16) in
  b & 65535;

fn csum_step(s:ints, i:int, len:int) -> ints =
  let off = i * 2 in
  off >= len ? s :
  let hi = r(s, off) & 255 in
  let lo = (off + 1 < len) ? (r(s, off + 1) & 255) : 0 in
  let word = (hi * 256) + lo in
  w(s, 1026, r(s, 1026) + word);

fn csum_compute(s:ints, len:int) -> ints =
  let s1 = iterate(csum_step, (len + 1) >> 1, w(s, 1026, 0), len) in
  w(s1, 1025, 65535 - fold16(r(s1, 1026)));

fn csum_stamp(s:ints, len:int) -> ints =
  let s1 = csum_compute(w(w(s, 2, 0), 3, 0), len) in
  w16(s1, 2, r(s1, 1025));

// ---------------------------------------------------------------------------
// 2. Float decoders (RFC 3376 §4.1.1 / §4.1.7 & RFC 3810 §5.1.3)
// ---------------------------------------------------------------------------
fn decode_float8(code:int) -> int =
  code < 128 ? code :
  let exp = (code >> 4) & 7 in
  let mant = code & 15 in
  (mant + 16) << (exp + 3);

fn decode_float16(code:int) -> int =
  code < 32768 ? code :
  let exp = (code >> 12) & 7 in
  let mant = code & 4095 in
  (mant + 4096) << (exp + 3);

// ---------------------------------------------------------------------------
// 3. Address helpers
// ---------------------------------------------------------------------------
fn ipv4_is_zero(s:ints, off:int) -> int =
  (r(s, off) == 0 && r(s, off + 1) == 0 && r(s, off + 2) == 0 && r(s, off + 3) == 0) ? 1 : 0;

fn ipv4_is_mcast(s:ints, off:int) -> int =
  (r(s, off) >= 224 && r(s, off) <= 239) ? 1 : 0;

fn ipv6_zero_step(s:ints, i:int, base:int) -> ints =
  r(s, base + i) != 0 ? w(s, 1030, 0) : s;

fn ipv6_check_zero(s:ints, off:int) -> ints =
  iterate(ipv6_zero_step, 16, w(s, 1030, 1), off);

// ---------------------------------------------------------------------------
// 4. RFC 3376 IGMPv3 Validator (status stored in s[1024], 0 = OK)
// ---------------------------------------------------------------------------
fn igmp_rec_step(s:ints, i:int, dummy:int) -> ints =
  r(s, 1024) != 0 ? s :
  i >= r(s, 1029) ? s :
  let off = r(s, 1028) in
  let len = r(s, 1027) in
  off + 8 > len ? w(s, 1024, 12) :
  let rtype = r(s, off) in
  (rtype < 1 || rtype > 6) ? w(s, 1024, 13) :
  let aux = r(s, off + 1) in
  aux > 64 ? w(s, 1024, 14) :
  let nsrc = be16(s, off + 2) in
  nsrc > 64 ? w(s, 1024, 15) :
  ipv4_is_mcast(s, off + 4) == 0 ? w(s, 1024, 16) :
  let rlen = 8 + (nsrc * 4) + (aux * 4) in
  off + rlen > len ? w(s, 1024, 17) :
  w(s, 1028, off + rlen);

fn validate_igmpv3_report(s:ints, len:int) -> ints =
  (r(s, 1) != 0 || r(s, 4) != 0 || r(s, 5) != 0) ? w(s, 1024, 9) :
  let m = be16(s, 6) in
  m > 32 ? w(s, 1024, 10) :
  let s1 = iterate(igmp_rec_step, 32, w(w(w(w(s, 1027, len), 1024, 0), 1028, 8), 1029, m), 0) in
  r(s1, 1024) != 0 ? s1 :
  r(s1, 1028) != len ? w(s1, 1024, 18) :
  w(s1, 1024, 0);

fn validate_igmpv3_query(s:ints, len:int) -> ints =
  len < 12 ? w(s, 1024, 4) :
  (ipv4_is_zero(s, 4) == 0 && ipv4_is_mcast(s, 4) == 0) ? w(s, 1024, 5) :
  (r(s, 8) >> 4) != 0 ? w(s, 1024, 6) :
  let nsrc = be16(s, 10) in
  nsrc > 64 ? w(s, 1024, 7) :
  len != 12 + (nsrc * 4) ? w(s, 1024, 8) :
  w(s, 1024, 0);

fn validate_igmpv3(s:ints, len:int) -> ints =
  len < 8 ? w(s, 1024, 1) :
  let ptype = r(s, 0) in
  (ptype != 17 && ptype != 34) ? w(s, 1024, 2) :
  let s1 = csum_compute(s, len) in
  r(s1, 1025) != 0 ? w(s1, 1024, 3) :
  ptype == 17 ? validate_igmpv3_query(s1, len) :
  validate_igmpv3_report(s1, len);

// ---------------------------------------------------------------------------
// 5. RFC 3810 MLDv2 Validator (status stored in s[1024], 0 = OK)
// ---------------------------------------------------------------------------
fn mld_rec_step(s:ints, i:int, dummy:int) -> ints =
  r(s, 1024) != 0 ? s :
  i >= r(s, 1029) ? s :
  let off = r(s, 1028) in
  let len = r(s, 1027) in
  off + 20 > len ? w(s, 1024, 32) :
  let rtype = r(s, off) in
  (rtype < 1 || rtype > 6) ? w(s, 1024, 33) :
  let aux = r(s, off + 1) in
  aux > 32 ? w(s, 1024, 34) :
  let nsrc = be16(s, off + 2) in
  nsrc > 16 ? w(s, 1024, 35) :
  r(s, off + 4) != 255 ? w(s, 1024, 36) :
  let rlen = 20 + (nsrc * 16) + (aux * 4) in
  off + rlen > len ? w(s, 1024, 37) :
  w(s, 1028, off + rlen);

fn validate_mldv2_report(s:ints, len:int) -> ints =
  (r(s, 4) != 0 || r(s, 5) != 0) ? w(s, 1024, 30) :
  let m = be16(s, 6) in
  m > 16 ? w(s, 1024, 31) :
  let s1 = iterate(mld_rec_step, 16, w(w(w(w(s, 1027, len), 1024, 0), 1028, 8), 1029, m), 0) in
  r(s1, 1024) != 0 ? s1 :
  r(s1, 1028) != len ? w(s1, 1024, 38) :
  w(s1, 1024, 0);

fn validate_mldv2_query(s:ints, len:int) -> ints =
  len < 28 ? w(s, 1024, 24) :
  (r(s, 6) != 0 || r(s, 7) != 0) ? w(s, 1024, 25) :
  let s1 = ipv6_check_zero(s, 8) in
  (r(s1, 1030) == 0 && r(s1, 8) != 255) ? w(s1, 1024, 26) :
  (r(s1, 24) >> 4) != 0 ? w(s1, 1024, 27) :
  let nsrc = be16(s1, 26) in
  nsrc > 32 ? w(s1, 1024, 28) :
  len != 28 + (nsrc * 16) ? w(s1, 1024, 29) :
  w(s1, 1024, 0);

fn validate_mldv2(s:ints, len:int) -> ints =
  len < 8 ? w(s, 1024, 21) :
  let ptype = r(s, 0) in
  (ptype != 130 && ptype != 143) ? w(s, 1024, 22) :
  r(s, 1) != 0 ? w(s, 1024, 23) :
  ptype == 130 ? validate_mldv2_query(s, len) :
  validate_mldv2_report(s, len);

// ---------------------------------------------------------------------------
// 6. Packet builders
// ---------------------------------------------------------------------------
fn build_igmp_gen_query(s:ints) -> ints =
  csum_stamp(w(w(w(w(reset_io(s), 0, 17), 1, 100), 8, 2), 9, 125), 12);

fn build_igmp_grp_query(s:ints) -> ints =
  csum_stamp(
    w(w(w(w(w(w(w(w(reset_io(s),
      0, 17), 1, 16), 4, 239), 5, 1), 6, 2), 7, 3), 8, 2), 9, 125), 12);

fn build_igmp_gs_query(s:ints) -> ints =
  csum_stamp(
    w(w(w(w(w16(w(w(w(w(w(w(w(w(reset_io(s),
      0, 17), 1, 16), 4, 239), 5, 1), 6, 2), 7, 3), 8, 2), 9, 125),
      10, 2), 12, 192), 15, 1), 16, 192), 19, 2), 20);

fn build_igmp_report(s:ints) -> ints =
  let s1 = w16(w(reset_io(s), 0, 34), 6, 2) in
  let s2 = w(w(w(w(w(w(w(w(w16(w(w(s1, 8, 1), 9, 1), 10, 1),
    12, 239), 13, 1), 14, 1), 15, 1), 16, 10), 19, 1), 24, 4), 28, 239) in
  csum_stamp(w(w(w(s2, 29, 2), 30, 2), 31, 2), 32);

fn build_mld_gen_query(s:ints) -> ints =
  w(w(w16(w(reset_io(s), 0, 130), 4, 10000), 24, 2), 25, 125);

fn build_mld_gs_query(s:ints) -> ints =
  let s1 = w16(w(reset_io(s), 0, 130), 4, 1000) in
  let s2 = w16(w(w(w(w(w(s1, 8, 255), 9, 2), 23, 1), 24, 2), 25, 125), 26, 1) in
  w(w(w(s2, 28, 254), 29, 128), 43, 1);

fn build_mld_report(s:ints) -> ints =
  let s1 = w16(w(reset_io(s), 0, 143), 6, 2) in
  let s2 = w(w(w(w16(w(w(s1, 8, 1), 9, 1), 10, 1), 12, 255), 13, 2), 27, 1) in
  w(w(w(w(s2, 48, 3), 52, 255), 53, 5), 67, 2);

// ---------------------------------------------------------------------------
// 7. Test suites (42 checks -> s[7944..7985])
// ---------------------------------------------------------------------------
// Group A: RFC 1071 Checksum (checks 1..6)
fn run_c1_c6(s:ints) -> ints =
  let c1 = chk(csum_compute(build_igmp_gen_query(s), 12), 1, 1025, 0) in
  let s2 = build_igmp_gen_query(c1) in
  let c2 = chk_ne(csum_compute(w(s2, 9, r(s2, 9) ^ 1), 12), 2, 1025, 0) in
  let s3 = csum_stamp(w(w(w(w(w(reset_io(c2), 0, 17), 1, 50), 4, 224), 7, 1), 8, 171), 9) in
  let c3 = chk(csum_compute(s3, 9), 3, 1025, 0) in
  let c4 = chk_ne(csum_compute(w(c3, 8, 170), 9), 4, 1025, 0) in
  let c5 = chk(csum_compute(reset_io(c4), 4), 5, 1025, 65535) in
  let s6 = w(w(w(w(reset_io(c5), 0, 255), 1, 255), 2, 255), 3, 255) in
  chk(csum_compute(s6, 4), 6, 1025, 0);

// Group B: IGMPv3 8-bit float decode (checks 7..14)
fn run_c7_c14(s:ints) -> ints =
  let c7  = w(s,   7950, decode_float8(0)   == 0     ? 1 : 0) in
  let c8  = w(c7,  7951, decode_float8(100) == 100   ? 1 : 0) in
  let c9  = w(c8,  7952, decode_float8(127) == 127   ? 1 : 0) in
  let c10 = w(c9,  7953, decode_float8(128) == 128   ? 1 : 0) in
  let c11 = w(c10, 7954, decode_float8(129) == 136   ? 1 : 0) in
  let c12 = w(c11, 7955, decode_float8(255) == 31744 ? 1 : 0) in
  let c13 = w(c12, 7956, decode_float8(125) == 125   ? 1 : 0) in
  w(c13, 7957, decode_float8(144) == 256 ? 1 : 0);

// Group C1: IGMPv3 Query checks (15..24)
fn run_c15_c24(s:ints) -> ints =
  let c15 = chk(validate_igmpv3(build_igmp_gen_query(s), 12), 15, 1024, 0) in
  let c16 = chk(validate_igmpv3(build_igmp_grp_query(c15), 12), 16, 1024, 0) in
  let c17 = chk(validate_igmpv3(build_igmp_gs_query(c16), 20), 17, 1024, 0) in
  let c18 = chk(validate_igmpv3(csum_stamp(w(reset_io(c17), 0, 17), 8), 8), 18, 1024, 4) in
  let s19 = build_igmp_gen_query(c18) in
  let c19 = chk(validate_igmpv3(w(s19, 3, r(s19, 3) ^ 1), 12), 19, 1024, 3) in
  let c20 = chk(validate_igmpv3(csum_stamp(w(build_igmp_gen_query(c19), 8, 16), 12), 12), 20, 1024, 6) in
  let c21 = chk(validate_igmpv3(csum_stamp(w(w(build_igmp_gen_query(c20), 4, 10), 7, 1), 12), 12), 21, 1024, 5) in
  let c22 = chk(validate_igmpv3(csum_stamp(build_igmp_gs_query(c21), 16), 16), 22, 1024, 8) in
  let c23 = chk(validate_igmpv3(csum_stamp(w(build_igmp_gen_query(c22), 12, 99), 13), 13), 23, 1024, 8) in
  chk(validate_igmpv3(csum_stamp(w16(build_igmp_gen_query(c23), 10, 65), 12), 12), 24, 1024, 7);

// Group C2: IGMPv3 Report & legacy type checks (25..28)
fn run_c25_c28(s:ints) -> ints =
  let a = validate_igmpv3(csum_stamp(w(reset_io(s), 0, 18), 8), 8) in
  let e1 = r(a, 1024) in
  let b = validate_igmpv3(csum_stamp(w(a, 0, 22), 8), 8) in
  let e2 = r(b, 1024) in
  let c = validate_igmpv3(csum_stamp(w(b, 0, 23), 8), 8) in
  let e3 = r(c, 1024) in
  let c25 = w(c, 7968, (e1 == 2 && e2 == 2 && e3 == 2) ? 1 : 0) in
  let c26 = chk(validate_igmpv3(build_igmp_report(c25), 32), 26, 1024, 0) in
  let c27 = chk(validate_igmpv3(csum_stamp(w(build_igmp_report(c26), 1, 1), 32), 32), 27, 1024, 9) in
  let d1 = validate_igmpv3(csum_stamp(w(build_igmp_report(c27), 8, 7), 32), 32) in
  let f1 = r(d1, 1024) in
  let d2 = validate_igmpv3(csum_stamp(w(build_igmp_report(d1), 9, 65), 32), 32) in
  let f2 = r(d2, 1024) in
  w(d2, 7971, (f1 == 13 && f2 == 14) ? 1 : 0);

// Group D: MLDv2 16-bit float decode (checks 29..32)
fn run_c29_c32(s:ints) -> ints =
  let c29 = w(s,   7972, decode_float16(0)     == 0       ? 1 : 0) in
  let c30 = w(c29, 7973, decode_float16(10000) == 10000   ? 1 : 0) in
  let c31 = w(c30, 7974, decode_float16(32768) == 32768   ? 1 : 0) in
  w(c31, 7975, decode_float16(65535) == 8387584 ? 1 : 0);

// Group E: MLDv2 Query & Report checks (33..42)
fn run_c33_c42(s:ints) -> ints =
  let c33 = chk(validate_mldv2(build_mld_gen_query(s), 28), 33, 1024, 0) in
  let c34 = chk(validate_mldv2(build_mld_gs_query(c33), 44), 34, 1024, 0) in
  let c35 = chk(validate_mldv2(build_mld_gen_query(c34), 24), 35, 1024, 24) in
  let d1 = validate_mldv2(w(build_mld_gen_query(c35), 1, 1), 28) in
  let e1 = r(d1, 1024) in
  let d2 = validate_mldv2(w(build_mld_gen_query(d1), 6, 1), 28) in
  let e2 = r(d2, 1024) in
  let c36 = w(d2, 7979, (e1 == 23 && e2 == 25) ? 1 : 0) in
  let c37 = chk(validate_mldv2(w(build_mld_gen_query(c36), 24, 32), 28), 37, 1024, 27) in
  let c38 = chk(validate_mldv2(w(w(w(build_mld_gen_query(c37), 8, 32), 9, 1), 23, 1), 28), 38, 1024, 26) in
  let c39 = chk(validate_mldv2(w16(build_mld_gs_query(c38), 26, 2), 44), 39, 1024, 29) in
  let l1 = validate_mldv2(w(reset_io(c39), 0, 131), 24) in
  let g1 = r(l1, 1024) in
  let l2 = validate_mldv2(w(l1, 0, 132), 24) in
  let g2 = r(l2, 1024) in
  let c40 = w(l2, 7983, (g1 == 22 && g2 == 22) ? 1 : 0) in
  let c41 = chk(validate_mldv2(build_mld_report(c40), 68), 41, 1024, 0) in
  let m1 = validate_mldv2(w(build_mld_report(c41), 9, 33), 68) in
  let h1 = r(m1, 1024) in
  let m2 = validate_mldv2(w(build_mld_report(m1), 12, 32), 68) in
  let h2 = r(m2, 1024) in
  w(m2, 7985, (h1 == 34 && h2 == 36) ? 1 : 0);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985]
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1229409616);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_c33_c42(run_c29_c32(run_c25_c28(run_c15_c24(run_c7_c14(run_c1_c6(zero_range(s, 7936, 50))))))), 0));
