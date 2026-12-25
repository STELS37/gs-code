// Canonical GS Standard Library: std/chacha20 (ABI v1)
// RFC 8439 ChaCha20 block + stream cipher scalar contracts + full byte-stream engine.
// 20 rounds, 256-bit key, 96-bit nonce, zero heap, zero libc.
//
// Region ABI (>= 512 i32 words):
//   s[0..15]   : initial 16x u32 state matrix (stored as i32 bit pattern)
//   s[16..31]  : working 16x u32 state matrix
//   s[32..95]  : 64-byte keystream block output (little-endian bytes 0..255)
//   s[192]     : ok (1=success, 0=error)
//   s[193]     : err (0=ok, 1=bad_len/bounds, 2=bad_byte, 3=bad_region)
//   s[194]     : out_len (64 for block_run, msg_len for xor_run)
//   s[256..]   : caller-owned key (32B), nonce (12B), input, output buffers
import std/bits

fn std_chacha20_key_len() -> int = 32;
fn std_chacha20_nonce_len() -> int = 12;
fn std_chacha20_block_len() -> int = 64;
fn std_chacha20_rounds() -> int = 20;
fn std_chacha20_const0() -> int = 1634760805; // "expa" (0x61707865)
fn std_chacha20_const1() -> int = 857760878;  // "nd 3" (0x3320646e)
fn std_chacha20_const2() -> int = 2036477234; // "2-by" (0x79622d32)
fn std_chacha20_const3() -> int = 1797285236; // "te k" (0x6b206574)

fn std_chacha20_params_ok(key_len:int, nonce_len:int, counter:int) -> int =
  (key_len == 32 && nonce_len == 12 && counter >= 0) ? 1 : 0;

fn std_chacha20_blocks_needed(msg_len:int) -> int =
  msg_len > 0 ? ((msg_len + 63) / 64) : 0;

// ---- Byte-stream RFC 8439 ChaCha20 engine ----

fn std_cc20_u32(x:int) -> int = x & 4294967295;

fn std_cc20_i32(x:int) -> int =
  let v = x & 4294967295 in
  v >= 2147483648 ? v - 4294967296 : v;

fn std_cc20_rotl(x:int, n:int) -> int =
  let v = x & 4294967295 in
  ((v << n) | (v >> (32 - n))) & 4294967295;

fn std_cc20_fail(s:ints, err:int) -> ints =
  ints_set(ints_set(ints_set(s, 192, 0), 193, err), 194, 0);

fn std_cc20_check_byte(s:ints, i:int, off:int) -> ints =
  ints_get(s, 193, 0) != 0 ? s :
  let b = ints_get(s, off + i, -1) in
  (b >= 0 && b <= 255) ? s : std_cc20_fail(s, 2);

fn std_cc20_load_le32(s:ints, off:int) -> int =
  let b0 = ints_get(s, off, 0) & 255 in
  let b1 = ints_get(s, off + 1, 0) & 255 in
  let b2 = ints_get(s, off + 2, 0) & 255 in
  let b3 = ints_get(s, off + 3, 0) & 255 in
  b0 | (b1 << 8) | (b2 << 16) | (b3 << 24);

fn std_cc20_store_le32(s:ints, dst:int, v:int) -> ints =
  let u = v & 4294967295 in
  let s0 = ints_set(s, dst, u & 255) in
  let s1 = ints_set(s0, dst + 1, (u >> 8) & 255) in
  let s2 = ints_set(s1, dst + 2, (u >> 16) & 255) in
  ints_set(s2, dst + 3, (u >> 24) & 255);

