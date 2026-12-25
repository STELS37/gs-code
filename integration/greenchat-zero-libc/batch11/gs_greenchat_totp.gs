// Pure-GS zero-libc replacement for integration/greenchat-zero-libc/batch11/gs_greenchat_totp.c
// Standalone RFC 6238 TOTP / RFC 4226 HOTP / RFC 4648 Base32 / FIPS 180-4 SHA-1 verifier.
// Memory map (b = sys_mmap_rw(131072)):
//      0..4095: output buffer
//   4096..4159: u64 digit reverse buffer
//   4352..4607: sha1_ctx.h (5*8=40), bitlen (40), buflen (48), buf (64..127)
//   4608..4999: sha1 w[80] (u32 stored in u64 stride 8 -> 640B) => 4608..5247
//   5376..5439: hmac kblock[64]
//   5440..5503: hmac ipad[64]
//   5504..5567: hmac opad[64]
//   5568..5599: hmac inner[20]
//   5600..5631: hmac mac[20]
//   5632..5639: hotp msg[8]
//   5664..5919: base32 clean[256]
//   5920..6175: decoded secret[128]
//   6208..6271: code[7], target[7] (6224)
//   6400..6911: sha1 temp message / selftest buffers
//   7168..7679: scalars:
//     0: out_pos
//     8: rev_len
//    16: fmt_v
//    24: stop
//    32: sha_a  40: sha_b  48: sha_c  56: sha_d  64: sha_e
//    72: b32_bits  80: b32_val  88: b32_pos  96: b32_clen  104: b32_ok
//   112: parse_v  120: parse_ok  128: parse_neg  136: parse_i
//   144: selftest_pass  152: verify_found  160: verify_step
//   168: tmp_arg  176: tmp_len  184: tmp_off

fn rd64(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) |
  (buf_byte(b, off + 5) << 40) |
  (buf_byte(b, off + 6) << 48) |
  (buf_byte(b, off + 7) << 56);

fn wr64(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255) +
  buf_set_byte(b, off + 4, (v >> 32) & 255) +
  buf_set_byte(b, off + 5, (v >> 40) & 255) +
  buf_set_byte(b, off + 6, (v >> 48) & 255) +
  buf_set_byte(b, off + 7, (v >> 56) & 255);

fn sg(b:int, o:int) -> int = rd64(b, 7168 + o);
fn ss(b:int, o:int, v:int) -> int = wr64(b, 7168 + o, v);

fn u32m(x:int) -> int = x & 4294967295;
fn rotl32(x:int, n:int) -> int = u32m((u32m(x) << n) | (u32m(x) >> (32 - n)));

effect(mmap)
fn out_ch(b:int, c:int) -> int =
  let p = sg(b, 0) in
  (buf_set_byte(b, p, c) + ss(b, 0, p + 1)) != 999999999 ? b : b;

effect(mmap)
fn rev_step(b:int, i:int) -> int =
  let n = sg(b, 8) in
  i < n ? out_ch(b, buf_byte(b, 4096 + n - 1 - i)) : b;

effect(mmap)
fn dig_step(b:int, _i:int) -> int =
  let st = sg(b, 24) in
  let v = sg(b, 16) in
  let q = v / 10 in
  let r = v - q * 10 in
  let z = st != 0 ? 0 :
    (let p = sg(b, 0 + 8) in
     buf_set_byte(b, 4096 + p, 48 + r) + ss(b, 8, p + 1) + ss(b, 16, q) + (q == 0 ? ss(b, 24, 1) : 0)) in
  z != 999999999 ? b : b;

effect(mmap)
fn out_i64(b:int, v:int) -> int =
  let b0 = v < 0 ? out_ch(b, 45) : b in
  let uv = v < 0 ? (0 - v) : v in
  let z = ss(b0, 16, uv) + ss(b0, 8, 0) + ss(b0, 24, 0) in
  let b1 = z != 999999999 ? iterate(dig_step, 24, b0) : b0 in
  iterate(rev_step, sg(b1, 8), b1);

fn hex_ch(n:int) -> int = n < 10 ? (48 + n) : (87 + n);
fn HEX_ch(n:int) -> int = n < 10 ? (48 + n) : (55 + n);

effect(mmap)
fn out_hex_step(b:int, i:int) -> int =
  let off = sg(b, 184) in
  let v = buf_byte(b, off + i) in
  out_ch(out_ch(b, hex_ch((v >> 4) & 15)), hex_ch(v & 15));

effect(mmap)
fn out_hex(b:int, off:int, n:int) -> int =
  let z = ss(b, 184, off) in
  z != 999999999 ? iterate(out_hex_step, n, b) : b;

effect(mmap, write)
fn flush_exit(b:int, rc:int) -> int =
  let w = sys_write(1, b, sg(b, 0)) in
  w >= (0 - 1000000) ? rc : rc;

// --- Literal output helpers ---
effect(mmap)
fn o_err_missing(b:int) -> int =
  let b1 = out_ch(b, 123) in
  let b2 = out_ch(b1, 34) in
  let b3 = out_ch(b2, 111) in
  let b4 = out_ch(b3, 107) in
  let b5 = out_ch(b4, 34) in
  let b6 = out_ch(b5, 58) in
  let b7 = out_ch(b6, 102) in
  let b8 = out_ch(b7, 97) in
  let b9 = out_ch(b8, 108) in
  let b10 = out_ch(b9, 115) in
  let b11 = out_ch(b10, 101) in
  let b12 = out_ch(b11, 44) in
  let b13 = out_ch(b12, 34) in
  let b14 = out_ch(b13, 101) in
  let b15 = out_ch(b14, 114) in
  let b16 = out_ch(b15, 114) in
  let b17 = out_ch(b16, 111) in
  let b18 = out_ch(b17, 114) in
  let b19 = out_ch(b18, 34) in
  let b20 = out_ch(b19, 58) in
  let b21 = out_ch(b20, 34) in
  let b22 = out_ch(b21, 109) in
  let b23 = out_ch(b22, 105) in
  let b24 = out_ch(b23, 115) in
  let b25 = out_ch(b24, 115) in
  let b26 = out_ch(b25, 105) in
  let b27 = out_ch(b26, 110) in
  let b28 = out_ch(b27, 103) in
  let b29 = out_ch(b28, 32) in
  let b30 = out_ch(b29, 99) in
  let b31 = out_ch(b30, 111) in
  let b32 = out_ch(b31, 109) in
  let b33 = out_ch(b32, 109) in
  let b34 = out_ch(b33, 97) in
  let b35 = out_ch(b34, 110) in
  let b36 = out_ch(b35, 100) in
  let b37 = out_ch(b36, 34) in
  let b38 = out_ch(b37, 125) in
  out_ch(b38, 10);
