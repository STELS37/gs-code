// Linux EROFS Superblock (128-byte LE) Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (42 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts (full unsigned 32-bit via (hi16, lo16) pairs).
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..127]     : input EROFS superblock wire bytes (relative to sb start)
//   s[1024..1037] : parser state & outputs
//     1024=err, 1025=blkszbits, 1026=sb_extslots, 1027=root_nid,
//     1028=blocks_lo, 1029=blocks_hi, 1030=meta_lo, 1031=meta_hi,
//     1032=xattr_lo, 1033=xattr_hi, 1034=feat_compat_lo, 1035=feat_incompat_lo,
//     1036=dirblkbits, 1037=in_len
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x45524F46)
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
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a & 255), i + 1, b & 255), i + 2, c & 255), i + 3, d & 255);
fn wu16(s:ints, i:int, v:int) -> ints =
  w(w(s, i, v & 255), i + 1, (v >> 8) & 255);
fn wu32_lh(s:ints, i:int, hi:int, lo:int) -> ints =
  wu16(wu16(s, i, lo), i + 2, hi);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn u32_is_zero(h:int, l:int) -> int = (h == 0 && l == 0) ? 1 : 0;
fn u32_lt(ah:int, al:int, bh:int, bl:int) -> int =
  (ah < bh || (ah == bh && al < bl)) ? 1 : 0;
fn u32_le(ah:int, al:int, bh:int, bl:int) -> int =
  (ah < bh || (ah == bh && al <= bl)) ? 1 : 0;

// Non-zero check across 16 bytes starting at offset o (zero nested iterate)
fn uuid_nz(s:ints, o:int) -> int =
  (u8(s, o) | u8(s, o + 1) | u8(s, o + 2) | u8(s, o + 3) |
   u8(s, o + 4) | u8(s, o + 5) | u8(s, o + 6) | u8(s, o + 7) |
   u8(s, o + 8) | u8(s, o + 9) | u8(s, o + 10) | u8(s, o + 11) |
   u8(s, o + 12) | u8(s, o + 13) | u8(s, o + 14) | u8(s, o + 15)) != 0 ? 1 : 0;

// ---------------------------------------------------------------------------
// EROFS Superblock Parser & Security Guards
// Error codes:
//   0  = OK
//   1  = truncated superblock (< 128 B)
//   2  = invalid magic (expected LE 0xE2 0xE1 0xF5 0xE0 = 0xE0F5E1E2)
//   3  = invalid blkszbits (expected 9..16)
//   4  = invalid sb_extslots (>16) or dirblkbits (>16)
//   5  = root_nid == 0
//   6  = blocks == 0
//   7  = meta_blkaddr >= blocks
//   8  = xattr_blkaddr > blocks
//   9  = zero 16-byte uuid
//   10 = unknown/reserved feature_incompat bits (outside 0x000007FF)
//   11 = missing checksum (== 0) when EROFS_FEATURE_COMPAT_SB_CHKSUM (0x01) set
// ---------------------------------------------------------------------------
fn __l_fail(s:ints, code:int) -> ints = w(s, 1024, code);

fn __l_check_sec(s:ints) -> ints =
  uuid_nz(s, 48) == 0 ? __l_fail(s, 9) :
  let inc_l = rlo16(s, 80) in
  let inc_h = rhi16(s, 80) in
  let s1 = w(s, 1035, inc_l) in
  // Allowlist mask for feature_incompat is 0x000007FF (2047)
  (inc_h != 0 || (inc_l & 63488) != 0) ? __l_fail(s1, 10) :
  let cmp_l = rlo16(s, 8) in
  let s2 = w(s1, 1034, cmp_l) in
  let csum_nz = (u8(s2, 4) | u8(s2, 5) | u8(s2, 6) | u8(s2, 7)) != 0 ? 1 : 0 in
  ((cmp_l & 1) != 0 && csum_nz == 0) ? __l_fail(s2, 11) :
  w(s2, 1024, 0);

