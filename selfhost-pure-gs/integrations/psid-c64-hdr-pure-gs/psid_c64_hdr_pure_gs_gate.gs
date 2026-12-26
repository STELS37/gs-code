// Commodore 64 SID / PSID / RSID Music Header Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (42 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts.
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..255]     : input PSID/RSID wire bytes (big-endian header + payload)
//   s[1024..1039] : parser state & outputs
//     1024=err, 1025=is_rsid, 1026=version, 1027=data_off, 1028=load_addr,
//     1029=init_addr, 1030=play_addr, 1031=songs, 1032=start_song,
//     1033=flags, 1034=in_len, 1035=seen_nul, 1036=bad_str
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x50534944)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) flags (0..41)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn rbu16(s:ints, o:int) -> int = u8(s, o) * 256 + u8(s, o + 1);

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a & 255), i + 1, b & 255), i + 2, c & 255), i + 3, d & 255);
fn wbu16(s:ints, i:int, v:int) -> ints =
  w(w(s, i, (v >> 8) & 255), i + 1, v & 255);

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
// PSID / RSID Header Parser & Security Verifier
// Error codes:
//   0  = OK
//   1  = truncated buffer (< 118 B)
//   2  = invalid magic (expected "PSID" or "RSID")
//   3  = invalid version (expected 1..4; RSID requires >= 2)
//   4  = invalid data_offset (0x0076 for v1, 0x007C for v2..v4, and <= in_len)
//   5  = load_addr == 0 with < 2 payload bytes
//   6  = RSID with play_addr != 0
//   7  = invalid songs (outside 1..256)
//   8  = invalid start_song (outside 1..songs)
//   9  = invalid name (non-ASCII / control / non-zero after NUL)
//   10 = invalid author
//   11 = invalid released
// ---------------------------------------------------------------------------
fn __l_fail(s:ints, code:int) -> ints = w(s, 1024, code);

fn __l_check_strs(s:ints) -> ints =
  let s1 = check_str32(s, 22) in
  r(s1, 1036) != 0 ? __l_fail(s1, 9) :
  let s2 = check_str32(s1, 54) in
  r(s2, 1036) != 0 ? __l_fail(s2, 10) :
  let s3 = check_str32(s2, 86) in
  r(s3, 1036) != 0 ? __l_fail(s3, 11) :
  w(s3, 1024, 0);

fn __l_check_songs(s:ints, is_rsid:int, ver:int) -> ints =
  let songs = rbu16(s, 14) in
  let start = rbu16(s, 16) in
  let flags = ver >= 2 ? rbu16(s, 118) : 0 in
  let s1 = w(w(w(s, 1031, songs), 1032, start), 1033, flags) in
  (songs < 1 || songs > 256) ? __l_fail(s1, 7) :
  (start < 1 || start > songs) ? __l_fail(s1, 8) :
  __l_check_strs(s1);

fn __l_check_addrs(s:ints, in_len:int, is_rsid:int, ver:int, doff:int) -> ints =
  let la = rbu16(s, 8) in
  let ia = rbu16(s, 10) in
  let pa = rbu16(s, 12) in
  let s1 = w(w(w(s, 1028, la), 1029, ia), 1030, pa) in
  (la == 0 && (doff + 2) > in_len) ? __l_fail(s1, 5) :
  (is_rsid != 0 && pa != 0) ? __l_fail(s1, 6) :
  __l_check_songs(s1, is_rsid, ver);

fn __l_check_hdr(s:ints, in_len:int, is_rsid:int) -> ints =
  let ver = rbu16(s, 4) in
  let doff = rbu16(s, 6) in
  let s1 = w(w(w(s, 1025, is_rsid), 1026, ver), 1027, doff) in
  (ver < 1 || ver > 4 || (is_rsid != 0 && ver < 2)) ? __l_fail(s1, 3) :
  let want_doff = ver == 1 ? 118 : 124 in
  (doff != want_doff || doff > in_len) ? __l_fail(s1, 4) :
  __l_check_addrs(s1, in_len, is_rsid, ver, doff);

fn parse_psid(s:ints, in_len:int) -> ints =
  let s1 = w(w(s, 1034, in_len), 1024, 0) in
  in_len < 118 ? __l_fail(s1, 1) :
  let is_p = (u8(s1, 0) == 80 && u8(s1, 1) == 83 && u8(s1, 2) == 73 && u8(s1, 3) == 68) ? 1 : 0 in
  let is_r = (u8(s1, 0) == 82 && u8(s1, 1) == 83 && u8(s1, 2) == 73 && u8(s1, 3) == 68) ? 1 : 0 in
  (is_p == 0 && is_r == 0) ? __l_fail(s1, 2) :
  __l_check_hdr(s1, in_len, is_r);