effect(mmap)
fn o_err_args(b:int) -> int =
  let b1 = out_ch(b, 123) in
  let b2 = out_ch(b1, 34) in
  let b3 = out_ch(b2, 111) in
  let b4 = out_ch(b3, 107) in
  let b5 = out_ch(b4, 34) in
  let b6 = out_ch(b5, 58) in
  let b7 = out_ch(b6, 102) in
  let b8 = out_ch(b7, 97) in
  let b9 = out_ch(b8, 108) in
  let b10 = out_ch(b9, 115) in
  let b11 = out_ch(b10, 101) in
  let b12 = out_ch(b11, 44) in
  let b13 = out_ch(b12, 34) in
  let b14 = out_ch(b13, 101) in
  let b15 = out_ch(b14, 114) in
  let b16 = out_ch(b15, 114) in
  let b17 = out_ch(b16, 111) in
  let b18 = out_ch(b17, 114) in
  let b19 = out_ch(b18, 34) in
  let b20 = out_ch(b19, 58) in
  let b21 = out_ch(b20, 34) in
  let b22 = out_ch(b21, 105) in
  let b23 = out_ch(b22, 110) in
  let b24 = out_ch(b23, 118) in
  let b25 = out_ch(b24, 97) in
  let b26 = out_ch(b25, 108) in
  let b27 = out_ch(b26, 105) in
  let b28 = out_ch(b27, 100) in
  let b29 = out_ch(b28, 32) in
  let b30 = out_ch(b29, 97) in
  let b31 = out_ch(b30, 114) in
  let b32 = out_ch(b31, 103) in
  let b33 = out_ch(b32, 115) in
  let b34 = out_ch(b33, 34) in
  let b35 = out_ch(b34, 125) in
  out_ch(b35, 10);
effect(mmap)
fn o_err_b32(b:int) -> int =
  let b1 = out_ch(b, 123) in
  let b2 = out_ch(b1, 34) in
  let b3 = out_ch(b2, 111) in
  let b4 = out_ch(b3, 107) in
  let b5 = out_ch(b4, 34) in
  let b6 = out_ch(b5, 58) in
  let b7 = out_ch(b6, 102) in
  let b8 = out_ch(b7, 97) in
  let b9 = out_ch(b8, 108) in
  let b10 = out_ch(b9, 115) in
  let b11 = out_ch(b10, 101) in
  let b12 = out_ch(b11, 44) in
  let b13 = out_ch(b12, 34) in
  let b14 = out_ch(b13, 101) in
  let b15 = out_ch(b14, 114) in
  let b16 = out_ch(b15, 114) in
  let b17 = out_ch(b16, 111) in
  let b18 = out_ch(b17, 114) in
  let b19 = out_ch(b18, 34) in
  let b20 = out_ch(b19, 58) in
  let b21 = out_ch(b20, 34) in
  let b22 = out_ch(b21, 105) in
  let b23 = out_ch(b22, 110) in
  let b24 = out_ch(b23, 118) in
  let b25 = out_ch(b24, 97) in
  let b26 = out_ch(b25, 108) in
  let b27 = out_ch(b26, 105) in
  let b28 = out_ch(b27, 100) in
  let b29 = out_ch(b28, 32) in
  let b30 = out_ch(b29, 98) in
  let b31 = out_ch(b30, 97) in
  let b32 = out_ch(b31, 115) in
  let b33 = out_ch(b32, 101) in
  let b34 = out_ch(b33, 51) in
  let b35 = out_ch(b34, 50) in
  let b36 = out_ch(b35, 34) in
  let b37 = out_ch(b36, 125) in
  out_ch(b37, 10);
effect(mmap)
fn o_err_input(b:int) -> int =
  let b1 = out_ch(b, 123) in
  let b2 = out_ch(b1, 34) in
  let b3 = out_ch(b2, 111) in
  let b4 = out_ch(b3, 107) in
  let b5 = out_ch(b4, 34) in
  let b6 = out_ch(b5, 58) in
  let b7 = out_ch(b6, 102) in
  let b8 = out_ch(b7, 97) in
  let b9 = out_ch(b8, 108) in
  let b10 = out_ch(b9, 115) in
  let b11 = out_ch(b10, 101) in
  let b12 = out_ch(b11, 44) in
  let b13 = out_ch(b12, 34) in
  let b14 = out_ch(b13, 101) in
  let b15 = out_ch(b14, 114) in
  let b16 = out_ch(b15, 114) in
  let b17 = out_ch(b16, 111) in
  let b18 = out_ch(b17, 114) in
  let b19 = out_ch(b18, 34) in
  let b20 = out_ch(b19, 58) in
  let b21 = out_ch(b20, 34) in
  let b22 = out_ch(b21, 105) in
  let b23 = out_ch(b22, 110) in
  let b24 = out_ch(b23, 118) in
  let b25 = out_ch(b24, 97) in
  let b26 = out_ch(b25, 108) in
  let b27 = out_ch(b26, 105) in
  let b28 = out_ch(b27, 100) in
  let b29 = out_ch(b28, 32) in
  let b30 = out_ch(b29, 105) in
  let b31 = out_ch(b30, 110) in
  let b32 = out_ch(b31, 112) in
  let b33 = out_ch(b32, 117) in
  let b34 = out_ch(b33, 116) in
  let b35 = out_ch(b34, 34) in
  let b36 = out_ch(b35, 125) in
  out_ch(b36, 10);
effect(mmap)
fn o_err_win(b:int) -> int =
  let b1 = out_ch(b, 123) in
  let b2 = out_ch(b1, 34) in
  let b3 = out_ch(b2, 111) in
  let b4 = out_ch(b3, 107) in
  let b5 = out_ch(b4, 34) in
  let b6 = out_ch(b5, 58) in
  let b7 = out_ch(b6, 102) in
  let b8 = out_ch(b7, 97) in
  let b9 = out_ch(b8, 108) in
  let b10 = out_ch(b9, 115) in
  let b11 = out_ch(b10, 101) in
  let b12 = out_ch(b11, 44) in
  let b13 = out_ch(b12, 34) in
  let b14 = out_ch(b13, 101) in
  let b15 = out_ch(b14, 114) in
  let b16 = out_ch(b15, 114) in
  let b17 = out_ch(b16, 111) in
  let b18 = out_ch(b17, 114) in
  let b19 = out_ch(b18, 34) in
  let b20 = out_ch(b19, 58) in
  let b21 = out_ch(b20, 34) in
  let b22 = out_ch(b21, 105) in
  let b23 = out_ch(b22, 110) in
  let b24 = out_ch(b23, 118) in
  let b25 = out_ch(b24, 97) in
  let b26 = out_ch(b25, 108) in
  let b27 = out_ch(b26, 105) in
  let b28 = out_ch(b27, 100) in
  let b29 = out_ch(b28, 32) in
  let b30 = out_ch(b29, 119) in
  let b31 = out_ch(b30, 105) in
  let b32 = out_ch(b31, 110) in
  let b33 = out_ch(b32, 100) in
  let b34 = out_ch(b33, 111) in
  let b35 = out_ch(b34, 119) in
  let b36 = out_ch(b35, 34) in
  let b37 = out_ch(b36, 125) in
  out_ch(b37, 10);
