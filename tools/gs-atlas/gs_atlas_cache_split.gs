// Canonical GS Standard Library: std/sha256 (ABI v1)
// FIPS 180-4 SHA-256 scalar contract facade + full multi-block byte-stream engine.
// Zero heap, zero libc, explicit modular u32 arithmetic.
//
// Region ABI (2048 i32 words):
//   s[0..7]      : chaining value H[0..7] (unsigned u32 stored as i32 bit pattern)
//   s[8..15]     : working state a..h
//   s[16..31]    : rolling 16-word message schedule W[0..15]
//   s[32..95]    : FIPS 180-4 round constants K[0..63]
//   s[96..127]   : output digest bytes (32 bytes, 0..255, big-endian)
//   s[128..191]  : 64-byte padding scratch block
//   s[192]       : ok (1=success, 0=error)
//   s[193]       : err_code (0=ok, 1=bad_len, 2=bad_byte, 3=bad_region)
//   s[194]       : out_len (32 on success)
//   s[256..1791] : input message bytes (up to 1536 bytes, each 0..255)

/// [sha256] std sha256 padded bytes. Params: (msg_bytes). Returns: int (negative/non-zero signals contract error).
fn std_sha256_padded_bytes(msg_bytes:int) -> int =
  let safe = std_max(0, msg_bytes) in
  ((safe + 72) / 64) * 64;

// ---- FIPS 180-4 compression core ----

/// [sha256] std sha256 i32. Params: (x). Returns: int (negative/non-zero signals contract error).
fn std_sha256_i32(x:int) -> int =
  let v = u32(x) in v >= 2147483648 ? v - 4294967296 : v;

/// [sha256] std sha256 get. Params: (s, i). Returns: int (negative/non-zero signals contract error).
fn std_sha256_get(s:ints, i:int) -> int = i >= 0 ? u32(ints_get(s, i, 0)) : 0;

/// [sha256] std sha256 small0. Params: (x). Returns: int (negative/non-zero signals contract error).
fn std_sha256_small0(x:int) -> int = u32_xor(u32_xor(u32_rotr(x, 7), u32_rotr(x, 18)), u32_shr(x, 3));
/// [sha256] std sha256 small1. Params: (x). Returns: int (negative/non-zero signals contract error).
fn std_sha256_small1(x:int) -> int = u32_xor(u32_xor(u32_rotr(x, 17), u32_rotr(x, 19)), u32_shr(x, 10));
/// [sha256] std sha256 big0. Params: (x). Returns: int (negative/non-zero signals contract error).
fn std_sha256_big0(x:int) -> int = u32_xor(u32_xor(u32_rotr(x, 2), u32_rotr(x, 13)), u32_rotr(x, 22));
/// [sha256] std sha256 big1. Params: (x). Returns: int (negative/non-zero signals contract error).
fn std_sha256_big1(x:int) -> int = u32_xor(u32_xor(u32_rotr(x, 6), u32_rotr(x, 11)), u32_rotr(x, 25));

/// [sha256] std sha256 begin. Params: (s, i). Returns: ints (fail-closed on invalid input).
fn std_sha256_begin(s:ints, i:int) -> ints =
  ints_set(s, 8 + i, std_sha256_i32(std_sha256_get(s, i)));

/// [sha256] std sha256 round. Params: (s, i). Returns: ints (fail-closed on invalid input).
fn std_sha256_round(s:ints, i:int) -> ints =
  let a = std_sha256_get(s, 8) in
  let b = std_sha256_get(s, 9) in
  let c = std_sha256_get(s, 10) in
  let d = std_sha256_get(s, 11) in
  let e = std_sha256_get(s, 12) in
  let f = std_sha256_get(s, 13) in
  let g = std_sha256_get(s, 14) in
  let h = std_sha256_get(s, 15) in
  let j = u32_and(i, 15) in
  let w = i < 16 ? std_sha256_get(s, 16 + j) :
    u32_add(
      u32_add(std_sha256_small1(std_sha256_get(s, 16 + u32_and(i - 2, 15))),
              std_sha256_get(s, 16 + u32_and(i - 7, 15))),
      u32_add(std_sha256_small0(std_sha256_get(s, 16 + u32_and(i - 15, 15))),
              std_sha256_get(s, 16 + j))) in
  let t1 = u32_add(
    u32_add(u32_add(h, std_sha256_big1(e)), u32_xor(g, u32_and(e, u32_xor(f, g)))),
    u32_add(std_sha256_get(s, 32 + i), w)) in
  let t2 = u32_add(std_sha256_big0(a), u32_or(u32_and(a, b), u32_and(c, u32_or(a, b)))) in
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(
              ints_set(
                ints_set(
                  ints_set(s, 16 + j, std_sha256_i32(w)),
                  8, std_sha256_i32(u32_add(t1, t2))),
                9, std_sha256_i32(a)),
              10, std_sha256_i32(b)),
            11, std_sha256_i32(c)),
          12, std_sha256_i32(u32_add(d, t1))),
        13, std_sha256_i32(e)),
      14, std_sha256_i32(f)),
    15, std_sha256_i32(g));

/// [sha256] std sha256 accumulate. Params: (s, i). Returns: ints (fail-closed on invalid input).
fn std_sha256_accumulate(s:ints, i:int) -> ints =
  ints_set(s, i, std_sha256_i32(u32_add(std_sha256_get(s, i), std_sha256_get(s, 8 + i))));

/// [sha256] std sha256 compress. Params: (s). Returns: ints (fail-closed on invalid input).
fn std_sha256_compress(s:ints) -> ints =
  iterate(std_sha256_accumulate, 8, iterate(std_sha256_round, 64, iterate(std_sha256_begin, 8, s)));

// ---- IV and K[0..63] initialization ----

