// Linux JFFS2 Raw Node Stream Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (42 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts, no eager ints_set inside nested ternaries.
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]     : input JFFS2 raw node stream bytes (LE)
//   s[1024..1036] : parser state & outputs
//     1024=err, 1025=off, 1026=done, 1027=nodes, 1028=n_inode, 1029=n_dirent,
//     1030=n_clean, 1031=n_pad, 1032=n_sum, 1033=n_xattr,
//     1034=last_type, 1035=last_totlen, 1036=in_len
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x4A465332)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) flags (0..41)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers (zero signed i32 bit-31 shifts)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn ru16_le(s:ints, o:int) -> int = u8(s, o) + u8(s, o + 1) * 256;

// Cap BE/LE u32 at 16777217 (> 16 MiB = 16777216) without signed bit-31 shifts
fn ru32_le_cap(s:ints, o:int) -> int =
  (u8(s, o + 3) > 1) ? 16777217
  : (u8(s, o + 3) == 1
    ? ((u8(s, o) | u8(s, o + 1) | u8(s, o + 2)) != 0 ? 16777217 : 16777216)
    : (u8(s, o + 2) * 65536 + u8(s, o + 1) * 256 + u8(s, o)));

fn u32_nz(s:ints, o:int) -> int =
  (u8(s, o) | u8(s, o + 1) | u8(s, o + 2) | u8(s, o + 3)) != 0 ? 1 : 0;

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wu16_le(s:ints, i:int, v:int) -> ints =
  w(w(s, i, v & 255), i + 1, (v >> 8) & 255);
fn wu32_le(s:ints, i:int, v:int) -> ints =
  wu16_le(wu16_le(s, i, v & 65535), i + 2, (v >> 16) & 65535);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

// Flat non-nested DIRENT name byte check (NUL=0 or '/'=47)
fn bb(s:ints, base:int, k:int, n:int) -> int =
  k >= n ? 0 : ((u8(s, base + k) == 0 || u8(s, base + k) == 47) ? 1 : 0);

fn name_has_bad(s:ints, base:int, n:int) -> int =
  (bb(s, base, 0, n) | bb(s, base, 1, n) | bb(s, base, 2, n) | bb(s, base, 3, n) |
   bb(s, base, 4, n) | bb(s, base, 5, n) | bb(s, base, 6, n) | bb(s, base, 7, n) |
   bb(s, base, 8, n) | bb(s, base, 9, n) | bb(s, base, 10, n) | bb(s, base, 11, n) |
   bb(s, base, 12, n) | bb(s, base, 13, n) | bb(s, base, 14, n) | bb(s, base, 15, n) |
   bb(s, base, 16, n) | bb(s, base, 17, n) | bb(s, base, 18, n) | bb(s, base, 19, n) |
   bb(s, base, 20, n) | bb(s, base, 21, n) | bb(s, base, 22, n) | bb(s, base, 23, n) |
   bb(s, base, 24, n) | bb(s, base, 25, n) | bb(s, base, 26, n) | bb(s, base, 27, n) |
   bb(s, base, 28, n) | bb(s, base, 29, n) | bb(s, base, 30, n) | bb(s, base, 31, n) |
   bb(s, base, n - 1, n)) != 0 ? 1 : 0;

fn name_is_dotdot(s:ints, base:int, n:int) -> int =
  (n == 1 && u8(s, base) == 46) ? 1 :
  (n == 2 && u8(s, base) == 46 && u8(s, base + 1) == 46) ? 1 : 0;

