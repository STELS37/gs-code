// Module: std/crypto_aead_hash.gs
// Role: Consolidated pure-GS AEAD/hash module (AES-GCM, ChaCha20, Poly1305, SHA-1, SHA-512, SipHash24).
// Returns: Integer auth/digest status codes (0 on valid verify; non-zero on tamper/contract error).
// Effects: Pure in-memory crypto over caller-owned buffers via std/sha256, std/bits, std/codec_base.
// Safety: Reuses shared header/status helpers (std/hdr_status.gs) with explicit length/tag verification.
// Invariants: DET=2/2 pure-GS zero-libc, fn params <= 6, iterate() nargs <= 6; comment-only doc upgrade.
import "std/hdr_status.gs"
import "std/sha256.gs"
import "std/bits.gs"
import "std/codec_base.gs"
import "std/sha256-protocol.gs"

// --- merged from std/crypto_aead_hash.gs ---
// Consolidated pure-GS domain module: std/crypto_aead_hash.gs
// Members: std/aes-gcm.gs, std/chacha20.gs, std/chacha20_poly1305.gs, std/sha1.gs, std/sha512.gs, std/siphash24.gs

// === begin std/aes-gcm.gs ===
// Canonical GS Standard Library: std/aes-gcm (ABI v1)
// Scalar contract facade matching src/selfhost/aes-gcm.gs (no duplicated engine).

/// [AEAD/hash crypto] std gcm header words. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_gcm_header_words() -> int = 104;
/// [AEAD/hash crypto] std gcm tag bytes. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_gcm_tag_bytes() -> int = 16;
/// [AEAD/hash crypto] std gcm key schedule words. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_gcm_key_schedule_words() -> int = 60;

/// [AEAD/hash crypto] std gcm sealed bytes. Params: (plaintext_bytes). Returns: int (negative/non-zero signals contract error).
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

/// [AEAD/hash crypto] std chacha20 rounds. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_chacha20_rounds() -> int = 20;
/// [AEAD/hash crypto] std chacha20 const0. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_chacha20_const0() -> int = 1634760805; // "expa" (0x61707865)
/// [AEAD/hash crypto] std chacha20 const1. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_chacha20_const1() -> int = 857760878;  // "nd 3" (0x3320646e)
/// [AEAD/hash crypto] std chacha20 const2. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_chacha20_const2() -> int = 2036477234; // "2-by" (0x79622d32)
/// [AEAD/hash crypto] std chacha20 const3. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_chacha20_const3() -> int = 1797285236; // "te k" (0x6b206574)

/// [AEAD/hash crypto] std chacha20 params ok. Params: (key_len, nonce_len, counter). Returns: int (negative/non-zero signals contract error).
fn std_chacha20_params_ok(key_len:int, nonce_len:int, counter:int) -> int =
  (key_len == 32 && nonce_len == 12 && counter >= 0) ? 1 : 0;

/// [AEAD/hash crypto] std chacha20 blocks needed. Params: (msg_len). Returns: int (negative/non-zero signals contract error).
fn std_chacha20_blocks_needed(msg_len:int) -> int =
  msg_len > 0 ? ((msg_len + 63) / 64) : 0;

// ---- Byte-stream RFC 8439 ChaCha20 engine ----

/// [AEAD/hash crypto] std cc20 u32. Params: (x). Returns: int (negative/non-zero signals contract error).
fn std_cc20_u32(x:int) -> int = x & 4294967295;

/// [AEAD/hash crypto] std cc20 i32. Params: (x). Returns: int (negative/non-zero signals contract error).
fn std_cc20_i32(x:int) -> int =
  let v = x & 4294967295 in
  v >= 2147483648 ? v - 4294967296 : v;

/// [AEAD/hash crypto] std cc20 rotl. Params: (x, n). Returns: int (negative/non-zero signals contract error).
fn std_cc20_rotl(x:int, n:int) -> int =
  let v = x & 4294967295 in
  ((v << n) | (v >> (32 - n))) & 4294967295;

/// [AEAD/hash crypto] std cc20 fail. Params: (s, err). Returns: ints (fail-closed on invalid input).
fn std_cc20_fail(s:ints, err:int) -> ints =
  ints_set(ints_set(ints_set(s, 192, 0), 193, err), 194, 0);

/// [AEAD/hash crypto] std cc20 check byte. Params: (s, i, off). Returns: ints (fail-closed on invalid input).
fn std_cc20_check_byte(s:ints, i:int, off:int) -> ints =
  ints_get(s, 193, 0) != 0 ? s :
  let b = ints_get(s, off + i, -1) in
  (b >= 0 && b <= 255) ? s : std_cc20_fail(s, 2);

/// [AEAD/hash crypto] std cc20 load le32. Params: (s, off). Returns: int (negative/non-zero signals contract error).
fn std_cc20_load_le32(s:ints, off:int) -> int =
  let b0 = ints_get(s, off, 0) & 255 in
  let b1 = ints_get(s, off + 1, 0) & 255 in
  let b2 = ints_get(s, off + 2, 0) & 255 in
  let b3 = ints_get(s, off + 3, 0) & 255 in
  (b0 & 255) | ((b1 & 255) << 8) | ((b2 & 255) << 16) | ((b3 & 255) << 24);

/// [AEAD/hash crypto] std cc20 store le32. Params: (s, dst, v). Returns: ints (fail-closed on invalid input).
fn std_cc20_store_le32(s:ints, dst:int, v:int) -> ints =
  let u = v & 4294967295 in
  let s0 = ints_set(s, dst, u & 255) in
  let s1 = ints_set(s0, dst + 1, (u >> 8) & 255) in
  let s2 = ints_set(s1, dst + 2, (u >> 16) & 255) in
  ints_set(s2, dst + 3, (u >> 24) & 255);

/// [AEAD/hash crypto] std cc20 qr. Params: (s, ai, bi, ci, di). Returns: ints (fail-closed on invalid input).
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

/// [AEAD/hash crypto] std cc20 double round. Params: (s, r). Returns: ints (fail-closed on invalid input).
fn std_cc20_double_round(s:ints, r:int) -> ints =
  let s0 = std_cc20_qr(s, 0, 4, 8, 12) in
  let s1 = std_cc20_qr(s0, 1, 5, 9, 13) in
  let s2 = std_cc20_qr(s1, 2, 6, 10, 14) in
  let s3 = std_cc20_qr(s2, 3, 7, 11, 15) in
  let s4 = std_cc20_qr(s3, 0, 5, 10, 15) in
  let s5 = std_cc20_qr(s4, 1, 6, 11, 12) in
  let s6 = std_cc20_qr(s5, 2, 7, 8, 13) in
  std_cc20_qr(s6, 3, 4, 9, 14);

/// [AEAD/hash crypto] std cc20 load key word. Params: (s, i, key_off). Returns: ints (fail-closed on invalid input).
fn std_cc20_load_key_word(s:ints, i:int, key_off:int) -> ints =
  let w = std_cc20_load_le32(s, key_off + i * 4) in
  let iw = std_cc20_i32(w) in
  ints_set(ints_set(s, 4 + i, iw), 20 + i, iw);

/// [AEAD/hash crypto] std cc20 load nonce word. Params: (s, i, nonce_off). Returns: ints (fail-closed on invalid input).
fn std_cc20_load_nonce_word(s:ints, i:int, nonce_off:int) -> ints =
  let w = std_cc20_load_le32(s, nonce_off + i * 4) in
  let iw = std_cc20_i32(w) in
  ints_set(ints_set(s, 13 + i, iw), 29 + i, iw);

/// [AEAD/hash crypto] std cc20 finish word. Params: (s, i). Returns: ints (fail-closed on invalid input).
fn std_cc20_finish_word(s:ints, i:int) -> ints =
  let a = ints_get(s, 16 + i, 0) & 4294967295 in
  let b = ints_get(s, i, 0) & 4294967295 in
  std_cc20_store_le32(s, 32 + i * 4, (a + b) & 4294967295);

/// [AEAD/hash crypto] std cc20 block core. Params: (s, key_off, counter, nonce_off). Returns: ints (fail-closed on invalid input).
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
/// [AEAD/hash crypto] std chacha20 block run. Params: (s, key_off, key_len, counter, nonce_off, nonce_len). Returns: ints (fail-closed on invalid input).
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

/// [AEAD/hash crypto] std cc20 xor byte. Params: (s, i, in_base, out_base). Returns: ints (fail-closed on invalid input).
fn std_cc20_xor_byte(s:ints, i:int, in_base:int, out_base:int) -> ints =
  let p = ints_get(s, in_base + i, 0) & 255 in
  let k = ints_get(s, 32 + i, 0) & 255 in
  ints_set(s, out_base + i, p ^ k);

/// [AEAD/hash crypto] std cc20 xor block. Params: (s, b, key_nonce, counter, in_len_out). Returns: ints (fail-closed on invalid input).
fn std_cc20_xor_block(s:ints, b:int, key_nonce:int, counter:int, in_len_out:int) -> ints =
  let key_off = key_nonce & 4294967295 in
  let nonce_off = (key_nonce >> 32) & 4294967295 in
  let in_off = in_len_out & 1048575 in
  let msg_len = (in_len_out >> 20) & 1048575 in
  let out_off = (in_len_out >> 40) & 1048575 in
  let s0 = std_cc20_block_core(s, key_off, counter + b, nonce_off) in
  let base = b * 64 in
  let rem = msg_len - base in
  let take = rem < 64 ? rem : 64 in
  iterate(std_cc20_xor_byte, take, s0, in_off + base, out_off + base);

// RFC 8439 §2.4: Encrypt/decrypt msg_len bytes from s[in_off..] to s[out_off..].
/// [AEAD/hash crypto] std chacha20 xor run. Params: (s, key_ol, counter, nonce_ol, in_len_out). Returns: ints (fail-closed on invalid input).
fn std_chacha20_xor_run(s:ints, key_ol:int, counter:int, nonce_ol:int, in_len_out:int) -> ints =
  let key_off = key_ol & 4294967295 in
  let key_len = (key_ol >> 32) & 4294967295 in
  let nonce_off = nonce_ol & 4294967295 in
  let nonce_len = (nonce_ol >> 32) & 4294967295 in
  let in_off = in_len_out & 1048575 in
  let msg_len = (in_len_out >> 20) & 1048575 in
  let out_off = (in_len_out >> 40) & 1048575 in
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
  let s4 = iterate(std_cc20_xor_block, nblocks, s3, ((key_off & 4294967295) | ((nonce_off & 4294967295) << 32)), counter, ((in_off & 1048575) | ((msg_len & 1048575) << 20) | ((out_off & 1048575) << 40))) in
  ints_set(ints_set(ints_set(s4, 192, 1), 193, 0), 194, msg_len);

/// [AEAD/hash crypto] std cc20 zero at. Params: (s, i, dst). Returns: ints (fail-closed on invalid input).
fn std_cc20_zero_at(s:ints, i:int, dst:int) -> ints =
  dst + i >= 0 ? ints_set(s, dst + i, 0) : s;

/// [AEAD/hash crypto] std cc20 copy at. Params: (s, i, src, dst). Returns: ints (fail-closed on invalid input).
fn std_cc20_copy_at(s:ints, i:int, src:int, dst:int) -> ints =
  dst + i >= 0 ? ints_set(s, dst + i, ints_get(s, src + i, 0)) : s;
// === end std/chacha20.gs ===

// === begin std/chacha20_poly1305.gs ===
// Canonical GS Standard Library: std/chacha20_poly1305 (ABI v1)
// RFC 8439 Section 2.8 AEAD_CHACHA20_POLY1305 composing std/chacha20 + std/poly1305.

/// [AEAD/hash crypto] std aead pad16. Params: (n). Returns: int (negative/non-zero signals contract error).
fn std_aead_pad16(n:int) -> int =
  let r = (n % 16) in
  r == 0 ? 0 : (16 - r);