/// [sha256] std sha256 init iv. Params: (s). Returns: ints (fail-closed on invalid input).
fn std_sha256_init_iv(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(
    ints_set(ints_set(ints_set(ints_set(s,
      0, std_sha256_i32(1779033703)),
      1, std_sha256_i32(3144134277)),
      2, std_sha256_i32(1013904242)),
      3, std_sha256_i32(2773480762)),
    4, std_sha256_i32(1359893119)),
    5, std_sha256_i32(2600822924)),
    6, std_sha256_i32(528734635)),
    7, std_sha256_i32(1541459225));

/// [sha256] std sha256 k lo. Params: (i). Returns: int (negative/non-zero signals contract error).
fn std_sha256_k_lo(i:int) -> int =
  i==0?1116352408:i==1?1899447441:i==2?3049323471:i==3?3921009573:
  i==4?961987163:i==5?1508970993:i==6?2453635748:i==7?2870763221:
  i==8?3624381080:i==9?310598401:i==10?607225278:i==11?1426881987:
  i==12?1925078388:i==13?2162078206:i==14?2614888103:i==15?3248222580:
  i==16?3835390401:i==17?4022224774:i==18?264347078:i==19?604807628:
  i==20?770255983:i==21?1249150122:i==22?1555081692:i==23?1996064986:
  i==24?2554220882:i==25?2821834349:i==26?2952996808:i==27?3210313671:
  i==28?3336571891:i==29?3584528711:i==30?113926993:338241895;

/// [sha256] std sha256 k hi. Params: (i). Returns: int (negative/non-zero signals contract error).
fn std_sha256_k_hi(i:int) -> int =
  i==32?666307205:i==33?773529912:i==34?1294757372:i==35?1396182291:
  i==36?1695183700:i==37?1986661051:i==38?2177026350:i==39?2456956037:
  i==40?2730485921:i==41?2820302411:i==42?3259730800:i==43?3345764771:
  i==44?3516065817:i==45?3600352804:i==46?4094571909:i==47?275423344:
  i==48?430227734:i==49?506948616:i==50?659060556:i==51?883997877:
  i==52?958139571:i==53?1322822218:i==54?1537002063:i==55?1747873779:
  i==56?1955562222:i==57?2024104815:i==58?2227730452:i==59?2361852424:
  i==60?2428436474:i==61?2756734187:i==62?3204031479:3329325298;

/// [sha256] std sha256 k. Params: (i). Returns: int (negative/non-zero signals contract error).
fn std_sha256_k(i:int) -> int = i < 32 ? std_sha256_k_lo(i) : std_sha256_k_hi(i);

/// [sha256] std sha256 set k. Params: (s, i). Returns: ints (fail-closed on invalid input).
fn std_sha256_set_k(s:ints, i:int) -> ints =
  ints_set(s, 32 + i, std_sha256_i32(std_sha256_k(i)));

/// [sha256] std sha256 init. Params: (s). Returns: ints (fail-closed on invalid input).
fn std_sha256_init(s:ints) -> ints =
  iterate(std_sha256_set_k, 64, std_sha256_init_iv(s));

// ---- Byte-stream helpers ----

/// [sha256] std sha256 check byte. Params: (s, i, msg_off). Returns: ints (fail-closed on invalid input).
fn std_sha256_check_byte(s:ints, i:int, msg_off:int) -> ints =
  ints_get(s, 193, 0) != 0 ? s :
  let b = ints_get(s, msg_off + i, -1) in
  (b < 0 || b > 255) ? std_cc20_fail(s, 2) : s;

/// [sha256] std sha256 load be word. Params: (s, i, base). Returns: ints (fail-closed on invalid input).
fn std_sha256_load_be_word(s:ints, i:int, base:int) -> ints =
  let o = base + i * 4 in
  let b0 = u32_and(ints_get(s, o, 0), 255) in
  let b1 = u32_and(ints_get(s, o + 1, 0), 255) in
  let b2 = u32_and(ints_get(s, o + 2, 0), 255) in
  let b3 = u32_and(ints_get(s, o + 3, 0), 255) in
  let w = u32_or(u32_or(u32_shl(b0, 24), u32_shl(b1, 16)),
                 u32_or(u32_shl(b2, 8), b3)) in
  ints_set(s, 16 + i, std_sha256_i32(w));

/// [sha256] std sha256 block step. Params: (s, blk, msg_off). Returns: ints (fail-closed on invalid input).
fn std_sha256_block_step(s:ints, blk:int, msg_off:int) -> ints =
  std_sha256_compress(iterate(std_sha256_load_be_word, 16, s, msg_off + blk * 64));

/// [sha256] std sha256 zero pad. Params: (s, i). Returns: ints (fail-closed on invalid input).
fn std_sha256_zero_pad(s:ints, i:int) -> ints =
  ints_set(s, 128 + i, 0);

/// [sha256] std sha256 copy tail. Params: (s, i, tail_off). Returns: ints (fail-closed on invalid input).
fn std_sha256_copy_tail(s:ints, i:int, tail_off:int) -> ints =
  ints_set(s, 128 + i, ints_get(s, tail_off + i, 0));

/// [sha256] std sha256 write bitlen. Params: (s, msg_len). Returns: ints (fail-closed on invalid input).
fn std_sha256_write_bitlen(s:ints, msg_len:int) -> ints =
  let bit_len = msg_len * 8 in
  let hi = bit_len / 4294967296 in
  let lo = bit_len % 4294967296 in
  ints_set(ints_set(ints_set(ints_set(
    ints_set(ints_set(ints_set(ints_set(s,
      128 + 56, u32_and(u32_shr(hi, 24), 255)),
      128 + 57, u32_and(u32_shr(hi, 16), 255)),
      128 + 58, u32_and(u32_shr(hi, 8), 255)),
      128 + 59, u32_and(hi, 255)),
    128 + 60, u32_and(u32_shr(lo, 24), 255)),
    128 + 61, u32_and(u32_shr(lo, 16), 255)),
    128 + 62, u32_and(u32_shr(lo, 8), 255)),
    128 + 63, u32_and(lo, 255));

