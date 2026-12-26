// Adobe Photoshop PSD Header & Section Framing Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (42 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts.
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..1023]    : input PSD wire bytes
//   s[1024..1038] : parser state & outputs
//     1024=err, 1025=version, 1026=channels, 1027=height, 1028=width,
//     1029=depth, 1030=color_mode, 1031=cmd_len, 1032=res_len, 1033=lm_len,
//     1034=total_sec, 1035=img_off, 1036=img_comp, 1037=in_len, 1038=exp_img_len
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x38425053)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) flags (0..41)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers (zero signed i32 bit-31 shifts)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn ru16(s:ints, o:int) -> int = u8(s, o) * 256 + u8(s, o + 1);

fn ru32_cap(s:ints, o:int) -> int =
  (u8(s, o) != 0 || u8(s, o + 1) >= 16) ? 1048577
  : (u8(s, o + 1) * 65536 + u8(s, o + 2) * 256 + u8(s, o + 3));

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb2(s:ints, i:int, a:int, b:int) -> ints = w(w(s, i, a & 255), i + 1, b & 255);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a & 255), i + 1, b & 255), i + 2, c & 255), i + 3, d & 255);

fn wu16(s:ints, i:int, v:int) -> ints = wb2(s, i, (v >> 8) & 255, v & 255);
fn wu32(s:ints, i:int, v:int) -> ints =
  wb4(s, i, (v >> 24) & 255, (v >> 16) & 255, (v >> 8) & 255, v & 255);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn depth_ok(d:int) -> int = (d == 1 || d == 8 || d == 16 || d == 32) ? 1 : 0;
fn mode_ok(m:int) -> int =
  (m == 0 || m == 1 || m == 2 || m == 3 || m == 4 || m == 7 || m == 8 || m == 9) ? 1 : 0;
fn comp_ok(c:int) -> int = (c >= 0 && c <= 3) ? 1 : 0;

// ---------------------------------------------------------------------------
// PSD Header & Section Parser (strict single-use linear s:ints)
// Error codes:
//   0  = OK
//   1  = truncated header (<26 B) or truncated section length field (<4 B)
//   2  = bad signature (expected "8BPS")
//   3  = bad version (expected 1)
//   4  = non-zero reserved byte (bytes 6..11)
//   5  = bad channels (expected 1..56)
//   6  = bad height (expected 1..30000)
//   7  = bad width (expected 1..30000)
//   8  = bad depth (expected 1/8/16/32)
//   9  = bad color_mode (expected 0/1/2/3/4/7/8/9)
//   10 = bad Color Mode Data length for color_mode
//   11 = section length exceeds anti-bomb cap (1048576 B)
//   12 = truncated section body
//   13 = missing or invalid Image Data compression marker (expected 0..3)
//   14 = trailing garbage after expected Image Data end
// ---------------------------------------------------------------------------
fn __l_fail(s:ints, code:int) -> ints = w(s, 1024, code);

fn __l_parse_img(s:ints, in_len:int, exp_img_len:int, img_off:int) -> ints =
  (img_off + 2 > in_len) ? __l_fail(s, 13) :
  let comp = ru16(s, img_off) in
  comp_ok(comp) == 0 ? __l_fail(s, 13) :
  (exp_img_len >= 0 && in_len != img_off + exp_img_len) ? __l_fail(s, 14) :
  w(w(w(s, 1035, img_off), 1036, comp), 1024, 0);

fn __l_parse_lm(s:ints, in_len:int, exp_img_len:int, cmd_len:int, res_len:int, lm_off:int) -> ints =
  (lm_off + 4 > in_len) ? __l_fail(s, 1) :
  let lm_len = ru32_cap(s, lm_off) in
  lm_len > 1048576 ? __l_fail(s, 11) :
  let total_sec = cmd_len + res_len + lm_len in
  total_sec > 1048576 ? __l_fail(s, 11) :
  (lm_len > in_len - (lm_off + 4)) ? __l_fail(s, 12) :
  __l_parse_img(w(w(s, 1033, lm_len), 1034, total_sec), in_len, exp_img_len, lm_off + 4 + lm_len);

fn __l_parse_res(s:ints, in_len:int, exp_img_len:int, cmd_len:int, res_off:int) -> ints =
  (res_off + 4 > in_len) ? __l_fail(s, 1) :
  let res_len = ru32_cap(s, res_off) in
  res_len > 1048576 ? __l_fail(s, 11) :
  (res_len > in_len - (res_off + 4)) ? __l_fail(s, 12) :
  __l_parse_lm(w(s, 1032, res_len), in_len, exp_img_len, cmd_len, res_len, res_off + 4 + res_len);