// ---------------------------------------------------------------------------
// JFFS2 Raw Node Stream Parser & Security Guards
// Nodetype allowlist (LE u16):
//   0xE001 (57345) = DIRENT
//   0xE002 (57346) = INODE
//   0x2003 (8195)  = CLEANMARKER
//   0x2004 (8196)  = PADDING
//   0xE006 (57350) = SUMMARY
//   0xE008 (57352) = XATTR
// Error codes:
//   0  = OK
//   1  = empty stream or truncated node header (<12 B remaining)
//   2  = invalid magic (expected 0x1985; 0x1984 rejected in strict mode)
//   3  = unknown/disallowed nodetype
//   4  = invalid totlen (<12, overflow, or > remaining buffer)
//   5  = zero hdr_crc
//   6  = invalid CLEANMARKER (totlen != 12)
//   7  = invalid INODE (totlen < 68, ino == 0, or isize > 16 MiB)
//   8  = invalid DIRENT (nsize==0, totlen < 40+nsize, NUL/'/', or "."/"..")
//   9  = node count cap exceeded (>24)
//   10 = trailing unaligned bytes (4-byte padded step exceeds in_len)
// ---------------------------------------------------------------------------
fn __l_fail(s:ints, code:int) -> ints = w(w(s, 1024, code), 1026, 1);

fn __l_type_ok(t:int) -> int =
  (t == 57345 || t == 57346 || t == 8195 || t == 8196 || t == 57350 || t == 57352) ? 1 : 0;

fn __l_count_slot(t:int) -> int =
  t == 57346 ? 1028 :
  t == 57345 ? 1029 :
  t == 8195  ? 1030 :
  t == 8196  ? 1031 :
  t == 57350 ? 1032 : 1033;

fn __l_advance(s:ints, off:int, in_len:int, ntype:int, totlen:int) -> ints =
  let step = ((totlen + 3) / 4) * 4 in
  let rem = in_len - off in
  step > rem ? __l_fail(s, 10) :
  let slot = __l_count_slot(ntype) in
  let s1 = w(w(w(w(w(s,
    slot, r(s, slot) + 1),
    1027, r(s, 1027) + 1),
    1034, ntype),
    1035, totlen),
    1025, off + step) in
  (off + step == in_len) ? w(s1, 1026, 1) : s1;

fn __l_check_inode(s:ints, off:int, in_len:int, ntype:int, totlen:int) -> ints =
  totlen < 68 ? __l_fail(s, 7) :
  u32_nz(s, off + 12) == 0 ? __l_fail(s, 7) :
  let isize = ru32_le_cap(s, off + 24) in
  isize > 16777216 ? __l_fail(s, 7) :
  __l_advance(s, off, in_len, ntype, totlen);

fn __l_check_dirent(s:ints, off:int, in_len:int, ntype:int, totlen:int) -> ints =
  totlen < 40 ? __l_fail(s, 8) :
  let nsize = u8(s, off + 32) in
  (nsize == 0 || totlen < 40 + nsize) ? __l_fail(s, 8) :
  name_is_dotdot(s, off + 40, nsize) == 1 ? __l_fail(s, 8) :
  name_has_bad(s, off + 40, nsize) == 1 ? __l_fail(s, 8) :
  __l_advance(s, off, in_len, ntype, totlen);

fn __l_check_body(s:ints, off:int, in_len:int, ntype:int, totlen:int) -> ints =
  ntype == 8195 ? (totlen != 12 ? __l_fail(s, 6) : __l_advance(s, off, in_len, ntype, totlen)) :
  ntype == 57346 ? __l_check_inode(s, off, in_len, ntype, totlen) :
  ntype == 57345 ? __l_check_dirent(s, off, in_len, ntype, totlen) :
  __l_advance(s, off, in_len, ntype, totlen);

fn __l_parse_node(s:ints, off:int, in_len:int) -> ints =
  (r(s, 1027) >= 24) ? __l_fail(s, 9) :
  (in_len - off < 12) ? __l_fail(s, 1) :
  let magic = ru16_le(s, off) in
  magic != 6533 ? __l_fail(s, 2) :
  let ntype = ru16_le(s, off + 2) in
  __l_type_ok(ntype) == 0 ? __l_fail(s, 3) :
  let totlen = ru32_le_cap(s, off + 4) in
  (totlen < 12 || totlen > 16777216 || totlen > in_len - off) ? __l_fail(s, 4) :
  u32_nz(s, off + 8) == 0 ? __l_fail(s, 5) :
  __l_check_body(s, off, in_len, ntype, totlen);

