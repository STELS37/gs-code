// Minix v1 / v2 / v3 Superblock Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (42 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts (full unsigned 32-bit via (hi16, lo16) pairs).
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..63]      : input Minix superblock wire bytes
//   s[1024..1037] : parser state & outputs
//     1024=err, 1025=version, 1026=magic, 1027=ninodes_lo, 1028=ninodes_hi,
//     1029=nzones_lo, 1030=nzones_hi, 1031=imap_blocks, 1032=zmap_blocks,
//     1033=firstdatazone, 1034=log_zone_size, 1035=state, 1036=blocksize, 1037=in_len
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, geo_ok, abi_ver=1, magic=0x4D4E5833)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) flags (0..41)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers (zero signed i32 bit-31 shifts)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn ru16(s:ints, o:int) -> int = u8(s, o) + u8(s, o + 1) * 256;
fn rlo16(s:ints, o:int) -> int = u8(s, o) + u8(s, o + 1) * 256;
fn rhi16(s:ints, o:int) -> int = u8(s, o + 2) + u8(s, o + 3) * 256;

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wu16(s:ints, i:int, v:int) -> ints =
  w(w(s, i, v & 255), i + 1, (v >> 8) & 255);
fn wu32_lh(s:ints, i:int, hi:int, lo:int) -> ints =
  wu16(wu16(s, i, lo), i + 2, hi);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn u32_is_zero(h:int, l:int) -> int = (h == 0 && l == 0) ? 1 : 0;
fn u32_lt(ah:int, al:int, bh:int, bl:int) -> int =
  (ah < bh || (ah == bh && al < bl)) ? 1 : 0;

// ---------------------------------------------------------------------------
// Minix v1/v2/v3 Superblock Parser & Security Guards
// Error codes:
//   0  = OK
//   1  = truncated superblock (<20 v1 / <24 v2 / <32 v3)
//   2  = invalid magic
//   3  = ninodes == 0
//   4  = nzones == 0
//   5  = imap_blocks < 1 or zmap_blocks < 1
//   6  = log_zone_size > 8
//   7  = max_size == 0
//   8  = invalid firstdatazone (< 2 + imap + zmap, or >= nzones)
//   9  = invalid v1/v2 state (expected 1 or 2)
//   10 = invalid v3 blocksize (expected 1024, 2048, or 4096)
//   11 = 2 + imap_blocks + zmap_blocks overflows u16 (>65535)
// ---------------------------------------------------------------------------
fn __l_fail(s:ints, code:int) -> ints = w(s, 1024, code);

fn __l_check_common(
  s:ints, ver:int, magic:int,
  in_h:int, in_l:int, nz_h:int, nz_l:int,
  imap:int, zmap:int, fdz:int, lzs:int,
  ms_h:int, ms_l:int, st:int, bs:int
) -> ints =
  let s1 = w(w(w(w(w(w(w(w(w(w(w(w(s,
    1025, ver), 1026, magic), 1027, in_l), 1028, in_h),
    1029, nz_l), 1030, nz_h), 1031, imap), 1032, zmap),
    1033, fdz), 1034, lzs), 1035, st), 1036, bs) in
  u32_is_zero(in_h, in_l) == 1 ? __l_fail(s1, 3) :
  u32_is_zero(nz_h, nz_l) == 1 ? __l_fail(s1, 4) :
  (imap < 1 || zmap < 1) ? __l_fail(s1, 5) :
  lzs > 8 ? __l_fail(s1, 6) :
  u32_is_zero(ms_h, ms_l) == 1 ? __l_fail(s1, 7) :
  let meta = 2 + imap + zmap in
  meta > 65535 ? __l_fail(s1, 11) :
  (fdz < meta || u32_lt(0, fdz, nz_h, nz_l) == 0) ? __l_fail(s1, 8) :
  (ver != 3 && st != 1 && st != 2) ? __l_fail(s1, 9) :
  (ver == 3 && bs != 1024 && bs != 2048 && bs != 4096) ? __l_fail(s1, 10) :
  w(s1, 1024, 0);

fn __l_parse_v12(s:ints, in_len:int, ver:int, magic:int) -> ints =
  (ver == 2 && in_len < 24) ? __l_fail(s, 1) :
  let in_l = ru16(s, 0) in
  let nz_l = ver == 1 ? ru16(s, 2) : rlo16(s, 20) in
  let nz_h = ver == 1 ? 0 : rhi16(s, 20) in
  let imap = ru16(s, 4) in
  let zmap = ru16(s, 6) in
  let fdz = ru16(s, 8) in
  let lzs = ru16(s, 10) in
  let ms_l = rlo16(s, 12) in
  let ms_h = rhi16(s, 12) in
  let st = ru16(s, 18) in
  __l_check_common(s, ver, magic, 0, in_l, nz_h, nz_l, imap, zmap, fdz, lzs, ms_h, ms_l, st, 1024);

