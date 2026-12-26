// Nintendo Wii U .rpx/.rpl ELF32-BE PowerPC Header & Section Bounds Validator Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts.
//
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..1023]    : bounded input buffer (52B ELF32-BE CafeOS header + optional shdrs)
//   s[7000..7015] : parsed state
//     7000=err (0=OK, 1=trunc, 2=bad_magic, 3=bad_class, 4=bad_endian,
//               5=bad_eiver, 6=bad_osabi, 7=bad_abiver, 8=bad_pad,
//               9=bad_type, 10=bad_machine, 11=bad_ever, 12=bad_ehsize,
//               13=bad_shentsize, 14=bad_shoff, 15=bad_shnum, 16=bad_shstrndx,
//               17=sh_oob)
//     7001=e_type, 7002=e_machine, 7003=e_shoff, 7004=e_shnum,
//     7005=e_shentsize, 7006=e_shstrndx, 7007=sh_end, 7008=buf_len,
//     7009=pad_ok, 7010=shoff_hi_bad
//   s[7936..7943] : (overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x52505831)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn be16(s:ints, i:int) -> int = (u8(s, i) << 8) | u8(s, i + 1);
fn be32_pos(s:ints, i:int) -> int =
  ((u8(s, i) & 127) << 24) | (u8(s, i + 1) << 16) | (u8(s, i + 2) << 8) | u8(s, i + 3);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn mk_rpx(s0:ints, shoff:int, shnum:int, shstrndx:int) -> ints =
  let s1 = zero_range(s0, 0, 64) in
  // 0x00..0x03: \x7FELF
  let s2 = w(w(w(w(s1, 0, 127), 1, 69), 2, 76), 3, 70) in
  // 0x04..0x08: class=1, data=2, ver=1, osabi=0xCA(202), abiver=0xFE(254)
  let s3 = w(w(w(w(s2, 4, 1), 5, 2), 6, 1), 7, 202) in
  let s4 = w(s3, 8, 254) in
  // 0x10..0x17: e_type=0xFE01, e_machine=0x0014, e_version=1
  let s5 = w(w(w(w(s4, 16, 254), 17, 1), 18, 0), 19, 20) in
  let s6 = w(s5, 23, 1) in
  // 0x20..0x23: BE32 e_shoff (positive)
  let s7 = w(w(w(w(s6, 32, (shoff >> 24) & 127), 33, (shoff >> 16) & 255), 34, (shoff >> 8) & 255), 35, shoff & 255) in
  // 0x28..0x29: e_ehsize=52
  let s8 = w(w(s7, 40, 0), 41, 52) in
  // 0x2E..0x33: e_shentsize=40, e_shnum, e_shstrndx
  let s9 = w(w(s8, 46, 0), 47, 40) in
  let s10 = w(w(s9, 48, (shnum >> 8) & 255), 49, shnum & 255) in
  w(w(s10, 50, (shstrndx >> 8) & 255), 51, shstrndx & 255);

fn pad_step(s:ints, i:int, _d:int) -> ints =
  let cur_ok = r(s, 7009) in
  let v = u8(s, 9 + i) in
  w(s, 7009, (cur_ok == 1 && v == 0) ? 1 : 0);

fn parse_rpx(s_in:ints, buf_len:int) -> ints =
  let s0 = zero_range(s_in, 7000, 16) in
  let s1 = w(w(s0, 7008, buf_len), 7009, 1) in
  let trunc = buf_len < 52 ? 1 : 0 in
  let mag_ok = (u8(s1, 0) == 127 && u8(s1, 1) == 69 && u8(s1, 2) == 76 && u8(s1, 3) == 70) ? 1 : 0 in
  let ei_class = u8(s1, 4) in
  let ei_data = u8(s1, 5) in
  let ei_ver = u8(s1, 6) in
  let ei_osabi = u8(s1, 7) in
  let ei_abiver = u8(s1, 8) in
  let s2 = iterate(pad_step, 7, s1, 0) in
  let pad_ok = r(s2, 7009) in
  let e_type = be16(s2, 16) in
  let e_mach = be16(s2, 18) in
  let e_ver_hi = u8(s2, 20) in
  let e_ver = be32_pos(s2, 20) in
  let shoff_hi_bad = (u8(s2, 32) & 128) != 0 ? 1 : 0 in
  let e_shoff = be32_pos(s2, 32) in
  let e_ehsize = be16(s2, 40) in
  let e_shent = be16(s2, 46) in
  let e_shnum = be16(s2, 48) in
  let e_shstr = be16(s2, 50) in
  let sh_fits = (shoff_hi_bad == 0 && e_shoff >= 52 && e_shoff <= buf_len && e_shnum <= ((buf_len - e_shoff) / 40)) ? 1 : 0 in
  let sh_end = sh_fits == 1 ? (e_shoff + e_shnum * 40) : 0 in
  let err = trunc == 1 ? 1 :
    mag_ok == 0 ? 2 :
    ei_class != 1 ? 3 :
    ei_data != 2 ? 4 :
    ei_ver != 1 ? 5 :
    ei_osabi != 202 ? 6 :
    ei_abiver != 254 ? 7 :
    pad_ok == 0 ? 8 :
    e_type != 65025 ? 9 :
    e_mach != 20 ? 10 :
    (e_ver_hi != 0 || e_ver != 1) ? 11 :
    e_ehsize != 52 ? 12 :
    e_shent != 40 ? 13 :
    (shoff_hi_bad == 1 || e_shoff < 52) ? 14 :
    e_shnum == 0 ? 15 :
    e_shstr >= e_shnum ? 16 :
    sh_fits == 0 ? 17 : 0 in
  let s3 = w(w(w(s2, 7001, e_type), 7002, e_mach), 7003, e_shoff) in
  let s4 = w(w(w(s3, 7004, e_shnum), 7005, e_shent), 7006, e_shstr) in
  let s5 = w(w(s4, 7007, sh_end), 7010, shoff_hi_bad) in
  w(s5, 7000, err);

