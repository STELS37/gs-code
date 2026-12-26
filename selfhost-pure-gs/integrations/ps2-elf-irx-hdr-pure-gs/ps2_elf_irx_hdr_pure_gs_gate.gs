// PlayStation 2 IOP .irx ELF32-LE MIPS Relocatable Header & Section Bounds Validator Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts, no reserved keyword 'record'.
//
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..1023]    : bounded input buffer (52B ELF32-LE PS2 IRX header)
//   s[7000..7015] : parsed state
//     7000=err (0=OK, 1=trunc, 2=bad_magic, 3=bad_class, 4=bad_endian,
//               5=bad_eiver, 6=bad_type, 7=bad_machine, 8=bad_ever,
//               9=bad_ehsize, 10=bad_shentsize, 11=shoff_hi_bit,
//               12=bad_shoff, 13=bad_shnum, 14=bad_shstrndx, 15=sh_oob)
//     7001=e_type, 7002=e_machine, 7003=e_version, 7004=e_shoff,
//     7005=e_ehsize, 7006=e_shentsize, 7007=e_shnum, 7008=e_shstrndx,
//     7009=sh_end, 7010=buf_len, 7011=is_irx2, 7012=e_entry,
//     7013=e_flags, 7014=shoff_hi_bad, 7015=reserved
//   s[7936..7943] : (overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x49525831)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn le16(s:ints, i:int) -> int = u8(s, i) | (u8(s, i + 1) << 8);
fn le32_pos(s:ints, i:int) -> int =
  u8(s, i) | (u8(s, i + 1) << 8) | (u8(s, i + 2) << 16) | ((u8(s, i + 3) & 127) << 24);
fn le32_hi(s:ints, i:int) -> int = (u8(s, i + 3) & 128) != 0 ? 1 : 0;

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn write_le16(s:ints, pos:int, val:int) -> ints =
  let s1 = w(s, pos, val & 255) in
  w(s1, pos + 1, (val >> 8) & 255);

fn write_le32(s:ints, pos:int, val:int) -> ints =
  let s1 = w(s, pos, val & 255) in
  let s2 = w(s1, pos + 1, (val >> 8) & 255) in
  let s3 = w(s2, pos + 2, (val >> 16) & 255) in
  w(s3, pos + 3, (val >> 24) & 127);

fn parse_irx(s_in:ints, buf_len:int) -> ints =
  let s0 = zero_range(s_in, 7000, 16) in
  let trunc = buf_len < 52 ? 1 : 0 in
  let mag_ok = (u8(s0, 0) == 127 && u8(s0, 1) == 69 && u8(s0, 2) == 76 && u8(s0, 3) == 70) ? 1 : 0 in
  let ei_class = u8(s0, 4) in
  let ei_data = u8(s0, 5) in
  let ei_ver = u8(s0, 6) in
  let e_type = le16(s0, 16) in
  let e_mach = le16(s0, 18) in
  let e_ver_hi = le32_hi(s0, 20) in
  let e_ver = le32_pos(s0, 20) in
  let e_entry = le32_pos(s0, 24) in
  let shoff_hi = le32_hi(s0, 32) in
  let e_shoff = le32_pos(s0, 32) in
  let e_flags = le32_pos(s0, 36) in
  let e_ehsize = le16(s0, 40) in
  let e_shent = le16(s0, 46) in
  let e_shnum = le16(s0, 48) in
  let e_shstr = le16(s0, 50) in
  let type_ok = (e_type == 65408 || e_type == 65409) ? 1 : 0 in
  let ever_ok = (e_ver_hi == 0 && e_ver == 1) ? 1 : 0 in
  let sh_fits = (shoff_hi == 0 && e_shoff >= 52 && e_shoff <= buf_len &&
                 e_shnum >= 1 && e_shnum <= ((buf_len - e_shoff) / 40)) ? 1 : 0 in
  let sh_end = sh_fits == 1 ? (e_shoff + e_shnum * 40) : 0 in
  let err = trunc == 1 ? 1 :
    mag_ok == 0 ? 2 :
    ei_class != 1 ? 3 :
    ei_data != 1 ? 4 :
    ei_ver != 1 ? 5 :
    type_ok == 0 ? 6 :
    e_mach != 8 ? 7 :
    ever_ok == 0 ? 8 :
    e_ehsize != 52 ? 9 :
    e_shent != 40 ? 10 :
    shoff_hi == 1 ? 11 :
    e_shoff < 52 ? 12 :
    e_shnum == 0 ? 13 :
    e_shstr >= e_shnum ? 14 :
    sh_fits == 0 ? 15 : 0 in
  let s1 = w(w(w(w(s0, 7000, err), 7001, e_type), 7002, e_mach), 7003, e_ver) in
  let s2 = w(w(w(w(s1, 7004, e_shoff), 7005, e_ehsize), 7006, e_shent), 7007, e_shnum) in
  let s3 = w(w(w(w(s2, 7008, e_shstr), 7009, sh_end), 7010, buf_len), 7011, e_type == 65408 ? 1 : 0) in
  w(w(w(s3, 7012, e_entry), 7013, e_flags), 7014, shoff_hi);

