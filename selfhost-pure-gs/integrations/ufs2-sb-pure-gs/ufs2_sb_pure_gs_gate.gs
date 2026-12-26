// BSD UFS2 / FFS2 Superblock (1376-byte LE struct fs) Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (42 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts (full unsigned 32/64-bit via u16 limbs).
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..1375]    : input UFS2 superblock wire bytes (relative to sb start)
//   s[2048..2063] : parser state & outputs
//     2048=err, 2049=ncg_lo, 2050=bsize_lo, 2051=bsize_hi, 2052=fsize_lo,
//     2053=frag_lo, 2054=ipg_lo, 2055=fpg_lo, 2056=clean, 2057=size_s0,
//     2058=size_s1, 2059=dsize_d0, 2060=dsize_d1, 2061=mnt_len, 2062=in_len
//   s[2100..2101] : fsmnt walker scratch (2100=seen_nul, 2101=bad)
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x55465332)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) flags (0..41)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers (zero signed i32 bit-31 shifts)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn rlo16(s:ints, o:int) -> int = u8(s, o) + u8(s, o + 1) * 256;
fn rhi16(s:ints, o:int) -> int = u8(s, o + 2) + u8(s, o + 3) * 256;

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a & 255), i + 1, b & 255), i + 2, c & 255), i + 3, d & 255);
fn wu16(s:ints, i:int, v:int) -> ints =
  w(w(s, i, v & 255), i + 1, (v >> 8) & 255);
fn wu32_lh(s:ints, i:int, hi:int, lo:int) -> ints =
  wu16(wu16(s, i, lo), i + 2, hi);
fn wu64_4(s:ints, i:int, w3:int, w2:int, w1:int, w0:int) -> ints =
  wu16(wu16(wu16(wu16(s, i, w0), i + 2, w1), i + 4, w2), i + 6, w3);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn u32_pos_i32(h:int, l:int) -> int =
  (h < 32768 && (h != 0 || l != 0)) ? 1 : 0;

fn u32_ge_i32(ah:int, al:int, bh:int, bl:int) -> int =
  (ah < 32768 && (ah > bh || (ah == bh && al >= bl))) ? 1 : 0;

fn u64_is_zero(a3:int, a2:int, a1:int, a0:int) -> int =
  (a3 == 0 && a2 == 0 && a1 == 0 && a0 == 0) ? 1 : 0;

fn u64_le(a3:int, a2:int, a1:int, a0:int, b3:int, b2:int, b1:int, b0:int) -> int =
  a3 < b3 ? 1 : a3 > b3 ? 0 :
  a2 < b2 ? 1 : a2 > b2 ? 0 :
  a1 < b1 ? 1 : a1 > b1 ? 0 :
  a0 <= b0 ? 1 : 0;

fn is_bsize_ok(h:int, l:int) -> int =
  (h == 0 && (l == 4096 || l == 8192 || l == 16384 || l == 32768)) ? 1 :
  (h == 1 && l == 0) ? 1 : 0;

fn is_fsize_ok(h:int, l:int) -> int =
  (h == 0 && (l == 512 || l == 1024 || l == 2048 || l == 4096 ||
              l == 8192 || l == 16384 || l == 32768)) ? 1 :
  (h == 1 && l == 0) ? 1 : 0;

fn is_frag_ok(h:int, l:int) -> int =
  (h == 0 && (l == 1 || l == 2 || l == 4 || l == 8)) ? 1 : 0;

fn bsize_match_frag(bh:int, bl:int, fh:int, fl:int, fr:int) -> int =
  (bh == 1 && bl == 0) ?
    ((fh == 1 && fl == 0 && fr == 1) ? 1 :
     (fh == 0 && fl * fr == 65536) ? 1 : 0)
  : (fh == 0 && fl * fr == bl) ? 1 : 0;

fn bmask_ok(s:ints, bh:int, bl:int) -> int =
  let b0 = u8(s, 72) in
  let b1 = u8(s, 73) in
  let b2 = u8(s, 74) in
  let b3 = u8(s, 75) in
  let exp1 = (bh == 1 && bl == 0) ? 0 : (256 - (bl >> 8)) in
  (b0 == 0 && b1 == exp1 && b2 == 255 && b3 == 255) ? 1 : 0;