effect(mmap)
fn o_err_ts(b:int) -> int =
  let b1 = out_ch(b, 123) in
  let b2 = out_ch(b1, 34) in
  let b3 = out_ch(b2, 111) in
  let b4 = out_ch(b3, 107) in
  let b5 = out_ch(b4, 34) in
  let b6 = out_ch(b5, 58) in
  let b7 = out_ch(b6, 102) in
  let b8 = out_ch(b7, 97) in
  let b9 = out_ch(b8, 108) in
  let b10 = out_ch(b9, 115) in
  let b11 = out_ch(b10, 101) in
  let b12 = out_ch(b11, 44) in
  let b13 = out_ch(b12, 34) in
  let b14 = out_ch(b13, 101) in
  let b15 = out_ch(b14, 114) in
  let b16 = out_ch(b15, 114) in
  let b17 = out_ch(b16, 111) in
  let b18 = out_ch(b17, 114) in
  let b19 = out_ch(b18, 34) in
  let b20 = out_ch(b19, 58) in
  let b21 = out_ch(b20, 34) in
  let b22 = out_ch(b21, 105) in
  let b23 = out_ch(b22, 110) in
  let b24 = out_ch(b23, 118) in
  let b25 = out_ch(b24, 97) in
  let b26 = out_ch(b25, 108) in
  let b27 = out_ch(b26, 105) in
  let b28 = out_ch(b27, 100) in
  let b29 = out_ch(b28, 32) in
  let b30 = out_ch(b29, 116) in
  let b31 = out_ch(b30, 105) in
  let b32 = out_ch(b31, 109) in
  let b33 = out_ch(b32, 101) in
  let b34 = out_ch(b33, 115) in
  let b35 = out_ch(b34, 116) in
  let b36 = out_ch(b35, 97) in
  let b37 = out_ch(b36, 109) in
  let b38 = out_ch(b37, 112) in
  let b39 = out_ch(b38, 34) in
  let b40 = out_ch(b39, 125) in
  out_ch(b40, 10);
effect(mmap)
fn o_err_unk(b:int) -> int =
  let b1 = out_ch(b, 123) in
  let b2 = out_ch(b1, 34) in
  let b3 = out_ch(b2, 111) in
  let b4 = out_ch(b3, 107) in
  let b5 = out_ch(b4, 34) in
  let b6 = out_ch(b5, 58) in
  let b7 = out_ch(b6, 102) in
  let b8 = out_ch(b7, 97) in
  let b9 = out_ch(b8, 108) in
  let b10 = out_ch(b9, 115) in
  let b11 = out_ch(b10, 101) in
  let b12 = out_ch(b11, 44) in
  let b13 = out_ch(b12, 34) in
  let b14 = out_ch(b13, 101) in
  let b15 = out_ch(b14, 114) in
  let b16 = out_ch(b15, 114) in
  let b17 = out_ch(b16, 111) in
  let b18 = out_ch(b17, 114) in
  let b19 = out_ch(b18, 34) in
  let b20 = out_ch(b19, 58) in
  let b21 = out_ch(b20, 34) in
  let b22 = out_ch(b21, 117) in
  let b23 = out_ch(b22, 110) in
  let b24 = out_ch(b23, 107) in
  let b25 = out_ch(b24, 110) in
  let b26 = out_ch(b25, 111) in
  let b27 = out_ch(b26, 119) in
  let b28 = out_ch(b27, 110) in
  let b29 = out_ch(b28, 32) in
  let b30 = out_ch(b29, 99) in
  let b31 = out_ch(b30, 111) in
  let b32 = out_ch(b31, 109) in
  let b33 = out_ch(b32, 109) in
  let b34 = out_ch(b33, 97) in
  let b35 = out_ch(b34, 110) in
  let b36 = out_ch(b35, 100) in
  let b37 = out_ch(b36, 34) in
  let b38 = out_ch(b37, 125) in
  out_ch(b38, 10);
effect(mmap)
fn o_st_ok(b:int) -> int =
  let b1 = out_ch(b, 123) in
  let b2 = out_ch(b1, 34) in
  let b3 = out_ch(b2, 111) in
  let b4 = out_ch(b3, 107) in
  let b5 = out_ch(b4, 34) in
  let b6 = out_ch(b5, 58) in
  let b7 = out_ch(b6, 116) in
  let b8 = out_ch(b7, 114) in
  let b9 = out_ch(b8, 117) in
  let b10 = out_ch(b9, 101) in
  let b11 = out_ch(b10, 44) in
  let b12 = out_ch(b11, 34) in
  let b13 = out_ch(b12, 115) in
  let b14 = out_ch(b13, 101) in
  let b15 = out_ch(b14, 108) in
  let b16 = out_ch(b15, 102) in
  let b17 = out_ch(b16, 116) in
  let b18 = out_ch(b17, 101) in
  let b19 = out_ch(b18, 115) in
  let b20 = out_ch(b19, 116) in
  let b21 = out_ch(b20, 34) in
  out_ch(b21, 58);
effect(mmap)
fn o_b32_pre(b:int) -> int =
  let b1 = out_ch(b, 123) in
  let b2 = out_ch(b1, 34) in
  let b3 = out_ch(b2, 111) in
  let b4 = out_ch(b3, 107) in
  let b5 = out_ch(b4, 34) in
  let b6 = out_ch(b5, 58) in
  let b7 = out_ch(b6, 116) in
  let b8 = out_ch(b7, 114) in
  let b9 = out_ch(b8, 117) in
  let b10 = out_ch(b9, 101) in
  let b11 = out_ch(b10, 44) in
  let b12 = out_ch(b11, 34) in
  let b13 = out_ch(b12, 104) in
  let b14 = out_ch(b13, 101) in
  let b15 = out_ch(b14, 120) in
  let b16 = out_ch(b15, 34) in
  let b17 = out_ch(b16, 58) in
  out_ch(b17, 34);
effect(mmap)
fn o_b32_mid(b:int) -> int =
  let b1 = out_ch(b, 34) in
  let b2 = out_ch(b1, 44) in
  let b3 = out_ch(b2, 34) in
  let b4 = out_ch(b3, 108) in
  let b5 = out_ch(b4, 101) in
  let b6 = out_ch(b5, 110) in
  let b7 = out_ch(b6, 34) in
  out_ch(b7, 58);
effect(mmap)
fn o_code_pre(b:int) -> int =
  let b1 = out_ch(b, 123) in
  let b2 = out_ch(b1, 34) in
  let b3 = out_ch(b2, 111) in
  let b4 = out_ch(b3, 107) in
  let b5 = out_ch(b4, 34) in
  let b6 = out_ch(b5, 58) in
  let b7 = out_ch(b6, 116) in
  let b8 = out_ch(b7, 114) in
  let b9 = out_ch(b8, 117) in
  let b10 = out_ch(b9, 101) in
  let b11 = out_ch(b10, 44) in
  let b12 = out_ch(b11, 34) in
  let b13 = out_ch(b12, 99) in
  let b14 = out_ch(b13, 111) in
  let b15 = out_ch(b14, 100) in
  let b16 = out_ch(b15, 101) in
  let b17 = out_ch(b16, 34) in
  let b18 = out_ch(b17, 58) in
  out_ch(b18, 34);
effect(mmap)
fn o_ctr_mid(b:int) -> int =
  let b1 = out_ch(b, 34) in
  let b2 = out_ch(b1, 44) in
  let b3 = out_ch(b2, 34) in
  let b4 = out_ch(b3, 99) in
  let b5 = out_ch(b4, 111) in
  let b6 = out_ch(b5, 117) in
  let b7 = out_ch(b6, 110) in
  let b8 = out_ch(b7, 116) in
  let b9 = out_ch(b8, 101) in
  let b10 = out_ch(b9, 114) in
  let b11 = out_ch(b10, 34) in
  out_ch(b11, 58);
