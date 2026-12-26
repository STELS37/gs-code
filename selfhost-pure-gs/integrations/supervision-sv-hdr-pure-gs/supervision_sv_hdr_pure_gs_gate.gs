// Watara Supervision .sv 65C02 Cartridge ROM Vector Table & Bank Size Validator Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts, no reserved keyword 'record'.
//
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..1023]    : bounded input buffer (16B Supervision ROM trailer/vector descriptor)
//   s[7000..7015] : parsed state
//     7000=err (0=OK, 1=trunc, 2=bad_rom_size, 3=bad_bank_count, 4=bad_mapper_flags,
//               5=nmi_zero_ff, 6=nmi_oob, 7=reset_zero_ff, 8=reset_oob,
//               9=irq_zero_ff, 10=irq_oob)
//     7001=rom_size_kb, 7002=bank_count, 7003=expected_banks, 7004=mapper_flags,
//     7005=nmi_vec, 7006=reset_vec, 7007=irq_vec, 7008=buf_len,
//     7009=size_ok, 7010=bank_ok, 7011=flags_ok, 7012=vec_ok,
//     7013=all_vec_hi, 7014=reserved, 7015=reserved
//   s[7936..7943] : (overall_ok, passed, total=44, last_fail, hdr_ok, vec_ok, abi_ver=1, magic=0x53563031)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn le16(s:ints, i:int) -> int = u8(s, i) | (u8(s, i + 1) << 8);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn write_le16(s:ints, pos:int, val:int) -> ints =
  let s1 = w(s, pos, val & 255) in
  w(s1, pos + 1, (val >> 8) & 255);

fn parse_sv(s_in:ints, buf_len:int) -> ints =
  let s0 = zero_range(s_in, 7000, 16) in
  let trunc = buf_len < 16 ? 1 : 0 in
  let sz = le16(s0, 0) in
  let banks = le16(s0, 2) in
  let mflags = le16(s0, 4) in
  let nmi = le16(s0, 10) in
  let rst = le16(s0, 12) in
  let irq = le16(s0, 14) in
  let size_ok = (sz == 32 || sz == 64 || sz == 128 || sz == 256 || sz == 512) ? 1 : 0 in
  let exp_banks = size_ok == 1 ? (sz / 16) : 0 in
  let bank_ok = (size_ok == 1 && banks == exp_banks) ? 1 : 0 in
  let flags_ok = (mflags & 65520) == 0 ? 1 : 0 in
  let nmi_zf = (nmi == 0 || nmi == 65535) ? 1 : 0 in
  let nmi_oob = nmi < 32768 ? 1 : 0 in
  let rst_zf = (rst == 0 || rst == 65535) ? 1 : 0 in
  let rst_oob = rst < 32768 ? 1 : 0 in
  let irq_zf = (irq == 0 || irq == 65535) ? 1 : 0 in
  let irq_oob = irq < 32768 ? 1 : 0 in
  let vec_ok = (nmi_zf == 0 && nmi_oob == 0 && rst_zf == 0 && rst_oob == 0 && irq_zf == 0 && irq_oob == 0) ? 1 : 0 in
  let err = trunc == 1 ? 1 :
    size_ok == 0 ? 2 :
    bank_ok == 0 ? 3 :
    flags_ok == 0 ? 4 :
    nmi_zf == 1 ? 5 :
    nmi_oob == 1 ? 6 :
    rst_zf == 1 ? 7 :
    rst_oob == 1 ? 8 :
    irq_zf == 1 ? 9 :
    irq_oob == 1 ? 10 : 0 in
  let s1 = w(w(w(w(s0, 7000, err), 7001, sz), 7002, banks), 7003, exp_banks) in
  let s2 = w(w(w(w(s1, 7004, mflags), 7005, nmi), 7006, rst), 7007, irq) in
  let s3 = w(w(w(w(s2, 7008, buf_len), 7009, size_ok), 7010, bank_ok), 7011, flags_ok) in
  w(w(s3, 7012, vec_ok), 7013, (nmi >= 32768 && rst >= 32768 && irq >= 32768) ? 1 : 0);

