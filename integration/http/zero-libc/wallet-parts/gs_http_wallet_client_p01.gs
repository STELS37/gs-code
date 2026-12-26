// Pure-GS zero-libc port of integration/http/zero-libc/gs_http_wallet_client.c
// Supports: --selftest, --eval-json <json>, --probe 127.0.0.1 <port> <path> [timeout_ms]

effect(mmap)
fn wr_u32(b:int, off:int, v:int) -> int =
  let z0 = buf_set_byte(b, off, v & 255) in
  let z1 = z0 != 999999999 ? buf_set_byte(b, off + 1, (v >> 8) & 255) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, off + 2, (v >> 16) & 255) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, off + 3, (v >> 24) & 255) : 0 in
  z3 != 999999999 ? 0 : 0;

effect(mmap)
fn rd64(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) |
  (buf_byte(b, off + 5) << 40) |
  (buf_byte(b, off + 6) << 48) |
  (buf_byte(b, off + 7) << 56);

effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  let z0 = wr_u32(b, off, v & 4294967295) in
  let z1 = wr_u32(b, off + 4, (v >> 32) & 4294967295) in
  (z0 + z1) * 0;

fn is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;

fn is_digit(c:int) -> int =
  (c >= 48 && c <= 57) ? 1 : 0;

fn is_esc(c:int) -> int =
  (c == 34 || c == 92 || c == 47 || c == 98 || c == 102 || c == 110 || c == 114 || c == 116) ? 1 : 0;

fn is_hex(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102)) ? 1 : 0;

effect(mmap)
fn out_push(b:int, c:int) -> int =
  let pos = rd64(b, 141000) in
  pos < 16380 ? (let z0 = buf_set_byte(b, 65536 + pos, c) in wr64(b, 141000, pos + 1) + z0 * 0) : 0;

effect(mmap, write)
fn flush_out(b:int) -> int =
  let len = rd64(b, 141000) in
  let w = len > 0 ? sys_write(1, b + 65536, len) : 0 in
  wr64(b, 141000, 0) + w * 0;

effect(mmap)
fn step_write_dec(b:int, k:int) -> int =
  let v = rd64(b, 141376) in
  let pos = rd64(b, 141368) in
  v > 0 ? (
    let d = v % 10 in
    let z0 = buf_set_byte(b, 141400 + pos, 48 + d) in
    let z1 = wr64(b, 141368, pos + 1) in
    let z2 = wr64(b, 141376, v / 10) in
    b + (z0 + z1 + z2) * 0
  ) : b;

effect(mmap)
fn step_rev_dec(b:int, k:int) -> int =
  let rem = rd64(b, 141368) in
  rem > 0 ? (
    let idx = rem - 1 in
    let ch = buf_byte(b, 141400 + idx) in
    let z0 = out_push(b, ch) in
    let z1 = wr64(b, 141368, idx) in
    b + (z0 + z1) * 0
  ) : b;

effect(mmap)
fn out_dec(b:int, v:int) -> int =
  v == 0 ? out_push(b, 48) : (
    let neg = v < 0 ? 1 : 0 in
    let abs_v = neg == 1 ? (0 - v) : v in
    let z0 = neg == 1 ? out_push(b, 45) : 0 in
    let z1 = z0 != 999999999 ? (wr64(b, 141368, 0) + wr64(b, 141376, abs_v)) : 0 in
    let b1 = z1 != 999999999 ? iterate(step_write_dec, 24, b) : b in
    let b2 = iterate(step_rev_dec, 24, b1) in
    b2 * 0
  );

effect(mmap)
fn app_throw_p1(b:int) -> int =
  let p = 65536 + rd64(b, 141000) in
  let _s0 = buf_set_byte(b, p + 0, 91) in
  let _s1 = buf_set_byte(b, p + 1, 123) in
  let _s2 = buf_set_byte(b, p + 2, 34) in
  let _s3 = buf_set_byte(b, p + 3, 105) in
  let _s4 = buf_set_byte(b, p + 4, 100) in
  let _s5 = buf_set_byte(b, p + 5, 34) in
  let _s6 = buf_set_byte(b, p + 6, 58) in
  let _s7 = buf_set_byte(b, p + 7, 34) in
  let _s8 = buf_set_byte(b, p + 8, 97) in
  let _s9 = buf_set_byte(b, p + 9, 112) in
  let _s10 = buf_set_byte(b, p + 10, 105) in
  let _s11 = buf_set_byte(b, p + 11, 45) in
  let _s12 = buf_set_byte(b, p + 12, 98) in
  let _s13 = buf_set_byte(b, p + 13, 97) in
  let _s14 = buf_set_byte(b, p + 14, 108) in
  let _s15 = buf_set_byte(b, p + 15, 97) in
  let _s16 = buf_set_byte(b, p + 16, 110) in
  let _s17 = buf_set_byte(b, p + 17, 99) in
  let _s18 = buf_set_byte(b, p + 18, 101) in
  let _s19 = buf_set_byte(b, p + 19, 34) in
  let _s20 = buf_set_byte(b, p + 20, 44) in
  let _s21 = buf_set_byte(b, p + 21, 34) in
  let _s22 = buf_set_byte(b, p + 22, 111) in
  let _s23 = buf_set_byte(b, p + 23, 117) in
  let _s24 = buf_set_byte(b, p + 24, 116) in
  let _s25 = buf_set_byte(b, p + 25, 99) in
  let _s26 = buf_set_byte(b, p + 26, 111) in
  let _s27 = buf_set_byte(b, p + 27, 109) in
  let _s28 = buf_set_byte(b, p + 28, 101) in
  let _s29 = buf_set_byte(b, p + 29, 34) in
  let _s30 = buf_set_byte(b, p + 30, 58) in
  let _s31 = buf_set_byte(b, p + 31, 123) in
  let _s32 = buf_set_byte(b, p + 32, 34) in
  let _s33 = buf_set_byte(b, p + 33, 107) in
  let _s34 = buf_set_byte(b, p + 34, 105) in
  let _s35 = buf_set_byte(b, p + 35, 110) in
  let _s36 = buf_set_byte(b, p + 36, 100) in
  let _s37 = buf_set_byte(b, p + 37, 34) in
  let _s38 = buf_set_byte(b, p + 38, 58) in
  let _s39 = buf_set_byte(b, p + 39, 34) in
  let _s40 = buf_set_byte(b, p + 40, 116) in
  let _s41 = buf_set_byte(b, p + 41, 104) in
  let _s42 = buf_set_byte(b, p + 42, 114) in
  let _s43 = buf_set_byte(b, p + 43, 111) in
  let _s44 = buf_set_byte(b, p + 44, 119) in
  let _s45 = buf_set_byte(b, p + 45, 34) in
  let _s46 = buf_set_byte(b, p + 46, 44) in
  let _s47 = buf_set_byte(b, p + 47, 34) in
  let _s48 = buf_set_byte(b, p + 48, 110) in
  let _s49 = buf_set_byte(b, p + 49, 97) in
  let _s50 = buf_set_byte(b, p + 50, 109) in
  let _s51 = buf_set_byte(b, p + 51, 101) in
  let _s52 = buf_set_byte(b, p + 52, 34) in
  let _s53 = buf_set_byte(b, p + 53, 58) in
  let _s54 = buf_set_byte(b, p + 54, 34) in
  let _s55 = wr64(b, 141000, rd64(b, 141000) + 55) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23 + _s24 + _s25 + _s26 + _s27 + _s28 + _s29 + _s30 + _s31 + _s32 + _s33 + _s34 + _s35 + _s36 + _s37 + _s38 + _s39 + _s40 + _s41 + _s42 + _s43 + _s44 + _s45 + _s46 + _s47 + _s48 + _s49 + _s50 + _s51 + _s52 + _s53 + _s54 + _s55) * 0;

effect(mmap)
fn app_throw_p2(b:int) -> int =
  let p = 65536 + rd64(b, 141000) in
  let _s0 = buf_set_byte(b, p + 0, 34) in
  let _s1 = buf_set_byte(b, p + 1, 44) in
  let _s2 = buf_set_byte(b, p + 2, 34) in
  let _s3 = buf_set_byte(b, p + 3, 109) in
  let _s4 = buf_set_byte(b, p + 4, 101) in
  let _s5 = buf_set_byte(b, p + 5, 115) in
  let _s6 = buf_set_byte(b, p + 6, 115) in
  let _s7 = buf_set_byte(b, p + 7, 97) in
  let _s8 = buf_set_byte(b, p + 8, 103) in
  let _s9 = buf_set_byte(b, p + 9, 101) in
  let _s10 = buf_set_byte(b, p + 10, 34) in
  let _s11 = buf_set_byte(b, p + 11, 58) in
  let _s12 = buf_set_byte(b, p + 12, 34) in
  let _s13 = wr64(b, 141000, rd64(b, 141000) + 13) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13) * 0;