/// [AEAD/hash crypto] std aead mac data len. Params: (aad_len, ct_len). Returns: int (negative/non-zero signals contract error).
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

/// [AEAD/hash crypto] std sha1 rounds. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_sha1_rounds() -> int = 80;

/// [AEAD/hash crypto] std sha1 rotl. Params: (x, n). Returns: int (negative/non-zero signals contract error).
fn std_sha1_rotl(x:int, n:int) -> int =
  u32_or(u32_shl(x, n), u32_shr(x, 32 - n));

/// [AEAD/hash crypto] std sha1 not. Params: (x). Returns: int (negative/non-zero signals contract error).
fn std_sha1_not(x:int) -> int =
  u32_xor(x, 4294967295);

/// [AEAD/hash crypto] std sha1 zero pad step. Params: (s, i). Returns: ints (fail-closed on invalid input).
fn std_sha1_zero_pad_step(s:ints, i:int) -> ints =
  ints_set(s, 64 + i, 0);

/// [AEAD/hash crypto] std sha1 init iv. Params: (s). Returns: ints (fail-closed on invalid input).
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

/// [AEAD/hash crypto] std sha1 load word. Params: (s, i, blk_off). Returns: ints (fail-closed on invalid input).
fn std_sha1_load_word(s:ints, i:int, blk_off:int) -> ints =
  let p = blk_off + i * 4 in
  let b0 = u32_and(ints_get(s, p, 0), 255) in
  let b1 = u32_and(ints_get(s, p + 1, 0), 255) in
  let b2 = u32_and(ints_get(s, p + 2, 0), 255) in
  let b3 = u32_and(ints_get(s, p + 3, 0), 255) in
  let w = ((b0 & 255) << 24) | ((b1 & 255) << 16) | ((b2 & 255) << 8) | (b3 & 255) in
  ints_set(s, 16 + i, std_sha256_i32(w));

/// [AEAD/hash crypto] std sha1 begin work. Params: (s, i). Returns: ints (fail-closed on invalid input).
fn std_sha1_begin_work(s:ints, i:int) -> ints =
  ints_set(s, 5 + i, std_sha256_i32(std_sha256_get(s, i)));

/// [AEAD/hash crypto] std sha1 round. Params: (s, i). Returns: ints (fail-closed on invalid input).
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

/// [AEAD/hash crypto] std sha1 accum. Params: (s, i). Returns: ints (fail-closed on invalid input).
fn std_sha1_accum(s:ints, i:int) -> ints =
  ints_set(s, i, std_sha256_i32(u32_add(std_sha256_get(s, i), std_sha256_get(s, 5 + i))));

/// [AEAD/hash crypto] std sha1 compress block. Params: (s, blk_off). Returns: ints (fail-closed on invalid input).
fn std_sha1_compress_block(s:ints, blk_off:int) -> ints =
  let s0 = iterate(std_sha1_load_word, 16, s, blk_off) in
  let s1 = iterate(std_sha1_begin_work, 5, s0) in
  let s2 = iterate(std_sha1_round, 80, s1) in
  iterate(std_sha1_accum, 5, s2);

/// [AEAD/hash crypto] std sha1 compress step. Params: (s, blk_idx, msg_off). Returns: ints (fail-closed on invalid input).
fn std_sha1_compress_step(s:ints, blk_idx:int, msg_off:int) -> ints =
  std_sha1_compress_block(s, msg_off + blk_idx * 64);

/// [AEAD/hash crypto] std sha1 store word. Params: (s, i). Returns: ints (fail-closed on invalid input).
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

/// [AEAD/hash crypto] std sha1 write bitlen. Params: (s, msg_len). Returns: ints (fail-closed on invalid input).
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
/// [AEAD/hash crypto] std sha1 run. Params: (s, msg_off, msg_len). Returns: ints (fail-closed on invalid input).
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

/// [AEAD/hash crypto] std sha512 blocks for len. Params: (msg_len). Returns: int (negative/non-zero signals contract error).
fn std_sha512_blocks_for_len(msg_len:int) -> int =
  msg_len >= 0 ? ((msg_len + 17 + 127) / 128) : -1;
// === end std/sha512.gs ===

// === begin std/siphash24.gs ===
// std/siphash24.gs — SipHash-2-4 pseudorandom function contract (S1-native pure GS)
// Zero heap, fixed key=16 bytes, output=8 bytes (64-bit LE), c=2, d=4.
// Official 15-byte test vector (key 00..0f, msg 00..0e): 0xa129ca6149be45e5.

/// [AEAD/hash crypto] siphash key ok. Params: (key_len). Returns: int (negative/non-zero signals contract error).
fn siphash_key_ok(key_len: int) -> int =
  (key_len == 16) ? 1 : 0;

/// [AEAD/hash crypto] siphash msg len ok. Params: (msg_len). Returns: int (negative/non-zero signals contract error).
fn siphash_msg_len_ok(msg_len: int) -> int =
  (msg_len >= 0 && msg_len <= 65536) ? 1 : 0;

/// [AEAD/hash crypto] siphash contract ok. Params: (key_len, msg_len). Returns: int (negative/non-zero signals contract error).
fn siphash_contract_ok(key_len: int, msg_len: int) -> int =
  (siphash_key_ok(key_len) == 0) ? (-1) :
  ((siphash_msg_len_ok(msg_len) == 0) ? (-2) : 0);
// === end std/siphash24.gs ===

// --- merged from std/crypto_extra.gs ---
// Consolidated pure-GS domain module: std/crypto_extra.gs
// Members: std/jwt_compact.gs, std/keccak.gs, std/pem.gs, std/poly1305.gs, std/scram.gs, std/totp.gs

// === begin std/jwt_compact.gs ===
// std/jwt_compact.gs — RFC 7519/7515 Compact JWS/JWT Engine (Pure-GS, zero-libc)
// Preserves all existing scalar layout/alg/time validators and adds real byte-stream
// HS256 compact encode & verify reusing std/hmac and std/base64.
//
// Region ABI (>= 4096 i32 words):
//   s[0..2047] : scratch window shared by std/base64, std/hmac, std/sha256
//                Outputs written on return:
//                  s[192] = ok (1=success, 0=error)
//                  s[193] = err_code (0=jwt_ok, negative jwt_err_* on failure)
//                  s[194] = out_len (encode) or hdr_b64_len (verify)
//                  s[195] = pay_b64_len (verify)
//   s[2048..]  : caller-owned input/output buffers (never clobbered except target out_off)
//   s[3968..4095] : internal scratch for verify (decoded sig at 3968..3999, dot state at 4064..4066)

/// [AEAD/hash crypto] jwt err sig. Params: (none). Returns: int (negative/non-zero signals contract error).
fn jwt_err_sig() -> int = -6;
/// [AEAD/hash crypto] jwt err b64. Params: (none). Returns: int (negative/non-zero signals contract error).
fn jwt_err_b64() -> int = -7;
/// [AEAD/hash crypto] jwt err json. Params: (none). Returns: int (negative/non-zero signals contract error).
fn jwt_err_json() -> int = -8;

/// [AEAD/hash crypto] jwt validate layout. Params: (dot_count, hdr_len, pay_len, sig_len, alg). Returns: int (negative/non-zero signals contract error).
fn jwt_validate_layout(dot_count: int, hdr_len: int, pay_len: int, sig_len: int, alg: int) -> int =
  dot_count != 2 ? (-1) :
  (hdr_len <= 0 || pay_len <= 0 || sig_len <= 0 ? (-2) :
  (hdr_len + pay_len + sig_len + 2 > 8192 ? (-3) :
  (alg != 1 && alg != 2 && alg != 3 ? (-4) : 0)));

/// [AEAD/hash crypto] jwt check time. Params: (now_s, nbf_s, exp_s, skew_s). Returns: int (negative/non-zero signals contract error).
fn jwt_check_time(now_s: int, nbf_s: int, exp_s: int, skew_s: int) -> int =
  skew_s < 0 || skew_s > 300 ? (-5) :
  (now_s + skew_s < nbf_s ? (-5) :
  (now_s - skew_s >= exp_s ? (-5) : 0));

// ---- Byte-stream RFC 7519/7515 HS256 Encode & Verify ----

// Base64url-encode (no padding) bytes at s[src..src+len-1] into s[dst..].
// On success: s[2040]=1, s[2041]=enc_len.
/// [AEAD/hash crypto] jwt b64u enc. Params: (s, src, len, dst). Returns: ints (fail-closed on invalid input).
fn jwt_b64u_enc(s:ints, src:int, len:int, dst:int) -> ints =
  let c = iterate(std_cc20_copy_at, len, s, src, 0) in
  let r = std_base64_run(c, 1, len, 1) in
  ints_get(r, 2040, 0) != 1 ? r :
  let elen = ints_get(r, 2041, 0) in
  iterate(std_cc20_copy_at, elen, r, 1024, dst);

// Base64url-decode (unpadded) bytes at s[src..src+len-1] into s[1024..].
// On success: s[2040]=1, s[2041]=dec_len.
/// [AEAD/hash crypto] jwt b64u dec. Params: (s, src, len). Returns: ints (fail-closed on invalid input).
fn jwt_b64u_dec(s:ints, src:int, len:int) -> ints =
  let c = iterate(std_cc20_copy_at, len, s, src, 0) in
  std_base64_run(c, 3, len, 1);

// Encode compact HS256 JWT: b64u(hdr) || "." || b64u(pay) || "." || b64u(HMAC-SHA256(key, signing_input))
// Writes token bytes to s[out_off .. out_off + total_len - 1].
// Sets s[192]=1, s[193]=0, s[194]=total_len.
/// [AEAD/hash crypto] jwt hs256 encode run. Params: (s, hdr_ol, pay_ol, key_ol, out_off). Returns: ints (fail-closed on invalid input).
fn jwt_hs256_encode_run(s:ints, hdr_ol:int, pay_ol:int, key_ol:int, out_off:int) -> ints =
  let hdr_off = hdr_ol & 4294967295 in
  let hdr_len = (hdr_ol >> 32) & 4294967295 in
  let pay_off = pay_ol & 4294967295 in
  let pay_len = (pay_ol >> 32) & 4294967295 in
  let key_off = key_ol & 4294967295 in
  let key_len = (key_ol >> 32) & 4294967295 in
  ints_len(s) < 4096 ? std_cc20_fail(s, (-3)) :
  (hdr_len <= 0 || pay_len <= 0 || hdr_len > 300 || pay_len > 500 || key_len < 0 || key_len > 512) ?
    std_cc20_fail(s, (-2)) :
  (hdr_off < 2048 || pay_off < 2048 || key_off < 2048 || out_off < 2048) ? std_cc20_fail(s, (-3)) :
  (out_off + 1024 > 3968) ? std_cc20_fail(s, (-3)) :
  let r0 = jwt_b64u_enc(s, hdr_off, hdr_len, out_off) in
  ints_get(r0, 2040, 0) != 1 ? std_cc20_fail(r0, jwt_err_b64()) :
  let h_b64 = ints_get(r0, 2041, 0) in
  let r1 = ints_set(r0, out_off + h_b64, 46) in
  let r2 = jwt_b64u_enc(r1, pay_off, pay_len, out_off + h_b64 + 1) in
  ints_get(r2, 2040, 0) != 1 ? std_cc20_fail(r2, jwt_err_b64()) :
  let p_b64 = ints_get(r2, 2041, 0) in
  let si_len = h_b64 + 1 + p_b64 in
  let r3 = std_hmac_sha256_run(r2, key_off, key_len, out_off, si_len) in
  ints_get(r3, 192, 0) != 1 ? std_cc20_fail(r3, jwt_err_sig()) :
  let r4 = ints_set(r3, out_off + si_len, 46) in
  let r5 = jwt_b64u_enc(r4, 96, 32, out_off + si_len + 1) in
  ints_get(r5, 2040, 0) != 1 ? std_cc20_fail(r5, jwt_err_b64()) :
  let s_b64 = ints_get(r5, 2041, 0) in
  let total = si_len + 1 + s_b64 in
  ints_set(ints_set(ints_set(r5, 192, 1), 193, 0), 194, total);