fn walk_step(s:ints, _i:int, in_len:int) -> ints =
  r(s, 1026) != 0 ? s :
  let off = r(s, 1025) in
  off == in_len ? w(s, 1026, 1) : __l_parse_node(s, off, in_len);

fn parse_jffs2(s:ints, in_len:int) -> ints =
  let s0 = w(zero_range(s, 1024, 13), 1036, in_len) in
  in_len == 0 ? __l_fail(s0, 1) :
  iterate(walk_step, 25, s0, in_len);

// ---------------------------------------------------------------------------
// Synthetic JFFS2 node builders (strictly linear)
// ---------------------------------------------------------------------------
fn put_hdr(s:ints, off:int, magic:int, ntype:int, totlen:int, crc:int) -> ints =
  wu32_le(wu32_le(wu16_le(wu16_le(s, off, magic), off + 2, ntype), off + 4, totlen), off + 8, crc);

fn put_cm(s:ints, off:int) -> ints = put_hdr(s, off, 6533, 8195, 12, 13107);
fn put_pad(s:ints, off:int, totlen:int) -> ints = put_hdr(s, off, 6533, 8196, totlen, 13107);
fn put_sum(s:ints, off:int, totlen:int) -> ints = put_hdr(s, off, 6533, 57350, totlen, 13107);
fn put_xattr(s:ints, off:int, totlen:int) -> ints = put_hdr(s, off, 6533, 57352, totlen, 13107);

fn put_inode(s:ints, off:int, totlen:int, ino:int, isize:int) -> ints =
  wu32_le(wu32_le(put_hdr(s, off, 6533, 57346, totlen, 13107), off + 12, ino), off + 24, isize);

fn put_dirent_raw(s:ints, off:int, totlen:int, nsize:int, b0:int, b1:int, b2:int) -> ints =
  wb1(wb1(wb1(wb1(put_hdr(s, off, 6533, 57345, totlen, 13107), off + 32, nsize), off + 40, b0), off + 41, b1), off + 42, b2);

fn put_cm_step(s:ints, i:int, _d:int) -> ints = put_cm(s, i * 12);

fn chk_eq(s:ints, idx:int, slot:int, expected:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == expected ? 1 : 0);

// ---------------------------------------------------------------------------
// Test suite: 42 checks (0..41)
// ---------------------------------------------------------------------------
fn run_h0(s:ints) -> ints =
  // 0: valid single CLEANMARKER (12 B)
  let s0 = chk_eq(parse_jffs2(put_cm(zero_range(s, 0, 128), 0), 12), 0, 1024, 0) in
  // 1: valid INODE (totlen=68, ino=2, isize=1024)
  let s1 = chk_eq(parse_jffs2(put_inode(zero_range(s0, 0, 128), 0, 68, 2, 1024), 68), 1, 1024, 0) in
  // 2: valid DIRENT "abc" (nsize=3, totlen=43, padded to 44)
  let s2 = chk_eq(parse_jffs2(put_dirent_raw(zero_range(s1, 0, 128), 0, 43, 3, 97, 98, 99), 44), 2, 1024, 0) in
  // 3: valid PADDING (totlen=16)
  let s3 = chk_eq(parse_jffs2(put_pad(zero_range(s2, 0, 128), 0, 16), 16), 3, 1024, 0) in
  // 4: valid SUMMARY (totlen=20)
  let s4 = chk_eq(parse_jffs2(put_sum(zero_range(s3, 0, 128), 0, 20), 20), 4, 1024, 0) in
  // 5: valid XATTR (totlen=24)
  let s5 = chk_eq(parse_jffs2(put_xattr(zero_range(s4, 0, 128), 0, 24), 24), 5, 1024, 0) in
  // 6: valid multi-node stream (CM + INODE + DIRENT + PAD = 12+68+44+16 = 140 B)
  let s6 = chk_eq(parse_jffs2(
    put_pad(put_dirent_raw(put_inode(put_cm(zero_range(s5, 0, 200), 0), 12, 68, 5, 512), 80, 43, 3, 97, 98, 99), 124, 16),
    140), 6, 1024, 0) in
  // 7: multi-node total nodes == 4
  let s7 = chk_eq(s6, 7, 1027, 4) in
  // 8: reject empty stream (in_len == 0)
  let s8 = chk_eq(parse_jffs2(s7, 0), 8, 1024, 1) in
  // 9: reject truncated header (in_len == 11)
  let s9 = chk_eq(parse_jffs2(put_cm(zero_range(s8, 0, 32), 0), 11), 9, 1024, 1) in
  // 10: reject truncated second node header (12 + 8 = 20)
  chk_eq(parse_jffs2(put_cm(zero_range(s9, 0, 32), 0), 20), 10, 1024, 1);