effect(mmap)
fn app_throw_p3(b:int) -> int =
  let p = 65536 + rd64(b, 141000) in
  let _s0 = buf_set_byte(b, p + 0, 34) in
  let _s1 = buf_set_byte(b, p + 1, 125) in
  let _s2 = buf_set_byte(b, p + 2, 125) in
  let _s3 = buf_set_byte(b, p + 3, 44) in
  let _s4 = buf_set_byte(b, p + 4, 123) in
  let _s5 = buf_set_byte(b, p + 5, 34) in
  let _s6 = buf_set_byte(b, p + 6, 105) in
  let _s7 = buf_set_byte(b, p + 7, 100) in
  let _s8 = buf_set_byte(b, p + 8, 34) in
  let _s9 = buf_set_byte(b, p + 9, 58) in
  let _s10 = buf_set_byte(b, p + 10, 34) in
  let _s11 = buf_set_byte(b, p + 11, 100) in
  let _s12 = buf_set_byte(b, p + 12, 105) in
  let _s13 = buf_set_byte(b, p + 13, 115) in
  let _s14 = buf_set_byte(b, p + 14, 112) in
  let _s15 = buf_set_byte(b, p + 15, 108) in
  let _s16 = buf_set_byte(b, p + 16, 97) in
  let _s17 = buf_set_byte(b, p + 17, 121) in
  let _s18 = buf_set_byte(b, p + 18, 45) in
  let _s19 = buf_set_byte(b, p + 19, 98) in
  let _s20 = buf_set_byte(b, p + 20, 97) in
  let _s21 = buf_set_byte(b, p + 21, 108) in
  let _s22 = buf_set_byte(b, p + 22, 97) in
  let _s23 = buf_set_byte(b, p + 23, 110) in
  let _s24 = buf_set_byte(b, p + 24, 99) in
  let _s25 = buf_set_byte(b, p + 25, 101) in
  let _s26 = buf_set_byte(b, p + 26, 34) in
  let _s27 = buf_set_byte(b, p + 27, 44) in
  let _s28 = buf_set_byte(b, p + 28, 34) in
  let _s29 = buf_set_byte(b, p + 29, 111) in
  let _s30 = buf_set_byte(b, p + 30, 117) in
  let _s31 = buf_set_byte(b, p + 31, 116) in
  let _s32 = buf_set_byte(b, p + 32, 99) in
  let _s33 = buf_set_byte(b, p + 33, 111) in
  let _s34 = buf_set_byte(b, p + 34, 109) in
  let _s35 = buf_set_byte(b, p + 35, 101) in
  let _s36 = buf_set_byte(b, p + 36, 34) in
  let _s37 = buf_set_byte(b, p + 37, 58) in
  let _s38 = buf_set_byte(b, p + 38, 123) in
  let _s39 = buf_set_byte(b, p + 39, 34) in
  let _s40 = buf_set_byte(b, p + 40, 107) in
  let _s41 = buf_set_byte(b, p + 41, 105) in
  let _s42 = buf_set_byte(b, p + 42, 110) in
  let _s43 = buf_set_byte(b, p + 43, 100) in
  let _s44 = buf_set_byte(b, p + 44, 34) in
  let _s45 = buf_set_byte(b, p + 45, 58) in
  let _s46 = buf_set_byte(b, p + 46, 34) in
  let _s47 = buf_set_byte(b, p + 47, 116) in
  let _s48 = buf_set_byte(b, p + 48, 104) in
  let _s49 = buf_set_byte(b, p + 49, 114) in
  let _s50 = buf_set_byte(b, p + 50, 111) in
  let _s51 = buf_set_byte(b, p + 51, 119) in
  let _s52 = buf_set_byte(b, p + 52, 34) in
  let _s53 = buf_set_byte(b, p + 53, 44) in
  let _s54 = buf_set_byte(b, p + 54, 34) in
  let _s55 = buf_set_byte(b, p + 55, 110) in
  let _s56 = buf_set_byte(b, p + 56, 97) in
  let _s57 = buf_set_byte(b, p + 57, 109) in
  let _s58 = buf_set_byte(b, p + 58, 101) in
  let _s59 = buf_set_byte(b, p + 59, 34) in
  let _s60 = buf_set_byte(b, p + 60, 58) in
  let _s61 = buf_set_byte(b, p + 61, 34) in
  let _s62 = wr64(b, 141000, rd64(b, 141000) + 62) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23 + _s24 + _s25 + _s26 + _s27 + _s28 + _s29 + _s30 + _s31 + _s32 + _s33 + _s34 + _s35 + _s36 + _s37 + _s38 + _s39 + _s40 + _s41 + _s42 + _s43 + _s44 + _s45 + _s46 + _s47 + _s48 + _s49 + _s50 + _s51 + _s52 + _s53 + _s54 + _s55 + _s56 + _s57 + _s58 + _s59 + _s60 + _s61 + _s62) * 0;

effect(mmap)
fn app_throw_p4(b:int) -> int =
  let p = 65536 + rd64(b, 141000) in
  let _s0 = buf_set_byte(b, p + 0, 34) in
  let _s1 = buf_set_byte(b, p + 1, 125) in
  let _s2 = buf_set_byte(b, p + 2, 125) in
  let _s3 = buf_set_byte(b, p + 3, 93) in
  let _s4 = buf_set_byte(b, p + 4, 10) in
  let _s5 = wr64(b, 141000, rd64(b, 141000) + 5) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5) * 0;

effect(mmap)
fn app_ok_p1(b:int) -> int =
  let p = 65536 + rd64(b, 141000) in
  let _s0 = buf_set_byte(b, p + 0, 91) in
  let _s1 = buf_set_byte(b, p + 1, 123) in
  let _s2 = buf_set_byte(b, p + 2, 34) in
  let _s3 = buf_set_byte(b, p + 3, 105) in
  let _s4 = buf_set_byte(b, p + 4, 100) in
  let _s5 = buf_set_byte(b, p + 5, 34) in
  let _s6 = buf_set_byte(b, p + 6, 58) in
  let _s7 = buf_set_byte(b, p + 7, 34) in
  let _s8 = buf_set_byte(b, p + 8, 97) in
  let _s9 = buf_set_byte(b, p + 9, 112) in
  let _s10 = buf_set_byte(b, p + 10, 105) in
  let _s11 = buf_set_byte(b, p + 11, 45) in
  let _s12 = buf_set_byte(b, p + 12, 98) in
  let _s13 = buf_set_byte(b, p + 13, 97) in
  let _s14 = buf_set_byte(b, p + 14, 108) in
  let _s15 = buf_set_byte(b, p + 15, 97) in
  let _s16 = buf_set_byte(b, p + 16, 110) in
  let _s17 = buf_set_byte(b, p + 17, 99) in
  let _s18 = buf_set_byte(b, p + 18, 101) in
  let _s19 = buf_set_byte(b, p + 19, 34) in
  let _s20 = buf_set_byte(b, p + 20, 44) in
  let _s21 = buf_set_byte(b, p + 21, 34) in
  let _s22 = buf_set_byte(b, p + 22, 111) in
  let _s23 = buf_set_byte(b, p + 23, 117) in
  let _s24 = buf_set_byte(b, p + 24, 116) in
  let _s25 = buf_set_byte(b, p + 25, 99) in
  let _s26 = buf_set_byte(b, p + 26, 111) in
  let _s27 = buf_set_byte(b, p + 27, 109) in
  let _s28 = buf_set_byte(b, p + 28, 101) in
  let _s29 = buf_set_byte(b, p + 29, 34) in
  let _s30 = buf_set_byte(b, p + 30, 58) in
  let _s31 = buf_set_byte(b, p + 31, 123) in
  let _s32 = buf_set_byte(b, p + 32, 34) in
  let _s33 = buf_set_byte(b, p + 33, 107) in
  let _s34 = buf_set_byte(b, p + 34, 105) in
  let _s35 = buf_set_byte(b, p + 35, 110) in
  let _s36 = buf_set_byte(b, p + 36, 100) in
  let _s37 = buf_set_byte(b, p + 37, 34) in
  let _s38 = buf_set_byte(b, p + 38, 58) in
  let _s39 = buf_set_byte(b, p + 39, 34) in
  let _s40 = buf_set_byte(b, p + 40, 114) in
  let _s41 = buf_set_byte(b, p + 41, 101) in
  let _s42 = buf_set_byte(b, p + 42, 116) in
  let _s43 = buf_set_byte(b, p + 43, 117) in
  let _s44 = buf_set_byte(b, p + 44, 114) in
  let _s45 = buf_set_byte(b, p + 45, 110) in
  let _s46 = buf_set_byte(b, p + 46, 34) in
  let _s47 = buf_set_byte(b, p + 47, 44) in
  let _s48 = buf_set_byte(b, p + 48, 34) in
  let _s49 = buf_set_byte(b, p + 49, 118) in
  let _s50 = buf_set_byte(b, p + 50, 97) in
  let _s51 = buf_set_byte(b, p + 51, 108) in
  let _s52 = buf_set_byte(b, p + 52, 117) in
  let _s53 = buf_set_byte(b, p + 53, 101) in
  let _s54 = buf_set_byte(b, p + 54, 34) in
  let _s55 = buf_set_byte(b, p + 55, 58) in
  let _s56 = buf_set_byte(b, p + 56, 123) in
  let _s57 = buf_set_byte(b, p + 57, 34) in
  let _s58 = buf_set_byte(b, p + 58, 116) in
  let _s59 = buf_set_byte(b, p + 59, 121) in
  let _s60 = buf_set_byte(b, p + 60, 112) in
  let _s61 = buf_set_byte(b, p + 61, 101) in
  let _s62 = buf_set_byte(b, p + 62, 34) in
  let _s63 = buf_set_byte(b, p + 63, 58) in
  let _s64 = buf_set_byte(b, p + 64, 34) in
  let _s65 = buf_set_byte(b, p + 65, 110) in
  let _s66 = buf_set_byte(b, p + 66, 117) in
  let _s67 = buf_set_byte(b, p + 67, 109) in
  let _s68 = buf_set_byte(b, p + 68, 98) in
  let _s69 = buf_set_byte(b, p + 69, 101) in
  let _s70 = buf_set_byte(b, p + 70, 114) in
  let _s71 = buf_set_byte(b, p + 71, 34) in
  let _s72 = buf_set_byte(b, p + 72, 44) in
  let _s73 = buf_set_byte(b, p + 73, 34) in
  let _s74 = buf_set_byte(b, p + 74, 118) in
  let _s75 = buf_set_byte(b, p + 75, 97) in
  let _s76 = buf_set_byte(b, p + 76, 108) in
  let _s77 = buf_set_byte(b, p + 77, 117) in
  let _s78 = buf_set_byte(b, p + 78, 101) in
  let _s79 = buf_set_byte(b, p + 79, 34) in
  let _s80 = buf_set_byte(b, p + 80, 58) in
  let _s81 = wr64(b, 141000, rd64(b, 141000) + 81) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23 + _s24 + _s25 + _s26 + _s27 + _s28 + _s29 + _s30 + _s31 + _s32 + _s33 + _s34 + _s35 + _s36 + _s37 + _s38 + _s39 + _s40 + _s41 + _s42 + _s43 + _s44 + _s45 + _s46 + _s47 + _s48 + _s49 + _s50 + _s51 + _s52 + _s53 + _s54 + _s55 + _s56 + _s57 + _s58 + _s59 + _s60 + _s61 + _s62 + _s63 + _s64 + _s65 + _s66 + _s67 + _s68 + _s69 + _s70 + _s71 + _s72 + _s73 + _s74 + _s75 + _s76 + _s77 + _s78 + _s79 + _s80 + _s81) * 0;

