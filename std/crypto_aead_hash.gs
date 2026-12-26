// Consolidated pure-GS domain module: std/crypto_aead_hash.gs
// Members: std/aes-gcm.gs, std/chacha20.gs, std/chacha20_poly1305.gs, std/sha1.gs, std/sha512.gs, std/siphash24.gs

// === begin std/aes-gcm.gs ===
// Canonical GS Standard Library: std/aes-gcm (ABI v1)
// Scalar contract facade matching src/selfhost/aes-gcm.gs (no duplicated engine).
import std/hdr_status
import std/sha256

fn std_gcm_header_words() -> int = 104;
fn std_gcm_tag_bytes() -> int = 16;
fn std_gcm_key_schedule_words() -> int = 60;

fn std_gcm_sealed_bytes(plaintext_bytes:int) -> int =
  std_max(0, plaintext_bytes) + std_gcm_tag_bytes();
// === end std/aes-gcm.gs ===

// === begin std/chacha20.gs ===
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
// === end std/chacha20.gs ===

// === begin std/chacha20_poly1305.gs ===
// Canonical GS Standard Library: std/chacha20_poly1305 (ABI v1)
// RFC 8439 Section 2.8 AEAD_CHACHA20_POLY1305 composing std/chacha20 + std/poly1305.
import std/chacha20
import std/poly1305

fn std_aead_pad16(n:int) -> int =
  let r = (n % 16) in
  r == 0 ? 0 : (16 - r);

fn std_aead_mac_data_len(aad_len:int, ct_len:int) -> int =
  (aad_len >= 0 && ct_len >= 0) ?
    (aad_len + std_aead_pad16(aad_len) + ct_len + std_aead_pad16(ct_len) + 16) : -1;
// === end std/chacha20_poly1305.gs ===

// === begin std/sha1.gs ===
// Canonical GS Standard Library: std/sha1 (ABI v1)
// FIPS 180-4 SHA-1 multi-block byte-stream digest engine.
// Zero heap, zero libc, explicit modular u32 arithmetic.
//
// Region ABI (>= 128 i32 words; caller message placed at msg_off >= 128):
//   s[0..4]      : chaining value H[0..4] (unsigned u32 stored as i32 bit pattern)
//   s[5..9]      : working state a..e
//   s[16..31]    : rolling 16-word message schedule W[0..15]
//   s[32..51]    : output digest bytes (20 bytes, 0..255, big-endian)
//   s[64..127]   : 64-byte padding scratch block
//   s[128..]     : caller-owned input message buffer (never clobbered)

import std/chacha20
import std/sha256
fn std_sha1_rounds() -> int = 80;

fn std_sha1_rotl(x:int, n:int) -> int =
  u32_or(u32_shl(x, n), u32_shr(x, 32 - n));

fn std_sha1_not(x:int) -> int =
  u32_xor(x, 4294967295);

fn std_sha1_zero_pad_step(s:ints, i:int) -> ints =
  ints_set(s, 64 + i, 0);

fn std_sha1_init_iv(s:ints) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(s, 0, std_sha256_i32(1732584193)),
          1, std_sha256_i32(4023233417)),
        2, std_sha256_i32(2562383102)),
      3, std_sha256_i32(271733878)),
    4, std_sha256_i32(3285377520));

fn std_sha1_load_word(s:ints, i:int, blk_off:int) -> ints =
  let p = blk_off + i * 4 in
  let b0 = u32_and(ints_get(s, p, 0), 255) in
  let b1 = u32_and(ints_get(s, p + 1, 0), 255) in
  let b2 = u32_and(ints_get(s, p + 2, 0), 255) in
  let b3 = u32_and(ints_get(s, p + 3, 0), 255) in
  let w = u32_or(u32_or(u32_shl(b0, 24), u32_shl(b1, 16)), u32_or(u32_shl(b2, 8), b3)) in
  ints_set(s, 16 + i, std_sha256_i32(w));

fn std_sha1_begin_work(s:ints, i:int) -> ints =
  ints_set(s, 5 + i, std_sha256_i32(std_sha256_get(s, i)));

fn std_sha1_round(s:ints, i:int) -> ints =
  let a = std_sha256_get(s, 5) in
  let b = std_sha256_get(s, 6) in
  let c = std_sha256_get(s, 7) in
  let d = std_sha256_get(s, 8) in
  let e = std_sha256_get(s, 9) in
  let j = u32_and(i, 15) in
  let w = i < 16 ? std_sha256_get(s, 16 + j) :
    std_sha1_rotl(
      u32_xor(
        u32_xor(std_sha256_get(s, 16 + u32_and(i - 3, 15)), std_sha256_get(s, 16 + u32_and(i - 8, 15))),
        u32_xor(std_sha256_get(s, 16 + u32_and(i - 14, 15)), std_sha256_get(s, 16 + j))),
      1) in
  let f = i < 20 ? u32_or(u32_and(b, c), u32_and(std_sha1_not(b), d)) :
          (i < 40 ? u32_xor(u32_xor(b, c), d) :
          (i < 60 ? u32_or(u32_or(u32_and(b, c), u32_and(b, d)), u32_and(c, d)) :
                    u32_xor(u32_xor(b, c), d))) in
  let k = i < 20 ? 1518500249 :
          (i < 40 ? 1859775393 :
          (i < 60 ? 2400959708 : 3395469782)) in
  let temp = u32_add(u32_add(u32_add(std_sha1_rotl(a, 5), f), u32_add(e, k)), w) in
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(s, 16 + j, std_sha256_i32(w)),
            5, std_sha256_i32(temp)),
          6, std_sha256_i32(a)),
        7, std_sha256_i32(std_sha1_rotl(b, 30))),
      8, std_sha256_i32(c)),
    9, std_sha256_i32(d));

