// Game Boy Sound (.gbs) 112-Byte Header Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts.
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..255]     : input GBS wire bytes (112-byte LE header + optional payload)
//   s[1024..1039] : parser state & outputs
//     1024=err, 1025=version, 1026=songs, 1027=first_song, 1028=load_addr,
//     1029=init_addr, 1030=play_addr, 1031=sp, 1032=tma, 1033=tac,
//     1034=in_len, 1035=seen_nul, 1036=bad_str
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x47425301)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn rlu16(s:ints, o:int) -> int = u8(s, o) + u8(s, o + 1) * 256;

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb3(s:ints, i:int, a:int, b:int, c:int) -> ints =
  w(w(w(s, i, a & 255), i + 1, b & 255), i + 2, c & 255);
fn wlu16(s:ints, i:int, v:int) -> ints =
  w(w(s, i, v & 255), i + 1, (v >> 8) & 255);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

// Printable ASCII NUL-padded 32-byte field validator (flat iterate)
fn str_step(s:ints, i:int, base:int) -> ints =
  r(s, 1036) != 0 ? s :
  let ch = u8(s, base + i) in
  ch == 0 ? w(s, 1035, 1) :
  r(s, 1035) != 0 ? w(s, 1036, 1) :
  (ch >= 32 && ch <= 126) ? s : w(s, 1036, 1);

fn check_str32(s:ints, base:int) -> ints =
  iterate(str_step, 32, w(w(s, 1035, 0), 1036, 0), base);

// ---------------------------------------------------------------------------
// GBS Header Parser & Security Verifier
// Error codes:
//   0  = OK
//   1  = truncated buffer (< 112 B)
//   2  = invalid magic (expected "GBS")
//   3  = invalid version (expected 1)
//   4  = invalid songs (< 1)
//   5  = invalid first_song (outside 1..songs)
//   6  = invalid load_addr (outside 0x0400..0x7FFF)
//   7  = invalid init_addr (outside 0x0400..0x7FFF)
//   8  = invalid play_addr (non-zero outside 0x0400..0x7FFF)
//   9  = invalid stack pointer (sp == 0)
//   10 = invalid TAC (reserved bits 0x78 set)
//   11 = invalid title (non-ASCII / control / non-zero after NUL)
//   12 = invalid author
//   13 = invalid copyright
// ---------------------------------------------------------------------------
fn __l_fail(s:ints, code:int) -> ints = w(s, 1024, code);

fn __l_str_copy(s:ints) -> ints =
  let s1 = check_str32(s, 80) in
  r(s1, 1036) != 0 ? __l_fail(s1, 13) : w(s1, 1024, 0);

fn __l_str_auth(s:ints) -> ints =
  let s1 = check_str32(s, 48) in
  r(s1, 1036) != 0 ? __l_fail(s1, 12) : __l_str_copy(s1);

fn __l_str_title(s:ints) -> ints =
  let s1 = check_str32(s, 16) in
  r(s1, 1036) != 0 ? __l_fail(s1, 11) : __l_str_auth(s1);

fn __l_p3(s:ints, in_len:int) -> ints =
  let sp = rlu16(s, 12) in
  sp == 0 ? __l_fail(s, 9) :
  let tma = u8(s, 14) in
  let tac = u8(s, 15) in
  (tac & 120) != 0 ? __l_fail(s, 10) :
  __l_str_title(w(w(w(w(s, 1031, sp), 1032, tma), 1033, tac), 1034, in_len));

fn __l_p2(s:ints, in_len:int) -> ints =
  let load = rlu16(s, 6) in
  (load < 1024 || load > 32767) ? __l_fail(s, 6) :
  let init = rlu16(s, 8) in
  (init < 1024 || init > 32767) ? __l_fail(s, 7) :
  let play = rlu16(s, 10) in
  (play != 0 && (play < 1024 || play > 32767)) ? __l_fail(s, 8) :
  __l_p3(w(w(w(s, 1028, load), 1029, init), 1030, play), in_len);

fn __l_p1(s:ints, in_len:int) -> ints =
  let ver = u8(s, 3) in
  ver != 1 ? __l_fail(s, 3) :
  let songs = u8(s, 4) in
  songs < 1 ? __l_fail(s, 4) :
  let first = u8(s, 5) in
  (first < 1 || first > songs) ? __l_fail(s, 5) :
  __l_p2(w(w(w(s, 1025, ver), 1026, songs), 1027, first), in_len);