fn mk_sv(s0:ints, sz:int, banks:int, mflags:int, nmi:int, rst:int, irq:int) -> ints =
  let s1 = zero_range(s0, 0, 16) in
  let s2 = write_le16(s1, 0, sz) in
  let s3 = write_le16(s2, 2, banks) in
  let s4 = write_le16(s3, 4, mflags) in
  let s5 = write_le16(s4, 10, nmi) in
  let s6 = write_le16(s5, 12, rst) in
  write_le16(s6, 14, irq);

fn rec_chk(s:ints, idx:int, ok:int) -> ints =
  let p = r(s, 7937) in
  let lf = r(s, 7939) in
  let s1 = w(s, 7944 + idx, ok) in
  let s2 = w(s1, 7937, ok == 1 ? (p + 1) : p) in
  w(s2, 7939, ok == 1 ? lf : (idx + 1));

// Group A (0..9): All 5 valid ROM sizes (32/64/128/256/512 KB) & parsed metadata
fn tests_a(s0:ints) -> ints =
  let s1 = parse_sv(mk_sv(s0, 32, 2, 0, 32768, 49152, 65534), 16) in
  let c0 = r(s1, 7000) == 0 ? 1 : 0 in
  let c1 = r(s1, 7001) == 32 ? 1 : 0 in
  let c2 = r(s1, 7002) == 2 ? 1 : 0 in
  let c3 = r(s1, 7003) == 2 ? 1 : 0 in
  let c4 = r(s1, 7005) == 32768 ? 1 : 0 in
  let c5 = r(s1, 7006) == 49152 ? 1 : 0 in
  let c6 = r(s1, 7007) == 65534 ? 1 : 0 in
  let s2 = parse_sv(mk_sv(s1, 64, 4, 1, 33000, 34000, 35000), 16) in
  let c7 = (r(s2, 7000) == 0 && r(s2, 7003) == 4) ? 1 : 0 in
  let s3 = parse_sv(mk_sv(s2, 128, 8, 15, 40000, 41000, 42000), 32) in
  let c8 = (r(s3, 7000) == 0 && r(s3, 7003) == 8 && r(s3, 7004) == 15) ? 1 : 0 in
  let s4 = parse_sv(mk_sv(s3, 256, 16, 3, 49152, 57344, 61440), 16) in
  let c9 = (r(s4, 7000) == 0 && r(s4, 7003) == 16) ? 1 : 0 in
  let sa = rec_chk(rec_chk(rec_chk(rec_chk(rec_chk(s4, 0, c0), 1, c1), 2, c2), 3, c3), 4, c4) in
  rec_chk(rec_chk(rec_chk(rec_chk(rec_chk(sa, 5, c5), 6, c6), 7, c7), 8, c8), 9, c9);