/// [sha256] std sha256 emit word. Params: (s, i). Returns: ints (fail-closed on invalid input).
fn std_sha256_emit_word(s:ints, i:int) -> ints =
  let w = std_sha256_get(s, i) in
  let o = 96 + i * 4 in
  ints_set(ints_set(ints_set(ints_set(s,
    o,     u32_and(u32_shr(w, 24), 255)),
    o + 1, u32_and(u32_shr(w, 16), 255)),
    o + 2, u32_and(u32_shr(w, 8), 255)),
    o + 3, u32_and(w, 255));

/// [sha256] std sha256 finish pad. Params: (s, msg_off, msg_len). Returns: ints (fail-closed on invalid input).
fn std_sha256_finish_pad(s:ints, msg_off:int, msg_len:int) -> ints =
  let full_blocks = msg_len / 64 in
  let rem = msg_len % 64 in
  let tail_off = msg_off + full_blocks * 64 in
  let p0 = iterate(std_sha256_zero_pad, 64, s) in
  let p1 = iterate(std_sha256_copy_tail, rem, p0, tail_off) in
  let p2 = ints_set(p1, 128 + rem, 128) in
  rem <= 55 ? (
    let p3 = std_sha256_write_bitlen(p2, msg_len) in
    std_sha256_compress(iterate(std_sha256_load_be_word, 16, p3, 128))
  ) : (
    let p3 = std_sha256_compress(iterate(std_sha256_load_be_word, 16, p2, 128)) in
    let p4 = iterate(std_sha256_zero_pad, 64, p3) in
    let p5 = std_sha256_write_bitlen(p4, msg_len) in
    std_sha256_compress(iterate(std_sha256_load_be_word, 16, p5, 128))
  );

// Public FIPS 180-4 byte-stream entry point.
// Hashes msg_len bytes at s[msg_off .. msg_off + msg_len - 1] (0..255 each).
// Writes 32 big-endian digest bytes to s[96..127] and sets s[192]=1, s[193]=0, s[194]=32.
/// [sha256] std sha256 digest bytes run. Params: (s, msg_off, msg_len). Returns: ints (fail-closed on invalid input).
fn std_sha256_digest_bytes_run(s:ints, msg_off:int, msg_len:int) -> ints =
  ints_len(s) < 2048 ? std_cc20_fail(s, 3) :
  (msg_len < 0 || msg_len > 1536 || msg_off < 256 || msg_off + msg_len > ints_len(s)) ?
    std_cc20_fail(s, 1) :
  let s0 = ints_set(s, 193, 0) in
  let s1 = iterate(std_sha256_check_byte, msg_len, s0, msg_off) in
  ints_get(s1, 193, 0) != 0 ? s1 :
  let s2 = std_sha256_init(s1) in
  let full_blocks = msg_len / 64 in
  let s3 = iterate(std_sha256_block_step, full_blocks, s2, msg_off) in
  let s4 = std_sha256_finish_pad(s3, msg_off, msg_len) in
  let s5 = iterate(std_sha256_emit_word, 8, s4) in
  ints_set(ints_set(ints_set(s5, 192, 1), 193, 0), 194, 32);

/// Restored Wave 7 (2907418e9): SHA-256 workspace word count.
fn std_sha256_workspace_words() -> int = 96;

/// Module: shared_sha256_pure.gs — Pure-GS shared SHA-256 compression and digest helpers used across self-host pure-GS clusters. All routines avoid heap allocation and libc calls; callers supply correctly sized message/state buffers and handle explicit status/length return values.
/// Contract: comments/docstrings preserve existing ABI, effect(...) annotations, and zero-libc W^X invariants.


// Shared pure-GS zero-libc FIPS 180-4 SHA-256 helper (extracted from scripts/pure-gs/gs_release_seal.gs).
// Fast word-packed u64 implementation: zero extra RAM (1024 B ctx), 8x register-unrolled rounds,
// direct 64B-block streaming fast path in s256_update.
// Does NOT touch src/selfhost/sha256.gs.
// Context layout at `c` (1024 B):
//   c +   0 ..  31 : H[0..7] (big-endian u32, public ABI)
//   c +  32 ..  95 : block[64] (public ABI)
//   c +  96 .. 103 : total_bits (le u64)
//   c + 104 .. 111 : blen (le u64)
//   c + 128 .. 191 : working vars a..h (8x u64)
//   c + 240 .. 303 : hex64 ASCII digest output (public ABI)
//   c + 320 .. 575 : K[0..63] (packed 2x u32 LE per u64)
//   c + 640 .. 895 : W[0..63] (packed 2x u32 LE per u64)

/// Masks an integer value to 32 bits.
/// Inputs: accepts x validated against caller-provided bounds.
/// Returns: int = x & 4294967295 result (or documented error/status value on invalid input).
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn s256_m32(x:int) -> int = x & 4294967295;
/// Rotates a 32-bit value right by the given bit count.
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn s256_rotr32(x:int, n:int) -> int = s256_m32((s256_m32(x) >> n) | (s256_m32(x) << (32 - n)));
/// Byte-swaps a 32-bit word between endianness orders.
/// Inputs: accepts x validated against caller-provided bounds.
/// Returns: int = result (or documented error/status value on invalid input).
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn sspw16_s256_bswap32(x:int) -> int =
  ((x & 255) << 24) | (((x >> 8) & 255) << 16) | (((x >> 16) & 255) << 8) | ((x >> 24) & 255);
/// Converts a 4-bit nibble to its lowercase hex ASCII byte.
/// Inputs: accepts v validated against caller-provided bounds.
/// Returns: int = (v & 15) < 10 ? 48 + (v & 15) : 87 + (v & 15) result (or documented error/status value on invalid input).
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn s256_hex_nib(v:int) -> int = (v & 15) < 10 ? 48 + (v & 15) : 87 + (v & 15);

