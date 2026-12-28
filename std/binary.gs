// Canonical GS Standard Library: std/binary (ABI v1)
// Scalar contract facade matching src/selfhost/binary.gs (no duplicated engine).
import "std/math.gs"

/// Return the constant payload block size of 65536 bytes, not a status.
fn std_binary_block_bytes() -> int = 65536;
/// Return the constant binary header size of 120 bytes, not a status.
fn std_binary_header_bytes() -> int = 120;

/// Return a count of 65536-byte blocks for payload byte count n: 0 if n <= 0, otherwise ceil(n/65536).
/// For positive n, the documented arithmetic domain ends at 9223372036854710272 so the rounding addition fits signed i64.
/// A nonzero block count is a valid result, not an error status; larger inputs are outside this documented domain.
fn std_binary_blocks(n:int) -> int =
  let safe = std_max(0, n) in
  safe == 0 ? 0 : ((safe + 65535) / 65536);

/// Compute physical byte geometry only; no allocation, capacity or storage validation is performed.
/// Return 120+65552*ceil(n/65536) bytes for payload n in 1..9221120786662686720; n<=0 returns 120. Larger n has no promised result.
fn std_binary_physical_bytes(n:int) -> int =
  std_binary_header_bytes() + std_binary_blocks(n) * (std_binary_block_bytes() + 16);

effect(mmap)
/// [binary] std bin get u16 le. Params: (b, o). Returns: int (unsigned 16-bit LE value).
fn std_bin_get_u16_le(b:int, o:int) -> int =
  let r = o & 7 in
  r <= 6 ? ((buf_u64(b, o & -8) >> (r << 3)) & 65535) :
  ((buf_byte(b, o) & 255) | ((buf_byte(b, o + 1) & 255) << 8));

effect(mmap)
/// [binary] std bin get u32 le. Params: (b, o). Returns: int (unsigned 32-bit LE value).
fn std_bin_get_u32_le(b:int, o:int) -> int =
  let r = o & 7 in
  r <= 4 ? ((buf_u64(b, o & -8) >> (r << 3)) & 4294967295) :
  ((buf_byte(b, o) & 255) | ((buf_byte(b, o + 1) & 255) << 8) |
   ((buf_byte(b, o + 2) & 255) << 16) | ((buf_byte(b, o + 3) & 255) << 24));

effect(mmap)
/// [binary] std bin put u32 le. Params: (b, o, v). Returns: int (0).
fn std_bin_put_u32_le(b:int, o:int, v:int) -> int =
  let r = o & 7 in
  r <= 4 ? (
    let a = o & -8 in
    let sh = r << 3 in
    let mask = 4294967295 << sh in
    buf_set_u64(b, a, (buf_u64(b, a) & (mask ^ -1)) | ((v & 4294967295) << sh)) & 0
  ) : (
    let _0 = buf_set_byte(b, o, v & 255) in
    let _1 = buf_set_byte(b, o + 1, (v >> 8) & 255) in
    let _2 = buf_set_byte(b, o + 2, (v >> 16) & 255) in
    let _3 = buf_set_byte(b, o + 3, (v >> 24) & 255) in
    (_0 + _1 + _2 + _3) & 0
  );

/// [binary] std bin bswap32. Params: (x). Returns: int (byte-swapped unsigned 32-bit value, constant-time).
fn std_bin_bswap32(x:int) -> int =
  ((x & 255) << 24) | ((x & 65280) << 8) | ((x >> 8) & 65280) | ((x >> 24) & 255);

effect(mmap)
/// [binary] std bin get u32 be. Params: (b, o). Returns: int (unsigned 32-bit BE value).
fn std_bin_get_u32_be(b:int, o:int) -> int =
  std_bin_bswap32(std_bin_get_u32_le(b, o));

effect(mmap)
/// [binary] std bin put u32 be. Params: (b, o, v). Returns: int (0).
fn std_bin_put_u32_be(b:int, o:int, v:int) -> int =
  std_bin_put_u32_le(b, o, std_bin_bswap32(v));

