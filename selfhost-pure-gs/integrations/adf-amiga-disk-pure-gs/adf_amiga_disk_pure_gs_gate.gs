// Amiga ADF (OFS/FFS) Floppy Bootblock Header, Geometry & Checksum Validator Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts (ones-complement 32-bit checksum uses 16-bit hi/lo split).
//
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..1023]    : input Amiga ADF bootblock wire bytes (1024 B)
//   s[1024..1039] : parsed state
//     1024=err, 1025=flags, 1026=is_ffs, 1027=is_intl, 1028=is_dircache,
//     1029=rootblock_sector, 1030=disk_type (0=DD,1=HD),
//     1031=sectors_per_track (11/22), 1032=heads (2), 1033=cylinders (80),
//     1034=total_sectors (1760/3520), 1035=calc_ck_hi16, 1036=calc_ck_lo16,
//     1037=hdr_ck_hi16, 1038=hdr_ck_lo16, 1039=in_len
//   s[7936..7943] : (overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x41444631)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn rbu16(s:ints, o:int) -> int = u8(s, o) * 256 + u8(s, o + 1);
fn rbu32_hi(s:ints, o:int) -> int = u8(s, o);
fn rbu32_pos(s:ints, o:int) -> int =
  u8(s, o) * 16777216 + u8(s, o + 1) * 65536 + u8(s, o + 2) * 256 + u8(s, o + 3);

fn wb1(s:ints, i:int, v:int) -> ints = w(s, i, v & 255);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a & 255), i + 1, b & 255), i + 2, c & 255), i + 3, d & 255);
fn wbu16(s:ints, i:int, v:int) -> ints =
  w(w(s, i, (v >> 8) & 255), i + 1, v & 255);
fn wbu32(s:ints, i:int, v:int) -> ints =
  w(w(w(w(s, i, (v >> 24) & 255), i + 1, (v >> 16) & 255), i + 2, (v >> 8) & 255), i + 3, v & 255);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

// Ones-complement 32-bit add using safe 16-bit (hi, lo) accumulator in s[1035], s[1036]
fn cksum_add_word(s:ints, hi:int, lo:int) -> ints =
  let lo_sum = r(s, 1036) + (lo & 65535) in
  let lo_carry = lo_sum >> 16 in
  let lo_rem = lo_sum & 65535 in
  let hi_sum = r(s, 1035) + (hi & 65535) + lo_carry in
  let hi_carry = hi_sum >> 16 in
  let hi_rem = hi_sum & 65535 in
  let lo2 = lo_rem + hi_carry in
  let c2 = lo2 >> 16 in
  w(w(s, 1035, (hi_rem + c2) & 65535), 1036, lo2 & 65535);

fn cksum_step(s:ints, idx:int, unused:int) -> ints =
  idx == 1 ? s :
  let o = idx * 4 in
  cksum_add_word(s, rbu16(s, o), rbu16(s, o + 2));

fn compute_cksum(s:ints) -> ints =
  let s1 = w(w(s, 1035, 0), 1036, 0) in
  let s2 = iterate(cksum_step, 256, s1, 0) in
  let inv_hi = 65535 - r(s2, 1035) in
  let inv_lo = 65535 - r(s2, 1036) in
  w(w(s2, 1035, inv_hi), 1036, inv_lo);

fn cksum_step8(s:ints, idx:int, unused:int) -> ints =
  idx == 1 ? s :
  let o = idx * 4 in
  cksum_add_word(s, rbu16(s, o), rbu16(s, o + 2));

fn write_boot_cksum(s:ints) -> ints =
  let s1 = w(w(s, 1035, 0), 1036, 0) in
  let s2 = iterate(cksum_step8, 8, s1, 0) in
  let hi = 65535 - r(s2, 1035) in
  let lo = 65535 - r(s2, 1036) in
  wbu16(wbu16(s2, 4, hi), 6, lo);

fn fail(s:ints, code:int) -> ints = w(s, 1024, code);

// Amiga ADF bootblock validator
// Expects bootblock in s[0..1023], geometry args (in_len, spt, heads, cyls)
fn parse_adf_geom(s:ints, in_len:int, spt:int, heads:int, cyls:int) -> ints =
  let s0 = zero_range(s, 1024, 16) in
  let s1 = w(s0, 1039, in_len) in
  in_len < 1024 ? fail(s1, 1) :
  (u8(s1, 0) != 68 || u8(s1, 1) != 79 || u8(s1, 2) != 83) ? fail(s1, 2) :
  let fl = u8(s1, 3) in
  fl > 7 ? fail(s1, 3) :
  rbu32_hi(s1, 8) >= 128 ? fail(s1, 4) :
  let rb = rbu32_pos(s1, 8) in
  (rb != 880 && rb != 1760) ? fail(s1, 5) :
  let is_hd = (rb == 1760) ? 1 : 0 in
  let exp_spt = is_hd == 1 ? 22 : 11 in
  spt != exp_spt ? fail(s1, 6) :
  heads != 2 ? fail(s1, 7) :
  cyls != 80 ? fail(s1, 8) :
  let s2 = compute_cksum(s1) in
  let hdr_hi = rbu16(s2, 4) in
  let hdr_lo = rbu16(s2, 6) in
  let s3 = w(w(s2, 1037, hdr_hi), 1038, hdr_lo) in
  (hdr_hi != r(s3, 1035) || hdr_lo != r(s3, 1036)) ? fail(s3, 9) :
  let s4 = w(s3, 1024, 0) in
  let s5 = w(s4, 1025, fl) in
  let s6 = w(s5, 1026, fl & 1) in
  let s7 = w(s6, 1027, (fl >> 1) & 1) in
  let s8 = w(s7, 1028, (fl >> 2) & 1) in
  let s9 = w(s8, 1029, rb) in
  let s10 = w(s9, 1030, is_hd) in
  let s11 = w(s10, 1031, spt) in
  let s12 = w(s11, 1032, heads) in
  let s13 = w(s12, 1033, cyls) in
  w(s13, 1034, spt * heads * cyls);