fn __l_parse_v3(s:ints, in_len:int) -> ints =
  in_len < 32 ? __l_fail(s, 1) :
  let in_l = rlo16(s, 0) in
  let in_h = rhi16(s, 0) in
  let imap = ru16(s, 6) in
  let zmap = ru16(s, 8) in
  let fdz = ru16(s, 10) in
  let lzs = ru16(s, 12) in
  let ms_l = rlo16(s, 16) in
  let ms_h = rhi16(s, 16) in
  let nz_l = rlo16(s, 20) in
  let nz_h = rhi16(s, 20) in
  let bs = ru16(s, 28) in
  __l_check_common(s, 3, 19802, in_h, in_l, nz_h, nz_l, imap, zmap, fdz, lzs, ms_h, ms_l, 0, bs);

fn __l_dispatch(s:ints, in_len:int) -> ints =
  let m16 = ru16(s, 16) in
  // 0x137F=4991 (v1-14), 0x138F=5007 (v1-30), 0x2468=9320 (v2-14), 0x2478=9336 (v2-30)
  (m16 == 4991 || m16 == 5007) ? __l_parse_v12(s, in_len, 1, m16) :
  (m16 == 9320 || m16 == 9336) ? __l_parse_v12(s, in_len, 2, m16) :
  in_len < 26 ? __l_fail(s, 1) :
  ru16(s, 24) == 19802 ? __l_parse_v3(s, in_len) : // 0x4D5A=19802 (v3)
  __l_fail(s, 2);

fn parse_minix_sb(s:ints, in_len:int) -> ints =
  let s0 = w(zero_range(s, 1024, 14), 1037, in_len) in
  in_len < 20 ? __l_fail(s0, 1) : __l_dispatch(s0, in_len);

// ---------------------------------------------------------------------------
// Synthetic Minix superblock builders (strictly linear)
// ---------------------------------------------------------------------------
fn put_v1(s:ints, magic:int, ninodes:int, nzones:int, imap:int, zmap:int, fdz:int, lzs:int, ms_hi:int, ms_lo:int, st:int) -> ints =
  let s0 = zero_range(s, 0, 36) in
  let s1 = wu16(wu16(wu16(wu16(wu16(wu16(s0, 0, ninodes), 2, nzones), 4, imap), 6, zmap), 8, fdz), 10, lzs) in
  wu16(wu16(wu32_lh(s1, 12, ms_hi, ms_lo), 16, magic), 18, st);

fn put_v2(s:ints, magic:int, ninodes:int, nz_hi:int, nz_lo:int, imap:int, zmap:int, fdz:int, lzs:int, ms_hi:int, ms_lo:int, st:int) -> ints =
  wu32_lh(put_v1(s, magic, ninodes, 0, imap, zmap, fdz, lzs, ms_hi, ms_lo, st), 20, nz_hi, nz_lo);

fn put_v3(s:ints, in_hi:int, in_lo:int, nz_hi:int, nz_lo:int, imap:int, zmap:int, fdz:int, lzs:int, ms_hi:int, ms_lo:int, bs:int) -> ints =
  let s0 = zero_range(s, 0, 36) in
  let s1 = wu16(wu16(wu16(wu16(wu32_lh(s0, 0, in_hi, in_lo), 6, imap), 8, zmap), 10, fdz), 12, lzs) in
  wu16(wu16(wu32_lh(wu32_lh(s1, 16, ms_hi, ms_lo), 20, nz_hi, nz_lo), 24, 19802), 28, bs);

fn chk_eq(s:ints, idx:int, slot:int, expected:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == expected ? 1 : 0);