effect(mmap)
fn app_ok_p2(b:int) -> int =
  let p = 65536 + rd64(b, 141000) in
  let _s0 = buf_set_byte(b, p + 0, 125) in
  let _s1 = buf_set_byte(b, p + 1, 125) in
  let _s2 = buf_set_byte(b, p + 2, 125) in
  let _s3 = buf_set_byte(b, p + 3, 44) in
  let _s4 = buf_set_byte(b, p + 4, 123) in
  let _s5 = buf_set_byte(b, p + 5, 34) in
  let _s6 = buf_set_byte(b, p + 6, 105) in
  let _s7 = buf_set_byte(b, p + 7, 100) in
  let _s8 = buf_set_byte(b, p + 8, 34) in
  let _s9 = buf_set_byte(b, p + 9, 58) in
  let _s10 = buf_set_byte(b, p + 10, 34) in
  let _s11 = buf_set_byte(b, p + 11, 100) in
  let _s12 = buf_set_byte(b, p + 12, 105) in
  let _s13 = buf_set_byte(b, p + 13, 115) in
  let _s14 = buf_set_byte(b, p + 14, 112) in
  let _s15 = buf_set_byte(b, p + 15, 108) in
  let _s16 = buf_set_byte(b, p + 16, 97) in
  let _s17 = buf_set_byte(b, p + 17, 121) in
  let _s18 = buf_set_byte(b, p + 18, 45) in
  let _s19 = buf_set_byte(b, p + 19, 98) in
  let _s20 = buf_set_byte(b, p + 20, 97) in
  let _s21 = buf_set_byte(b, p + 21, 108) in
  let _s22 = buf_set_byte(b, p + 22, 97) in
  let _s23 = buf_set_byte(b, p + 23, 110) in
  let _s24 = buf_set_byte(b, p + 24, 99) in
  let _s25 = buf_set_byte(b, p + 25, 101) in
  let _s26 = buf_set_byte(b, p + 26, 34) in
  let _s27 = buf_set_byte(b, p + 27, 44) in
  let _s28 = buf_set_byte(b, p + 28, 34) in
  let _s29 = buf_set_byte(b, p + 29, 111) in
  let _s30 = buf_set_byte(b, p + 30, 117) in
  let _s31 = buf_set_byte(b, p + 31, 116) in
  let _s32 = buf_set_byte(b, p + 32, 99) in
  let _s33 = buf_set_byte(b, p + 33, 111) in
  let _s34 = buf_set_byte(b, p + 34, 109) in
  let _s35 = buf_set_byte(b, p + 35, 101) in
  let _s36 = buf_set_byte(b, p + 36, 34) in
  let _s37 = buf_set_byte(b, p + 37, 58) in
  let _s38 = buf_set_byte(b, p + 38, 123) in
  let _s39 = buf_set_byte(b, p + 39, 34) in
  let _s40 = buf_set_byte(b, p + 40, 107) in
  let _s41 = buf_set_byte(b, p + 41, 105) in
  let _s42 = buf_set_byte(b, p + 42, 110) in
  let _s43 = buf_set_byte(b, p + 43, 100) in
  let _s44 = buf_set_byte(b, p + 44, 34) in
  let _s45 = buf_set_byte(b, p + 45, 58) in
  let _s46 = buf_set_byte(b, p + 46, 34) in
  let _s47 = buf_set_byte(b, p + 47, 114) in
  let _s48 = buf_set_byte(b, p + 48, 101) in
  let _s49 = buf_set_byte(b, p + 49, 116) in
  let _s50 = buf_set_byte(b, p + 50, 117) in
  let _s51 = buf_set_byte(b, p + 51, 114) in
  let _s52 = buf_set_byte(b, p + 52, 110) in
  let _s53 = buf_set_byte(b, p + 53, 34) in
  let _s54 = buf_set_byte(b, p + 54, 44) in
  let _s55 = buf_set_byte(b, p + 55, 34) in
  let _s56 = buf_set_byte(b, p + 56, 118) in
  let _s57 = buf_set_byte(b, p + 57, 97) in
  let _s58 = buf_set_byte(b, p + 58, 108) in
  let _s59 = buf_set_byte(b, p + 59, 117) in
  let _s60 = buf_set_byte(b, p + 60, 101) in
  let _s61 = buf_set_byte(b, p + 61, 34) in
  let _s62 = buf_set_byte(b, p + 62, 58) in
  let _s63 = buf_set_byte(b, p + 63, 34) in
  let _s64 = wr64(b, 141000, rd64(b, 141000) + 64) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23 + _s24 + _s25 + _s26 + _s27 + _s28 + _s29 + _s30 + _s31 + _s32 + _s33 + _s34 + _s35 + _s36 + _s37 + _s38 + _s39 + _s40 + _s41 + _s42 + _s43 + _s44 + _s45 + _s46 + _s47 + _s48 + _s49 + _s50 + _s51 + _s52 + _s53 + _s54 + _s55 + _s56 + _s57 + _s58 + _s59 + _s60 + _s61 + _s62 + _s63 + _s64) * 0;

effect(mmap)
fn app_ok_p3(b:int) -> int =
  let p = 65536 + rd64(b, 141000) in
  let _s0 = buf_set_byte(b, p + 0, 34) in
  let _s1 = buf_set_byte(b, p + 1, 125) in
  let _s2 = buf_set_byte(b, p + 2, 125) in
  let _s3 = buf_set_byte(b, p + 3, 93) in
  let _s4 = buf_set_byte(b, p + 4, 10) in
  let _s5 = wr64(b, 141000, rd64(b, 141000) + 5) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5) * 0;

effect(mmap)
fn app_arg_err(b:int) -> int =
  let p = 65536 + rd64(b, 141000) in
  let _s0 = buf_set_byte(b, p + 0, 65) in
  let _s1 = buf_set_byte(b, p + 1, 114) in
  let _s2 = buf_set_byte(b, p + 2, 103) in
  let _s3 = buf_set_byte(b, p + 3, 69) in
  let _s4 = buf_set_byte(b, p + 4, 114) in
  let _s5 = buf_set_byte(b, p + 5, 114) in
  let _s6 = buf_set_byte(b, p + 6, 111) in
  let _s7 = buf_set_byte(b, p + 7, 114) in
  let _s8 = wr64(b, 141000, rd64(b, 141000) + 8) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8) * 0;

effect(mmap)
fn app_usage(b:int) -> int =
  let p = 65536 + rd64(b, 141000) in
  let _s0 = buf_set_byte(b, p + 0, 117) in
  let _s1 = buf_set_byte(b, p + 1, 115) in
  let _s2 = buf_set_byte(b, p + 2, 97) in
  let _s3 = buf_set_byte(b, p + 3, 103) in
  let _s4 = buf_set_byte(b, p + 4, 101) in
  let _s5 = wr64(b, 141000, rd64(b, 141000) + 5) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5) * 0;

effect(mmap)
fn app_invalid_args(b:int) -> int =
  let p = 65536 + rd64(b, 141000) in
  let _s0 = buf_set_byte(b, p + 0, 105) in
  let _s1 = buf_set_byte(b, p + 1, 110) in
  let _s2 = buf_set_byte(b, p + 2, 118) in
  let _s3 = buf_set_byte(b, p + 3, 97) in
  let _s4 = buf_set_byte(b, p + 4, 108) in
  let _s5 = buf_set_byte(b, p + 5, 105) in
  let _s6 = buf_set_byte(b, p + 6, 100) in
  let _s7 = buf_set_byte(b, p + 7, 45) in
  let _s8 = buf_set_byte(b, p + 8, 97) in
  let _s9 = buf_set_byte(b, p + 9, 114) in
  let _s10 = buf_set_byte(b, p + 10, 103) in
  let _s11 = buf_set_byte(b, p + 11, 115) in
  let _s12 = wr64(b, 141000, rd64(b, 141000) + 12) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12) * 0;

effect(mmap)
fn app_sec_err(b:int) -> int =
  let p = 65536 + rd64(b, 141000) in
  let _s0 = buf_set_byte(b, p + 0, 83) in
  let _s1 = buf_set_byte(b, p + 1, 101) in
  let _s2 = buf_set_byte(b, p + 2, 99) in
  let _s3 = buf_set_byte(b, p + 3, 117) in
  let _s4 = buf_set_byte(b, p + 4, 114) in
  let _s5 = buf_set_byte(b, p + 5, 105) in
  let _s6 = buf_set_byte(b, p + 6, 116) in
  let _s7 = buf_set_byte(b, p + 7, 121) in
  let _s8 = buf_set_byte(b, p + 8, 69) in
  let _s9 = buf_set_byte(b, p + 9, 114) in
  let _s10 = buf_set_byte(b, p + 10, 114) in
  let _s11 = buf_set_byte(b, p + 11, 111) in
  let _s12 = buf_set_byte(b, p + 12, 114) in
  let _s13 = wr64(b, 141000, rd64(b, 141000) + 13) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13) * 0;

