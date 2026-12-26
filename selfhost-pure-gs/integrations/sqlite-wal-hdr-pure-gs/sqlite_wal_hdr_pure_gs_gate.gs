// ---------------------------------------------------------------------------
// SQLite3 Write-Ahead Log (WAL) Header & Frame Guard (Pure-GS Zero-Libc)
// ---------------------------------------------------------------------------
// Strict single-use linear s:ints, no recursion, no nested iterate,
// no signed i32 bit-31 shifts, no `record` identifier, no eager ints_set
// inside nested ternaries. Zero libc.
//
// Region layout (16384 i32 slots):
//   0..12287      SQLite3 WAL binary buffer (1 byte per slot; fits 17+ x 536B frames)
//   14000..14019  parser state:
//     14000 = err (0=OK)
//     14001 = buf_len
//     14002 = page_size
//     14003 = stride (24 + page_size)
//     14004 = endian_mode (1=BE 0x377F0682, 2=LE 0x377F0683)
//     14005 = pos (current frame byte offset)
//     14006 = frame_cnt
//     14007 = commit_cnt
//     14008 = max_pgno (max page number seen in current uncommitted txn)
//     14009 = last_db_size (last commit db_size_after_commit)
//     14010 = done (1 when pos == buf_len)
//     14011 = strict_commit (1 = require commit frame? optional)
//   15936..15985  Gate summary + 42 per-check flags:
//     15936 = ok (1/0)
//     15937 = passed (42)
//     15938 = total (42)
//     15939 = last_fail_id (0)
//     15940 = hdr_ok (1)
//     15941 = sec_ok (1)
//     15942 = e2e_ok (1)
//     15943 = magic 0x57414C31 ("WAL1" = 1463897137)
//     15944..15985 = checks 1..42
//
// Error codes:
//   0  = OK
//   1  = buf_len < 32
//   2  = invalid WAL magic (must be 0x377F0682 or 0x377F0683)
//   3  = invalid format_version (must be 3007000)
//   4  = invalid page_size (must be power-of-2 in 512..65536)
//   5  = truncated frame header (< 24 bytes remaining)
//   6  = truncated frame payload (< stride bytes remaining)
//   7  = frame page_number == 0 or bit-31 overflow
//   8  = frame salt1 mismatch
//   9  = frame salt2 mismatch
//   10 = frame db_size_after_commit bit-31 overflow or < max_pgno in txn
//   11 = frame count cap exceeded (> 16 frames)
//   12 = trailing bytes / incomplete consumption

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

// Safe positive BE32 reader: rejects MSB >= 128 to avoid signed bit-31 shifts
fn be32_safe(s:ints, off:int) -> int =
  let b0 = r(s, off) in
  let b1 = r(s, off + 1) in
  let b2 = r(s, off + 2) in
  let b3 = r(s, off + 3) in
  (b0 >= 128) ? -1 : (b0 * 16777216 + b1 * 65536 + b2 * 256 + b3);

fn check_magic_be(s:ints) -> int =
  (r(s, 0) == 55 && r(s, 1) == 127 && r(s, 2) == 6 && r(s, 3) == 130) ? 1 : 0;

fn check_magic_le(s:ints) -> int =
  (r(s, 0) == 55 && r(s, 1) == 127 && r(s, 2) == 6 && r(s, 3) == 131) ? 1 : 0;

fn check_ver(s:ints) -> int =
  (r(s, 4) == 0 && r(s, 5) == 45 && r(s, 6) == 226 && r(s, 7) == 24) ? 1 : 0;

fn is_valid_ps(ps:int) -> int =
  (ps == 512 || ps == 1024 || ps == 2048 || ps == 4096 ||
   ps == 8192 || ps == 16384 || ps == 32768 || ps == 65536) ? 1 : 0;

fn salt_eq(s:ints, off1:int, off2:int) -> int =
  (r(s, off1) == r(s, off2) && r(s, off1 + 1) == r(s, off2 + 1) &&
   r(s, off1 + 2) == r(s, off2 + 2) && r(s, off1 + 3) == r(s, off2 + 3)) ? 1 : 0;