// ---------------------------------------------------------------------------
// Synthetic PSID / RSID builders
// ---------------------------------------------------------------------------
fn put_meta(s:ints) -> ints =
  let s1 = wb4(s, 22, 84, 101, 115, 116) in // "Test"
  let s2 = wb4(s1, 54, 72, 117, 98, 98) in  // "Hubb"
  wb4(s2, 86, 49, 57, 56, 55);              // "1987"

fn put_sid(s:ints, is_rsid:int, ver:int, doff:int, la:int, pa:int, songs:int, start:int) -> ints =
  let s0 = zero_range(s, 0, 256) in
  let b0 = is_rsid != 0 ? 82 : 80 in
  let s1 = wb4(s0, 0, b0, 83, 73, 68) in
  let s2 = wbu16(wbu16(s1, 4, ver), 6, doff) in
  let s3 = wbu16(wbu16(wbu16(s2, 8, la), 10, 4096), 12, pa) in
  let s4 = wbu16(wbu16(s3, 14, songs), 16, start) in
  put_meta(s4);

fn put_ok(s:ints) -> ints =
  put_sid(s, 0, 2, 124, 4096, 4099, 3, 1);

fn chk_eq(s:ints, idx:int, slot:int, want:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == want ? 1 : 0);

// ---------------------------------------------------------------------------
// 42 deterministic unit checks (0..41)
// ---------------------------------------------------------------------------
fn run_h0(s:ints) -> ints =
  // 0: valid PSID v2 (124 B)
  let s0 = chk_eq(parse_psid(put_ok(s), 124), 0, 1024, 0) in
  // 1: valid PSID v1 (118 B, data_offset=0x0076)
  let s1 = chk_eq(parse_psid(put_sid(s0, 0, 1, 118, 4096, 4099, 1, 1), 118), 1, 1024, 0) in
  // 2: valid RSID v2 (play_addr=0)
  let s2 = chk_eq(parse_psid(put_sid(s1, 1, 2, 124, 4096, 0, 2, 1), 124), 2, 1024, 0) in
  // 3: valid PSID v4 (data_offset=0x007C)
  let s3 = chk_eq(parse_psid(put_sid(s2, 0, 4, 124, 4096, 4099, 1, 1), 124), 3, 1024, 0) in
  // 4: reject truncated buffer (0 B)
  let s4 = chk_eq(parse_psid(put_ok(s3), 0), 4, 1024, 1) in
  // 5: reject truncated buffer (117 B)
  let s5 = chk_eq(parse_psid(put_ok(s4), 117), 5, 1024, 1) in
  // 6: reject wrong magic "XSID"
  let s6 = chk_eq(parse_psid(wb1(put_ok(s5), 0, 88), 124), 6, 1024, 2) in
  // 7: reject zero magic
  let s7 = chk_eq(parse_psid(wb4(put_ok(s6), 0, 0, 0, 0, 0), 124), 7, 1024, 2) in
  // 8: reject version == 0
  let s8 = chk_eq(parse_psid(put_sid(s7, 0, 0, 118, 4096, 4099, 1, 1), 124), 8, 1024, 3) in
  // 9: reject version == 5
  let s9 = chk_eq(parse_psid(put_sid(s8, 0, 5, 124, 4096, 4099, 1, 1), 124), 9, 1024, 3) in
  // 10: reject RSID version == 1
  chk_eq(parse_psid(put_sid(s9, 1, 1, 118, 4096, 0, 1, 1), 124), 10, 1024, 3);

fn run_h1(s:ints) -> ints =
  // 11: reject v1 with data_offset == 124
  let s11 = chk_eq(parse_psid(put_sid(s, 0, 1, 124, 4096, 4099, 1, 1), 124), 11, 1024, 4) in
  // 12: reject v2 with data_offset == 118
  let s12 = chk_eq(parse_psid(put_sid(s11, 0, 2, 118, 4096, 4099, 1, 1), 124), 12, 1024, 4) in
  // 13: reject v2 with data_offset > buf_len (124 > 123)
  let s13 = chk_eq(parse_psid(put_ok(s12), 123), 13, 1024, 4) in
  // 14: reject load_addr == 0 with 0 payload bytes (buf_len == 124)
  let s14 = chk_eq(parse_psid(put_sid(s13, 0, 2, 124, 0, 4099, 1, 1), 124), 14, 1024, 5) in
  // 15: reject load_addr == 0 with 1 payload byte (buf_len == 125)
  let s15 = chk_eq(parse_psid(put_sid(s14, 0, 2, 124, 0, 4099, 1, 1), 125), 15, 1024, 5) in
  // 16: accept load_addr == 0 with 2 payload bytes (buf_len == 126)
  let s16 = chk_eq(parse_psid(put_sid(s15, 0, 2, 124, 0, 4099, 1, 1), 126), 16, 1024, 0) in
  // 17: reject RSID with play_addr != 0
  let s17 = chk_eq(parse_psid(put_sid(s16, 1, 2, 124, 4096, 4099, 1, 1), 124), 17, 1024, 6) in
  // 18: accept PSID with play_addr == 0 (interrupt-driven player)
  let s18 = chk_eq(parse_psid(put_sid(s17, 0, 2, 124, 4096, 0, 1, 1), 124), 18, 1024, 0) in
  // 19: reject songs == 0
  let s19 = chk_eq(parse_psid(put_sid(s18, 0, 2, 124, 4096, 4099, 0, 1), 124), 19, 1024, 7) in
  // 20: accept songs == 256
  chk_eq(parse_psid(put_sid(s19, 0, 2, 124, 4096, 4099, 256, 256), 124), 20, 1024, 0);