effect(mmap)
fn app_non_loopback(b:int) -> int =
  let p = 65536 + rd64(b, 141000) in
  let _s0 = buf_set_byte(b, p + 0, 110) in
  let _s1 = buf_set_byte(b, p + 1, 111) in
  let _s2 = buf_set_byte(b, p + 2, 110) in
  let _s3 = buf_set_byte(b, p + 3, 45) in
  let _s4 = buf_set_byte(b, p + 4, 108) in
  let _s5 = buf_set_byte(b, p + 5, 111) in
  let _s6 = buf_set_byte(b, p + 6, 111) in
  let _s7 = buf_set_byte(b, p + 7, 112) in
  let _s8 = buf_set_byte(b, p + 8, 98) in
  let _s9 = buf_set_byte(b, p + 9, 97) in
  let _s10 = buf_set_byte(b, p + 10, 99) in
  let _s11 = buf_set_byte(b, p + 11, 107) in
  let _s12 = buf_set_byte(b, p + 12, 45) in
  let _s13 = buf_set_byte(b, p + 13, 111) in
  let _s14 = buf_set_byte(b, p + 14, 114) in
  let _s15 = buf_set_byte(b, p + 15, 105) in
  let _s16 = buf_set_byte(b, p + 16, 103) in
  let _s17 = buf_set_byte(b, p + 17, 105) in
  let _s18 = buf_set_byte(b, p + 18, 110) in
  let _s19 = buf_set_byte(b, p + 19, 45) in
  let _s20 = buf_set_byte(b, p + 20, 114) in
  let _s21 = buf_set_byte(b, p + 21, 101) in
  let _s22 = buf_set_byte(b, p + 22, 106) in
  let _s23 = buf_set_byte(b, p + 23, 101) in
  let _s24 = buf_set_byte(b, p + 24, 99) in
  let _s25 = buf_set_byte(b, p + 25, 116) in
  let _s26 = buf_set_byte(b, p + 26, 101) in
  let _s27 = buf_set_byte(b, p + 27, 100) in
  let _s28 = wr64(b, 141000, rd64(b, 141000) + 28) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23 + _s24 + _s25 + _s26 + _s27 + _s28) * 0;

effect(mmap)
fn app_invalid_port(b:int) -> int =
  let p = 65536 + rd64(b, 141000) in
  let _s0 = buf_set_byte(b, p + 0, 105) in
  let _s1 = buf_set_byte(b, p + 1, 110) in
  let _s2 = buf_set_byte(b, p + 2, 118) in
  let _s3 = buf_set_byte(b, p + 3, 97) in
  let _s4 = buf_set_byte(b, p + 4, 108) in
  let _s5 = buf_set_byte(b, p + 5, 105) in
  let _s6 = buf_set_byte(b, p + 6, 100) in
  let _s7 = buf_set_byte(b, p + 7, 45) in
  let _s8 = buf_set_byte(b, p + 8, 112) in
  let _s9 = buf_set_byte(b, p + 9, 111) in
  let _s10 = buf_set_byte(b, p + 10, 114) in
  let _s11 = buf_set_byte(b, p + 11, 116) in
  let _s12 = wr64(b, 141000, rd64(b, 141000) + 12) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12) * 0;

effect(mmap)
fn app_invalid_path(b:int) -> int =
  let p = 65536 + rd64(b, 141000) in
  let _s0 = buf_set_byte(b, p + 0, 105) in
  let _s1 = buf_set_byte(b, p + 1, 110) in
  let _s2 = buf_set_byte(b, p + 2, 118) in
  let _s3 = buf_set_byte(b, p + 3, 97) in
  let _s4 = buf_set_byte(b, p + 4, 108) in
  let _s5 = buf_set_byte(b, p + 5, 105) in
  let _s6 = buf_set_byte(b, p + 6, 100) in
  let _s7 = buf_set_byte(b, p + 7, 45) in
  let _s8 = buf_set_byte(b, p + 8, 112) in
  let _s9 = buf_set_byte(b, p + 9, 97) in
  let _s10 = buf_set_byte(b, p + 10, 116) in
  let _s11 = buf_set_byte(b, p + 11, 104) in
  let _s12 = wr64(b, 141000, rd64(b, 141000) + 12) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12) * 0;

effect(mmap)
fn app_invalid_timeout(b:int) -> int =
  let p = 65536 + rd64(b, 141000) in
  let _s0 = buf_set_byte(b, p + 0, 105) in
  let _s1 = buf_set_byte(b, p + 1, 110) in
  let _s2 = buf_set_byte(b, p + 2, 118) in
  let _s3 = buf_set_byte(b, p + 3, 97) in
  let _s4 = buf_set_byte(b, p + 4, 108) in
  let _s5 = buf_set_byte(b, p + 5, 105) in
  let _s6 = buf_set_byte(b, p + 6, 100) in
  let _s7 = buf_set_byte(b, p + 7, 45) in
  let _s8 = buf_set_byte(b, p + 8, 116) in
  let _s9 = buf_set_byte(b, p + 9, 105) in
  let _s10 = buf_set_byte(b, p + 10, 109) in
  let _s11 = buf_set_byte(b, p + 11, 101) in
  let _s12 = buf_set_byte(b, p + 12, 111) in
  let _s13 = buf_set_byte(b, p + 13, 117) in
  let _s14 = buf_set_byte(b, p + 14, 116) in
  let _s15 = wr64(b, 141000, rd64(b, 141000) + 15) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15) * 0;

effect(mmap)
fn app_net_err(b:int) -> int =
  let p = 65536 + rd64(b, 141000) in
  let _s0 = buf_set_byte(b, p + 0, 78) in
  let _s1 = buf_set_byte(b, p + 1, 101) in
  let _s2 = buf_set_byte(b, p + 2, 116) in
  let _s3 = buf_set_byte(b, p + 3, 119) in
  let _s4 = buf_set_byte(b, p + 4, 111) in
  let _s5 = buf_set_byte(b, p + 5, 114) in
  let _s6 = buf_set_byte(b, p + 6, 107) in
  let _s7 = buf_set_byte(b, p + 7, 69) in
  let _s8 = buf_set_byte(b, p + 8, 114) in
  let _s9 = buf_set_byte(b, p + 9, 114) in
  let _s10 = buf_set_byte(b, p + 10, 111) in
  let _s11 = buf_set_byte(b, p + 11, 114) in
  let _s12 = wr64(b, 141000, rd64(b, 141000) + 12) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12) * 0;

effect(mmap)
fn app_http_fail(b:int) -> int =
  let p = 65536 + rd64(b, 141000) in
  let _s0 = buf_set_byte(b, p + 0, 104) in
  let _s1 = buf_set_byte(b, p + 1, 116) in
  let _s2 = buf_set_byte(b, p + 2, 116) in
  let _s3 = buf_set_byte(b, p + 3, 112) in
  let _s4 = buf_set_byte(b, p + 4, 45) in
  let _s5 = buf_set_byte(b, p + 5, 103) in
  let _s6 = buf_set_byte(b, p + 6, 101) in
  let _s7 = buf_set_byte(b, p + 7, 116) in
  let _s8 = buf_set_byte(b, p + 8, 45) in
  let _s9 = buf_set_byte(b, p + 9, 102) in
  let _s10 = buf_set_byte(b, p + 10, 97) in
  let _s11 = buf_set_byte(b, p + 11, 105) in
  let _s12 = buf_set_byte(b, p + 12, 108) in
  let _s13 = buf_set_byte(b, p + 13, 101) in
  let _s14 = buf_set_byte(b, p + 14, 100) in
  let _s15 = wr64(b, 141000, rd64(b, 141000) + 15) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15) * 0;

effect(mmap)
fn app_http_err(b:int) -> int =
  let p = 65536 + rd64(b, 141000) in
  let _s0 = buf_set_byte(b, p + 0, 72) in
  let _s1 = buf_set_byte(b, p + 1, 116) in
  let _s2 = buf_set_byte(b, p + 2, 116) in
  let _s3 = buf_set_byte(b, p + 3, 112) in
  let _s4 = buf_set_byte(b, p + 4, 69) in
  let _s5 = buf_set_byte(b, p + 5, 114) in
  let _s6 = buf_set_byte(b, p + 6, 114) in
  let _s7 = buf_set_byte(b, p + 7, 111) in
  let _s8 = buf_set_byte(b, p + 8, 114) in
  let _s9 = wr64(b, 141000, rd64(b, 141000) + 9) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9) * 0;

effect(mmap)
fn app_status_dash(b:int) -> int =
  let p = 65536 + rd64(b, 141000) in
  let _s0 = buf_set_byte(b, p + 0, 115) in
  let _s1 = buf_set_byte(b, p + 1, 116) in
  let _s2 = buf_set_byte(b, p + 2, 97) in
  let _s3 = buf_set_byte(b, p + 3, 116) in
  let _s4 = buf_set_byte(b, p + 4, 117) in
  let _s5 = buf_set_byte(b, p + 5, 115) in
  let _s6 = buf_set_byte(b, p + 6, 45) in
  let _s7 = wr64(b, 141000, rd64(b, 141000) + 7) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7) * 0;

effect(mmap)
fn app_contract_err(b:int) -> int =
  let p = 65536 + rd64(b, 141000) in
  let _s0 = buf_set_byte(b, p + 0, 67) in
  let _s1 = buf_set_byte(b, p + 1, 111) in
  let _s2 = buf_set_byte(b, p + 2, 110) in
  let _s3 = buf_set_byte(b, p + 3, 116) in
  let _s4 = buf_set_byte(b, p + 4, 114) in
  let _s5 = buf_set_byte(b, p + 5, 97) in
  let _s6 = buf_set_byte(b, p + 6, 99) in
  let _s7 = buf_set_byte(b, p + 7, 116) in
  let _s8 = buf_set_byte(b, p + 8, 69) in
  let _s9 = buf_set_byte(b, p + 9, 114) in
  let _s10 = buf_set_byte(b, p + 10, 114) in
  let _s11 = buf_set_byte(b, p + 11, 111) in
  let _s12 = buf_set_byte(b, p + 12, 114) in
  let _s13 = wr64(b, 141000, rd64(b, 141000) + 13) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13) * 0;