// Build a valid 52-byte PS2 IOP .irx ELF32-LE header
fn mk_irx(s0:ints, e_type:int, shoff:int, shnum:int, shstrndx:int) -> ints =
  let s1 = zero_range(s0, 0, 64) in
  let s2 = w(w(w(w(s1, 0, 127), 1, 69), 2, 76), 3, 70) in
  let s3 = w(w(w(s2, 4, 1), 5, 1), 6, 1) in
  let s4 = write_le16(s3, 16, e_type) in
  let s5 = write_le16(s4, 18, 8) in
  let s6 = write_le32(s5, 20, 1) in
  let s7 = write_le32(s6, 32, shoff) in
  let s8 = write_le16(s7, 40, 52) in
  let s9 = write_le16(s8, 46, 40) in
  let s10 = write_le16(s9, 48, shnum) in
  write_le16(s10, 50, shstrndx);

fn rec_chk(s:ints, idx:int, ok:int) -> ints =
  let p = r(s, 7937) in
  let lf = r(s, 7939) in
  let s1 = w(s, 7944 + idx, ok) in
  let s2 = w(s1, 7937, ok == 1 ? (p + 1) : p) in
  w(s2, 7939, ok == 1 ? lf : (idx + 1));

// Group A (0..9): Valid IRX2 (0xFF80) & IRX1 (0xFF81) headers
fn tests_a(s0:ints) -> ints =
  let s1 = parse_irx(mk_irx(s0, 65408, 52, 3, 2), 172) in
  let c0 = r(s1, 7000) == 0 ? 1 : 0 in
  let c1 = r(s1, 7001) == 65408 ? 1 : 0 in
  let c2 = r(s1, 7011) == 1 ? 1 : 0 in
  let c3 = r(s1, 7002) == 8 ? 1 : 0 in
  let c4 = r(s1, 7004) == 52 ? 1 : 0 in
  let c5 = r(s1, 7007) == 3 ? 1 : 0 in
  let c6 = r(s1, 7008) == 2 ? 1 : 0 in
  let c7 = r(s1, 7009) == 172 ? 1 : 0 in
  // Valid IRX1 (0xFF81) with 1 section & trailing bytes
  let s2 = parse_irx(mk_irx(s1, 65409, 128, 1, 0), 512) in
  let c8 = (r(s2, 7000) == 0 && r(s2, 7011) == 0 && r(s2, 7009) == 168) ? 1 : 0 in
  // Valid IRX2 with e_shnum=10, e_shstrndx=0
  let s3 = parse_irx(mk_irx(s2, 65408, 64, 10, 0), 464) in
  let c9 = (r(s3, 7000) == 0 && r(s3, 7009) == 464) ? 1 : 0 in
  let sa = rec_chk(rec_chk(rec_chk(rec_chk(rec_chk(s3, 0, c0), 1, c1), 2, c2), 3, c3), 4, c4) in
  rec_chk(rec_chk(rec_chk(rec_chk(rec_chk(sa, 5, c5), 6, c6), 7, c7), 8, c8), 9, c9);