fn __l_parse_cmd(s:ints, in_len:int, exp_img_len:int, mode:int) -> ints =
  (26 + 4 > in_len) ? __l_fail(s, 1) :
  let cmd_len = ru32_cap(s, 26) in
  cmd_len > 1048576 ? __l_fail(s, 11) :
  (mode == 2 && cmd_len != 768) ? __l_fail(s, 10) :
  (mode != 2 && mode != 8 && cmd_len != 0) ? __l_fail(s, 10) :
  (cmd_len > in_len - 30) ? __l_fail(s, 12) :
  __l_parse_res(w(s, 1031, cmd_len), in_len, exp_img_len, cmd_len, 30 + cmd_len);

fn __l_parse_hdr2(s:ints, in_len:int, exp_img_len:int) -> ints =
  let ch = ru16(s, 12) in
  let h = ru32_cap(s, 14) in
  let wd = ru32_cap(s, 18) in
  let d = ru16(s, 22) in
  let m = ru16(s, 24) in
  (ch < 1 || ch > 56) ? __l_fail(s, 5) :
  (h < 1 || h > 30000) ? __l_fail(s, 6) :
  (wd < 1 || wd > 30000) ? __l_fail(s, 7) :
  depth_ok(d) == 0 ? __l_fail(s, 8) :
  mode_ok(m) == 0 ? __l_fail(s, 9) :
  __l_parse_cmd(w(w(w(w(w(s, 1026, ch), 1027, h), 1028, wd), 1029, d), 1030, m), in_len, exp_img_len, m);

fn __l_parse_hdr1(s:ints, in_len:int, exp_img_len:int) -> ints =
  (u8(s, 0) != 56 || u8(s, 1) != 66 || u8(s, 2) != 80 || u8(s, 3) != 83) ? __l_fail(s, 2) :
  let ver = ru16(s, 4) in
  ver != 1 ? __l_fail(s, 3) :
  (u8(s, 6) != 0 || u8(s, 7) != 0 || u8(s, 8) != 0 ||
   u8(s, 9) != 0 || u8(s, 10) != 0 || u8(s, 11) != 0) ? __l_fail(s, 4) :
  __l_parse_hdr2(w(s, 1025, ver), in_len, exp_img_len);

fn parse_psd(s:ints, in_len:int, exp_img_len:int) -> ints =
  let s0 = w(w(zero_range(s, 1024, 15), 1037, in_len), 1038, exp_img_len) in
  in_len < 26 ? __l_fail(s0, 1) : __l_parse_hdr1(s0, in_len, exp_img_len);

// ---------------------------------------------------------------------------
// Synthetic PSD builder helpers (strictly linear)
// ---------------------------------------------------------------------------
fn put_psd_hdr(s:ints, ch:int, h:int, wd:int, depth:int, mode:int) -> ints =
  let s0 = zero_range(s, 0, 48) in
  let s1 = wb4(s0, 0, 56, 66, 80, 83) in // "8BPS"
  let s2 = wu16(s1, 4, 1) in             // version 1
  // bytes 6..11 already 0x00
  let s3 = wu16(s2, 12, ch) in
  let s4 = wu32(s3, 14, h) in
  let s5 = wu32(s4, 18, wd) in
  let s6 = wu16(s5, 22, depth) in
  wu16(s6, 24, mode);

// Minimal valid PSD with cmd_len=0, res_len=0, lm_len=0, compression=comp (total 40 B)
fn put_min_psd(s:ints, ch:int, h:int, wd:int, depth:int, mode:int, comp:int) -> ints =
  wu16(wu32(wu32(wu32(put_psd_hdr(s, ch, h, wd, depth, mode), 26, 0), 30, 0), 34, 0), 38, comp);

// Indexed PSD with cmd_len=768, res_len=0, lm_len=0, comp=0 (total 808 B)
fn put_idx_psd(s:ints, cmd_len:int) -> ints =
  let s0 = zero_range(s, 0, 820) in
  let s1 = wb4(s0, 0, 56, 66, 80, 83) in
  let s2 = wu16(wu16(wu32(wu32(wu16(wu16(s1, 4, 1), 12, 1), 14, 4), 18, 4), 22, 8), 24, 2) in
  wu32(s2, 26, cmd_len);

fn chk_eq(s:ints, idx:int, slot:int, expected:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == expected ? 1 : 0);