fn __l_check_geom(s:ints) -> ints =
  let bsb = u8(s, 12) in
  let ext = u8(s, 13) in
  let rnid = ru16(s, 14) in
  let blk_l = rlo16(s, 36) in
  let blk_h = rhi16(s, 36) in
  let met_l = rlo16(s, 40) in
  let met_h = rhi16(s, 40) in
  let xat_l = rlo16(s, 44) in
  let xat_h = rhi16(s, 44) in
  let dbb = u8(s, 88) in
  let s1 = w(w(w(w(w(w(w(w(w(w(s,
    1025, bsb), 1026, ext), 1027, rnid),
    1028, blk_l), 1029, blk_h),
    1030, met_l), 1031, met_h),
    1032, xat_l), 1033, xat_h), 1036, dbb) in
  (bsb < 9 || bsb > 16) ? __l_fail(s1, 3) :
  (ext > 16 || dbb > 16) ? __l_fail(s1, 4) :
  rnid == 0 ? __l_fail(s1, 5) :
  u32_is_zero(blk_h, blk_l) == 1 ? __l_fail(s1, 6) :
  u32_lt(met_h, met_l, blk_h, blk_l) == 0 ? __l_fail(s1, 7) :
  u32_le(xat_h, xat_l, blk_h, blk_l) == 0 ? __l_fail(s1, 8) :
  __l_check_sec(s1);

fn __l_check_magic(s:ints) -> ints =
  (u8(s, 0) != 226 || u8(s, 1) != 225 || u8(s, 2) != 245 || u8(s, 3) != 224)
    ? __l_fail(s, 2) : __l_check_geom(s);

fn parse_erofs_sb(s:ints, in_len:int) -> ints =
  let s0 = w(zero_range(s, 1024, 14), 1037, in_len) in
  in_len < 128 ? __l_fail(s0, 1) : __l_check_magic(s0);

// ---------------------------------------------------------------------------
// Synthetic EROFS superblock builder (strictly linear)
// ---------------------------------------------------------------------------
fn put_erofs(s:ints, bsb:int, rnid:int, blk_h:int, blk_l:int, met_h:int, met_l:int, xat_h:int, xat_l:int) -> ints =
  let s0 = zero_range(s, 0, 128) in
  let s1 = wb4(s0, 0, 226, 225, 245, 224) in      // 0xE0F5E1E2 LE
  let s2 = wu16(wb1(s1, 12, bsb), 14, rnid) in
  let s3 = wu32_lh(wu32_lh(wu32_lh(s2, 36, blk_h, blk_l), 40, met_h, met_l), 44, xat_h, xat_l) in
  wb1(s3, 48, 17);                                 // non-zero UUID byte

fn chk_eq(s:ints, idx:int, slot:int, expected:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == expected ? 1 : 0);

// ---------------------------------------------------------------------------
// Test suite: 42 checks (0..41)
// ---------------------------------------------------------------------------
fn run_h0(s:ints) -> ints =
  // 0: valid standard 4K EROFS (blkszbits=12, root_nid=36, blocks=1024, meta=0, xattr=0)
  let s0 = chk_eq(parse_erofs_sb(put_erofs(s, 12, 36, 0, 1024, 0, 0, 0, 0), 128), 0, 1024, 0) in
  // 1: valid min blkszbits=9 (512 B)
  let s1 = chk_eq(parse_erofs_sb(put_erofs(s0, 9, 1, 0, 100, 0, 1, 0, 100), 128), 1, 1024, 0) in
  // 2: valid max blkszbits=16 (64K B)
  let s2 = chk_eq(parse_erofs_sb(put_erofs(s1, 16, 65535, 0, 10, 0, 9, 0, 10), 128), 2, 1024, 0) in
  // 3: valid high-bit (>2^31) blocks with meta < blocks & xattr == blocks
  let s3 = chk_eq(parse_erofs_sb(put_erofs(s2, 12, 36, 32768, 10, 32768, 9, 32768, 10), 128), 3, 1024, 0) in
  // 4: valid all known feature_incompat bits set (0x07FF = 2047)
  let s4 = chk_eq(parse_erofs_sb(wu32_lh(put_erofs(s3, 12, 36, 0, 1024, 0, 0, 0, 0), 80, 0, 2047), 128), 4, 1024, 0) in
  // 5: valid SB_CHKSUM compat flag (0x01) with non-zero checksum
  let s5 = chk_eq(parse_erofs_sb(wu32_lh(wu32_lh(put_erofs(s4, 12, 36, 0, 1024, 0, 0, 0, 0), 8, 0, 1), 4, 18, 13396), 128), 5, 1024, 0) in
  // 6: valid sb_extslots=16 & dirblkbits=16 boundaries
  let s6 = chk_eq(parse_erofs_sb(wb1(wb1(put_erofs(s5, 12, 36, 0, 1024, 0, 0, 0, 0), 13, 16), 88, 16), 128), 6, 1024, 0) in
  // 7: valid trailing bytes beyond 128 (e.g. 256 B buffer)
  let s7 = chk_eq(parse_erofs_sb(put_erofs(s6, 12, 36, 0, 1024, 0, 0, 0, 0), 256), 7, 1024, 0) in
  // 8: reject truncated len=127
  let s8 = chk_eq(parse_erofs_sb(put_erofs(s7, 12, 36, 0, 1024, 0, 0, 0, 0), 127), 8, 1024, 1) in
  // 9: reject truncated len=0
  let s9 = chk_eq(parse_erofs_sb(put_erofs(s8, 12, 36, 0, 1024, 0, 0, 0, 0), 0), 9, 1024, 1) in
  // 10: reject bad magic byte 0
  chk_eq(parse_erofs_sb(wb1(put_erofs(s9, 12, 36, 0, 1024, 0, 0, 0, 0), 0, 227), 128), 10, 1024, 2);

