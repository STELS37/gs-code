// Atari ST Pasti (.stx) Header & Track Descriptor Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts.
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]     : input STX wire bytes (16-byte LE header + track records)
//   s[1024..1047] : parser state & outputs
//     1024=err, 1025=version, 1026=tool, 1027=num_tracks, 1028=revision,
//     1029=tracks_seen, 1030=pos, 1031=total_sectors, 1032=total_fuzzy,
//     1033=in_len, 1034=done, 1035=last_track_num, 1036=last_track_type,
//     1037=last_flags, 1038=last_track_len
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x52535903)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn rlu16(s:ints, o:int) -> int = u8(s, o) + u8(s, o + 1) * 256;
fn rlu32_hi(s:ints, o:int) -> int = u8(s, o + 3);
fn rlu32_pos(s:ints, o:int) -> int =
  u8(s, o) + u8(s, o + 1) * 256 + u8(s, o + 2) * 65536 + u8(s, o + 3) * 16777216;

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a & 255), i + 1, b & 255), i + 2, c & 255), i + 3, d & 255);
fn wlu16(s:ints, i:int, v:int) -> ints =
  w(w(s, i, v & 255), i + 1, (v >> 8) & 255);
fn wlu32(s:ints, i:int, v:int) -> ints =
  w(w(w(w(s, i, v & 255), i + 1, (v >> 8) & 255), i + 2, (v >> 16) & 255), i + 3, (v >> 24) & 255);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

// ---------------------------------------------------------------------------
// Pasti .stx Header & Track Descriptor Walker
// Error codes:
//   0  = OK
//   1  = truncated header (< 16 B)
//   2  = invalid magic (expected "RSY\x00")
//   3  = invalid version (expected 3)
//   4  = invalid tool (> 0x00FF)
//   5  = non-zero reserved1
//   6  = invalid num_tracks (outside 1..168)
//   7  = invalid revision (expected 0 or 2)
//   8  = non-zero reserved2
//   9  = truncated track descriptor / trailing garbage (0 < rem < 16)
//   10 = record_size bit-31 negative-like
//   11 = record_size < 16
//   12 = track overflows buffer (pos + record_size > in_len)
//   13 = fuzzy_count bit-31 negative-like
//   14 = sector_count > 26
//   15 = track_num > 85
//   16 = track cap exceeded / unconsumed trailing bytes (pos != in_len)
//   17 = zero tracks walked or tracks_seen > num_tracks
// ---------------------------------------------------------------------------
fn __l_fail(s:ints, code:int) -> ints = w(w(s, 1024, code), 1034, 1);

fn __l_trk_commit(s:ints, nxt:int, sc:int, fz:int, flg:int, tlen:int, tnum:int, ttyp:int) -> ints =
  let s1 = w(w(w(w(s, 1030, nxt), 1029, r(s, 1029) + 1), 1031, r(s, 1031) + sc), 1032, r(s, 1032) + fz) in
  w(w(w(w(s1, 1035, tnum), 1036, ttyp), 1037, flg), 1038, tlen);

fn __l_trk_check2(s:ints, pos:int, nxt:int, fz:int) -> ints =
  let sc = rlu16(s, pos + 8) in
  sc > 26 ? __l_fail(s, 14) :
  let tnum = u8(s, pos + 14) in
  tnum > 85 ? __l_fail(s, 15) :
  let flg = rlu16(s, pos + 10) in
  let tlen = rlu16(s, pos + 12) in
  let ttyp = u8(s, pos + 15) in
  __l_trk_commit(s, nxt, sc, fz, flg, tlen, tnum, ttyp);

fn __l_trk_check(s:ints, pos:int, in_len:int) -> ints =
  rlu32_hi(s, pos) >= 128 ? __l_fail(s, 10) :
  let rsz = rlu32_pos(s, pos) in
  rsz < 16 ? __l_fail(s, 11) :
  (in_len - pos < rsz) ? __l_fail(s, 12) :
  rlu32_hi(s, pos + 4) >= 128 ? __l_fail(s, 13) :
  let fz = rlu32_pos(s, pos + 4) in
  __l_trk_check2(s, pos, pos + rsz, fz);

fn trk_step(s:ints, _i:int, in_len:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1034) != 0) ? s :
  let pos = r(s, 1030) in
  pos == in_len ? w(s, 1034, 1) :
  (in_len - pos < 16) ? __l_fail(s, 9) :
  __l_trk_check(s, pos, in_len);

fn __l_post(s:ints, in_len:int) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1030) != in_len ? __l_fail(s, 16) :
  let seen = r(s, 1029) in
  let nt = r(s, 1027) in
  (seen == 0 || seen > nt) ? __l_fail(s, 17) : s;