// Dot scanner state in s[4064]=dot_count, s[4065]=dot1, s[4066]=dot2
/// [AEAD/hash crypto] jwt scan dot step. Params: (s, i, tok_off). Returns: ints (fail-closed on invalid input).
fn jwt_scan_dot_step(s:ints, i:int, tok_off:int) -> ints =
  ints_get(s, tok_off + i, 0) != 46 ? s :
  let dc = ints_get(s, 4064, 0) in
  dc == 0 ? ints_set(ints_set(s, 4064, 1), 4065, i) :
  dc == 1 ? ints_set(ints_set(s, 4064, 2), 4066, i) :
  ints_set(s, 4064, dc + 1);

// Check whether decoded header bytes at s[1024..1024+len-1] contain `"alg":"HS256"` (skipping whitespace around `:`).
// Simple exact substring scan for `"HS256"` paired with `"alg"`: fails closed if `"none"` or no HS256.
/// [AEAD/hash crypto] jwt match at. Params: (s, off, packed_bytes). Returns: int (negative/non-zero signals contract error).
fn jwt_match_at(s:ints, off:int, packed_bytes:int) -> int =
  let c0 = packed_bytes & 255 in
  let c1 = (packed_bytes >> 8) & 255 in
  let c2 = (packed_bytes >> 16) & 255 in
  let c3 = (packed_bytes >> 24) & 255 in
  let c4 = (packed_bytes >> 32) & 255 in
  (ints_get(s, off, -1) == c0 && ints_get(s, off + 1, -1) == c1 &&
   ints_get(s, off + 2, -1) == c2 && ints_get(s, off + 3, -1) == c3 &&
   ints_get(s, off + 4, -1) == c4) ? 1 : 0;

/// [AEAD/hash crypto] jwt scan hdr alg step. Params: (acc, i, s, base, len). Returns: int (negative/non-zero signals contract error).
fn jwt_scan_hdr_alg_step(acc:int, i:int, s:ints, base:int, len:int) -> int =
  // acc bit 0 = saw "alg", bit 1 = saw "HS256", bit 2 = saw "none"
  let a1 = (i + 5 <= len && jwt_match_at(s, base + i, ((34 & 255) | ((97 & 255) << 8) | ((108 & 255) << 16) | ((103 & 255) << 24) | ((34 & 255) << 32))) == 1) ? u32_or(acc, 1) : acc in
  let a2 = (i + 7 <= len && ints_get(s, base + i, -1) == 34 &&
            jwt_match_at(s, base + i + 1, ((72 & 255) | ((83 & 255) << 8) | ((50 & 255) << 16) | ((53 & 255) << 24) | ((54 & 255) << 32))) == 1 &&
            ints_get(s, base + i + 6, -1) == 34) ? u32_or(a1, 2) : a1 in
  (i + 6 <= len && ints_get(s, base + i, -1) == 34 &&
   jwt_match_at(s, base + i + 1, ((110 & 255) | ((111 & 255) << 8) | ((110 & 255) << 16) | ((101 & 255) << 24) | ((34 & 255) << 32))) == 1) ? u32_or(a2, 4) : a2;

/// [AEAD/hash crypto] jwt hdr hs256 ok. Params: (s, base, len). Returns: int (negative/non-zero signals contract error).
fn jwt_hdr_hs256_ok(s:ints, base:int, len:int) -> int =
  len < 13 ? 0 :
  let flags = iterate(jwt_scan_hdr_alg_step, len, 0, s, base, len) in
  (u32_and(flags, 4) == 0 && u32_and(flags, 3) == 3) ? 1 : 0;

// Verify compact HS256 JWT at s[tok_off .. tok_off + tok_len - 1] with key at s[key_off .. key_off + key_len - 1].
// On success: s[192]=1, s[193]=0 (jwt_ok), s[194]=hdr_b64_len, s[195]=pay_b64_len.
// On failure: s[192]=0, s[193]=negative jwt_err_*.
/// [AEAD/hash crypto] jwt hs256 verify run. Params: (s, tok_off, tok_len, key_off, key_len). Returns: ints (fail-closed on invalid input).
fn jwt_hs256_verify_run(s:ints, tok_off:int, tok_len:int, key_off:int, key_len:int) -> ints =
  ints_len(s) < 4096 ? std_cc20_fail(s, (-3)) :
  (tok_len <= 0 || tok_len > 1024 || key_len < 0 || key_len > 512) ? std_cc20_fail(s, (-3)) :
  (tok_off < 2048 || tok_off + tok_len > 3968) ? std_cc20_fail(s, (-3)) :
  (key_off < 2048 || key_off + key_len > 3968) ? std_cc20_fail(s, (-3)) :
  let d0 = ints_set(ints_set(ints_set(s, 4064, 0), 4065, -1), 4066, -1) in
  let d1 = iterate(jwt_scan_dot_step, tok_len, d0, tok_off) in
  let dc = ints_get(d1, 4064, 0) in
  let dot1 = ints_get(d1, 4065, -1) in
  let dot2 = ints_get(d1, 4066, -1) in
  dc != 2 ? std_cc20_fail(d1, (-1)) :
  let h_len = dot1 in
  let p_len = dot2 - dot1 - 1 in
  let s_len = tok_len - dot2 - 1 in
  (h_len <= 0 || p_len <= 0 || s_len <= 0) ? std_cc20_fail(d1, (-2)) :
  // Decode signature into s[1024..1055], copy to s[3968..3999]
  let rs = jwt_b64u_dec(d1, tok_off + dot2 + 1, s_len) in
  (ints_get(rs, 2040, 0) != 1 || ints_get(rs, 2041, 0) != 32) ? std_cc20_fail(rs, jwt_err_b64()) :
  let rs1 = iterate(std_cc20_copy_at, 32, rs, 1024, 3968) in
  // Decode header into s[1024..] and verify alg == HS256 (reject alg == none)
  let rh = jwt_b64u_dec(rs1, tok_off, h_len) in
  ints_get(rh, 2040, 0) != 1 ? std_cc20_fail(rh, jwt_err_b64()) :
  let hdr_dec_len = ints_get(rh, 2041, 0) in
  jwt_hdr_hs256_ok(rh, 1024, hdr_dec_len) == 0 ? std_cc20_fail(rh, (-4)) :
  // Compute expected HMAC-SHA256(key, hdr_b64 || "." || pay_b64) into s[96..127]
  let rm = std_hmac_sha256_run(rh, key_off, key_len, tok_off, dot2) in
  ints_get(rm, 192, 0) != 1 ? std_cc20_fail(rm, jwt_err_sig()) :
  // Constant-time compare computed MAC s[96..127] vs decoded sig s[3968..3999]
  std_hmac_ct_eq_32(rm, 96, 3968) == 0 ? std_cc20_fail(rm, jwt_err_sig()) :
  ints_set(ints_set(ints_set(ints_set(rm, 192, 1), 193, 0), 194, h_len), 195, p_len);
// === end std/jwt_compact.gs ===

// === begin std/keccak.gs ===
// Canonical GS Standard Library: std/keccak (ABI v1)
// Scalar contract facade matching src/selfhost/keccak.gs (no duplicated engine).

/// [AEAD/hash crypto] std keccak state words. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_keccak_state_words() -> int = 50;
/// [AEAD/hash crypto] std keccak lanes. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_keccak_lanes() -> int = 25;
/// [AEAD/hash crypto] std keccak rounds. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_keccak_rounds() -> int = 24;

/// [AEAD/hash crypto] std keccak row start. Params: (i). Returns: int (negative/non-zero signals contract error).
fn std_keccak_row_start(i:int) -> int =
  i < 5 ? 0 : (i < 10 ? 5 : (i < 15 ? 10 : (i < 20 ? 15 : 20)));
// === end std/keccak.gs ===

// === begin std/pem.gs ===
// Canonical GS Standard Library: std/pem (ABI v1)
// RFC 7468 strict PEM armor header/footer & Base64 body contracts (reuses std/base64).

/// [AEAD/hash crypto] std pem label len ok. Params: (n). Returns: int (negative/non-zero signals contract error).
fn std_pem_label_len_ok(n:int) -> int = (n >= 1 && n <= 64) ? 1 : 0;
// === end std/pem.gs ===

// === begin std/poly1305.gs ===
// Canonical GS Standard Library: std/poly1305 (ABI v1)
// RFC 8439 Poly1305 one-time authenticator contracts + full byte-stream engine (5x26-bit limbs).
// Zero heap, zero libc. All 52-bit intermediate products stay in local 64-bit registers
// and carry-reduce to < 2^26 before storing back into the i32 region.
//
// Region ABI (>= 512 i32 words):
//   s[0..4]    : accumulator h[0..4] (5x 26-bit limbs)
//   s[5..9]    : clamped r[0..4] (5x 26-bit limbs)
//   s[10..13]  : s1..s4 = r[1..4] * 5
//   s[14..17]  : pad = key[16..31] as 4x u32 little-endian (stored as i32 bit pattern)
//   s[24..40]  : 17-byte block staging buffer
//   s[96..111] : 16-byte output tag (little-endian bytes 0..255)
//   s[192]     : ok (1=success, 0=error)
//   s[193]     : err (0=ok, 1=bad_len/bounds, 2=bad_byte, 3=bad_region)
//   s[194]     : out_len (16 on success)
//   s[256..]   : caller-owned key (32B) and msg buffers

/// [AEAD/hash crypto] std poly1305 params ok. Params: (key_len, tag_len). Returns: int (negative/non-zero signals contract error).
fn std_poly1305_params_ok(key_len:int, tag_len:int) -> int =
  (key_len == 32 && tag_len == 16) ? 1 : 0;
/// [AEAD/hash crypto] std poly1305 blocks for len. Params: (msg_len). Returns: int (negative/non-zero signals contract error).
fn std_poly1305_blocks_for_len(msg_len:int) -> int =
  msg_len > 0 ? ((msg_len + 15) / 16) : 0;

// ---- Byte-stream RFC 8439 Poly1305 engine (5x26-bit limbs) ----

/// [AEAD/hash crypto] std p1305 mul reduce. Params: (s, h0, h1, h2, h3, h4). Returns: ints (fail-closed on invalid input).
fn std_p1305_mul_reduce(s:ints, h0:int, h1:int, h2:int, h3:int, h4:int) -> ints =
  let r0 = ints_get(s, 5, 0) in
  let r1 = ints_get(s, 6, 0) in
  let r2 = ints_get(s, 7, 0) in
  let r3 = ints_get(s, 8, 0) in
  let r4 = ints_get(s, 9, 0) in
  let s1 = ints_get(s, 10, 0) in
  let s2 = ints_get(s, 11, 0) in
  let s3 = ints_get(s, 12, 0) in
  let s4 = ints_get(s, 13, 0) in
  let d0 = h0 * r0 + h1 * s4 + h2 * s3 + h3 * s2 + h4 * s1 in
  let d1 = h0 * r1 + h1 * r0 + h2 * s4 + h3 * s3 + h4 * s2 in
  let d2 = h0 * r2 + h1 * r1 + h2 * r0 + h3 * s4 + h4 * s3 in
  let d3 = h0 * r3 + h1 * r2 + h2 * r1 + h3 * r0 + h4 * s4 in
  let d4 = h0 * r4 + h1 * r3 + h2 * r2 + h3 * r1 + h4 * r0 in
  let c0 = d0 >> 26 in
  let n0 = d0 & 67108863 in
  let e1 = d1 + c0 in
  let c1 = e1 >> 26 in
  let n1 = e1 & 67108863 in
  let e2 = d2 + c1 in
  let c2 = e2 >> 26 in
  let n2 = e2 & 67108863 in
  let e3 = d3 + c2 in
  let c3 = e3 >> 26 in
  let n3 = e3 & 67108863 in
  let e4 = d4 + c3 in
  let c4 = e4 >> 26 in
  let n4 = e4 & 67108863 in
  let f0 = n0 + c4 * 5 in
  let c5 = f0 >> 26 in
  let m0 = f0 & 67108863 in
  let m1 = n1 + c5 in
  let a0 = ints_set(s, 0, m0) in
  let a1 = ints_set(a0, 1, m1) in
  let a2 = ints_set(a1, 2, n2) in
  let a3 = ints_set(a2, 3, n3) in
  ints_set(a3, 4, n4);