fn run_h1(s:ints) -> ints =
  // 11: reject legacy magic 0x1984 (6532)
  let s11 = chk_eq(parse_jffs2(put_hdr(zero_range(s, 0, 32), 0, 6532, 8195, 12, 13107), 12), 11, 1024, 2) in
  // 12: reject bad magic 0x0000
  let s12 = chk_eq(parse_jffs2(put_hdr(zero_range(s11, 0, 32), 0, 0, 8195, 12, 13107), 12), 12, 1024, 2) in
  // 13: reject bad magic 0xFFFF
  let s13 = chk_eq(parse_jffs2(put_hdr(zero_range(s12, 0, 32), 0, 65535, 8195, 12, 13107), 12), 13, 1024, 2) in
  // 14: reject unknown nodetype 0xE009
  let s14 = chk_eq(parse_jffs2(put_hdr(zero_range(s13, 0, 32), 0, 6533, 57353, 12, 13107), 12), 14, 1024, 3) in
  // 15: reject unknown nodetype 0x0000
  let s15 = chk_eq(parse_jffs2(put_hdr(zero_range(s14, 0, 32), 0, 6533, 0, 12, 13107), 12), 15, 1024, 3) in
  // 16: reject totlen == 0
  let s16 = chk_eq(parse_jffs2(put_hdr(zero_range(s15, 0, 32), 0, 6533, 8196, 0, 13107), 12), 16, 1024, 4) in
  // 17: reject totlen == 11 (< 12)
  let s17 = chk_eq(parse_jffs2(put_hdr(zero_range(s16, 0, 32), 0, 6533, 8196, 11, 13107), 12), 17, 1024, 4) in
  // 18: reject totlen > remaining buffer (totlen=20, len=16)
  let s18 = chk_eq(parse_jffs2(put_hdr(zero_range(s17, 0, 32), 0, 6533, 8196, 20, 13107), 16), 18, 1024, 4) in
  // 19: reject totlen high-bit overflow (0x80000000)
  let s19 = chk_eq(parse_jffs2(wb1(put_hdr(zero_range(s18, 0, 32), 0, 6533, 8196, 12, 13107), 7, 128), 12), 19, 1024, 4) in
  // 20: reject zero hdr_crc
  let s20 = chk_eq(parse_jffs2(put_hdr(zero_range(s19, 0, 32), 0, 6533, 8195, 12, 0), 12), 20, 1024, 5) in
  // 21: reject CLEANMARKER totlen == 16 (!= 12)
  chk_eq(parse_jffs2(put_hdr(zero_range(s20, 0, 32), 0, 6533, 8195, 16, 13107), 16), 21, 1024, 6);