effect(mmap)
fn app_missing_bal(b:int) -> int =
  let p = 65536 + rd64(b, 141000) in
  let _s0 = buf_set_byte(b, p + 0, 109) in
  let _s1 = buf_set_byte(b, p + 1, 105) in
  let _s2 = buf_set_byte(b, p + 2, 115) in
  let _s3 = buf_set_byte(b, p + 3, 115) in
  let _s4 = buf_set_byte(b, p + 4, 105) in
  let _s5 = buf_set_byte(b, p + 5, 110) in
  let _s6 = buf_set_byte(b, p + 6, 103) in
  let _s7 = buf_set_byte(b, p + 7, 45) in
  let _s8 = buf_set_byte(b, p + 8, 102) in
  let _s9 = buf_set_byte(b, p + 9, 105) in
  let _s10 = buf_set_byte(b, p + 10, 101) in
  let _s11 = buf_set_byte(b, p + 11, 108) in
  let _s12 = buf_set_byte(b, p + 12, 100) in
  let _s13 = buf_set_byte(b, p + 13, 58) in
  let _s14 = buf_set_byte(b, p + 14, 98) in
  let _s15 = buf_set_byte(b, p + 15, 97) in
  let _s16 = buf_set_byte(b, p + 16, 108) in
  let _s17 = buf_set_byte(b, p + 17, 97) in
  let _s18 = buf_set_byte(b, p + 18, 110) in
  let _s19 = buf_set_byte(b, p + 19, 99) in
  let _s20 = buf_set_byte(b, p + 20, 101) in
  let _s21 = wr64(b, 141000, rd64(b, 141000) + 21) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21) * 0;

effect(mmap)
fn app_type_err(b:int) -> int =
  let p = 65536 + rd64(b, 141000) in
  let _s0 = buf_set_byte(b, p + 0, 84) in
  let _s1 = buf_set_byte(b, p + 1, 121) in
  let _s2 = buf_set_byte(b, p + 2, 112) in
  let _s3 = buf_set_byte(b, p + 3, 101) in
  let _s4 = buf_set_byte(b, p + 4, 69) in
  let _s5 = buf_set_byte(b, p + 5, 114) in
  let _s6 = buf_set_byte(b, p + 6, 114) in
  let _s7 = buf_set_byte(b, p + 7, 111) in
  let _s8 = buf_set_byte(b, p + 8, 114) in
  let _s9 = wr64(b, 141000, rd64(b, 141000) + 9) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9) * 0;

effect(mmap)
fn app_mismatch_bal(b:int) -> int =
  let p = 65536 + rd64(b, 141000) in
  let _s0 = buf_set_byte(b, p + 0, 102) in
  let _s1 = buf_set_byte(b, p + 1, 105) in
  let _s2 = buf_set_byte(b, p + 2, 101) in
  let _s3 = buf_set_byte(b, p + 3, 108) in
  let _s4 = buf_set_byte(b, p + 4, 100) in
  let _s5 = buf_set_byte(b, p + 5, 45) in
  let _s6 = buf_set_byte(b, p + 6, 116) in
  let _s7 = buf_set_byte(b, p + 7, 121) in
  let _s8 = buf_set_byte(b, p + 8, 112) in
  let _s9 = buf_set_byte(b, p + 9, 101) in
  let _s10 = buf_set_byte(b, p + 10, 45) in
  let _s11 = buf_set_byte(b, p + 11, 109) in
  let _s12 = buf_set_byte(b, p + 12, 105) in
  let _s13 = buf_set_byte(b, p + 13, 115) in
  let _s14 = buf_set_byte(b, p + 14, 109) in
  let _s15 = buf_set_byte(b, p + 15, 97) in
  let _s16 = buf_set_byte(b, p + 16, 116) in
  let _s17 = buf_set_byte(b, p + 17, 99) in
  let _s18 = buf_set_byte(b, p + 18, 104) in
  let _s19 = buf_set_byte(b, p + 19, 58) in
  let _s20 = buf_set_byte(b, p + 20, 98) in
  let _s21 = buf_set_byte(b, p + 21, 97) in
  let _s22 = buf_set_byte(b, p + 22, 108) in
  let _s23 = buf_set_byte(b, p + 23, 97) in
  let _s24 = buf_set_byte(b, p + 24, 110) in
  let _s25 = buf_set_byte(b, p + 25, 99) in
  let _s26 = buf_set_byte(b, p + 26, 101) in
  let _s27 = wr64(b, 141000, rd64(b, 141000) + 27) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23 + _s24 + _s25 + _s26 + _s27) * 0;

effect(mmap)
fn app_syntax_err(b:int) -> int =
  let p = 65536 + rd64(b, 141000) in
  let _s0 = buf_set_byte(b, p + 0, 83) in
  let _s1 = buf_set_byte(b, p + 1, 121) in
  let _s2 = buf_set_byte(b, p + 2, 110) in
  let _s3 = buf_set_byte(b, p + 3, 116) in
  let _s4 = buf_set_byte(b, p + 4, 97) in
  let _s5 = buf_set_byte(b, p + 5, 120) in
  let _s6 = buf_set_byte(b, p + 6, 69) in
  let _s7 = buf_set_byte(b, p + 7, 114) in
  let _s8 = buf_set_byte(b, p + 8, 114) in
  let _s9 = buf_set_byte(b, p + 9, 111) in
  let _s10 = buf_set_byte(b, p + 10, 114) in
  let _s11 = wr64(b, 141000, rd64(b, 141000) + 11) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11) * 0;

effect(mmap)
fn app_json_invalid(b:int) -> int =
  let p = 65536 + rd64(b, 141000) in
  let _s0 = buf_set_byte(b, p + 0, 106) in
  let _s1 = buf_set_byte(b, p + 1, 115) in
  let _s2 = buf_set_byte(b, p + 2, 111) in
  let _s3 = buf_set_byte(b, p + 3, 110) in
  let _s4 = buf_set_byte(b, p + 4, 45) in
  let _s5 = buf_set_byte(b, p + 5, 105) in
  let _s6 = buf_set_byte(b, p + 6, 110) in
  let _s7 = buf_set_byte(b, p + 7, 118) in
  let _s8 = buf_set_byte(b, p + 8, 97) in
  let _s9 = buf_set_byte(b, p + 9, 108) in
  let _s10 = buf_set_byte(b, p + 10, 105) in
  let _s11 = buf_set_byte(b, p + 11, 100) in
  let _s12 = wr64(b, 141000, rd64(b, 141000) + 12) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12) * 0;

effect(mmap)
fn app_st_ok(b:int) -> int =
  let p = 65536 + rd64(b, 141000) in
  let _s0 = buf_set_byte(b, p + 0, 123) in
  let _s1 = buf_set_byte(b, p + 1, 34) in
  let _s2 = buf_set_byte(b, p + 2, 111) in
  let _s3 = buf_set_byte(b, p + 3, 107) in
  let _s4 = buf_set_byte(b, p + 4, 34) in
  let _s5 = buf_set_byte(b, p + 5, 58) in
  let _s6 = buf_set_byte(b, p + 6, 116) in
  let _s7 = buf_set_byte(b, p + 7, 114) in
  let _s8 = buf_set_byte(b, p + 8, 117) in
  let _s9 = buf_set_byte(b, p + 9, 101) in
  let _s10 = buf_set_byte(b, p + 10, 44) in
  let _s11 = buf_set_byte(b, p + 11, 34) in
  let _s12 = buf_set_byte(b, p + 12, 115) in
  let _s13 = buf_set_byte(b, p + 13, 101) in
  let _s14 = buf_set_byte(b, p + 14, 108) in
  let _s15 = buf_set_byte(b, p + 15, 102) in
  let _s16 = buf_set_byte(b, p + 16, 116) in
  let _s17 = buf_set_byte(b, p + 17, 101) in
  let _s18 = buf_set_byte(b, p + 18, 115) in
  let _s19 = buf_set_byte(b, p + 19, 116) in
  let _s20 = buf_set_byte(b, p + 20, 34) in
  let _s21 = buf_set_byte(b, p + 21, 58) in
  let _s22 = buf_set_byte(b, p + 22, 56) in
  let _s23 = buf_set_byte(b, p + 23, 125) in
  let _s24 = buf_set_byte(b, p + 24, 10) in
  let _s25 = wr64(b, 141000, rd64(b, 141000) + 25) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23 + _s24 + _s25) * 0;

effect(mmap)
fn app_st_fail_p1(b:int) -> int =
  let p = 65536 + rd64(b, 141000) in
  let _s0 = buf_set_byte(b, p + 0, 123) in
  let _s1 = buf_set_byte(b, p + 1, 34) in
  let _s2 = buf_set_byte(b, p + 2, 111) in
  let _s3 = buf_set_byte(b, p + 3, 107) in
  let _s4 = buf_set_byte(b, p + 4, 34) in
  let _s5 = buf_set_byte(b, p + 5, 58) in
  let _s6 = buf_set_byte(b, p + 6, 102) in
  let _s7 = buf_set_byte(b, p + 7, 97) in
  let _s8 = buf_set_byte(b, p + 8, 108) in
  let _s9 = buf_set_byte(b, p + 9, 115) in
  let _s10 = buf_set_byte(b, p + 10, 101) in
  let _s11 = buf_set_byte(b, p + 11, 44) in
  let _s12 = buf_set_byte(b, p + 12, 34) in
  let _s13 = buf_set_byte(b, p + 13, 115) in
  let _s14 = buf_set_byte(b, p + 14, 101) in
  let _s15 = buf_set_byte(b, p + 15, 108) in
  let _s16 = buf_set_byte(b, p + 16, 102) in
  let _s17 = buf_set_byte(b, p + 17, 116) in
  let _s18 = buf_set_byte(b, p + 18, 101) in
  let _s19 = buf_set_byte(b, p + 19, 115) in
  let _s20 = buf_set_byte(b, p + 20, 116) in
  let _s21 = buf_set_byte(b, p + 21, 34) in
  let _s22 = buf_set_byte(b, p + 22, 58) in
  let _s23 = wr64(b, 141000, rd64(b, 141000) + 23) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) * 0;

effect(mmap)
fn app_st_fail_p2(b:int) -> int =
  let p = 65536 + rd64(b, 141000) in
  let _s0 = buf_set_byte(b, p + 0, 125) in
  let _s1 = buf_set_byte(b, p + 1, 10) in
  let _s2 = wr64(b, 141000, rd64(b, 141000) + 2) in
  (0) + (_s0 + _s1 + _s2) * 0;