/// [AEAD/hash crypto] std p1305 block step. Params: (s, b, msg_off, msg_len). Returns: ints (fail-closed on invalid input).
fn std_p1305_block_step(s:ints, b:int, msg_off:int, msg_len:int) -> ints =
  let base = b * 16 in
  let rem = msg_len - base in
  let take = rem < 16 ? rem : 16 in
  let z = iterate(std_cc20_zero_at, 17, s, 24) in
  let c = iterate(std_cc20_copy_at, take, z, msg_off + base, 24) in
  let p = ints_set(c, 24 + take, 1) in
  let t0 = std_cc20_load_le32(p, 24) in
  let t1 = std_cc20_load_le32(p, 28) in
  let t2 = std_cc20_load_le32(p, 32) in
  let t3 = std_cc20_load_le32(p, 36) in
  let hibit = ints_get(p, 40, 0) & 255 in
  let h0 = ints_get(p, 0, 0) + (t0 & 67108863) in
  let h1 = ints_get(p, 1, 0) + (((t0 >> 26) | (t1 << 6)) & 67108863) in
  let h2 = ints_get(p, 2, 0) + (((t1 >> 20) | (t2 << 12)) & 67108863) in
  let h3 = ints_get(p, 3, 0) + (((t2 >> 14) | (t3 << 18)) & 67108863) in
  let h4 = ints_get(p, 4, 0) + ((t3 >> 8) | (hibit << 24)) in
  std_p1305_mul_reduce(p, h0, h1, h2, h3, h4);

/// [AEAD/hash crypto] std p1305 finalize. Params: (s). Returns: ints (fail-closed on invalid input).
fn std_p1305_finalize(s:ints) -> ints =
  let h0 = ints_get(s, 0, 0) in
  let h1 = ints_get(s, 1, 0) in
  let h2 = ints_get(s, 2, 0) in
  let h3 = ints_get(s, 3, 0) in
  let h4 = ints_get(s, 4, 0) in
  let c1 = h1 >> 26 in
  let h1a = h1 & 67108863 in
  let h2a = h2 + c1 in
  let c2 = h2a >> 26 in
  let h2b = h2a & 67108863 in
  let h3a = h3 + c2 in
  let c3 = h3a >> 26 in
  let h3b = h3a & 67108863 in
  let h4a = h4 + c3 in
  let c4 = h4a >> 26 in
  let h4b = h4a & 67108863 in
  let h0a = h0 + c4 * 5 in
  let c0 = h0a >> 26 in
  let h0b = h0a & 67108863 in
  let h1b = h1a + c0 in
  let c1b = h1b >> 26 in
  let h1c = h1b & 67108863 in
  let h2c = h2b + c1b in
  // Compute h + (-p) = h + 5 - 2^130
  let g0 = h0b + 5 in
  let gc0 = g0 >> 26 in
  let g0a = g0 & 67108863 in
  let g1 = h1c + gc0 in
  let gc1 = g1 >> 26 in
  let g1a = g1 & 67108863 in
  let g2 = h2c + gc1 in
  let gc2 = g2 >> 26 in
  let g2a = g2 & 67108863 in
  let g3 = h3b + gc2 in
  let gc3 = g3 >> 26 in
  let g3a = g3 & 67108863 in
  let g4 = h4b + gc3 - 67108864 in
  let use_g = (g4 >> 63) == 0 ? 1 : 0 in
  let f0 = use_g == 1 ? g0a : h0b in
  let f1 = use_g == 1 ? g1a : h1c in
  let f2 = use_g == 1 ? g2a : h2c in
  let f3 = use_g == 1 ? g3a : h3b in
  let f4 = use_g == 1 ? g4 : h4b in
  // Assemble 4x u32 words
  let w0 = (f0 | (f1 << 26)) & 4294967295 in
  let w1 = ((f1 >> 6) | (f2 << 20)) & 4294967295 in
  let w2 = ((f2 >> 12) | (f3 << 14)) & 4294967295 in
  let w3 = ((f3 >> 18) | (f4 << 8)) & 4294967295 in
  // Add pad mod 2^128
  let p0 = ints_get(s, 14, 0) & 4294967295 in
  let p1 = ints_get(s, 15, 0) & 4294967295 in
  let p2 = ints_get(s, 16, 0) & 4294967295 in
  let p3 = ints_get(s, 17, 0) & 4294967295 in
  let t0 = w0 + p0 in
  let t1 = w1 + p1 + (t0 >> 32) in
  let t2 = w2 + p2 + (t1 >> 32) in
  let t3 = w3 + p3 + (t2 >> 32) in
  let o0 = std_cc20_store_le32(s, 96, t0) in
  let o1 = std_cc20_store_le32(o0, 100, t1) in
  let o2 = std_cc20_store_le32(o1, 104, t2) in
  let o3 = std_cc20_store_le32(o2, 108, t3) in
  ints_set(ints_set(ints_set(o3, 192, 1), 193, 0), 194, 16);

// RFC 8439 §2.5: Compute 16-byte Poly1305 tag into s[96..111].
/// [AEAD/hash crypto] std poly1305 mac run. Params: (s, key_off, key_len, msg_off, msg_len). Returns: ints (fail-closed on invalid input).
fn std_poly1305_mac_run(s:ints, key_off:int, key_len:int, msg_off:int, msg_len:int) -> ints =
  ints_len(s) < 512 ? std_cc20_fail(s, 3) :
  (key_len != 32 || msg_len < 0) ? std_cc20_fail(s, 1) :
  (key_off < 256 || key_off + 32 > ints_len(s)) ? std_cc20_fail(s, 1) :
  (msg_off < 256 || msg_off + msg_len > ints_len(s)) ? std_cc20_fail(s, 1) :
  let s0 = ints_set(s, 193, 0) in
  let s1 = iterate(std_cc20_check_byte, 32, s0, key_off) in
  ints_get(s1, 193, 0) != 0 ? s1 :
  let s2 = iterate(std_cc20_check_byte, msg_len, s1, msg_off) in
  ints_get(s2, 193, 0) != 0 ? s2 :
  // Load & clamp r (key[0..15]) into 5x26-bit limbs
  let k0 = std_cc20_load_le32(s2, key_off) & 268435455 in
  let k1 = std_cc20_load_le32(s2, key_off + 4) & 268435452 in
  let k2 = std_cc20_load_le32(s2, key_off + 8) & 268435452 in
  let k3 = std_cc20_load_le32(s2, key_off + 12) & 268435452 in
  let r0 = k0 & 67108863 in
  let r1 = ((k0 >> 26) | (k1 << 6)) & 67108863 in
  let r2 = ((k1 >> 20) | (k2 << 12)) & 67108863 in
  let r3 = ((k2 >> 14) | (k3 << 18)) & 67108863 in
  let r4 = k3 >> 8 in
  let a0 = iterate(std_cc20_zero_at, 5, s2, 0) in
  let a1 = ints_set(ints_set(ints_set(ints_set(ints_set(a0, 5, r0), 6, r1), 7, r2), 8, r3), 9, r4) in
  let a2 = ints_set(ints_set(ints_set(ints_set(a1, 10, r1 * 5), 11, r2 * 5), 12, r3 * 5), 13, r4 * 5) in
  let p0 = std_cc20_i32(std_cc20_load_le32(a2, key_off + 16)) in
  let p1 = std_cc20_i32(std_cc20_load_le32(a2, key_off + 20)) in
  let p2 = std_cc20_i32(std_cc20_load_le32(a2, key_off + 24)) in
  let p3 = std_cc20_i32(std_cc20_load_le32(a2, key_off + 28)) in
  let a3 = ints_set(ints_set(ints_set(ints_set(a2, 14, p0), 15, p1), 16, p2), 17, p3) in
  let nblocks = std_poly1305_blocks_for_len(msg_len) in
  let a4 = nblocks > 0 ? iterate(std_p1305_block_step, nblocks, a3, msg_off, msg_len) : a3 in
  std_p1305_finalize(a4);
// === end std/poly1305.gs ===

// === begin std/scram.gs ===
// Canonical GS Standard Library: std/scram (ABI v1)
// Scalar contract facade matching src/stdlib/postgres_bundle.gs (RFC 5802/7677).

/// [AEAD/hash crypto] std scram valid phase. Params: (p). Returns: int (negative/non-zero signals contract error).
fn std_scram_valid_phase(p:int) -> int =
  (p >= 1 && p <= 4) ? 1 : 0;
// === end std/scram.gs ===

// === begin std/totp.gs ===
// Canonical GS Standard Library: std/totp (ABI v1)
// RFC 4226 HOTP & RFC 6238 TOTP pure-GS zero-libc engine reusing std/hmac_sha1.
// Zero heap, zero libc, zero recursion, linear region passing.
//
// Region ABI (>= 2048 i32 words; caller inputs placed at offsets >= 2048):
//   s[0..127]     : std/sha1 workspace & output (digest s[32..51])
//   s[192..194]   : std/hmac_sha1 status (ok, err, out_len)
//   s[256..1791]  : std/hmac_sha1 message staging buffer
//   s[1920..2003] : std/hmac_sha1 key & inner digest scratch
//   s[2016]       : totp_ok (1=success, 0=error)
//   s[2017]       : totp_err (0=ok, 1=bad_bounds, 2=bad_digits, 3=short_secret,
//                             4=bad_step, 5=bad_time, 6=bad_window,
//                             7=bad_hmac, 8=bad_code, 9=mismatch_or_skew)
//   s[2018]       : totp_code (0..10^digits - 1)
//   s[2019]       : totp_digits (6..8)
//   s[2020]       : totp_matched (1=verified, 0=rejected)
//   s[2021]       : totp_matched_delta (step delta in [-window, +window] on match)
//   s[2022]       : totp_counter_hi (high 32 bits of 64-bit counter)
//   s[2023]       : totp_counter_lo (low 32 bits of 64-bit counter)
//   s[2048..]     : caller-owned key / 8B counter staging / 20B tag buffers

/// [AEAD/hash crypto] std totp default step. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_totp_default_step() -> int = 30;
/// [AEAD/hash crypto] std totp pow10. Params: (digits). Returns: int (negative/non-zero signals contract error).
fn std_totp_pow10(digits:int) -> int =
  digits == 6 ? 1000000 :
  digits == 7 ? 10000000 :
  digits == 8 ? 100000000 : 0;

// Constant-time 32-bit equality returning 1 iff a == b, 0 otherwise.
/// [AEAD/hash crypto] std totp ct eq u32. Params: (a, b). Returns: int (negative/non-zero signals contract error).
fn std_totp_ct_eq_u32(a:int, b:int) -> int =
  let d0 = u32_xor(u32_and(a, 2147483647), u32_and(b, 2147483647)) in
  let ds = u32_xor(u32_and(u32_shr(a, 31), 1), u32_and(u32_shr(b, 31), 1)) in
  let d1 = u32_or(d0, u32_shr(d0, 16)) in
  let d2 = u32_or(d1, u32_shr(d1, 8)) in
  let d3 = u32_or(d2, u32_shr(d2, 4)) in
  let d4 = u32_or(d3, u32_shr(d3, 2)) in
  let d5 = u32_or(d4, u32_shr(d4, 1)) in
  let nz = u32_or(u32_and(d5, 1), ds) in
  u32_xor(nz, 1);