fn __l_adv_frame(s:ints, pg:int, dbsz:int) -> ints =
  let stride = r(s, 14003) in
  let np = r(s, 14005) + stride in
  let fc = r(s, 14006) + 1 in
  let is_c = (dbsz > 0) ? 1 : 0 in
  let cc = r(s, 14007) + is_c in
  let mp_in = (pg > r(s, 14008)) ? pg : r(s, 14008) in
  let mp = (dbsz > 0) ? 0 : mp_in in
  let lds = (dbsz > 0) ? dbsz : r(s, 14009) in
  let dn = (np == r(s, 14001)) ? 1 : 0 in
  w(w(w(w(w(w(s, 14005, np), 14006, fc), 14007, cc), 14008, mp), 14009, lds), 14010, dn);

fn __l_chk_frame(s:ints, off:int, rem:int) -> ints =
  let stride = r(s, 14003) in
  let pg = be32_safe(s, off) in
  let dbsz = be32_safe(s, off + 4) in
  let cur_max = (pg > r(s, 14008)) ? pg : r(s, 14008) in
  (rem < 24) ? w(s, 14000, 5) :
  (rem < stride) ? w(s, 14000, 6) :
  (r(s, 14006) >= 16) ? w(s, 14000, 11) :
  (pg <= 0) ? w(s, 14000, 7) :
  (salt_eq(s, off + 8, 16) == 0) ? w(s, 14000, 8) :
  (salt_eq(s, off + 12, 20) == 0) ? w(s, 14000, 9) :
  (dbsz < 0) ? w(s, 14000, 10) :
  (dbsz > 0 && dbsz < cur_max) ? w(s, 14000, 10) :
  __l_adv_frame(s, pg, dbsz);

// Iterate 17 steps so a 17th frame triggers err=11
fn frame_step(s:ints, i:int, dummy:int) -> ints =
  let off = r(s, 14005) in
  let blen = r(s, 14001) in
  (r(s, 14000) != 0 || r(s, 14010) == 1) ? s :
  __l_chk_frame(s, off, blen - off);

fn __l_after_frames(s:ints) -> ints =
  (r(s, 14000) != 0) ? s :
  (r(s, 14005) != r(s, 14001)) ? w(s, 14000, 12) :
  s;

fn __l_init_frames(s:ints, em:int, ps:int, blen:int) -> ints =
  let st = w(w(w(w(w(s, 14002, ps), 14003, 24 + ps), 14004, em), 14005, 32), 14010, (blen == 32) ? 1 : 0) in
  __l_after_frames(iterate(frame_step, 17, st, 0));

fn __l_chk_hdr(s:ints, blen:int) -> ints =
  let is_be = check_magic_be(s) in
  let is_le = check_magic_le(s) in
  let em = (is_be == 1) ? 1 : (is_le == 1) ? 2 : 0 in
  let ps = be32_safe(s, 8) in
  (em == 0) ? w(s, 14000, 2) :
  (check_ver(s) == 0) ? w(s, 14000, 3) :
  (is_valid_ps(ps) == 0) ? w(s, 14000, 4) :
  __l_init_frames(s, em, ps, blen);

fn parse_wal(s:ints, buf_len:int) -> ints =
  let s0 = w(zero_range(s, 14000, 20), 14001, buf_len) in
  (buf_len < 32) ? w(s0, 14000, 1) :
  __l_chk_hdr(s0, buf_len);

// ---- Builders ----
fn wr_be32(s:ints, off:int, v:int) -> ints =
  let b3 = v % 256 in
  let t1 = v / 256 in
  let b2 = t1 % 256 in
  let t2 = t1 / 256 in
  let b1 = t2 % 256 in
  let b0 = t2 / 256 in
  w(w(w(w(s, off, b0), off + 1, b1), off + 2, b2), off + 3, b3);

fn wr_wal_hdr(s:ints, is_le:int, ps:int) -> ints =
  let a = w(w(w(w(zero_range(s, 0, 32), 0, 55), 1, 127), 2, 6), 3, (is_le == 1) ? 131 : 130) in
  let b = w(w(w(w(a, 4, 0), 5, 45), 6, 226), 7, 24) in
  let c = wr_be32(b, 8, ps) in
  let d = wr_be32(c, 12, 1) in
  let e = w(w(w(w(d, 16, 170), 17, 187), 18, 204), 19, 221) in
  w(w(w(w(e, 20, 17), 21, 34), 22, 51), 23, 68);