effect(mmap)
/// [binary] std bin get u16 be. Params: (b, o). Returns: int (unsigned 16-bit BE value).
fn std_bin_get_u16_be(b:int, o:int) -> int =
  let w = std_bin_get_u16_le(b, o) in
  ((w & 255) << 8) | ((w >> 8) & 255);

effect(mmap)
/// [binary] std bin put u16 le. Params: (b, o, v). Returns: int (0).
fn std_bin_put_u16_le(b:int, o:int, v:int) -> int =
  let r = o & 7 in
  r <= 6 ? (
    let a = o & -8 in
    let sh = r << 3 in
    let mask = 65535 << sh in
    buf_set_u64(b, a, (buf_u64(b, a) & (mask ^ -1)) | ((v & 65535) << sh)) & 0
  ) : (
    let _0 = buf_set_byte(b, o, v & 255) in
    let _1 = buf_set_byte(b, o + 1, (v >> 8) & 255) in
    (_0 + _1) & 0
  );

effect(mmap)
/// [binary] std bin put u16 be. Params: (b, o, v). Returns: int (0).
fn std_bin_put_u16_be(b:int, o:int, v:int) -> int =
  let bsw = ((v & 255) << 8) | ((v >> 8) & 255) in
  std_bin_put_u16_le(b, o, bsw);

effect(mmap)
/// [binary] std bin get u64 le. Params: (b, o). Returns: int (64-bit LE word).
fn std_bin_get_u64_le(b:int, o:int) -> int =
  buf_u64(b, o);

effect(mmap)
/// [binary] std bin put u64 le. Params: (b, o, v). Returns: int (0).
fn std_bin_put_u64_le(b:int, o:int, v:int) -> int =
  buf_set_u64(b, o, v) & 0;

effect(mmap)
/// [binary] std bin get u64 be. Params: (b, o). Returns: int (64-bit BE word).
fn std_bin_get_u64_be(b:int, o:int) -> int =
  let w = buf_u64(b, o) in
  (std_bin_bswap32(w) << 32) | std_bin_bswap32(w >> 32);

effect(mmap)
/// [binary] std bin put u64 be. Params: (b, o, v). Returns: int (0).
fn std_bin_put_u64_be(b:int, o:int, v:int) -> int =
  buf_set_u64(b, o, (std_bin_bswap32(v) << 32) | std_bin_bswap32(v >> 32)) & 0;

/// [binary] std bin pack u16 le. Params: (b0, b1). Returns: int (unsigned 16-bit LE value).
fn std_bin_pack_u16_le(b0:int, b1:int) -> int =
  (b0 & 255) | ((b1 & 255) << 8);

/// [binary] std bin pack u32 le. Params: (b0, b1, b2, b3). Returns: int (unsigned 32-bit LE value).
fn std_bin_pack_u32_le(b0:int, b1:int, b2:int, b3:int) -> int =
  (b0 & 255) | ((b1 & 255) << 8) | ((b2 & 255) << 16) | ((b3 & 255) << 24);

/// [binary] std bin pack u32 be. Params: (b0, b1, b2, b3). Returns: int (unsigned 32-bit BE value).
fn std_bin_pack_u32_be(b0:int, b1:int, b2:int, b3:int) -> int =
  ((b0 & 255) << 24) | ((b1 & 255) << 16) | ((b2 & 255) << 8) | (b3 & 255);

effect(mmap)
/// [binary] std bin copy q s. Params: (dst, i, src). Returns: int (dst; copies 8-byte word at index i).
fn std_bin_copy_q_s(dst:int, i:int, src:int) -> int =
  let o = i << 3 in
  let vw = buf_set_u64(dst, o, buf_u64(src, o)) in dst + (vw & 0);

effect(mmap)
/// [binary] std bin copy b s. Params: (dst, i, src). Returns: int (dst; copies byte at index i).
fn std_bin_copy_b_s(dst:int, i:int, src:int) -> int =
  let vw = buf_set_byte(dst, i, buf_byte(src, i) & 255) in dst + (vw & 0);