fn rec_chk(s:ints, idx:int, ok:int) -> ints =
  w(s, 7944 + idx, ok != 0 ? 1 : 0);

fn chk_err(s:ints, idx:int, want:int) -> ints =
  rec_chk(s, idx, r(s, 7000) == want ? 1 : 0);

fn run_t1(s_in:ints) -> ints =
  let z0 = zero_range(s_in, 7936, 64) in
  // 0..1: valid minimal RPX header (shoff=52, shnum=1, shstrndx=0, buf_len=92)
  let a0 = chk_err(parse_rpx(mk_rpx(z0, 52, 1, 0), 92), 0, 0) in
  let k1 = (r(a0, 7001) == 65025 && r(a0, 7002) == 20 && r(a0, 7003) == 52 && r(a0, 7007) == 92) ? 1 : 0 in
  let a1 = rec_chk(a0, 1, k1) in
  // 2..3: valid multi-section RPX (shoff=64, shnum=8, shstrndx=7, buf_len=384)
  let a2 = chk_err(parse_rpx(mk_rpx(a1, 64, 8, 7), 384), 2, 0) in
  let k3 = (r(a2, 7004) == 8 && r(a2, 7005) == 40 && r(a2, 7006) == 7 && r(a2, 7007) == 384) ? 1 : 0 in
  let a3 = rec_chk(a2, 3, k3) in
  // 4: extra trailing bytes after section table allowed (buf_len=4096)
  let a4 = chk_err(parse_rpx(mk_rpx(a3, 128, 12, 3), 4096), 4, 0) in
  // 5: larger shoff (shoff=256, shnum=16, shstrndx=15, buf_len=896)
  let a5 = chk_err(parse_rpx(mk_rpx(a4, 256, 16, 15), 896), 5, 0) in
  // 6..8: truncated header (< 52B)
  let a6 = chk_err(parse_rpx(mk_rpx(a5, 52, 1, 0), 0), 6, 1) in
  let a7 = chk_err(parse_rpx(mk_rpx(a6, 52, 1, 0), 4), 7, 1) in
  chk_err(parse_rpx(mk_rpx(a7, 52, 1, 0), 51), 8, 1);

fn run_t2(b0:ints) -> ints =
  // 9..12: bad magic
  let b1 = chk_err(parse_rpx(w(mk_rpx(b0, 52, 1, 0), 0, 126), 92), 9, 2) in
  let b2 = chk_err(parse_rpx(w(mk_rpx(b1, 52, 1, 0), 1, 65), 92), 10, 2) in
  let b3 = chk_err(parse_rpx(w(mk_rpx(b2, 52, 1, 0), 2, 65), 92), 11, 2) in
  let b4 = chk_err(parse_rpx(w(mk_rpx(b3, 52, 1, 0), 3, 65), 92), 12, 2) in
  // 13..14: bad ei_class (0, 2=ELF64)
  let b5 = chk_err(parse_rpx(w(mk_rpx(b4, 52, 1, 0), 4, 0), 92), 13, 3) in
  let b6 = chk_err(parse_rpx(w(mk_rpx(b5, 52, 1, 0), 4, 2), 92), 14, 3) in
  // 15..16: bad ei_data (0, 1=LE)
  let b7 = chk_err(parse_rpx(w(mk_rpx(b6, 52, 1, 0), 5, 0), 92), 15, 4) in
  let b8 = chk_err(parse_rpx(w(mk_rpx(b7, 52, 1, 0), 5, 1), 92), 16, 4) in
  // 17..18: bad ei_version (0, 2)
  let b9 = chk_err(parse_rpx(w(mk_rpx(b8, 52, 1, 0), 6, 0), 92), 17, 5) in
  chk_err(parse_rpx(w(mk_rpx(b9, 52, 1, 0), 6, 2), 92), 18, 5);