fn run_h1(s:ints) -> ints =
  // 11: reject bad magic byte 3
  let s11 = chk_eq(parse_erofs_sb(wb1(put_erofs(s, 12, 36, 0, 1024, 0, 0, 0, 0), 3, 223), 128), 11, 1024, 2) in
  // 12: reject zero magic
  let s12 = chk_eq(parse_erofs_sb(wb4(put_erofs(s11, 12, 36, 0, 1024, 0, 0, 0, 0), 0, 0, 0, 0, 0), 128), 12, 1024, 2) in
  // 13: reject blkszbits == 8 (too small)
  let s13 = chk_eq(parse_erofs_sb(put_erofs(s12, 8, 36, 0, 1024, 0, 0, 0, 0), 128), 13, 1024, 3) in
  // 14: reject blkszbits == 17 (too large)
  let s14 = chk_eq(parse_erofs_sb(put_erofs(s13, 17, 36, 0, 1024, 0, 0, 0, 0), 128), 14, 1024, 3) in
  // 15: reject blkszbits == 0
  let s15 = chk_eq(parse_erofs_sb(put_erofs(s14, 0, 36, 0, 1024, 0, 0, 0, 0), 128), 15, 1024, 3) in
  // 16: reject blkszbits == 255
  let s16 = chk_eq(parse_erofs_sb(put_erofs(s15, 255, 36, 0, 1024, 0, 0, 0, 0), 128), 16, 1024, 3) in
  // 17: reject sb_extslots == 17
  let s17 = chk_eq(parse_erofs_sb(wb1(put_erofs(s16, 12, 36, 0, 1024, 0, 0, 0, 0), 13, 17), 128), 17, 1024, 4) in
  // 18: reject dirblkbits == 17
  let s18 = chk_eq(parse_erofs_sb(wb1(put_erofs(s17, 12, 36, 0, 1024, 0, 0, 0, 0), 88, 17), 128), 18, 1024, 4) in
  // 19: reject root_nid == 0
  let s19 = chk_eq(parse_erofs_sb(put_erofs(s18, 12, 0, 0, 1024, 0, 0, 0, 0), 128), 19, 1024, 5) in
  // 20: reject blocks == 0
  let s20 = chk_eq(parse_erofs_sb(put_erofs(s19, 12, 36, 0, 0, 0, 0, 0, 0), 128), 20, 1024, 6) in
  // 21: reject meta_blkaddr == blocks
  chk_eq(parse_erofs_sb(put_erofs(s20, 12, 36, 0, 1024, 0, 1024, 0, 0), 128), 21, 1024, 7);

