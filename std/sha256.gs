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
import "std/bits.gs"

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
