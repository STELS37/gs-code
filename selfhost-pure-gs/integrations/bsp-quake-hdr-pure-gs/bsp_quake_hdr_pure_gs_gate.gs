// Quake 1 / Half-Life BSP Map Header Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (42 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts.
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]     : input BSP wire bytes (124-byte LE header + optional lump data)
//   s[1024..1079] : parser state & cached lump descriptors
//     1024=err, 1025=version, 1026=non_empty, 1027=total_lump_bytes, 1028=in_len,
//     1029=fail_lump, 1040..1054=lump_off[0..14], 1060..1074=lump_len[0..14]
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x42535031)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) flags (0..41)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn rlu32_hi(s:ints, o:int) -> int = u8(s, o + 3);
fn rlu32_pos(s:ints, o:int) -> int =
  u8(s, o) + u8(s, o + 1) * 256 + u8(s, o + 2) * 65536 + u8(s, o + 3) * 16777216;

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a & 255), i + 1, b & 255), i + 2, c & 255), i + 3, d & 255);
fn wlu32(s:ints, i:int, v:int) -> ints =
  w(w(w(w(s, i, v & 255), i + 1, (v >> 8) & 255), i + 2, (v >> 16) & 255), i + 3, (v >> 24) & 255);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

// ---------------------------------------------------------------------------
// Quake 1 / Half-Life BSP Header Parser & Security Verifier
// Error codes:
//   0  = OK
//   1  = truncated header (< 124 B)
//   2  = version bit-31 negative-like
//   3  = invalid version (expected 29 or 30)
//   4  = lump offset bit-31 negative-like
//   5  = lump length bit-31 negative-like
//   6  = non-empty lump offset overlaps header (< 124)
//   7  = non-empty lump offset not 4-byte aligned
//   8  = non-empty lump overflows buffer (offset + length > in_len)
//   9  = overlapping non-empty lump ranges
//   10 = no non-empty lumps (empty map)
// ---------------------------------------------------------------------------
fn __l_fail(s:ints, code:int, idx:int) -> ints = w(w(s, 1024, code), 1029, idx);

fn __l_lump_store(s:ints, i:int, off:int, ln:int) -> ints =
  w(w(w(w(s, 1040 + i, off), 1060 + i, ln), 1026, r(s, 1026) + 1), 1027, r(s, 1027) + ln);

fn __l_lump_check(s:ints, i:int, in_len:int) -> ints =
  let base = 4 + i * 8 in
  rlu32_hi(s, base) >= 128 ? __l_fail(s, 4, i) :
  rlu32_hi(s, base + 4) >= 128 ? __l_fail(s, 5, i) :
  let off = rlu32_pos(s, base) in
  let ln = rlu32_pos(s, base + 4) in
  ln == 0 ? s :
  off < 124 ? __l_fail(s, 6, i) :
  (off & 3) != 0 ? __l_fail(s, 7, i) :
  (in_len - off < ln) ? __l_fail(s, 8, i) :
  __l_lump_store(s, i, off, ln);

fn lump_step(s:ints, i:int, in_len:int) -> ints =
  r(s, 1024) != 0 ? s : __l_lump_check(s, i, in_len);

// Flat anti-overlap check over all pairs (i, j) with 0 <= i < j < 15 (k = 0..224)
fn overlap_step(s:ints, k:int, _d:int) -> ints =
  r(s, 1024) != 0 ? s :
  let i = k / 15 in
  let j = k - i * 15 in
  i >= j ? s :
  let li = r(s, 1060 + i) in
  let lj = r(s, 1060 + j) in
  (li == 0 || lj == 0) ? s :
  let oi = r(s, 1040 + i) in
  let oj = r(s, 1040 + j) in
  (oi < oj + lj && oj < oi + li) ? __l_fail(s, 9, j) : s;

fn __l_after_lumps(s:ints) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1026) < 1 ? __l_fail(s, 10, 0) :
  iterate(overlap_step, 225, s, 0);

fn __l_p0(s:ints, in_len:int) -> ints =
  in_len < 124 ? __l_fail(s, 1, 0) :
  rlu32_hi(s, 0) >= 128 ? __l_fail(s, 2, 0) :
  let ver = rlu32_pos(s, 0) in
  (ver != 29 && ver != 30) ? __l_fail(s, 3, 0) :
  __l_after_lumps(iterate(lump_step, 15, w(w(s, 1025, ver), 1028, in_len), in_len));

fn parse_bsp(s:ints, in_len:int) -> ints =
  __l_p0(zero_range(s, 1024, 56), in_len);

