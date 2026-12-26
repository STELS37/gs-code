// ---------------------------------------------------------------------------
// Apple APFS Container Superblock ("NXSB") Guard (Pure-GS Zero-Libc)
// ---------------------------------------------------------------------------
// Strict single-use linear s:ints, no recursion, no nested iterate,
// no signed i32 bit-31 shifts, no `record` identifier, no eager ints_set
// inside nested ternaries. Zero libc.
//
// Region layout (8192 i32 slots):
//   0..4095     APFS container superblock buffer (1 byte per slot)
//   7000..7015  parser state:
//     7000 = err (0=OK)
//     7001 = block_size
//     7002 = block_count (lo32 safe)
//     7003 = xp_desc_blocks
//     7004 = xp_data_blocks
//     7005 = xp_desc_base
//     7006 = xp_data_base
//     7007 = max_file_systems
//     7008 = uuid_nz (1 if non-zero)
//   7936..7985  Gate summary + 42 per-check flags:
//     7936 = ok (1/0)
//     7937 = passed (42)
//     7938 = total (42)
//     7939 = last_fail_id (0)
//     7940 = hdr_ok (1)
//     7941 = sec_ok (1)
//     7942 = e2e_ok (1)
//     7943 = magic 0x4E585342 ("NXSB" = 1314411330)
//     7944..7985 = checks 1..42
//
// Error codes:
//   0  = OK
//   1  = buf_len < 184
//   2  = o_xid == 0
//   3  = o_type & 0xFFFF != 1 (OBJECT_TYPE_NX_SUPERBLOCK)
//   4  = bad magic (not "NXSB" at offset 32)
//   5  = invalid nx_block_size (must be power-of-2 in 4096..65536)
//   6  = nx_block_count == 0 or high32/bit-31 overflow
//   7  = nx_uuid is all zeros
//   8  = nx_xp_desc_blocks == 0, bit-31 set, or >= block_count
//   9  = nx_xp_data_blocks == 0, bit-31 set, or >= block_count
//   10 = nx_xp_desc_base high32/bit-31 overflow or past block_count
//   11 = nx_xp_data_base high32/bit-31 overflow or past block_count
//   12 = xp_desc and xp_data ranges overlap
//   13 = nx_omap_oid == 0
//   14 = nx_max_file_systems out of range (1..100)
//   15 = xp_desc_len > xp_desc_blocks or xp_data_len > xp_data_blocks

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn u16_le(s:ints, off:int) -> int = r(s, off) + r(s, off + 1) * 256;

// Safe positive LE32 reader: rejects bit-31 (>= 128 in MSB byte) to avoid signed shift/overflow
fn u32_le_safe(s:ints, off:int) -> int =
  let b0 = r(s, off) in
  let b1 = r(s, off + 1) in
  let b2 = r(s, off + 2) in
  let b3 = r(s, off + 3) in
  (b3 >= 128) ? -1 : (b0 + b1 * 256 + b2 * 65536 + b3 * 16777216);

fn u64_hi0(s:ints, off:int) -> int =
  (r(s, off + 4) == 0 && r(s, off + 5) == 0 && r(s, off + 6) == 0 && r(s, off + 7) == 0) ? 1 : 0;

fn u64_nz(s:ints, off:int) -> int =
  (r(s, off) != 0 || r(s, off + 1) != 0 || r(s, off + 2) != 0 || r(s, off + 3) != 0 ||
   r(s, off + 4) != 0 || r(s, off + 5) != 0 || r(s, off + 6) != 0 || r(s, off + 7) != 0) ? 1 : 0;

fn check_magic(s:ints) -> int =
  (r(s, 32) == 78 && r(s, 33) == 88 && r(s, 34) == 83 && r(s, 35) == 66) ? 1 : 0;

fn is_valid_bs(bs:int) -> int =
  (bs == 4096 || bs == 8192 || bs == 16384 || bs == 32768 || bs == 65536) ? 1 : 0;

fn uuid_step(s:ints, i:int, dummy:int) -> ints =
  let cur = r(s, 7008) in
  let nz = (r(s, 72 + i) != 0) ? 1 : 0 in
  w(s, 7008, (cur == 1 || nz == 1) ? 1 : 0);

fn __l_store_ok(s:ints, bs:int, bc:int, dblk:int, ablk:int, dbase:int, abase:int, mfs:int) -> ints =
  w(w(w(w(w(w(w(s, 7001, bs), 7002, bc), 7003, dblk), 7004, ablk), 7005, dbase), 7006, abase), 7007, mfs);

fn __l_chk_tail(s:ints, bs:int, bc:int, dblk:int, ablk:int, dbase:int, abase:int) -> ints =
  let mfs = u32_le_safe(s, 180) in
  let dlen = u32_le_safe(s, 140) in
  let alen = u32_le_safe(s, 148) in
  (u64_nz(s, 160) == 0) ? w(s, 7000, 13) :
  (mfs < 1 || mfs > 100) ? w(s, 7000, 14) :
  (dlen < 0 || dlen > dblk || alen < 0 || alen > ablk) ? w(s, 7000, 15) :
  __l_store_ok(s, bs, bc, dblk, ablk, dbase, abase, mfs);

