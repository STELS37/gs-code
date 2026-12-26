// Autodesk Animator (.cel) 32-Byte Image Header Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts.
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..255]     : input CEL wire bytes (32-byte LE header + optional palette + pixels)
//   s[1024..1039] : parser state & outputs
//     1024=err, 1025=width, 1026=height, 1027=x_off, 1028=y_off, 1029=bits,
//     1030=compression, 1031=size, 1032=has_pal, 1033=in_len, 1034=bad_res
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x43454C31)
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

// 16 reserved zero bytes validator (offsets 16..31)
fn res_step(s:ints, i:int, _d:int) -> ints =
  u8(s, 16 + i) != 0 ? w(s, 1034, 1) : s;

// ---------------------------------------------------------------------------
// Autodesk CEL Header Parser & Security Verifier
// Error codes:
//   0  = OK
//   1  = truncated header (< 32 B)
//   2  = invalid magic (expected LE16 0x9119)
//   3  = invalid width (outside 1..16384)
//   4  = invalid height (outside 1..16384)
//   5  = invalid bits (!= 8)
//   6  = invalid compression (!= 0)
//   7  = size bit-31 negative-like
//   8  = size != width * height
//   9  = non-zero reserved byte (offsets 16..31)
//   10 = truncated pixel payload (32 + size > in_len)
// ---------------------------------------------------------------------------
fn __l_fail(s:ints, code:int) -> ints = w(s, 1024, code);

fn __l_p4(s:ints, sz:int, in_len:int) -> ints =
  let s1 = iterate(res_step, 16, s, 0) in
  r(s1, 1034) != 0 ? __l_fail(s1, 9) :
  (in_len - 32 < sz) ? __l_fail(s1, 10) :
  let has_pal = (in_len - 32 - sz >= 768) ? 1 : 0 in
  w(w(w(s1, 1031, sz), 1032, has_pal), 1033, in_len);

fn __l_p3(s:ints, wh:int, in_len:int) -> ints =
  rlu32_hi(s, 12) >= 128 ? __l_fail(s, 7) :
  let sz = rlu32_pos(s, 12) in
  sz != wh ? __l_fail(s, 8) :
  __l_p4(s, sz, in_len);

fn __l_p2(s:ints, wh:int, in_len:int) -> ints =
  let bits = u8(s, 10) in
  bits != 8 ? __l_fail(s, 5) :
  let comp = u8(s, 11) in
  comp != 0 ? __l_fail(s, 6) :
  __l_p3(w(w(s, 1029, bits), 1030, comp), wh, in_len);

fn __l_p1(s:ints, in_len:int) -> ints =
  let wd = rlu16(s, 2) in
  (wd < 1 || wd > 16384) ? __l_fail(s, 3) :
  let ht = rlu16(s, 4) in
  (ht < 1 || ht > 16384) ? __l_fail(s, 4) :
  let xo = rlu16(s, 6) in
  let yo = rlu16(s, 8) in
  __l_p2(w(w(w(w(s, 1025, wd), 1026, ht), 1027, xo), 1028, yo), wd * ht, in_len);

fn __l_p0(s:ints, in_len:int) -> ints =
  in_len < 32 ? __l_fail(s, 1) :
  rlu16(s, 0) != 37145 ? __l_fail(s, 2) :
  __l_p1(s, in_len);

fn parse_cel(s:ints, in_len:int) -> ints =
  __l_p0(zero_range(s, 1024, 16), in_len);

// ---------------------------------------------------------------------------
// Fixture builders & check recorder
// ---------------------------------------------------------------------------
fn chk_eq(s:ints, cid:int, slot:int, want:int) -> ints =
  w(s, 7944 + cid, r(s, slot) == want ? 1 : 0);

// Standard valid 32-byte CEL header:
//   magic=0x9119 (37145), width=16, height=10, x_off=4, y_off=8,
//   bits=8, compression=0, size=160, reserved[16..31]=0
fn put_ok(s:ints) -> ints =
  let s0 = zero_range(s, 0, 224) in
  let s1 = wlu16(s0, 0, 37145) in
  let s2 = wlu16(wlu16(s1, 2, 16), 4, 10) in
  let s3 = wlu16(wlu16(s2, 6, 4), 8, 8) in
  let s4 = wb1(wb1(s3, 10, 8), 11, 0) in
  wlu32(s4, 12, 160);

// ---------------------------------------------------------------------------
// Test groups (44 checks: 0..43)
// ---------------------------------------------------------------------------
fn run_h0(s:ints) -> ints =
  // 0..9: valid 16x10 CEL header without palette (192 B) + all extracted fields
  let s0 = chk_eq(parse_cel(put_ok(s), 192), 0, 1024, 0) in
  let s1 = chk_eq(s0, 1, 1025, 16) in
  let s2 = chk_eq(s1, 2, 1026, 10) in
  let s3 = chk_eq(s2, 3, 1027, 4) in
  let s4 = chk_eq(s3, 4, 1028, 8) in
  let s5 = chk_eq(s4, 5, 1029, 8) in
  let s6 = chk_eq(s5, 6, 1030, 0) in
  let s7 = chk_eq(s6, 7, 1031, 160) in
  let s8 = chk_eq(s7, 8, 1032, 0) in
  chk_eq(s8, 9, 1033, 192);