/// Reads a 32-bit word from the SHA-256 buffer by index.
effect(mmap) fn s256_get_u32(b:int, o:int) -> int =
  (buf_byte(b, o) << 24) | (buf_byte(b, o + 1) << 16) | (buf_byte(b, o + 2) << 8) | buf_byte(b, o + 3);

/// Writes a 32-bit word into the SHA-256 buffer by index.
effect(mmap) fn s256_set_u32(b:int, o:int, v:int) -> int =
  let u = s256_m32(v) in
  let _0 = buf_set_byte(b, o, (u >> 24) & 255) in
  let _1 = buf_set_byte(b, o + 1, (u >> 16) & 255) in
  let _2 = buf_set_byte(b, o + 2, (u >> 8) & 255) in
  let _3 = buf_set_byte(b, o + 3, u & 255) in
  (_0 + _1 + _2 + _3) & 0;

/// Reads a 16-bit little-endian integer from memory.
effect(mmap) fn rd_u16_le(b:int, o:int) -> int = buf_byte(b, o) | (buf_byte(b, o + 1) << 8);

/// Reads a 32-bit little-endian integer from memory.
effect(mmap) fn rd_u32_le(b:int, o:int) -> int = buf_u64(b, o) & 4294967295;

/// Reads a 64-bit little-endian integer from memory.
effect(mmap) fn rd_u64_le(b:int, o:int) -> int = buf_u64(b, o);

/// Writes a 64-bit little-endian integer to memory.
effect(mmap) fn wr_u64_le(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v) & 0;

// ---- Fast packed u32-pair helpers for K/W inside c ----
/// Loads a big-endian 32-bit message schedule word from a block pointer.
effect(mmap) fn sspw16_s256_ld_w32(b:int, base:int, idx:int) -> int =
  let q = buf_u64(b, base + ((idx >> 1) << 3)) in
  ((idx & 1) == 0 ? q : (q >> 32)) & 4294967295;

// ---- FIPS 180-4 SHA-256 ----
/// Initializes SHA-256 round constant table entries recursively.
effect(mmap) fn s256_init_k_step(st:int, i:int, c:int) -> int =
  let k0 = std_sha256_k(i * 2) & 4294967295 in
  let k1 = std_sha256_k(i * 2 + 1) & 4294967295 in
  (buf_set_u64(c, 320 + i * 8, k0 | (k1 << 32)) + st) & 0;

/// Initializes the SHA-256 state hash values and round constants.
effect(mmap) fn s256_init(c:int) -> int =
  let _k0 = iterate(s256_init_k_step, 32, 0, c) in
  let _h0 = s256_set_u32(c, 0, 1779033703) in let _h1 = s256_set_u32(c, 4, 3144134277) in
  let _h2 = s256_set_u32(c, 8, 1013904242) in let _h3 = s256_set_u32(c, 12, 2773480762) in
  let _h4 = s256_set_u32(c, 16, 1359893119) in let _h5 = s256_set_u32(c, 20, 2600822924) in
  let _h6 = s256_set_u32(c, 24, 528734635) in let _h7 = s256_set_u32(c, 28, 1541459225) in
  let _tl = buf_set_u64(c, 96, 0) in
  let _bl = buf_set_u64(c, 104, 0) in
  (_k0+_h0+_h1+_h2+_h3+_h4+_h5+_h6+_h7+_tl+_bl) & 0;

/// Expands two SHA-256 message schedule words per recursive step.
effect(mmap) fn sspw16_s256_exp_2x_s(acc:int, i:int, c:int) -> int =
  let bp = 704 + i * 16 in
  let p_m16 = buf_u64(c, bp - 64) in
  let p_m14 = buf_u64(c, bp - 56) in
  let p_m12 = buf_u64(c, bp - 48) in
  let p_m8  = buf_u64(c, bp - 32) in
  let p_m6  = buf_u64(c, bp - 24) in
  let p_m4  = buf_u64(c, bp - 16) in
  let p_m2  = buf_u64(c, bp - 8) in
  let w16a = p_m16 & 4294967295 in
  let w15a = (p_m16 >> 32) & 4294967295 in
  let w7a  = (p_m8 >> 32) & 4294967295 in
  let w2a  = p_m2 & 4294967295 in
  let w0 = (w16a + ((((w15a >> 7) | (w15a << 25)) ^ ((w15a >> 18) | (w15a << 14)) ^ (w15a >> 3)) & 4294967295) + w7a + ((((w2a >> 17) | (w2a << 15)) ^ ((w2a >> 19) | (w2a << 13)) ^ (w2a >> 10)) & 4294967295)) & 4294967295 in
  let w15b = p_m14 & 4294967295 in
  let w7b  = p_m6 & 4294967295 in
  let w2b  = (p_m2 >> 32) & 4294967295 in
  let w1 = (w15a + ((((w15b >> 7) | (w15b << 25)) ^ ((w15b >> 18) | (w15b << 14)) ^ (w15b >> 3)) & 4294967295) + w7b + ((((w2b >> 17) | (w2b << 15)) ^ ((w2b >> 19) | (w2b << 13)) ^ (w2b >> 10)) & 4294967295)) & 4294967295 in
  let _s0 = buf_set_u64(c, bp, w0 | (w1 << 32)) in
  let w15c = (p_m14 >> 32) & 4294967295 in
  let w7c  = (p_m6 >> 32) & 4294967295 in
  let w2 = (w15b + ((((w15c >> 7) | (w15c << 25)) ^ ((w15c >> 18) | (w15c << 14)) ^ (w15c >> 3)) & 4294967295) + w7c + ((((w0 >> 17) | (w0 << 15)) ^ ((w0 >> 19) | (w0 << 13)) ^ (w0 >> 10)) & 4294967295)) & 4294967295 in
  let w15d = p_m12 & 4294967295 in
  let w7d  = p_m4 & 4294967295 in
  let w3 = (w15c + ((((w15d >> 7) | (w15d << 25)) ^ ((w15d >> 18) | (w15d << 14)) ^ (w15d >> 3)) & 4294967295) + w7d + ((((w1 >> 17) | (w1 << 15)) ^ ((w1 >> 19) | (w1 << 13)) ^ (w1 >> 10)) & 4294967295)) & 4294967295 in
  let _s1 = buf_set_u64(c, bp + 8, w2 | (w3 << 32)) in
  acc + ((_s0 + _s1) & 0);

