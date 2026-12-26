// sun_sparc_fcode_hdr_pure_gs_gate.gs
// IEEE 1275 OpenFirmware / Sun SPARC FCode 8-byte header & 16-bit checksum validator.
// Output header at s[0..4]: MAGIC=0x46434F44 ("FCOD"), PASS, FAIL, TOTAL, ALL_OK.

fn b(s: ints, idx: int) -> int = ints_get(s, 1000 + idx, 0) & 255;

fn setb(s: ints, idx: int, v: int) -> ints = ints_set(s, 1000 + idx, v & 255);

fn be32_ovf(s: ints, off: int) -> int = b(s, off) >= 128 ? 1 : 0;

fn be32(s: ints, off: int) -> int =
  b(s, off) * 16777216 + b(s, off + 1) * 65536 + b(s, off + 2) * 256 + b(s, off + 3);

fn is_fcode_start(sb: int) -> int =
  sb == 240 ? 1 :
  sb == 241 ? 1 :
  sb == 242 ? 1 :
  sb == 243 ? 1 :
  sb == 253 ? 1 : 0;

fn is_fcode_end(tb: int) -> int =
  tb == 0 ? 1 :
  tb == 255 ? 1 : 0;

fn clear_step(s: ints, i: int, _p: int) -> ints = setb(s, i, 0);

fn clear_buf(s: ints, n: int) -> ints = iterate(clear_step, n, s, 0);

fn fill_const_step(s: ints, i: int, val: int) -> ints = setb(s, 8 + i, val);

fn fill_const(s: ints, n: int, val: int) -> ints = iterate(fill_const_step, n, s, val);

fn fill_seq_step(s: ints, i: int, p: int) -> ints =
  let start_v = p & 255 in
  let step_v = (p >> 8) & 255 in
  setb(s, 8 + i, (start_v + i * step_v) & 255);

fn fill_seq(s: ints, n: int, start_v: int, step_v: int) -> ints =
  iterate(fill_seq_step, n, s, (start_v & 255) + ((step_v & 255) << 8));

fn csum_step(s: ints, i: int, total_len: int) -> ints =
  let active = (8 + i < total_len ? 1 : 0) in
  let cur = ints_get(s, 11, 0) in
  let byte_v = active == 1 ? b(s, 8 + i) : 0 in
  ints_set(s, 11, active == 1 ? ((cur + byte_v) & 65535) : cur);

fn compute_csum(s: ints, total_len: int) -> ints =
  let s0 = ints_set(s, 11, 0) in
  let body_len = total_len > 8 ? (total_len - 8) : 0 in
  iterate(csum_step, body_len, s0, total_len);

fn write_hdr(s: ints, sb: int, fmt: int, csum: int, total_len: int) -> ints =
  let s1 = setb(s, 0, sb) in
  let s2 = setb(s1, 1, fmt) in
  let s3 = setb(s2, 2, (csum >> 8) & 255) in
  let s4 = setb(s3, 3, csum & 255) in
  let s5 = setb(s4, 4, (total_len >> 24) & 127) in
  let s6 = setb(s5, 5, (total_len >> 16) & 255) in
  let s7 = setb(s6, 6, (total_len >> 8) & 255) in
  setb(s7, 7, total_len & 255);

fn make_valid_hdr(s: ints, sb: int, total_len: int) -> ints =
  let s1 = compute_csum(s, total_len) in
  let csum = ints_get(s1, 11, 0) in
  write_hdr(s1, sb, 8, csum, total_len);

