// Atari ST NeoChrome (.NEO) 128-Byte Image Header & Palette Validator Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts, zero reserved keyword "record",
// zero eager ints_set inside nested ternaries.
//
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..255]     : input .NEO header bytes (0..255)
//   s[1024..1037] : parser state & outputs
//     1024=err, 1025=flag, 1026=resolution, 1027=bad_pal_cnt,
//     1028=bad_fn_cnt, 1029=anim_limits, 1030=anim_speed_dir,
//     1031=num_color_steps, 1032=x_offset, 1033=y_offset,
//     1034=image_width, 1035=image_height, 1036=bad_rsv_cnt, 1037=in_len
//   s[7936..7943] : (overall_ok, passed, total, last_fail, hdr_ok, pal_ok, abi_ver=1, magic=0x4E454F30)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)
//
// Error codes (s[1024]):
//   0 = OK
//   1 = truncated header (< 128 B)
//   2 = non-zero flag (expected 0)
//   3 = invalid resolution (expected 0, 1, or 2)
//   4 = invalid ST 9-bit RGB palette entry ((entry & 0xF888) != 0)
//   5 = non-printable filename byte (expected 0x00 or 0x20..0x7E)
//   6 = invalid image_width (expected 1..640)
//   7 = invalid image_height (expected 1..400)
//   8 = non-zero reserved byte in 0x3E..0x7F (66 bytes)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers (zero signed i32 bit-31 shifts)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;
fn rbe16(s:ints, o:int) -> int = u8(s, o) * 256 + u8(s, o + 1);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn pal_step(s:ints, i:int, _d:int) -> ints =
  (rbe16(s, 4 + i * 2) & 63624) != 0 ? w(s, 1027, r(s, 1027) + 1) : s;

fn fn_step(s:ints, i:int, _d:int) -> ints =
  let c = u8(s, 36 + i) in
  (c != 0 && (c < 32 || c > 126)) ? w(s, 1028, r(s, 1028) + 1) : s;

fn rsv_step(s:ints, i:int, _d:int) -> ints =
  u8(s, 62 + i) != 0 ? w(s, 1036, r(s, 1036) + 1) : s;

// ---------------------------------------------------------------------------
// .NEO Header Validator
// ---------------------------------------------------------------------------
fn fail_at(s:ints, code:int) -> ints = w(s, 1024, code);

fn check_neo_fields(s:ints) -> ints =
  let flag = rbe16(s, 0) in
  let res = rbe16(s, 2) in
  let alim = rbe16(s, 48) in
  let aspd = rbe16(s, 50) in
  let nstp = rbe16(s, 52) in
  let xoff = rbe16(s, 54) in
  let yoff = rbe16(s, 56) in
  let iw = rbe16(s, 58) in
  let ih = rbe16(s, 60) in
  let s1 = w(w(w(w(s, 1025, flag), 1026, res), 1029, alim), 1030, aspd) in
  let s2 = w(w(w(w(s1, 1031, nstp), 1032, xoff), 1033, yoff), 1034, iw) in
  let s3 = w(s2, 1035, ih) in
  let s4 = iterate(pal_step, 16, s3, 0) in
  let s5 = iterate(fn_step, 12, s4, 0) in
  let s6 = iterate(rsv_step, 66, s5, 0) in
  flag != 0 ? fail_at(s6, 2) :
  (res > 2 ? fail_at(s6, 3) :
  (r(s6, 1027) != 0 ? fail_at(s6, 4) :
  (r(s6, 1028) != 0 ? fail_at(s6, 5) :
  ((iw < 1 || iw > 640) ? fail_at(s6, 6) :
  ((ih < 1 || ih > 400) ? fail_at(s6, 7) :
  (r(s6, 1036) != 0 ? fail_at(s6, 8) : s6))))));

fn parse_neo(s:ints, n:int) -> ints =
  let s0 = w(zero_range(s, 1024, 16), 1037, n) in
  n < 128 ? fail_at(s0, 1) : check_neo_fields(s0);

// ---------------------------------------------------------------------------
// Test buffer builders (big-endian writers)
// ---------------------------------------------------------------------------
fn wbe16(s:ints, i:int, v:int) -> ints =
  w(w(s, i, (v >> 8) & 255), i + 1, v & 255);