fn run_s0(s:ints) -> ints =
  // 22: reject INODE totlen == 67 (< 68)
  let s22 = chk_eq(parse_jffs2(put_inode(zero_range(s, 0, 128), 0, 67, 1, 0), 68), 22, 1024, 7) in
  // 23: reject INODE ino == 0
  let s23 = chk_eq(parse_jffs2(put_inode(zero_range(s22, 0, 128), 0, 68, 0, 0), 68), 23, 1024, 7) in
  // 24: reject INODE isize > 16 MiB (0x01000001)
  let s24 = chk_eq(parse_jffs2(wb1(put_inode(zero_range(s23, 0, 128), 0, 68, 1, 1), 27, 1), 68), 24, 1024, 7) in
  // 25: accept INODE isize == 16 MiB exact (0x01000000)
  let s25 = chk_eq(parse_jffs2(wb1(put_inode(zero_range(s24, 0, 128), 0, 68, 1, 0), 27, 1), 68), 25, 1024, 0) in
  // 26: reject DIRENT totlen == 39 (< 40)
  let s26 = chk_eq(parse_jffs2(put_dirent_raw(zero_range(s25, 0, 128), 0, 39, 1, 97, 0, 0), 40), 26, 1024, 8) in
  // 27: reject DIRENT nsize == 0
  let s27 = chk_eq(parse_jffs2(put_dirent_raw(zero_range(s26, 0, 128), 0, 40, 0, 0, 0, 0), 40), 27, 1024, 8) in
  // 28: reject DIRENT totlen < 40 + nsize (nsize=5, totlen=44)
  let s28 = chk_eq(parse_jffs2(put_dirent_raw(zero_range(s27, 0, 128), 0, 44, 5, 97, 98, 99), 44), 28, 1024, 8) in
  // 29: reject DIRENT name containing NUL ("a\0c")
  let s29 = chk_eq(parse_jffs2(put_dirent_raw(zero_range(s28, 0, 128), 0, 43, 3, 97, 0, 99), 44), 29, 1024, 8) in
  // 30: reject DIRENT name containing '/' ("a/b")
  let s30 = chk_eq(parse_jffs2(put_dirent_raw(zero_range(s29, 0, 128), 0, 43, 3, 97, 47, 98), 44), 30, 1024, 8) in
  // 31: reject DIRENT name "."
  chk_eq(parse_jffs2(put_dirent_raw(zero_range(s30, 0, 128), 0, 41, 1, 46, 0, 0), 44), 31, 1024, 8);

fn run_s1(s:ints) -> ints =
  // 32: reject DIRENT name ".."
  let s32 = chk_eq(parse_jffs2(put_dirent_raw(zero_range(s, 0, 128), 0, 42, 2, 46, 46, 0), 44), 32, 1024, 8) in
  // 33: reject unaligned trailing DIRENT (totlen=43, in_len=43 instead of 44)
  let s33 = chk_eq(parse_jffs2(put_dirent_raw(zero_range(s32, 0, 128), 0, 43, 3, 97, 98, 99), 43), 33, 1024, 10) in
  // 34: accept exact max 24 CLEANMARKER nodes (24*12 = 288 B)
  let s34 = chk_eq(parse_jffs2(iterate(put_cm_step, 24, zero_range(s33, 0, 320), 0), 288), 34, 1024, 0) in
  // 35: reject 25 CLEANMARKER nodes (>24 cap, 25*12 = 300 B)
  let s35 = chk_eq(parse_jffs2(iterate(put_cm_step, 25, zero_range(s34, 0, 320), 0), 300), 35, 1024, 9) in
  // 36..41: verify per-node counts on valid 6-node stream (CM+INODE+DIRENT+PAD+SUM+XATTR)
  // offsets: CM=0(12), INODE=12(68), DIRENT=80(43->44), PAD=124(16), SUM=140(12), XATTR=152(16) => total 168
  let s36 = chk_eq(parse_jffs2(
    put_xattr(put_sum(put_pad(put_dirent_raw(put_inode(put_cm(zero_range(s35, 0, 200), 0),
      12, 68, 7, 256), 80, 43, 3, 120, 121, 122), 124, 16), 140, 12), 152, 16),
    168), 36, 1028, 1) in
  let s37 = chk_eq(s36, 37, 1029, 1) in
  let s38 = chk_eq(s37, 38, 1030, 1) in
  let s39 = chk_eq(s38, 39, 1031, 1) in
  let s40 = chk_eq(s39, 40, 1032, 1) in
  chk_eq(s40, 41, 1033, 1);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985] (42 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1246122802);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_s1(run_s0(run_h1(run_h0(zero_range(s, 7936, 50))))), 0));
