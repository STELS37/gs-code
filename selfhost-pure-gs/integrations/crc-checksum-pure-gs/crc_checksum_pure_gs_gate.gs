// crc_checksum_pure_gs_gate.gs
// Standalone deterministic Pure-GS zero-libc CRC & checksum suite:
//   1. CRC-32 IEEE (poly 0xEDB88320)
//   2. CRC-32C Castagnoli (poly 0x82F63B78)
//   3. CRC-16/XMODEM (CCITT, poly 0x1021)
//   4. CRC-16/IBM-Modbus (reflected poly 0xA001)
//   5. Adler-32 (mod 65521)
//   6. Fletcher-32 (mod 65535 over 16-bit LE words, zero-padded odd tail)
//   7. Unified dispatcher, bounds/algo guards, streaming equivalence & CT compare
// Strict linear `s:ints`: no recursion, no linear binding reuse, no overflow.
//
// Runtime ABI:
//   Input (stdin)  : struct.pack("<Q", 8192) + bytes(32768)
//   s[0..255]      : message byte buffer (1 byte per cell)
//   s[1024..1039]  : working registers (1024=err, 1025=out, 1026=state_a,
//                    1027=state_b, 1028=poly, 1029=ct_diff, 1030=ct_eq)
//   s[1040..1047]  : persistent saved scratch (preserved across reset_io)
//   s[7936..7943]  : Summary (overall_ok, passed, total, last_fail,
//                    crc32_ok, crc16_ok, sum32_ok, magic)
//                    magic = 1129464659 (0x43524353 "CRCS")
//   s[7944..7985]  : Per-check PASS(1)/FAIL(0) flags for checks 1..42

// ---------------------------------------------------------------------------
// Overflow-safe 32-bit helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn shr32(x:int, n:int) -> int =
  n == 0 ? x : (((x & 2147483647) >> n) | (x < 0 ? (1 << (31 - n)) : 0));

fn shl32(x:int, n:int) -> int =
  n == 0 ? x :
  n == 1 ? (((x & 1073741823) << 1) | ((x & 1073741824) != 0 ? -2147483648 : 0)) :
  let sb = 1 << (31 - n) in
  let low = x & ((sb * 2) - 1) in
  low >= sb ? ((low - (sb * 2)) << n) : (low << n);

fn pack_u16_pair(hi:int, lo:int) -> int =
  shl32(hi & 65535, 16) | (lo & 65535);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);
fn reset_io(s:ints) -> ints = zero_range(zero_range(s, 0, 256), 1024, 16);
fn set_err(s:ints, code:int) -> ints = r(s, 1024) == 0 ? w(s, 1024, code) : s;

// Constant-time compare over N words at s[a..a+n-1] vs s[b..b+n-1]
fn ct_step(s:ints, i:int, pair:int) -> ints =
  let a = (pair >> 16) & 65535 in
  let b = pair & 65535 in
  w(s, 1029, r(s, 1029) | (r(s, a + i) ^ r(s, b + i)));

fn ct_eq_words(s:ints, a:int, b:int, n:int) -> ints =
  let s1 = iterate(ct_step, n, w(s, 1029, 0), (a << 16) | b) in
  w(s1, 1030, r(s1, 1029) == 0 ? 1 : 0);

// ---------------------------------------------------------------------------
// 1. Reflected CRC-32 (IEEE 0xEDB88320, CRC-32C 0x82F63B78)
// ---------------------------------------------------------------------------
fn crc32_bit_step(s:ints, i:int, dummy:int) -> ints =
  let c = r(s, 1026) in
  w(s, 1026, (c & 1) == 1 ? (shr32(c, 1) ^ r(s, 1028)) : shr32(c, 1));

fn crc32_byte_step(s:ints, i:int, base:int) -> ints =
  let s1 = w(s, 1026, r(s, 1026) ^ (r(s, base + i) & 255)) in
  iterate(crc32_bit_step, 8, s1, 0);

fn crc32_update(s:ints, base:int, len:int, poly:int) -> ints =
  iterate(crc32_byte_step, len, w(s, 1028, poly), base);

fn eval_crc32(s:ints, len:int, poly:int) -> ints =
  let s1 = crc32_update(w(s, 1026, -1), 0, len, poly) in
  w(s1, 1025, r(s1, 1026) ^ -1);