/// [AEAD/hash crypto] std totp fail. Params: (s, err). Returns: ints (fail-closed on invalid input).
fn std_totp_fail(s:ints, err:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(s, 2016, 0),
          2017, err
        ),
        2018, 0
      ),
      2020, 0
    ),
    2021, 0
  );

/// [AEAD/hash crypto] std totp write be64. Params: (s, off, hi, lo). Returns: ints (fail-closed on invalid input).
fn std_totp_write_be64(s:ints, off:int, hi:int, lo:int) -> ints =
  let s0 = ints_set(s, off + 0, u32_and(u32_shr(hi, 24), 255)) in
  let s1 = ints_set(s0, off + 1, u32_and(u32_shr(hi, 16), 255)) in
  let s2 = ints_set(s1, off + 2, u32_and(u32_shr(hi, 8), 255)) in
  let s3 = ints_set(s2, off + 3, u32_and(hi, 255)) in
  let s4 = ints_set(s3, off + 4, u32_and(u32_shr(lo, 24), 255)) in
  let s5 = ints_set(s4, off + 5, u32_and(u32_shr(lo, 16), 255)) in
  let s6 = ints_set(s5, off + 6, u32_and(u32_shr(lo, 8), 255)) in
  ints_set(s6, off + 7, u32_and(lo, 255));

// RFC 4226 §5.3 Dynamic Truncation over 20-byte HMAC-SHA1 tag at s[tag_off..tag_off+19].
/// [AEAD/hash crypto] std totp dt. Params: (s, tag_off). Returns: int (negative/non-zero signals contract error).
fn std_totp_dt(s:ints, tag_off:int) -> int =
  let off = u32_and(ints_get(s, tag_off + 19, 0), 15) in
  let b0 = u32_and(ints_get(s, tag_off + off + 0, 0), 127) in
  let b1 = u32_and(ints_get(s, tag_off + off + 1, 0), 255) in
  let b2 = u32_and(ints_get(s, tag_off + off + 2, 0), 255) in
  let b3 = u32_and(ints_get(s, tag_off + off + 3, 0), 255) in
  u32_or(u32_or(u32_shl(b0, 24), u32_shl(b1, 16)), u32_or(u32_shl(b2, 8), b3));

// RFC 4226 HOTP(K, C) with 64-bit counter (ctr_hi, ctr_lo) and 6..8 digits.
// msg_off >= 2048 (8-word staging buffer for big-endian counter), tag_off >= 0 (20-word tag output).
/// [AEAD/hash crypto] std hotp run. Params: (s, key_ol, ctr_hi, ctr_lo, dig_msg_tag). Returns: ints (fail-closed on invalid input).
fn std_hotp_run(s:ints, key_ol:int, ctr_hi:int, ctr_lo:int, dig_msg_tag:int) -> ints =
  let key_off = key_ol & 4294967295 in
  let key_len = (key_ol >> 32) & 4294967295 in
  let digits = dig_msg_tag & 1048575 in
  let msg_off = (dig_msg_tag >> 20) & 1048575 in
  let tag_off = (dig_msg_tag >> 40) & 1048575 in
  let cap = ints_len(s) in
  (cap < 2048 || key_off < 2048 || msg_off < 2048 || tag_off < 0 ||
   key_len < 0 || key_off + key_len > cap || msg_off + 8 > cap || tag_off + 20 > cap) ?
    std_totp_fail(s, 1) :
  (digits < 6 || digits > 8) ?
    std_totp_fail(s, 2) :
  key_len < 10 ?
    std_totp_fail(s, 3) :
  let s0 = std_totp_write_be64(s, msg_off, ctr_hi, ctr_lo) in
  let s1 = std_hmac_sha1_run(s0, key_off, key_len, msg_off, 8, tag_off) in
  ints_get(s1, 192, 0) != 1 ?
    std_totp_fail(s1, 7) :
  let bin = std_totp_dt(s1, tag_off) in
  let modv = std_totp_pow10(digits) in
  let code = bin % modv in
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(s1, 2016, 1),
            2017, 0
          ),
          2018, code
        ),
        2019, digits
      ),
      2022, ctr_hi
    ),
    2023, ctr_lo
  );

// RFC 6238 TOTP(K, T) = HOTP(K, floor((now_ts - t0) / step)).
// Handles full 64-bit timestamps (including T=20000000000) via integer division.
/// [AEAD/hash crypto] std totp run. Params: (s, key_ol, now_ts, t0, step, dig_msg_tag). Returns: ints (fail-closed on invalid input).
fn std_totp_run(s:ints, key_ol:int, now_ts:int, t0:int, step:int, dig_msg_tag:int) -> ints =
  step <= 0 ? std_totp_fail(s, 4) :
  now_ts < t0 ? std_totp_fail(s, 5) :
  let ctr = (now_ts - t0) / step in
  let ctr_hi = u32_and(ctr / 4294967296, 2147483647) in
  let ctr_lo = u32_and(ctr % 4294967296, -1) in
  std_hotp_run(s, key_ol, ctr_hi, ctr_lo, dig_msg_tag);

// Constant-time scan step for window validation across delta = -window..+window.
// Always evaluates every step in the window without early return.
/// [AEAD/hash crypto] std totp win step. Params: (s, i, base_ctr, w_dig_exp, k_kl_m_t). Returns: ints (fail-closed on invalid input).
fn std_totp_win_step(s:ints, i:int, base_ctr:int, w_dig_exp:int, k_kl_m_t:int) -> ints =
  let window = w_dig_exp & 15 in
  let digits = (w_dig_exp >> 4) & 15 in
  let expected_code = (w_dig_exp >> 8) & 268435455 in
  let key_off = k_kl_m_t & 65535 in
  let key_len = (k_kl_m_t >> 16) & 65535 in
  let msg_off = (k_kl_m_t >> 32) & 65535 in
  let tag_off = (k_kl_m_t >> 48) & 65535 in
  let delta = i - window in
  let cand_ctr = base_ctr + delta in
  cand_ctr < 0 ? s :
  let ctr_hi = u32_and(cand_ctr / 4294967296, 2147483647) in
  let ctr_lo = u32_and(cand_ctr % 4294967296, -1) in
  let s1 = std_hotp_run(s, ((key_off & 4294967295) | ((key_len & 4294967295) << 32)), ctr_hi, ctr_lo, ((digits & 1048575) | ((msg_off & 1048575) << 20) | ((tag_off & 1048575) << 40))) in
  let ok = ints_get(s1, 2016, 0) in
  let got = ints_get(s1, 2018, -1) in
  let hit = u32_and(ok, std_totp_ct_eq_u32(got, expected_code)) in
  let prev_m = ints_get(s1, 2020, 0) in
  let prev_d = ints_get(s1, 2021, 0) in
  let new_m = u32_or(prev_m, hit) in
  let new_d = hit == 1 ? delta : prev_d in
  ints_set(ints_set(s1, 2020, new_m), 2021, new_d);

// Validates expected_code against TOTP(K, now_ts) within symmetric step window [-window, +window].
// Fail-closed: rejects invalid step/time/window/digits/short secret/out-of-range code/skew out of window.
/// [AEAD/hash crypto] std totp verify window. Params: (s, k_kl_m_t, now_ts, t0, step, w_dig_exp). Returns: ints (fail-closed on invalid input).
fn std_totp_verify_window(s:ints, k_kl_m_t:int, now_ts:int, t0:int, step:int, w_dig_exp:int) -> ints =
  let key_off = k_kl_m_t & 65535 in
  let key_len = (k_kl_m_t >> 16) & 65535 in
  let msg_off = (k_kl_m_t >> 32) & 65535 in
  let tag_off = (k_kl_m_t >> 48) & 65535 in
  let window = w_dig_exp & 15 in
  let digits = (w_dig_exp >> 4) & 15 in
  let expected_code = (w_dig_exp >> 8) & 268435455 in
  let cap = ints_len(s) in
  (cap < 2048 || key_off < 2048 || msg_off < 2048 || tag_off < 0 ||
   key_len < 0 || key_off + key_len > cap || msg_off + 8 > cap || tag_off + 20 > cap) ?
    std_totp_fail(s, 1) :
  (digits < 6 || digits > 8) ?
    std_totp_fail(s, 2) :
  key_len < 10 ?
    std_totp_fail(s, 3) :
  step <= 0 ?
    std_totp_fail(s, 4) :
  now_ts < t0 ?
    std_totp_fail(s, 5) :
  (window < 0 || window > 10) ?
    std_totp_fail(s, 6) :
  let modv = std_totp_pow10(digits) in
  (expected_code < 0 || expected_code >= modv) ?
    std_totp_fail(s, 8) :
  let base_ctr = (now_ts - t0) / step in
  let s0 = ints_set(ints_set(s, 2020, 0), 2021, 0) in
  let s1 = iterate(
    std_totp_win_step,
    2 * window + 1,
    s0,
    base_ctr,
    w_dig_exp,
    k_kl_m_t
  ) in
  let matched = ints_get(s1, 2020, 0) in
  matched == 1 ?
    ints_set(ints_set(ints_set(s1, 2016, 1), 2017, 0), 2018, expected_code) :
    std_totp_fail(s1, 9);
// === end std/totp.gs ===


// --- merged from std/crypto_kdf_mac.gs ---
// Consolidated pure-GS domain module: std/crypto_kdf_mac.gs
// Members: std/hkdf.gs, std/hkdf_sha512.gs, std/hmac.gs, std/hmac_sha1.gs, std/hmac_sha512.gs, std/hmac_tag_cmp.gs, std/pbkdf2.gs

// === begin std/hkdf.gs ===
// Canonical GS Standard Library: std/hkdf (ABI v1)
// RFC 5869 HKDF-SHA256 Extract+Expand contract facade + full byte-stream engine.
// Reuses std/hmac (RFC 2104) with zero heap and zero libc.
//
// Region ABI (>= 4096 i32 words):
//   s[0..2047]    : std/hmac & std/sha256 scratch/output (s[96..127], ok=s[192], err=s[193], out_len=s[194])
//   s[2048..]     : caller-owned salt/PRK/IKM/info/OKM buffers
//   Internal Expand scratch (safe from caller buffers in 2048..3487):
//     s[3488..3519] : T(i-1) (32 bytes)
//     s[3520..4063] : T(i-1) || info || counter_byte (up to 32 + 512 + 1 = 545 bytes)
//
// Error codes (s[193]): 0=ok, 1=bad_len/bounds, 2=bad_byte, 3=bad_region

/// [AEAD/hash crypto] std hkdf sha256 max okm len. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_hkdf_sha256_max_okm_len() -> int = 8160;
/// [AEAD/hash crypto] std hkdf okm len ok. Params: (l). Returns: int (negative/non-zero signals contract error).
fn std_hkdf_okm_len_ok(l:int) -> int = (l >= 0 && l <= 8160) ? 1 : 0;

// ---- Byte-stream RFC 5869 HKDF-SHA256 Extract + Expand ----

// RFC 5869 §2.2: PRK = HMAC-SHA256(salt, IKM).
// Writes 32-byte PRK into s[96..127], sets s[192]=1, s[193]=0, s[194]=32.
// Empty salt (salt_len == 0) is equivalent to 32 zero bytes in HMAC-SHA256.
/// [AEAD/hash crypto] std hkdf extract run. Params: (s, salt_off, salt_len, ikm_off, ikm_len). Returns: ints (fail-closed on invalid input).
fn std_hkdf_extract_run(s:ints, salt_off:int, salt_len:int, ikm_off:int, ikm_len:int) -> ints =
  std_hmac_sha256_run(s, salt_off, salt_len, ikm_off, ikm_len);