fn __l_chk_xp(s:ints, bs:int, bc:int) -> ints =
  let dblk = u32_le_safe(s, 104) in
  let ablk = u32_le_safe(s, 108) in
  let dbase = u32_le_safe(s, 112) in
  let abase = u32_le_safe(s, 120) in
  (dblk <= 0 || dblk >= bc) ? w(s, 7000, 8) :
  (ablk <= 0 || ablk >= bc) ? w(s, 7000, 9) :
  (u64_hi0(s, 112) == 0 || dbase < 0 || dblk > bc - dbase) ? w(s, 7000, 10) :
  (u64_hi0(s, 120) == 0 || abase < 0 || ablk > bc - abase) ? w(s, 7000, 11) :
  (dbase < abase + ablk && abase < dbase + dblk) ? w(s, 7000, 12) :
  __l_chk_tail(s, bs, bc, dblk, ablk, dbase, abase);

fn __l_after_uuid(s:ints, bs:int, bc:int) -> ints =
  (r(s, 7008) == 0) ? w(s, 7000, 7) :
  __l_chk_xp(s, bs, bc);

fn __l_chk_body(s:ints) -> ints =
  let bs = u32_le_safe(s, 36) in
  let bc = u32_le_safe(s, 40) in
  (u64_nz(s, 16) == 0) ? w(s, 7000, 2) :
  (u16_le(s, 24) != 1) ? w(s, 7000, 3) :
  (check_magic(s) == 0) ? w(s, 7000, 4) :
  (is_valid_bs(bs) == 0) ? w(s, 7000, 5) :
  (u64_hi0(s, 40) == 0 || bc <= 0) ? w(s, 7000, 6) :
  __l_after_uuid(iterate(uuid_step, 16, s, 0), bs, bc);

fn parse_apfs(s:ints, buf_len:int) -> ints =
  let s0 = zero_range(s, 7000, 16) in
  (buf_len < 184) ? w(s0, 7000, 1) :
  __l_chk_body(s0);

// ---- Builders ----
fn wr_u32(s:ints, off:int, v:int) -> ints =
  let b0 = v % 256 in
  let t1 = v / 256 in
  let b1 = t1 % 256 in
  let t2 = t1 / 256 in
  let b2 = t2 % 256 in
  let b3 = t2 / 256 in
  w(w(w(w(s, off, b0), off + 1, b1), off + 2, b2), off + 3, b3);

fn wr_u64(s:ints, off:int, v:int) -> ints =
  wr_u32(wr_u32(s, off, v), off + 4, 0);

fn build_valid(s:ints) -> ints =
  let a = zero_range(s, 0, 256) in
  let b = wr_u64(wr_u64(wr_u64(a, 8, 1), 16, 42), 40, 1024) in
  let c = w(w(b, 24, 1), 27, 128) in
  let d = w(w(w(w(c, 32, 78), 33, 88), 34, 83), 35, 66) in
  let e = wr_u32(d, 36, 4096) in
  let f = w(w(e, 72, 161), 87, 254) in
  let g = wr_u32(wr_u32(f, 104, 16), 108, 32) in
  let h = wr_u64(wr_u64(g, 112, 1), 120, 17) in
  let i = wr_u32(wr_u32(h, 140, 4), 148, 8) in
  wr_u32(wr_u64(i, 160, 100), 180, 100);

// Check helpers
fn chk(s:ints, cid:int, exp:int) -> ints =
  let ok = (r(s, 7000) == exp) ? 1 : 0 in
  let p = r(s, 7937) + ok in
  let t = r(s, 7938) + 1 in
  let lf = (ok == 0 && r(s, 7939) == 0) ? cid : r(s, 7939) in
  w(w(w(w(s, 7937, p), 7938, t), 7939, lf), 7943 + cid, ok);

fn chk_bs(s:ints, cid:int, exp:int, bs:int) -> ints =
  let ok = (r(s, 7000) == exp && r(s, 7001) == bs) ? 1 : 0 in
  let p = r(s, 7937) + ok in
  let t = r(s, 7938) + 1 in
  let lf = (ok == 0 && r(s, 7939) == 0) ? cid : r(s, 7939) in
  w(w(w(w(s, 7937, p), 7938, t), 7939, lf), 7943 + cid, ok);