// ---------------------------------------------------------------------------
// Test suite: 42 checks (0..41)
// ---------------------------------------------------------------------------
fn run_h0(s:ints) -> ints =
  // 0: valid v1-14 (0x137F=4991), state=1
  let s0 = chk_eq(parse_minix_sb(put_v1(s, 4991, 256, 1024, 1, 1, 12, 0, 16, 0, 1), 20), 0, 1024, 0) in
  // 1: valid v1-30 (0x138F=5007), state=2 (error state allowed)
  let s1 = chk_eq(parse_minix_sb(put_v1(s0, 5007, 512, 2048, 2, 2, 20, 1, 16, 0, 2), 20), 1, 1024, 0) in
  // 2: valid v2-14 (0x2468=9320), high-bit nzones 0x80000000
  let s2 = chk_eq(parse_minix_sb(put_v2(s1, 9320, 1024, 32768, 0, 1, 1, 36, 2, 16, 0, 1), 24), 2, 1024, 0) in
  // 3: valid v2-30 (0x2478=9336)
  let s3 = chk_eq(parse_minix_sb(put_v2(s2, 9336, 1024, 0, 65535, 1, 1, 36, 8, 32, 0, 1), 24), 3, 1024, 0) in
  // 4: valid v3 (0x4D5A=19802), blocksize=1024
  let s4 = chk_eq(parse_minix_sb(put_v3(s3, 0, 2048, 0, 8192, 1, 1, 68, 0, 16, 0, 1024), 32), 4, 1024, 0) in
  // 5: valid v3, blocksize=2048
  let s5 = chk_eq(parse_minix_sb(put_v3(s4, 0, 4096, 1, 0, 2, 2, 68, 1, 16, 0, 2048), 32), 5, 1024, 0) in
  // 6: valid v3, blocksize=4096, high-bit ninodes & nzones
  let s6 = chk_eq(parse_minix_sb(put_v3(s5, 32768, 1, 32768, 10, 1, 1, 68, 2, 32768, 1, 4096), 32), 6, 1024, 0) in
  // 7: reject truncated length 19
  let s7 = chk_eq(parse_minix_sb(put_v1(s6, 4991, 256, 1024, 1, 1, 12, 0, 16, 0, 1), 19), 7, 1024, 1) in
  // 8: reject truncated v2 length 23
  let s8 = chk_eq(parse_minix_sb(put_v2(s7, 9320, 1024, 0, 4096, 1, 1, 36, 0, 16, 0, 1), 23), 8, 1024, 1) in
  // 9: reject truncated v3 length 31
  let s9 = chk_eq(parse_minix_sb(put_v3(s8, 0, 2048, 0, 8192, 1, 1, 68, 0, 16, 0, 1024), 31), 9, 1024, 1) in
  // 10: reject unknown magic with len=20 (truncated v3 magic check -> err 1)
  chk_eq(parse_minix_sb(put_v1(s9, 4992, 256, 1024, 1, 1, 12, 0, 16, 0, 1), 20), 10, 1024, 1);

fn run_h1(s:ints) -> ints =
  // 11: reject unknown magic with len=32 (err 2)
  let s11 = chk_eq(parse_minix_sb(put_v1(s, 4992, 256, 1024, 1, 1, 12, 0, 16, 0, 1), 32), 11, 1024, 2) in
  // 12: reject bad magic 0x0000 len=32 (err 2)
  let s12 = chk_eq(parse_minix_sb(zero_range(s11, 0, 36), 32), 12, 1024, 2) in
  // 13: reject bad magic 0xFFFF len=32 (err 2)
  let s13 = chk_eq(parse_minix_sb(wu16(wu16(zero_range(s12, 0, 36), 16, 65535), 24, 65535), 32), 13, 1024, 2) in
  // 14: reject v1 ninodes == 0
  let s14 = chk_eq(parse_minix_sb(put_v1(s13, 4991, 0, 1024, 1, 1, 12, 0, 16, 0, 1), 20), 14, 1024, 3) in
  // 15: reject v3 ninodes == 0
  let s15 = chk_eq(parse_minix_sb(put_v3(s14, 0, 0, 0, 8192, 1, 1, 68, 0, 16, 0, 1024), 32), 15, 1024, 3) in
  // 16: reject v1 nzones == 0
  let s16 = chk_eq(parse_minix_sb(put_v1(s15, 4991, 256, 0, 1, 1, 12, 0, 16, 0, 1), 20), 16, 1024, 4) in
  // 17: reject v2 nzones == 0
  let s17 = chk_eq(parse_minix_sb(put_v2(s16, 9320, 256, 0, 0, 1, 1, 12, 0, 16, 0, 1), 24), 17, 1024, 4) in
  // 18: reject v3 nzones == 0
  let s18 = chk_eq(parse_minix_sb(put_v3(s17, 0, 2048, 0, 0, 1, 1, 68, 0, 16, 0, 1024), 32), 18, 1024, 4) in
  // 19: reject imap_blocks == 0
  let s19 = chk_eq(parse_minix_sb(put_v1(s18, 4991, 256, 1024, 0, 1, 12, 0, 16, 0, 1), 20), 19, 1024, 5) in
  // 20: reject zmap_blocks == 0
  let s20 = chk_eq(parse_minix_sb(put_v3(s19, 0, 2048, 0, 8192, 1, 0, 68, 0, 16, 0, 1024), 32), 20, 1024, 5) in
  // 21: reject log_zone_size == 9
  chk_eq(parse_minix_sb(put_v1(s20, 4991, 256, 1024, 1, 1, 12, 9, 16, 0, 1), 20), 21, 1024, 6);