effect(mmap)
fn req_get_sp(b:int) -> int =
  let p = 98304 + rd64(b, 141104) in
  let _s0 = buf_set_byte(b, p + 0, 71) in
  let _s1 = buf_set_byte(b, p + 1, 69) in
  let _s2 = buf_set_byte(b, p + 2, 84) in
  let _s3 = buf_set_byte(b, p + 3, 32) in
  let _s4 = wr64(b, 141104, rd64(b, 141104) + 4) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4) * 0;

effect(mmap)
fn req_hdrs(b:int) -> int =
  let p = 98304 + rd64(b, 141104) in
  let _s0 = buf_set_byte(b, p + 0, 32) in
  let _s1 = buf_set_byte(b, p + 1, 72) in
  let _s2 = buf_set_byte(b, p + 2, 84) in
  let _s3 = buf_set_byte(b, p + 3, 84) in
  let _s4 = buf_set_byte(b, p + 4, 80) in
  let _s5 = buf_set_byte(b, p + 5, 47) in
  let _s6 = buf_set_byte(b, p + 6, 49) in
  let _s7 = buf_set_byte(b, p + 7, 46) in
  let _s8 = buf_set_byte(b, p + 8, 49) in
  let _s9 = buf_set_byte(b, p + 9, 13) in
  let _s10 = buf_set_byte(b, p + 10, 10) in
  let _s11 = buf_set_byte(b, p + 11, 72) in
  let _s12 = buf_set_byte(b, p + 12, 111) in
  let _s13 = buf_set_byte(b, p + 13, 115) in
  let _s14 = buf_set_byte(b, p + 14, 116) in
  let _s15 = buf_set_byte(b, p + 15, 58) in
  let _s16 = buf_set_byte(b, p + 16, 32) in
  let _s17 = buf_set_byte(b, p + 17, 49) in
  let _s18 = buf_set_byte(b, p + 18, 50) in
  let _s19 = buf_set_byte(b, p + 19, 55) in
  let _s20 = buf_set_byte(b, p + 20, 46) in
  let _s21 = buf_set_byte(b, p + 21, 48) in
  let _s22 = buf_set_byte(b, p + 22, 46) in
  let _s23 = buf_set_byte(b, p + 23, 48) in
  let _s24 = buf_set_byte(b, p + 24, 46) in
  let _s25 = buf_set_byte(b, p + 25, 49) in
  let _s26 = buf_set_byte(b, p + 26, 13) in
  let _s27 = buf_set_byte(b, p + 27, 10) in
  let _s28 = buf_set_byte(b, p + 28, 67) in
  let _s29 = buf_set_byte(b, p + 29, 111) in
  let _s30 = buf_set_byte(b, p + 30, 110) in
  let _s31 = buf_set_byte(b, p + 31, 110) in
  let _s32 = buf_set_byte(b, p + 32, 101) in
  let _s33 = buf_set_byte(b, p + 33, 99) in
  let _s34 = buf_set_byte(b, p + 34, 116) in
  let _s35 = buf_set_byte(b, p + 35, 105) in
  let _s36 = buf_set_byte(b, p + 36, 111) in
  let _s37 = buf_set_byte(b, p + 37, 110) in
  let _s38 = buf_set_byte(b, p + 38, 58) in
  let _s39 = buf_set_byte(b, p + 39, 32) in
  let _s40 = buf_set_byte(b, p + 40, 99) in
  let _s41 = buf_set_byte(b, p + 41, 108) in
  let _s42 = buf_set_byte(b, p + 42, 111) in
  let _s43 = buf_set_byte(b, p + 43, 115) in
  let _s44 = buf_set_byte(b, p + 44, 101) in
  let _s45 = buf_set_byte(b, p + 45, 13) in
  let _s46 = buf_set_byte(b, p + 46, 10) in
  let _s47 = buf_set_byte(b, p + 47, 85) in
  let _s48 = buf_set_byte(b, p + 48, 115) in
  let _s49 = buf_set_byte(b, p + 49, 101) in
  let _s50 = buf_set_byte(b, p + 50, 114) in
  let _s51 = buf_set_byte(b, p + 51, 45) in
  let _s52 = buf_set_byte(b, p + 52, 65) in
  let _s53 = buf_set_byte(b, p + 53, 103) in
  let _s54 = buf_set_byte(b, p + 54, 101) in
  let _s55 = buf_set_byte(b, p + 55, 110) in
  let _s56 = buf_set_byte(b, p + 56, 116) in
  let _s57 = buf_set_byte(b, p + 57, 58) in
  let _s58 = buf_set_byte(b, p + 58, 32) in
  let _s59 = buf_set_byte(b, p + 59, 103) in
  let _s60 = buf_set_byte(b, p + 60, 115) in
  let _s61 = buf_set_byte(b, p + 61, 45) in
  let _s62 = buf_set_byte(b, p + 62, 122) in
  let _s63 = buf_set_byte(b, p + 63, 101) in
  let _s64 = buf_set_byte(b, p + 64, 114) in
  let _s65 = buf_set_byte(b, p + 65, 111) in
  let _s66 = buf_set_byte(b, p + 66, 45) in
  let _s67 = buf_set_byte(b, p + 67, 108) in
  let _s68 = buf_set_byte(b, p + 68, 105) in
  let _s69 = buf_set_byte(b, p + 69, 98) in
  let _s70 = buf_set_byte(b, p + 70, 99) in
  let _s71 = buf_set_byte(b, p + 71, 47) in
  let _s72 = buf_set_byte(b, p + 72, 49) in
  let _s73 = buf_set_byte(b, p + 73, 46) in
  let _s74 = buf_set_byte(b, p + 74, 48) in
  let _s75 = buf_set_byte(b, p + 75, 13) in
  let _s76 = buf_set_byte(b, p + 76, 10) in
  let _s77 = buf_set_byte(b, p + 77, 13) in
  let _s78 = buf_set_byte(b, p + 78, 10) in
  let _s79 = wr64(b, 141104, rd64(b, 141104) + 79) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23 + _s24 + _s25 + _s26 + _s27 + _s28 + _s29 + _s30 + _s31 + _s32 + _s33 + _s34 + _s35 + _s36 + _s37 + _s38 + _s39 + _s40 + _s41 + _s42 + _s43 + _s44 + _s45 + _s46 + _s47 + _s48 + _s49 + _s50 + _s51 + _s52 + _s53 + _s54 + _s55 + _s56 + _s57 + _s58 + _s59 + _s60 + _s61 + _s62 + _s63 + _s64 + _s65 + _s66 + _s67 + _s68 + _s69 + _s70 + _s71 + _s72 + _s73 + _s74 + _s75 + _s76 + _s77 + _s78 + _s79) * 0;

fn is_selftest(idx:int) -> int =
  ((cli_argv_byte(idx, 0) == 45) && (cli_argv_byte(idx, 1) == 45) && (cli_argv_byte(idx, 2) == 115) && (cli_argv_byte(idx, 3) == 101) && (cli_argv_byte(idx, 4) == 108) && (cli_argv_byte(idx, 5) == 102) && (cli_argv_byte(idx, 6) == 116) && (cli_argv_byte(idx, 7) == 101) && (cli_argv_byte(idx, 8) == 115) && (cli_argv_byte(idx, 9) == 116) && (cli_argv_byte(idx, 10) == 0)) ? 1 : 0;

fn is_eval_json(idx:int) -> int =
  ((cli_argv_byte(idx, 0) == 45) && (cli_argv_byte(idx, 1) == 45) && (cli_argv_byte(idx, 2) == 101) && (cli_argv_byte(idx, 3) == 118) && (cli_argv_byte(idx, 4) == 97) && (cli_argv_byte(idx, 5) == 108) && (cli_argv_byte(idx, 6) == 45) && (cli_argv_byte(idx, 7) == 106) && (cli_argv_byte(idx, 8) == 115) && (cli_argv_byte(idx, 9) == 111) && (cli_argv_byte(idx, 10) == 110) && (cli_argv_byte(idx, 11) == 0)) ? 1 : 0;

fn is_probe(idx:int) -> int =
  ((cli_argv_byte(idx, 0) == 45) && (cli_argv_byte(idx, 1) == 45) && (cli_argv_byte(idx, 2) == 112) && (cli_argv_byte(idx, 3) == 114) && (cli_argv_byte(idx, 4) == 111) && (cli_argv_byte(idx, 5) == 98) && (cli_argv_byte(idx, 6) == 101) && (cli_argv_byte(idx, 7) == 0)) ? 1 : 0;

fn is_loopback(idx:int) -> int =
  ((cli_argv_byte(idx, 0) == 49) && (cli_argv_byte(idx, 1) == 50) && (cli_argv_byte(idx, 2) == 55) && (cli_argv_byte(idx, 3) == 46) && (cli_argv_byte(idx, 4) == 48) && (cli_argv_byte(idx, 5) == 46) && (cli_argv_byte(idx, 6) == 48) && (cli_argv_byte(idx, 7) == 46) && (cli_argv_byte(idx, 8) == 49) && (cli_argv_byte(idx, 9) == 0)) ? 1 : 0;

effect(mmap)
fn st_j1(b:int) -> int =
  let _s0 = buf_set_byte(b, 102400 + 0, 123) in
  let _s1 = buf_set_byte(b, 102400 + 1, 34) in
  let _s2 = buf_set_byte(b, 102400 + 2, 98) in
  let _s3 = buf_set_byte(b, 102400 + 3, 97) in
  let _s4 = buf_set_byte(b, 102400 + 4, 108) in
  let _s5 = buf_set_byte(b, 102400 + 5, 97) in
  let _s6 = buf_set_byte(b, 102400 + 6, 110) in
  let _s7 = buf_set_byte(b, 102400 + 7, 99) in
  let _s8 = buf_set_byte(b, 102400 + 8, 101) in
  let _s9 = buf_set_byte(b, 102400 + 9, 34) in
  let _s10 = buf_set_byte(b, 102400 + 10, 58) in
  let _s11 = buf_set_byte(b, 102400 + 11, 55) in
  let _s12 = buf_set_byte(b, 102400 + 12, 48) in
  let _s13 = buf_set_byte(b, 102400 + 13, 125) in
  let _s14 = wr64(b, 141016, 14) in
  (14) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14) * 0;