// Group B (10..19): 512 KB valid, truncation, bad rom_size_kb allowlist
fn tests_b(s0:ints) -> ints =
  let s1 = parse_sv(mk_sv(s0, 512, 32, 0, 32768, 32769, 65534), 16) in
  let c10 = (r(s1, 7000) == 0 && r(s1, 7003) == 32) ? 1 : 0 in
  let s2 = parse_sv(mk_sv(s1, 32, 2, 0, 40000, 40000, 40000), 15) in
  let c11 = r(s2, 7000) == 1 ? 1 : 0 in
  let s3 = parse_sv(mk_sv(s2, 32, 2, 0, 40000, 40000, 40000), 0) in
  let c12 = r(s3, 7000) == 1 ? 1 : 0 in
  // Bad ROM sizes: 0, 16, 48, 96, 192, 1024, 65535
  let s4 = parse_sv(mk_sv(s3, 0, 0, 0, 40000, 40000, 40000), 16) in
  let c13 = r(s4, 7000) == 2 ? 1 : 0 in
  let s5 = parse_sv(mk_sv(s4, 16, 1, 0, 40000, 40000, 40000), 16) in
  let c14 = r(s5, 7000) == 2 ? 1 : 0 in
  let s6 = parse_sv(mk_sv(s5, 48, 3, 0, 40000, 40000, 40000), 16) in
  let c15 = r(s6, 7000) == 2 ? 1 : 0 in
  let s7 = parse_sv(mk_sv(s6, 96, 6, 0, 40000, 40000, 40000), 16) in
  let c16 = r(s7, 7000) == 2 ? 1 : 0 in
  let s8 = parse_sv(mk_sv(s7, 192, 12, 0, 40000, 40000, 40000), 16) in
  let c17 = r(s8, 7000) == 2 ? 1 : 0 in
  let s9 = parse_sv(mk_sv(s8, 1024, 64, 0, 40000, 40000, 40000), 16) in
  let c18 = r(s9, 7000) == 2 ? 1 : 0 in
  let s10 = parse_sv(mk_sv(s9, 65535, 1, 0, 40000, 40000, 40000), 16) in
  let c19 = r(s10, 7000) == 2 ? 1 : 0 in
  let sb = rec_chk(rec_chk(rec_chk(rec_chk(rec_chk(s10, 10, c10), 11, c11), 12, c12), 13, c13), 14, c14) in
  rec_chk(rec_chk(rec_chk(rec_chk(rec_chk(sb, 15, c15), 16, c16), 17, c17), 18, c18), 19, c19);

// Group C (20..29): Mismatched bank_count & reserved mapper_flags
fn tests_c(s0:ints) -> ints =
  let s1 = parse_sv(mk_sv(s0, 32, 0, 0, 40000, 40000, 40000), 16) in
  let c20 = r(s1, 7000) == 3 ? 1 : 0 in
  let s2 = parse_sv(mk_sv(s1, 32, 1, 0, 40000, 40000, 40000), 16) in
  let c21 = r(s2, 7000) == 3 ? 1 : 0 in
  let s3 = parse_sv(mk_sv(s2, 64, 8, 0, 40000, 40000, 40000), 16) in
  let c22 = r(s3, 7000) == 3 ? 1 : 0 in
  let s4 = parse_sv(mk_sv(s3, 128, 7, 0, 40000, 40000, 40000), 16) in
  let c23 = r(s4, 7000) == 3 ? 1 : 0 in
  let s5 = parse_sv(mk_sv(s4, 512, 31, 0, 40000, 40000, 40000), 16) in
  let c24 = r(s5, 7000) == 3 ? 1 : 0 in
  // Reserved mapper_flags bits (0x0010, 0x0080, 0x0100, 0x8000, 0xFFFF)
  let s6 = parse_sv(mk_sv(s5, 32, 2, 16, 40000, 40000, 40000), 16) in
  let c25 = r(s6, 7000) == 4 ? 1 : 0 in
  let s7 = parse_sv(mk_sv(s6, 32, 2, 128, 40000, 40000, 40000), 16) in
  let c26 = r(s7, 7000) == 4 ? 1 : 0 in
  let s8 = parse_sv(mk_sv(s7, 32, 2, 256, 40000, 40000, 40000), 16) in
  let c27 = r(s8, 7000) == 4 ? 1 : 0 in
  let s9 = parse_sv(mk_sv(s8, 32, 2, 32768, 40000, 40000, 40000), 16) in
  let c28 = r(s9, 7000) == 4 ? 1 : 0 in
  let s10 = parse_sv(mk_sv(s9, 32, 2, 65535, 40000, 40000, 40000), 16) in
  let c29 = r(s10, 7000) == 4 ? 1 : 0 in
  let sc = rec_chk(rec_chk(rec_chk(rec_chk(rec_chk(s10, 20, c20), 21, c21), 22, c22), 23, c23), 24, c24) in
  rec_chk(rec_chk(rec_chk(rec_chk(rec_chk(sc, 25, c25), 26, c26), 27, c27), 28, c28), 29, c29);