fn std_sha1_accum(s:ints, i:int) -> ints =
  ints_set(s, i, std_sha256_i32(u32_add(std_sha256_get(s, i), std_sha256_get(s, 5 + i))));

fn std_sha1_compress_block(s:ints, blk_off:int) -> ints =
  let s0 = iterate(std_sha1_load_word, 16, s, blk_off) in
  let s1 = iterate(std_sha1_begin_work, 5, s0) in
  let s2 = iterate(std_sha1_round, 80, s1) in
  iterate(std_sha1_accum, 5, s2);

fn std_sha1_compress_step(s:ints, blk_idx:int, msg_off:int) -> ints =
  std_sha1_compress_block(s, msg_off + blk_idx * 64);

fn std_sha1_store_word(s:ints, i:int) -> ints =
  let w = std_sha256_get(s, i) in
  let p = 32 + i * 4 in
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, p, u32_and(u32_shr(w, 24), 255)),
        p + 1, u32_and(u32_shr(w, 16), 255)),
      p + 2, u32_and(u32_shr(w, 8), 255)),
    p + 3, u32_and(w, 255));

fn std_sha1_write_bitlen(s:ints, msg_len:int) -> ints =
  let bit_hi = u32(msg_len / 536870912) in
  let bit_lo = u32(msg_len * 8) in
  let s0 = ints_set(s, 120, u32_and(u32_shr(bit_hi, 24), 255)) in
  let s1 = ints_set(s0, 121, u32_and(u32_shr(bit_hi, 16), 255)) in
  let s2 = ints_set(s1, 122, u32_and(u32_shr(bit_hi, 8), 255)) in
  let s3 = ints_set(s2, 123, u32_and(bit_hi, 255)) in
  let s4 = ints_set(s3, 124, u32_and(u32_shr(bit_lo, 24), 255)) in
  let s5 = ints_set(s4, 125, u32_and(u32_shr(bit_lo, 16), 255)) in
  let s6 = ints_set(s5, 126, u32_and(u32_shr(bit_lo, 8), 255)) in
  ints_set(s6, 127, u32_and(bit_lo, 255));

// Computes FIPS 180-4 SHA-1 of s[msg_off..msg_off+msg_len-1] (msg_off >= 128, msg_len >= 0).
// Writes 20-byte big-endian digest to s[32..51].
fn std_sha1_run(s:ints, msg_off:int, msg_len:int) -> ints =
  let safe_len = msg_len < 0 ? 0 : msg_len in
  let full_blocks = safe_len / 64 in
  let rem = safe_len - full_blocks * 64 in
  let s0 = std_sha1_init_iv(s) in
  let s1 = full_blocks > 0 ? iterate(std_sha1_compress_step, full_blocks, s0, msg_off) : s0 in
  let s2 = iterate(std_sha1_zero_pad_step, 64, s1) in
  let s3 = rem > 0 ? iterate(std_cc20_copy_at, rem, s2, msg_off + full_blocks * 64, 64) : s2 in
  let s4 = ints_set(s3, 64 + rem, 128) in
  let s5 = rem <= 55 ?
    std_sha1_compress_block(std_sha1_write_bitlen(s4, safe_len), 64) :
    std_sha1_compress_block(
      std_sha1_write_bitlen(
        iterate(std_sha1_zero_pad_step, 64, std_sha1_compress_block(s4, 64)),
        safe_len),
      64) in
  iterate(std_sha1_store_word, 5, s5);
// === end std/sha1.gs ===

// === begin std/sha512.gs ===
// Canonical GS Standard Library: std/sha512 (ABI v1)
// FIPS 180-4 SHA-512 64-bit hash contracts (block=128, digest=64, rounds=80).
import std/bits

fn std_sha512_blocks_for_len(msg_len:int) -> int =
  msg_len >= 0 ? ((msg_len + 17 + 127) / 128) : -1;
// === end std/sha512.gs ===

// === begin std/siphash24.gs ===
// std/siphash24.gs — SipHash-2-4 pseudorandom function contract (S1-native pure GS)
// Zero heap, fixed key=16 bytes, output=8 bytes (64-bit LE), c=2, d=4.
// Official 15-byte test vector (key 00..0f, msg 00..0e): 0xa129ca6149be45e5.

fn siphash_key_ok(key_len: int) -> int =
  (key_len == 16) ? 1 : 0;

fn siphash_msg_len_ok(msg_len: int) -> int =
  (msg_len >= 0 && msg_len <= 65536) ? 1 : 0;

fn siphash_contract_ok(key_len: int, msg_len: int) -> int =
  (siphash_key_ok(key_len) == 0) ? (-1) :
  ((siphash_msg_len_ok(msg_len) == 0) ? (-2) : 0);
// === end std/siphash24.gs ===