fn wr_frame(s:ints, off:int, pg:int, dbsz:int, ps:int) -> ints =
  let a = wr_be32(wr_be32(s, off, pg), off + 4, dbsz) in
  let b = w(w(w(w(a, off + 8, 170), off + 9, 187), off + 10, 204), off + 11, 221) in
  let c = w(w(w(w(b, off + 12, 17), off + 13, 34), off + 14, 51), off + 15, 68) in
  zero_range(c, off + 16, 8 + ps);

fn wr_n_frames_step(s:ints, i:int, dummy:int) -> ints =
  wr_frame(s, 32 + i * 536, i + 1, i + 1, 512);

fn build_n_512(s:ints, n:int) -> ints =
  iterate(wr_n_frames_step, n, wr_wal_hdr(s, 0, 512), 0);

// Check helpers
fn chk(s:ints, cid:int, exp:int) -> ints =
  let ok = (r(s, 14000) == exp) ? 1 : 0 in
  let p = r(s, 15937) + ok in
  let t = r(s, 15938) + 1 in
  let lf = (ok == 0 && r(s, 15939) == 0) ? cid : r(s, 15939) in
  w(w(w(w(s, 15937, p), 15938, t), 15939, lf), 15943 + cid, ok);

fn chk_fc(s:ints, cid:int, exp:int, fc:int, cc:int) -> ints =
  let ok = (r(s, 14000) == exp && r(s, 14006) == fc && r(s, 14007) == cc) ? 1 : 0 in
  let p = r(s, 15937) + ok in
  let t = r(s, 15938) + 1 in
  let lf = (ok == 0 && r(s, 15939) == 0) ? cid : r(s, 15939) in
  w(w(w(w(s, 15937, p), 15938, t), 15939, lf), 15943 + cid, ok);

fn tests_1_14(s:ints) -> ints =
  let s1  = chk_fc(parse_wal(wr_wal_hdr(s, 0, 4096), 32), 1, 0, 0, 0) in
  let s2  = chk_fc(parse_wal(wr_wal_hdr(s1, 1, 4096), 32), 2, 0, 0, 0) in
  let s3  = chk(parse_wal(wr_wal_hdr(s2, 0, 512), 32), 3, 0) in
  let s4  = chk(parse_wal(wr_wal_hdr(s3, 0, 1024), 32), 4, 0) in
  let s5  = chk(parse_wal(wr_wal_hdr(s4, 0, 2048), 32), 5, 0) in
  let s6  = chk(parse_wal(wr_wal_hdr(s5, 0, 8192), 32), 6, 0) in
  let s7  = chk(parse_wal(wr_wal_hdr(s6, 0, 16384), 32), 7, 0) in
  let s8  = chk(parse_wal(wr_wal_hdr(s7, 0, 32768), 32), 8, 0) in
  let s9  = chk(parse_wal(wr_wal_hdr(s8, 0, 65536), 32), 9, 0) in
  let s10 = chk_fc(parse_wal(wr_frame(wr_wal_hdr(s9, 0, 512), 32, 1, 1, 512), 32 + 536), 10, 0, 1, 1) in
  let s11 = chk_fc(parse_wal(wr_frame(wr_frame(wr_wal_hdr(s10, 0, 512), 32, 1, 0, 512), 568, 2, 2, 512), 32 + 1072), 11, 0, 2, 1) in
  let s12 = chk_fc(parse_wal(wr_frame(wr_frame(wr_wal_hdr(s11, 1, 512), 32, 3, 5, 512), 568, 1, 5, 512), 32 + 1072), 12, 0, 2, 2) in
  let s13 = chk_fc(parse_wal(build_n_512(s12, 16), 32 + 16 * 536), 13, 0, 16, 16) in
  chk(parse_wal(build_n_512(s13, 17), 32 + 17 * 536), 14, 11);