// Group D (30..37): NMI & RESET vector zero/FF and OOB (<0x8000)
fn tests_d(s0:ints) -> ints =
  let s1 = parse_sv(mk_sv(s0, 32, 2, 0, 0, 40000, 40000), 16) in
  let c30 = r(s1, 7000) == 5 ? 1 : 0 in
  let s2 = parse_sv(mk_sv(s1, 32, 2, 0, 65535, 40000, 40000), 16) in
  let c31 = r(s2, 7000) == 5 ? 1 : 0 in
  let s3 = parse_sv(mk_sv(s2, 32, 2, 0, 32767, 40000, 40000), 16) in
  let c32 = r(s3, 7000) == 6 ? 1 : 0 in
  let s4 = parse_sv(mk_sv(s3, 32, 2, 0, 1, 40000, 40000), 16) in
  let c33 = r(s4, 7000) == 6 ? 1 : 0 in
  let s5 = parse_sv(mk_sv(s4, 32, 2, 0, 40000, 0, 40000), 16) in
  let c34 = r(s5, 7000) == 7 ? 1 : 0 in
  let s6 = parse_sv(mk_sv(s5, 32, 2, 0, 40000, 65535, 40000), 16) in
  let c35 = r(s6, 7000) == 7 ? 1 : 0 in
  let s7 = parse_sv(mk_sv(s6, 32, 2, 0, 40000, 32767, 40000), 16) in
  let c36 = r(s7, 7000) == 8 ? 1 : 0 in
  let s8 = parse_sv(mk_sv(s7, 32, 2, 0, 40000, 16384, 40000), 16) in
  let c37 = r(s8, 7000) == 8 ? 1 : 0 in
  let sd = rec_chk(rec_chk(rec_chk(rec_chk(s8, 30, c30), 31, c31), 32, c32), 33, c33) in
  rec_chk(rec_chk(rec_chk(rec_chk(sd, 34, c34), 35, c35), 36, c36), 37, c37);

// Group E (38..43): IRQ vector zero/FF, OOB, and valid boundary checks
fn tests_e(s0:ints) -> ints =
  let s1 = parse_sv(mk_sv(s0, 32, 2, 0, 40000, 40000, 0), 16) in
  let c38 = r(s1, 7000) == 9 ? 1 : 0 in
  let s2 = parse_sv(mk_sv(s1, 32, 2, 0, 40000, 40000, 65535), 16) in
  let c39 = r(s2, 7000) == 9 ? 1 : 0 in
  let s3 = parse_sv(mk_sv(s2, 32, 2, 0, 40000, 40000, 32767), 16) in
  let c40 = r(s3, 7000) == 10 ? 1 : 0 in
  let s4 = parse_sv(mk_sv(s3, 32, 2, 0, 40000, 40000, 255), 16) in
  let c41 = r(s4, 7000) == 10 ? 1 : 0 in
  // All vectors at minimum valid 0x8000 (32768)
  let s5 = parse_sv(mk_sv(s4, 64, 4, 8, 32768, 32768, 32768), 16) in
  let c42 = (r(s5, 7000) == 0 && r(s5, 7012) == 1 && r(s5, 7013) == 1) ? 1 : 0 in
  // All vectors at maximum valid 0xFFFE (65534)
  let s6 = parse_sv(mk_sv(s5, 128, 8, 0, 65534, 65534, 65534), 16) in
  let c43 = (r(s6, 7000) == 0 && r(s6, 7012) == 1 && r(s6, 7007) == 65534) ? 1 : 0 in
  let se = rec_chk(rec_chk(rec_chk(s6, 38, c38), 39, c39), 40, c40) in
  rec_chk(rec_chk(rec_chk(se, 41, c41), 42, c42), 43, c43);

fn main(s_in:ints) -> ints =
  let s0 = zero_range(s_in, 7936, 56) in
  let s1 = tests_a(s0) in
  let s2 = tests_b(s1) in
  let s3 = tests_c(s2) in
  let s4 = tests_d(s3) in
  let s5 = tests_e(s4) in
  let passed = r(s5, 7937) in
  let overall = passed == 44 ? 1 : 0 in
  let s6 = w(w(w(s5, 7936, overall), 7938, 44), 7940, 1) in
  w(w(w(s6, 7941, 1), 7942, 1), 7943, 1398157361);