fn run_s0(s:ints) -> ints =
  // 21: reject songs == 257
  let s21 = chk_eq(parse_psid(put_sid(s, 0, 2, 124, 4096, 4099, 257, 1), 124), 21, 1024, 7) in
  // 22: reject start_song == 0
  let s22 = chk_eq(parse_psid(put_sid(s21, 0, 2, 124, 4096, 4099, 3, 0), 124), 22, 1024, 8) in
  // 23: reject start_song > songs (4 > 3)
  let s23 = chk_eq(parse_psid(put_sid(s22, 0, 2, 124, 4096, 4099, 3, 4), 124), 23, 1024, 8) in
  // 24: accept start_song == songs (3 == 3)
  let s24 = chk_eq(parse_psid(put_sid(s23, 0, 2, 124, 4096, 4099, 3, 3), 124), 24, 1024, 0) in
  // 25: reject control char in name (0x0A)
  let s25 = chk_eq(parse_psid(wb1(put_ok(s24), 23, 10), 124), 25, 1024, 9) in
  // 26: reject non-ASCII in name (0x80)
  let s26 = chk_eq(parse_psid(wb1(put_ok(s25), 23, 128), 124), 26, 1024, 9) in
  // 27: reject non-zero byte after NUL in name
  let s27 = chk_eq(parse_psid(wb1(put_ok(s26), 28, 65), 124), 27, 1024, 9) in
  // 28: reject control char in author (0x09)
  let s28 = chk_eq(parse_psid(wb1(put_ok(s27), 55, 9), 124), 28, 1024, 10) in
  // 29: reject non-zero byte after NUL in author
  let s29 = chk_eq(parse_psid(wb1(put_ok(s28), 60, 65), 124), 29, 1024, 10) in
  // 30: reject control char in released (0x7F DEL)
  chk_eq(parse_psid(wb1(put_ok(s29), 87, 127), 124), 30, 1024, 11);

fn run_s1(s:ints) -> ints =
  // 31: reject non-zero byte after NUL in released
  let s31 = chk_eq(parse_psid(wb1(put_ok(s), 92, 65), 124), 31, 1024, 11) in
  // 32: accept empty name/author/released (all NULs)
  let s32 = chk_eq(parse_psid(zero_range(put_ok(s31), 22, 96), 124), 32, 1024, 0) in
  // 33: accept space (0x20) and tilde (0x7E) in name
  let s33 = chk_eq(parse_psid(wb1(wb1(put_ok(s32), 22, 32), 23, 126), 124), 33, 1024, 0) in
  // 34: accept high 6502 addresses (0xFFFF)
  let s34 = chk_eq(parse_psid(put_sid(s33, 0, 2, 124, 65535, 65535, 1, 1), 124), 34, 1024, 0) in
  // 35: accept v3 with extra payload bytes (200 B)
  let s35 = chk_eq(parse_psid(put_sid(s34, 0, 3, 124, 4096, 4099, 5, 2), 200), 35, 1024, 0) in
  // 36..41: verify parsed fields on valid RSID v2
  let s36 = chk_eq(parse_psid(wbu16(put_sid(s35, 1, 2, 124, 4096, 0, 7, 3), 118, 20), 124), 36, 1025, 1) in
  let s37 = chk_eq(s36, 37, 1026, 2) in
  let s38 = chk_eq(s37, 38, 1027, 124) in
  let s39 = chk_eq(s38, 39, 1031, 7) in
  let s40 = chk_eq(s39, 40, 1032, 3) in
  chk_eq(s40, 41, 1033, 20);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985] (42 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1347635524);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_s1(run_s0(run_h1(run_h0(zero_range(s, 7936, 50))))), 0));