// ---------------------------------------------------------------------------
// fs_fsmnt (32-byte ASCII NUL-padded mount path at offset 0x0D4 = 212)
// ---------------------------------------------------------------------------
fn mnt_step(s:ints, i:int, _d:int) -> ints =
  let ch = u8(s, 212 + i) in
  let seen = r(s, 2100) in
  let bad = r(s, 2101) in
  bad != 0 ? s :
  ch == 0 ? w(s, 2100, 1) :
  seen != 0 ? w(s, 2101, 1) :
  (ch >= 32 && ch <= 126) ? w(s, 2061, r(s, 2061) + 1) :
  w(s, 2101, 1);

// ---------------------------------------------------------------------------
// UFS2 Superblock Parser & Security Guards
// Error codes:
//   0  = OK
//   1  = truncated superblock (< 1376 B)
//   2  = invalid magic (expected LE 0x19 0x01 0x54 0x19 = 0x19540119)
//   3  = invalid fs_bsize (not power-of-2 in 4096..65536)
//   4  = invalid fs_fsize (not power-of-2 in 512..fs_bsize)
//   5  = invalid fs_frag (not in {1,2,4,8} or fs_fsize * fs_frag != fs_bsize)
//   6  = invalid fs_bmask (!= ~(fs_bsize - 1))
//   7  = invalid fs_ncg (<= 0)
//   8  = invalid fs_ipg (<= 0)
//   9  = invalid fs_fpg (< fs_frag)
//   10 = fs_size == 0
//   11 = fs_dsize > fs_size
//   12 = invalid fs_clean (not in {0, 1})
//   13 = invalid fs_fsmnt (control byte, non-ASCII, or trailing byte after NUL)
// ---------------------------------------------------------------------------
fn __l_fail(s:ints, code:int) -> ints = w(s, 2048, code);

fn __l_check_mnt(s:ints) -> ints =
  let s1 = w(w(w(s, 2100, 0), 2101, 0), 2061, 0) in
  let s2 = iterate(mnt_step, 32, s1, 0) in
  r(s2, 2101) != 0 ? __l_fail(s2, 13) : w(s2, 2048, 0);

fn __l_check_sec(s:ints) -> ints =
  let s0 = rlo16(s, 1080) in
  let s1 = rhi16(s, 1080) in
  let s2 = rlo16(s, 1084) in
  let s3 = rhi16(s, 1084) in
  let d0 = rlo16(s, 1088) in
  let d1 = rhi16(s, 1088) in
  let d2 = rlo16(s, 1092) in
  let d3 = rhi16(s, 1092) in
  let cl = u8(s, 204) in
  let sa = w(w(w(w(w(s, 2057, s0), 2058, s1), 2059, d0), 2060, d1), 2056, cl) in
  u64_is_zero(s3, s2, s1, s0) != 0 ? __l_fail(sa, 10) :
  u64_le(d3, d2, d1, d0, s3, s2, s1, s0) == 0 ? __l_fail(sa, 11) :
  (cl != 0 && cl != 1) ? __l_fail(sa, 12) :
  __l_check_mnt(sa);

fn __l_check_geom(s:ints) -> ints =
  let ncg_l = rlo16(s, 44) in
  let ncg_h = rhi16(s, 44) in
  let bs_l  = rlo16(s, 48) in
  let bs_h  = rhi16(s, 48) in
  let fs_l  = rlo16(s, 52) in
  let fs_h  = rhi16(s, 52) in
  let fr_l  = rlo16(s, 56) in
  let fr_h  = rhi16(s, 56) in
  let ipg_l = rlo16(s, 184) in
  let ipg_h = rhi16(s, 184) in
  let fpg_l = rlo16(s, 188) in
  let fpg_h = rhi16(s, 188) in
  let sa = w(w(w(w(w(w(w(s,
    2049, ncg_l), 2050, bs_l), 2051, bs_h), 2052, fs_l),
    2053, fr_l), 2054, ipg_l), 2055, fpg_l) in
  is_bsize_ok(bs_h, bs_l) == 0 ? __l_fail(sa, 3) :
  (is_fsize_ok(fs_h, fs_l) == 0 || u32_ge_i32(bs_h, bs_l, fs_h, fs_l) == 0) ? __l_fail(sa, 4) :
  (is_frag_ok(fr_h, fr_l) == 0 || bsize_match_frag(bs_h, bs_l, fs_h, fs_l, fr_l) == 0) ? __l_fail(sa, 5) :
  bmask_ok(sa, bs_h, bs_l) == 0 ? __l_fail(sa, 6) :
  u32_pos_i32(ncg_h, ncg_l) == 0 ? __l_fail(sa, 7) :
  u32_pos_i32(ipg_h, ipg_l) == 0 ? __l_fail(sa, 8) :
  u32_ge_i32(fpg_h, fpg_l, fr_h, fr_l) == 0 ? __l_fail(sa, 9) :
  __l_check_sec(sa);