fn run_s0(s:ints) -> ints =
  // 22: reject meta_blkaddr > blocks
  let s22 = chk_eq(parse_erofs_sb(put_erofs(s, 12, 36, 0, 1024, 0, 1025, 0, 0), 128), 22, 1024, 7) in
  // 23: reject high-bit meta_blkaddr > blocks
  let s23 = chk_eq(parse_erofs_sb(put_erofs(s22, 12, 36, 0, 1024, 32768, 0, 0, 0), 128), 23, 1024, 7) in
  // 24: reject xattr_blkaddr > blocks
  let s24 = chk_eq(parse_erofs_sb(put_erofs(s23, 12, 36, 0, 1024, 0, 0, 0, 1025), 128), 24, 1024, 8) in
  // 25: reject high-bit xattr_blkaddr > blocks
  let s25 = chk_eq(parse_erofs_sb(put_erofs(s24, 12, 36, 0, 1024, 0, 0, 32768, 1), 128), 25, 1024, 8) in
  // 26: reject all-zero 16-byte uuid
  let s26 = chk_eq(parse_erofs_sb(wb1(put_erofs(s25, 12, 36, 0, 1024, 0, 0, 0, 0), 48, 0), 128), 26, 1024, 9) in
  // 27: accept non-zero last byte of uuid (offset 63)
  let s27 = chk_eq(parse_erofs_sb(wb1(wb1(put_erofs(s26, 12, 36, 0, 1024, 0, 0, 0, 0), 48, 0), 63, 1), 128), 27, 1024, 0) in
  // 28: reject unknown feature_incompat bit 0x0800 (2048)
  let s28 = chk_eq(parse_erofs_sb(wu32_lh(put_erofs(s27, 12, 36, 0, 1024, 0, 0, 0, 0), 80, 0, 2048), 128), 28, 1024, 10) in
  // 29: reject unknown feature_incompat high bit 0x80000000
  let s29 = chk_eq(parse_erofs_sb(wu32_lh(put_erofs(s28, 12, 36, 0, 1024, 0, 0, 0, 0), 80, 32768, 0), 128), 29, 1024, 10) in
  // 30: reject unknown feature_incompat bit 0x00010000
  let s30 = chk_eq(parse_erofs_sb(wu32_lh(put_erofs(s29, 12, 36, 0, 1024, 0, 0, 0, 0), 80, 1, 0), 128), 30, 1024, 10) in
  // 31: reject missing checksum (== 0) when SB_CHKSUM compat bit set
  chk_eq(parse_erofs_sb(wu32_lh(put_erofs(s30, 12, 36, 0, 1024, 0, 0, 0, 0), 8, 0, 1), 128), 31, 1024, 11);

fn run_s1(s:ints) -> ints =
  // 32: accept zero checksum when SB_CHKSUM compat bit NOT set
  let s32 = chk_eq(parse_erofs_sb(put_erofs(s, 12, 36, 0, 1024, 0, 0, 0, 0), 128), 32, 1024, 0) in
  // 33: accept single-byte checksum at offset 7 when SB_CHKSUM set
  let s33 = chk_eq(parse_erofs_sb(wb1(wu32_lh(put_erofs(s32, 12, 36, 0, 1024, 0, 0, 0, 0), 8, 0, 1), 7, 1), 128), 33, 1024, 0) in
  // 34: accept ZERO_PADDING + BIG_PCLUSTER + ZTAILPACKING + FRAGMENTS (0xC5 = 197)
  let s34 = chk_eq(parse_erofs_sb(wu32_lh(put_erofs(s33, 12, 36, 0, 1024, 0, 0, 0, 0), 80, 0, 197), 128), 34, 1024, 0) in
  // 35: reject 0xFFFF in feature_incompat low word
  let s35 = chk_eq(parse_erofs_sb(wu32_lh(put_erofs(s34, 12, 36, 0, 1024, 0, 0, 0, 0), 80, 0, 65535), 128), 35, 1024, 10) in
  // 36..41: verify parsed fields on valid EROFS image
  let s36 = chk_eq(parse_erofs_sb(wu32_lh(put_erofs(s35, 12, 42, 0, 4096, 0, 16, 0, 32), 80, 0, 197), 128), 36, 1025, 12) in
  let s37 = chk_eq(s36, 37, 1027, 42) in
  let s38 = chk_eq(s37, 38, 1028, 4096) in
  let s39 = chk_eq(s38, 39, 1030, 16) in
  let s40 = chk_eq(s39, 40, 1032, 32) in
  chk_eq(s40, 41, 1035, 197);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985] (42 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1163022150);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_s1(run_s0(run_h1(run_h0(zero_range(s, 7936, 50))))), 0));