fn __l_p0(s:ints, in_len:int) -> ints =
  in_len < 112 ? __l_fail(s, 1) :
  (u8(s, 0) != 71 || u8(s, 1) != 66 || u8(s, 2) != 83) ? __l_fail(s, 2) :
  __l_p1(s, in_len);

fn parse_gbs(s:ints, in_len:int) -> ints =
  __l_p0(zero_range(s, 1024, 16), in_len);

// ---------------------------------------------------------------------------
// Fixture builders & check recorder
// ---------------------------------------------------------------------------
fn chk_eq(s:ints, cid:int, slot:int, want:int) -> ints =
  w(s, 7944 + cid, r(s, slot) == want ? 1 : 0);

// Standard valid 112-byte GBS header:
//   magic="GBS", ver=1, songs=12, first_song=1,
//   load=0x3000, init=0x3000, play=0x3003, sp=0xFFFE, tma=0x80, tac=0x04
fn put_ok(s:ints) -> ints =
  let s0 = zero_range(s, 0, 160) in
  let s1 = wb3(s0, 0, 71, 66, 83) in
  let s2 = wb3(s1, 3, 1, 12, 1) in
  let s3 = wlu16(wlu16(wlu16(s2, 6, 12288), 8, 12288), 10, 12291) in
  let s4 = wb1(wb1(wlu16(s3, 12, 65534), 14, 128), 15, 4) in
  let s5 = wb3(s4, 16, 84, 114, 107) in
  let s6 = wb3(s5, 48, 68, 101, 118) in
  wb3(s6, 80, 49, 57, 57);

// ---------------------------------------------------------------------------
// Test groups (44 checks: 0..43)
// ---------------------------------------------------------------------------
fn run_h0(s:ints) -> ints =
  // 0..10: valid 112-byte GBS header + all extracted fields
  let s0 = chk_eq(parse_gbs(put_ok(s), 112), 0, 1024, 0) in
  let s1 = chk_eq(s0, 1, 1025, 1) in
  let s2 = chk_eq(s1, 2, 1026, 12) in
  let s3 = chk_eq(s2, 3, 1027, 1) in
  let s4 = chk_eq(s3, 4, 1028, 12288) in
  let s5 = chk_eq(s4, 5, 1029, 12288) in
  let s6 = chk_eq(s5, 6, 1030, 12291) in
  let s7 = chk_eq(s6, 7, 1031, 65534) in
  let s8 = chk_eq(s7, 8, 1032, 128) in
  let s9 = chk_eq(s8, 9, 1033, 4) in
  chk_eq(s9, 10, 1034, 112);

fn run_h1(s:ints) -> ints =
  // 11..12: truncated buffer (0 B, 111 B)
  let s11 = chk_eq(parse_gbs(put_ok(s), 0), 11, 1024, 1) in
  let s12 = chk_eq(parse_gbs(put_ok(s11), 111), 12, 1024, 1) in
  // 13..16: invalid magic variants
  let s13 = chk_eq(parse_gbs(wb1(put_ok(s12), 0, 88), 112), 13, 1024, 2) in
  let s14 = chk_eq(parse_gbs(wb1(put_ok(s13), 1, 88), 112), 14, 1024, 2) in
  let s15 = chk_eq(parse_gbs(wb1(put_ok(s14), 2, 88), 112), 15, 1024, 2) in
  let s16 = chk_eq(parse_gbs(wb3(put_ok(s15), 0, 103, 98, 115), 112), 16, 1024, 2) in
  // 17..19: invalid version (0, 2, 255)
  let s17 = chk_eq(parse_gbs(wb1(put_ok(s16), 3, 0), 112), 17, 1024, 3) in
  let s18 = chk_eq(parse_gbs(wb1(put_ok(s17), 3, 2), 112), 18, 1024, 3) in
  let s19 = chk_eq(parse_gbs(wb1(put_ok(s18), 3, 255), 112), 19, 1024, 3) in
  // 20..22: invalid songs (0) & first_song (0, 13 > songs=12)
  let s20 = chk_eq(parse_gbs(wb1(put_ok(s19), 4, 0), 112), 20, 1024, 4) in
  let s21 = chk_eq(parse_gbs(wb1(put_ok(s20), 5, 0), 112), 21, 1024, 5) in
  chk_eq(parse_gbs(wb1(put_ok(s21), 5, 13), 112), 22, 1024, 5);