effect(mmap)
fn st_j2(b:int) -> int =
  let _s0 = buf_set_byte(b, 102400 + 0, 123) in
  let _s1 = buf_set_byte(b, 102400 + 1, 34) in
  let _s2 = buf_set_byte(b, 102400 + 2, 98) in
  let _s3 = buf_set_byte(b, 102400 + 3, 97) in
  let _s4 = buf_set_byte(b, 102400 + 4, 108) in
  let _s5 = buf_set_byte(b, 102400 + 5, 97) in
  let _s6 = buf_set_byte(b, 102400 + 6, 110) in
  let _s7 = buf_set_byte(b, 102400 + 7, 99) in
  let _s8 = buf_set_byte(b, 102400 + 8, 101) in
  let _s9 = buf_set_byte(b, 102400 + 9, 34) in
  let _s10 = buf_set_byte(b, 102400 + 10, 58) in
  let _s11 = buf_set_byte(b, 102400 + 11, 48) in
  let _s12 = buf_set_byte(b, 102400 + 12, 125) in
  let _s13 = wr64(b, 141016, 13) in
  (13) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13) * 0;

effect(mmap)
fn st_j3(b:int) -> int =
  let _s0 = buf_set_byte(b, 102400 + 0, 123) in
  let _s1 = buf_set_byte(b, 102400 + 1, 34) in
  let _s2 = buf_set_byte(b, 102400 + 2, 111) in
  let _s3 = buf_set_byte(b, 102400 + 3, 107) in
  let _s4 = buf_set_byte(b, 102400 + 4, 34) in
  let _s5 = buf_set_byte(b, 102400 + 5, 58) in
  let _s6 = buf_set_byte(b, 102400 + 6, 116) in
  let _s7 = buf_set_byte(b, 102400 + 7, 114) in
  let _s8 = buf_set_byte(b, 102400 + 8, 117) in
  let _s9 = buf_set_byte(b, 102400 + 9, 101) in
  let _s10 = buf_set_byte(b, 102400 + 10, 44) in
  let _s11 = buf_set_byte(b, 102400 + 11, 34) in
  let _s12 = buf_set_byte(b, 102400 + 12, 98) in
  let _s13 = buf_set_byte(b, 102400 + 13, 97) in
  let _s14 = buf_set_byte(b, 102400 + 14, 108) in
  let _s15 = buf_set_byte(b, 102400 + 15, 97) in
  let _s16 = buf_set_byte(b, 102400 + 16, 110) in
  let _s17 = buf_set_byte(b, 102400 + 17, 99) in
  let _s18 = buf_set_byte(b, 102400 + 18, 101) in
  let _s19 = buf_set_byte(b, 102400 + 19, 34) in
  let _s20 = buf_set_byte(b, 102400 + 20, 58) in
  let _s21 = buf_set_byte(b, 102400 + 21, 45) in
  let _s22 = buf_set_byte(b, 102400 + 22, 53) in
  let _s23 = buf_set_byte(b, 102400 + 23, 125) in
  let _s24 = wr64(b, 141016, 24) in
  (24) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23 + _s24) * 0;

effect(mmap)
fn st_j4(b:int) -> int =
  let _s0 = buf_set_byte(b, 102400 + 0, 123) in
  let _s1 = buf_set_byte(b, 102400 + 1, 34) in
  let _s2 = buf_set_byte(b, 102400 + 2, 97) in
  let _s3 = buf_set_byte(b, 102400 + 3, 109) in
  let _s4 = buf_set_byte(b, 102400 + 4, 111) in
  let _s5 = buf_set_byte(b, 102400 + 5, 117) in
  let _s6 = buf_set_byte(b, 102400 + 6, 110) in
  let _s7 = buf_set_byte(b, 102400 + 7, 116) in
  let _s8 = buf_set_byte(b, 102400 + 8, 34) in
  let _s9 = buf_set_byte(b, 102400 + 9, 58) in
  let _s10 = buf_set_byte(b, 102400 + 10, 55) in
  let _s11 = buf_set_byte(b, 102400 + 11, 48) in
  let _s12 = buf_set_byte(b, 102400 + 12, 125) in
  let _s13 = wr64(b, 141016, 13) in
  (13) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13) * 0;

effect(mmap)
fn st_j5(b:int) -> int =
  let _s0 = buf_set_byte(b, 102400 + 0, 123) in
  let _s1 = buf_set_byte(b, 102400 + 1, 34) in
  let _s2 = buf_set_byte(b, 102400 + 2, 98) in
  let _s3 = buf_set_byte(b, 102400 + 3, 97) in
  let _s4 = buf_set_byte(b, 102400 + 4, 108) in
  let _s5 = buf_set_byte(b, 102400 + 5, 97) in
  let _s6 = buf_set_byte(b, 102400 + 6, 110) in
  let _s7 = buf_set_byte(b, 102400 + 7, 99) in
  let _s8 = buf_set_byte(b, 102400 + 8, 101) in
  let _s9 = buf_set_byte(b, 102400 + 9, 34) in
  let _s10 = buf_set_byte(b, 102400 + 10, 58) in
  let _s11 = buf_set_byte(b, 102400 + 11, 34) in
  let _s12 = buf_set_byte(b, 102400 + 12, 55) in
  let _s13 = buf_set_byte(b, 102400 + 13, 48) in
  let _s14 = buf_set_byte(b, 102400 + 14, 34) in
  let _s15 = buf_set_byte(b, 102400 + 15, 125) in
  let _s16 = wr64(b, 141016, 16) in
  (16) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16) * 0;

effect(mmap)
fn st_j6(b:int) -> int =
  let _s0 = buf_set_byte(b, 102400 + 0, 123) in
  let _s1 = buf_set_byte(b, 102400 + 1, 34) in
  let _s2 = buf_set_byte(b, 102400 + 2, 98) in
  let _s3 = buf_set_byte(b, 102400 + 3, 97) in
  let _s4 = buf_set_byte(b, 102400 + 4, 108) in
  let _s5 = buf_set_byte(b, 102400 + 5, 97) in
  let _s6 = buf_set_byte(b, 102400 + 6, 110) in
  let _s7 = buf_set_byte(b, 102400 + 7, 99) in
  let _s8 = buf_set_byte(b, 102400 + 8, 101) in
  let _s9 = buf_set_byte(b, 102400 + 9, 34) in
  let _s10 = buf_set_byte(b, 102400 + 10, 58) in
  let _s11 = buf_set_byte(b, 102400 + 11, 55) in
  let _s12 = buf_set_byte(b, 102400 + 12, 48) in
  let _s13 = buf_set_byte(b, 102400 + 13, 44) in
  let _s14 = buf_set_byte(b, 102400 + 14, 34) in
  let _s15 = buf_set_byte(b, 102400 + 15, 98) in
  let _s16 = buf_set_byte(b, 102400 + 16, 97) in
  let _s17 = buf_set_byte(b, 102400 + 17, 108) in
  let _s18 = buf_set_byte(b, 102400 + 18, 97) in
  let _s19 = buf_set_byte(b, 102400 + 19, 110) in
  let _s20 = buf_set_byte(b, 102400 + 20, 99) in
  let _s21 = buf_set_byte(b, 102400 + 21, 101) in
  let _s22 = buf_set_byte(b, 102400 + 22, 34) in
  let _s23 = buf_set_byte(b, 102400 + 23, 58) in
  let _s24 = buf_set_byte(b, 102400 + 24, 55) in
  let _s25 = buf_set_byte(b, 102400 + 25, 49) in
  let _s26 = buf_set_byte(b, 102400 + 26, 125) in
  let _s27 = wr64(b, 141016, 27) in
  (27) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23 + _s24 + _s25 + _s26 + _s27) * 0;

effect(mmap)
fn st_j7(b:int) -> int =
  let _s0 = buf_set_byte(b, 102400 + 0, 123) in
  let _s1 = buf_set_byte(b, 102400 + 1, 34) in
  let _s2 = buf_set_byte(b, 102400 + 2, 98) in
  let _s3 = buf_set_byte(b, 102400 + 3, 97) in
  let _s4 = buf_set_byte(b, 102400 + 4, 108) in
  let _s5 = buf_set_byte(b, 102400 + 5, 97) in
  let _s6 = buf_set_byte(b, 102400 + 6, 110) in
  let _s7 = buf_set_byte(b, 102400 + 7, 99) in
  let _s8 = buf_set_byte(b, 102400 + 8, 101) in
  let _s9 = buf_set_byte(b, 102400 + 9, 34) in
  let _s10 = buf_set_byte(b, 102400 + 10, 58) in
  let _s11 = buf_set_byte(b, 102400 + 11, 55) in
  let _s12 = buf_set_byte(b, 102400 + 12, 48) in
  let _s13 = buf_set_byte(b, 102400 + 13, 125) in
  let _s14 = buf_set_byte(b, 102400 + 14, 32) in
  let _s15 = buf_set_byte(b, 102400 + 15, 103) in
  let _s16 = buf_set_byte(b, 102400 + 16, 97) in
  let _s17 = buf_set_byte(b, 102400 + 17, 114) in
  let _s18 = buf_set_byte(b, 102400 + 18, 98) in
  let _s19 = buf_set_byte(b, 102400 + 19, 97) in
  let _s20 = buf_set_byte(b, 102400 + 20, 103) in
  let _s21 = buf_set_byte(b, 102400 + 21, 101) in
  let _s22 = wr64(b, 141016, 22) in
  (22) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22) * 0;

effect(mmap)
fn emit_throw_arg_usage(b:int) -> int =
  let _s0 = app_throw_p1(b) in
  let _s1 = app_arg_err(b) in
  let _s2 = app_throw_p2(b) in
  let _s3 = app_usage(b) in
  let _s4 = app_throw_p3(b) in
  let _s5 = app_arg_err(b) in
  let _s6 = app_throw_p2(b) in
  let _s7 = app_usage(b) in
  let _s8 = app_throw_p4(b) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8) * 0;