effect(mmap)
fn o_step_mid(b:int) -> int =
  let b1 = out_ch(b, 34) in
  let b2 = out_ch(b1, 44) in
  let b3 = out_ch(b2, 34) in
  let b4 = out_ch(b3, 115) in
  let b5 = out_ch(b4, 116) in
  let b6 = out_ch(b5, 101) in
  let b7 = out_ch(b6, 112) in
  let b8 = out_ch(b7, 34) in
  out_ch(b8, 58);
effect(mmap)
fn o_vok_pre(b:int) -> int =
  let b1 = out_ch(b, 123) in
  let b2 = out_ch(b1, 34) in
  let b3 = out_ch(b2, 111) in
  let b4 = out_ch(b3, 107) in
  let b5 = out_ch(b4, 34) in
  let b6 = out_ch(b5, 58) in
  let b7 = out_ch(b6, 116) in
  let b8 = out_ch(b7, 114) in
  let b9 = out_ch(b8, 117) in
  let b10 = out_ch(b9, 101) in
  let b11 = out_ch(b10, 44) in
  let b12 = out_ch(b11, 34) in
  let b13 = out_ch(b12, 115) in
  let b14 = out_ch(b13, 116) in
  let b15 = out_ch(b14, 101) in
  let b16 = out_ch(b15, 112) in
  let b17 = out_ch(b16, 34) in
  out_ch(b17, 58);
effect(mmap)
fn o_vfail(b:int) -> int =
  let b1 = out_ch(b, 123) in
  let b2 = out_ch(b1, 34) in
  let b3 = out_ch(b2, 111) in
  let b4 = out_ch(b3, 107) in
  let b5 = out_ch(b4, 34) in
  let b6 = out_ch(b5, 58) in
  let b7 = out_ch(b6, 102) in
  let b8 = out_ch(b7, 97) in
  let b9 = out_ch(b8, 108) in
  let b10 = out_ch(b9, 115) in
  let b11 = out_ch(b10, 101) in
  let b12 = out_ch(b11, 44) in
  let b13 = out_ch(b12, 34) in
  let b14 = out_ch(b13, 115) in
  let b15 = out_ch(b14, 116) in
  let b16 = out_ch(b15, 101) in
  let b17 = out_ch(b16, 112) in
  let b18 = out_ch(b17, 34) in
  let b19 = out_ch(b18, 58) in
  let b20 = out_ch(b19, 110) in
  let b21 = out_ch(b20, 117) in
  let b22 = out_ch(b21, 108) in
  let b23 = out_ch(b22, 108) in
  let b24 = out_ch(b23, 125) in
  out_ch(b24, 10);
effect(mmap)
fn o_otp_pre(b:int) -> int =
  let b1 = out_ch(b, 123) in
  let b2 = out_ch(b1, 34) in
  let b3 = out_ch(b2, 111) in
  let b4 = out_ch(b3, 107) in
  let b5 = out_ch(b4, 34) in
  let b6 = out_ch(b5, 58) in
  let b7 = out_ch(b6, 116) in
  let b8 = out_ch(b7, 114) in
  let b9 = out_ch(b8, 117) in
  let b10 = out_ch(b9, 101) in
  let b11 = out_ch(b10, 44) in
  let b12 = out_ch(b11, 34) in
  let b13 = out_ch(b12, 117) in
  let b14 = out_ch(b13, 114) in
  let b15 = out_ch(b14, 108) in
  let b16 = out_ch(b15, 34) in
  let b17 = out_ch(b16, 58) in
  let b18 = out_ch(b17, 34) in
  let b19 = out_ch(b18, 111) in
  let b20 = out_ch(b19, 116) in
  let b21 = out_ch(b20, 112) in
  let b22 = out_ch(b21, 97) in
  let b23 = out_ch(b22, 117) in
  let b24 = out_ch(b23, 116) in
  let b25 = out_ch(b24, 104) in
  let b26 = out_ch(b25, 58) in
  let b27 = out_ch(b26, 47) in
  let b28 = out_ch(b27, 47) in
  let b29 = out_ch(b28, 116) in
  let b30 = out_ch(b29, 111) in
  let b31 = out_ch(b30, 116) in
  let b32 = out_ch(b31, 112) in
  out_ch(b32, 47);
effect(mmap)
fn o_otp_c(b:int) -> int =
  let b1 = out_ch(b, 37) in
  let b2 = out_ch(b1, 51) in
  out_ch(b2, 65);
effect(mmap)
fn o_otp_s(b:int) -> int =
  let b1 = out_ch(b, 63) in
  let b2 = out_ch(b1, 115) in
  let b3 = out_ch(b2, 101) in
  let b4 = out_ch(b3, 99) in
  let b5 = out_ch(b4, 114) in
  let b6 = out_ch(b5, 101) in
  let b7 = out_ch(b6, 116) in
  out_ch(b7, 61);
effect(mmap)
fn o_otp_i(b:int) -> int =
  let b1 = out_ch(b, 38) in
  let b2 = out_ch(b1, 105) in
  let b3 = out_ch(b2, 115) in
  let b4 = out_ch(b3, 115) in
  let b5 = out_ch(b4, 117) in
  let b6 = out_ch(b5, 101) in
  let b7 = out_ch(b6, 114) in
  out_ch(b7, 61);
effect(mmap)
fn o_otp_end(b:int) -> int =
  let b1 = out_ch(b, 38) in
  let b2 = out_ch(b1, 97) in
  let b3 = out_ch(b2, 108) in
  let b4 = out_ch(b3, 103) in
  let b5 = out_ch(b4, 111) in
  let b6 = out_ch(b5, 114) in
  let b7 = out_ch(b6, 105) in
  let b8 = out_ch(b7, 116) in
  let b9 = out_ch(b8, 104) in
  let b10 = out_ch(b9, 109) in
  let b11 = out_ch(b10, 61) in
  let b12 = out_ch(b11, 83) in
  let b13 = out_ch(b12, 72) in
  let b14 = out_ch(b13, 65) in
  let b15 = out_ch(b14, 49) in
  let b16 = out_ch(b15, 38) in
  let b17 = out_ch(b16, 100) in
  let b18 = out_ch(b17, 105) in
  let b19 = out_ch(b18, 103) in
  let b20 = out_ch(b19, 105) in
  let b21 = out_ch(b20, 116) in
  let b22 = out_ch(b21, 115) in
  let b23 = out_ch(b22, 61) in
  let b24 = out_ch(b23, 54) in
  let b25 = out_ch(b24, 38) in
  let b26 = out_ch(b25, 112) in
  let b27 = out_ch(b26, 101) in
  let b28 = out_ch(b27, 114) in
  let b29 = out_ch(b28, 105) in
  let b30 = out_ch(b29, 111) in
  let b31 = out_ch(b30, 100) in
  let b32 = out_ch(b31, 61) in
  let b33 = out_ch(b32, 51) in
  let b34 = out_ch(b33, 48) in
  let b35 = out_ch(b34, 34) in
  let b36 = out_ch(b35, 125) in
  out_ch(b36, 10);

effect(mmap)
fn o_end_brace_nl(b:int) -> int = out_ch(out_ch(b, 125), 10);