// Internal Expand block step (k = 0..n-1, counter = k + 1).
/// [AEAD/hash crypto] std hkdf expand step. Params: (s, k, prk_ol, info_ol, okm_ol). Returns: ints (fail-closed on invalid input).
fn std_hkdf_expand_step(s:ints, k:int, prk_ol:int, info_ol:int, okm_ol:int) -> ints =
  let prk_off = prk_ol & 4294967295 in
  let prk_len = (prk_ol >> 32) & 4294967295 in
  let info_off = info_ol & 4294967295 in
  let info_len = (info_ol >> 32) & 4294967295 in
  let okm_off = okm_ol & 4294967295 in
  let okm_len = (okm_ol >> 32) & 4294967295 in
  ints_get(s, 192, 0) != 1 && k > 0 ? s :
  let ctr = k + 1 in
  let prev_len = k == 0 ? 0 : 32 in
  let s0 = prev_len == 0 ? s : iterate(std_cc20_copy_at, 32, s, 3488, 3520) in
  let s1 = iterate(std_cc20_copy_at, info_len, s0, info_off, 3520 + prev_len) in
  let s2 = ints_set(s1, 3520 + prev_len + info_len, ctr) in
  let mlen = prev_len + info_len + 1 in
  let s3 = std_hmac_sha256_run(s2, prk_off, prk_len, 3520, mlen) in
  ints_get(s3, 192, 0) != 1 ? s3 :
  let s4 = iterate(std_cc20_copy_at, 32, s3, 96, 3488) in
  let out_base = k * 32 in
  let rem = okm_len - out_base in
  let take = rem < 32 ? rem : 32 in
  iterate(std_cc20_copy_at, take, s4, 96, okm_off + out_base);

// RFC 5869 §2.3: Expand(PRK, info, L) -> OKM at s[okm_off .. okm_off + okm_len - 1].
// Uses internal scratch at s[3488..4063]; caller buffers must lie within s[2048..3487].
// Sets s[192]=1, s[193]=0, s[194]=okm_len on success.
/// [AEAD/hash crypto] std hkdf expand run. Params: (s, prk_ol, info_ol, okm_ol). Returns: ints (fail-closed on invalid input).
fn std_hkdf_expand_run(s:ints, prk_ol:int, info_ol:int, okm_ol:int) -> ints =
  let prk_off = prk_ol & 4294967295 in
  let prk_len = (prk_ol >> 32) & 4294967295 in
  let info_off = info_ol & 4294967295 in
  let info_len = (info_ol >> 32) & 4294967295 in
  let okm_off = okm_ol & 4294967295 in
  let okm_len = (okm_ol >> 32) & 4294967295 in
  ints_len(s) < 4096 ? std_cc20_fail(s, 3) :
  (std_hkdf_okm_len_ok(okm_len) == 0 || prk_len < 0 || prk_len > 1024 || info_len < 0 || info_len > 512) ?
    std_cc20_fail(s, 1) :
  (prk_off < 2048 || prk_off + prk_len > 3488) ? std_cc20_fail(s, 1) :
  (info_off < 2048 || info_off + info_len > 3488) ? std_cc20_fail(s, 1) :
  (okm_off < 2048 || okm_off + okm_len > 3488) ? std_cc20_fail(s, 1) :
  okm_len == 0 ? ints_set(ints_set(ints_set(s, 192, 1), 193, 0), 194, 0) :
  let n = (okm_len + 31) / 32 in
  let s0 = ints_set(ints_set(s, 192, 1), 193, 0) in
  let s1 = iterate(std_hkdf_expand_step, n, s0, prk_ol, info_ol, okm_ol) in
  ints_get(s1, 192, 0) != 1 ? s1 :
  ints_set(ints_set(ints_set(s1, 192, 1), 193, 0), 194, okm_len);

// Full RFC 5869 HKDF-SHA256 (Extract then Expand).
// Note: prk_tmp_off must be in [2048..3487] and disjoint from info/okm (e.g. 3456).
/// [AEAD/hash crypto] std hkdf sha256 run. Params: (s, salt_ol, ikm_ol, info_ol, prk_tmp_off, okm_ol). Returns: ints (fail-closed on invalid input).
fn std_hkdf_sha256_run(s:ints, salt_ol:int, ikm_ol:int, info_ol:int, prk_tmp_off:int, okm_ol:int) -> ints =
  let salt_off = salt_ol & 4294967295 in
  let salt_len = (salt_ol >> 32) & 4294967295 in
  let ikm_off = ikm_ol & 4294967295 in
  let ikm_len = (ikm_ol >> 32) & 4294967295 in
  let info_off = info_ol & 4294967295 in
  let info_len = (info_ol >> 32) & 4294967295 in
  let okm_off = okm_ol & 4294967295 in
  let okm_len = (okm_ol >> 32) & 4294967295 in
  ints_len(s) < 4096 ? std_cc20_fail(s, 3) :
  (prk_tmp_off < 2048 || prk_tmp_off + 32 > 3488) ? std_cc20_fail(s, 1) :
  let e = std_hkdf_extract_run(s, salt_off, salt_len, ikm_off, ikm_len) in
  ints_get(e, 192, 0) != 1 ? e :
  let e1 = iterate(std_cc20_copy_at, 32, e, 96, prk_tmp_off) in
  std_hkdf_expand_run(e1, ((prk_tmp_off & 4294967295) | ((32 & 4294967295) << 32)), info_ol, okm_ol);
// === end std/hkdf.gs ===

// === begin std/hkdf_sha512.gs ===
// Canonical GS Standard Library: std/hkdf_sha512 (ABI v1)
// RFC 5869 HKDF-SHA512 Extract+Expand contract facade reusing std/hmac_sha512.

/// [AEAD/hash crypto] std hkdf sha512 max okm len. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_hkdf_sha512_max_okm_len() -> int = 16320;
/// [AEAD/hash crypto] std hkdf sha512 blocks needed. Params: (l). Returns: int (negative/non-zero signals contract error).
fn std_hkdf_sha512_blocks_needed(l:int) -> int = std_chacha20_blocks_needed(l);
/// [AEAD/hash crypto] std hkdf sha512 okm len ok. Params: (l). Returns: int (negative/non-zero signals contract error).
fn std_hkdf_sha512_okm_len_ok(l:int) -> int = (l >= 0 && l <= 16320) ? 1 : 0;
// === end std/hkdf_sha512.gs ===

// === begin std/hmac.gs ===
// Canonical GS Standard Library: std/hmac (ABI v1)
// RFC 2104 HMAC-SHA256 scalar contract facade + full byte-stream engine.
// Reuses std/sha256 (FIPS 180-4) with zero heap and zero libc.
//
// Region ABI (>= 2048 i32 words; caller inputs placed at offsets >= 2048):
//   s[0..194]     : std/sha256 workspace & output (digest s[96..127], ok=s[192], err=s[193], out_len=s[194])
//   s[256..1791]  : std/sha256 message staging buffer
//   s[1920..1983] : normalized 64-byte key K0
//   s[1984..2015] : inner 32-byte digest scratch
//   s[2048..]     : caller-owned key/msg buffers (never clobbered)
//
// Error codes (s[193]): 0=ok, 1=bad_len/bounds, 2=bad_byte, 3=bad_region

/// [AEAD/hash crypto] std hmac ipad byte. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_hmac_ipad_byte() -> int = 54;
/// [AEAD/hash crypto] std hmac opad byte. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_hmac_opad_byte() -> int = 92;
/// [AEAD/hash crypto] std hmac blocks needed. Params: (out_len). Returns: int (negative/non-zero signals contract error).
fn std_hmac_blocks_needed(out_len:int) -> int = out_len > 0 ? ((out_len + 31) / 32) : 0;

// ---- Byte-stream RFC 2104 HMAC-SHA256 engine ----

/// [AEAD/hash crypto] std hmac xor pad step. Params: (s, i, pad). Returns: ints (fail-closed on invalid input).
fn std_hmac_xor_pad_step(s:ints, i:int, pad:int) -> ints =
  ints_set(s, 256 + i, u32_xor(u32(ints_get(s, 1920 + i, 0)), u32(pad)));

/// [AEAD/hash crypto] std hmac prepare key. Params: (s, key_off, key_len). Returns: ints (fail-closed on invalid input).
fn std_hmac_prepare_key(s:ints, key_off:int, key_len:int) -> ints =
  let z = iterate(std_cc20_zero_at, 64, s, 1920) in
  key_len > 64 ? (
    let c = iterate(std_cc20_copy_at, key_len, z, key_off, 256) in
    let h = std_sha256_digest_bytes_run(c, 256, key_len) in
    ints_get(h, 192, 0) != 1 ? h :
    iterate(std_cc20_copy_at, 32, h, 96, 1920)
  ) : iterate(std_cc20_copy_at, key_len, z, key_off, 1920);

/// [AEAD/hash crypto] std hmac sha256 run. Params: (s, key_off, key_len, msg_off, msg_len). Returns: ints (fail-closed on invalid input).
fn std_hmac_sha256_run(s:ints, key_off:int, key_len:int, msg_off:int, msg_len:int) -> ints =
  ints_len(s) < 2048 ? std_cc20_fail(s, 3) :
  (key_len < 0 || key_len > 1024 || msg_len < 0 || msg_len > 1024) ? std_cc20_fail(s, 1) :
  (key_off < 2048 || key_off + key_len > ints_len(s)) ? std_cc20_fail(s, 1) :
  (msg_off < 2048 || msg_off + msg_len > ints_len(s)) ? std_cc20_fail(s, 1) :
  let s0 = ints_set(s, 193, 0) in
  let s1 = iterate(std_cc20_check_byte, key_len, s0, key_off) in
  ints_get(s1, 193, 0) != 0 ? s1 :
  let s2 = iterate(std_cc20_check_byte, msg_len, s1, msg_off) in
  ints_get(s2, 193, 0) != 0 ? s2 :
  let s3 = std_hmac_prepare_key(s2, key_off, key_len) in
  ints_get(s3, 193, 0) != 0 ? s3 :
  let i0 = iterate(std_hmac_xor_pad_step, 64, s3, 54) in
  let i1 = iterate(std_cc20_copy_at, msg_len, i0, msg_off, 320) in
  let i2 = std_sha256_digest_bytes_run(i1, 256, 64 + msg_len) in
  ints_get(i2, 192, 0) != 1 ? i2 :
  let i3 = iterate(std_cc20_copy_at, 32, i2, 96, 1984) in
  let o0 = iterate(std_hmac_xor_pad_step, 64, i3, 92) in
  let o1 = iterate(std_cc20_copy_at, 32, o0, 1984, 320) in
  std_sha256_digest_bytes_run(o1, 256, 96);

// Constant-time 32-byte tag comparison (1=equal, 0=mismatch or out of bounds).
/// [AEAD/hash crypto] std hmac ct diff step. Params: (acc, i, s, a_off, b_off). Returns: int (negative/non-zero signals contract error).
fn std_hmac_ct_diff_step(acc:int, i:int, s:ints, a_off:int, b_off:int) -> int =
  u32_or(acc, u32_xor(u32(ints_get(s, a_off + i, 0)), u32(ints_get(s, b_off + i, 0))));

/// [AEAD/hash crypto] std hmac ct eq 32. Params: (s, a_off, b_off). Returns: int (negative/non-zero signals contract error).
fn std_hmac_ct_eq_32(s:ints, a_off:int, b_off:int) -> int =
  (a_off < 0 || b_off < 0 || a_off + 32 > ints_len(s) || b_off + 32 > ints_len(s)) ? 0 :
  (iterate(std_hmac_ct_diff_step, 32, 0, s, a_off, b_off) == 0 ? 1 : 0);