// Validation return codes in s[10]:
//   0 = OK
//   1 = truncated (buf_len < 9)
//   2 = bad start_byte
//   3 = bad format (!= 0x08)
//   4 = bad length (bit-31 overflow, < 9, or > buf_len)
//   5 = bad BE16 checksum
//   6 = bad terminator (byte at length-1 not 0x00 or 0xFF)
fn validate_fcode(s: ints, buf_len: int) -> ints =
  let len_ok_hdr = buf_len >= 9 ? 1 : 0 in
  let sb_ok = len_ok_hdr == 1 ? is_fcode_start(b(s, 0)) : 0 in
  let fmt_ok = (len_ok_hdr == 1 ? (b(s, 1) == 8 ? 1 : 0) : 0) in
  let ovf = len_ok_hdr == 1 ? be32_ovf(s, 4) : 0 in
  let total_len = (len_ok_hdr == 1 ? (ovf == 0 ? be32(s, 4) : 0) : 0) in
  let lbound_ok = (len_ok_hdr == 1 ? (ovf == 0 ? (total_len >= 9 ? (total_len <= buf_len ? 1 : 0) : 0) : 0) : 0) in
  let run_csum = (sb_ok == 1 ? (fmt_ok == 1 ? (lbound_ok == 1 ? 1 : 0) : 0) : 0) in
  let s1 = compute_csum(s, run_csum == 1 ? total_len : 0) in
  let hdr_csum = run_csum == 1 ? (b(s1, 2) * 256 + b(s1, 3)) : 0 in
  let calc_csum = ints_get(s1, 11, 0) in
  let csum_ok = run_csum == 1 ? (hdr_csum == calc_csum ? 1 : 0) : 0 in
  let term_ok = csum_ok == 1 ? is_fcode_end(b(s1, total_len - 1)) : 0 in
  let rc =
    len_ok_hdr == 0 ? 1 :
    sb_ok == 0 ? 2 :
    fmt_ok == 0 ? 3 :
    lbound_ok == 0 ? 4 :
    csum_ok == 0 ? 5 :
    term_ok == 0 ? 6 : 0 in
  ints_set(s1, 10, rc);

fn rec_vec(s: ints, idx: int, expected: int) -> ints =
  let got = ints_get(s, 10, -1) in
  let ok = got == expected ? 1 : 0 in
  let p = ints_get(s, 1, 0) in
  let f = ints_get(s, 2, 0) in
  let t = ints_get(s, 3, 0) in
  let np = ok == 1 ? p + 1 : p in
  let nf = ok == 1 ? f : f + 1 in
  let s1 = ints_set(s, 1, np) in
  let s2 = ints_set(s1, 2, nf) in
  let s3 = ints_set(s2, 3, t + 1) in
  ints_set(s3, 300 + idx, ok);