// ---------------------------------------------------------------------------
// Fixture builders & check recorder
// ---------------------------------------------------------------------------
fn chk_eq(s:ints, cid:int, slot:int, want:int) -> ints =
  w(s, 7944 + cid, r(s, slot) == want ? 1 : 0);

fn set_lump(s:ints, i:int, off:int, ln:int) -> ints =
  wlu32(wlu32(s, 4 + i * 8, off), 8 + i * 8, ln);

// Standard valid Quake 1 BSP v29 header with 3 non-overlapping aligned lumps:
//   lump 0: off=124, len=64   (ends 188)
//   lump 1: off=188, len=32   (ends 220)
//   lump 14: off=220, len=16  (ends 236)
// total_lump_bytes = 112, non_empty = 3, in_len = 236
fn put_ok(s:ints, ver:int) -> ints =
  let s0 = wlu32(zero_range(s, 0, 260), 0, ver) in
  let s1 = set_lump(s0, 0, 124, 64) in
  let s2 = set_lump(s1, 1, 188, 32) in
  set_lump(s2, 14, 220, 16);

// ---------------------------------------------------------------------------
// Test groups (42 checks: 0..41)
// ---------------------------------------------------------------------------
fn run_h0(s:ints) -> ints =
  // 0..4: valid Quake 1 v29 header + outputs
  let s0 = chk_eq(parse_bsp(put_ok(s, 29), 236), 0, 1024, 0) in
  let s1 = chk_eq(s0, 1, 1025, 29) in
  let s2 = chk_eq(s1, 2, 1026, 3) in
  let s3 = chk_eq(s2, 3, 1027, 112) in
  let s4 = chk_eq(s3, 4, 1028, 236) in
  // 5..6: valid Half-Life v30 header
  let s5 = chk_eq(parse_bsp(put_ok(s4, 30), 236), 5, 1024, 0) in
  let s6 = chk_eq(s5, 6, 1025, 30) in
  // 7: valid with trailing padding bytes (in_len=256)
  let s7 = chk_eq(parse_bsp(put_ok(s6, 29), 256), 7, 1024, 0) in
  // 8..9: truncated header (0 B, 123 B)
  let s8 = chk_eq(parse_bsp(put_ok(s7, 29), 0), 8, 1024, 1) in
  chk_eq(parse_bsp(put_ok(s8, 29), 123), 9, 1024, 1);

fn run_h1(s:ints) -> ints =
  // 10..11: version bit-31 set & 0xFFFFFFFF
  let s10 = chk_eq(parse_bsp(wb4(put_ok(s, 29), 0, 29, 0, 0, 128), 236), 10, 1024, 2) in
  let s11 = chk_eq(parse_bsp(wb4(put_ok(s10, 29), 0, 255, 255, 255, 255), 236), 11, 1024, 2) in
  // 12..16: invalid versions (0, 28, 31, 38 Quake2, 46 Quake3)
  let s12 = chk_eq(parse_bsp(wlu32(put_ok(s11, 29), 0, 0), 236), 12, 1024, 3) in
  let s13 = chk_eq(parse_bsp(wlu32(put_ok(s12, 29), 0, 28), 236), 13, 1024, 3) in
  let s14 = chk_eq(parse_bsp(wlu32(put_ok(s13, 29), 0, 31), 236), 14, 1024, 3) in
  let s15 = chk_eq(parse_bsp(wlu32(put_ok(s14, 29), 0, 38), 236), 15, 1024, 3) in
  let s16 = chk_eq(parse_bsp(wlu32(put_ok(s15, 29), 0, 46), 236), 16, 1024, 3) in
  // 17..18: lump offset bit-31 set (lump 0, lump 14)
  let s17 = chk_eq(parse_bsp(wb4(put_ok(s16, 29), 4, 124, 0, 0, 128), 236), 17, 1024, 4) in
  let s18 = chk_eq(parse_bsp(wb4(put_ok(s17, 29), 4 + 14 * 8, 0, 0, 0, 128), 236), 18, 1024, 4) in
  // 19..20: lump length bit-31 set (lump 0, lump 5)
  let s19 = chk_eq(parse_bsp(wb4(put_ok(s18, 29), 8, 0, 0, 0, 128), 236), 19, 1024, 5) in
  chk_eq(parse_bsp(wb4(put_ok(s19, 29), 8 + 5 * 8, 16, 0, 0, 128), 236), 20, 1024, 5);