fn parse_ufs2_sb(s:ints, in_len:int) -> ints =
  let s1 = w(w(s, 2062, in_len), 2048, 0) in
  in_len < 1376 ? __l_fail(s1, 1) :
  (u8(s1, 1372) == 25 && u8(s1, 1373) == 1 && u8(s1, 1374) == 84 && u8(s1, 1375) == 25)
    ? __l_check_geom(s1)
    : __l_fail(s1, 2);

// ---------------------------------------------------------------------------
// Synthetic UFS2 superblock builder (base valid superblock)
// ---------------------------------------------------------------------------
fn put_ufs2(s:ints, bh:int, bl:int, fh:int, fl:int, fr:int, bmask1:int,
            ncg:int, ipg:int, fpg:int, sz:int, dsz:int, cl:int) -> ints =
  let s0 = zero_range(s, 0, 1376) in
  let s1 = wu32_lh(s0, 44, 0, ncg) in
  let s2 = wu32_lh(s1, 48, bh, bl) in
  let s3 = wu32_lh(s2, 52, fh, fl) in
  let s4 = wu32_lh(s3, 56, 0, fr) in
  let s5 = wb4(s4, 72, 0, bmask1, 255, 255) in
  let s6 = wu32_lh(s5, 184, 0, ipg) in
  let s7 = wu32_lh(s6, 188, 0, fpg) in
  let s8 = wb1(s7, 204, cl) in
  let s9 = wb4(s8, 212, 47, 118, 97, 114) in // "/var"
  let s10 = wu64_4(s9, 1080, 0, 0, 0, sz) in
  let s11 = wu64_4(s10, 1088, 0, 0, 0, dsz) in
  wb4(s11, 1372, 25, 1, 84, 25); // 0x19540119

fn put_ok(s:ints) -> ints =
  put_ufs2(s, 0, 32768, 0, 4096, 8, 128, 4, 2048, 16384, 65535, 60000, 1);

fn chk_eq(s:ints, idx:int, slot:int, want:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == want ? 1 : 0);

// ---------------------------------------------------------------------------
// 42 deterministic unit checks (0..41)
// ---------------------------------------------------------------------------
fn run_h0(s:ints) -> ints =
  // 0: valid standard 32K/4K/8 UFS2 superblock
  let s0 = chk_eq(parse_ufs2_sb(put_ok(s), 1376), 0, 2048, 0) in
  // 1: reject truncated superblock (0 B)
  let s1 = chk_eq(parse_ufs2_sb(put_ok(s0), 0), 1, 2048, 1) in
  // 2: reject truncated superblock (1375 B)
  let s2 = chk_eq(parse_ufs2_sb(put_ok(s1), 1375), 2, 2048, 1) in
  // 3: accept exact length 1376 B
  let s3 = chk_eq(parse_ufs2_sb(put_ok(s2), 1376), 3, 2048, 0) in
  // 4: accept larger buffer 2048 B
  let s4 = chk_eq(parse_ufs2_sb(put_ok(s3), 2048), 4, 2048, 0) in
  // 5: reject wrong magic byte 0
  let s5 = chk_eq(parse_ufs2_sb(wb1(put_ok(s4), 1372, 24), 1376), 5, 2048, 2) in
  // 6: reject UFS1 magic 0x00011954 (LE 54 19 01 00)
  let s6 = chk_eq(parse_ufs2_sb(wb4(put_ok(s5), 1372, 84, 25, 1, 0), 1376), 6, 2048, 2) in
  // 7: reject zero magic
  let s7 = chk_eq(parse_ufs2_sb(wb4(put_ok(s6), 1372, 0, 0, 0, 0), 1376), 7, 2048, 2) in
  // 8: accept fs_bsize=4096, fsize=512, frag=8, bmask1=240
  let s8 = chk_eq(parse_ufs2_sb(put_ufs2(s7, 0, 4096, 0, 512, 8, 240, 2, 512, 4096, 1000, 900, 1), 1376), 8, 2048, 0) in
  // 9: accept fs_bsize=8192, fsize=1024, frag=8, bmask1=224
  let s9 = chk_eq(parse_ufs2_sb(put_ufs2(s8, 0, 8192, 0, 1024, 8, 224, 2, 512, 4096, 1000, 900, 1), 1376), 9, 2048, 0) in
  // 10: accept fs_bsize=16384, fsize=2048, frag=8, bmask1=192
  chk_eq(parse_ufs2_sb(put_ufs2(s9, 0, 16384, 0, 2048, 8, 192, 2, 512, 4096, 1000, 900, 1), 1376), 10, 2048, 0);