// ---------------------------------------------------------------------------
// Test suite: 42 checks (0..41)
// ---------------------------------------------------------------------------
fn run_h0(s:ints) -> ints =
  // 0: valid minimal RGB 8-bit 16x16
  let s0 = chk_eq(parse_psd(put_min_psd(s, 3, 16, 16, 8, 3, 0), 40, -1), 0, 1024, 0) in
  // 1: valid Bitmap 1-bit
  let s1 = chk_eq(parse_psd(put_min_psd(s0, 1, 8, 8, 1, 0, 0), 40, -1), 1, 1024, 0) in
  // 2: valid Grayscale 16-bit
  let s2 = chk_eq(parse_psd(put_min_psd(s1, 1, 10, 10, 16, 1, 1), 40, -1), 2, 1024, 0) in
  // 3: valid CMYK 8-bit
  let s3 = chk_eq(parse_psd(put_min_psd(s2, 4, 12, 12, 8, 4, 0), 40, -1), 3, 1024, 0) in
  // 4: valid Multichannel 32-bit, max channels=56
  let s4 = chk_eq(parse_psd(put_min_psd(s3, 56, 2, 2, 32, 7, 2), 40, -1), 4, 1024, 0) in
  // 5: valid Duotone with Color Mode Data cmd_len=12
  let s5 = chk_eq(parse_psd(wu32(put_psd_hdr(s4, 1, 4, 4, 8, 8), 26, 12), 52, -1), 5, 1024, 0) in
  // 6: valid Lab 16-bit
  let s6 = chk_eq(parse_psd(put_min_psd(s5, 3, 6, 6, 16, 9, 3), 40, -1), 6, 1024, 0) in
  // 7: valid Indexed 8-bit with exact cmd_len=768
  let s7 = chk_eq(parse_psd(put_idx_psd(s6, 768), 808, 2), 7, 1024, 0) in
  // 8: reject truncated header (len=25)
  let s8 = chk_eq(parse_psd(put_min_psd(s7, 3, 16, 16, 8, 3, 0), 25, -1), 8, 1024, 1) in
  // 9: reject bad signature ("8BPX")
  let s9 = chk_eq(parse_psd(wb1(put_min_psd(s8, 3, 16, 16, 8, 3, 0), 3, 88), 40, -1), 9, 1024, 2) in
  // 10: reject PSB version 2
  chk_eq(parse_psd(wu16(put_min_psd(s9, 3, 16, 16, 8, 3, 0), 4, 2), 40, -1), 10, 1024, 3);

fn run_h1(s:ints) -> ints =
  // 11: reject version 0
  let s11 = chk_eq(parse_psd(wu16(put_min_psd(s, 3, 16, 16, 8, 3, 0), 4, 0), 40, -1), 11, 1024, 3) in
  // 12: reject non-zero reserved byte at offset 6
  let s12 = chk_eq(parse_psd(wb1(put_min_psd(s11, 3, 16, 16, 8, 3, 0), 6, 1), 40, -1), 12, 1024, 4) in
  // 13: reject non-zero reserved byte at offset 11
  let s13 = chk_eq(parse_psd(wb1(put_min_psd(s12, 3, 16, 16, 8, 3, 0), 11, 255), 40, -1), 13, 1024, 4) in
  // 14: reject channels == 0
  let s14 = chk_eq(parse_psd(put_min_psd(s13, 0, 16, 16, 8, 3, 0), 40, -1), 14, 1024, 5) in
  // 15: reject channels == 57
  let s15 = chk_eq(parse_psd(put_min_psd(s14, 57, 16, 16, 8, 3, 0), 40, -1), 15, 1024, 5) in
  // 16: reject height == 0
  let s16 = chk_eq(parse_psd(put_min_psd(s15, 3, 0, 16, 8, 3, 0), 40, -1), 16, 1024, 6) in
  // 17: reject height == 30001
  let s17 = chk_eq(parse_psd(put_min_psd(s16, 3, 30001, 16, 8, 3, 0), 40, -1), 17, 1024, 6) in
  // 18: reject width == 0
  let s18 = chk_eq(parse_psd(put_min_psd(s17, 3, 16, 0, 8, 3, 0), 40, -1), 18, 1024, 7) in
  // 19: reject width == 30001
  let s19 = chk_eq(parse_psd(put_min_psd(s18, 3, 16, 30001, 8, 3, 0), 40, -1), 19, 1024, 7) in
  // 20: reject width high-bit bomb (0x80000001)
  let s20 = chk_eq(parse_psd(wb4(put_min_psd(s19, 3, 16, 16, 8, 3, 0), 18, 128, 0, 0, 1), 40, -1), 20, 1024, 7) in
  // 21: reject depth == 24
  chk_eq(parse_psd(put_min_psd(s20, 3, 16, 16, 24, 3, 0), 40, -1), 21, 1024, 8);