fn eval_crc32_2chk(s:ints, split:int, total:int, poly:int) -> ints =
  let s1 = crc32_update(w(s, 1026, -1), 0, split, poly) in
  let s2 = crc32_update(s1, split, total - split, poly) in
  w(s2, 1025, r(s2, 1026) ^ -1);

// ---------------------------------------------------------------------------
// 2. CRC-16/XMODEM (CCITT, non-reflected poly 0x1021, init 0x0000)
// ---------------------------------------------------------------------------
fn xmod_bit_step(s:ints, i:int, dummy:int) -> ints =
  let c = r(s, 1026) in
  w(s, 1026, ((c & 32768) != 0 ? ((c << 1) ^ 4129) : (c << 1)) & 65535);

fn xmod_byte_step(s:ints, i:int, base:int) -> ints =
  let s1 = w(s, 1026, r(s, 1026) ^ ((r(s, base + i) & 255) << 8)) in
  iterate(xmod_bit_step, 8, s1, 0);

fn eval_xmodem(s:ints, len:int) -> ints =
  let s1 = iterate(xmod_byte_step, len, w(s, 1026, 0), 0) in
  w(s1, 1025, r(s1, 1026) & 65535);

fn eval_xmodem_2chk(s:ints, split:int, total:int) -> ints =
  let s1 = iterate(xmod_byte_step, split, w(s, 1026, 0), 0) in
  let s2 = iterate(xmod_byte_step, total - split, s1, split) in
  w(s2, 1025, r(s2, 1026) & 65535);

// ---------------------------------------------------------------------------
// 3. CRC-16/IBM-Modbus (reflected poly 0xA001, init 0xFFFF)
// ---------------------------------------------------------------------------
fn modb_bit_step(s:ints, i:int, dummy:int) -> ints =
  let c = r(s, 1026) in
  w(s, 1026, ((c & 1) == 1 ? ((c >> 1) ^ 40961) : (c >> 1)) & 65535);

fn modb_byte_step(s:ints, i:int, base:int) -> ints =
  let s1 = w(s, 1026, r(s, 1026) ^ (r(s, base + i) & 255)) in
  iterate(modb_bit_step, 8, s1, 0);

fn eval_modbus(s:ints, len:int) -> ints =
  let s1 = iterate(modb_byte_step, len, w(s, 1026, 65535), 0) in
  w(s1, 1025, r(s1, 1026) & 65535);

fn eval_modbus_2chk(s:ints, split:int, total:int) -> ints =
  let s1 = iterate(modb_byte_step, split, w(s, 1026, 65535), 0) in
  let s2 = iterate(modb_byte_step, total - split, s1, split) in
  w(s2, 1025, r(s2, 1026) & 65535);

// ---------------------------------------------------------------------------
// 4. Adler-32 (mod 65521)
// ---------------------------------------------------------------------------
fn adler_step(s:ints, i:int, base:int) -> ints =
  let a = (r(s, 1026) + (r(s, base + i) & 255)) % 65521 in
  let b = (r(s, 1027) + a) % 65521 in
  w(w(s, 1026, a), 1027, b);

fn eval_adler32(s:ints, len:int) -> ints =
  let s1 = iterate(adler_step, len, w(w(s, 1026, 1), 1027, 0), 0) in
  w(s1, 1025, pack_u16_pair(r(s1, 1027), r(s1, 1026)));

fn eval_adler32_2chk(s:ints, split:int, total:int) -> ints =
  let s1 = iterate(adler_step, split, w(w(s, 1026, 1), 1027, 0), 0) in
  let s2 = iterate(adler_step, total - split, s1, split) in
  w(s2, 1025, pack_u16_pair(r(s2, 1027), r(s2, 1026)));

// ---------------------------------------------------------------------------
// 5. Fletcher-32 (mod 65535 over 16-bit LE words, zero-pad odd last byte)
// ---------------------------------------------------------------------------
fn fletcher_step(s:ints, i:int, len:int) -> ints =
  let o = i * 2 in
  let lo = r(s, o) & 255 in
  let hi = o + 1 < len ? ((r(s, o + 1) & 255) << 8) : 0 in
  let s1 = (r(s, 1026) + (lo | hi)) % 65535 in
  let s2 = (r(s, 1027) + s1) % 65535 in
  w(w(s, 1026, s1), 1027, s2);

fn eval_fletcher32(s:ints, len:int) -> ints =
  let nw = (len + 1) / 2 in
  let s1 = iterate(fletcher_step, nw, w(w(s, 1026, 0), 1027, 0), len) in
  w(s1, 1025, pack_u16_pair(r(s1, 1027), r(s1, 1026)));