fn tests_1_14(s:ints) -> ints =
  let s1  = chk_bs(parse_apfs(build_valid(s), 256), 1, 0, 4096) in
  let s2  = chk_bs(parse_apfs(wr_u32(build_valid(s1), 36, 8192), 256), 2, 0, 8192) in
  let s3  = chk_bs(parse_apfs(wr_u32(build_valid(s2), 36, 16384), 256), 3, 0, 16384) in
  let s4  = chk_bs(parse_apfs(wr_u32(build_valid(s3), 36, 32768), 256), 4, 0, 32768) in
  let s5  = chk_bs(parse_apfs(wr_u32(build_valid(s4), 36, 65536), 256), 5, 0, 65536) in
  let s6  = chk(parse_apfs(build_valid(s5), 184), 6, 0) in
  let s7  = chk(parse_apfs(wr_u32(build_valid(s6), 180, 1), 256), 7, 0) in
  let s8  = chk(parse_apfs(wr_u64(wr_u64(build_valid(s7), 112, 100), 120, 1), 256), 8, 0) in
  let s9  = chk(parse_apfs(wr_u32(build_valid(s8), 24, 1), 256), 9, 0) in
  let s10 = chk(parse_apfs(wr_u64(wr_u64(build_valid(s9), 112, 1), 120, 17), 256), 10, 0) in
  let s11 = chk(parse_apfs(w(wr_u64(build_valid(s10), 16, 0), 20, 1), 256), 11, 0) in
  let s12 = chk(parse_apfs(build_valid(s11), 0), 12, 1) in
  let s13 = chk(parse_apfs(build_valid(s12), 183), 13, 1) in
  chk(parse_apfs(wr_u64(build_valid(s13), 16, 0), 256), 14, 2);

fn tests_15_28(s:ints) -> ints =
  let s15 = chk(parse_apfs(w(build_valid(s), 24, 0), 256), 15, 3) in
  let s16 = chk(parse_apfs(w(build_valid(s15), 24, 2), 256), 16, 3) in
  let s17 = chk(parse_apfs(w(build_valid(s16), 25, 1), 256), 17, 3) in
  let s18 = chk(parse_apfs(w(build_valid(s17), 32, 0), 256), 18, 4) in
  let s19 = chk(parse_apfs(w(build_valid(s18), 35, 88), 256), 19, 4) in
  let s20 = chk(parse_apfs(wr_u32(build_valid(s19), 36, 0), 256), 20, 5) in
  let s21 = chk(parse_apfs(wr_u32(build_valid(s20), 36, 2048), 256), 21, 5) in
  let s22 = chk(parse_apfs(wr_u32(build_valid(s21), 36, 12288), 256), 22, 5) in
  let s23 = chk(parse_apfs(wr_u32(build_valid(s22), 36, 131072), 256), 23, 5) in
  let s24 = chk(parse_apfs(w(wr_u32(build_valid(s23), 36, 0), 39, 128), 256), 24, 5) in
  let s25 = chk(parse_apfs(wr_u64(build_valid(s24), 40, 0), 256), 25, 6) in
  let s26 = chk(parse_apfs(w(build_valid(s25), 44, 1), 256), 26, 6) in
  let s27 = chk(parse_apfs(w(build_valid(s26), 43, 128), 256), 27, 6) in
  chk(parse_apfs(zero_range(build_valid(s27), 72, 16), 256), 28, 7);

fn tests_29_42(s:ints) -> ints =
  let s29 = chk(parse_apfs(wr_u32(build_valid(s), 104, 0), 256), 29, 8) in
  let s30 = chk(parse_apfs(wr_u32(build_valid(s29), 104, 1024), 256), 30, 8) in
  let s31 = chk(parse_apfs(w(build_valid(s30), 107, 128), 256), 31, 8) in
  let s32 = chk(parse_apfs(wr_u32(build_valid(s31), 108, 0), 256), 32, 9) in
  let s33 = chk(parse_apfs(wr_u32(build_valid(s32), 108, 2000), 256), 33, 9) in
  let s34 = chk(parse_apfs(wr_u64(build_valid(s33), 112, 1020), 256), 34, 10) in
  let s35 = chk(parse_apfs(w(build_valid(s34), 116, 1), 256), 35, 10) in
  let s36 = chk(parse_apfs(wr_u64(build_valid(s35), 120, 1000), 256), 36, 11) in
  let s37 = chk(parse_apfs(w(build_valid(s36), 124, 1), 256), 37, 11) in
  let s38 = chk(parse_apfs(wr_u64(wr_u64(build_valid(s37), 112, 1), 120, 16), 256), 38, 12) in
  let s39 = chk(parse_apfs(wr_u64(wr_u64(build_valid(s38), 112, 1), 120, 1), 256), 39, 12) in
  let s40 = chk(parse_apfs(wr_u64(build_valid(s39), 160, 0), 256), 40, 13) in
  let s41 = chk(parse_apfs(wr_u32(build_valid(s40), 180, 101), 256), 41, 14) in
  chk(parse_apfs(wr_u32(build_valid(s41), 140, 17), 256), 42, 15);

fn finalize(s:ints) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let ok = (passed == 42 && total == 42) ? 1 : 0 in
  // 0x4E585342 = "NXSB" = 1314411330
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1314411330);

fn main(s:ints) -> ints =
  finalize(tests_29_42(tests_15_28(tests_1_14(zero_range(s, 7936, 64)))));