fn std_cc20_qr(s:ints, ai:int, bi:int, ci:int, di:int) -> ints =
  let a0 = ints_get(s, 16 + ai, 0) & 4294967295 in
  let b0 = ints_get(s, 16 + bi, 0) & 4294967295 in
  let c0 = ints_get(s, 16 + ci, 0) & 4294967295 in
  let d0 = ints_get(s, 16 + di, 0) & 4294967295 in
  let a1 = (a0 + b0) & 4294967295 in
  let d1 = std_cc20_rotl(d0 ^ a1, 16) in
  let c1 = (c0 + d1) & 4294967295 in
  let b1 = std_cc20_rotl(b0 ^ c1, 12) in
  let a2 = (a1 + b1) & 4294967295 in
  let d2 = std_cc20_rotl(d1 ^ a2, 8) in
  let c2 = (c1 + d2) & 4294967295 in
  let b2 = std_cc20_rotl(b1 ^ c2, 7) in
  let s0 = ints_set(s, 16 + ai, std_cc20_i32(a2)) in
  let s1 = ints_set(s0, 16 + bi, std_cc20_i32(b2)) in
  let s2 = ints_set(s1, 16 + ci, std_cc20_i32(c2)) in
  ints_set(s2, 16 + di, std_cc20_i32(d2));

fn std_cc20_double_round(s:ints, r:int) -> ints =
  let s0 = std_cc20_qr(s, 0, 4, 8, 12) in
  let s1 = std_cc20_qr(s0, 1, 5, 9, 13) in
  let s2 = std_cc20_qr(s1, 2, 6, 10, 14) in
  let s3 = std_cc20_qr(s2, 3, 7, 11, 15) in
  let s4 = std_cc20_qr(s3, 0, 5, 10, 15) in
  let s5 = std_cc20_qr(s4, 1, 6, 11, 12) in
  let s6 = std_cc20_qr(s5, 2, 7, 8, 13) in
  std_cc20_qr(s6, 3, 4, 9, 14);

fn std_cc20_load_key_word(s:ints, i:int, key_off:int) -> ints =
  let w = std_cc20_load_le32(s, key_off + i * 4) in
  let iw = std_cc20_i32(w) in
  ints_set(ints_set(s, 4 + i, iw), 20 + i, iw);

fn std_cc20_load_nonce_word(s:ints, i:int, nonce_off:int) -> ints =
  let w = std_cc20_load_le32(s, nonce_off + i * 4) in
  let iw = std_cc20_i32(w) in
  ints_set(ints_set(s, 13 + i, iw), 29 + i, iw);

fn std_cc20_finish_word(s:ints, i:int) -> ints =
  let a = ints_get(s, 16 + i, 0) & 4294967295 in
  let b = ints_get(s, i, 0) & 4294967295 in
  std_cc20_store_le32(s, 32 + i * 4, (a + b) & 4294967295);

fn std_cc20_block_core(s:ints, key_off:int, counter:int, nonce_off:int) -> ints =
  let s0 = ints_set(ints_set(s, 0, std_cc20_i32(1634760805)), 16, std_cc20_i32(1634760805)) in
  let s1 = ints_set(ints_set(s0, 1, std_cc20_i32(857760878)), 17, std_cc20_i32(857760878)) in
  let s2 = ints_set(ints_set(s1, 2, std_cc20_i32(2036477234)), 18, std_cc20_i32(2036477234)) in
  let s3 = ints_set(ints_set(s2, 3, std_cc20_i32(1797285236)), 19, std_cc20_i32(1797285236)) in
  let s4 = iterate(std_cc20_load_key_word, 8, s3, key_off) in
  let ctr = std_cc20_i32(counter) in
  let s5 = ints_set(ints_set(s4, 12, ctr), 28, ctr) in
  let s6 = iterate(std_cc20_load_nonce_word, 3, s5, nonce_off) in
  let s7 = iterate(std_cc20_double_round, 10, s6) in
  let s8 = iterate(std_cc20_finish_word, 16, s7) in
  ints_set(ints_set(ints_set(s8, 192, 1), 193, 0), 194, 64);