fn run_h1(s:ints) -> ints =
  // 11: accept fs_bsize=65536, fsize=8192, frag=8, bmask1=0
  let s11 = chk_eq(parse_ufs2_sb(put_ufs2(s, 1, 0, 0, 8192, 8, 0, 2, 512, 4096, 1000, 900, 1), 1376), 11, 2048, 0) in
  // 12: accept fs_bsize=65536, fsize=65536, frag=1, bmask1=0
  let s12 = chk_eq(parse_ufs2_sb(put_ufs2(s11, 1, 0, 1, 0, 1, 0, 2, 512, 4096, 1000, 900, 1), 1376), 12, 2048, 0) in
  // 13: reject fs_bsize=2048 (too small)
  let s13 = chk_eq(parse_ufs2_sb(put_ufs2(s12, 0, 2048, 0, 512, 4, 248, 2, 512, 4096, 1000, 900, 1), 1376), 13, 2048, 3) in
  // 14: reject fs_bsize=12288 (not power of 2)
  let s14 = chk_eq(parse_ufs2_sb(put_ufs2(s13, 0, 12288, 0, 4096, 3, 208, 2, 512, 4096, 1000, 900, 1), 1376), 14, 2048, 3) in
  // 15: reject fs_bsize=131072 (too large)
  let s15 = chk_eq(parse_ufs2_sb(put_ufs2(s14, 2, 0, 0, 16384, 8, 0, 2, 512, 4096, 1000, 900, 1), 1376), 15, 2048, 3) in
  // 16: reject fs_fsize=256 (too small)
  let s16 = chk_eq(parse_ufs2_sb(put_ufs2(s15, 0, 4096, 0, 256, 8, 240, 2, 512, 4096, 1000, 900, 1), 1376), 16, 2048, 4) in
  // 17: reject fs_fsize > fs_bsize
  let s17 = chk_eq(parse_ufs2_sb(put_ufs2(s16, 0, 4096, 0, 8192, 1, 240, 2, 512, 4096, 1000, 900, 1), 1376), 17, 2048, 4) in
  // 18: reject fs_frag=16 (outside {1,2,4,8})
  let s18 = chk_eq(parse_ufs2_sb(put_ufs2(s17, 0, 8192, 0, 512, 16, 224, 2, 512, 4096, 1000, 900, 1), 1376), 18, 2048, 5) in
  // 19: reject fs_frag=3 (outside {1,2,4,8})
  let s19 = chk_eq(parse_ufs2_sb(put_ufs2(s18, 0, 8192, 0, 512, 3, 224, 2, 512, 4096, 1000, 900, 1), 1376), 19, 2048, 5) in
  // 20: reject fs_fsize * fs_frag != fs_bsize (4096 * 4 != 32768)
  chk_eq(parse_ufs2_sb(put_ufs2(s19, 0, 32768, 0, 4096, 4, 128, 2, 512, 4096, 1000, 900, 1), 1376), 20, 2048, 5);