/// Executes eight unrolled SHA-256 compression rounds per step.
effect(mmap) fn sspw16_s256_rnd_8x_s(acc:int, i:int, c:int) -> int =
  let o = i * 32 in
  let k01 = buf_u64(c, 320 + o) in let k23 = buf_u64(c, 328 + o) in
  let k45 = buf_u64(c, 336 + o) in let k67 = buf_u64(c, 344 + o) in
  let w01 = buf_u64(c, 640 + o) in let w23 = buf_u64(c, 648 + o) in
  let w45 = buf_u64(c, 656 + o) in let w67 = buf_u64(c, 664 + o) in
  let a0 = buf_u64(c, 128) in let b0 = buf_u64(c, 136) in
  let c0 = buf_u64(c, 144) in let d0 = buf_u64(c, 152) in
  let e0 = buf_u64(c, 160) in let f0 = buf_u64(c, 168) in
  let g0 = buf_u64(c, 176) in let h0 = buf_u64(c, 184) in
  let t1_0 = (h0 + (((e0 >> 6) | (e0 << 26)) ^ ((e0 >> 11) | (e0 << 21)) ^ ((e0 >> 25) | (e0 << 7))) + ((e0 & f0) ^ ((e0 ^ 4294967295) & g0)) + (k01 & 4294967295) + (w01 & 4294967295)) & 4294967295 in
  let t2_0 = ((((a0 >> 2) | (a0 << 30)) ^ ((a0 >> 13) | (a0 << 19)) ^ ((a0 >> 22) | (a0 << 10))) + ((a0 & b0) ^ (a0 & c0) ^ (b0 & c0))) & 4294967295 in
  let a1 = (t1_0 + t2_0) & 4294967295 in let e1 = (d0 + t1_0) & 4294967295 in
  let t1_1 = (g0 + (((e1 >> 6) | (e1 << 26)) ^ ((e1 >> 11) | (e1 << 21)) ^ ((e1 >> 25) | (e1 << 7))) + ((e1 & e0) ^ ((e1 ^ 4294967295) & f0)) + ((k01 >> 32) & 4294967295) + ((w01 >> 32) & 4294967295)) & 4294967295 in
  let t2_1 = ((((a1 >> 2) | (a1 << 30)) ^ ((a1 >> 13) | (a1 << 19)) ^ ((a1 >> 22) | (a1 << 10))) + ((a1 & a0) ^ (a1 & b0) ^ (a0 & b0))) & 4294967295 in
  let a2 = (t1_1 + t2_1) & 4294967295 in let e2 = (c0 + t1_1) & 4294967295 in
  let t1_2 = (f0 + (((e2 >> 6) | (e2 << 26)) ^ ((e2 >> 11) | (e2 << 21)) ^ ((e2 >> 25) | (e2 << 7))) + ((e2 & e1) ^ ((e2 ^ 4294967295) & e0)) + (k23 & 4294967295) + (w23 & 4294967295)) & 4294967295 in
  let t2_2 = ((((a2 >> 2) | (a2 << 30)) ^ ((a2 >> 13) | (a2 << 19)) ^ ((a2 >> 22) | (a2 << 10))) + ((a2 & a1) ^ (a2 & a0) ^ (a1 & a0))) & 4294967295 in
  let a3 = (t1_2 + t2_2) & 4294967295 in let e3 = (b0 + t1_2) & 4294967295 in
  let t1_3 = (e0 + (((e3 >> 6) | (e3 << 26)) ^ ((e3 >> 11) | (e3 << 21)) ^ ((e3 >> 25) | (e3 << 7))) + ((e3 & e2) ^ ((e3 ^ 4294967295) & e1)) + ((k23 >> 32) & 4294967295) + ((w23 >> 32) & 4294967295)) & 4294967295 in
  let t2_3 = ((((a3 >> 2) | (a3 << 30)) ^ ((a3 >> 13) | (a3 << 19)) ^ ((a3 >> 22) | (a3 << 10))) + ((a3 & a2) ^ (a3 & a1) ^ (a2 & a1))) & 4294967295 in
  let a4 = (t1_3 + t2_3) & 4294967295 in let e4 = (a0 + t1_3) & 4294967295 in
  let t1_4 = (e1 + (((e4 >> 6) | (e4 << 26)) ^ ((e4 >> 11) | (e4 << 21)) ^ ((e4 >> 25) | (e4 << 7))) + ((e4 & e3) ^ ((e4 ^ 4294967295) & e2)) + (k45 & 4294967295) + (w45 & 4294967295)) & 4294967295 in
  let t2_4 = ((((a4 >> 2) | (a4 << 30)) ^ ((a4 >> 13) | (a4 << 19)) ^ ((a4 >> 22) | (a4 << 10))) + ((a4 & a3) ^ (a4 & a2) ^ (a3 & a2))) & 4294967295 in
  let a5 = (t1_4 + t2_4) & 4294967295 in let e5 = (a1 + t1_4) & 4294967295 in
  let t1_5 = (e2 + (((e5 >> 6) | (e5 << 26)) ^ ((e5 >> 11) | (e5 << 21)) ^ ((e5 >> 25) | (e5 << 7))) + ((e5 & e4) ^ ((e5 ^ 4294967295) & e3)) + ((k45 >> 32) & 4294967295) + ((w45 >> 32) & 4294967295)) & 4294967295 in
  let t2_5 = ((((a5 >> 2) | (a5 << 30)) ^ ((a5 >> 13) | (a5 << 19)) ^ ((a5 >> 22) | (a5 << 10))) + ((a5 & a4) ^ (a5 & a3) ^ (a4 & a3))) & 4294967295 in
  let a6 = (t1_5 + t2_5) & 4294967295 in let e6 = (a2 + t1_5) & 4294967295 in
  let t1_6 = (e3 + (((e6 >> 6) | (e6 << 26)) ^ ((e6 >> 11) | (e6 << 21)) ^ ((e6 >> 25) | (e6 << 7))) + ((e6 & e5) ^ ((e6 ^ 4294967295) & e4)) + (k67 & 4294967295) + (w67 & 4294967295)) & 4294967295 in
  let t2_6 = ((((a6 >> 2) | (a6 << 30)) ^ ((a6 >> 13) | (a6 << 19)) ^ ((a6 >> 22) | (a6 << 10))) + ((a6 & a5) ^ (a6 & a4) ^ (a5 & a4))) & 4294967295 in
  let a7 = (t1_6 + t2_6) & 4294967295 in let e7 = (a3 + t1_6) & 4294967295 in
  let t1_7 = (e4 + (((e7 >> 6) | (e7 << 26)) ^ ((e7 >> 11) | (e7 << 21)) ^ ((e7 >> 25) | (e7 << 7))) + ((e7 & e6) ^ ((e7 ^ 4294967295) & e5)) + ((k67 >> 32) & 4294967295) + ((w67 >> 32) & 4294967295)) & 4294967295 in
  let t2_7 = ((((a7 >> 2) | (a7 << 30)) ^ ((a7 >> 13) | (a7 << 19)) ^ ((a7 >> 22) | (a7 << 10))) + ((a7 & a6) ^ (a7 & a5) ^ (a6 & a5))) & 4294967295 in
  let a8 = (t1_7 + t2_7) & 4294967295 in let e8 = (a4 + t1_7) & 4294967295 in
  let _w = buf_set_u64(c, 128, a8) + buf_set_u64(c, 136, a7) + buf_set_u64(c, 144, a6) +
           buf_set_u64(c, 152, a5) + buf_set_u64(c, 160, e8) + buf_set_u64(c, 168, e7) +
           buf_set_u64(c, 176, e6) + buf_set_u64(c, 184, e5) in
  acc + (_w & 0);