// Group B (10..19): Truncation, magic mutations, EI_CLASS/EI_DATA/EI_VERSION
fn tests_b(s0:ints) -> ints =
  let s1 = parse_irx(mk_irx(s0, 65408, 52, 1, 0), 51) in
  let c10 = r(s1, 7000) == 1 ? 1 : 0 in
  let s2 = parse_irx(mk_irx(s1, 65408, 52, 1, 0), 0) in
  let c11 = r(s2, 7000) == 1 ? 1 : 0 in
  // Magic byte mutations
  let s3 = parse_irx(w(mk_irx(s2, 65408, 52, 1, 0), 0, 126), 128) in
  let c12 = r(s3, 7000) == 2 ? 1 : 0 in
  let s4 = parse_irx(w(mk_irx(s3, 65408, 52, 1, 0), 1, 68), 128) in
  let c13 = r(s4, 7000) == 2 ? 1 : 0 in
  let s5 = parse_irx(w(mk_irx(s4, 65408, 52, 1, 0), 2, 77), 128) in
  let c14 = r(s5, 7000) == 2 ? 1 : 0 in
  let s6 = parse_irx(w(mk_irx(s5, 65408, 52, 1, 0), 3, 71), 128) in
  let c15 = r(s6, 7000) == 2 ? 1 : 0 in
  // EI_CLASS != 1 (2 = ELF64, 0 = NONE)
  let s7 = parse_irx(w(mk_irx(s6, 65408, 52, 1, 0), 4, 2), 128) in
  let c16 = r(s7, 7000) == 3 ? 1 : 0 in
  // EI_DATA != 1 (2 = big-endian)
  let s8 = parse_irx(w(mk_irx(s7, 65408, 52, 1, 0), 5, 2), 128) in
  let c17 = r(s8, 7000) == 4 ? 1 : 0 in
  // EI_VERSION != 1 (0 and 2)
  let s9 = parse_irx(w(mk_irx(s8, 65408, 52, 1, 0), 6, 0), 128) in
  let c18 = r(s9, 7000) == 5 ? 1 : 0 in
  let s10 = parse_irx(w(mk_irx(s9, 65408, 52, 1, 0), 6, 2), 128) in
  let c19 = r(s10, 7000) == 5 ? 1 : 0 in
  let sb = rec_chk(rec_chk(rec_chk(rec_chk(rec_chk(s10, 10, c10), 11, c11), 12, c12), 13, c13), 14, c14) in
  rec_chk(rec_chk(rec_chk(rec_chk(rec_chk(sb, 15, c15), 16, c16), 17, c17), 18, c18), 19, c19);

// Group C (20..29): e_type, e_machine, e_version errors
fn tests_c(s0:ints) -> ints =
  // e_type standard ELF types (ET_REL=1, ET_EXEC=2, 0xFF7F, 0xFF82)
  let s1 = parse_irx(write_le16(mk_irx(s0, 65408, 52, 1, 0), 16, 1), 128) in
  let c20 = r(s1, 7000) == 6 ? 1 : 0 in
  let s2 = parse_irx(write_le16(mk_irx(s1, 65408, 52, 1, 0), 16, 2), 128) in
  let c21 = r(s2, 7000) == 6 ? 1 : 0 in
  let s3 = parse_irx(write_le16(mk_irx(s2, 65408, 52, 1, 0), 16, 65407), 128) in
  let c22 = r(s3, 7000) == 6 ? 1 : 0 in
  let s4 = parse_irx(write_le16(mk_irx(s3, 65408, 52, 1, 0), 16, 65410), 128) in
  let c23 = r(s4, 7000) == 6 ? 1 : 0 in
  // e_machine != 8 (PPC=20, x86=3, ARM=40)
  let s5 = parse_irx(write_le16(mk_irx(s4, 65408, 52, 1, 0), 18, 20), 128) in
  let c24 = r(s5, 7000) == 7 ? 1 : 0 in
  let s6 = parse_irx(write_le16(mk_irx(s5, 65408, 52, 1, 0), 18, 3), 128) in
  let c25 = r(s6, 7000) == 7 ? 1 : 0 in
  let s7 = parse_irx(write_le16(mk_irx(s6, 65408, 52, 1, 0), 18, 40), 128) in
  let c26 = r(s7, 7000) == 7 ? 1 : 0 in
  // e_version != 1 (0, 2, bit-31 set)
  let s8 = parse_irx(write_le32(mk_irx(s7, 65408, 52, 1, 0), 20, 0), 128) in
  let c27 = r(s8, 7000) == 8 ? 1 : 0 in
  let s9 = parse_irx(write_le32(mk_irx(s8, 65408, 52, 1, 0), 20, 2), 128) in
  let c28 = r(s9, 7000) == 8 ? 1 : 0 in
  let s10 = parse_irx(w(mk_irx(s9, 65408, 52, 1, 0), 23, 128), 128) in
  let c29 = r(s10, 7000) == 8 ? 1 : 0 in
  let sc = rec_chk(rec_chk(rec_chk(rec_chk(rec_chk(s10, 20, c20), 21, c21), 22, c22), 23, c23), 24, c24) in
  rec_chk(rec_chk(rec_chk(rec_chk(rec_chk(sc, 25, c25), 26, c26), 27, c27), 28, c28), 29, c29);