// ---------------------------------------------------------------------------
// 6. Unified guarded dispatcher (algo_id 1..6)
// ---------------------------------------------------------------------------
fn dispatch_algo(s:ints, algo:int, len:int) -> ints =
  algo == 1 ? eval_crc32(s, len, -306674912) :
  algo == 2 ? eval_crc32(s, len, -2097792136) :
  algo == 3 ? eval_xmodem(s, len) :
  algo == 4 ? eval_modbus(s, len) :
  algo == 5 ? eval_adler32(s, len) :
  eval_fletcher32(s, len);

fn eval_guarded(s:ints, algo:int, len:int) -> ints =
  let s1 = w(s, 1024, 0) in
  let s2 = len < 0 ? set_err(s1, 1) : s1 in
  let s3 = (r(s2, 1024) == 0 && len > 256) ? set_err(s2, 2) : s2 in
  let s4 = (r(s3, 1024) == 0 && (algo < 1 || algo > 6)) ? set_err(s3, 3) : s3 in
  r(s4, 1024) == 0 ? dispatch_algo(s4, algo, len) : s4;

// ---------------------------------------------------------------------------
// Test vector writers
// ---------------------------------------------------------------------------
fn put_abc(s:ints) -> ints = w(w(w(s, 0, 97), 1, 98), 2, 99);
fn put_123456789(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(s, 0, 49), 1, 50), 2, 51), 3, 52), 4, 53), 5, 54), 6, 55), 7, 56), 8, 57);
fn put_123456789_flip(s:ints) -> ints = w(put_123456789(s), 0, 48); // "023456789"
fn put_1234567890(s:ints) -> ints = w(put_123456789(s), 9, 48);     // "1234567890"

fn chk(s:ints, num:int, slot:int, expect:int) -> ints =
  w(s, 7943 + num, r(s, slot) == expect ? 1 : 0);

// ---------------------------------------------------------------------------
// Checks 1..12: CRC-32 IEEE & CRC-32C
// ---------------------------------------------------------------------------
fn run_c1_c12(s:ints) -> ints =
  let c1  = chk(eval_crc32(reset_io(s), 0, -306674912), 1, 1025, 0) in
  let c2  = chk(eval_crc32(put_abc(reset_io(c1)), 3, -306674912), 2, 1025, 891568578) in
  let c3  = chk(eval_crc32(put_123456789(reset_io(c2)), 9, -306674912), 3, 1025, -873187034) in
  let c4  = chk(eval_crc32(put_123456789_flip(reset_io(c3)), 9, -306674912), 4, 1025, -594596507) in
  let c5  = chk(eval_crc32(put_1234567890(reset_io(c4)), 10, -306674912), 5, 1025, 639479525) in
  let c6  = chk(eval_crc32_2chk(put_123456789(reset_io(c5)), 5, 9, -306674912), 6, 1025, -873187034) in
  let c7  = chk(eval_crc32(reset_io(c6), 0, -2097792136), 7, 1025, 0) in
  let c8  = chk(eval_crc32(put_abc(reset_io(c7)), 3, -2097792136), 8, 1025, 910901175) in
  let c9  = chk(eval_crc32(put_123456789(reset_io(c8)), 9, -2097792136), 9, 1025, -486108541) in
  let c10 = chk(eval_crc32(put_123456789_flip(reset_io(c9)), 9, -2097792136), 10, 1025, 389563595) in
  let c11 = chk(eval_crc32(put_1234567890(reset_io(c10)), 10, -2097792136), 11, 1025, -203696898) in
  chk(eval_crc32_2chk(put_123456789(reset_io(c11)), 4, 9, -2097792136), 12, 1025, -486108541);