/// Compresses a 64-byte SHA-256 block directly from a pointer.
effect(mmap) fn s256_compress_ptr(c:int, src:int) -> int =
  let q0 = buf_u64(src, 0) in let q1 = buf_u64(src, 8) in
  let q2 = buf_u64(src, 16) in let q3 = buf_u64(src, 24) in
  let q4 = buf_u64(src, 32) in let q5 = buf_u64(src, 40) in
  let q6 = buf_u64(src, 48) in let q7 = buf_u64(src, 56) in
  let _l =
    buf_set_u64(c, 640, sspw16_s256_bswap32(q0 & 4294967295) | (sspw16_s256_bswap32((q0 >> 32) & 4294967295) << 32)) +
    buf_set_u64(c, 648, sspw16_s256_bswap32(q1 & 4294967295) | (sspw16_s256_bswap32((q1 >> 32) & 4294967295) << 32)) +
    buf_set_u64(c, 656, sspw16_s256_bswap32(q2 & 4294967295) | (sspw16_s256_bswap32((q2 >> 32) & 4294967295) << 32)) +
    buf_set_u64(c, 664, sspw16_s256_bswap32(q3 & 4294967295) | (sspw16_s256_bswap32((q3 >> 32) & 4294967295) << 32)) +
    buf_set_u64(c, 672, sspw16_s256_bswap32(q4 & 4294967295) | (sspw16_s256_bswap32((q4 >> 32) & 4294967295) << 32)) +
    buf_set_u64(c, 680, sspw16_s256_bswap32(q5 & 4294967295) | (sspw16_s256_bswap32((q5 >> 32) & 4294967295) << 32)) +
    buf_set_u64(c, 688, sspw16_s256_bswap32(q6 & 4294967295) | (sspw16_s256_bswap32((q6 >> 32) & 4294967295) << 32)) +
    buf_set_u64(c, 696, sspw16_s256_bswap32(q7 & 4294967295) | (sspw16_s256_bswap32((q7 >> 32) & 4294967295) << 32)) in
  let _e = iterate(sspw16_s256_exp_2x_s, 12, 0, c + (_l & 0)) in
  let h0 = s256_get_u32(c, 0) in let h1 = s256_get_u32(c, 4) in
  let h2 = s256_get_u32(c, 8) in let h3 = s256_get_u32(c, 12) in
  let h4 = s256_get_u32(c, 16) in let h5 = s256_get_u32(c, 20) in
  let h6 = s256_get_u32(c, 24) in let h7 = s256_get_u32(c, 28) in
  let _cp =
    buf_set_u64(c, 128, h0) + buf_set_u64(c, 136, h1) +
    buf_set_u64(c, 144, h2) + buf_set_u64(c, 152, h3) +
    buf_set_u64(c, 160, h4) + buf_set_u64(c, 168, h5) +
    buf_set_u64(c, 176, h6) + buf_set_u64(c, 184, h7) in
  let _r = iterate(sspw16_s256_rnd_8x_s, 8, 0, c + ((_e + _cp) & 0)) in
  let _ad =
    s256_set_u32(c, 0, s256_m32(h0 + buf_u64(c, 128))) +
    s256_set_u32(c, 4, s256_m32(h1 + buf_u64(c, 136))) +
    s256_set_u32(c, 8, s256_m32(h2 + buf_u64(c, 144))) +
    s256_set_u32(c, 12, s256_m32(h3 + buf_u64(c, 152))) +
    s256_set_u32(c, 16, s256_m32(h4 + buf_u64(c, 160))) +
    s256_set_u32(c, 20, s256_m32(h5 + buf_u64(c, 168))) +
    s256_set_u32(c, 24, s256_m32(h6 + buf_u64(c, 176))) +
    s256_set_u32(c, 28, s256_m32(h7 + buf_u64(c, 184))) in
  (_r + _ad) & 0;

