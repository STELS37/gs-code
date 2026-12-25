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
import std/bits

fn std_poly1305_key_len() -> int = 32;
fn std_poly1305_tag_len() -> int = 16;
fn std_poly1305_block_len() -> int = 16;
fn std_poly1305_params_ok(key_len:int, tag_len:int) -> int =
  (key_len == 32 && tag_len == 16) ? 1 : 0;
fn std_poly1305_blocks_for_len(msg_len:int) -> int =
  msg_len > 0 ? ((msg_len + 15) / 16) : 0;

// ---- Byte-stream RFC 8439 Poly1305 engine (5x26-bit limbs) ----

fn std_p1305_i32(x:int) -> int =
  let v = x & 4294967295 in
  v >= 2147483648 ? v - 4294967296 : v;

fn std_p1305_fail(s:ints, err:int) -> ints =
  ints_set(ints_set(ints_set(s, 192, 0), 193, err), 194, 0);

fn std_p1305_check_byte(s:ints, i:int, off:int) -> ints =
  ints_get(s, 193, 0) != 0 ? s :
  let b = ints_get(s, off + i, -1) in
  (b >= 0 && b <= 255) ? s : std_p1305_fail(s, 2);

fn std_p1305_load_le32(s:ints, off:int) -> int =
  let b0 = ints_get(s, off, 0) & 255 in
  let b1 = ints_get(s, off + 1, 0) & 255 in
  let b2 = ints_get(s, off + 2, 0) & 255 in
  let b3 = ints_get(s, off + 3, 0) & 255 in
  b0 | (b1 << 8) | (b2 << 16) | (b3 << 24);

fn std_p1305_store_le32(s:ints, dst:int, v:int) -> ints =
  let u = v & 4294967295 in
  let s0 = ints_set(s, dst, u & 255) in
  let s1 = ints_set(s0, dst + 1, (u >> 8) & 255) in
  let s2 = ints_set(s1, dst + 2, (u >> 16) & 255) in
  ints_set(s2, dst + 3, (u >> 24) & 255);

fn std_p1305_zero_step(s:ints, i:int, dst:int) -> ints =
  ints_set(s, dst + i, 0);

fn std_p1305_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, ints_get(s, src + i, 0));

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

fn std_p1305_block_step(s:ints, b:int, msg_off:int, msg_len:int) -> ints =
  let base = b * 16 in
  let rem = msg_len - base in
  let take = rem < 16 ? rem : 16 in
  let z = iterate(std_p1305_zero_step, 17, s, 24) in
  let c = iterate(std_p1305_copy_step, take, z, msg_off + base, 24) in
  let p = ints_set(c, 24 + take, 1) in
  let t0 = std_p1305_load_le32(p, 24) in
  let t1 = std_p1305_load_le32(p, 28) in
  let t2 = std_p1305_load_le32(p, 32) in
  let t3 = std_p1305_load_le32(p, 36) in
  let hibit = ints_get(p, 40, 0) & 255 in
  let h0 = ints_get(p, 0, 0) + (t0 & 67108863) in
  let h1 = ints_get(p, 1, 0) + (((t0 >> 26) | (t1 << 6)) & 67108863) in
  let h2 = ints_get(p, 2, 0) + (((t1 >> 20) | (t2 << 12)) & 67108863) in
  let h3 = ints_get(p, 3, 0) + (((t2 >> 14) | (t3 << 18)) & 67108863) in
  let h4 = ints_get(p, 4, 0) + ((t3 >> 8) | (hibit << 24)) in
  std_p1305_mul_reduce(p, h0, h1, h2, h3, h4);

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
  let o0 = std_p1305_store_le32(s, 96, t0) in
  let o1 = std_p1305_store_le32(o0, 100, t1) in
  let o2 = std_p1305_store_le32(o1, 104, t2) in
  let o3 = std_p1305_store_le32(o2, 108, t3) in
  ints_set(ints_set(ints_set(o3, 192, 1), 193, 0), 194, 16);

// RFC 8439 §2.5: Compute 16-byte Poly1305 tag into s[96..111].
fn std_poly1305_mac_run(s:ints, key_off:int, key_len:int, msg_off:int, msg_len:int) -> ints =
  ints_len(s) < 512 ? std_p1305_fail(s, 3) :
  (key_len != 32 || msg_len < 0) ? std_p1305_fail(s, 1) :
  (key_off < 256 || key_off + 32 > ints_len(s)) ? std_p1305_fail(s, 1) :
  (msg_off < 256 || msg_off + msg_len > ints_len(s)) ? std_p1305_fail(s, 1) :
  let s0 = ints_set(s, 193, 0) in
  let s1 = iterate(std_p1305_check_byte, 32, s0, key_off) in
  ints_get(s1, 193, 0) != 0 ? s1 :
  let s2 = iterate(std_p1305_check_byte, msg_len, s1, msg_off) in
  ints_get(s2, 193, 0) != 0 ? s2 :
  // Load & clamp r (key[0..15]) into 5x26-bit limbs
  let k0 = std_p1305_load_le32(s2, key_off) & 268435455 in
  let k1 = std_p1305_load_le32(s2, key_off + 4) & 268435452 in
  let k2 = std_p1305_load_le32(s2, key_off + 8) & 268435452 in
  let k3 = std_p1305_load_le32(s2, key_off + 12) & 268435452 in
  let r0 = k0 & 67108863 in
  let r1 = ((k0 >> 26) | (k1 << 6)) & 67108863 in
  let r2 = ((k1 >> 20) | (k2 << 12)) & 67108863 in
  let r3 = ((k2 >> 14) | (k3 << 18)) & 67108863 in
  let r4 = k3 >> 8 in
  let a0 = iterate(std_p1305_zero_step, 5, s2, 0) in
  let a1 = ints_set(ints_set(ints_set(ints_set(ints_set(a0, 5, r0), 6, r1), 7, r2), 8, r3), 9, r4) in
  let a2 = ints_set(ints_set(ints_set(ints_set(a1, 10, r1 * 5), 11, r2 * 5), 12, r3 * 5), 13, r4 * 5) in
  let p0 = std_p1305_i32(std_p1305_load_le32(a2, key_off + 16)) in
  let p1 = std_p1305_i32(std_p1305_load_le32(a2, key_off + 20)) in
  let p2 = std_p1305_i32(std_p1305_load_le32(a2, key_off + 24)) in
  let p3 = std_p1305_i32(std_p1305_load_le32(a2, key_off + 28)) in
  let a3 = ints_set(ints_set(ints_set(ints_set(a2, 14, p0), 15, p1), 16, p2), 17, p3) in
  let nblocks = std_poly1305_blocks_for_len(msg_len) in
  let a4 = nblocks > 0 ? iterate(std_p1305_block_step, nblocks, a3, msg_off, msg_len) : a3 in
  std_p1305_finalize(a4);