effect(mmap)
/// [binary] std bin copy q4 s. Params: (dst, i, src). Returns: int (dst; copies 32 bytes at 32-byte chunk i).
fn std_bin_copy_q4_s(dst:int, i:int, src:int) -> int =
  let o = i << 5 in
  let v0 = buf_set_u64(dst, o, buf_u64(src, o)) in
  let v1 = buf_set_u64(dst, o + 8, buf_u64(src, o + 8)) in
  let v2 = buf_set_u64(dst, o + 16, buf_u64(src, o + 16)) in
  let v3 = buf_set_u64(dst, o + 24, buf_u64(src, o + 24)) in
  dst + ((v0 + v1 + v2 + v3) & 0);

effect(mmap)
/// [binary] std bin copy u64. Params: (dst, src, n). Returns: int (0; forward u64-aligned copy with byte tail, safe for dst <= src).
fn std_bin_copy_u64(dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 :
  let n4 = n >> 5 in
  let v4 = n4 > 0 ? (iterate(std_bin_copy_q4_s, n4, dst, src) & 0) : 0 in
  let p4 = n4 << 5 in
  let rq = (n - p4) >> 3 in
  let vq = rq > 0 ? (iterate(std_bin_copy_q_s, rq, dst + p4, src + p4) & 0) : 0 in
  let pos = p4 + (rq << 3) in
  let rem = n - pos in
  let vr = rem > 0 ? (iterate(std_bin_copy_b_s, rem, dst + pos, src + pos) & 0) : 0 in
  (v4 + vq + vr) & 0;

effect(mmap)
/// [binary] std bin xor q s. Params: (dst, i, src). Returns: int (dst; XORs 8-byte word at index i).
fn std_bin_xor_q_s(dst:int, i:int, src:int) -> int =
  let o = i << 3 in
  let vw = buf_set_u64(dst, o, buf_u64(dst, o) ^ buf_u64(src, o)) in dst + (vw & 0);

effect(mmap)
/// [binary] std bin xor b s. Params: (dst, i, src). Returns: int (dst; XORs byte at index i).
fn std_bin_xor_b_s(dst:int, i:int, src:int) -> int =
  let vw = buf_set_byte(dst, i, (buf_byte(dst, i) ^ buf_byte(src, i)) & 255) in dst + (vw & 0);

effect(mmap)
/// [binary] std bin xor q4 s. Params: (dst, i, src). Returns: int (dst; XORs 32 bytes at 32-byte chunk i).
fn std_bin_xor_q4_s(dst:int, i:int, src:int) -> int =
  let o = i << 5 in
  let v0 = buf_set_u64(dst, o, buf_u64(dst, o) ^ buf_u64(src, o)) in
  let v1 = buf_set_u64(dst, o + 8, buf_u64(dst, o + 8) ^ buf_u64(src, o + 8)) in
  let v2 = buf_set_u64(dst, o + 16, buf_u64(dst, o + 16) ^ buf_u64(src, o + 16)) in
  let v3 = buf_set_u64(dst, o + 24, buf_u64(dst, o + 24) ^ buf_u64(src, o + 24)) in
  dst + ((v0 + v1 + v2 + v3) & 0);

effect(mmap)
/// [binary] std bin xor u64. Params: (dst, src, n). Returns: int (0; in-place dst[0..n) ^= src[0..n) using u64 words + byte tail).
fn std_bin_xor_u64(dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 :
  let n4 = n >> 5 in
  let v4 = n4 > 0 ? (iterate(std_bin_xor_q4_s, n4, dst, src) & 0) : 0 in
  let p4 = n4 << 5 in
  let rq = (n - p4) >> 3 in
  let vq = rq > 0 ? (iterate(std_bin_xor_q_s, rq, dst + p4, src + p4) & 0) : 0 in
  let pos = p4 + (rq << 3) in
  let rem = n - pos in
  let vr = rem > 0 ? (iterate(std_bin_xor_b_s, rem, dst + pos, src + pos) & 0) : 0 in
  (v4 + vq + vr) & 0;

effect(mmap)
/// [binary] std bin swap32 q s. Params: (dst, i, src). Returns: int (dst; bswap32 pair of u32 words at u64 index i).
fn std_bin_swap32_q_s(dst:int, i:int, src:int) -> int =
  let o = i << 3 in
  let w = buf_u64(src, o) in
  let sw = std_bin_bswap32(w) | (std_bin_bswap32(w >> 32) << 32) in
  let vw = buf_set_u64(dst, o, sw) in dst + (vw & 0);

effect(mmap)
/// [binary] std bin swap32 q4 s. Params: (dst, i, src). Returns: int (dst; bswap32 8 u32 words at 32-byte chunk i).
fn std_bin_swap32_q4_s(dst:int, i:int, src:int) -> int =
  let o = i << 5 in
  let w0 = buf_u64(src, o) in
  let v0 = buf_set_u64(dst, o, std_bin_bswap32(w0) | (std_bin_bswap32(w0 >> 32) << 32)) in
  let w1 = buf_u64(src, o + 8) in
  let v1 = buf_set_u64(dst, o + 8, std_bin_bswap32(w1) | (std_bin_bswap32(w1 >> 32) << 32)) in
  let w2 = buf_u64(src, o + 16) in
  let v2 = buf_set_u64(dst, o + 16, std_bin_bswap32(w2) | (std_bin_bswap32(w2 >> 32) << 32)) in
  let w3 = buf_u64(src, o + 24) in
  let v3 = buf_set_u64(dst, o + 24, std_bin_bswap32(w3) | (std_bin_bswap32(w3 >> 32) << 32)) in
  dst + ((v0 + v1 + v2 + v3) & 0);

effect(mmap)
/// [binary] std bin swap32 u64. Params: (dst, src, nw). Returns: int (0; bswap32 nw u32 words paired as u64 + optional trailing u32).
fn std_bin_swap32_u64(dst:int, src:int, nw:int) -> int =
  nw <= 0 ? 0 :
  let n4 = nw >> 3 in
  let v4 = n4 > 0 ? (iterate(std_bin_swap32_q4_s, n4, dst, src) & 0) : 0 in
  let p4 = n4 << 5 in
  let rq = (nw - (n4 << 3)) >> 1 in
  let vq = rq > 0 ? (iterate(std_bin_swap32_q_s, rq, dst + p4, src + p4) & 0) : 0 in
  let pos = p4 + (rq << 3) in
  let rem = nw & 1 in
  let vr = rem > 0 ? std_bin_put_u32_le(dst, pos, std_bin_bswap32(buf_u64(src, pos))) : 0 in
  (v4 + vq + vr) & 0;

effect(mmap)
/// [binary] std bin zero q s. Params: (dst, i, u). Returns: int (dst; zeroes 8-byte word at index i).
fn std_bin_zero_q_s(dst:int, i:int, u:int) -> int =
  let vw = buf_set_u64(dst, i << 3, 0) in dst + ((vw + u) & 0);

effect(mmap)
/// [binary] std bin zero b s. Params: (dst, i, u). Returns: int (dst; zeroes byte at index i).
fn std_bin_zero_b_s(dst:int, i:int, u:int) -> int =
  let vw = buf_set_byte(dst, i, 0) in dst + ((vw + u) & 0);

effect(mmap)
/// [binary] std bin zero q4 s. Params: (dst, i, u). Returns: int (dst; zeroes 32 bytes at 32-byte chunk i).
fn std_bin_zero_q4_s(dst:int, i:int, u:int) -> int =
  let o = i << 5 in
  let v0 = buf_set_u64(dst, o, 0) in
  let v1 = buf_set_u64(dst, o + 8, 0) in
  let v2 = buf_set_u64(dst, o + 16, 0) in
  let v3 = buf_set_u64(dst, o + 24, 0) in
  dst + ((v0 + v1 + v2 + v3 + u) & 0);

effect(mmap)
/// [binary] std bin zero u64. Params: (dst, n). Returns: int (0; zeroes n bytes using u64 words + byte tail).
fn std_bin_zero_u64(dst:int, n:int) -> int =
  n <= 0 ? 0 :
  let n4 = n >> 5 in
  let v4 = n4 > 0 ? (iterate(std_bin_zero_q4_s, n4, dst, 0) & 0) : 0 in
  let p4 = n4 << 5 in
  let rq = (n - p4) >> 3 in
  let vq = rq > 0 ? (iterate(std_bin_zero_q_s, rq, dst + p4, 0) & 0) : 0 in
  let pos = p4 + (rq << 3) in
  let rem = n - pos in
  let vr = rem > 0 ? (iterate(std_bin_zero_b_s, rem, dst + pos, 0) & 0) : 0 in
  (v4 + vq + vr) & 0;

effect(mmap)
/// [binary] std bin eq q s. Params: (ok, i, ctx). Returns: int (1 if u64 words equal so far, else 0).
fn std_bin_eq_q_s(ok:int, i:int, ctx:int) -> int =
  ok == 0 ? 0 :
  let o = i << 3 in
  let a = buf_u64(ctx, 0) in
  let b = buf_u64(ctx, 8) in
  buf_u64(a, o) == buf_u64(b, o) ? 1 : 0;

effect(mmap)
/// [binary] std bin eq b s. Params: (ok, i, ctx). Returns: int (1 if bytes equal so far, else 0).
fn std_bin_eq_b_s(ok:int, i:int, ctx:int) -> int =
  ok == 0 ? 0 :
  let a = buf_u64(ctx, 0) in
  let b = buf_u64(ctx, 8) in
  (buf_byte(a, i) & 255) == (buf_byte(b, i) & 255) ? 1 : 0;

effect(mmap)
/// [binary] std bin eq q4 s. Params: (ok, i, ctx). Returns: int (1 if 32-byte chunk i matches, else 0).
fn std_bin_eq_q4_s(ok:int, i:int, ctx:int) -> int =
  ok == 0 ? 0 :
  let o = i << 5 in
  let a = buf_u64(ctx, 0) in
  let b = buf_u64(ctx, 8) in
  ((buf_u64(a, o) ^ buf_u64(b, o)) |
   (buf_u64(a, o + 8) ^ buf_u64(b, o + 8)) |
   (buf_u64(a, o + 16) ^ buf_u64(b, o + 16)) |
   (buf_u64(a, o + 24) ^ buf_u64(b, o + 24))) == 0 ? 1 : 0;

effect(mmap)
/// [binary] std bin eq u64. Params: (a, b, n, ctx). Returns: int (1 if a[0..n)==b[0..n), else 0; ctx needs 16 B scratch).
fn std_bin_eq_u64(a:int, b:int, n:int, ctx:int) -> int =
  n <= 0 ? 1 :
  let n4 = n >> 5 in
  let p4 = n4 << 5 in
  let rq = (n - p4) >> 3 in
  let pos = p4 + (rq << 3) in
  let rem = n - pos in
  let _0 = buf_set_u64(ctx, 0, a) in
  let _1 = buf_set_u64(ctx, 8, b) in
  let c0 = ctx + ((_0 + _1) & 0) in
  let q4_ok = n4 > 0 ? iterate(std_bin_eq_q4_s, n4, 1, c0) : 1 in
  q4_ok == 0 ? 0 :
  let _2 = rq > 0 ? buf_set_u64(c0, 0, a + p4) : 0 in
  let _3 = rq > 0 ? buf_set_u64(c0, 8, b + p4) : 0 in
  let q_ok = rq > 0 ? iterate(std_bin_eq_q_s, rq, 1, c0 + ((_2 + _3) & 0)) : 1 in
  q_ok == 0 ? 0 :
  rem <= 0 ? 1 :
  let _4 = buf_set_u64(c0, 0, a + pos) in
  let _5 = buf_set_u64(c0, 8, b + pos) in
  iterate(std_bin_eq_b_s, rem, 1, c0 + ((_4 + _5) & 0));

effect(mmap)
/// [binary] std bin fill q s. Params: (dst, i, w). Returns: int (dst; stores replicated u64 pattern at index i).
fn std_bin_fill_q_s(dst:int, i:int, w:int) -> int =
  let vw = buf_set_u64(dst, i << 3, w) in dst + (vw & 0);

effect(mmap)
/// [binary] std bin fill b s. Params: (dst, i, b). Returns: int (dst; stores byte b at index i).
fn std_bin_fill_b_s(dst:int, i:int, b:int) -> int =
  let vw = buf_set_byte(dst, i, b & 255) in dst + (vw & 0);

effect(mmap)
/// [binary] std bin fill q4 s. Params: (dst, i, w). Returns: int (dst; fills 32 bytes at 32-byte chunk i).
fn std_bin_fill_q4_s(dst:int, i:int, w:int) -> int =
  let o = i << 5 in
  let v0 = buf_set_u64(dst, o, w) in
  let v1 = buf_set_u64(dst, o + 8, w) in
  let v2 = buf_set_u64(dst, o + 16, w) in
  let v3 = buf_set_u64(dst, o + 24, w) in
  dst + ((v0 + v1 + v2 + v3) & 0);

effect(mmap)
/// [binary] std bin fill u64. Params: (dst, b, n). Returns: int (0; fills n bytes with byte b using u64 words + byte tail).
fn std_bin_fill_u64(dst:int, b:int, n:int) -> int =
  n <= 0 ? 0 :
  let bv = b & 255 in
  let w2 = bv | (bv << 8) in
  let w4 = w2 | (w2 << 16) in
  let w8 = w4 | (w4 << 32) in
  let n4 = n >> 5 in
  let v4 = n4 > 0 ? (iterate(std_bin_fill_q4_s, n4, dst, w8) & 0) : 0 in
  let p4 = n4 << 5 in
  let rq = (n - p4) >> 3 in
  let vq = rq > 0 ? (iterate(std_bin_fill_q_s, rq, dst + p4, w8) & 0) : 0 in
  let pos = p4 + (rq << 3) in
  let rem = n - pos in
  let vr = rem > 0 ? (iterate(std_bin_fill_b_s, rem, dst + pos, bv) & 0) : 0 in
  (v4 + vq + vr) & 0;

// === Reusable 8-byte SWAR filters (pure int->int, zero unary ~) ===
/// [binary] std swar has zero. Params: (w). Returns: int (non-zero if any byte of w is 0x00).
fn std_swar_has_zero(w:int) -> int =
  (w - 72340172838076673) & (w ^ -1) & -9187201950435737472;

/// [binary] std swar eq mask. Params: (x). Returns: int (0x80 in each lane where byte==0, zero cross-lane carry).
fn std_swar_eq_mask(x:int) -> int =
  ((((x & 9187201950435737471) + 9187201950435737471) | x) ^ -1) & -9187201950435737472;

/// [binary] std swar has byte. Params: (w, rep). Returns: int (non-zero if any byte matches replicated byte rep).
fn std_swar_has_byte(w:int, rep:int) -> int =
  std_swar_has_zero(w ^ rep);

/// [binary] std swar has crlf. Params: (w). Returns: int (non-zero if any byte is CR 0x0D or LF 0x0A).
fn std_swar_has_crlf(w:int) -> int =
  std_swar_has_byte(w, 723401728380766730) | std_swar_has_byte(w, 940422246894996749);

/// [binary] std swar ascii lower u64. Params: (w). Returns: int (ASCII 'A'..'Z' lowercased to 'a'..'z', MSB>=128 safe).
fn std_swar_ascii_lower_u64(w:int) -> int =
  let m7 = w & 9187201950435737471 in
  w | (((((m7 + 4557430888798830399) & ((m7 + 2676586395008836901) ^ -1)) & (w ^ -1)) >> 2) & 2314885530818453536);

/// [binary] std swar all json ws. Params: (w). Returns: int (1 if all 8 bytes are in {' ','\t','\n','\r'}, else 0).
fn std_swar_all_json_ws(w:int) -> int =
  w == 2314885530818453536 ? 1 :
  let x0 = w ^ 2314885530818453536 in
  let x1 = w ^ 651061555542690057 in
  let x2 = w ^ 723401728380766730 in
  let x3 = w ^ 940422246894996749 in
  let m = ((x0 + 9187201950435737471) | x0) &
          ((x1 + 9187201950435737471) | x1) &
          ((x2 + 9187201950435737471) | x2) &
          ((x3 + 9187201950435737471) | x3) in
  ((w | m) & -9187201950435737472) == 0 ? 1 : 0;

/// Restored Wave 7 (dfaee1897): binary tag size in bytes.
fn std_binary_tag_bytes() -> int = 16;