fn run_s0(s:ints) -> ints =
  // 22: reject depth == 4
  let s22 = chk_eq(parse_psd(put_min_psd(s, 3, 16, 16, 4, 3, 0), 40, -1), 22, 1024, 8) in
  // 23: reject color_mode == 5
  let s23 = chk_eq(parse_psd(put_min_psd(s22, 3, 16, 16, 8, 5, 0), 40, -1), 23, 1024, 9) in
  // 24: reject color_mode == 6
  let s24 = chk_eq(parse_psd(put_min_psd(s23, 3, 16, 16, 8, 6, 0), 40, -1), 24, 1024, 9) in
  // 25: reject Indexed with cmd_len == 0
  let s25 = chk_eq(parse_psd(put_idx_psd(s24, 0), 40, -1), 25, 1024, 10) in
  // 26: reject Indexed with cmd_len == 767
  let s26 = chk_eq(parse_psd(put_idx_psd(s25, 767), 807, -1), 26, 1024, 10) in
  // 27: reject RGB with non-zero cmd_len == 4
  let s27 = chk_eq(parse_psd(wu32(put_min_psd(s26, 3, 16, 16, 8, 3, 0), 26, 4), 44, -1), 27, 1024, 10) in
  // 28: reject truncated Color Mode Data length field (len=29)
  let s28 = chk_eq(parse_psd(put_min_psd(s27, 3, 16, 16, 8, 3, 0), 29, -1), 28, 1024, 1) in
  // 29: reject Color Mode Data BE32 anti-bomb overflow (0x00100001)
  let s29 = chk_eq(parse_psd(wb4(put_min_psd(s28, 3, 16, 16, 8, 3, 0), 26, 0, 16, 0, 1), 40, -1), 29, 1024, 11) in
  // 30: reject Color Mode Data high-bit BE32 (0x80000000)
  let s30 = chk_eq(parse_psd(wb4(put_min_psd(s29, 3, 16, 16, 8, 3, 0), 26, 128, 0, 0, 0), 40, -1), 30, 1024, 11) in
  // 31: reject truncated Image Resources body (res_len=16, only 6 B remain)
  chk_eq(parse_psd(wu32(put_min_psd(s30, 3, 16, 16, 8, 3, 0), 30, 16), 40, -1), 31, 1024, 12);

fn run_s1(s:ints) -> ints =
  // 32: reject truncated Layer & Mask Info length field (len=37)
  let s32 = chk_eq(parse_psd(put_min_psd(s, 3, 16, 16, 8, 3, 0), 37, -1), 32, 1024, 1) in
  // 33: reject truncated Layer & Mask Info body (lm_len=8, only 2 B remain)
  let s33 = chk_eq(parse_psd(wu32(put_min_psd(s32, 3, 16, 16, 8, 3, 0), 34, 8), 40, -1), 33, 1024, 12) in
  // 34: reject missing Image Data compression marker (0 B after Layer & Mask)
  let s34 = chk_eq(parse_psd(put_min_psd(s33, 3, 16, 16, 8, 3, 0), 38, -1), 34, 1024, 13) in
  // 35: reject invalid Image Data compression method == 4
  let s35 = chk_eq(parse_psd(put_min_psd(s34, 3, 16, 16, 8, 3, 4), 40, -1), 35, 1024, 13) in
  // 36: valid RLE (comp=1) with res_len=8, lm_len=6 (total 54 B)
  let s36 = chk_eq(parse_psd(wu16(wu32(wu32(wu32(put_psd_hdr(s35, 4, 30000, 30000, 8, 4), 26, 0), 30, 8), 42, 6), 52, 1), 54, 2), 36, 1024, 0) in
  // 37: reject trailing garbage after exp_img_len=2 (len=41 instead of 40)
  let s37 = chk_eq(parse_psd(put_min_psd(s36, 3, 16, 16, 8, 3, 0), 41, 2), 37, 1024, 14) in
  // 38..41: verify parsed fields on valid CMYK 30000x30000 with res_len=8, lm_len=6
  let s38 = chk_eq(parse_psd(wu16(wu32(wu32(wu32(put_psd_hdr(s37, 4, 30000, 30000, 8, 4), 26, 0), 30, 8), 42, 6), 52, 1), 54, 2), 38, 1026, 4) in
  let s39 = chk_eq(s38, 39, 1027, 30000) in
  let s40 = chk_eq(s39, 40, 1028, 30000) in
  chk_eq(s40, 41, 1034, 14);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985] (42 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 943870035);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_s1(run_s0(run_h1(run_h0(zero_range(s, 7936, 50))))), 0));