// Helper to construct a clean valid Amiga bootblock in s[0..1023]
fn mk_adf(s:ints, fl:int, rb:int, with_cksum:int) -> ints =
  let s0 = zero_range(s, 0, 32) in
  let s1 = wb4(s0, 0, 68, 79, 83, fl) in
  let s2 = wbu32(s1, 8, rb) in
  with_cksum == 1 ? write_boot_cksum(s2) : s2;

// Record test check result into s[7944 + idx]
fn rec_chk(s:ints, idx:int, ok:int) -> ints =
  w(s, 7944 + idx, ok != 0 ? 1 : 0);

fn check_err(s:ints, idx:int, want:int) -> ints =
  rec_chk(s, idx, r(s, 1024) == want ? 1 : 0);

fn run_t1a(s_in:ints) -> ints =
  let z0 = zero_range(s_in, 7936, 64) in
  let z1 = zero_range(z0, 1024, 16) in
  let a0 = zero_range(z1, 0, 1024) in
  let a1 = check_err(parse_adf_geom(mk_adf(a0, 0, 880, 1), 1024, 11, 2, 80), 0, 0) in
  let a2 = rec_chk(a1, 1, (r(a1, 1025) == 0 && r(a1, 1026) == 0 && r(a1, 1027) == 0 && r(a1, 1028) == 0) ? 1 : 0) in
  let a3 = check_err(parse_adf_geom(mk_adf(a2, 1, 880, 1), 1024, 11, 2, 80), 2, 0) in
  let a4 = rec_chk(a3, 3, (r(a3, 1025) == 1 && r(a3, 1026) == 1 && r(a3, 1027) == 0 && r(a3, 1028) == 0) ? 1 : 0) in
  let a5 = check_err(parse_adf_geom(mk_adf(a4, 2, 880, 1), 1024, 11, 2, 80), 4, 0) in
  let a6 = rec_chk(a5, 5, (r(a5, 1026) == 0 && r(a5, 1027) == 1 && r(a5, 1028) == 0) ? 1 : 0) in
  let a7 = check_err(parse_adf_geom(mk_adf(a6, 3, 880, 1), 1024, 11, 2, 80), 6, 0) in
  let a8 = rec_chk(a7, 7, (r(a7, 1026) == 1 && r(a7, 1027) == 1 && r(a7, 1028) == 0) ? 1 : 0) in
  let a9 = check_err(parse_adf_geom(mk_adf(a8, 4, 880, 1), 1024, 11, 2, 80), 8, 0) in
  rec_chk(a9, 9, (r(a9, 1026) == 0 && r(a9, 1027) == 0 && r(a9, 1028) == 1) ? 1 : 0);

fn run_t1b(a10:ints) -> ints =
  let a11 = check_err(parse_adf_geom(mk_adf(a10, 5, 880, 1), 1024, 11, 2, 80), 10, 0) in
  let a12 = rec_chk(a11, 11, (r(a11, 1026) == 1 && r(a11, 1027) == 0 && r(a11, 1028) == 1) ? 1 : 0) in
  let a13 = check_err(parse_adf_geom(mk_adf(a12, 6, 880, 1), 1024, 11, 2, 80), 12, 0) in
  let a14 = rec_chk(a13, 13, (r(a13, 1026) == 0 && r(a13, 1027) == 1 && r(a13, 1028) == 1) ? 1 : 0) in
  let a15 = check_err(parse_adf_geom(mk_adf(a14, 7, 880, 1), 1024, 11, 2, 80), 14, 0) in
  rec_chk(a15, 15, (r(a15, 1026) == 1 && r(a15, 1027) == 1 && r(a15, 1028) == 1) ? 1 : 0);