fn run_s0(s:ints) -> ints =
  // 21: reject bad fs_bmask byte 1
  let s21 = chk_eq(parse_ufs2_sb(put_ufs2(s, 0, 32768, 0, 4096, 8, 129, 4, 2048, 16384, 65535, 60000, 1), 1376), 21, 2048, 6) in
  // 22: reject bad fs_bmask byte 0 (non-zero)
  let s22 = chk_eq(parse_ufs2_sb(wb1(put_ok(s21), 72, 1), 1376), 22, 2048, 6) in
  // 23: reject bad fs_bmask byte 3 (not 0xFF)
  let s23 = chk_eq(parse_ufs2_sb(wb1(put_ok(s22), 75, 127), 1376), 23, 2048, 6) in
  // 24: reject fs_ncg == 0
  let s24 = chk_eq(parse_ufs2_sb(put_ufs2(s23, 0, 32768, 0, 4096, 8, 128, 0, 2048, 16384, 65535, 60000, 1), 1376), 24, 2048, 7) in
  // 25: reject negative fs_ncg (bit 31 set)
  let s25 = chk_eq(parse_ufs2_sb(wu32_lh(put_ok(s24), 44, 32768, 1), 1376), 25, 2048, 7) in
  // 26: reject fs_ipg == 0
  let s26 = chk_eq(parse_ufs2_sb(put_ufs2(s25, 0, 32768, 0, 4096, 8, 128, 4, 0, 16384, 65535, 60000, 1), 1376), 26, 2048, 8) in
  // 27: reject fs_fpg < fs_frag
  let s27 = chk_eq(parse_ufs2_sb(put_ufs2(s26, 0, 32768, 0, 4096, 8, 128, 4, 2048, 7, 65535, 60000, 1), 1376), 27, 2048, 9) in
  // 28: reject fs_size == 0
  let s28 = chk_eq(parse_ufs2_sb(put_ufs2(s27, 0, 32768, 0, 4096, 8, 128, 4, 2048, 16384, 0, 0, 1), 1376), 28, 2048, 10) in
  // 29: reject fs_dsize > fs_size (low word)
  let s29 = chk_eq(parse_ufs2_sb(put_ufs2(s28, 0, 32768, 0, 4096, 8, 128, 4, 2048, 16384, 1000, 1001, 1), 1376), 29, 2048, 11) in
  // 30: reject fs_dsize > fs_size (u64 high word)
  chk_eq(parse_ufs2_sb(wu64_4(put_ok(s29), 1088, 1, 0, 0, 0), 1376), 30, 2048, 11);

fn run_s1(s:ints) -> ints =
  // 31: accept fs_dsize == fs_size
  let s31 = chk_eq(parse_ufs2_sb(put_ufs2(s, 0, 32768, 0, 4096, 8, 128, 4, 2048, 16384, 5000, 5000, 1), 1376), 31, 2048, 0) in
  // 32: accept u64 fs_size with high limb > 0
  let s32 = chk_eq(parse_ufs2_sb(wu64_4(wu64_4(put_ok(s31), 1080, 0, 2, 0, 0), 1088, 0, 1, 65535, 0), 1376), 32, 2048, 0) in
  // 33: accept fs_clean == 0 (dirty)
  let s33 = chk_eq(parse_ufs2_sb(put_ufs2(s32, 0, 32768, 0, 4096, 8, 128, 4, 2048, 16384, 5000, 4000, 0), 1376), 33, 2048, 0) in
  // 34: reject fs_clean == 2
  let s34 = chk_eq(parse_ufs2_sb(put_ufs2(s33, 0, 32768, 0, 4096, 8, 128, 4, 2048, 16384, 5000, 4000, 2), 1376), 34, 2048, 12) in
  // 35: reject control char (0x0A) in fs_fsmnt
  let s35 = chk_eq(parse_ufs2_sb(wb1(put_ok(s34), 213, 10), 1376), 35, 2048, 13) in
  // 36: reject non-ASCII byte (0x80) in fs_fsmnt
  let s36 = chk_eq(parse_ufs2_sb(wb1(put_ok(s35), 213, 128), 1376), 36, 2048, 13) in
  // 37: reject non-zero byte after NUL in fs_fsmnt
  let s37 = chk_eq(parse_ufs2_sb(wb1(put_ok(s36), 218, 65), 1376), 37, 2048, 13) in
  // 38..41: verify parsed fields on valid superblock
  let s38 = chk_eq(parse_ufs2_sb(put_ok(s37), 1376), 38, 2050, 32768) in
  let s39 = chk_eq(s38, 39, 2052, 4096) in
  let s40 = chk_eq(s39, 40, 2053, 8) in
  chk_eq(s40, 41, 2061, 4);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985] (42 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1430672178);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_s1(run_s0(run_h1(run_h0(zero_range(s, 7936, 50))))), 0));