// === end std/hmac.gs ===

// === begin std/hmac_sha1.gs ===
// Canonical GS Standard Library: std/hmac_sha1 (ABI v1)
// RFC 2104 / RFC 2202 HMAC-SHA1 byte-stream engine reusing std/sha1.
// Zero heap, zero libc.
//
// Region ABI (>= 2048 i32 words; caller inputs placed at offsets >= 2048):
//   s[0..127]     : std/sha1 workspace & output (digest s[32..51])
//   s[192]        : ok (1=success, 0=error)
//   s[193]        : err_code (0=ok, 1=bad_len/bounds, 2=bad_byte)
//   s[194]        : out_len (20 on success)
//   s[256..1791]  : message staging buffer (64B pad + up to 1472B message)
//   s[1920..1983] : normalized 64-byte key K0
//   s[1984..2003] : inner 20-byte digest scratch
//   s[2048..]     : caller-owned key/msg buffers (never clobbered)

/// [AEAD/hash crypto] std hmac sha1 xor pad step. Params: (s, i, pad_byte). Returns: ints (fail-closed on invalid input).
fn std_hmac_sha1_xor_pad_step(s:ints, i:int, pad_byte:int) -> ints =
  ints_set(s, 256 + i, u32_xor(u32_and(ints_get(s, 1920 + i, 0), 255), pad_byte));

/// [AEAD/hash crypto] std hmac sha1 norm key. Params: (s, key_off, key_len). Returns: ints (fail-closed on invalid input).
fn std_hmac_sha1_norm_key(s:ints, key_off:int, key_len:int) -> ints =
  let s0 = iterate(std_cc20_zero_at, 64, s, 1920) in
  key_len > 64 ?
    let s1 = std_sha1_run(s0, key_off, key_len) in
    iterate(std_cc20_copy_at, 20, s1, 32, 1920) :
    (key_len > 0 ? iterate(std_cc20_copy_at, key_len, s0, key_off, 1920) : s0);

// Computes RFC 2104 HMAC-SHA1(key=s[key_off..key_off+key_len-1], msg=s[msg_off..msg_off+msg_len-1]).
// Writes 20-byte tag to s[out_off..out_off+19] and sets s[192]=1, s[193]=0, s[194]=20 on success.
/// [AEAD/hash crypto] std hmac sha1 run. Params: (s, key_off, key_len, msg_off, msg_len, out_off). Returns: ints (fail-closed on invalid input).
fn std_hmac_sha1_run(s:ints, key_off:int, key_len:int, msg_off:int, msg_len:int, out_off:int) -> ints =
  let cap = ints_len(s) in
  (cap < 2048 || key_off < 2048 || msg_off < 2048 || out_off < 0 ||
   key_len < 0 || key_len > 1472 || msg_len < 0 || msg_len > 1472 ||
   key_off + key_len > cap || msg_off + msg_len > cap || out_off + 20 > cap) ?
    std_cc20_fail(s, 1) :
  let s_clr = ints_set(ints_set(ints_set(s, 192, 0), 193, 0), 194, 0) in
  let s_ck = key_len > 0 ? iterate(std_cc20_check_byte, key_len, s_clr, key_off) : s_clr in
  ints_get(s_ck, 193, 0) != 0 ? s_ck :
  let s_cm = msg_len > 0 ? iterate(std_cc20_check_byte, msg_len, s_ck, msg_off) : s_ck in
  ints_get(s_cm, 193, 0) != 0 ? s_cm :
  let s0 = std_hmac_sha1_norm_key(s_cm, key_off, key_len) in
  let s1 = iterate(std_hmac_sha1_xor_pad_step, 64, s0, 54) in
  let s2 = msg_len > 0 ? iterate(std_cc20_copy_at, msg_len, s1, msg_off, 320) : s1 in
  let s3 = std_sha1_run(s2, 256, 64 + msg_len) in
  let s4 = iterate(std_cc20_copy_at, 20, s3, 32, 1984) in
  let s5 = iterate(std_hmac_sha1_xor_pad_step, 64, s4, 92) in
  let s6 = iterate(std_cc20_copy_at, 20, s5, 1984, 320) in
  let s7 = std_sha1_run(s6, 256, 84) in
  let s8 = out_off == 32 ? s7 : iterate(std_cc20_copy_at, 20, s7, 32, out_off) in
  ints_set(ints_set(ints_set(s8, 192, 1), 193, 0), 194, 20);
// === end std/hmac_sha1.gs ===

// === begin std/hmac_sha512.gs ===
// Canonical GS Standard Library: std/hmac_sha512 (ABI v1)
// RFC 4231 / RFC 2104 HMAC-SHA512 contract facade reusing std/sha512 (block=128, digest=64).
// === end std/hmac_sha512.gs ===

// === begin std/hmac_tag_cmp.gs ===
// std/hmac_tag_cmp.gs — Constant-Time MAC Tag Comparison & Length Contract (Pure-GS)
// Enforces allowed tag lengths (16/20/32/48/64 B) and branchless diff-accumulator check.

/// [AEAD/hash crypto] hmt valid len. Params: (tag_len). Returns: bool (negative/non-zero signals contract error).
fn hmt_valid_len(tag_len: int) -> bool =
  tag_len == 16 || tag_len == 20 || tag_len == 32 || tag_len == 48 || tag_len == 64;

/// [AEAD/hash crypto] hmt ct eq u64 pair. Params: (a0, a1, b0, b1, tag_len). Returns: int (negative/non-zero signals contract error).
fn hmt_ct_eq_u64_pair(a0: int, a1: int, b0: int, b1: int, tag_len: int) -> int =
  !hmt_valid_len(tag_len) ? gs_hdr_err1() :
  (((a0 ^ b0) | (a1 ^ b1)) == 0 ? gs_hdr_ok() : gs_hdr_err2());
// === end std/hmac_tag_cmp.gs ===

// === begin std/pbkdf2.gs ===
// Canonical GS Standard Library: std/pbkdf2 (ABI v1)
// RFC 2898 / RFC 6070 PBKDF2-HMAC-SHA256 scalar contract facade + full byte-stream engine.
// Reuses std/hmac and std/sha256 with zero heap, zero libc, and precomputed
// HMAC ipad/opad SHA-256 midstates for strictly linear O(1)-AST inner loops.
//
// Region ABI (>= 4096 i32 words; caller inputs placed at offsets >= 2048):
//   s[0..194]     : std/sha256 workspace & output (ok=s[192], err=s[193], out_len=s[194])
//   s[256..1791]  : std/sha256 message staging buffer
//   s[1920..2015] : std/hmac normalized key K0 & inner digest scratch
//   s[2048..3487] : caller-owned password, salt, and derived output buffers
//   s[3488..3519] : reserved T scratch (32 bytes, kept compatible)
//   s[3520..4035] : salt || INT_32_BE(i) scratch (up to 512 + 4 bytes)
//   s[4040..4047] : T_w[0..7] (8 packed u32 words as i32 bit patterns)
//   s[4048..4055] : U_w[0..7] (8 packed u32 words as i32 bit patterns)
//   s[4064..4071] : precomputed HMAC ipad SHA-256 midstate H[0..7]
//   s[4072..4079] : precomputed HMAC opad SHA-256 midstate H[0..7]
//
// Error codes (s[193]): 0=ok, 1=bad_len/bounds/params, 2=bad_byte, 3=bad_region

/// [AEAD/hash crypto] std pbkdf2 min work words. Params: (pw_bytes, salt_bytes, out_bytes). Returns: int (negative/non-zero signals contract error).
fn std_pbkdf2_min_work_words(pw_bytes:int, salt_bytes:int, out_bytes:int) -> int =
  let pw = std_max(0, pw_bytes) in
  let sw = std_max(0, salt_bytes) in
  let ow = std_max(0, out_bytes) in
  96 + pw + sw + ow;

/// [AEAD/hash crypto] std pbkdf2 header words. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_pbkdf2_header_words() -> int = 224;

/// [AEAD/hash crypto] std pbkdf2 words. Params: (password_bytes, salt_bytes, length). Returns: int (negative/non-zero signals contract error).
fn std_pbkdf2_words(password_bytes:int, salt_bytes:int, length:int) -> int =
  std_pbkdf2_header_words() +
  std_max(0, (length + 3) / 4) +
  std_max(0, (password_bytes + 3) / 4) +
  std_max(0, (salt_bytes + 3) / 4);

/// [AEAD/hash crypto] std pbkdf2 params ok. Params: (iterations, out_len). Returns: int (negative/non-zero signals contract error).
fn std_pbkdf2_params_ok(iterations:int, out_len:int) -> int =
  (iterations > 0 && out_len > 0 && out_len <= 1048576) ? 1 : 0;

// ---- Byte-stream RFC 2898 / RFC 6070 PBKDF2-HMAC-SHA256 engine ----

/// [AEAD/hash crypto] std pbkdf2 xor w step. Params: (s, i, src, dst). Returns: ints (fail-closed on invalid input).
fn std_pbkdf2_xor_w_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, std_sha256_i32(u32_xor(u32(ints_get(s, dst + i, 0)), u32(ints_get(s, src + i, 0)))));

/// [AEAD/hash crypto] std pbkdf2 pack u to word. Params: (s, i, src, dst). Returns: ints (fail-closed on invalid input).
fn std_pbkdf2_pack_u_to_word(s:ints, i:int, src:int, dst:int) -> ints =
  let o = src + i * 4 in
  let b0 = u32_and(ints_get(s, o, 0), 255) in
  let b1 = u32_and(ints_get(s, o + 1, 0), 255) in
  let b2 = u32_and(ints_get(s, o + 2, 0), 255) in
  let b3 = u32_and(ints_get(s, o + 3, 0), 255) in
  let w = u32_or(u32_or(u32_shl(b0, 24), u32_shl(b1, 16)),
                 u32_or(u32_shl(b2, 8), b3)) in
  ints_set(s, dst + i, std_sha256_i32(w));

/// [AEAD/hash crypto] std pbkdf2 emit byte step. Params: (s, i, w_off, out_base). Returns: ints (fail-closed on invalid input).
fn std_pbkdf2_emit_byte_step(s:ints, i:int, w_off:int, out_base:int) -> ints =
  let w = u32(ints_get(s, w_off + (i / 4), 0)) in
  let sh = (3 - (i % 4)) * 8 in
  ints_set(s, out_base + i, u32_and(u32_shr(w, sh), 255));

// Precompute SHA-256 midstate for a 64-byte HMAC pad block (K0 ^ pad).
// Assumes K[0..63] is initialized in s[32..95] and K0 is in s[1920..1983].
/// [AEAD/hash crypto] std pbkdf2 precompute mid. Params: (s, pad, dst_off). Returns: ints (fail-closed on invalid input).
fn std_pbkdf2_precompute_mid(s:ints, pad:int, dst_off:int) -> ints =
  let s0 = std_sha256_init_iv(s) in
  let s1 = iterate(std_hmac_xor_pad_step, 64, s0, pad) in
  let s2 = iterate(std_sha256_load_be_word, 16, s1, 256) in
  let s3 = std_sha256_compress(s2) in
  iterate(std_cc20_copy_at, 8, s3, 0, dst_off);