/// Compresses the internal 64-byte SHA-256 staging block.
effect(mmap) fn s256_compress(c:int) -> int = s256_compress_ptr(c, c + 32);

/// Processes full 64-byte SHA-256 blocks recursively.
effect(mmap) fn sspw16_s256_blk_step(acc:int, i:int, c:int) -> int =
  let src = acc & 281474976710655 in
  let _cm = s256_compress_ptr(c, src + (i << 6)) in
  src + (_cm & 0);

/// Feeds remaining bytes into the SHA-256 context recursively.
effect(mmap) fn s256_feed_step(acc:int, i:int, c:int) -> int =
  let src = acc & 281474976710655 in
  let bl = buf_u64(c, 104) in
  let _b = buf_set_byte(c, 32 + bl, buf_byte(src, i)) in
  let nbl = bl + 1 in
  nbl == 64 ?
    (let _cm = s256_compress(c + (_b & 0)) in
     let _wb = buf_set_u64(c + (_cm & 0), 104, 0) in
     src + (_wb & 0)) :
    (let _wb = buf_set_u64(c + (_b & 0), 104, nbl) in
     src + (_wb & 0));

/// Updates the running SHA-256 state with an input byte slice.
effect(mmap) fn s256_update(c:int, src:int, n:int) -> int =
  let tl = buf_u64(c, 96) + n * 8 in
  let _wt = buf_set_u64(c, 96, tl) in
  let bl = buf_u64(c, 104) in
  (bl == 0 && n >= 64) ? (
    let nblk = n >> 6 in
    let _fb = iterate(sspw16_s256_blk_step, nblk, src, c + (_wt & 0)) in
    let off = nblk << 6 in
    let rem = n - off in
    let _fr = rem > 0 ? iterate(s256_feed_step, rem, src + off, c + (_fb & 0)) : 0 in
    (_wt + _fb + _fr) & 0
  ) : (
    let _f = n > 0 ? iterate(s256_feed_step, n, src, c + (_wt & 0)) : 0 in
    (_wt + _f) & 0
  );

/// Zero-pads the trailing SHA-256 block buffer recursively.
effect(mmap) fn s256_zero_pad_step(acc:int, i:int, c:int) -> int =
  let bl = buf_u64(c, 104) in
  let _b = buf_set_byte(c, 32 + bl + i, 0) in
  acc + (_b & 0);

/// Encodes one SHA-256 digest byte as two hex ASCII characters.
effect(mmap) fn s256_hex_step(acc:int, i:int, c:int) -> int =
  let v = buf_byte(c, i) in
  let _0 = buf_set_byte(c, 240 + i * 2, s256_hex_nib(v >> 4)) in
  let _1 = buf_set_byte(c, 240 + i * 2 + 1, s256_hex_nib(v)) in
  acc + ((_0 + _1) & 0);

/// Finalizes the SHA-256 digest and writes its 64-char hex string.
effect(mmap) fn s256_final_hex(c:int) -> int =
  let bits = buf_u64(c, 96) in
  let bl0 = buf_u64(c, 104) in
  let _p1 = buf_set_byte(c, 32 + bl0, 128) in
  let bl1 = bl0 + 1 in
  let c1 = c + (_p1 & 0) in
  let _wb1 = buf_set_u64(c1, 104, bl1) in
  let c2 = bl1 > 56 ?
    (let _z = (64 - bl1) > 0 ? iterate(s256_zero_pad_step, 64 - bl1, 0, c1 + (_wb1 & 0)) : 0 in
     let _cm = s256_compress(c1 + (_z & 0)) in
     let _w0 = buf_set_u64(c1 + (_cm & 0), 104, 0) in
     c1 + (_w0 & 0)) :
    (c1 + (_wb1 & 0)) in
  let bl2 = buf_u64(c2, 104) in
  let _z2 = (56 - bl2) > 0 ? iterate(s256_zero_pad_step, 56 - bl2, 0, c2) : 0 in
  let c3 = c2 + (_z2 & 0) in
  let _t0 = s256_set_u32(c3, 88, (bits >> 32) & 4294967295) in
  let _t1 = s256_set_u32(c3, 92, bits & 4294967295) in
  let _cm = s256_compress(c3 + ((_t0 + _t1) & 0)) in
  let _hx = iterate(s256_hex_step, 32, 0, c3 + (_cm & 0)) in
  (_hx + _cm) & 0;

/// Streams one 64 KiB file chunk into SHA-256 context during iterate().
effect(fs_ro, mmap) fn s256_file_step(acc:int, i:int, b:int) -> int =
  let st = b + 2048 in
  let done = buf_u64(st, 0) in
  done != 0 ? acc :
  let fd = buf_u64(st, 8) in
  let sctx = b + 1024 in
  let rbuf = b + 131072 in
  let n = sys_read(fd, rbuf, 65536) in
  n <= 0 ? (
    let _u = buf_set_u64(st, 0, n == 0 ? 1 : 2) in
    acc + (_u & 0)
  ) : (
    let _f = s256_update(sctx, rbuf, n) in
    let _t = buf_set_u64(st, 16, buf_u64(st, 16) + n) in
    acc + ((_f + _t) & 0)
  );

/// Computes the lowercase hex SHA-256 digest of a file on disk into b+1024 context.
effect(fs_ro, mmap) fn s256_file(b:int, path_ptr:int) -> int =
  let fd = sys_openat(0 - 100, path_ptr, 655360, 0) in
  fd < 0 ? (0 - 1) :
  let sctx = b + 1024 in
  let st = b + 2048 in
  let _si = s256_init(sctx) in
  let _u0 = buf_set_u64(st, 0, 0) + buf_set_u64(st, 8, fd) + buf_set_u64(st, 16, 0) in
  let _lp = iterate(s256_file_step, 16384 + ((_si + _u0) & 0), 0, b) in
  let _cl = sys_close(fd + (_lp & 0)) in
  let done = buf_u64(st, 0) in
  done != 1 ? (0 - 1) :
  let _hx = s256_final_hex(sctx + (_cl & 0)) in
  buf_u64(st, 16) + (_hx & 0);

