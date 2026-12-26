// t64_c64_tape_pure_gs_gate.gs
// Deterministic Pure-GS zero-libc Commodore 64 .t64 tape image header (64 B)
// and directory entry table (32 B x used_entries) parser & security validator.
// Pure-GS S1: strict linear s:ints, flat iterate (no nesting), no bit-31 shifts.
// Output slots:
//   s[7936]=all_ok, s[7937]=passed, s[7938]=total, s[7939]=first_fail_1based,
//   s[7940]=det, s[7941]=zero_libc, s[7942]=ver(1), s[7943]=magic(0x54363401)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = ints_get(s, i, 0) & 255;

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb2(s:ints, i:int, a:int, b:int) -> ints = wb1(wb1(s, i, a), i + 1, b);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  wb2(wb2(s, i, a, b), i + 2, c, d);

fn rlu16(s:ints, i:int) -> int = u8(s, i) + u8(s, i + 1) * 256;
fn rlu32_hi(s:ints, i:int) -> int = u8(s, i + 3);
fn rlu32_pos(s:ints, i:int) -> int =
  u8(s, i) + u8(s, i + 1) * 256 + u8(s, i + 2) * 65536 + (u8(s, i + 3) & 127) * 16777216;

fn wlu16(s:ints, i:int, v:int) -> ints =
  wb2(s, i, v & 255, (v / 256) & 255);
fn wlu32(s:ints, i:int, v:int) -> ints =
  wb4(s, i, v & 255, (v / 256) & 255, (v / 65536) & 255, (v / 16777216) & 127);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn is_ascii_or_nul(b:int) -> int = (b == 0 || (b >= 32 && b <= 126)) ? 1 : 0;
fn is_petscii_bad(b:int) -> int =
  (b == 0 || (b >= 32 && b <= 126) || b == 160) ? 0 : 1;