fn run_h1(s:ints) -> ints =
  // 10..11: valid 16x10 CEL header with 768-byte palette (960 B)
  let s10 = chk_eq(parse_cel(put_ok(s), 960), 10, 1024, 0) in
  let s11 = chk_eq(s10, 11, 1032, 1) in
  // 12..13: truncated header (0 B, 31 B)
  let s12 = chk_eq(parse_cel(put_ok(s11), 0), 12, 1024, 1) in
  let s13 = chk_eq(parse_cel(put_ok(s12), 31), 13, 1024, 1) in
  // 14..17: invalid magic variants
  let s14 = chk_eq(parse_cel(wb1(put_ok(s13), 0, 0), 192), 14, 1024, 2) in
  let s15 = chk_eq(parse_cel(wb1(put_ok(s14), 1, 0), 192), 15, 1024, 2) in
  let s16 = chk_eq(parse_cel(wlu16(put_ok(s15), 0, 6465), 192), 16, 1024, 2) in
  let s17 = chk_eq(parse_cel(wlu16(put_ok(s16), 0, 37144), 192), 17, 1024, 2) in
  // 18..20: invalid width (0, 16385, 65535)
  let s18 = chk_eq(parse_cel(wlu16(put_ok(s17), 2, 0), 192), 18, 1024, 3) in
  let s19 = chk_eq(parse_cel(wlu16(put_ok(s18), 2, 16385), 192), 19, 1024, 3) in
  chk_eq(parse_cel(wlu16(put_ok(s19), 2, 65535), 192), 20, 1024, 3);

fn run_s0(s:ints) -> ints =
  // 21..23: invalid height (0, 16385, 65535)
  let s21 = chk_eq(parse_cel(wlu16(put_ok(s), 4, 0), 192), 21, 1024, 4) in
  let s22 = chk_eq(parse_cel(wlu16(put_ok(s21), 4, 16385), 192), 22, 1024, 4) in
  let s23 = chk_eq(parse_cel(wlu16(put_ok(s22), 4, 65535), 192), 23, 1024, 4) in
  // 24..26: invalid bits (0, 4, 16)
  let s24 = chk_eq(parse_cel(wb1(put_ok(s23), 10, 0), 192), 24, 1024, 5) in
  let s25 = chk_eq(parse_cel(wb1(put_ok(s24), 10, 4), 192), 25, 1024, 5) in
  let s26 = chk_eq(parse_cel(wb1(put_ok(s25), 10, 16), 192), 26, 1024, 5) in
  // 27..29: invalid compression (1, 2, 255)
  let s27 = chk_eq(parse_cel(wb1(put_ok(s26), 11, 1), 192), 27, 1024, 6) in
  let s28 = chk_eq(parse_cel(wb1(put_ok(s27), 11, 2), 192), 28, 1024, 6) in
  let s29 = chk_eq(parse_cel(wb1(put_ok(s28), 11, 255), 192), 29, 1024, 6) in
  // 30..31: size bit-31 negative-like (0x800000A0, 0xFFFFFFFF)
  let s30 = chk_eq(parse_cel(wb4(put_ok(s29), 12, 160, 0, 0, 128), 192), 30, 1024, 7) in
  chk_eq(parse_cel(wb4(put_ok(s30), 12, 255, 255, 255, 255), 192), 31, 1024, 7);

fn run_s1(s:ints) -> ints =
  // 32..34: size mismatch (0, 159, 161 vs 16*10=160)
  let s32 = chk_eq(parse_cel(wlu32(put_ok(s), 12, 0), 192), 32, 1024, 8) in
  let s33 = chk_eq(parse_cel(wlu32(put_ok(s32), 12, 159), 192), 33, 1024, 8) in
  let s34 = chk_eq(parse_cel(wlu32(put_ok(s33), 12, 161), 192), 34, 1024, 8) in
  // 35..37: non-zero reserved bytes at start (16), mid (23), end (31)
  let s35 = chk_eq(parse_cel(wb1(put_ok(s34), 16, 1), 192), 35, 1024, 9) in
  let s36 = chk_eq(parse_cel(wb1(put_ok(s35), 23, 255), 192), 36, 1024, 9) in
  let s37 = chk_eq(parse_cel(wb1(put_ok(s36), 31, 128), 192), 37, 1024, 9) in
  // 38..39: truncated pixel payload (191 B off-by-one, 32 B header-only)
  let s38 = chk_eq(parse_cel(put_ok(s37), 191), 38, 1024, 10) in
  let s39 = chk_eq(parse_cel(put_ok(s38), 32), 39, 1024, 10) in
  // 40: accept minimal 1x1 image (33 B)
  let s40 = chk_eq(parse_cel(wlu32(wlu16(wlu16(put_ok(s39), 2, 1), 4, 1), 12, 1), 33), 40, 1024, 0) in
  // 41: accept 1x1 image with palette (801 B)
  let s41 = chk_eq(parse_cel(wlu32(wlu16(wlu16(put_ok(s40), 2, 1), 4, 1), 12, 1), 801), 41, 1032, 1) in
  // 42: accept boundary width=16384, height=1 (size=16384, in_len=16416)
  let s42 = chk_eq(parse_cel(wlu32(wlu16(wlu16(put_ok(s41), 2, 16384), 4, 1), 12, 16384), 16416), 42, 1024, 0) in
  // 43: accept boundary width=1, height=16384 (size=16384, in_len=16416)
  chk_eq(parse_cel(wlu32(wlu16(wlu16(put_ok(s42), 2, 1), 4, 16384), 12, 16384), 16416), 43, 1024, 0);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7987] (44 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 44 && r(s, 7938) == 44 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1128614961);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_s1(run_s0(run_h1(run_h0(zero_range(s, 7936, 52))))), 0));