fn run_g0(s:ints) -> ints =
  // 22: reject v3 log_zone_size == 100
  let s22 = chk_eq(parse_minix_sb(put_v3(s, 0, 2048, 0, 8192, 1, 1, 68, 100, 16, 0, 1024), 32), 22, 1024, 6) in
  // 23: reject v1 max_size == 0
  let s23 = chk_eq(parse_minix_sb(put_v1(s22, 4991, 256, 1024, 1, 1, 12, 0, 0, 0, 1), 20), 23, 1024, 7) in
  // 24: reject v3 max_size == 0
  let s24 = chk_eq(parse_minix_sb(put_v3(s23, 0, 2048, 0, 8192, 1, 1, 68, 0, 0, 0, 1024), 32), 24, 1024, 7) in
  // 25: reject firstdatazone < 2 + imap + zmap (fdz=3 when imap=1, zmap=1)
  let s25 = chk_eq(parse_minix_sb(put_v1(s24, 4991, 256, 1024, 1, 1, 3, 0, 16, 0, 1), 20), 25, 1024, 8) in
  // 26: accept exact boundary firstdatazone == 2 + imap + zmap (fdz=4)
  let s26 = chk_eq(parse_minix_sb(put_v1(s25, 4991, 256, 1024, 1, 1, 4, 0, 16, 0, 1), 20), 26, 1024, 0) in
  // 27: reject firstdatazone == nzones (v1)
  let s27 = chk_eq(parse_minix_sb(put_v1(s26, 4991, 256, 10, 1, 1, 10, 0, 16, 0, 1), 20), 27, 1024, 8) in
  // 28: reject firstdatazone > nzones (v2)
  let s28 = chk_eq(parse_minix_sb(put_v2(s27, 9320, 256, 0, 10, 1, 1, 12, 0, 16, 0, 1), 24), 28, 1024, 8) in
  // 29: reject v1 state == 0
  let s29 = chk_eq(parse_minix_sb(put_v1(s28, 4991, 256, 1024, 1, 1, 12, 0, 16, 0, 0), 20), 29, 1024, 9) in
  // 30: reject v2 state == 3
  let s30 = chk_eq(parse_minix_sb(put_v2(s29, 9336, 256, 0, 1024, 1, 1, 12, 0, 16, 0, 3), 24), 30, 1024, 9) in
  // 31: reject v3 blocksize == 512
  chk_eq(parse_minix_sb(put_v3(s30, 0, 2048, 0, 8192, 1, 1, 68, 0, 16, 0, 512), 32), 31, 1024, 10);

fn run_g1(s:ints) -> ints =
  // 32: reject v3 blocksize == 8192
  let s32 = chk_eq(parse_minix_sb(put_v3(s, 0, 2048, 0, 8192, 1, 1, 68, 0, 16, 0, 8192), 32), 32, 1024, 10) in
  // 33: reject v3 blocksize == 3072 (non power-of-2)
  let s33 = chk_eq(parse_minix_sb(put_v3(s32, 0, 2048, 0, 8192, 1, 1, 68, 0, 16, 0, 3072), 32), 33, 1024, 10) in
  // 34: reject v3 blocksize == 0
  let s34 = chk_eq(parse_minix_sb(put_v3(s33, 0, 2048, 0, 8192, 1, 1, 68, 0, 16, 0, 0), 32), 34, 1024, 10) in
  // 35: reject 2 + imap + zmap u16 overflow (imap=40000, zmap=40000)
  let s35 = chk_eq(parse_minix_sb(put_v3(s34, 0, 2048, 1, 0, 40000, 40000, 68, 0, 16, 0, 1024), 32), 35, 1024, 11) in
  // 36: verify v3 parsed version == 3
  let s36 = chk_eq(parse_minix_sb(put_v3(s35, 0, 2048, 0, 8192, 3, 4, 68, 2, 16, 0, 4096), 32), 36, 1025, 3) in
  // 37: verify v3 magic == 0x4D5A (19802)
  let s37 = chk_eq(s36, 37, 1026, 19802) in
  // 38: verify v3 imap_blocks == 3
  let s38 = chk_eq(s37, 38, 1031, 3) in
  // 39: verify v3 zmap_blocks == 4
  let s39 = chk_eq(s38, 39, 1032, 4) in
  // 40: verify v3 firstdatazone == 68
  let s40 = chk_eq(s39, 40, 1033, 68) in
  // 41: verify v3 blocksize == 4096
  chk_eq(s40, 41, 1036, 4096);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985] (42 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1296980019);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_g1(run_g0(run_h1(run_h0(zero_range(s, 7936, 50))))), 0));