// Compress one 32-byte block (8 packed words at w_off) on top of a 64-byte
// midstate at mid_off (total message length = 96 bytes = 768 bits).
// Reads w_off into W[0..7] BEFORE loading mid_off into H[0..7] so w_off=0 is safe.
/// [AEAD/hash crypto] std pbkdf2 hmac32 fast. Params: (s, mid_off, w_off). Returns: ints (fail-closed on invalid input).
fn std_pbkdf2_hmac32_fast(s:ints, mid_off:int, w_off:int) -> ints =
  let s0 = iterate(std_cc20_copy_at, 8, s, w_off, 16) in
  let s1 = iterate(std_cc20_copy_at, 8, s0, mid_off, 0) in
  let s2 = ints_set(s1, 24, -2147483648) in
  let s3 = iterate(std_cc20_zero_at, 6, s2, 25) in
  let s4 = ints_set(s3, 31, 768) in
  std_sha256_compress(s4);

/// [AEAD/hash crypto] std pbkdf2 iter step. Params: (s, j). Returns: ints (fail-closed on invalid input).
fn std_pbkdf2_iter_step(s:ints, j:int) -> ints =
  let s1 = std_pbkdf2_hmac32_fast(s, 4064, 4048) in
  let s2 = std_pbkdf2_hmac32_fast(s1, 4072, 0) in
  let s3 = iterate(std_cc20_copy_at, 8, s2, 0, 4048) in
  iterate(std_pbkdf2_xor_w_step, 8, s3, 0, 4040);

/// [AEAD/hash crypto] std pbkdf2 block step. Params: (s, b). Returns: ints (fail-closed on invalid input).
fn std_pbkdf2_block_step(s:ints, b:int) -> ints =
  ints_get(s, 192, 0) != 1 && b > 0 ? s :
  let pw_off = ints_get(s, 4056, 0) in
  let pw_len = ints_get(s, 4057, 0) in
  let salt_off = ints_get(s, 4058, 0) in
  let salt_len = ints_get(s, 4059, 0) in
  let iterations = ints_get(s, 4060, 0) in
  let out_off = ints_get(s, 4061, 0) in
  let out_len = ints_get(s, 4062, 0) in
  let idx = b + 1 in
  let s0 = iterate(std_cc20_copy_at, salt_len, s, salt_off, 3520) in
  let s1 = ints_set(s0, 3520 + salt_len, (idx >> 24) & 255) in
  let s2 = ints_set(s1, 3520 + salt_len + 1, (idx >> 16) & 255) in
  let s3 = ints_set(s2, 3520 + salt_len + 2, (idx >> 8) & 255) in
  let s4 = ints_set(s3, 3520 + salt_len + 3, idx & 255) in
  let u1 = std_hmac_sha256_run(s4, pw_off, pw_len, 3520, salt_len + 4) in
  ints_get(u1, 192, 0) != 1 ? u1 :
  let tw = iterate(std_pbkdf2_pack_u_to_word, 8, u1, 96, 4040) in
  let uw = iterate(std_cc20_copy_at, 8, tw, 4040, 4048) in
  let done = iterations > 1 ? iterate(std_pbkdf2_iter_step, iterations - 1, uw) : uw in
  let out_base = b * 32 in
  let rem = out_len - out_base in
  let take = rem < 32 ? rem : 32 in
  iterate(std_pbkdf2_emit_byte_step, take, done, 4040, out_off + out_base);

// RFC 2898 §5.2 PBKDF2-HMAC-SHA256.
// Writes out_len derived bytes into s[out_off .. out_off + out_len - 1].
// Caller buffers (password, salt, output) must lie within s[2048..3487].
// Sets s[192]=1, s[193]=0, s[194]=out_len on success.
/// [AEAD/hash crypto] std pbkdf2 sha256 run. Params: (s, pw_ol, salt_ol, iterations, out_ol). Returns: ints (fail-closed on invalid input).
fn std_pbkdf2_sha256_run(s:ints, pw_ol:int, salt_ol:int, iterations:int, out_ol:int) -> ints =
  let pw_off = pw_ol & 4294967295 in
  let pw_len = (pw_ol >> 32) & 4294967295 in
  let salt_off = salt_ol & 4294967295 in
  let salt_len = (salt_ol >> 32) & 4294967295 in
  let out_off = out_ol & 4294967295 in
  let out_len = (out_ol >> 32) & 4294967295 in
  ints_len(s) < 4096 ? std_cc20_fail(s, 3) :
  (std_pbkdf2_params_ok(iterations, out_len) == 0 || pw_len < 0 || pw_len > 1024 || salt_len < 0 || salt_len > 512) ?
    std_cc20_fail(s, 1) :
  (pw_off < 2048 || pw_off + pw_len > 3488) ? std_cc20_fail(s, 1) :
  (salt_off < 2048 || salt_off + salt_len > 3488) ? std_cc20_fail(s, 1) :
  (out_off < 2048 || out_off + out_len > 3488) ? std_cc20_fail(s, 1) :
  let v0 = ints_set(s, 193, 0) in
  let v1 = iterate(std_cc20_check_byte, pw_len, v0, pw_off) in
  ints_get(v1, 193, 0) != 0 ? v1 :
  let v2 = iterate(std_cc20_check_byte, salt_len, v1, salt_off) in
  ints_get(v2, 193, 0) != 0 ? v2 :
  let k0 = std_hmac_prepare_key(v2, pw_off, pw_len) in
  ints_get(k0, 193, 0) != 0 && pw_len > 64 ? k0 :
  let k1 = std_sha256_init(k0) in
  let m1 = std_pbkdf2_precompute_mid(k1, 54, 4064) in
  let m2 = std_pbkdf2_precompute_mid(m1, 92, 4072) in
  let nblocks = (out_len + 31) / 32 in
  let p0 = ints_set(ints_set(ints_set(m2, 4056, pw_off), 4057, pw_len), 4058, salt_off) in
  let p1 = ints_set(ints_set(ints_set(p0, 4059, salt_len), 4060, iterations), 4061, out_off) in
  let p2 = ints_set(p1, 4062, out_len) in
  let s0 = ints_set(ints_set(p2, 192, 1), 193, 0) in
  let s1 = iterate(std_pbkdf2_block_step, nblocks, s0) in
  ints_get(s1, 192, 0) != 1 ? s1 :
  ints_set(ints_set(ints_set(s1, 192, 1), 193, 0), 194, out_len);
// === end std/pbkdf2.gs ===

/// Restore public zero-arg constant getters removed during Phase 0.4h dedup (for tasks-v2-corpus.gsbundle).
fn std_hmac_sha256_block_size() -> int = 64;
/// crypto aead hash helper `std_hmac_sha256_digest_size` (std hmac sha256 digest size) () -> int (pure).
fn std_hmac_sha256_digest_size() -> int = 32;
/// crypto aead hash helper `std_sha512_block_len` (std sha512 block len) () -> int (pure).
fn std_sha512_block_len() -> int = 128;
/// crypto aead hash helper `std_sha512_digest_len` (std sha512 digest len) () -> int (pure).
fn std_sha512_digest_len() -> int = 64;

/// [crypto aead hash] Restored public zero-arg const getter (Wave 2, from 29d33589).
fn std_scram_scratch_words() -> int = 288;
/// [crypto aead hash] Restored public zero-arg const getter (Wave 2, from dfaee189).
fn std_scram_phase_proof() -> int = 2;
/// [crypto aead hash] Restored public zero-arg const getter (Wave 2, from 4e6e0510).
fn std_hmac_sha512_block_len() -> int = 128;
/// [crypto aead hash] Restored public zero-arg const getter (Wave 2, from 4e6e0510).
fn std_hmac_sha512_digest_len() -> int = 64;

/// [crypto aead hash] Restored public zero-arg const getter (Wave 3, from 2907418e).
fn std_hmac_sha512_ipad() -> int = 54;
/// [crypto aead hash] Restored public zero-arg const getter (Wave 3, from 2907418e).
fn std_hmac_sha512_opad() -> int = 92;
/// [crypto aead hash] Restored public zero-arg const getter (Wave 3, from 29d33589).
fn std_hkdf_sha512_hash_len() -> int = 64;
/// [crypto aead hash] Restored public zero-arg const getter (Wave 3, from 4e6e0510).
fn std_aead_key_len() -> int = 32;
/// [crypto aead hash] Restored public zero-arg const getter (Wave 3, from 4e6e0510).
fn std_aead_nonce_len() -> int = 12;
/// [crypto aead hash] Restored public zero-arg const getter (Wave 3, from 4e6e0510).
fn std_aead_tag_len() -> int = 16;

/// [crypto aead hash] Restored public zero-arg const getter (Wave 5, from 29d33589).
fn std_pbkdf2_sha256_hash_len() -> int = 32;
/// [crypto aead hash] Restored public zero-arg const getter (Wave 5, from 29d33589).
fn std_sha256_block_bytes() -> int = 64;
/// [pem] Restored public zero-arg const getter (Wave 5, from 4e6e0510).
fn std_pem_max_label_len() -> int = 64;

/// Restored Wave 6 (984ee2e47): PBKDF2-HMAC-SHA256 block count.
fn std_pbkdf2_blocks_needed(out_len:int) -> int = out_len > 0 ? ((out_len + 31) / 32) : 0;
/// Restored Wave 6 (984ee2e47): HKDF-SHA256 expand block count.
fn std_hkdf_blocks_needed(l:int) -> int = l > 0 ? ((l + 31) / 32) : 0;
/// Restored Wave 6 (dfaee1897): minimum TOTP shared secret length in bytes.
fn std_totp_min_secret_len() -> int = 10;
/// Restored Wave 6 (dfaee1897): SHA-1 compression block size in bytes.
fn std_sha1_block_bytes() -> int = 64;
/// Restored Wave 6 (29d335895): HKDF-SHA256 digest length in bytes.
fn std_hkdf_sha256_hash_len() -> int = 32;

/// Restored Wave 7 (dfaee1897): SHA-1 digest size in bytes.
fn std_sha1_digest_bytes() -> int = 20;
/// Restored Wave 7 (dfaee1897): HMAC-SHA1 digest size in bytes.
fn std_hmac_sha1_digest_size() -> int = 20;
/// Restored Wave 7 (dfaee1897): HMAC-SHA1 block size in bytes.
fn std_hmac_sha1_block_size() -> int = 64;
/// Restored Wave 7 (dfaee1897): minimum TOTP digit count.
fn std_totp_min_digits() -> int = 6;

/// Restored Wave 8 PQC-safe std helper `std_hmac_sha1_ipad_byte`.
fn std_hmac_sha1_ipad_byte() -> int = 54;
/// Restored Wave 8 PQC-safe std helper `std_hmac_sha1_opad_byte`.
fn std_hmac_sha1_opad_byte() -> int = 92;
/// Restored Wave 8 PQC-safe std helper `std_pem_max_body_bytes`.
fn std_pem_max_body_bytes() -> int = 65536;
/// Restored Wave 8 PQC-safe std helper `std_scram_phase_authenticated`.
fn std_scram_phase_authenticated() -> int = 3;
/// Restored Wave 8 PQC-safe std helper `std_scram_phase_first`.
fn std_scram_phase_first() -> int = 1;
/// Restored Wave 8 PQC-safe std helper `std_totp_max_digits`.
fn std_totp_max_digits() -> int = 8;

/// Restored Wave 10 helper `jwt_alg_eddsa` verbatim from 4e6e0510e:std/jwt_compact.gs.
fn jwt_alg_eddsa() -> int = 2;

/// Restored Wave 10 helper `jwt_alg_none` verbatim from 4e6e0510e:std/jwt_compact.gs.
fn jwt_alg_none() -> int = 0;

/// Restored Wave 10 helper `jwt_max_token_len` verbatim from 4e6e0510e:std/jwt_compact.gs.
fn jwt_max_token_len() -> int = 8192;

/// Restored Wave 10 helper `siphash_key_bytes` verbatim from 4e6e0510e:std/siphash24.gs.
fn siphash_key_bytes() -> int = 16;

/// Restored Wave 10 helper `siphash_out_bytes` verbatim from 4e6e0510e:std/siphash24.gs.
fn siphash_out_bytes() -> int = 8;