fn __l_p1(s:ints, in_len:int) -> ints =
  let ver = rlu16(s, 4) in
  ver != 3 ? __l_fail(s, 3) :
  let tool = rlu16(s, 6) in
  tool > 255 ? __l_fail(s, 4) :
  rlu16(s, 8) != 0 ? __l_fail(s, 5) :
  let nt = u8(s, 10) in
  (nt < 1 || nt > 168) ? __l_fail(s, 6) :
  let rev = u8(s, 11) in
  (rev != 0 && rev != 2) ? __l_fail(s, 7) :
  (u8(s, 12) != 0 || u8(s, 13) != 0 || u8(s, 14) != 0 || u8(s, 15) != 0) ? __l_fail(s, 8) :
  let s1 = w(w(w(w(w(w(s, 1025, ver), 1026, tool), 1027, nt), 1028, rev), 1030, 16), 1033, in_len) in
  __l_post(iterate(trk_step, 16, s1, in_len), in_len);

fn __l_p0(s:ints, in_len:int) -> ints =
  in_len < 16 ? __l_fail(s, 1) :
  (u8(s, 0) != 82 || u8(s, 1) != 83 || u8(s, 2) != 89 || u8(s, 3) != 0) ? __l_fail(s, 2) :
  __l_p1(s, in_len);

fn parse_stx(s:ints, in_len:int) -> ints =
  __l_p0(zero_range(s, 1024, 24), in_len);

// ---------------------------------------------------------------------------
// Fixture builders & check recorder
// ---------------------------------------------------------------------------
fn chk_eq(s:ints, cid:int, slot:int, want:int) -> ints =
  w(s, 7944 + cid, r(s, slot) == want ? 1 : 0);

fn put_hdr(s:ints, ver:int, tool:int, nt:int, rev:int) -> ints =
  let s0 = zero_range(s, 0, 360) in
  let s1 = wb4(s0, 0, 82, 83, 89, 0) in
  let s2 = wlu16(wlu16(s1, 4, ver), 6, tool) in
  wb1(wb1(s2, 10, nt), 11, rev);

fn put_trk(s:ints, off:int, rsz:int, fz:int, sc:int, flg:int, tlen:int, tnum:int, ttyp:int) -> ints =
  let s1 = wlu32(wlu32(s, off, rsz), off + 4, fz) in
  let s2 = wlu16(wlu16(wlu16(s1, off + 8, sc), off + 10, flg), off + 12, tlen) in
  wb1(wb1(s2, off + 14, tnum), off + 15, ttyp);

// Standard valid STX: 16 B header + 2 track descriptors (24 B + 16 B) = 56 B
fn put_ok(s:ints) -> ints =
  let s1 = put_hdr(s, 3, 1, 2, 2) in
  let s2 = put_trk(s1, 16, 24, 4, 9, 1, 6250, 0, 1) in
  put_trk(s2, 40, 16, 2, 10, 3, 6250, 1, 2);

fn add17_step(s:ints, i:int, _d:int) -> ints =
  put_trk(s, 16 + i * 16, 16, 0, 9, 0, 6250, i, 0);

fn put_17_tracks(s:ints) -> ints =
  iterate(add17_step, 17, put_hdr(s, 3, 1, 17, 2), 0);

// ---------------------------------------------------------------------------
// Test groups (44 checks: 0..43)
// ---------------------------------------------------------------------------
fn run_h0(s:ints) -> ints =
  // 0..10: valid STX with 2 tracks + all extracted summary fields
  let s0 = chk_eq(parse_stx(put_ok(s), 56), 0, 1024, 0) in
  let s1 = chk_eq(s0, 1, 1025, 3) in
  let s2 = chk_eq(s1, 2, 1026, 1) in
  let s3 = chk_eq(s2, 3, 1027, 2) in
  let s4 = chk_eq(s3, 4, 1028, 2) in
  let s5 = chk_eq(s4, 5, 1029, 2) in
  let s6 = chk_eq(s5, 6, 1031, 19) in
  let s7 = chk_eq(s6, 7, 1032, 6) in
  let s8 = chk_eq(s7, 8, 1035, 1) in
  let s9 = chk_eq(s8, 9, 1036, 2) in
  chk_eq(s9, 10, 1033, 56);

fn run_h1(s:ints) -> ints =
  // 11..12: truncated header (0 B, 15 B)
  let s11 = chk_eq(parse_stx(put_ok(s), 0), 11, 1024, 1) in
  let s12 = chk_eq(parse_stx(put_ok(s11), 15), 12, 1024, 1) in
  // 13..16: invalid magic variants
  let s13 = chk_eq(parse_stx(wb1(put_ok(s12), 0, 88), 56), 13, 1024, 2) in
  let s14 = chk_eq(parse_stx(wb1(put_ok(s13), 1, 88), 56), 14, 1024, 2) in
  let s15 = chk_eq(parse_stx(wb1(put_ok(s14), 2, 88), 56), 15, 1024, 2) in
  let s16 = chk_eq(parse_stx(wb1(put_ok(s15), 3, 1), 56), 16, 1024, 2) in
  // 17..19: invalid version (0, 2, 4)
  let s17 = chk_eq(parse_stx(wlu16(put_ok(s16), 4, 0), 56), 17, 1024, 3) in
  let s18 = chk_eq(parse_stx(wlu16(put_ok(s17), 4, 2), 56), 18, 1024, 3) in
  let s19 = chk_eq(parse_stx(wlu16(put_ok(s18), 4, 4), 56), 19, 1024, 3) in
  // 20..21: invalid tool (256, 65535)
  let s20 = chk_eq(parse_stx(wlu16(put_ok(s19), 6, 256), 56), 20, 1024, 4) in
  chk_eq(parse_stx(wlu16(put_ok(s20), 6, 65535), 56), 21, 1024, 4);