fn __l_fail(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

// ---------------------------------------------------------------------------
// Signature checks: "C64 tape image file" (19 B) or "C64S tape image file" (20 B)
// ---------------------------------------------------------------------------
fn eq4(s:ints, o:int, a:int, b:int, c:int, d:int) -> int =
  (u8(s, o) == a && u8(s, o + 1) == b && u8(s, o + 2) == c && u8(s, o + 3) == d) ? 1 : 0;

fn eq3(s:ints, o:int, a:int, b:int, c:int) -> int =
  (u8(s, o) == a && u8(s, o + 1) == b && u8(s, o + 2) == c) ? 1 : 0;

fn sig_c64_ok(s:ints) -> int =
  (eq4(s, 0, 67, 54, 52, 32) == 1 &&
   eq4(s, 4, 116, 97, 112, 101) == 1 &&
   eq4(s, 8, 32, 105, 109, 97) == 1 &&
   eq4(s, 12, 103, 101, 32, 102) == 1 &&
   eq3(s, 16, 105, 108, 101) == 1) ? 1 : 0;

fn sig_c64s_ok(s:ints) -> int =
  (eq4(s, 0, 67, 54, 52, 83) == 1 &&
   eq4(s, 4, 32, 116, 97, 112) == 1 &&
   eq4(s, 8, 101, 32, 105, 109) == 1 &&
   eq4(s, 12, 97, 103, 101, 32) == 1 &&
   eq4(s, 16, 102, 105, 108, 101) == 1) ? 1 : 0;

fn sig_tail_step(s:ints, i:int, start:int) -> ints =
  r(s, 1024) != 0 ? s :
  let idx = start + i in
  idx >= 32 ? s :
  is_ascii_or_nul(u8(s, idx)) == 0 ? __l_fail(s, 2) : s;

fn desc_step(s:ints, i:int, _d:int) -> ints =
  r(s, 1024) != 0 ? s :
  is_ascii_or_nul(u8(s, 40 + i)) == 0 ? __l_fail(s, 7) : s;

fn bad4(s:ints, o:int) -> int =
  (is_petscii_bad(u8(s, o)) | is_petscii_bad(u8(s, o + 1)) |
   is_petscii_bad(u8(s, o + 2)) | is_petscii_bad(u8(s, o + 3)));

fn fn_bad_16(s:ints, base:int) -> int =
  bad4(s, base) | bad4(s, base + 4) | bad4(s, base + 8) | bad4(s, base + 12);

// ---------------------------------------------------------------------------
// Directory entry validator (flat iterate, up to 64 entries)
// ---------------------------------------------------------------------------
fn __l_dir_commit(s:ints, idx:int, ctype:int, sa:int, ea:int, fo:int) -> ints =
  let seen = r(s, 1030) in
  let pay = ea - sa in
  let acc = r(s, 1031) + pay in
  let s1 = w(w(s, 1030, seen + 1), 1031, acc) in
  idx == 0 ? w(w(w(w(s1, 1032, ctype), 1033, sa), 1034, ea), 1035, fo) : s1;

fn __l_dir_check2(s:ints, idx:int, off:int, ctype:int, sa:int, ea:int, fo:int) -> ints =
  let in_len = r(s, 1036) in
  let dir_end = r(s, 1029) in
  (fo < dir_end || fo > in_len) ? __l_fail(s, 12) :
  (in_len - fo < ea - sa) ? __l_fail(s, 13) :
  fn_bad_16(s, off + 16) != 0 ? __l_fail(s, 14) :
  __l_dir_commit(s, idx, ctype, sa, ea, fo);

fn __l_dir_check(s:ints, idx:int, off:int) -> ints =
  u8(s, off) != 1 ? __l_fail(s, 9) :
  let sa = rlu16(s, off + 2) in
  let ea = rlu16(s, off + 4) in
  sa > ea ? __l_fail(s, 10) :
  rlu32_hi(s, off + 8) >= 128 ? __l_fail(s, 11) :
  let ct = u8(s, off + 1) in
  let fo = rlu32_pos(s, off + 8) in
  __l_dir_check2(s, idx, off, ct, sa, ea, fo);

fn dir_step(s:ints, i:int, _d:int) -> ints =
  (r(s, 1024) != 0 || i >= r(s, 1028)) ? s :
  __l_dir_check(s, i, 64 + i * 32);

fn __l_p_dir(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  iterate(dir_step, 64, s, 0);

fn __l_p_desc(s:ints, in_len:int, sigk:int, ver:int, mx:int, us:int) -> ints =
  let dir_end = 64 + mx * 32 in
  dir_end > in_len ? __l_fail(s, 8) :
  let s1 = w(w(w(w(w(w(s, 1025, sigk), 1026, ver), 1027, mx), 1028, us), 1029, dir_end), 1036, in_len) in
  __l_p_dir(iterate(desc_step, 24, s1, 0));

fn __l_p_hdr(s:ints, in_len:int, sigk:int) -> ints =
  r(s, 1024) != 0 ? s :
  let ver = rlu16(s, 32) in
  (ver != 256 && ver != 257 && ver != 512) ? __l_fail(s, 3) :
  let mx = rlu16(s, 34) in
  (mx < 1 || mx > 64) ? __l_fail(s, 4) :
  let us = rlu16(s, 36) in
  (us < 1 || us > mx) ? __l_fail(s, 5) :
  (u8(s, 38) != 0 || u8(s, 39) != 0) ? __l_fail(s, 6) :
  __l_p_desc(s, in_len, sigk, ver, mx, us);

fn __l_p0(s:ints, in_len:int) -> ints =
  in_len < 64 ? __l_fail(s, 1) :
  let k1 = sig_c64_ok(s) in
  let k2 = sig_c64s_ok(s) in
  (k1 == 0 && k2 == 0) ? __l_fail(s, 2) :
  let sigk = k2 == 1 ? 2 : 1 in
  let tstart = k2 == 1 ? 20 : 19 in
  __l_p_hdr(iterate(sig_tail_step, 13, s, tstart), in_len, sigk);

fn parse_t64(s:ints, in_len:int) -> ints =
  __l_p0(zero_range(s, 1024, 24), in_len);

// ---------------------------------------------------------------------------
// Fixture builders & check recorder
// ---------------------------------------------------------------------------
fn chk_eq(s:ints, cid:int, slot:int, want:int) -> ints =
  w(s, 7944 + cid, r(s, slot) == want ? 1 : 0);

fn put_sig_c64(s:ints) -> ints =
  let s1 = wb4(s, 0, 67, 54, 52, 32) in
  let s2 = wb4(s1, 4, 116, 97, 112, 101) in
  let s3 = wb4(s2, 8, 32, 105, 109, 97) in
  let s4 = wb4(s3, 12, 103, 101, 32, 102) in
  wb4(s4, 16, 105, 108, 101, 0);

fn put_sig_c64s(s:ints) -> ints =
  let s1 = wb4(s, 0, 67, 54, 52, 83) in
  let s2 = wb4(s1, 4, 32, 116, 97, 112) in
  let s3 = wb4(s2, 8, 101, 32, 105, 109) in
  let s4 = wb4(s3, 12, 97, 103, 101, 32) in
  wb4(s4, 16, 102, 105, 108, 101);

fn put_hdr(s:ints, is_s:int, ver:int, mx:int, us:int) -> ints =
  let s0 = zero_range(s, 0, 320) in
  let s1 = is_s == 1 ? put_sig_c64s(s0) : put_sig_c64(s0) in
  let s2 = wlu16(wlu16(wlu16(s1, 32, ver), 34, mx), 36, us) in
  wb4(s2, 40, 68, 69, 77, 79);

fn put_ent(s:ints, off:int, et:int, ct:int, sa:int, ea:int, fo:int, c0:int, c1:int) -> ints =
  let s1 = wb2(s, off, et, ct) in
  let s2 = wlu16(wlu16(s1, off + 2, sa), off + 4, ea) in
  let s3 = wlu32(s2, off + 8, fo) in
  wb2(s3, off + 16, c0, c1);

// Valid standard T64: 64 B header + 2 max_entries (64 B) = 128 B dir_end
// Entry 0: PRG 0x82, start 0x0801, end 0x0811 (16 B), off 128
// Entry 1: PRG 0x82, start 0x1000, end 0x1008 (8 B), off 144 -> total in_len 152
fn put_ok(s:ints) -> ints =
  let s1 = put_hdr(s, 0, 256, 2, 2) in
  let s2 = put_ent(s1, 64, 1, 130, 2049, 2065, 128, 72, 73) in
  put_ent(s2, 96, 1, 130, 4096, 4104, 144, 65, 160);

// ---------------------------------------------------------------------------
// Test groups (44 checks: 0..43)
// ---------------------------------------------------------------------------
fn run_h0(s:ints) -> ints =
  // 0..12: valid C64 T64 with 2 entries + all extracted summary fields
  let s0 = chk_eq(parse_t64(put_ok(s), 152), 0, 1024, 0) in
  let s1 = chk_eq(s0, 1, 1025, 1) in
  let s2 = chk_eq(s1, 2, 1026, 256) in
  let s3 = chk_eq(s2, 3, 1027, 2) in
  let s4 = chk_eq(s3, 4, 1028, 2) in
  let s5 = chk_eq(s4, 5, 1029, 128) in
  let s6 = chk_eq(s5, 6, 1030, 2) in
  let s7 = chk_eq(s6, 7, 1031, 24) in
  let s8 = chk_eq(s7, 8, 1032, 130) in
  let s9 = chk_eq(s8, 9, 1033, 2049) in
  let s10 = chk_eq(s9, 10, 1034, 2065) in
  let s11 = chk_eq(s10, 11, 1035, 128) in
  chk_eq(s11, 12, 1036, 152);

fn run_h1(s:ints) -> ints =
  // 13..15: accept C64S signature + versions 0x0101 and 0x0200
  let s13 = chk_eq(parse_t64(put_ent(put_hdr(s, 1, 257, 1, 1), 64, 1, 130, 2049, 2057, 96, 65, 66), 104), 13, 1025, 2) in
  let s14 = chk_eq(s13, 14, 1024, 0) in
  let s15 = chk_eq(parse_t64(wlu16(put_ok(s14), 32, 512), 152), 15, 1024, 0) in
  // 16..17: truncated header (0 B, 63 B)
  let s16 = chk_eq(parse_t64(put_ok(s15), 0), 16, 1024, 1) in
  let s17 = chk_eq(parse_t64(put_ok(s16), 63), 17, 1024, 1) in
  // 18..20: bad signature & control byte in trailing signature
  let s18 = chk_eq(parse_t64(wb1(put_ok(s17), 0, 88), 152), 18, 1024, 2) in
  let s19 = chk_eq(parse_t64(wb1(put_ok(s18), 18, 88), 152), 19, 1024, 2) in
  let s20 = chk_eq(parse_t64(wb1(put_ok(s19), 25, 7), 152), 20, 1024, 2) in
  // 21..23: invalid versions (0x0000, 0x0102, 0x0300)
  let s21 = chk_eq(parse_t64(wlu16(put_ok(s20), 32, 0), 152), 21, 1024, 3) in
  let s22 = chk_eq(parse_t64(wlu16(put_ok(s21), 32, 258), 152), 22, 1024, 3) in
  chk_eq(parse_t64(wlu16(put_ok(s22), 32, 768), 152), 23, 1024, 3);

fn run_s0(s:ints) -> ints =
  // 24..25: invalid max_entries (0, 65)
  let s24 = chk_eq(parse_t64(wlu16(put_ok(s), 34, 0), 152), 24, 1024, 4) in
  let s25 = chk_eq(parse_t64(wlu16(put_ok(s24), 34, 65), 152), 25, 1024, 4) in
  // 26..27: invalid used_entries (0, > max_entries)
  let s26 = chk_eq(parse_t64(wlu16(put_ok(s25), 36, 0), 152), 26, 1024, 5) in
  let s27 = chk_eq(parse_t64(wlu16(put_ok(s26), 36, 3), 152), 27, 1024, 5) in
  // 28..29: non-zero unused header bytes (38, 39)
  let s28 = chk_eq(parse_t64(wb1(put_ok(s27), 38, 1), 152), 28, 1024, 6) in
  let s29 = chk_eq(parse_t64(wb1(put_ok(s28), 39, 128), 152), 29, 1024, 6) in
  // 30..31: invalid description bytes (control char 0x0A, 0x7F)
  let s30 = chk_eq(parse_t64(wb1(put_ok(s29), 40, 10), 152), 30, 1024, 7) in
  let s31 = chk_eq(parse_t64(wb1(put_ok(s30), 63, 127), 152), 31, 1024, 7) in
  // 32: directory overflows buffer (max_entries=2 -> dir_end=128, in_len=127)
  let s32 = chk_eq(parse_t64(put_ok(s31), 127), 32, 1024, 8) in
  // 33: accept max_entries=64 boundary (dir_end=2112, in_len=2112, zero-len entry)
  chk_eq(parse_t64(put_ent(put_hdr(s32, 0, 256, 64, 1), 64, 1, 130, 2049, 2049, 2112, 88, 0), 2112), 33, 1024, 0);

fn run_s1(s:ints) -> ints =
  // 34..35: invalid entry_type (0, 2)
  let s34 = chk_eq(parse_t64(wb1(put_ok(s), 64, 0), 152), 34, 1024, 9) in
  let s35 = chk_eq(parse_t64(wb1(put_ok(s34), 96, 2), 152), 35, 1024, 9) in
  // 36: start_addr > end_addr
  let s36 = chk_eq(parse_t64(wlu16(wlu16(put_ok(s35), 66, 3000), 68, 2999), 152), 36, 1024, 10) in
  // 37: file_offset bit-31 set
  let s37 = chk_eq(parse_t64(wb4(put_ok(s36), 72, 128, 0, 0, 128), 152), 37, 1024, 11) in
  // 38..39: file_offset < dir_end (127) and > in_len (153)
  let s38 = chk_eq(parse_t64(wlu32(put_ok(s37), 72, 127), 152), 38, 1024, 12) in
  let s39 = chk_eq(parse_t64(wlu32(put_ok(s38), 72, 153), 152), 39, 1024, 12) in
  // 40: payload exceeds buffer (entry 1 ends at 144+9=153 > 152)
  let s40 = chk_eq(parse_t64(wlu16(put_ok(s39), 100, 4105), 152), 40, 1024, 13) in
  // 41..42: invalid filename bytes (control char 0x09, 0xFF)
  let s41 = chk_eq(parse_t64(wb1(put_ok(s40), 80, 9), 152), 41, 1024, 14) in
  let s42 = chk_eq(parse_t64(wb1(put_ok(s41), 127, 255), 152), 42, 1024, 14) in
  // 43: accept unused entry slot (used=1, max=2)
  chk_eq(parse_t64(wlu16(put_ok(s42), 36, 1), 152), 43, 1024, 0);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7987] (44 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 44 && r(s, 7938) == 44 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1412838401);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_s1(run_s0(run_h1(run_h0(zero_range(s, 7936, 52))))), 0));