// Derived-cache separation prototype (Salt 295520).
// Pure-GS, zero-libc, zero-heap-growth, strict W^X content-addressed cache gate.
// Usage: gs_atlas_cache_split_295520.elf <source_file> <cache_key_file>
// Emits: "HIT <sha256>\n" (RC=0) when cache key matches source bytes,
//        "MISS <sha256>\n" (RC=0) and updates cache_key_file (0600) otherwise.

/// Compute canonical SHA-256 hex (64 bytes at ctx+240) of exact source bytes.
effect(mmap) fn cs_sha256_hex(ctx: int, buf: int, n: int) -> int =
  let a = s256_init(ctx) in
  let b = s256_update(ctx + (a & 0), buf, n) in
  let z = s256_final_hex(ctx + (b & 0)) in
  ctx + 240 + (z & 0);

/// Loop step reading up to cap bytes from fd into buf.
effect(read, mmap) fn cs_read_step(total: int, i: int, fd: int, buf: int, cap: int) -> int =
  total < 0 ? total :
  total >= cap ? total :
  let got = sys_read(fd, buf + total, cap - total) in
  got < 0 ? -1 :
  total + got;

/// Read bounded file bytes via openat(AT_FDCWD, path, O_RDONLY|O_NOFOLLOW, 0).
effect(fs_ro, read, close, mmap) fn cs_read_file(path: int, buf: int, cap: int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? -1 :
  let n = iterate(cs_read_step, 16, 0, fd, buf, cap) in
  let c = sys_close(fd) in
  n + (c & 0);

/// Compare two byte buffers for exact equality.
effect(mmap) fn cs_eq_step(ok: int, i: int, a: int, b: int) -> int =
  ok == 1 && buf_byte(a, i) == buf_byte(b, i) ? 1 : 0;

/// Check whether two byte slices of length n match identically.
effect(mmap) fn cs_eq(a: int, b: int, n: int) -> int =
  iterate(cs_eq_step, n, 1, a, b);

/// Copy one byte from src to dst at index i.
effect(mmap) fn cs_copy_step(dst: int, i: int, src: int) -> int =
  dst + (buf_set_byte(dst, i, buf_byte(src, i)) & 0);

/// Write exact bytes to fd; returns 0 on success or -1 on short/failed write.
effect(write, mmap) fn cs_write_all(fd: int, buf: int, n: int) -> int =
  let w = sys_write(fd, buf, n) in
  w == n ? 0 : -1;

/// Persist 64-byte hex key + newline to cache_key_file (0600, O_WRONLY|O_CREAT|O_TRUNC|O_NOFOLLOW).
effect(fs_rw, write, close, mmap) fn cs_store_key(path: int, key: int, out: int) -> int =
  let p = iterate(cs_copy_step, 64, out, key) in
  let nl = buf_set_byte(p, 64, 10) in
  let fd = sys_openat(0 - 100, path, 131649, 384) in
  fd < 0 ? -1 :
  let wr = cs_write_all(fd, p + (nl & 0), 65) in
  let c = sys_close(fd) in
  wr != 0 || c < 0 ? -1 : 0;

/// Emit "HIT <hex64>\n" (hit==1) or "MISS <hex64>\n" (hit==0) to stdout.
effect(write, mmap) fn cs_emit_status(hit: int, key: int, out: int) -> int =
  let h0 = buf_set_byte(out, 0, hit == 1 ? 72 : 77) in
  let h1 = buf_set_byte(out, 1, 73) in
  let h2 = buf_set_byte(out, 2, hit == 1 ? 84 : 83) in
  let h3 = buf_set_byte(out, 3, hit == 1 ? 32 : 83) in
  let h4 = hit == 1 ? 0 : buf_set_byte(out, 4, 32) in
  let off = hit == 1 ? 4 : 5 in
  let cp = iterate(cs_copy_step, 64, out + off + ((h0 + h1 + h2 + h3 + h4) & 0), key) in
  let nl = buf_set_byte(cp, 64, 10) in
  cs_write_all(1, out + (nl & 0), off + 65);

/// Persist cache key on miss and emit MISS status line.
effect(fs_rw, write, close, mmap, exit_group) fn cs_miss_path(key_p: int, hex_ptr: int, out: int) -> int =
  let st = cs_store_key(key_p, hex_ptr, out) in
  st != 0 ? sys_exit(2) :
  sys_exit(cs_emit_status(0, hex_ptr, out) == 0 ? 0 : 2);

/// Run check against source file and cache key file once buffers are mapped.
effect(fs_ro, fs_rw, read, write, close, mmap, exit_group) fn cs_run(mem: int, src_p: int, key_p: int) -> int =
  let src_len = cs_read_file(src_p, mem, 131072) in
  src_len < 0 ? sys_exit(2) :
  let hex_ptr = cs_sha256_hex(mem + 135168, mem, src_len) in
  let old_len = cs_read_file(key_p, mem + 131072, 128) in
  let is_hit = old_len >= 64 && cs_eq(mem + 131072, hex_ptr, 64) == 1 ? 1 : 0 in
  is_hit == 1 ?
    sys_exit(cs_emit_status(1, hex_ptr, mem + 139264) == 0 ? 0 : 2) :
    cs_miss_path(key_p, hex_ptr, mem + 139264);

/// Standalone derived-cache separation gate: compare source SHA-256 against external cache key.
effect(fs_ro, fs_rw, read, write, close, mmap, exit_group) fn main() -> int =
  cli_argc() != 3 ? sys_exit(2) :
  (let mem = sys_mmap_rw(262144) in
   mem <= 0 ? sys_exit(2) :
   cs_run(mem, cli_argv_ptr(1), cli_argv_ptr(2)));