fn tests_15_28(s:ints) -> ints =
  let s15 = chk(parse_wal(s, 0), 15, 1) in
  let s16 = chk(parse_wal(s15, 31), 16, 1) in
  let s17 = chk(parse_wal(w(wr_wal_hdr(s16, 0, 4096), 0, 0), 32), 17, 2) in
  let s18 = chk(parse_wal(w(wr_wal_hdr(s17, 0, 4096), 3, 132), 32), 18, 2) in
  let s19 = chk(parse_wal(w(wr_wal_hdr(s18, 0, 4096), 3, 129), 32), 19, 2) in
  let s20 = chk(parse_wal(w(wr_wal_hdr(s19, 0, 4096), 7, 25), 32), 20, 3) in
  let s21 = chk(parse_wal(wr_be32(wr_wal_hdr(s20, 0, 4096), 4, 3006000), 32), 21, 3) in
  let s22 = chk(parse_wal(wr_wal_hdr(s21, 0, 0), 32), 22, 4) in
  let s23 = chk(parse_wal(wr_wal_hdr(s22, 0, 256), 32), 23, 4) in
  let s24 = chk(parse_wal(wr_wal_hdr(s23, 0, 3000), 32), 24, 4) in
  let s25 = chk(parse_wal(wr_wal_hdr(s24, 0, 131072), 32), 25, 4) in
  let s26 = chk(parse_wal(w(wr_wal_hdr(s25, 0, 4096), 8, 128), 32), 26, 4) in
  let s27 = chk(parse_wal(wr_wal_hdr(s26, 0, 512), 40), 27, 5) in
  chk(parse_wal(wr_wal_hdr(s27, 0, 512), 55), 28, 5);

fn tests_29_42(s:ints) -> ints =
  let s29 = chk(parse_wal(wr_frame(wr_wal_hdr(s, 0, 512), 32, 1, 1, 512), 32 + 24), 29, 6) in
  let s30 = chk(parse_wal(wr_frame(wr_wal_hdr(s29, 0, 512), 32, 1, 1, 512), 32 + 535), 30, 6) in
  let s31 = chk(parse_wal(wr_frame(wr_wal_hdr(s30, 0, 512), 32, 0, 1, 512), 32 + 536), 31, 7) in
  let s32 = chk(parse_wal(w(wr_frame(wr_wal_hdr(s31, 0, 512), 32, 1, 1, 512), 32, 128), 32 + 536), 32, 7) in
  let s33 = chk(parse_wal(w(wr_frame(wr_wal_hdr(s32, 0, 512), 32, 1, 1, 512), 32 + 8, 1), 32 + 536), 33, 8) in
  let s34 = chk(parse_wal(w(wr_frame(wr_wal_hdr(s33, 0, 512), 32, 1, 1, 512), 32 + 11, 0), 32 + 536), 34, 8) in
  let s35 = chk(parse_wal(w(wr_frame(wr_wal_hdr(s34, 0, 512), 32, 1, 1, 512), 32 + 12, 99), 32 + 536), 35, 9) in
  let s36 = chk(parse_wal(w(wr_frame(wr_wal_hdr(s35, 0, 512), 32, 1, 1, 512), 32 + 15, 0), 32 + 536), 36, 9) in
  let s37 = chk(parse_wal(wr_frame(wr_wal_hdr(s36, 0, 512), 32, 5, 4, 512), 32 + 536), 37, 10) in
  let s38 = chk(parse_wal(wr_frame(wr_frame(wr_wal_hdr(s37, 0, 512), 32, 10, 0, 512), 568, 2, 5, 512), 32 + 1072), 38, 10) in
  let s39 = chk(parse_wal(w(wr_frame(wr_wal_hdr(s38, 0, 512), 32, 1, 1, 512), 32 + 4, 128), 32 + 536), 39, 10) in
  let s40 = chk(parse_wal(wr_frame(wr_wal_hdr(s39, 0, 512), 32, 1, 1, 512), 32 + 536 + 10), 40, 5) in
  let s41 = chk(parse_wal(wr_frame(wr_wal_hdr(s40, 0, 1024), 32, 2, 0, 1024), 32 + 1048), 41, 0) in
  chk_fc(parse_wal(wr_frame(wr_wal_hdr(s41, 0, 2048), 32, 1, 10, 2048), 32 + 2072), 42, 0, 1, 1);

fn finalize(s:ints) -> ints =
  let passed = r(s, 15937) in
  let total = r(s, 15938) in
  let ok = (passed == 42 && total == 42) ? 1 : 0 in
  // 0x57414C31 = "WAL1" = 1463897137
  w(w(w(w(w(s, 15936, ok), 15940, ok), 15941, ok), 15942, ok), 15943, 1463897137);

fn main(s:ints) -> ints =
  finalize(tests_29_42(tests_15_28(tests_1_14(zero_range(s, 15936, 64)))));