fn run_s0(s:ints) -> ints =
  // 22: non-zero reserved1
  let s22 = chk_eq(parse_stx(wlu16(put_ok(s), 8, 1), 56), 22, 1024, 5) in
  // 23..24: invalid num_tracks (0, 169)
  let s23 = chk_eq(parse_stx(wb1(put_ok(s22), 10, 0), 56), 23, 1024, 6) in
  let s24 = chk_eq(parse_stx(wb1(put_ok(s23), 10, 169), 56), 24, 1024, 6) in
  // 25..26: invalid revision (1, 3)
  let s25 = chk_eq(parse_stx(wb1(put_ok(s24), 11, 1), 56), 25, 1024, 7) in
  let s26 = chk_eq(parse_stx(wb1(put_ok(s25), 11, 3), 56), 26, 1024, 7) in
  // 27: accept revision == 0
  let s27 = chk_eq(parse_stx(wb1(put_ok(s26), 11, 0), 56), 27, 1024, 0) in
  // 28..29: non-zero reserved2 (byte 12, byte 15)
  let s28 = chk_eq(parse_stx(wb1(put_ok(s27), 12, 1), 56), 28, 1024, 8) in
  let s29 = chk_eq(parse_stx(wb1(put_ok(s28), 15, 128), 56), 29, 1024, 8) in
  // 30..31: trailing garbage / truncated track descriptor (1 B, 15 B)
  let s30 = chk_eq(parse_stx(put_ok(s29), 57), 30, 1024, 9) in
  let s31 = chk_eq(parse_stx(put_ok(s30), 71), 31, 1024, 9) in
  // 32: zero tracks (header only, 16 B)
  chk_eq(parse_stx(put_hdr(s31, 3, 1, 1, 2), 16), 32, 1024, 17);

fn run_s1(s:ints) -> ints =
  // 33..34: track record_size bit-31 set & < 16 (15)
  let s33 = chk_eq(parse_stx(wb4(put_ok(s), 16, 24, 0, 0, 128), 56), 33, 1024, 10) in
  let s34 = chk_eq(parse_stx(wlu32(put_ok(s33), 16, 15), 56), 34, 1024, 11) in
  // 35: track overflows buffer (record_size=25 at pos=40, in_len=56)
  let s35 = chk_eq(parse_stx(wlu32(put_ok(s34), 40, 25), 56), 35, 1024, 12) in
  // 36: fuzzy_count bit-31 set
  let s36 = chk_eq(parse_stx(wb4(put_ok(s35), 20, 0, 0, 0, 128), 56), 36, 1024, 13) in
  // 37: sector_count > 26 (27)
  let s37 = chk_eq(parse_stx(wlu16(put_ok(s36), 24, 27), 56), 37, 1024, 14) in
  // 38: track_num > 85 (86)
  let s38 = chk_eq(parse_stx(wb1(put_ok(s37), 30, 86), 56), 38, 1024, 15) in
  // 39: track cap exceeded (17 tracks = 16 + 17*16 = 288 B)
  let s39 = chk_eq(parse_stx(put_17_tracks(s38), 288), 39, 1024, 16) in
  // 40: tracks_seen (2) > num_tracks (1)
  let s40 = chk_eq(parse_stx(wb1(put_ok(s39), 10, 1), 56), 40, 1024, 17) in
  // 41: accept boundary sector_count=26, track_num=85
  let s41 = chk_eq(parse_stx(wb1(wlu16(put_ok(s40), 24, 26), 30, 85), 56), 41, 1024, 0) in
  // 42: accept tool=255, num_tracks=168
  let s42 = chk_eq(parse_stx(wb1(wlu16(put_ok(s41), 6, 255), 10, 168), 56), 42, 1024, 0) in
  // 43: accept single-track exact fit (32 B)
  chk_eq(parse_stx(put_trk(put_hdr(s42, 3, 0, 1, 2), 16, 16, 0, 0, 0, 6250, 0, 0), 32), 43, 1024, 0);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7987] (44 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 44 && r(s, 7938) == 44 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1381193987);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_s1(run_s0(run_h1(run_h0(zero_range(s, 7936, 52))))), 0));