fn run_t3(c0:ints) -> ints =
  // 19..20: bad ei_osabi (0=SysV, 201)
  let c1 = chk_err(parse_rpx(w(mk_rpx(c0, 52, 1, 0), 7, 0), 92), 19, 6) in
  let c2 = chk_err(parse_rpx(w(mk_rpx(c1, 52, 1, 0), 7, 201), 92), 20, 6) in
  // 21..22: bad ei_abiversion (0, 255)
  let c3 = chk_err(parse_rpx(w(mk_rpx(c2, 52, 1, 0), 8, 0), 92), 21, 7) in
  let c4 = chk_err(parse_rpx(w(mk_rpx(c3, 52, 1, 0), 8, 255), 92), 22, 7) in
  // 23..25: non-zero EI_PAD (offset 9, 12, 15)
  let c5 = chk_err(parse_rpx(w(mk_rpx(c4, 52, 1, 0), 9, 1), 92), 23, 8) in
  let c6 = chk_err(parse_rpx(w(mk_rpx(c5, 52, 1, 0), 12, 255), 92), 24, 8) in
  let c7 = chk_err(parse_rpx(w(mk_rpx(c6, 52, 1, 0), 15, 1), 92), 25, 8) in
  // 26..28: bad e_type (0x0002=ET_EXEC, 0xFE00, 0xFE02)
  let c8 = chk_err(parse_rpx(w(w(mk_rpx(c7, 52, 1, 0), 16, 0), 17, 2), 92), 26, 9) in
  let c9 = chk_err(parse_rpx(w(mk_rpx(c8, 52, 1, 0), 17, 0), 92), 27, 9) in
  chk_err(parse_rpx(w(mk_rpx(c9, 52, 1, 0), 17, 2), 92), 28, 9);

fn run_t4(d0:ints) -> ints =
  // 29..31: bad e_machine (0x0003=x86, 0x0015=PPC64, 0x0028=ARM)
  let d1 = chk_err(parse_rpx(w(mk_rpx(d0, 52, 1, 0), 19, 3), 92), 29, 10) in
  let d2 = chk_err(parse_rpx(w(mk_rpx(d1, 52, 1, 0), 19, 21), 92), 30, 10) in
  let d3 = chk_err(parse_rpx(w(mk_rpx(d2, 52, 1, 0), 19, 40), 92), 31, 10) in
  // 32..33: bad e_version (0, bit-31 set)
  let d4 = chk_err(parse_rpx(w(mk_rpx(d3, 52, 1, 0), 23, 0), 92), 32, 11) in
  let d5 = chk_err(parse_rpx(w(mk_rpx(d4, 52, 1, 0), 20, 128), 92), 33, 11) in
  // 34..35: bad e_ehsize (51, 64)
  let d6 = chk_err(parse_rpx(w(mk_rpx(d5, 52, 1, 0), 41, 51), 92), 34, 12) in
  let d7 = chk_err(parse_rpx(w(mk_rpx(d6, 52, 1, 0), 41, 64), 92), 35, 12) in
  // 36..37: bad e_shentsize (39, 64)
  let d8 = chk_err(parse_rpx(w(mk_rpx(d7, 52, 1, 0), 47, 39), 92), 36, 13) in
  chk_err(parse_rpx(w(mk_rpx(d8, 52, 1, 0), 47, 64), 92), 37, 13);

fn run_t5(e0:ints) -> ints =
  // 38..39: bad e_shoff (0, bit-31 set)
  let e1 = chk_err(parse_rpx(mk_rpx(e0, 0, 1, 0), 92), 38, 14) in
  let e2 = chk_err(parse_rpx(w(mk_rpx(e1, 52, 1, 0), 32, 128), 92), 39, 14) in
  // 40: e_shnum == 0
  let e3 = chk_err(parse_rpx(mk_rpx(e2, 52, 0, 0), 92), 40, 15) in
  // 41: e_shstrndx >= e_shnum
  let e4 = chk_err(parse_rpx(mk_rpx(e3, 52, 4, 4), 256), 41, 16) in
  // 42..43: section table OOB (by 1 byte, and e_shoff > buf_len)
  let e5 = chk_err(parse_rpx(mk_rpx(e4, 52, 2, 0), 131), 42, 17) in
  chk_err(parse_rpx(mk_rpx(e5, 200, 1, 0), 100), 43, 17);

fn sum_step(s:ints, i:int, _d:int) -> ints =
  let passed = r(s, 7937) in
  let last_fail = r(s, 7939) in
  let ok = r(s, 7944 + i) in
  let s1 = w(s, 7937, passed + (ok == 1 ? 1 : 0)) in
  w(s1, 7939, ok == 1 ? last_fail : i);

fn finalize_sum(s:ints) -> ints =
  let passed = r(s, 7937) in
  let s1 = w(s, 7936, passed == 44 ? 1 : 0) in
  let s2 = w(s1, 7938, 44) in
  let s3 = w(s2, 7940, passed == 44 ? 1 : 0) in
  let s4 = w(s3, 7941, passed == 44 ? 1 : 0) in
  let s5 = w(s4, 7942, 1) in
  w(s5, 7943, 1380997169);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_t5(run_t4(run_t3(run_t2(run_t1(s))))), 0));