fn run_s0(s:ints) -> ints =
  // 21..23: lump offset overlaps header (0, 4, 123)
  let s21 = chk_eq(parse_bsp(set_lump(put_ok(s, 29), 0, 0, 16), 236), 21, 1024, 6) in
  let s22 = chk_eq(parse_bsp(set_lump(put_ok(s21, 29), 2, 4, 16), 236), 22, 1024, 6) in
  let s23 = chk_eq(parse_bsp(set_lump(put_ok(s22, 29), 3, 123, 16), 236), 23, 1024, 6) in
  // 24..26: unaligned non-empty lump offset (125, 126, 127)
  let s24 = chk_eq(parse_bsp(set_lump(put_ok(s23, 29), 0, 125, 16), 236), 24, 1024, 7) in
  let s25 = chk_eq(parse_bsp(set_lump(put_ok(s24, 29), 0, 126, 16), 236), 25, 1024, 7) in
  let s26 = chk_eq(parse_bsp(set_lump(put_ok(s25, 29), 0, 127, 16), 236), 26, 1024, 7) in
  // 27..29: lump overflows buffer (off-by-one 235, huge len, huge off)
  let s27 = chk_eq(parse_bsp(put_ok(s26, 29), 235), 27, 1024, 8) in
  let s28 = chk_eq(parse_bsp(set_lump(put_ok(s27, 29), 14, 220, 17), 236), 28, 1024, 8) in
  let s29 = chk_eq(parse_bsp(set_lump(put_ok(s28, 29), 7, 240, 4), 236), 29, 1024, 8) in
  // 30: empty map (all 15 lumps len=0)
  chk_eq(parse_bsp(wlu32(zero_range(s29, 0, 160), 0, 29), 160), 30, 1024, 10);

fn run_s1(s:ints) -> ints =
  // 31: overlap adjacent (lump 0 ends at 188, lump 1 starts at 184)
  let s31 = chk_eq(parse_bsp(set_lump(put_ok(s, 29), 1, 184, 32), 236), 31, 1024, 9) in
  // 32: identical range overlap (lump 2 == lump 0)
  let s32 = chk_eq(parse_bsp(set_lump(put_ok(s31, 29), 2, 124, 64), 236), 32, 1024, 9) in
  // 33: contained lump overlap (lump 3 inside lump 0)
  let s33 = chk_eq(parse_bsp(set_lump(put_ok(s32, 29), 3, 140, 16), 236), 33, 1024, 9) in
  // 34: out-of-order overlap (lump 14 overlaps lump 0)
  let s34 = chk_eq(parse_bsp(set_lump(put_ok(s33, 29), 14, 160, 16), 236), 34, 1024, 9) in
  // 35: empty lump with offset 0 is allowed
  let s35 = chk_eq(parse_bsp(set_lump(put_ok(s34, 29), 5, 0, 0), 236), 35, 1024, 0) in
  // 36: single non-empty lump exact fit (off=124, len=4, in_len=128)
  let s36 = chk_eq(parse_bsp(set_lump(wlu32(zero_range(s35, 0, 160), 0, 29), 0, 124, 4), 128), 36, 1024, 0) in
  // 37: non-empty lump with non-multiple-of-4 length is allowed when next lump is 4-byte aligned
  let s37 = chk_eq(parse_bsp(set_lump(set_lump(wlu32(zero_range(s36, 0, 160), 0, 30), 0, 124, 5), 1, 132, 4), 136), 37, 1024, 0) in
  // 38: verify fail_lump recorded on error (lump 14 overflow -> fail_lump == 14)
  let s38 = chk_eq(parse_bsp(set_lump(put_ok(s37, 29), 14, 220, 17), 236), 38, 1029, 14) in
  // 39: verify fail_lump recorded on overlap (lump 14 overlaps lump 0 -> fail_lump == 14)
  let s39 = chk_eq(parse_bsp(set_lump(put_ok(s38, 29), 14, 160, 16), 236), 39, 1029, 14) in
  // 40: verify out-of-order non-overlapping lumps are accepted
  let s40 = chk_eq(parse_bsp(set_lump(set_lump(wlu32(zero_range(s39, 0, 160), 0, 29), 0, 140, 8), 1, 124, 16), 148), 40, 1024, 0) in
  // 41: verify single lump at index 14 is accepted
  chk_eq(parse_bsp(set_lump(wlu32(zero_range(s40, 0, 160), 0, 30), 14, 124, 4), 128), 41, 1024, 0);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985] (42 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1112756273);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_s1(run_s0(run_h1(run_h0(zero_range(s, 7936, 50))))), 0));