// ---------------------------------------------------------------------------
// Checks 13..24: CRC-16/XMODEM & CRC-16/Modbus
// ---------------------------------------------------------------------------
fn run_c13_c24(s:ints) -> ints =
  let c13 = chk(eval_xmodem(reset_io(s), 0), 13, 1025, 0) in
  let c14 = chk(eval_xmodem(put_abc(reset_io(c13)), 3), 14, 1025, 40406) in
  let c15 = chk(eval_xmodem(put_123456789(reset_io(c14)), 9), 15, 1025, 12739) in
  let c16 = chk(eval_xmodem(put_123456789_flip(reset_io(c15)), 9), 16, 1025, 56032) in
  let c17 = chk(eval_xmodem(put_1234567890(reset_io(c16)), 10), 17, 1025, 54049) in
  let c18 = chk(eval_xmodem_2chk(put_123456789(reset_io(c17)), 5, 9), 18, 1025, 12739) in
  let c19 = chk(eval_modbus(reset_io(c18), 0), 19, 1025, 65535) in
  let c20 = chk(eval_modbus(put_abc(reset_io(c19)), 3), 20, 1025, 22345) in
  let c21 = chk(eval_modbus(put_123456789(reset_io(c20)), 9), 21, 1025, 19255) in
  let c22 = chk(eval_modbus(put_123456789_flip(reset_io(c21)), 9), 22, 1025, 56122) in
  let c23 = chk(eval_modbus(put_1234567890(reset_io(c22)), 10), 23, 1025, 49674) in
  chk(eval_modbus_2chk(put_123456789(reset_io(c23)), 4, 9), 24, 1025, 19255);

// ---------------------------------------------------------------------------
// Checks 25..35: Adler-32 & Fletcher-32
// ---------------------------------------------------------------------------
fn run_c25_c35(s:ints) -> ints =
  let c25 = chk(eval_adler32(reset_io(s), 0), 25, 1025, 1) in
  let c26 = chk(eval_adler32(put_abc(reset_io(c25)), 3), 26, 1025, 38600999) in
  let c27 = chk(eval_adler32(put_123456789(reset_io(c26)), 9), 27, 1025, 152961502) in
  let c28 = chk(eval_adler32(put_123456789_flip(reset_io(c27)), 9), 28, 1025, 152371677) in
  let c29 = chk(eval_adler32(put_1234567890(reset_io(c28)), 10), 29, 1025, 187433486) in
  let c30 = chk(eval_adler32_2chk(put_123456789(reset_io(c29)), 5, 9), 30, 1025, 152961502) in
  let c31 = chk(eval_fletcher32(reset_io(c30), 0), 31, 1025, 0) in
  let c32 = chk(eval_fletcher32(put_abc(reset_io(c31)), 3), 32, 1025, -987405628) in
  let c33 = chk(eval_fletcher32(put_123456789(reset_io(c32)), 9), 33, 1025, -553003767) in
  let c34 = chk(eval_fletcher32(put_123456789_flip(reset_io(c33)), 9), 34, 1025, -553331448) in
  chk(eval_fletcher32(put_1234567890(reset_io(c34)), 10), 35, 1025, 252314890);

// ---------------------------------------------------------------------------
// Checks 36..42: Guards, CT compare & cross-algorithm separation
// ---------------------------------------------------------------------------
fn run_c36_c42(s:ints) -> ints =
  let c36 = chk(eval_guarded(reset_io(s), 1, -1), 36, 1024, 1) in
  let c37 = chk(eval_guarded(reset_io(c36), 1, 257), 37, 1024, 2) in
  let c38 = chk(eval_guarded(reset_io(c37), 0, 5), 38, 1024, 3) in
  let c39 = chk(eval_guarded(reset_io(c38), 7, 5), 39, 1024, 3) in
  let s40a = eval_guarded(put_123456789(reset_io(c39)), 1, 9) in
  let s40b = w(s40a, 1040, r(s40a, 1025)) in
  let c40 = chk(ct_eq_words(s40b, 1025, 1040, 1), 40, 1030, 1) in
  let s41 = w(c40, 1040, r(c40, 1040) ^ 1) in
  let c41 = chk(ct_eq_words(s41, 1025, 1040, 1), 41, 1030, 0) in
  let s42 = put_123456789(reset_io(c41)) in
  let s42a = eval_guarded(s42, 1, 9) in
  let v_ieee = r(s42a, 1025) in
  let s42b = eval_guarded(s42a, 2, 9) in
  let v_c32c = r(s42b, 1025) in
  let s42c = eval_guarded(s42b, 5, 9) in
  let v_adlr = r(s42c, 1025) in
  let s42d = eval_guarded(s42c, 6, 9) in
  let v_flet = r(s42d, 1025) in
  w(s42d, 7943 + 42, (v_ieee != v_c32c && v_ieee != v_adlr && v_c32c != v_flet) ? 1 : 0);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985]
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, dummy:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1129464659);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_c36_c42(run_c25_c35(run_c13_c24(run_c1_c12(zero_range(s, 7936, 50))))), 0));