// Group D (30..37): e_ehsize, e_shentsize, e_shoff bit-31 & <52
fn tests_d(s0:ints) -> ints =
  let s1 = parse_irx(write_le16(mk_irx(s0, 65408, 52, 1, 0), 40, 51), 128) in
  let c30 = r(s1, 7000) == 9 ? 1 : 0 in
  let s2 = parse_irx(write_le16(mk_irx(s1, 65408, 52, 1, 0), 40, 64), 128) in
  let c31 = r(s2, 7000) == 9 ? 1 : 0 in
  let s3 = parse_irx(write_le16(mk_irx(s2, 65408, 52, 1, 0), 46, 39), 128) in
  let c32 = r(s3, 7000) == 10 ? 1 : 0 in
  let s4 = parse_irx(write_le16(mk_irx(s3, 65408, 52, 1, 0), 46, 64), 128) in
  let c33 = r(s4, 7000) == 10 ? 1 : 0 in
  // e_shoff bit-31 set
  let s5 = parse_irx(w(mk_irx(s4, 65408, 52, 1, 0), 35, 128), 128) in
  let c34 = r(s5, 7000) == 11 ? 1 : 0 in
  let s6 = parse_irx(w(mk_irx(s5, 65408, 52, 1, 0), 35, 255), 128) in
  let c35 = r(s6, 7000) == 11 ? 1 : 0 in
  // e_shoff < 52 (0 and 51)
  let s7 = parse_irx(mk_irx(s6, 65408, 0, 1, 0), 128) in
  let c36 = r(s7, 7000) == 12 ? 1 : 0 in
  let s8 = parse_irx(mk_irx(s7, 65408, 51, 1, 0), 128) in
  let c37 = r(s8, 7000) == 12 ? 1 : 0 in
  let sd = rec_chk(rec_chk(rec_chk(rec_chk(s8, 30, c30), 31, c31), 32, c32), 33, c33) in
  rec_chk(rec_chk(rec_chk(rec_chk(sd, 34, c34), 35, c35), 36, c36), 37, c37);

// Group E (38..43): e_shnum, e_shstrndx, section table OOB, exact-fit
fn tests_e(s0:ints) -> ints =
  // e_shnum == 0
  let s1 = parse_irx(mk_irx(s0, 65408, 52, 0, 0), 128) in
  let c38 = r(s1, 7000) == 13 ? 1 : 0 in
  // e_shstrndx >= e_shnum
  let s2 = parse_irx(mk_irx(s1, 65408, 52, 2, 2), 200) in
  let c39 = r(s2, 7000) == 14 ? 1 : 0 in
  let s3 = parse_irx(mk_irx(s2, 65408, 52, 2, 5), 200) in
  let c40 = r(s3, 7000) == 14 ? 1 : 0 in
  // e_shoff > buf_len
  let s4 = parse_irx(mk_irx(s3, 65408, 201, 1, 0), 200) in
  let c41 = r(s4, 7000) == 15 ? 1 : 0 in
  // e_shoff + e_shnum * 40 > buf_len by 1 byte (52 + 80 = 132 > 131)
  let s5 = parse_irx(mk_irx(s4, 65408, 52, 2, 1), 131) in
  let c42 = r(s5, 7000) == 15 ? 1 : 0 in
  // Exact fit (52 + 80 = 132 == 132)
  let s6 = parse_irx(mk_irx(s5, 65408, 52, 2, 1), 132) in
  let c43 = (r(s6, 7000) == 0 && r(s6, 7009) == 132) ? 1 : 0 in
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
  w(w(w(s6, 7941, 1), 7942, 1), 7943, 1230133297);