effect(mmap)
fn emit_throw_arg_inv(b:int) -> int =
  let _s0 = app_throw_p1(b) in
  let _s1 = app_arg_err(b) in
  let _s2 = app_throw_p2(b) in
  let _s3 = app_invalid_args(b) in
  let _s4 = app_throw_p3(b) in
  let _s5 = app_arg_err(b) in
  let _s6 = app_throw_p2(b) in
  let _s7 = app_invalid_args(b) in
  let _s8 = app_throw_p4(b) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8) * 0;

effect(mmap)
fn emit_throw_sec(b:int) -> int =
  let _s0 = app_throw_p1(b) in
  let _s1 = app_sec_err(b) in
  let _s2 = app_throw_p2(b) in
  let _s3 = app_non_loopback(b) in
  let _s4 = app_throw_p3(b) in
  let _s5 = app_sec_err(b) in
  let _s6 = app_throw_p2(b) in
  let _s7 = app_non_loopback(b) in
  let _s8 = app_throw_p4(b) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8) * 0;

effect(mmap)
fn emit_throw_port(b:int) -> int =
  let _s0 = app_throw_p1(b) in
  let _s1 = app_arg_err(b) in
  let _s2 = app_throw_p2(b) in
  let _s3 = app_invalid_port(b) in
  let _s4 = app_throw_p3(b) in
  let _s5 = app_arg_err(b) in
  let _s6 = app_throw_p2(b) in
  let _s7 = app_invalid_port(b) in
  let _s8 = app_throw_p4(b) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8) * 0;

effect(mmap)
fn emit_throw_path(b:int) -> int =
  let _s0 = app_throw_p1(b) in
  let _s1 = app_arg_err(b) in
  let _s2 = app_throw_p2(b) in
  let _s3 = app_invalid_path(b) in
  let _s4 = app_throw_p3(b) in
  let _s5 = app_arg_err(b) in
  let _s6 = app_throw_p2(b) in
  let _s7 = app_invalid_path(b) in
  let _s8 = app_throw_p4(b) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8) * 0;

effect(mmap)
fn emit_throw_timeout(b:int) -> int =
  let _s0 = app_throw_p1(b) in
  let _s1 = app_arg_err(b) in
  let _s2 = app_throw_p2(b) in
  let _s3 = app_invalid_timeout(b) in
  let _s4 = app_throw_p3(b) in
  let _s5 = app_arg_err(b) in
  let _s6 = app_throw_p2(b) in
  let _s7 = app_invalid_timeout(b) in
  let _s8 = app_throw_p4(b) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8) * 0;

effect(mmap)
fn emit_throw_net(b:int) -> int =
  let _s0 = app_throw_p1(b) in
  let _s1 = app_net_err(b) in
  let _s2 = app_throw_p2(b) in
  let _s3 = app_http_fail(b) in
  let _s4 = app_throw_p3(b) in
  let _s5 = app_net_err(b) in
  let _s6 = app_throw_p2(b) in
  let _s7 = app_http_fail(b) in
  let _s8 = app_throw_p4(b) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8) * 0;

effect(mmap)
fn emit_throw_missing(b:int) -> int =
  let _s0 = app_throw_p1(b) in
  let _s1 = app_contract_err(b) in
  let _s2 = app_throw_p2(b) in
  let _s3 = app_missing_bal(b) in
  let _s4 = app_throw_p3(b) in
  let _s5 = app_contract_err(b) in
  let _s6 = app_throw_p2(b) in
  let _s7 = app_missing_bal(b) in
  let _s8 = app_throw_p4(b) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8) * 0;

effect(mmap)
fn emit_throw_type(b:int) -> int =
  let _s0 = app_throw_p1(b) in
  let _s1 = app_type_err(b) in
  let _s2 = app_throw_p2(b) in
  let _s3 = app_mismatch_bal(b) in
  let _s4 = app_throw_p3(b) in
  let _s5 = app_type_err(b) in
  let _s6 = app_throw_p2(b) in
  let _s7 = app_mismatch_bal(b) in
  let _s8 = app_throw_p4(b) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8) * 0;

effect(mmap)
fn emit_throw_syntax(b:int) -> int =
  let _s0 = app_throw_p1(b) in
  let _s1 = app_syntax_err(b) in
  let _s2 = app_throw_p2(b) in
  let _s3 = app_json_invalid(b) in
  let _s4 = app_throw_p3(b) in
  let _s5 = app_syntax_err(b) in
  let _s6 = app_throw_p2(b) in
  let _s7 = app_json_invalid(b) in
  let _s8 = app_throw_p4(b) in
  (0) + (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8) * 0;

effect(mmap)
fn emit_throw_http(b:int, st:int) -> int =
  let z0 = app_throw_p1(b) + app_http_err(b) + app_throw_p2(b) + app_status_dash(b) + out_dec(b, st) in
  let z1 = z0 != 999999999 ? (app_throw_p3(b) + app_http_err(b) + app_throw_p2(b) + app_status_dash(b) + out_dec(b, st) + app_throw_p4(b)) : 0 in
  (z0 + z1) * 0;

effect(mmap)
fn emit_ok(b:int, bal:int) -> int =
  let z0 = app_ok_p1(b) + out_dec(b, bal) + app_ok_p2(b) + out_dec(b, bal) + app_ok_p3(b) in
  z0 * 0;

effect(mmap)
fn skip_ws_step(b:int, k:int) -> int =
  let i = rd64(b, 141008) in
  let len = rd64(b, 141016) in
  (i < len && is_ws(buf_byte(b, 102400 + i)) == 1) ? (b + wr64(b, 141008, i + 1) * 0) : b;

effect(mmap)
fn skip_ws(b:int) -> int =
  let b1 = iterate(skip_ws_step, 16384, b) in
  rd64(b1, 141008);

effect(mmap)
fn step_scan_str(b:int, k:int) -> int =
  rd64(b, 141288) != 0 ? b : (
    let i = rd64(b, 141008) in
    let len = rd64(b, 141016) in
    let esc = rd64(b, 141440) in
    i >= len ? (b + (wr64(b, 141024, 1) + wr64(b, 141288, 1)) * 0) : (
      let c = buf_byte(b, 102400 + i) in
      esc == 1 ? (
        c == 117 ? (b + (wr64(b, 141440, 5) + wr64(b, 141008, i + 1)) * 0) :
        is_esc(c) == 1 ? (b + (wr64(b, 141440, 0) + wr64(b, 141008, i + 1)) * 0) :
        (b + (wr64(b, 141024, 1) + wr64(b, 141288, 1)) * 0)
      ) :
      esc > 1 ? (
        is_hex(c) == 1 ? (
          let n = esc == 2 ? 0 : (esc - 1) in
          b + (wr64(b, 141440, n) + wr64(b, 141008, i + 1)) * 0
        ) : (b + (wr64(b, 141024, 1) + wr64(b, 141288, 1)) * 0)
      ) :
      c == 34 ? (b + (wr64(b, 141008, i + 1) + wr64(b, 141288, 1)) * 0) :
      c < 32 ? (b + (wr64(b, 141024, 1) + wr64(b, 141288, 1)) * 0) :
      c == 92 ? (b + (wr64(b, 141440, 1) + wr64(b, 141008, i + 1)) * 0) :
      (b + wr64(b, 141008, i + 1) * 0)
    )
  );

effect(mmap)
fn scan_json_str(b:int) -> int =
  let i = rd64(b, 141008) in
  let z0 = wr64(b, 141072, i + 1) + wr64(b, 141008, i + 1) + wr64(b, 141288, 0) + wr64(b, 141440, 0) in
  let b1 = z0 != 999999999 ? iterate(step_scan_str, 16384, b) : b in
  rd64(b1, 141024) != 0 ? 1 : (
    let end_i = rd64(b1, 141008) in
    wr64(b1, 141080, end_i - 1 - rd64(b1, 141072))
  );

effect(mmap)
fn step_scan_digits(b:int, k:int) -> int =
  let i = rd64(b, 141008) in
  let len = rd64(b, 141016) in
  (i < len && is_digit(buf_byte(b, 102400 + i)) == 1) ? (
    b + (wr64(b, 141008, i + 1) + wr64(b, 141240, rd64(b, 141240) + 1)) * 0
  ) : b;

effect(mmap)
fn scan_json_num(b:int) -> int =
  let len = rd64(b, 141016) in
  let i0 = rd64(b, 141008) in
  let i1 = (i0 < len && buf_byte(b, 102400 + i0) == 45) ? (i0 + 1) : i0 in
  i1 >= len ? 1 : (
    let c = buf_byte(b, 102400 + i1) in
    let ok_int = c == 48 ? (1 + wr64(b, 141008, i1 + 1) * 0) :
      (c >= 49 && c <= 57) ? (
        let z0 = wr64(b, 141008, i1 + 1) + wr64(b, 141240, 1) in
        let b1 = z0 != 999999999 ? iterate(step_scan_digits, 128, b) : b in
        1 + b1 * 0
      ) : 0 in
    ok_int == 0 ? 1 : (
      let ip = rd64(b, 141008) in
      let frac_err = (ip < len && buf_byte(b, 102400 + ip) == 46) ? (
        let z0 = wr64(b, 141008, ip + 1) + wr64(b, 141240, 0) in
        let b1 = z0 != 999999999 ? iterate(step_scan_digits, 128, b) : b in
        rd64(b1, 141240) == 0 ? 1 : 0
      ) : 0 in
      frac_err != 0 ? 1 : (
        let ie = rd64(b, 141008) in
        (ie < len && (buf_byte(b, 102400 + ie) == 101 || buf_byte(b, 102400 + ie) == 69)) ? (
          let ie1 = ie + 1 in
          let ie2 = (ie1 < len && (buf_byte(b, 102400 + ie1) == 43 || buf_byte(b, 102400 + ie1) == 45)) ? (ie1 + 1) : ie1 in
          let z0 = wr64(b, 141008, ie2) + wr64(b, 141240, 0) in
          let b1 = z0 != 999999999 ? iterate(step_scan_digits, 128, b) : b in
          rd64(b1, 141240) == 0 ? 1 : 0
        ) : 0
      )
    )
  );

effect(mmap)