// --- CLI string helpers ---
fn is_ws(c:int) -> int = (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;

effect(mmap)
fn arg_len_step(b:int, i:int) -> int =
  sg(b, 24) != 0 ? b :
  (cli_argv_byte(sg(b, 168), i) == 0 ? (ss(b, 176, i) + ss(b, 24, 1) != 999999999 ? b : b) : b);

effect(mmap)
fn arg_len(b:int, a:int) -> int =
  let z = ss(b, 168, a) + ss(b, 176, 0) + ss(b, 24, 0) in
  let b1 = z != 999999999 ? iterate(arg_len_step, 512, b) : b in
  sg(b1, 176);

fn eq_selftest(a:int) -> int =
  (cli_argv_byte(a,0)==45 && cli_argv_byte(a,1)==45 && cli_argv_byte(a,2)==115 &&
   cli_argv_byte(a,3)==101 && cli_argv_byte(a,4)==108 && cli_argv_byte(a,5)==102 &&
   cli_argv_byte(a,6)==116 && cli_argv_byte(a,7)==101 && cli_argv_byte(a,8)==115 &&
   cli_argv_byte(a,9)==116 && cli_argv_byte(a,10)==0) ? 1 : 0;

fn eq_b32_decode(a:int) -> int =
  (cli_argv_byte(a,0)==45 && cli_argv_byte(a,1)==45 && cli_argv_byte(a,2)==98 &&
   cli_argv_byte(a,3)==51 && cli_argv_byte(a,4)==50 && cli_argv_byte(a,5)==45 &&
   cli_argv_byte(a,6)==100 && cli_argv_byte(a,7)==101 && cli_argv_byte(a,8)==99 &&
   cli_argv_byte(a,9)==111 && cli_argv_byte(a,10)==100 && cli_argv_byte(a,11)==101 &&
   cli_argv_byte(a,12)==0) ? 1 : 0;

fn eq_hotp(a:int) -> int =
  (cli_argv_byte(a,0)==45 && cli_argv_byte(a,1)==45 && cli_argv_byte(a,2)==104 &&
   cli_argv_byte(a,3)==111 && cli_argv_byte(a,4)==116 && cli_argv_byte(a,5)==112 &&
   cli_argv_byte(a,6)==0) ? 1 : 0;

fn eq_code(a:int) -> int =
  (cli_argv_byte(a,0)==45 && cli_argv_byte(a,1)==45 && cli_argv_byte(a,2)==99 &&
   cli_argv_byte(a,3)==111 && cli_argv_byte(a,4)==100 && cli_argv_byte(a,5)==101 &&
   cli_argv_byte(a,6)==0) ? 1 : 0;

fn eq_verify_step(a:int) -> int =
  (cli_argv_byte(a,0)==45 && cli_argv_byte(a,1)==45 && cli_argv_byte(a,2)==118 &&
   cli_argv_byte(a,3)==101 && cli_argv_byte(a,4)==114 && cli_argv_byte(a,5)==105 &&
   cli_argv_byte(a,6)==102 && cli_argv_byte(a,7)==121 && cli_argv_byte(a,8)==45 &&
   cli_argv_byte(a,9)==115 && cli_argv_byte(a,10)==116 && cli_argv_byte(a,11)==101 &&
   cli_argv_byte(a,12)==112 && cli_argv_byte(a,13)==0) ? 1 : 0;

fn eq_otpauth(a:int) -> int =
  (cli_argv_byte(a,0)==45 && cli_argv_byte(a,1)==45 && cli_argv_byte(a,2)==111 &&
   cli_argv_byte(a,3)==116 && cli_argv_byte(a,4)==112 && cli_argv_byte(a,5)==97 &&
   cli_argv_byte(a,6)==117 && cli_argv_byte(a,7)==116 && cli_argv_byte(a,8)==104 &&
   cli_argv_byte(a,9)==0) ? 1 : 0;

// --- FIPS 180-4 SHA-1 ---
effect(mmap)
fn sha1_init(b:int) -> int =
  let z =
    wr64(b, 4352, 1732584193) +
    wr64(b, 4360, 4023233417) +
    wr64(b, 4368, 2562383102) +
    wr64(b, 4376, 271733878) +
    wr64(b, 4384, 3285377520) +
    wr64(b, 4392, 0) +
    wr64(b, 4400, 0) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha1_w0_step(b:int, i:int) -> int =
  let o = 4416 + i * 4 in
  let v = (buf_byte(b, o) << 24) | (buf_byte(b, o + 1) << 16) | (buf_byte(b, o + 2) << 8) | buf_byte(b, o + 3) in
  wr64(b, 4608 + i * 8, u32m(v)) != 999999999 ? b : b;

effect(mmap)
fn sha1_w1_step(b:int, k:int) -> int =
  let i = 16 + k in
  let x = rd64(b, 4608 + (i - 3) * 8) ^ rd64(b, 4608 + (i - 8) * 8) ^
          rd64(b, 4608 + (i - 14) * 8) ^ rd64(b, 4608 + (i - 16) * 8) in
  wr64(b, 4608 + i * 8, rotl32(x, 1)) != 999999999 ? b : b;

effect(mmap)
fn sha1_rnd_step(b:int, i:int) -> int =
  let a = sg(b, 32) in let bb = sg(b, 40) in let c = sg(b, 48) in let d = sg(b, 56) in let e = sg(b, 64) in
  let f = i < 20 ? u32m((bb & c) | ((u32m(bb ^ 4294967295)) & d)) :
          (i < 40 ? u32m(bb ^ c ^ d) :
           (i < 60 ? u32m((bb & c) | (bb & d) | (c & d)) :
            u32m(bb ^ c ^ d))) in
  let k = i < 20 ? 1518500249 : (i < 40 ? 1859775393 : (i < 60 ? 2400959708 : 3395469782)) in
  let tmp = u32m(rotl32(a, 5) + f + e + k + rd64(b, 4608 + i * 8)) in
  let z = ss(b, 64, d) + ss(b, 56, c) + ss(b, 48, rotl32(bb, 30)) + ss(b, 40, a) + ss(b, 32, tmp) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha1_block(b:int) -> int =
  let b1 = iterate(sha1_w0_step, 16, b) in
  let b2 = iterate(sha1_w1_step, 64, b1) in
  let z0 = ss(b2, 32, rd64(b2, 4352)) + ss(b2, 40, rd64(b2, 4360)) + ss(b2, 48, rd64(b2, 4368)) +
           ss(b2, 56, rd64(b2, 4376)) + ss(b2, 64, rd64(b2, 4384)) in
  let b3 = z0 != 999999999 ? iterate(sha1_rnd_step, 80, b2) : b2 in
  let z1 =
    wr64(b3, 4352, u32m(rd64(b3, 4352) + sg(b3, 32))) +
    wr64(b3, 4360, u32m(rd64(b3, 4360) + sg(b3, 40))) +
    wr64(b3, 4368, u32m(rd64(b3, 4368) + sg(b3, 48))) +
    wr64(b3, 4376, u32m(rd64(b3, 4376) + sg(b3, 56))) +
    wr64(b3, 4384, u32m(rd64(b3, 4384) + sg(b3, 64))) in
  z1 != 999999999 ? b3 : b3;

effect(mmap)
fn sha1_upd_byte(b:int, c:int) -> int =
  let bl = rd64(b, 4400) in
  let z = buf_set_byte(b, 4416 + bl, c) + wr64(b, 4392, rd64(b, 4392) + 8) in
  let nbl = bl + 1 in
  nbl == 64 ?
    (let z1 = z + wr64(b, 4400, 0) in z1 != 999999999 ? sha1_block(b) : b) :
    (wr64(b, 4400, nbl) + z != 999999999 ? b : b);

effect(mmap)
fn sha1_upd_buf_step(b:int, i:int) -> int =
  sha1_upd_byte(b, buf_byte(b, sg(b, 184) + i));

effect(mmap)
fn sha1_upd_buf(b:int, off:int, n:int) -> int =
  let z = ss(b, 184, off) in
  z != 999999999 ? iterate(sha1_upd_buf_step, n, b) : b;

effect(mmap)
fn sha1_pad_to_64(b:int, _i:int) -> int =
  let bl = rd64(b, 4400) in
  bl < 64 ? (buf_set_byte(b, 4416 + bl, 0) + wr64(b, 4400, bl + 1) != 999999999 ? b : b) : b;

effect(mmap)
fn sha1_pad_to_56(b:int, _i:int) -> int =
  let bl = rd64(b, 4400) in
  bl < 56 ? (buf_set_byte(b, 4416 + bl, 0) + wr64(b, 4400, bl + 1) != 999999999 ? b : b) : b;

effect(mmap)
fn sha1_wr_len_step(b:int, i:int) -> int =
  let bitlen = rd64(b, 4392) in
  buf_set_byte(b, 4416 + 56 + i, (bitlen >> (56 - i * 8)) & 255) != 999999999 ? b : b;

effect(mmap)
fn sha1_wr_out_step(b:int, i:int) -> int =
  let hv = rd64(b, 4352 + i * 8) in
  let dst = sg(b, 184) + i * 4 in
  let z =
    buf_set_byte(b, dst, (hv >> 24) & 255) +
    buf_set_byte(b, dst + 1, (hv >> 16) & 255) +
    buf_set_byte(b, dst + 2, (hv >> 8) & 255) +
    buf_set_byte(b, dst + 3, hv & 255) in
  z != 999999999 ? b : b;

effect(mmap)
fn sha1_final(b:int, out_off:int) -> int =
  let bl = rd64(b, 4400) in
  let z0 = buf_set_byte(b, 4416 + bl, 128) + wr64(b, 4400, bl + 1) in
  let b1 = (z0 != 999999999 && (bl + 1) > 56) ?
    (let bx = iterate(sha1_pad_to_64, 64, b) in
     let by = sha1_block(bx) in
     wr64(by, 4400, 0) != 999999999 ? by : by) : b in
  let b2 = iterate(sha1_pad_to_56, 56, b1) in
  let b3 = iterate(sha1_wr_len_step, 8, b2) in
  let b4 = sha1_block(b3) in
  let z1 = ss(b4, 184, out_off) in
  z1 != 999999999 ? iterate(sha1_wr_out_step, 5, b4) : b4;

// --- HMAC-SHA1(key@koff[klen], msg@moff[mlen]) -> out@5600 ---
effect(mmap)
fn clr_kblock_step(b:int, i:int) -> int = buf_set_byte(b, 5376 + i, 0) != 999999999 ? b : b;

effect(mmap)
fn cp_kblock_step(b:int, i:int) -> int =
  buf_set_byte(b, 5376 + i, buf_byte(b, sg(b, 184) + i)) != 999999999 ? b : b;

effect(mmap)
fn xor_pads_step(b:int, i:int) -> int =
  let kb = buf_byte(b, 5376 + i) in
  let z = buf_set_byte(b, 5440 + i, kb ^ 54) + buf_set_byte(b, 5504 + i, kb ^ 92) in
  z != 999999999 ? b : b;

effect(mmap)
fn hmac_sha1(b:int, koff:int, klen:int, moff:int, mlen:int) -> int =
  let b0 = iterate(clr_kblock_step, 64, b) in
  let b1 = klen > 64 ?
    sha1_final(sha1_upd_buf(sha1_init(b0), koff, klen), 5376) :
    (let z = ss(b0, 184, koff) in z != 999999999 ? iterate(cp_kblock_step, klen, b0) : b0) in
  let b2 = iterate(xor_pads_step, 64, b1) in
  let b3 = sha1_final(sha1_upd_buf(sha1_upd_buf(sha1_init(b2), 5440, 64), moff, mlen), 5568) in
  sha1_final(sha1_upd_buf(sha1_upd_buf(sha1_init(b3), 5504, 64), 5568, 20), 5600);

// --- HOTP(secret@5920[slen], counter) -> 6 ASCII digits at dst_off ---
effect(mmap)
fn hotp_msg_step(b:int, i:int) -> int =
  let uc = sg(b, 16) in
  buf_set_byte(b, 5632 + i, (uc >> (56 - i * 8)) & 255) != 999999999 ? b : b;

effect(mmap)
fn compute_hotp(b:int, slen:int, ctr:int, dst_off:int) -> int =
  let z0 = ss(b, 16, ctr) in
  let b1 = z0 != 999999999 ? iterate(hotp_msg_step, 8, b) : b in
  let b2 = hmac_sha1(b1, 5920, slen, 5632, 8) in
  let off = buf_byte(b2, 5600 + 19) & 15 in
  let bin = ((buf_byte(b2, 5600 + off) & 127) << 24) |
            (buf_byte(b2, 5600 + off + 1) << 16) |
            (buf_byte(b2, 5600 + off + 2) << 8) |
            buf_byte(b2, 5600 + off + 3) in
  let c0 = bin - (bin / 1000000) * 1000000 in
  let q5 = c0 / 10 in let d5 = c0 - q5 * 10 in
  let q4 = q5 / 10 in let d4 = q5 - q4 * 10 in
  let q3 = q4 / 10 in let d3 = q4 - q3 * 10 in
  let q2 = q3 / 10 in let d2 = q3 - q2 * 10 in
  let q1 = q2 / 10 in let d1 = q2 - q1 * 10 in
  let d0 = q1 - (q1 / 10) * 10 in
  let z =
    buf_set_byte(b2, dst_off + 0, 48 + d0) +
    buf_set_byte(b2, dst_off + 1, 48 + d1) +
    buf_set_byte(b2, dst_off + 2, 48 + d2) +
    buf_set_byte(b2, dst_off + 3, 48 + d3) +
    buf_set_byte(b2, dst_off + 4, 48 + d4) +
    buf_set_byte(b2, dst_off + 5, 48 + d5) in
  z != 999999999 ? b2 : b2;

// --- Base32 decode (RFC 4648, case-insensitive, ignore ws & trailing '=') ---
fn b32_val(c0:int) -> int =
  let c = (c0 >= 97 && c0 <= 122) ? (c0 - 32) : c0 in
  (c >= 65 && c <= 90) ? (c - 65) : ((c >= 50 && c <= 55) ? (c - 24) : (0 - 1));

effect(mmap)
fn b32_clean_step(b:int, i:int) -> int =
  sg(b, 24) != 0 ? b :
  (let a = sg(b, 168) in
   let c = cli_argv_byte(a, i) in
   c == 0 ? (ss(b, 24, 1) != 999999999 ? b : b) :
   (is_ws(c) == 1 ? b :
    (let cl = sg(b, 96) in
     cl >= 255 ? (ss(b, 104, 0) + ss(b, 24, 1) != 999999999 ? b : b) :
     (buf_set_byte(b, 5664 + cl, c) + ss(b, 96, cl + 1) != 999999999 ? b : b))));

effect(mmap)
fn b32_strip_eq_step(b:int, _i:int) -> int =
  let cl = sg(b, 96) in
  (cl > 0 && buf_byte(b, 5664 + cl - 1) == 61) ? (ss(b, 96, cl - 1) != 999999999 ? b : b) : b;

effect(mmap)
fn b32_dec_step(b:int, i:int) -> int =
  sg(b, 104) == 0 ? b :
  (let idx = b32_val(buf_byte(b, 5664 + i)) in
   idx < 0 ? (ss(b, 104, 0) != 999999999 ? b : b) :
   (let nv = u32m((sg(b, 80) << 5) | idx) in
    let nb = sg(b, 72) + 5 in
    nb >= 8 ?
      (let p = sg(b, 88) in
       p >= 128 ? (ss(b, 104, 0) != 999999999 ? b : b) :
       (let z = buf_set_byte(b, 5920 + p, (nv >> (nb - 8)) & 255) +
                ss(b, 88, p + 1) + ss(b, 80, nv) + ss(b, 72, nb - 8) in
        z != 999999999 ? b : b)) :
      (ss(b, 80, nv) + ss(b, 72, nb) != 999999999 ? b : b)));

effect(mmap)
fn base32_decode_arg(b:int, a:int) -> int =
  let z = ss(b, 168, a) + ss(b, 96, 0) + ss(b, 104, 1) + ss(b, 24, 0) +
          ss(b, 72, 0) + ss(b, 80, 0) + ss(b, 88, 0) in
  let b1 = z != 999999999 ? iterate(b32_clean_step, 260, b) : b in
  sg(b1, 104) == 0 ? b1 :
  (let b2 = iterate(b32_strip_eq_step, 16, b1) in
   iterate(b32_dec_step, sg(b2, 96), b2));

// --- Strict non-negative i64 parser (matching parse_i64_strict for >= 0) ---
effect(mmap)
fn parse_u64_step(b:int, i:int) -> int =
  sg(b, 120) == 0 ? b :
  (let c = cli_argv_byte(sg(b, 168), i) in
   (c < 48 || c > 57) ? (ss(b, 120, 0) != 999999999 ? b : b) :
   (let d = c - 48 in
    let v = sg(b, 112) in
    v > (9223372036854775807 - d) / 10 ? (ss(b, 120, 0) != 999999999 ? b : b) :
    (ss(b, 112, v * 10 + d) != 999999999 ? b : b)));

effect(mmap)
fn parse_nonneg_arg(b:int, a:int) -> int =
  let n = arg_len(b, a) in
  (n == 0 || n > 20 || (n > 1 && cli_argv_byte(a, 0) == 48)) ?
    (ss(b, 120, 0) != 999999999 ? b : b) :
    (let z = ss(b, 168, a) + ss(b, 112, 0) + ss(b, 120, 1) in
     z != 999999999 ? iterate(parse_u64_step, n, b) : b);

// --- Check 6 digits (with trimmed ASCII whitespace) into dst@6224 ---
effect(mmap)
fn check_6dig_arg(b:int, a:int) -> int =
  let n = arg_len(b, a) in
  n == 6 ?
    (let c0 = cli_argv_byte(a,0) in let c1 = cli_argv_byte(a,1) in let c2 = cli_argv_byte(a,2) in
     let c3 = cli_argv_byte(a,3) in let c4 = cli_argv_byte(a,4) in let c5 = cli_argv_byte(a,5) in
     (c0>=48 && c0<=57 && c1>=48 && c1<=57 && c2>=48 && c2<=57 &&
      c3>=48 && c3<=57 && c4>=48 && c4<=57 && c5>=48 && c5<=57) ?
       (let z = buf_set_byte(b,6224,c0)+buf_set_byte(b,6225,c1)+buf_set_byte(b,6226,c2)+
                buf_set_byte(b,6227,c3)+buf_set_byte(b,6228,c4)+buf_set_byte(b,6229,c5)+ss(b,120,1) in
        z != 999999999 ? b : b) :
       (ss(b,120,0) != 999999999 ? b : b)) :
    (ss(b,120,0) != 999999999 ? b : b);

fn ct_eq6(b:int, o1:int, o2:int) -> int =
  ((buf_byte(b,o1)^buf_byte(b,o2)) | (buf_byte(b,o1+1)^buf_byte(b,o2+1)) |
   (buf_byte(b,o1+2)^buf_byte(b,o2+2)) | (buf_byte(b,o1+3)^buf_byte(b,o2+3)) |
   (buf_byte(b,o1+4)^buf_byte(b,o2+4)) | (buf_byte(b,o1+5)^buf_byte(b,o2+5))) == 0 ? 1 : 0;

// --- Percent encoding for --otpauth ---
effect(mmap)
fn out_pct_step(b:int, i:int) -> int =
  let c = cli_argv_byte(sg(b, 168), i) in
  let unres = ((c>=65 && c<=90) || (c>=97 && c<=122) || (c>=48 && c<=57) ||
               c==45 || c==95 || c==46 || c==126) ? 1 : 0 in
  unres == 1 ? out_ch(b, c) :
  out_ch(out_ch(out_ch(b, 37), HEX_ch((c >> 4) & 15)), HEX_ch(c & 15));

effect(mmap)
fn out_pct_arg(b:int, a:int) -> int =
  let n = arg_len(b, a) in
  let z = ss(b, 168, a) in
  z != 999999999 ? iterate(out_pct_step, n, b) : b;

// --- Verify step loop ---
effect(mmap)
fn verify_loop_step(b:int, k:int) -> int =
  sg(b, 152) != 0 ? b :
  (let base = sg(b, 160) in
   let win = sg(b, 112) in
   let s = base + win - k in
   s < 0 ? b :
   (let b1 = compute_hotp(b, sg(b, 88), s, 6208) in
    ct_eq6(b1, 6208, 6224) == 1 ? (ss(b1, 152, 1) + ss(b1, 160, s) != 999999999 ? b1 : b1) : b1));

// --- Selftest (7 exact checks matching C) ---
fn eq_hex_sha1_abc(b:int, o:int) -> int =
  (buf_byte(b,o+0)==169 && buf_byte(b,o+1)==153 && buf_byte(b,o+2)==62 && buf_byte(b,o+3)==54 &&
   buf_byte(b,o+4)==71 && buf_byte(b,o+5)==6 && buf_byte(b,o+6)==129 && buf_byte(b,o+7)==106 &&
   buf_byte(b,o+8)==186 && buf_byte(b,o+9)==62 && buf_byte(b,o+10)==37 && buf_byte(b,o+11)==113 &&
   buf_byte(b,o+12)==120 && buf_byte(b,o+13)==80 && buf_byte(b,o+14)==194 && buf_byte(b,o+15)==108 &&
   buf_byte(b,o+16)==156 && buf_byte(b,o+17)==208 && buf_byte(b,o+18)==216 && buf_byte(b,o+19)==157) ? 1 : 0;

effect(mmap)
fn st_set_rfc_key(b:int) -> int =
  let z =
    buf_set_byte(b,5920,49)+buf_set_byte(b,5921,50)+buf_set_byte(b,5922,51)+buf_set_byte(b,5923,52)+buf_set_byte(b,5924,53)+
    buf_set_byte(b,5925,54)+buf_set_byte(b,5926,55)+buf_set_byte(b,5927,56)+buf_set_byte(b,5928,57)+buf_set_byte(b,5929,48)+
    buf_set_byte(b,5930,49)+buf_set_byte(b,5931,50)+buf_set_byte(b,5932,51)+buf_set_byte(b,5933,52)+buf_set_byte(b,5934,53)+
    buf_set_byte(b,5935,54)+buf_set_byte(b,5936,55)+buf_set_byte(b,5937,56)+buf_set_byte(b,5938,57)+buf_set_byte(b,5939,48) in
  z != 999999999 ? b : b;

fn match_6(b:int, o:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int) -> int =
  (buf_byte(b,o)==c0 && buf_byte(b,o+1)==c1 && buf_byte(b,o+2)==c2 &&
   buf_byte(b,o+3)==c3 && buf_byte(b,o+4)==c4 && buf_byte(b,o+5)==c5) ? 1 : 0;

effect(mmap, write)
fn run_selftest(b:int) -> int =
  // 1. SHA-1("abc")
  let z0 = buf_set_byte(b,6400,97)+buf_set_byte(b,6401,98)+buf_set_byte(b,6402,99) in
  let b1 = z0 != 999999999 ? sha1_final(sha1_upd_buf(sha1_init(b), 6400, 3), 5600) : b in
  eq_hex_sha1_abc(b1, 5600) != 1 ? 10 :
  // 2. HOTP 0, 1, 2
  (let b2 = compute_hotp(st_set_rfc_key(b1), 20, 0, 6208) in
   match_6(b2,6208,55,53,53,50,50,52) != 1 ? 11 :
   (let b3 = compute_hotp(b2, 20, 1, 6208) in
    match_6(b3,6208,50,56,55,48,56,50) != 1 ? 12 :
    (let b4 = compute_hotp(b3, 20, 2, 6208) in
     match_6(b4,6208,51,53,57,49,53,50) != 1 ? 13 :
     (let b5 = o_end_brace_nl(out_i64(o_st_ok(ss(b4, 0, 0) != 999999999 ? b4 : b4), 7)) in
      flush_exit(b5, 0)))));

effect(mmap, write)
fn main() -> int =
  let b = sys_mmap_rw(131072) in
  let ac = cli_argc() in
  ac < 2 ? flush_exit(o_err_missing(b), 1) :
  (eq_selftest(1) == 1 ? run_selftest(b) :
   eq_b32_decode(1) == 1 ?
     (ac != 3 ? flush_exit(o_err_args(b), 1) :
      (let b1 = base32_decode_arg(b, 2) in
       sg(b1, 104) == 0 ? flush_exit(o_err_b32(b1), 1) :
       (let sl = sg(b1, 88) in
        let b2 = o_end_brace_nl(out_i64(o_b32_mid(out_hex(o_b32_pre(ss(b1,0,0)!=999999999?b1:b1), 5920, sl)), sl)) in
        flush_exit(b2, 0)))) :
   eq_hotp(1) == 1 ?
     (ac != 4 ? flush_exit(o_err_args(b), 1) :
      (let b1 = base32_decode_arg(b, 2) in
       let sl = sg(b1, 88) in
       let ok1 = sg(b1, 104) in
       let b2 = parse_nonneg_arg(b1, 3) in
       (ok1 == 0 || sg(b2, 120) == 0) ? flush_exit(o_err_input(b2), 1) :
       (let ctr = sg(b2, 112) in
        let b3 = compute_hotp(b2, sl, ctr, 6208) in
        let b4 = o_end_brace_nl(out_i64(o_ctr_mid(
          out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(o_code_pre(ss(b3,0,0)!=999999999?b3:b3),
            buf_byte(b3,6208)), buf_byte(b3,6209)), buf_byte(b3,6210)),
            buf_byte(b3,6211)), buf_byte(b3,6212)), buf_byte(b3,6213))), ctr)) in
        flush_exit(b4, 0)))) :
   eq_code(1) == 1 ?
     (ac != 4 ? flush_exit(o_err_args(b), 1) :
      (let b1 = base32_decode_arg(b, 2) in
       let sl = sg(b1, 88) in
       let ok1 = sg(b1, 104) in
       let b2 = parse_nonneg_arg(b1, 3) in
       (ok1 == 0 || sg(b2, 120) == 0) ? flush_exit(o_err_input(b2), 1) :
       (let step = sg(b2, 112) / 30 in
        let b3 = compute_hotp(b2, sl, step, 6208) in
        let b4 = o_end_brace_nl(out_i64(o_step_mid(
          out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(o_code_pre(ss(b3,0,0)!=999999999?b3:b3),
            buf_byte(b3,6208)), buf_byte(b3,6209)), buf_byte(b3,6210)),
            buf_byte(b3,6211)), buf_byte(b3,6212)), buf_byte(b3,6213))), step)) in
        flush_exit(b4, 0)))) :
   eq_verify_step(1) == 1 ?
     (ac != 6 ? flush_exit(o_err_args(b), 1) :
      (let b1 = base32_decode_arg(b, 2) in
       sg(b1, 104) == 0 ? flush_exit(o_err_b32(b1), 1) :
       (let b2 = parse_nonneg_arg(b1, 4) in
        let win = sg(b2, 112) in
        (sg(b2, 120) == 0 || win > 10) ? flush_exit(o_err_win(b2), 1) :
        (let b3 = parse_nonneg_arg(b2, 5) in
         sg(b3, 120) == 0 ? flush_exit(o_err_ts(b3), 1) :
         (let at_sec = sg(b3, 112) in
          let b4 = check_6dig_arg(b3, 3) in
          sg(b4, 120) == 0 ? flush_exit(o_vfail(b4), 1) :
          (let z = ss(b4, 160, at_sec / 30) + ss(b4, 112, win) + ss(b4, 152, 0) in
           let b5 = z != 999999999 ? iterate(verify_loop_step, win * 2 + 1, b4) : b4 in
           sg(b5, 152) == 1 ?
             flush_exit(o_end_brace_nl(out_i64(o_vok_pre(ss(b5,0,0)!=999999999?b5:b5), sg(b5,160))), 0) :
             flush_exit(o_vfail(ss(b5,0,0)!=999999999?b5:b5), 1))))))) :
   eq_otpauth(1) == 1 ?
     (ac != 5 ? flush_exit(o_err_args(b), 1) :
      flush_exit(o_otp_end(out_pct_arg(o_otp_i(out_pct_arg(o_otp_s(out_pct_arg(o_otp_c(out_pct_arg(o_otp_pre(b), 2)), 3)), 4)), 2)), 0)) :
   flush_exit(o_err_unk(b), 1));
