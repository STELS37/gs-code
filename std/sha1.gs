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

fn std_sha1_block_bytes() -> int = 64;
fn std_sha1_digest_bytes() -> int = 20;
fn std_sha1_rounds() -> int = 80;

fn std_sha1_i32(x:int) -> int =
  let v = u32(x) in v >= 2147483648 ? v - 4294967296 : v;

fn std_sha1_get(s:ints, i:int) -> int = u32(ints_get(s, i, 0));

fn std_sha1_rotl(x:int, n:int) -> int =
  u32_or(u32_shl(x, n), u32_shr(x, 32 - n));

fn std_sha1_not(x:int) -> int =
  u32_xor(x, 4294967295);

fn std_sha1_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, ints_get(s, src + i, 0));

fn std_sha1_zero_pad_step(s:ints, i:int) -> ints =
  ints_set(s, 64 + i, 0);

fn std_sha1_init_iv(s:ints) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(s, 0, std_sha1_i32(1732584193)),
          1, std_sha1_i32(4023233417)),
        2, std_sha1_i32(2562383102)),
      3, std_sha1_i32(271733878)),
    4, std_sha1_i32(3285377520));

fn std_sha1_load_word(s:ints, i:int, blk_off:int) -> ints =
  let p = blk_off + i * 4 in
  let b0 = u32_and(ints_get(s, p, 0), 255) in
  let b1 = u32_and(ints_get(s, p + 1, 0), 255) in
  let b2 = u32_and(ints_get(s, p + 2, 0), 255) in
  let b3 = u32_and(ints_get(s, p + 3, 0), 255) in
  let w = u32_or(u32_or(u32_shl(b0, 24), u32_shl(b1, 16)), u32_or(u32_shl(b2, 8), b3)) in
  ints_set(s, 16 + i, std_sha1_i32(w));

fn std_sha1_begin_work(s:ints, i:int) -> ints =
  ints_set(s, 5 + i, std_sha1_i32(std_sha1_get(s, i)));

fn std_sha1_round(s:ints, i:int) -> ints =
  let a = std_sha1_get(s, 5) in
  let b = std_sha1_get(s, 6) in
  let c = std_sha1_get(s, 7) in
  let d = std_sha1_get(s, 8) in
  let e = std_sha1_get(s, 9) in
  let j = u32_and(i, 15) in
  let w = i < 16 ? std_sha1_get(s, 16 + j) :
    std_sha1_rotl(
      u32_xor(
        u32_xor(std_sha1_get(s, 16 + u32_and(i - 3, 15)), std_sha1_get(s, 16 + u32_and(i - 8, 15))),
        u32_xor(std_sha1_get(s, 16 + u32_and(i - 14, 15)), std_sha1_get(s, 16 + j))),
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
            ints_set(s, 16 + j, std_sha1_i32(w)),
            5, std_sha1_i32(temp)),
          6, std_sha1_i32(a)),
        7, std_sha1_i32(std_sha1_rotl(b, 30))),
      8, std_sha1_i32(c)),
    9, std_sha1_i32(d));

fn std_sha1_accum(s:ints, i:int) -> ints =
  ints_set(s, i, std_sha1_i32(u32_add(std_sha1_get(s, i), std_sha1_get(s, 5 + i))));

fn std_sha1_compress_block(s:ints, blk_off:int) -> ints =
  let s0 = iterate(std_sha1_load_word, 16, s, blk_off) in
  let s1 = iterate(std_sha1_begin_work, 5, s0) in
  let s2 = iterate(std_sha1_round, 80, s1) in
  iterate(std_sha1_accum, 5, s2);

fn std_sha1_compress_step(s:ints, blk_idx:int, msg_off:int) -> ints =
  std_sha1_compress_block(s, msg_off + blk_idx * 64);

fn std_sha1_store_word(s:ints, i:int) -> ints =
  let w = std_sha1_get(s, i) in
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
  let s3 = rem > 0 ? iterate(std_sha1_copy_step, rem, s2, msg_off + full_blocks * 64, 64) : s2 in
  let s4 = ints_set(s3, 64 + rem, 128) in
  let s5 = rem <= 55 ?
    std_sha1_compress_block(std_sha1_write_bitlen(s4, safe_len), 64) :
    std_sha1_compress_block(
      std_sha1_write_bitlen(
        iterate(std_sha1_zero_pad_step, 64, std_sha1_compress_block(s4, 64)),
        safe_len),
      64) in
  iterate(std_sha1_store_word, 5, s5);