// RFC 8439 §2.3: Compute 64-byte ChaCha20 keystream block into s[32..95].
fn std_chacha20_block_run(s:ints, key_off:int, key_len:int, counter:int, nonce_off:int, nonce_len:int) -> ints =
  ints_len(s) < 512 ? std_cc20_fail(s, 3) :
  std_chacha20_params_ok(key_len, nonce_len, counter) == 0 ? std_cc20_fail(s, 1) :
  (key_off < 256 || key_off + 32 > ints_len(s)) ? std_cc20_fail(s, 1) :
  (nonce_off < 256 || nonce_off + 12 > ints_len(s)) ? std_cc20_fail(s, 1) :
  let s0 = ints_set(s, 193, 0) in
  let s1 = iterate(std_cc20_check_byte, 32, s0, key_off) in
  ints_get(s1, 193, 0) != 0 ? s1 :
  let s2 = iterate(std_cc20_check_byte, 12, s1, nonce_off) in
  ints_get(s2, 193, 0) != 0 ? s2 :
  std_cc20_block_core(s2, key_off, counter, nonce_off);

fn std_cc20_xor_byte(s:ints, i:int, in_base:int, out_base:int) -> ints =
  let p = ints_get(s, in_base + i, 0) & 255 in
  let k = ints_get(s, 32 + i, 0) & 255 in
  ints_set(s, out_base + i, p ^ k);

fn std_cc20_xor_block(s:ints, b:int, key_off:int, counter:int, nonce_off:int, in_off:int, msg_len:int, out_off:int) -> ints =
  let s0 = std_cc20_block_core(s, key_off, counter + b, nonce_off) in
  let base = b * 64 in
  let rem = msg_len - base in
  let take = rem < 64 ? rem : 64 in
  iterate(std_cc20_xor_byte, take, s0, in_off + base, out_off + base);

// RFC 8439 §2.4: Encrypt/decrypt msg_len bytes from s[in_off..] to s[out_off..].
fn std_chacha20_xor_run(s:ints, key_off:int, key_len:int, counter:int, nonce_off:int, nonce_len:int, in_off:int, msg_len:int, out_off:int) -> ints =
  ints_len(s) < 512 ? std_cc20_fail(s, 3) :
  std_chacha20_params_ok(key_len, nonce_len, counter) == 0 ? std_cc20_fail(s, 1) :
  msg_len < 0 ? std_cc20_fail(s, 1) :
  (key_off < 256 || key_off + 32 > ints_len(s)) ? std_cc20_fail(s, 1) :
  (nonce_off < 256 || nonce_off + 12 > ints_len(s)) ? std_cc20_fail(s, 1) :
  (in_off < 256 || in_off + msg_len > ints_len(s)) ? std_cc20_fail(s, 1) :
  (out_off < 256 || out_off + msg_len > ints_len(s)) ? std_cc20_fail(s, 1) :
  let s0 = ints_set(s, 193, 0) in
  let s1 = iterate(std_cc20_check_byte, 32, s0, key_off) in
  ints_get(s1, 193, 0) != 0 ? s1 :
  let s2 = iterate(std_cc20_check_byte, 12, s1, nonce_off) in
  ints_get(s2, 193, 0) != 0 ? s2 :
  let s3 = iterate(std_cc20_check_byte, msg_len, s2, in_off) in
  ints_get(s3, 193, 0) != 0 ? s3 :
  msg_len == 0 ? ints_set(ints_set(ints_set(s3, 192, 1), 193, 0), 194, 0) :
  let nblocks = (msg_len + 63) / 64 in
  let s4 = iterate(std_cc20_xor_block, nblocks, s3, key_off, counter, nonce_off, in_off, msg_len, out_off) in
  ints_set(ints_set(ints_set(s4, 192, 1), 193, 0), 194, msg_len);

fn std_cc20_zero_at(s:ints, i:int, dst:int) -> ints =
  dst + i >= 0 ? ints_set(s, dst + i, 0) : s;

fn std_cc20_copy_at(s:ints, i:int, src:int, dst:int) -> ints =
  dst + i >= 0 ? ints_set(s, dst + i, ints_get(s, src + i, 0)) : s;