// Valid low-res 320x200x16 .NEO header (128 B)
fn put_valid_low(s:ints) -> ints =
  let s0 = zero_range(s, 0, 160) in
  let s1 = wbe16(wbe16(s0, 0, 0), 2, 0) in
  let s2 = wbe16(wbe16(wbe16(s1, 4, 0), 6, 1911), 8, 1792) in
  let s3 = w(w(w(w(s2, 36, 84), 37, 69), 38, 83), 39, 84) in
  let s4 = w(w(w(w(s3, 40, 46), 41, 78), 42, 69), 43, 79) in
  wbe16(wbe16(s4, 58, 320), 60, 200);

// Valid med-res 640x200x4 .NEO header with anim fields & offsets
fn put_valid_med(s:ints) -> ints =
  let s0 = put_valid_low(s) in
  let s1 = wbe16(wbe16(s0, 2, 1), 48, 257) in
  let s2 = wbe16(wbe16(s1, 50, 32), 52, 8) in
  let s3 = wbe16(wbe16(s2, 54, 16), 56, 24) in
  wbe16(wbe16(s3, 58, 640), 60, 200);

// Valid high-res 640x400x2 .NEO header
fn put_valid_high(s:ints) -> ints =
  let s0 = put_valid_low(s) in
  let s1 = wbe16(s0, 2, 2) in
  let s2 = wbe16(wbe16(s1, 34, 1911), 58, 640) in
  wbe16(s2, 60, 400);

fn chk_eq(s:ints, idx:int, slot:int, expect:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == expect ? 1 : 0);

// ---------------------------------------------------------------------------
// 44 Self-Test Vectors (groups h0, h1, g0, g1)
// ---------------------------------------------------------------------------
fn run_h0(s:ints) -> ints =
  // 0: valid low-res -> err=0
  let s0 = chk_eq(parse_neo(put_valid_low(s), 128), 0, 1024, 0) in
  // 1: flag==0
  let s1 = chk_eq(s0, 1, 1025, 0) in
  // 2: resolution==0
  let s2 = chk_eq(s1, 2, 1026, 0) in
  // 3: bad_pal_cnt==0
  let s3 = chk_eq(s2, 3, 1027, 0) in
  // 4: bad_fn_cnt==0
  let s4 = chk_eq(s3, 4, 1028, 0) in
  // 5: image_width==320
  let s5 = chk_eq(s4, 5, 1034, 320) in
  // 6: image_height==200
  let s6 = chk_eq(s5, 6, 1035, 200) in
  // 7: bad_rsv_cnt==0
  let s7 = chk_eq(s6, 7, 1036, 0) in
  // 8: valid med-res -> err=0
  let s8 = chk_eq(parse_neo(put_valid_med(s7), 128), 8, 1024, 0) in
  // 9: med-res resolution==1
  let s9 = chk_eq(s8, 9, 1026, 1) in
  // 10: med-res anim_limits==257
  let s10 = chk_eq(s9, 10, 1029, 257) in
  // 11: med-res anim_speed_dir==32
  chk_eq(s10, 11, 1030, 32);

fn run_h1(s:ints) -> ints =
  // 12: med-res num_color_steps==8
  let s12 = chk_eq(s, 12, 1031, 8) in
  // 13: med-res x_offset==16
  let s13 = chk_eq(s12, 13, 1032, 16) in
  // 14: med-res y_offset==24
  let s14 = chk_eq(s13, 14, 1033, 24) in
  // 15: med-res image_width==640
  let s15 = chk_eq(s14, 15, 1034, 640) in
  // 16: valid high-res -> err=0
  let s16 = chk_eq(parse_neo(put_valid_high(s15), 128), 16, 1024, 0) in
  // 17: high-res resolution==2
  let s17 = chk_eq(s16, 17, 1026, 2) in
  // 18: high-res image_height==400
  let s18 = chk_eq(s17, 18, 1035, 400) in
  // 19: valid space-padded filename (0x20) -> err=0
  let s19 = chk_eq(parse_neo(w(put_valid_low(s18), 44, 32), 128), 19, 1024, 0) in
  // 20: valid trailing bytes beyond 128 (pixel data) -> err=0
  let s20 = chk_eq(parse_neo(put_valid_low(s19), 160), 20, 1024, 0) in
  // 21: valid min dimensions 1x1 -> err=0
  let s21 = chk_eq(parse_neo(wbe16(wbe16(put_valid_low(s20), 58, 1), 60, 1), 128), 21, 1024, 0) in
  // 22: reject empty input (len=0) -> err=1
  let s22 = chk_eq(parse_neo(zero_range(s21, 0, 16), 0), 22, 1024, 1) in
  // 23: reject truncated header (len=127) -> err=1
  chk_eq(parse_neo(put_valid_low(s22), 127), 23, 1024, 1);