fn run_t1c(a16:ints) -> ints =
  let a16p = parse_adf_geom(mk_adf(a16, 7, 880, 1), 1024, 11, 2, 80) in
  let a17 = rec_chk(a16p, 16, (r(a16p, 1029) == 880 && r(a16p, 1030) == 0) ? 1 : 0) in
  let a18 = rec_chk(a17, 17, (r(a17, 1031) == 11 && r(a17, 1032) == 2 && r(a17, 1033) == 80) ? 1 : 0) in
  let a19 = rec_chk(a18, 18, r(a18, 1034) == 1760 ? 1 : 0) in
  let a20 = check_err(parse_adf_geom(mk_adf(a19, 7, 1760, 1), 1024, 22, 2, 80), 19, 0) in
  let a21 = rec_chk(a20, 20, (r(a20, 1029) == 1760 && r(a20, 1030) == 1) ? 1 : 0) in
  rec_chk(a21, 21, (r(a21, 1031) == 22 && r(a21, 1034) == 3520) ? 1 : 0);

fn run_t2(b0:ints) -> ints =
  let b1 = mk_adf(b0, 1, 880, 0) in
  let b2 = wb4(b1, 12, 255, 255, 255, 255) in
  let b3 = wb4(b2, 16, 128, 0, 0, 1) in
  let b4 = wb4(b3, 20, 127, 255, 255, 255) in
  let b5 = wb4(b4, 24, 170, 85, 240, 15) in
  let b6 = write_boot_cksum(b5) in
  let b7 = check_err(parse_adf_geom(b6, 1024, 11, 2, 80), 22, 0) in
  let b8 = rec_chk(b7, 23, (r(b7, 1035) == r(b7, 1037) && r(b7, 1036) == r(b7, 1038)) ? 1 : 0) in
  let b9 = wb1(b8, 24, 171) in
  let b10 = check_err(parse_adf_geom(b9, 1024, 11, 2, 80), 24, 9) in
  let b11 = check_err(parse_adf_geom(mk_adf(b10, 0, 880, 1), 1023, 11, 2, 80), 25, 1) in
  let b12 = check_err(parse_adf_geom(mk_adf(b11, 0, 880, 1), 0, 11, 2, 80), 26, 1) in
  let b13 = wb1(mk_adf(b12, 0, 880, 1), 0, 69) in
  let b14 = check_err(parse_adf_geom(b13, 1024, 11, 2, 80), 27, 2) in
  let b15 = wb1(mk_adf(b14, 0, 880, 1), 1, 80) in
  let b16 = check_err(parse_adf_geom(b15, 1024, 11, 2, 80), 28, 2) in
  let b17 = wb1(mk_adf(b16, 0, 880, 1), 2, 84) in
  let b18 = check_err(parse_adf_geom(b17, 1024, 11, 2, 80), 29, 2) in
  let b19 = wb4(mk_adf(b18, 0, 880, 1), 0, 75, 73, 67, 75) in
  check_err(parse_adf_geom(b19, 1024, 11, 2, 80), 30, 2);

fn run_t3(c0:ints) -> ints =
  let c1 = check_err(parse_adf_geom(mk_adf(c0, 8, 880, 1), 1024, 11, 2, 80), 31, 3) in
  let c2 = check_err(parse_adf_geom(mk_adf(c1, 128, 880, 1), 1024, 11, 2, 80), 32, 3) in
  let c3 = check_err(parse_adf_geom(mk_adf(c2, 255, 880, 1), 1024, 11, 2, 80), 33, 3) in
  let c4 = wb4(mk_adf(c3, 0, 880, 0), 8, 128, 0, 3, 112) in
  let c5 = check_err(parse_adf_geom(write_boot_cksum(c4), 1024, 11, 2, 80), 34, 4) in
  let c6 = wb4(mk_adf(c5, 0, 880, 0), 8, 255, 255, 255, 255) in
  let c7 = check_err(parse_adf_geom(write_boot_cksum(c6), 1024, 11, 2, 80), 35, 4) in
  let c8 = check_err(parse_adf_geom(mk_adf(c7, 0, 879, 1), 1024, 11, 2, 80), 36, 5) in
  let c9 = check_err(parse_adf_geom(mk_adf(c8, 0, 1761, 1), 1024, 22, 2, 80), 37, 5) in
  let c10 = check_err(parse_adf_geom(mk_adf(c9, 0, 880, 1), 1024, 22, 2, 80), 38, 6) in
  let c11 = check_err(parse_adf_geom(mk_adf(c10, 0, 1760, 1), 1024, 11, 2, 80), 39, 6) in
  let c12 = check_err(parse_adf_geom(mk_adf(c11, 0, 880, 1), 1024, 11, 1, 80), 40, 7) in
  let c13 = check_err(parse_adf_geom(mk_adf(c12, 0, 880, 1), 1024, 11, 2, 40), 41, 8) in
  let c14 = mk_adf(c13, 3, 880, 1) in
  let c15 = wb1(c14, 4, (u8(c14, 4) + 1) & 255) in
  let c16 = check_err(parse_adf_geom(c15, 1024, 11, 2, 80), 42, 9) in
  let c17 = mk_adf(c16, 3, 880, 0) in
  let c18 = check_err(parse_adf_geom(c17, 1024, 11, 2, 80), 43, 9) in
  c18;

fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 44 && r(s, 7938) == 44 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1094993457);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_t3(run_t2(run_t1c(run_t1b(run_t1a(s))))), 0));