fn main(s: ints) -> ints =
  let st = ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 1178816324), 1, 0), 2, 0), 3, 0), 4, 0) in

  // 0: Valid start0 (0xF0), min len 9, end0 (0x00)
  let st = clear_buf(st, 64) in
  let st = make_valid_hdr(st, 240, 9) in
  let st = rec_vec(validate_fcode(st, 9), 0, 0) in

  // 1: Valid start1 (0xF1), min len 9, end1 (0xFF)
  let st = clear_buf(st, 64) in
  let st = setb(st, 8, 255) in
  let st = make_valid_hdr(st, 241, 9) in
  let st = rec_vec(validate_fcode(st, 9), 1, 0) in

  // 2: Valid start2 (0xF2), payload 15 bytes + end0
  let st = clear_buf(st, 64) in
  let st = fill_seq(st, 15, 1, 3) in
  let st = setb(st, 23, 0) in
  let st = make_valid_hdr(st, 242, 24) in
  let st = rec_vec(validate_fcode(st, 24), 2, 0) in

  // 3: Valid start4 (0xF3), payload + end1
  let st = clear_buf(st, 64) in
  let st = fill_seq(st, 23, 17, 11) in
  let st = setb(st, 31, 255) in
  let st = make_valid_hdr(st, 243, 32) in
  let st = rec_vec(validate_fcode(st, 32), 3, 0) in

  // 4: Valid version1 (0xFD), payload + end0
  let st = clear_buf(st, 64) in
  let st = fill_seq(st, 11, 100, 7) in
  let st = setb(st, 19, 0) in
  let st = make_valid_hdr(st, 253, 20) in
  let st = rec_vec(validate_fcode(st, 20), 4, 0) in

  // 5: Valid start1 with trailing bytes past length (buf_len > length)
  let st = clear_buf(st, 64) in
  let st = fill_seq(st, 7, 10, 5) in
  let st = setb(st, 15, 0) in
  let st = setb(st, 16, 170) in
  let st = setb(st, 17, 85) in
  let st = make_valid_hdr(st, 241, 16) in
  let st = rec_vec(validate_fcode(st, 32), 5, 0) in

  // 6: Valid with checksum > 255 (tests BE16 high byte)
  let st = clear_buf(st, 64) in
  let st = fill_const(st, 8, 200) in
  let st = setb(st, 16, 0) in
  let st = make_valid_hdr(st, 241, 17) in
  let st = rec_vec(validate_fcode(st, 17), 6, 0) in

  // 7: Valid with checksum wrapping mod 65536 (300 * 255 = 76500 -> 10964)
  let st = clear_buf(st, 320) in
  let st = fill_const(st, 300, 255) in
  let st = setb(st, 308, 0) in
  let st = make_valid_hdr(st, 241, 309) in
  let st = rec_vec(validate_fcode(st, 309), 7, 0) in

  // 8: Valid exact checksum wrap to 0 (256*255 + 255 + 1 = 65536 -> 0)
  let st = clear_buf(st, 320) in
  let st = fill_const(st, 257, 255) in
  let st = setb(st, 265, 1) in
  let st = setb(st, 266, 0) in
  let st = make_valid_hdr(st, 240, 267) in
  let st = rec_vec(validate_fcode(st, 267), 8, 0) in

  // 9: Valid exact checksum 0xFFFF (257 * 255 = 65535)
  let st = clear_buf(st, 320) in
  let st = fill_const(st, 257, 255) in
  let st = setb(st, 265, 0) in
  let st = make_valid_hdr(st, 253, 266) in
  let st = rec_vec(validate_fcode(st, 266), 9, 0) in

  // 10: Valid start1 all-zero body and end0
  let st = clear_buf(st, 64) in
  let st = make_valid_hdr(st, 241, 40) in
  let st = rec_vec(validate_fcode(st, 40), 10, 0) in

  // 11: Valid start2 with trailing garbage byte outside length
  let st = clear_buf(st, 64) in
  let st = setb(st, 8, 123) in
  let st = setb(st, 9, 255) in
  let st = setb(st, 10, 66) in
  let st = make_valid_hdr(st, 242, 10) in
  let st = rec_vec(validate_fcode(st, 11), 11, 0) in

  // 12: Valid start4 with length=264 (b6=1)
  let st = clear_buf(st, 300) in
  let st = fill_seq(st, 255, 5, 1) in
  let st = setb(st, 263, 255) in
  let st = make_valid_hdr(st, 243, 264) in
  let st = rec_vec(validate_fcode(st, 264), 12, 0) in

  // 13..17: Truncated buffers (buf_len = 0, 1, 4, 7, 8)
  let st = clear_buf(st, 64) in
  let st = make_valid_hdr(st, 241, 16) in
  let st = rec_vec(validate_fcode(st, 0), 13, 1) in
  let st = rec_vec(validate_fcode(st, 1), 14, 1) in
  let st = rec_vec(validate_fcode(st, 4), 15, 1) in
  let st = rec_vec(validate_fcode(st, 7), 16, 1) in
  let st = rec_vec(validate_fcode(st, 8), 17, 1) in

  // 18..23: Bad start_byte (0x00, 0xEF, 0xF4, 0xFC, 0xFE, 0xFF)
  let st = clear_buf(st, 64) in
  let st = rec_vec(validate_fcode(make_valid_hdr(st, 0, 16), 16), 18, 2) in
  let st = rec_vec(validate_fcode(make_valid_hdr(st, 239, 16), 16), 19, 2) in
  let st = rec_vec(validate_fcode(make_valid_hdr(st, 244, 16), 16), 20, 2) in
  let st = rec_vec(validate_fcode(make_valid_hdr(st, 252, 16), 16), 21, 2) in
  let st = rec_vec(validate_fcode(make_valid_hdr(st, 254, 16), 16), 22, 2) in
  let st = rec_vec(validate_fcode(make_valid_hdr(st, 255, 16), 16), 23, 2) in

  // 24..28: Bad format byte (0x00, 0x01, 0x07, 0x09, 0xFF)
  let st = clear_buf(st, 64) in
  let st = rec_vec(validate_fcode(write_hdr(st, 241, 0, 0, 16), 16), 24, 3) in
  let st = rec_vec(validate_fcode(write_hdr(st, 241, 1, 0, 16), 16), 25, 3) in
  let st = rec_vec(validate_fcode(write_hdr(st, 241, 7, 0, 16), 16), 26, 3) in
  let st = rec_vec(validate_fcode(write_hdr(st, 241, 9, 0, 16), 16), 27, 3) in
  let st = rec_vec(validate_fcode(write_hdr(st, 241, 255, 0, 16), 16), 28, 3) in

  // 29..34: Bad length (0, 8, >buf_len, b4=0x80 bit-31, b4=0xFF, 65552)
  let st = clear_buf(st, 64) in
  let st = rec_vec(validate_fcode(write_hdr(st, 241, 8, 0, 0), 16), 29, 4) in
  let st = rec_vec(validate_fcode(write_hdr(st, 241, 8, 0, 8), 16), 30, 4) in
  let st = rec_vec(validate_fcode(write_hdr(st, 241, 8, 0, 17), 16), 31, 4) in
  let st = rec_vec(validate_fcode(setb(write_hdr(st, 241, 8, 0, 16), 4, 128), 16), 32, 4) in
  let st = rec_vec(validate_fcode(setb(write_hdr(st, 241, 8, 0, 16), 4, 255), 16), 33, 4) in
  let st = rec_vec(validate_fcode(write_hdr(st, 241, 8, 0, 65552), 64), 34, 4) in

  // 35..39: Bad checksum (off by +1, off by -1, swapped BE/LE, zeroed, nonzero on zero body)
  let st = clear_buf(st, 64) in
  let st = fill_seq(st, 7, 1, 2) in
  let st = setb(st, 15, 0) in
  let st = compute_csum(st, 16) in
  let c35 = ints_get(st, 11, 0) in
  let st = rec_vec(validate_fcode(write_hdr(st, 241, 8, (c35 + 1) & 65535, 16), 16), 35, 5) in
  let st = rec_vec(validate_fcode(write_hdr(st, 241, 8, (c35 + 65535) & 65535, 16), 16), 36, 5) in
  let swapped = ((c35 & 255) << 8) + ((c35 >> 8) & 255) in
  let st = rec_vec(validate_fcode(write_hdr(st, 241, 8, swapped, 16), 16), 37, 5) in
  let st = rec_vec(validate_fcode(write_hdr(st, 241, 8, 0, 16), 16), 38, 5) in
  let st = clear_buf(st, 64) in
  let st = rec_vec(validate_fcode(write_hdr(st, 241, 8, 1, 16), 16), 39, 5) in

  // 40..43: Valid checksum but bad terminator at length-1 (0x01, 0x0F, 0x7F, 0xFE)
  let st = clear_buf(st, 64) in
  let st = rec_vec(validate_fcode(make_valid_hdr(setb(st, 15, 1), 241, 16), 16), 40, 6) in
  let st = rec_vec(validate_fcode(make_valid_hdr(setb(st, 15, 15), 241, 16), 16), 41, 6) in
  let st = rec_vec(validate_fcode(make_valid_hdr(setb(st, 15, 127), 241, 16), 16), 42, 6) in
  let st = rec_vec(validate_fcode(make_valid_hdr(setb(st, 15, 254), 241, 16), 16), 43, 6) in

  let ok_all = (ints_get(st, 2, 1) == 0 ? (ints_get(st, 3, 0) == 44 ? 1 : 0) : 0) in
  ints_set(st, 4, ok_all);