fn run_s0(s:ints) -> ints =
  // 23..25: invalid load_addr (0x0000, 0x03FF, 0x8000)
  let s23 = chk_eq(parse_gbs(wlu16(put_ok(s), 6, 0), 112), 23, 1024, 6) in
  let s24 = chk_eq(parse_gbs(wlu16(put_ok(s23), 6, 1023), 112), 24, 1024, 6) in
  let s25 = chk_eq(parse_gbs(wlu16(put_ok(s24), 6, 32768), 112), 25, 1024, 6) in
  // 26..28: invalid init_addr (0x0000, 0x03FF, 0x8000)
  let s26 = chk_eq(parse_gbs(wlu16(put_ok(s25), 8, 0), 112), 26, 1024, 7) in
  let s27 = chk_eq(parse_gbs(wlu16(put_ok(s26), 8, 1023), 112), 27, 1024, 7) in
  let s28 = chk_eq(parse_gbs(wlu16(put_ok(s27), 8, 32768), 112), 28, 1024, 7) in
  // 29..30: invalid play_addr (0x03FF, 0x8000)
  let s29 = chk_eq(parse_gbs(wlu16(put_ok(s28), 10, 1023), 112), 29, 1024, 8) in
  let s30 = chk_eq(parse_gbs(wlu16(put_ok(s29), 10, 32768), 112), 30, 1024, 8) in
  // 31: accept play_addr == 0 (unused)
  let s31 = chk_eq(parse_gbs(wlu16(put_ok(s30), 10, 0), 112), 31, 1024, 0) in
  // 32: reject sp == 0
  let s32 = chk_eq(parse_gbs(wlu16(put_ok(s31), 12, 0), 112), 32, 1024, 9) in
  // 33: reject TAC reserved bit set (0x08, 0x40)
  chk_eq(parse_gbs(wb1(put_ok(s32), 15, 8), 112), 33, 1024, 10);

fn run_s1(s:ints) -> ints =
  // 34: reject TAC bit 6 (0x40)
  let s34 = chk_eq(parse_gbs(wb1(put_ok(s), 15, 64), 112), 34, 1024, 10) in
  // 35: accept TAC 0x87 (2x speed + timer enable + max clock divider)
  let s35 = chk_eq(parse_gbs(wb1(put_ok(s34), 15, 135), 112), 35, 1024, 0) in
  // 36..38: reject non-ASCII / control bytes in title, author, copyright
  let s36 = chk_eq(parse_gbs(wb1(put_ok(s35), 16, 7), 112), 36, 1024, 11) in
  let s37 = chk_eq(parse_gbs(wb1(put_ok(s36), 48, 128), 112), 37, 1024, 12) in
  let s38 = chk_eq(parse_gbs(wb1(put_ok(s37), 80, 127), 112), 38, 1024, 13) in
  // 39..40: reject non-zero trailing byte after NUL in title and copyright
  let s39 = chk_eq(parse_gbs(wb1(put_ok(s38), 25, 65), 112), 39, 1024, 11) in
  let s40 = chk_eq(parse_gbs(wb1(put_ok(s39), 90, 65), 112), 40, 1024, 13) in
  // 41: accept all-zero metadata strings
  let s41 = chk_eq(parse_gbs(zero_range(put_ok(s40), 16, 96), 112), 41, 1024, 0) in
  // 42: accept boundary addresses 0x0400 and 0x7FFF with trailing payload (160 B)
  let s42 = chk_eq(parse_gbs(wlu16(wlu16(wlu16(put_ok(s41), 6, 1024), 8, 32767), 10, 32767), 160), 42, 1024, 0) in
  // 43: accept songs=255, first_song=255
  chk_eq(parse_gbs(wb1(wb1(put_ok(s42), 4, 255), 5, 255), 112), 43, 1024, 0);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7987] (44 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 44 && r(s, 7938) == 44 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1195528961);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_s1(run_s0(run_h1(run_h0(zero_range(s, 7936, 52))))), 0));