fn run_g0(s:ints) -> ints =
  // 24: reject non-zero flag (1) -> err=2
  let s24 = chk_eq(parse_neo(wbe16(put_valid_low(s), 0, 1), 128), 24, 1024, 2) in
  // 25: reject non-zero flag (0x8000) -> err=2
  let s25 = chk_eq(parse_neo(wbe16(put_valid_low(s24), 0, 32768), 128), 25, 1024, 2) in
  // 26: reject invalid resolution (3) -> err=3
  let s26 = chk_eq(parse_neo(wbe16(put_valid_low(s25), 2, 3), 128), 26, 1024, 3) in
  // 27: reject invalid resolution (0xFFFF) -> err=3
  let s27 = chk_eq(parse_neo(wbe16(put_valid_low(s26), 2, 65535), 128), 27, 1024, 3) in
  // 28: reject palette entry 0 bit 0x0008 set -> err=4
  let s28 = chk_eq(parse_neo(wbe16(put_valid_low(s27), 4, 8), 128), 28, 1024, 4) in
  // 29: reject palette entry 0 bit 0x0080 set -> err=4
  let s29 = chk_eq(parse_neo(wbe16(put_valid_low(s28), 4, 128), 128), 29, 1024, 4) in
  // 30: reject palette entry 0 bit 0x0800 set -> err=4
  let s30 = chk_eq(parse_neo(wbe16(put_valid_low(s29), 4, 2048), 128), 30, 1024, 4) in
  // 31: reject palette entry 15 high nibble 0xF000 set -> err=4
  let s31 = chk_eq(parse_neo(wbe16(put_valid_low(s30), 34, 4096), 128), 31, 1024, 4) in
  // 32: reject palette entry 7 0x0777 invalid? wait: 0x0777 is VALID! check 0x0778 -> err=4
  let s32 = chk_eq(parse_neo(wbe16(put_valid_low(s31), 18, 1912), 128), 32, 1024, 4) in
  // 33: reject filename control char 0x01 -> err=5
  let s33 = chk_eq(parse_neo(w(put_valid_low(s32), 36, 1), 128), 33, 1024, 5) in
  // 34: reject filename control char 0x1F -> err=5
  chk_eq(parse_neo(w(put_valid_low(s33), 47, 31), 128), 34, 1024, 5);

fn run_g1(s:ints) -> ints =
  // 35: reject filename DEL char 0x7F -> err=5
  let s35 = chk_eq(parse_neo(w(put_valid_low(s), 40, 127), 128), 35, 1024, 5) in
  // 36: reject filename high byte 0x80 -> err=5
  let s36 = chk_eq(parse_neo(w(put_valid_low(s35), 40, 128), 128), 36, 1024, 5) in
  // 37: reject image_width == 0 -> err=6
  let s37 = chk_eq(parse_neo(wbe16(put_valid_low(s36), 58, 0), 128), 37, 1024, 6) in
  // 38: reject image_width == 641 -> err=6
  let s38 = chk_eq(parse_neo(wbe16(put_valid_low(s37), 58, 641), 128), 38, 1024, 6) in
  // 39: reject image_height == 0 -> err=7
  let s39 = chk_eq(parse_neo(wbe16(put_valid_low(s38), 60, 0), 128), 39, 1024, 7) in
  // 40: reject image_height == 401 -> err=7
  let s40 = chk_eq(parse_neo(wbe16(put_valid_low(s39), 60, 401), 128), 40, 1024, 7) in
  // 41: reject non-zero reserved byte at 0x3E (62) -> err=8
  let s41 = chk_eq(parse_neo(w(put_valid_low(s40), 62, 1), 128), 41, 1024, 8) in
  // 42: reject non-zero reserved byte at 0x55 (85) -> err=8
  let s42 = chk_eq(parse_neo(w(put_valid_low(s41), 85, 255), 128), 42, 1024, 8) in
  // 43: reject non-zero reserved byte at 0x7F (127) -> err=8
  chk_eq(parse_neo(w(put_valid_low(s42), 127, 128), 128), 43, 1024, 8);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7987] (44 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 44 && r(s, 7938) == 44 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1313165104);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_g1(run_g0(run_h1(run_h0(zero_range(s, 7936, 56))))), 0));
