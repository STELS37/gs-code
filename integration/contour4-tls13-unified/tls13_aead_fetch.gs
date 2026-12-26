// Unified Single-Binary Pure-GS Zero-Libc TLS 1.3 AEAD Fetch (Contour 4)
// Bridges effect(net_tcp) CLI ABI with Frame-ABI word/byte crypto semantics via
// zero-copy mmap arena (matches std/mmap_frame_abi.gs).
//
// In-process pipeline (ZERO C wrapper, ZERO Python, ZERO subprocess, ZERO libc):
//   1. CLI port validation (1..65535)
//   2. effect(net_tcp) TCP loopback connect + HTTP CONNECT tunnel framing
//   3. Pure-GS RFC 7748 X25519 key generation & ECDH shared secret (mod 2^255-19)
//   4. RFC 8446 TLS 1.3 ClientHello/ServerHello framing & validation
//   5. Pure-GS FIPS 180-4 SHA-256 + HMAC-SHA256 + HKDF-SHA256 key schedule
//   6. Pure-GS constant-time AES-256-GCM AEAD (0x1302) record decryption & tag verify
//   7. TLSInnerPlaintext unpadding + decrypted HTTP 200 verification
//
// Exit codes (fail-closed):
//   0  = valid TLS 1.3 Finished + optional SPKI pin + encrypted HTTP GET + HTTP 200
//   2  = invalid CLI arguments / bad port / bad SPKI hex pin
//   6  = TCP socket / connect failure
//   7  = HTTP CONNECT failure / non-200 / TX write failure
//   8  = TLS alert / invalid ServerHello
//   9  = unsupported cipher suite / truncated record
//   10 = X25519 low-order / all-zero shared secret
//   11 = AES-256-GCM authentication tag mismatch / tampered ciphertext
//   12 = malformed TLSInnerPlaintext / decrypted HTTP not 200
//   13 = TLS 1.3 Finished HMAC mismatch / missing Certificate or Finished
//   14 = Certificate / SPKI SHA-256 pin mismatch
//   15 = malformed TLS 1.3 KeyUpdate record
//
// Arena layout (sys_mmap_rw(65536)):
//   0..127      : scalars (port, parse_st, fd, rx totals, cs, rec_off, rec_len, seq)
//   128..159    : SHA-256 H[0..7] (BE words stored via wr32be)
//   160..415    : SHA-256 W[0..63] (BE words)
//   416..479    : SHA-256 current 64B block
//   480..511    : SHA-256 digest out (32 B)
//   512..575    : HMAC inner key / ipad (64 B)
//   576..639    : HMAC opad (64 B)
//   640..671    : HMAC inner hash (32 B)
//   704..959    : HKDF / Derive-Secret HkdfLabel staging (256 B)
//   960..991    : client_priv (32 B, clamped RFC 7748)
//   992..1023   : client_pub (32 B)
//   1024..1055  : server_pub (32 B)
//   1056..1087  : shared_sec (32 B)
//   1088..1119  : empty_hash (32 B)
//   1120..1151  : transcript_hash (32 B)
//   1152..1183  : early_secret (32 B)
//   1184..1215  : derived_secret (32 B)
//   1216..1247  : hs_secret (32 B)
//   1248..1279  : s_hs_traffic (32 B)
//   1280..1311  : s_key (32 B, AES-256)
//   1312..1323  : s_iv (12 B)
//   1328..1339  : nonce (12 B)
//   1344..1375  : zero32 (32 B)
//   1408..1471  : label/ctx scratch (64 B)
//   1536..1919  : AES-GCM Frame-ABI workspace (i32 words 0..95 at 1536 + 4*i):
//                 0..59   = AES-256 expanded round keys (60 words)
//                 60..63  = AES block state (4 words)
//                 64..67  = AES SubBytes temp (4 words)
//                 68..71  = GCM H (4 words)
//                 72..75  = GCM accumulator Y (4 words)
//                 76..79  = GCM V (4 words)
//                 80..83  = GCM Z (4 words)
//                 84..87  = GCM X block (4 words)
//                 88..91  = GCM J0 / counter block (4 words)
//                 92..95  = GCM E(K, J0) tag mask (4 words)
//   1920..1935  : GCM computed 16B tag
//   1936..1951  : GCM AAD/len 16B block staging
//   36864..3583  : X25519 field arithmetic (16 x 32-bit limbs, stride 64B):
//                 36864=X1, 36992=X2, 37120=Z2, 37248=X3, 37376=Z3,
//                 37504=A, 37632=AA, 37760=B, 37888=BB, 38016=E,
//                 38144=C, 38272=D, 38400=DA, 38528=CB,
//                 38656=TLO, 38784=THI, 38912=T1, 39040=T2,
//                 39168=KBUF(32B), 39296=CARRY
//   4096..4146  : HTTP CONNECT request (51 B)
//   4608..4623  : sockaddr_in (16 B)
//   8192..9215  : HTTP CONNECT response rx
//   12288..12499: TLS 1.3 ClientHello tx (103 B)
//   14336..16383: SHA-256 / HMAC / transcript staging buffer
//   16384..16511: TLS 1.3 appdata GET request tx (placeholder probe)
//   20480..24575: TLS 1.3 rx buffer (ServerHello + TLSCiphertext)
//   32768..36863: Decrypted HTTP plaintext buffer

// ---- std/mmap_frame_abi primitives ----
fn u32(x:int) -> int =
  x & 4294967295;

fn u32_and(a:int, b:int) -> int =
  (a & b) & 4294967295;

fn u32_or(a:int, b:int) -> int =
  (a | b) & 4294967295;

fn u32_xor(a:int, b:int) -> int =
  (a ^ b) & 4294967295;

fn u32_shl(a:int, n:int) -> int =
  ((a & 4294967295) << n) & 4294967295;

fn u32_shr(a:int, n:int) -> int =
  (a & 4294967295) >> n;

fn u32_rotl(a:int, n:int) -> int =
  let u = a & 4294967295 in
  ((u << n) | (u >> (32 - n))) & 4294967295;

fn u32_rotr(a:int, n:int) -> int =
  let u = a & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;

fn u32_mul(a:int, b:int) -> int =
  ((a & 4294967295) * (b & 4294967295)) & 4294967295;

effect(mmap)
fn rd8(b:int, o:int) -> int =
  buf_byte(b, o) & 255;

effect(mmap)
fn wr8(b:int, o:int, v:int) -> int =
  let z = buf_set_byte(b, o, v & 255) in
  b + z * 0;

effect(mmap)
fn rd16be(b:int, o:int) -> int =
  ((buf_byte(b, o) & 255) << 8) | (buf_byte(b, o + 1) & 255);

effect(mmap)
fn wr16be(b:int, o:int, v:int) -> int =
  let z0 = buf_set_byte(b, o, (v >> 8) & 255) in
  let z1 = buf_set_byte(b, o + 1, v & 255) in
  b + (z0 + z1) * 0;

effect(mmap)
fn rd32be(b:int, o:int) -> int =
  (((buf_byte(b, o) & 255) << 24) |
   ((buf_byte(b, o + 1) & 255) << 16) |
   ((buf_byte(b, o + 2) & 255) << 8) |
   (buf_byte(b, o + 3) & 255)) & 4294967295;

effect(mmap)
fn wr32be(b:int, o:int, v:int) -> int =
  let z0 = buf_set_byte(b, o, (v >> 24) & 255) in
  let z1 = buf_set_byte(b, o + 1, (v >> 16) & 255) in
  let z2 = buf_set_byte(b, o + 2, (v >> 8) & 255) in
  let z3 = buf_set_byte(b, o + 3, v & 255) in
  b + (z0 + z1 + z2 + z3) * 0;

// Frame-ABI word-addressed helpers inside AES-GCM arena (base 1536, 4*idx)
effect(mmap)
fn gw_get(b:int, i:int) -> int =
  rd32be(b, 1536 + i * 4);

effect(mmap)
fn gw_set(b:int, i:int, v:int) -> int =
  wr32be(b, 1536 + i * 4, v);

// ---- Byte helpers ----
effect(mmap)
fn zero_bytes_step(b:int, i:int) -> int =
  let dst = bslice_get_u64_le(b, 112) in
  wr8(b, dst + i, 0);

effect(mmap)
fn zero_bytes(b:int, dst:int, n:int) -> int =
  n <= 0 ? b : iterate(zero_bytes_step, n, bslice_put_u64_le_ret(b, 112, dst));

effect(mmap)
fn copy_bytes_step(b:int, i:int) -> int =
  let src = bslice_get_u64_le(b, 112) in
  let dst = bslice_get_u64_le(b, 120) in
  wr8(b, dst + i, rd8(b, src + i));

effect(mmap)
fn copy_bytes(b:int, src:int, dst:int, n:int) -> int =
  n <= 0 ? b : iterate(copy_bytes_step, n, bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 112, src), 120, dst));

// Constant-time byte comparison -> 1 if equal, 0 otherwise
effect(mmap)
fn ct_eq_step(b:int, i:int) -> int =
  let a = bslice_get_u64_le(b, 112) in
  let c = bslice_get_u64_le(b, 120) in
  let diff = bslice_get_u64_le(b, 104) | (rd8(b, a + i) ^ rd8(b, c + i)) in
  bslice_put_u64_le_ret(b, 104, diff);

effect(mmap)
fn ct_eq(b:int, a:int, c:int, n:int) -> int =
  let b1 = iterate(ct_eq_step, n, bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 112, a), 120, c), 104, 0)) in
  bslice_get_u64_le(b1, 104) == 0 ? 1 : 0;

// ---- RFC 7748 X25519 (16 limbs x 16 bits, mod 2^255 - 19) ----
effect(mmap)
fn fe_get(b:int, base:int, k:int) -> int =
  bslice_get_u64_le(b, base + k * 8);

effect(mmap)
fn fe_set(b:int, base:int, k:int, v:int) -> int =
  bslice_put_u64_le_ret(b, base + k * 8, v);

effect(mmap)
fn fe_zero_step(b:int, k:int) -> int =
  let base = bslice_get_u64_le(b, 112) in
  fe_set(b, base, k, 0);

effect(mmap)
fn fe_zero(b:int, base:int) -> int =
  iterate(fe_zero_step, 16, bslice_put_u64_le_ret(b, 112, base));

effect(mmap)
fn fe_one(b:int, base:int) -> int =
  fe_set(fe_zero(b, base), base, 0, 1);

effect(mmap)
fn fe_copy_step(b:int, k:int) -> int =
  let src = bslice_get_u64_le(b, 112) in
  let dst = bslice_get_u64_le(b, 120) in
  fe_set(b, dst, k, fe_get(b, src, k));

effect(mmap)
fn fe_copy(b:int, dst:int, src:int) -> int =
  iterate(fe_copy_step, 16, bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 112, src), 120, dst));

effect(mmap)
fn fe_carry_step(b:int, k:int) -> int =
  let base = bslice_get_u64_le(b, 112) in
  let c = bslice_get_u64_le(b, 39296) in
  let v = fe_get(b, base, k) + c in
  bslice_put_u64_le_ret(fe_set(b, base, k, v & 65535), 39296, v >> 16);

effect(mmap)
fn fe_carry_pass(b:int, _iter:int) -> int =
  let base = bslice_get_u64_le(b, 112) in
  let b1 = iterate(fe_carry_step, 16, bslice_put_u64_le_ret(b, 39296, 0)) in
  let c = bslice_get_u64_le(b1, 39296) in
  c == 0 ? b1 : (
    let v0 = fe_get(b1, base, 0) + c * 38 in
    let b2 = fe_set(b1, base, 0, v0 & 65535) in
    fe_set(b2, base, 1, fe_get(b2, base, 1) + (v0 >> 16))
  );

effect(mmap)
fn fe_carry(b:int, base:int) -> int =
  iterate(fe_carry_pass, 3, bslice_put_u64_le_ret(b, 112, base));

// Signed limb carry (for subtraction results possibly negative)
effect(mmap)
fn fe_carry_signed_step(b:int, k:int) -> int =
  let base = bslice_get_u64_le(b, 112) in
  let c = bslice_get_u64_le(b, 39296) in
  let v = fe_get(b, base, k) + c in
  let lo = v & 65535 in
  let hi = (v - lo) / 65536 in
  bslice_put_u64_le_ret(fe_set(b, base, k, lo), 39296, hi);

effect(mmap)
fn fe_sub_step(b:int, k:int) -> int =
  let dst = bslice_get_u64_le(b, 112) in
  let a = bslice_get_u64_le(b, 120) in
  let c = bslice_get_u64_le(b, 104) in
  let bias = k == 0 ? 130996 : 131070 in
  fe_set(b, dst, k, fe_get(b, a, k) + bias - fe_get(b, c, k));

effect(mmap)
fn fe_add_step(b:int, k:int) -> int =
  let dst = bslice_get_u64_le(b, 112) in
  let a = bslice_get_u64_le(b, 120) in
  let c = bslice_get_u64_le(b, 104) in
  fe_set(b, dst, k, fe_get(b, a, k) + fe_get(b, c, k));

effect(mmap)
fn fe_add(b:int, dst:int, a:int, c:int) -> int =
  fe_carry(iterate(fe_add_step, 16, bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 112, dst), 120, a), 104, c)), dst);

// Subtraction mod p using exact 2*p = 2^256 - 38 bias so limbs stay >= 0
effect(mmap)
fn fe_sub(b:int, dst:int, a:int, c:int) -> int =
  fe_carry(iterate(fe_sub_step, 16, bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 112, dst), 120, a), 104, c)), dst);

effect(mmap)
fn fe_mul_inner(b:int, j:int) -> int =
  let i = bslice_get_u64_le(b, 88) in
  let a = bslice_get_u64_le(b, 120) in
  let c = bslice_get_u64_le(b, 104) in
  let dst = bslice_get_u64_le(b, 112) in
  let prod = fe_get(b, a, i) * fe_get(b, c, j) in
  let idx = i + j in
  idx < 16
    ? fe_set(b, dst, idx, fe_get(b, dst, idx) + prod)
    : fe_set(b, dst, idx - 16, fe_get(b, dst, idx - 16) + prod * 38);

effect(mmap)
fn fe_mul_outer(b:int, i:int) -> int =
  iterate(fe_mul_inner, 16, bslice_put_u64_le_ret(b, 88, i));

effect(mmap)
fn fe_mul(b:int, dst:int, a:int, c:int) -> int =
  let t = 38656 in
  let b0 = fe_zero(b, t) in
  let b1 = iterate(fe_mul_outer, 16, bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(b0, 112, t), 120, a), 104, c)) in
  let b2 = fe_carry(fe_carry(b1, t), t) in
  fe_copy(b2, dst, t);

// Constant-time conditional swap of two 16-limb field elements
effect(mmap)
fn fe_cswap_step(b:int, k:int) -> int =
  let p = bslice_get_u64_le(b, 112) in
  let q = bslice_get_u64_le(b, 120) in
  let mask = bslice_get_u64_le(b, 104) in
  let x = fe_get(b, p, k) in
  let y = fe_get(b, q, k) in
  let t = mask & (x ^ y) in
  fe_set(fe_set(b, p, k, x ^ t), q, k, y ^ t);

effect(mmap)
fn fe_cswap(b:int, swap:int, p:int, q:int) -> int =
  let mask = swap != 0 ? 65535 : 0 in
  iterate(fe_cswap_step, 16, bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 112, p), 120, q), 104, mask));

// Load 32 LE bytes from src into 16x16-bit limbs at dst (masking bit 255)
effect(mmap)
fn fe_load_step(b:int, k:int) -> int =
  let src = bslice_get_u64_le(b, 112) in
  let dst = bslice_get_u64_le(b, 120) in
  let lo = rd8(b, src + k * 2) in
  let hi = rd8(b, src + k * 2 + 1) in
  let hi2 = k == 15 ? (hi & 127) : hi in
  fe_set(b, dst, k, lo | (hi2 << 8));

effect(mmap)
fn fe_load(b:int, dst:int, src:int) -> int =
  iterate(fe_load_step, 16, bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 112, src), 120, dst));

// Store 16x16-bit limbs at src (fully reduced mod p = 2^255 - 19) to 32 LE bytes at dst
effect(mmap)
fn fe_store_step(b:int, k:int) -> int =
  let src = bslice_get_u64_le(b, 112) in
  let dst = bslice_get_u64_le(b, 120) in
  let v = fe_get(b, src, k) in
  wr8(wr8(b, dst + k * 2, v & 255), dst + k * 2 + 1, (v >> 8) & 255);

effect(mmap)
fn fe_reduce(b:int, src:int) -> int =
  let b1 = fe_carry(fe_carry(b, src), src) in
  // Check if src >= 2^255 - 19 by adding 19 and checking bit 255
  let t = 38912 in
  let b2 = fe_copy(b1, t, src) in
  let b3 = fe_carry(fe_set(b2, t, 0, fe_get(b2, t, 0) + 19), t) in
  let ge = (fe_get(b3, t, 15) >> 15) & 1 in
  ge == 1
    ? fe_set(b3, t, 15, fe_get(b3, t, 15) & 32767)
    : b3;

effect(mmap)
fn fe_store(b:int, dst:int, src:int) -> int =
  let b1 = fe_carry(fe_carry(b, src), src) in
  let t = 38912 in
  let b2 = fe_copy(b1, t, src) in
  let b3 = fe_carry(fe_set(b2, t, 0, fe_get(b2, t, 0) + 19), t) in
  let top = fe_get(b3, t, 15) in
  let ge = (top >> 15) & 1 in
  let b4 = ge == 1 ? fe_set(b3, t, 15, top & 32767) : b3 in
  let chosen = ge == 1 ? t : src in
  iterate(fe_store_step, 16, bslice_put_u64_le_ret(bslice_put_u64_le_ret(b4, 112, chosen), 120, dst));

// Invert Z mod 2^255 - 19 via z^(p - 2), p - 2 = 2^255 - 21
effect(mmap)
fn fe_inv_step(b:int, i:int) -> int =
  let bit_idx = 253 - i in
  let c = 39040 in
  let out = 38912 in
  let b1 = fe_mul(b, c, c, c) in
  // p-2 has bit set at every position 0..254 except bits 1 and 3 (since 2^255 - 21 = 2^255 - 1 - 4 - 16... wait: 21 = 16+4+1 -> p-2 has bits 0..254 except 2 and 4!)
  let keep = (bit_idx != 2 && bit_idx != 4) ? 1 : 0 in
  keep == 1 ? fe_mul(b1, c, c, out) : b1;

effect(mmap)
fn fe_inv(b:int, dst:int, z:int) -> int =
  let b1 = fe_copy(b, 38912, z) in
  let b2 = fe_copy(b1, 39040, z) in
  let b3 = iterate(fe_inv_step, 254, b2) in
  fe_copy(b3, dst, 39040);

// X25519 Montgomery ladder step for bit pos = 254 - i
effect(mmap)
fn x25519_ladder_step(b:int, i:int) -> int =
  let pos = 254 - i in
  let kt = (rd8(b, 39168 + (pos >> 3)) >> (pos & 7)) & 1 in
  let prev = bslice_get_u64_le(b, 39424) in
  let swap = prev ^ kt in
  let b0 = bslice_put_u64_le_ret(b, 39424, kt) in
  let b1 = fe_cswap(b0, swap, 36992, 37248) in
  let b2 = fe_cswap(b1, swap, 37120, 37376) in
  // A = X2 + Z2; AA = A^2; B = X2 - Z2; BB = B^2; E = AA - BB
  let b3 = fe_add(b2, 37504, 36992, 37120) in
  let b4 = fe_mul(b3, 37632, 37504, 37504) in
  let b5 = fe_sub(b4, 37760, 36992, 37120) in
  let b6 = fe_mul(b5, 37888, 37760, 37760) in
  let b7 = fe_sub(b6, 38016, 37632, 37888) in
  // C = X3 + Z3; D = X3 - Z3; DA = D * A; CB = C * B
  let b8 = fe_add(b7, 38144, 37248, 37376) in
  let b9 = fe_sub(b8, 38272, 37248, 37376) in
  let b10 = fe_mul(b9, 38400, 38272, 37504) in
  let b11 = fe_mul(b10, 38528, 38144, 37760) in
  // X3 = (DA + CB)^2; Z3 = X1 * (DA - CB)^2
  let b12 = fe_add(b11, 38144, 38400, 38528) in
  let b13 = fe_mul(b12, 37248, 38144, 38144) in
  let b14 = fe_sub(b13, 38272, 38400, 38528) in
  let b15 = fe_mul(b14, 38144, 38272, 38272) in
  let b16 = fe_mul(b15, 37376, 36864, 38144) in
  // X2 = AA * BB; Z2 = E * (AA + a24 * E), a24 = 121665 = 56129 + 1 * 65536
  let b17 = fe_mul(b16, 36992, 37632, 37888) in
  let b18 = fe_zero(b17, 38272) in
  let b19 = fe_set(fe_set(b18, 38272, 0, 56129), 38272, 1, 1) in
  let b20 = fe_mul(b19, 38144, 38272, 38016) in
  let b21 = fe_add(b20, 38272, 37632, 38144) in
  fe_mul(b21, 37120, 38016, 38272);

effect(mmap)
fn x25519_scalarmult(b:int, out_off:int, k_off:int, u_off:int) -> int =
  let b0 = copy_bytes(b, k_off, 39168, 32) in
  let b1 = wr8(b0, 39168, rd8(b0, 39168) & 248) in
  let b2 = wr8(b1, 39199, (rd8(b1, 39199) & 127) | 64) in
  let b3 = fe_load(b2, 36864, u_off) in
  let b4 = fe_one(b3, 36992) in
  let b5 = fe_zero(b4, 37120) in
  let b6 = fe_copy(b5, 37248, 36864) in
  let b7 = fe_one(b6, 37376) in
  let b8 = iterate(x25519_ladder_step, 255, bslice_put_u64_le_ret(b7, 39424, 0)) in
  let swap = bslice_get_u64_le(b8, 39424) in
  let b9 = fe_cswap(b8, swap, 36992, 37248) in
  let b10 = fe_cswap(b9, swap, 37120, 37376) in
  let b11 = fe_inv(b10, 37504, 37120) in
  let b12 = fe_mul(b11, 37632, 36992, 37504) in
  fe_store(b12, out_off, 37632);

effect(mmap)
fn x25519_base(b:int, out_off:int, k_off:int) -> int =
  let u9 = 1408 in
  let b0 = zero_bytes(b, u9, 32) in
  let b1 = wr8(b0, u9, 9) in
  x25519_scalarmult(b1, out_off, k_off, u9);

effect(mmap)
fn is_all_zero32(b:int, off:int) -> int =
  ct_eq(b, off, 1344, 32);

// ---- FIPS 180-4 SHA-256 ----
fn sha256_k(i:int) -> int =
  i < 32 ? (
    i < 16 ? (
      i < 8 ? (
        i == 0 ? 1116352408 : i == 1 ? 1899447441 : i == 2 ? 3049323471 : i == 3 ? 3921009573 :
        i == 4 ? 961987163  : i == 5 ? 1508970993 : i == 6 ? 2453635748 : 2870763221
      ) : (
        i == 8 ? 3624381080 : i == 9 ? 310598401  : i == 10 ? 607225278  : i == 11 ? 1426881987 :
        i == 12 ? 1925078388 : i == 13 ? 2162078206 : i == 14 ? 2614888103 : 3248222580
      )
    ) : (
      i < 24 ? (
        i == 16 ? 3835390401 : i == 17 ? 4022224774 : i == 18 ? 264347078  : i == 19 ? 604807628 :
        i == 20 ? 770255983  : i == 21 ? 1249150122 : i == 22 ? 1555081692 : 1996064986
      ) : (
        i == 24 ? 2554220882 : i == 25 ? 2821834349 : i == 26 ? 2952996808 : i == 27 ? 3210313671 :
        i == 28 ? 3336571891 : i == 29 ? 3584528711 : i == 30 ? 113926993  : 338241895
      )
    )
  ) : (
    i < 48 ? (
      i < 40 ? (
        i == 32 ? 666307205  : i == 33 ? 773529912  : i == 34 ? 1294757372 : i == 35 ? 1396182291 :
        i == 36 ? 1695183700 : i == 37 ? 1986661051 : i == 38 ? 2177026350 : 2456956037
      ) : (
        i == 40 ? 2730485921 : i == 41 ? 2820302411 : i == 42 ? 3259730800 : i == 43 ? 3345764771 :
        i == 44 ? 3516065817 : i == 45 ? 3600352804 : i == 46 ? 4094571909 : 275423344
      )
    ) : (
      i < 56 ? (
        i == 48 ? 430227734  : i == 49 ? 506948616  : i == 50 ? 659060556  : i == 51 ? 883997877 :
        i == 52 ? 958139571  : i == 53 ? 1322822218 : i == 54 ? 1537002063 : 1747873779
      ) : (
        i == 56 ? 1955562222 : i == 57 ? 2024104815 : i == 58 ? 2227730452 : i == 59 ? 2361852424 :
        i == 60 ? 2428436474 : i == 61 ? 2756734187 : i == 62 ? 3204031479 : 3329325298
      )
    )
  );

effect(mmap)
fn sha256_init(b:int) -> int =
  let b0 = wr32be(b, 128, 1779033703) in
  let b1 = wr32be(b0, 132, 3144134277) in
  let b2 = wr32be(b1, 136, 1013904242) in
  let b3 = wr32be(b2, 140, 2773480762) in
  let b4 = wr32be(b3, 144, 1359893119) in
  let b5 = wr32be(b4, 148, 2600822924) in
  let b6 = wr32be(b5, 152, 528734635) in
  wr32be(b6, 156, 1541459225);

effect(mmap)
fn sha256_w_load(b:int, i:int) -> int =
  wr32be(b, 160 + i * 4, rd32be(b, 416 + i * 4));

effect(mmap)
fn sha256_w_exp(b:int, k:int) -> int =
  let i = k + 16 in
  let w15 = rd32be(b, 160 + (i - 15) * 4) in
  let w2 = rd32be(b, 160 + (i - 2) * 4) in
  let s0 = u32_xor(u32_xor(u32_rotr(w15, 7), u32_rotr(w15, 18)), u32_shr(w15, 3)) in
  let s1 = u32_xor(u32_xor(u32_rotr(w2, 17), u32_rotr(w2, 19)), u32_shr(w2, 10)) in
  let v = u32(rd32be(b, 160 + (i - 16) * 4) + s0 + rd32be(b, 160 + (i - 7) * 4) + s1) in
  wr32be(b, 160 + i * 4, v);

effect(mmap)
fn sha256_round(b:int, i:int) -> int =
  let av = rd32be(b, 480) in
  let bv = rd32be(b, 484) in
  let cv = rd32be(b, 488) in
  let dv = rd32be(b, 492) in
  let ev = rd32be(b, 496) in
  let fv = rd32be(b, 500) in
  let gv = rd32be(b, 504) in
  let hv = rd32be(b, 508) in
  let big1 = u32_xor(u32_xor(u32_rotr(ev, 6), u32_rotr(ev, 11)), u32_rotr(ev, 25)) in
  let ch = u32_xor(u32_and(ev, fv), u32_and(u32_xor(ev, 4294967295), gv)) in
  let t1 = u32(hv + big1 + ch + sha256_k(i) + rd32be(b, 160 + i * 4)) in
  let big0 = u32_xor(u32_xor(u32_rotr(av, 2), u32_rotr(av, 13)), u32_rotr(av, 22)) in
  let maj = u32_xor(u32_xor(u32_and(av, bv), u32_and(av, cv)), u32_and(bv, cv)) in
  let t2 = u32(big0 + maj) in
  let b0 = wr32be(b, 508, gv) in
  let b1 = wr32be(b0, 504, fv) in
  let b2 = wr32be(b1, 500, ev) in
  let b3 = wr32be(b2, 496, u32(dv + t1)) in
  let b4 = wr32be(b3, 492, cv) in
  let b5 = wr32be(b4, 488, bv) in
  let b6 = wr32be(b5, 484, av) in
  wr32be(b6, 480, u32(t1 + t2));

effect(mmap)
fn sha256_acc_step(b:int, i:int) -> int =
  wr32be(b, 128 + i * 4, u32(rd32be(b, 128 + i * 4) + rd32be(b, 480 + i * 4)));

effect(mmap)
fn sha256_compress(b:int) -> int =
  let b0 = iterate(sha256_w_load, 16, b) in
  let b1 = iterate(sha256_w_exp, 48, b0) in
  let b2 = copy_bytes(b1, 128, 480, 32) in
  let b3 = iterate(sha256_round, 64, b2) in
  iterate(sha256_acc_step, 8, b3);

effect(mmap)
fn sha256_blk_step(b:int, blk:int) -> int =
  let msg = bslice_get_u64_le(b, 96) in
  let b1 = copy_bytes(b, msg + blk * 64, 416, 64) in
  sha256_compress(b1);

// Compute SHA-256(b[msg_off..msg_off+msg_len-1]) -> b[out_off..out_off+31]
effect(mmap)
fn sha256_digest(b:int, msg_off:int, msg_len:int, out_off:int) -> int =
  let nblk = msg_len >> 6 in
  let rem = msg_len & 63 in
  let b0 = sha256_init(b) in
  let b1 = nblk == 0 ? b0 : iterate(sha256_blk_step, nblk, bslice_put_u64_le_ret(b0, 96, msg_off)) in
  let b2 = zero_bytes(b1, 416, 64) in
  let b3 = copy_bytes(b2, msg_off + nblk * 64, 416, rem) in
  let b4 = wr8(b3, 416 + rem, 128) in
  let b5 = rem < 56 ? b4 : (
    let c1 = sha256_compress(b4) in
    zero_bytes(c1, 416, 64)
  ) in
  let bits = msg_len * 8 in
  let b6 = wr32be(b5, 472, (bits >> 32) & 4294967295) in
  let b7 = wr32be(b6, 476, bits & 4294967295) in
  let b8 = sha256_compress(b7) in
  copy_bytes(b8, 128, out_off, 32);

// ---- RFC 2104 HMAC-SHA256 & RFC 5869 HKDF-SHA256 ----
effect(mmap)
fn hmac_pad_step(b:int, i:int) -> int =
  let k = rd8(b, 512 + i) in
  wr8(wr8(b, 512 + i, k ^ 54), 576 + i, k ^ 92);

// HMAC-SHA256(key[k_off..k_len], msg[m_off..m_len]) -> out[out_off..out_off+31]
// Uses staging at 14336 (inner = ipad(64) || msg, outer = opad(64) || inner_hash(32)).
effect(mmap)
fn hmac_sha256(b:int, k_off:int, k_len:int, m_off:int, m_len:int, out_off:int) -> int =
  let b0 = zero_bytes(b, 512, 64) in
  let b1 = k_len <= 64
    ? copy_bytes(b0, k_off, 512, k_len)
    : sha256_digest(b0, k_off, k_len, 512) in
  let b2 = iterate(hmac_pad_step, 64, b1) in
  let b3 = copy_bytes(b2, 512, 14336, 64) in
  let b4 = copy_bytes(b3, m_off, 14400, m_len) in
  let b5 = sha256_digest(b4, 14336, 64 + m_len, 640) in
  let b6 = copy_bytes(b5, 576, 14336, 64) in
  let b7 = copy_bytes(b6, 640, 14400, 32) in
  sha256_digest(b7, 14336, 96, out_off);

// HKDF-Extract: PRK = HMAC-SHA256(salt, IKM)
effect(mmap)
fn hkdf_extract(b:int, salt_off:int, salt_len:int, ikm_off:int, ikm_len:int, out_off:int) -> int =
  hmac_sha256(b, salt_off, salt_len, ikm_off, ikm_len, out_off);

// HKDF-Expand (single block <= 32 bytes): OKM = HMAC-SHA256(PRK, info || 0x01)[0..out_len-1]
// Stage info||0x01 at 15360 so it does not alias hmac_sha256's ipad staging at 14336!
effect(mmap)
fn hkdf_expand_1blk(b:int, prk_off:int, info_off:int, info_len:int, out_off:int, out_len:int) -> int =
  let b0 = copy_bytes(b, info_off, 15360, info_len) in
  let b1 = wr8(b0, 15360 + info_len, 1) in
  let b2 = hmac_sha256(b1, prk_off, 32, 15360, info_len + 1, 640) in
  copy_bytes(b2, 640, out_off, out_len);

// Build HkdfLabel into b[704..] and expand (label at label_off, label_len; ctx at ctx_off, ctx_len)
// Format: uint16(out_len) || uint8(6 + label_len) || "tls13 " || label || uint8(ctx_len) || ctx
effect(mmap)
fn hkdf_expand_label(b:int, secret_off:int, label_off:int, label_len:int, ctx_off:int, ctx_len:int, out_off:int, out_len:int) -> int =
  let b0 = wr16be(b, 704, out_len) in
  let b1 = wr8(b0, 706, 6 + label_len) in
  let b2 = wr8(wr8(wr8(wr8(wr8(wr8(b1, 707, 116), 708, 108), 709, 115), 710, 49), 711, 51), 712, 32) in
  let b3 = copy_bytes(b2, label_off, 713, label_len) in
  let p = 713 + label_len in
  let b4 = wr8(b3, p, ctx_len) in
  let b5 = ctx_len > 0 ? copy_bytes(b4, ctx_off, p + 1, ctx_len) : b4 in
  hkdf_expand_1blk(b5, secret_off, 704, 10 + label_len + ctx_len, out_off, out_len);

// RFC 8446 §7.1 TLS 1.3 Key Schedule -> derives s_key (1280, 32B) and s_iv (1312, 12B)
effect(mmap)
fn tls13_derive_hs_keys(b:int, ch_body_off:int, ch_body_len:int, sh_body_off:int, sh_body_len:int) -> int =
  let b0 = zero_bytes(b, 1344, 32) in
  // empty_hash = SHA-256("")
  let b1 = sha256_digest(b0, 1344, 0, 1088) in
  // transcript_hash = SHA-256(ClientHello_body || ServerHello_body)
  let b2 = copy_bytes(b1, ch_body_off, 14336, ch_body_len) in
  let b3 = copy_bytes(b2, sh_body_off, 14336 + ch_body_len, sh_body_len) in
  let b4 = sha256_digest(b3, 14336, ch_body_len + sh_body_len, 1120) in
  // early_secret = HKDF-Extract(0, 0)
  let b5 = hkdf_extract(b4, 1344, 32, 1344, 32, 1152) in
  // label "derived" (7B) at 1408
  let b6 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(b5, 1408, 100), 1409, 101), 1410, 114), 1411, 105), 1412, 118), 1413, 101), 1414, 100) in
  // derived_secret = Derive-Secret(early_secret, "derived", "")
  let b7 = hkdf_expand_label(b6, 1152, 1408, 7, 1088, 32, 1184, 32) in
  // hs_secret = HKDF-Extract(derived_secret, shared_sec)
  let b8 = hkdf_extract(b7, 1184, 32, 1056, 32, 1216) in
  // label "s hs traffic" (12B) at 1408
  let b9 = wr8(wr8(wr8(wr8(wr8(wr8(b8, 1408, 115), 1409, 32), 1410, 104), 1411, 115), 1412, 32), 1413, 116) in
  let b10 = wr8(wr8(wr8(wr8(wr8(wr8(b9, 1414, 114), 1415, 97), 1416, 102), 1417, 102), 1418, 105), 1419, 99) in
  // s_hs_traffic = Derive-Secret(hs_secret, "s hs traffic", transcript_hash)
  let b11 = hkdf_expand_label(b10, 1216, 1408, 12, 1120, 32, 1248, 32) in
  // label "key" (3B) -> s_key (32B)
  let b12 = wr8(wr8(wr8(b11, 1408, 107), 1409, 101), 1410, 121) in
  let b13 = hkdf_expand_label(b12, 1248, 1408, 3, 1344, 0, 1280, 32) in
  // label "iv" (2B) -> s_iv (12B)
  let b14 = wr8(wr8(b13, 1408, 105), 1409, 118) in
  let b15 = hkdf_expand_label(b14, 1248, 1408, 2, 1344, 0, 1312, 12) in
  // label "finished" (8B) -> finished_key (32B at 2128)
  let b16 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b15, 1408, 102), 1409, 105), 1410, 110), 1411, 105), 1412, 115), 1413, 104), 1414, 101), 1415, 100) in
  let b17 = hkdf_expand_label(b16, 1248, 1408, 8, 1344, 0, 2128, 32) in
  // label "c hs traffic" (12B) -> c_hs_traffic (32B at 2048)
  let b18 = wr8(wr8(wr8(wr8(wr8(wr8(b17, 1408, 99), 1409, 32), 1410, 104), 1411, 115), 1412, 32), 1413, 116) in
  let b19 = wr8(wr8(wr8(wr8(wr8(wr8(b18, 1414, 114), 1415, 97), 1416, 102), 1417, 102), 1418, 105), 1419, 99) in
  let b20 = hkdf_expand_label(b19, 1216, 1408, 12, 1120, 32, 2048, 32) in
  // label "key" (3B) -> c_key (32B at 2080)
  let b21 = wr8(wr8(wr8(b20, 1408, 107), 1409, 101), 1410, 121) in
  let b22 = hkdf_expand_label(b21, 2048, 1408, 3, 1344, 0, 2080, 32) in
  // label "iv" (2B) -> c_iv (12B at 2112)
  let b23 = wr8(wr8(b22, 1408, 105), 1409, 118) in
  hkdf_expand_label(b23, 2048, 1408, 2, 1344, 0, 2112, 12);

// RFC 8446 §7.2 traffic secret ratcheting: secret' = HKDF-Expand-Label(secret, "traffic upd", "", 32)
effect(mmap)
fn tls13_ratchet_secret(b:int, sec_off:int, key_off:int, iv_off:int) -> int =
  // "traffic upd" (11B): 116 114 97 102 102 105 99 32 117 112 100
  let b0 = wr8(wr8(wr8(wr8(wr8(wr8(b, 1408, 116), 1409, 114), 1410, 97), 1411, 102), 1412, 102), 1413, 105) in
  let b1 = wr8(wr8(wr8(wr8(wr8(b0, 1414, 99), 1415, 32), 1416, 117), 1417, 112), 1418, 100) in
  let b2 = hkdf_expand_label(b1, sec_off, 1408, 11, 1344, 0, sec_off, 32) in
  let b3 = wr8(wr8(wr8(b2, 1408, 107), 1409, 101), 1410, 121) in
  let b4 = hkdf_expand_label(b3, sec_off, 1408, 3, 1344, 0, key_off, 32) in
  let b5 = wr8(wr8(b4, 1408, 105), 1409, 118) in
  hkdf_expand_label(b5, sec_off, 1408, 2, 1344, 0, iv_off, 12);

// ---- Constant-Time Composite-Field AES-256 + GHASH (AES-256-GCM, 0x1302) ----
// Exact algebraic GF(16)[T] S-box from src/selfhost/aes-gcm.gs (zero secret lookup tables).
fn aes_xtime(x:int) -> int =
  u32_xor(u32_and(u32_shl(x, 1), 4278124286), u32(u32_shr(u32_and(x, 2155905152), 7) * 27));

fn aes_basis_in(x:int) -> int =
  u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(
    u32_and(x, 16843009),
    u32_mul(u32_and(u32_shr(x, 1), 16843009), 43)),
    u32_mul(u32_and(u32_shr(x, 2), 16843009), 67)),
    u32_mul(u32_and(u32_shr(x, 3), 16843009), 73)),
    u32_mul(u32_and(u32_shr(x, 4), 16843009), 59)),
    u32_mul(u32_and(u32_shr(x, 5), 16843009), 214)),
    u32_mul(u32_and(u32_shr(x, 6), 16843009), 51)),
    u32_mul(u32_and(u32_shr(x, 7), 16843009), 225));

fn aes_basis_affine(x:int) -> int =
  u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(
    u32_mul(u32_and(x, 16843009), 31),
    u32_mul(u32_and(u32_shr(x, 1), 16843009), 178)),
    u32_mul(u32_and(u32_shr(x, 2), 16843009), 171)),
    u32_mul(u32_and(u32_shr(x, 3), 16843009), 54)),
    u32_mul(u32_and(u32_shr(x, 4), 16843009), 207)),
    u32_mul(u32_and(u32_shr(x, 5), 16843009), 165)),
    u32_mul(u32_and(u32_shr(x, 6), 16843009), 209)),
    u32_mul(u32_and(u32_shr(x, 7), 16843009), 228)),
    1667457891);

fn aes16_xtime(a:int) -> int =
  u32_xor(u32_and(u32_shl(a, 1), 235802126), u32_mul(u32_shr(u32_and(a, 134744072), 3), 3));

fn aes16_mask(x:int) -> int =
  u32_mul(u32_and(x, 16843009), 15);

fn aes16_mul(a:int, c:int) -> int =
  let a1 = aes16_xtime(a) in
  let a2 = aes16_xtime(a1) in
  let a3 = aes16_xtime(a2) in
  u32_xor(u32_xor(u32_xor(
    u32_and(a, aes16_mask(c)),
    u32_and(a1, aes16_mask(u32_shr(c, 1)))),
    u32_and(a2, aes16_mask(u32_shr(c, 2)))),
    u32_and(a3, aes16_mask(u32_shr(c, 3))));

fn aes16_square(a:int) -> int =
  u32_xor(u32_xor(u32_xor(
    u32_and(a, 16843009),
    u32_mul(u32_and(u32_shr(a, 1), 16843009), 4)),
    u32_mul(u32_and(u32_shr(a, 2), 16843009), 3)),
    u32_mul(u32_and(u32_shr(a, 3), 16843009), 12));

fn aes16_norm_square(a:int) -> int =
  u32_xor(u32_xor(u32_xor(
    u32_mul(u32_and(a, 16843009), 11),
    u32_mul(u32_and(u32_shr(a, 1), 16843009), 10)),
    u32_mul(u32_and(u32_shr(a, 2), 16843009), 14)),
    u32_mul(u32_and(u32_shr(a, 3), 16843009), 13));

fn aes16_inverse(a:int) -> int =
  let b0 = u32_and(a, 16843009) in
  let b1 = u32_and(u32_shr(a, 1), 16843009) in
  let b2 = u32_and(u32_shr(a, 2), 16843009) in
  let b3 = u32_and(u32_shr(a, 3), 16843009) in
  u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(u32_xor(
    b0,
    u32_mul(b1, 9)),
    u32_mul(u32_and(b0, b1), 6)),
    u32_mul(b2, 13)),
    u32_mul(u32_and(b0, b2), 7)),
    u32_mul(u32_and(b1, b2), 3)),
    u32_and(u32_and(b0, b1), b2)),
    u32_mul(b3, 15)),
    u32_mul(u32_and(b0, b3), 12)),
    u32_mul(u32_and(b1, b3), 10)),
    u32_mul(u32_and(u32_and(b0, b1), b3), 2)),
    u32_mul(u32_and(b2, b3), 8)),
    u32_mul(u32_and(u32_and(b0, b2), b3), 4)),
    u32_mul(u32_and(u32_and(b1, b2), b3), 9));

fn aes_subword(x:int) -> int =
  let basis = aes_basis_in(x) in
  let a = u32_and(basis, 252645135) in
  let c = u32_and(u32_shr(basis, 4), 252645135) in
  let norm = u32_xor(u32_xor(aes16_square(a), aes16_mul(a, c)), aes16_norm_square(c)) in
  let ni = aes16_inverse(norm) in
  aes_basis_affine(u32_or(aes16_mul(u32_xor(a, c), ni), u32_shl(aes16_mul(c, ni), 4)));

fn aes_rcon(i:int) -> int =
  i == 0 ? 16777216 : i == 1 ? 33554432 : i == 2 ? 67108864 : i == 3 ? 134217728 :
  i == 4 ? 268435456 : i == 5 ? 536870912 : 1073741824;

effect(mmap)
fn aes_expand_step(b:int, i:int) -> int =
  let at = 8 + 8 * i in
  let w0 = u32_xor(u32_xor(gw_get(b, at - 8), aes_subword(u32_rotl(gw_get(b, at - 1), 8))), aes_rcon(i)) in
  let w1 = u32_xor(w0, gw_get(b, at - 7)) in
  let w2 = u32_xor(w1, gw_get(b, at - 6)) in
  let w3 = u32_xor(w2, gw_get(b, at - 5)) in
  let w4 = u32_xor(aes_subword(w3), gw_get(b, at - 4)) in
  let w5 = u32_xor(w4, gw_get(b, at - 3)) in
  let w6 = u32_xor(w5, gw_get(b, at - 2)) in
  let w7 = u32_xor(w6, gw_get(b, at - 1)) in
  let t = gw_set(gw_set(gw_set(gw_set(b, at, w0), at + 1, w1), at + 2, w2), at + 3, w3) in
  i == 6 ? t : gw_set(gw_set(gw_set(gw_set(t, at + 4, w4), at + 5, w5), at + 6, w6), at + 7, w7);

effect(mmap)
fn aes256_expand(b:int) -> int =
  iterate(aes_expand_step, 7, b);

fn aes_mix(x:int) -> int =
  let r = u32_rotl(x, 8) in
  let total = u32_xor(u32_xor(u32_xor(x, r), u32_rotl(x, 16)), u32_rotl(x, 24)) in
  u32_xor(u32_xor(x, total), aes_xtime(u32_xor(x, r)));

effect(mmap)
fn aes_shift_col(b:int, i:int) -> int =
  u32_xor(u32_xor(u32_xor(
    u32_and(gw_get(b, 64 + i), 4278190080),
    u32_and(gw_get(b, 64 + u32_and(i + 1, 3)), 16711680)),
    u32_and(gw_get(b, 64 + u32_and(i + 2, 3)), 65280)),
    u32_and(gw_get(b, 64 + u32_and(i + 3, 3)), 255));

effect(mmap)
fn aes_sub_step(b:int, i:int) -> int =
  gw_set(b, 64 + i, aes_subword(gw_get(b, 60 + i)));

effect(mmap)
fn aes_round_step(b:int, i:int) -> int =
  let round = bslice_get_u64_le(b, 88) in
  let x = aes_shift_col(b, i) in
  let m = round == 14 ? x : aes_mix(x) in
  gw_set(b, 60 + i, u32_xor(m, gw_get(b, 4 * round + i)));

effect(mmap)
fn aes_round(b:int, i:int) -> int =
  let b0 = iterate(aes_sub_step, 4, b) in
  iterate(aes_round_step, 4, bslice_put_u64_le_ret(b0, 88, i + 1));

effect(mmap)
fn aes_initial_step(b:int, i:int) -> int =
  gw_set(b, 60 + i, u32_xor(gw_get(b, 60 + i), gw_get(b, i)));

effect(mmap)
fn aes256_block(b:int) -> int =
  iterate(aes_round, 14, iterate(aes_initial_step, 4, b));

// Constant-time GF(2^128) GHASH multiply: Z = X * H
effect(mmap)
fn gcm_mul_step(b:int, i:int) -> int =
  let word = u32_shr(i, 5) in
  let bit = 31 - u32_and(i, 31) in
  let mask = u32(0 - u32_and(u32_shr(gw_get(b, 84 + word), bit), 1)) in
  let va = gw_get(b, 76) in
  let vb = gw_get(b, 77) in
  let vc = gw_get(b, 78) in
  let vd = gw_get(b, 79) in
  let z0 = u32_xor(gw_get(b, 80), u32_and(va, mask)) in
  let z1 = u32_xor(gw_get(b, 81), u32_and(vb, mask)) in
  let z2 = u32_xor(gw_get(b, 82), u32_and(vc, mask)) in
  let z3 = u32_xor(gw_get(b, 83), u32_and(vd, mask)) in
  let red = u32_and(u32(0 - u32_and(vd, 1)), 3774873600) in
  let b0 = gw_set(b, 76, u32_xor(u32_shr(va, 1), red)) in
  let b1 = gw_set(b0, 77, u32_or(u32_shr(vb, 1), u32_shl(va, 31))) in
  let b2 = gw_set(b1, 78, u32_or(u32_shr(vc, 1), u32_shl(vb, 31))) in
  let b3 = gw_set(b2, 79, u32_or(u32_shr(vd, 1), u32_shl(vc, 31))) in
  let b4 = gw_set(b3, 80, z0) in
  let b5 = gw_set(b4, 81, z1) in
  let b6 = gw_set(b5, 82, z2) in
  gw_set(b6, 83, z3);

effect(mmap)
fn gcm_begin_mul(b:int, i:int) -> int =
  let b0 = gw_set(b, 76 + i, gw_get(b, 68 + i)) in
  let b1 = gw_set(b0, 80 + i, 0) in
  gw_set(b1, 84 + i, u32_xor(gw_get(b1, 84 + i), gw_get(b1, 72 + i)));

effect(mmap)
fn gcm_copy_z_to_y(b:int, i:int) -> int =
  gw_set(b, 72 + i, gw_get(b, 80 + i));

effect(mmap)
fn gcm_hash_block(b:int) -> int =
  iterate(gcm_copy_z_to_y, 4, iterate(gcm_mul_step, 128, iterate(gcm_begin_mul, 4, b)));

effect(mmap)
fn gcm_init_from_key_nonce(b:int, key_off:int, nonce_off:int) -> int =
  let b0 = copy_bytes(b, key_off, 1536, 32) in
  let b1 = aes256_expand(b0) in
  // H = AES-256(K, 0^128) -> words 68..71
  let b2 = zero_bytes(b1, 1536 + 60 * 4, 16) in
  let b3 = aes256_block(b2) in
  let b4 = copy_bytes(b3, 1536 + 60 * 4, 1536 + 68 * 4, 16) in
  // Y = 0^128 -> words 72..75
  let b5 = zero_bytes(b4, 1536 + 72 * 4, 16) in
  // J0 = nonce (12 B) || 0x00000001 -> words 88..91
  let b6 = copy_bytes(b5, nonce_off, 1536 + 88 * 4, 12) in
  let b7 = gw_set(b6, 91, 1) in
  // E(K, J0) -> words 92..95
  let b8 = copy_bytes(b7, 1536 + 88 * 4, 1536 + 60 * 4, 16) in
  let b9 = aes256_block(b8) in
  copy_bytes(b9, 1536 + 60 * 4, 1536 + 92 * 4, 16);

// Feed 16-byte block at off (zero-padded if len < 16) into GHASH
effect(mmap)
fn gcm_ghash_padded(b:int, off:int, len:int) -> int =
  let b0 = zero_bytes(b, 1536 + 84 * 4, 16) in
  let b1 = len > 0 ? copy_bytes(b0, off, 1536 + 84 * 4, len) : b0 in
  gcm_hash_block(b1);

effect(mmap)
fn gcm_ct_hash_step(b:int, blk:int) -> int =
  let ct_off = bslice_get_u64_le(b, 96) in
  let ct_len = bslice_get_u64_le(b, 104) in
  let pos = blk * 16 in
  let rem = ct_len - pos in
  let take = rem >= 16 ? 16 : rem in
  gcm_ghash_padded(b, ct_off + pos, take);

// AES-256-CTR decrypt single block blk (counter = 2 + blk)
effect(mmap)
fn gcm_ctr_dec_step(b:int, blk:int) -> int =
  let ct_off = bslice_get_u64_le(b, 96) in
  let ct_len = bslice_get_u64_le(b, 104) in
  let pt_off = bslice_get_u64_le(b, 72) in
  let pos = blk * 16 in
  let rem = ct_len - pos in
  let take = rem >= 16 ? 16 : rem in
  let b0 = copy_bytes(b, 1536 + 88 * 4, 1536 + 60 * 4, 12) in
  let b1 = gw_set(b0, 63, 2 + blk) in
  let b2 = aes256_block(b1) in
  let b3 = bslice_put_u64_le_ret(bslice_put_u64_le_ret(b2, 120, pos), 88, take) in
  // XOR up to 16 bytes
  let ks = 1536 + 60 * 4 in
  let i = 0 in
  let z0  = i + 0  < take ? wr8(b3, pt_off + pos + 0,  rd8(b3, ct_off + pos + 0)  ^ rd8(b3, ks + 0))  : b3 in
  let z1  = i + 1  < take ? wr8(z0, pt_off + pos + 1,  rd8(z0, ct_off + pos + 1)  ^ rd8(z0, ks + 1))  : z0 in
  let z2  = i + 2  < take ? wr8(z1, pt_off + pos + 2,  rd8(z1, ct_off + pos + 2)  ^ rd8(z1, ks + 2))  : z1 in
  let z3  = i + 3  < take ? wr8(z2, pt_off + pos + 3,  rd8(z2, ct_off + pos + 3)  ^ rd8(z2, ks + 3))  : z2 in
  let z4  = i + 4  < take ? wr8(z3, pt_off + pos + 4,  rd8(z3, ct_off + pos + 4)  ^ rd8(z3, ks + 4))  : z3 in
  let z5  = i + 5  < take ? wr8(z4, pt_off + pos + 5,  rd8(z4, ct_off + pos + 5)  ^ rd8(z4, ks + 5))  : z4 in
  let z6  = i + 6  < take ? wr8(z5, pt_off + pos + 6,  rd8(z5, ct_off + pos + 6)  ^ rd8(z5, ks + 6))  : z5 in
  let z7  = i + 7  < take ? wr8(z6, pt_off + pos + 7,  rd8(z6, ct_off + pos + 7)  ^ rd8(z6, ks + 7))  : z6 in
  let z8  = i + 8  < take ? wr8(z7, pt_off + pos + 8,  rd8(z7, ct_off + pos + 8)  ^ rd8(z7, ks + 8))  : z7 in
  let z9  = i + 9  < take ? wr8(z8, pt_off + pos + 9,  rd8(z8, ct_off + pos + 9)  ^ rd8(z8, ks + 9))  : z8 in
  let z10 = i + 10 < take ? wr8(z9, pt_off + pos + 10, rd8(z9, ct_off + pos + 10) ^ rd8(z9, ks + 10)) : z9 in
  let z11 = i + 11 < take ? wr8(z10, pt_off + pos + 11, rd8(z10, ct_off + pos + 11) ^ rd8(z10, ks + 11)) : z10 in
  let z12 = i + 12 < take ? wr8(z11, pt_off + pos + 12, rd8(z11, ct_off + pos + 12) ^ rd8(z11, ks + 12)) : z11 in
  let z13 = i + 13 < take ? wr8(z12, pt_off + pos + 13, rd8(z12, ct_off + pos + 13) ^ rd8(z12, ks + 13)) : z12 in
  let z14 = i + 14 < take ? wr8(z13, pt_off + pos + 14, rd8(z13, ct_off + pos + 14) ^ rd8(z13, ks + 14)) : z13 in
  i + 15 < take ? wr8(z14, pt_off + pos + 15, rd8(z14, ct_off + pos + 15) ^ rd8(z14, ks + 15)) : z14;

effect(mmap)
fn gcm_tag_xor_step(b:int, i:int) -> int =
  let y = gw_get(b, 72 + i) in
  let e = gw_get(b, 92 + i) in
  wr32be(b, 1920 + i * 4, u32_xor(y, e));

// Verify & decrypt TLSCiphertext with 5-byte AAD at aad_off, CT at ct_off (ct_len), tag at ct_off+ct_len.
// Returns 1 if tag matches & decrypted into pt_off, else 0 (fail-closed).
effect(mmap)
fn aes256_gcm_open(b:int, key_off:int, nonce_off:int, aad_off:int, ct_off:int, ct_len:int, pt_off:int) -> int =
  let b0 = gcm_init_from_key_nonce(b, key_off, nonce_off) in
  // GHASH(AAD = 5 bytes, padded to 16)
  let b1 = gcm_ghash_padded(b0, aad_off, 5) in
  // GHASH(CT blocks)
  let nblk = (ct_len + 15) >> 4 in
  let b2 = nblk == 0 ? b1 : iterate(gcm_ct_hash_step, nblk, bslice_put_u64_le_ret(bslice_put_u64_le_ret(b1, 96, ct_off), 104, ct_len)) in
  // GHASH(bit_len(AAD) || bit_len(CT)) as two BE64
  let b3 = zero_bytes(b2, 1536 + 84 * 4, 16) in
  let b4 = gw_set(b3, 85, 40) in
  let b5 = gw_set(b4, 87, ct_len * 8) in
  let b6 = gcm_hash_block(b5) in
  let b7 = iterate(gcm_tag_xor_step, 4, b6) in
  let ok = ct_eq(b7, 1920, ct_off + ct_len, 16) in
  ok != 1 ? 0 : (
    let b8 = nblk == 0 ? b7 : iterate(gcm_ctr_dec_step, nblk, bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(b7, 96, ct_off), 104, ct_len), 72, pt_off)) in
    1 + b8 * 0
  );

// Encrypt & authenticate plaintext into TLS 1.3 TLSCiphertext record at out_rec_off (5B hdr + pt_len CT + 16B tag)
effect(mmap)
fn aes256_gcm_seal(b:int, key_off:int, nonce_off:int, pt_off:int, pt_len:int, out_rec_off:int) -> int =
  let b0 = wr8(wr8(wr8(wr16be(b, out_rec_off + 3, pt_len + 16), out_rec_off, 23), out_rec_off + 1, 3), out_rec_off + 2, 3) in
  let b1 = gcm_init_from_key_nonce(b0, key_off, nonce_off) in
  let nblk = (pt_len + 15) >> 4 in
  let b2 = nblk == 0 ? b1 : iterate(gcm_ctr_dec_step, nblk, bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(b1, 96, pt_off), 104, pt_len), 72, out_rec_off + 5)) in
  let b3 = gcm_ghash_padded(b2, out_rec_off, 5) in
  let b4 = nblk == 0 ? b3 : iterate(gcm_ct_hash_step, nblk, bslice_put_u64_le_ret(bslice_put_u64_le_ret(b3, 96, out_rec_off + 5), 104, pt_len)) in
  let b5 = zero_bytes(b4, 1536 + 84 * 4, 16) in
  let b6 = gw_set(gw_set(b5, 85, 40), 87, pt_len * 8) in
  let b7 = iterate(gcm_tag_xor_step, 4, gcm_hash_block(b6)) in
  copy_bytes(b7, 1920, out_rec_off + 5 + pt_len, 16);

// ---- TLS 1.3 Nonce derivation: nonce = iv XOR padded_be64(seq) ----
effect(mmap)
fn make_tls13_nonce_step(b:int, i:int) -> int =
  let seq = bslice_get_u64_le(b, 80) in
  let iv_off = bslice_get_u64_le(b, 2296) in
  let sb = i < 4 ? 0 : ((seq >> ((11 - i) * 8)) & 255) in
  wr8(b, 1328 + i, rd8(b, iv_off + i) ^ sb);

effect(mmap)
fn make_tls13_nonce_from(b:int, iv_off:int, seq:int) -> int =
  iterate(make_tls13_nonce_step, 12, bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 2296, iv_off), 80, seq));

effect(mmap)
fn make_tls13_nonce(b:int, seq:int) -> int =
  make_tls13_nonce_from(b, 1312, seq);

fn hex_nib(ch:int) -> int =
  (ch >= 48 && ch <= 57) ? (ch - 48) : (
    (ch >= 97 && ch <= 102) ? (ch - 87) : (
      (ch >= 65 && ch <= 70) ? (ch - 55) : -1
    )
  );

effect(mmap)
fn parse_spki_pin_step(b:int, i:int) -> int =
  bslice_get_u64_le(b, 2288) != 1 ? b : (
    let hi = hex_nib(cli_argv_byte(2, i * 2)) in
    let lo = hex_nib(cli_argv_byte(2, i * 2 + 1)) in
    (hi < 0 || lo < 0) ? bslice_put_u64_le_ret(b, 2288, 2) : wr8(b, 2224 + i, (hi << 4) | lo)
  );

// Encrypted HTTP/1.1 GET inner plaintext (56B HTTP + 1B inner_ct=23 = 57B at o)
effect(mmap)
fn build_http_get_inner(b:int, o:int) -> int =
  let b1 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b, o+0, 71), o+1, 69), o+2, 84), o+3, 32), o+4, 47), o+5, 32), o+6, 72), o+7, 84) in
  let b2 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b1, o+8, 84), o+9, 80), o+10, 47), o+11, 49), o+12, 46), o+13, 49), o+14, 13), o+15, 10) in
  let b3 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b2, o+16, 72), o+17, 111), o+18, 115), o+19, 116), o+20, 58), o+21, 32), o+22, 49), o+23, 50) in
  let b4 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b3, o+24, 55), o+25, 46), o+26, 48), o+27, 46), o+28, 48), o+29, 46), o+30, 49), o+31, 13) in
  let b5 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b4, o+32, 10), o+33, 67), o+34, 111), o+35, 110), o+36, 110), o+37, 101), o+38, 99), o+39, 116) in
  let b6 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b5, o+40, 105), o+41, 111), o+42, 110), o+43, 58), o+44, 32), o+45, 99), o+46, 108), o+47, 111) in
  let b7 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b6, o+48, 115), o+49, 101), o+50, 13), o+51, 10), o+52, 13), o+53, 10), o+54, 23), o+55, 0) in
  b7;

// ---- HTTP CONNECT & TLS 1.3 Handshake Framing ----
effect(mmap)
fn set_connect_req(b:int) -> int =
  let o = 4096 in
  let z0 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b, o+0,67), o+1,79), o+2,78), o+3,78), o+4,69), o+5,67), o+6,84), o+7,32) in
  let z1 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(z0, o+8,49), o+9,46), o+10,49), o+11,46), o+12,49), o+13,46), o+14,49), o+15,58) in
  let z2 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(z1, o+16,52), o+17,52), o+18,51), o+19,32), o+20,72), o+21,84), o+22,84), o+23,80) in
  let z3 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(z2, o+24,47), o+25,49), o+26,46), o+27,49), o+28,13), o+29,10), o+30,72), o+31,111) in
  let z4 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(z3, o+32,115), o+33,116), o+34,58), o+35,32), o+36,49), o+37,46), o+38,49), o+39,46) in
  let z5 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(z4, o+40,49), o+41,46), o+42,49), o+43,58), o+44,52), o+45,52), o+46,51), o+47,13) in
  wr8(wr8(wr8(z5, o+48,10), o+49,13), o+50,10);

effect(mmap)
fn fill_client_keys_step(b:int, i:int) -> int =
  wr8(b, 960 + i, (i * 13 + 37) & 255);

// Build RFC 8446 TLS 1.3 ClientHello (105 B record) at 12288 with real X25519 pubkey
effect(mmap)
fn build_client_hello(b:int) -> int =
  let b0 = iterate(fill_client_keys_step, 32, b) in
  // Compute real client_pub = X25519(client_priv, 9) -> b[992..1023]
  let b1 = x25519_base(b0, 992, 960) in
  let o = 12288 in
  // Record header: handshake(22), legacy_version 0x0301, len 100
  let b2 = wr8(wr16be(wr16be(b1, o + 1, 769), o + 3, 100), o, 22) in
  // Handshake header: ClientHello(1), 24-bit len 96
  let b3 = wr8(wr8(wr8(wr8(b2, o + 5, 1), o + 6, 0), o + 7, 0), o + 8, 96) in
  // legacy_version 0x0303
  let b4 = wr16be(b3, o + 9, 771) in
  // random (32 B deterministic nonce at o+11..o+42)
  let b5 = copy_bytes(b4, 960, o + 11, 32) in
  // legacy_session_id len = 0
  let b6 = wr8(b5, o + 43, 0) in
  // cipher_suites len = 6: 0x1302 (AES-256-GCM), 0x1301, 0x1303
  let b7 = wr16be(wr16be(wr16be(wr16be(b6, o + 44, 6), o + 46, 4866), o + 48, 4865), o + 50, 4867) in
  // legacy_compression_methods len = 1, null(0)
  let b8 = wr8(wr8(b7, o + 52, 1), o + 53, 0) in
  // extensions len = 49: supported_versions(7) + key_share(42)
  let b9 = wr16be(b8, o + 54, 49) in
  // ext supported_versions (0x002b), len 3, list len 2, 0x0304
  let b10 = wr16be(wr8(wr16be(wr16be(b9, o + 56, 43), o + 58, 3), o + 60, 2), o + 61, 772) in
  // ext key_share (0x0033), len 38, client_shares_len 36, group 0x001d, key_len 32
  let b11 = wr16be(wr16be(wr16be(wr16be(wr16be(b10, o + 63, 51), o + 65, 38), o + 67, 36), o + 69, 29), o + 71, 32) in
  // real X25519 pubkey at o+73..o+104
  copy_bytes(b11, 992, o + 73, 32);

// Parse CLI port
effect(mmap)
fn parse_port_step(b:int, idx:int) -> int =
  let st = bslice_get_u64_le(b, 8) in
  st != 0 ? b : (
    let ch = cli_argv_byte(1, idx) in
    ch == 0 ? bslice_put_u64_le_ret(b, 8, 1) : (
      (ch < 48 || ch > 57) ? bslice_put_u64_le_ret(b, 8, 2) : (
        let nxt = bslice_get_u64_le(b, 0) * 10 + (ch - 48) in
        nxt > 65535 ? bslice_put_u64_le_ret(b, 8, 2) : bslice_put_u64_le_ret(b, 0, nxt)
      )
    )
  );

effect(net_tcp, read, mmap)
fn recv_connect_step(b:int, step_i:int) -> int =
  bslice_get_u64_le(b, 32) != 0 ? b : (
    let fd = bslice_get_u64_le(b, 16) in
    let tot = bslice_get_u64_le(b, 24) in
    let rem = 1024 - tot in
    rem <= 0 ? bslice_put_u64_le_ret(b, 32, 1) : (
      let n = sys_read(fd, b + 8192 + tot, rem) in
      n <= 0 ? bslice_put_u64_le_ret(b, 32, 1) : (
        let nt = tot + n in
        let b1 = bslice_put_u64_le_ret(b, 24, nt) in
        nt >= 12 ? bslice_put_u64_le_ret(b1, 32, 1) : b1
      )
    )
  );

effect(net_tcp, read, mmap)
fn recv_tls_step(b:int, step_i:int) -> int =
  bslice_get_u64_le(b, 48) != 0 ? b : (
    let fd = bslice_get_u64_le(b, 16) in
    let tot = bslice_get_u64_le(b, 40) in
    let rem = 4096 - tot in
    rem <= 0 ? bslice_put_u64_le_ret(b, 48, 1) : (
      let n = sys_read(fd, b + 20480 + tot, rem) in
      n <= 0 ? bslice_put_u64_le_ret(b, 48, 1) : (
        let nt = tot + n in
        let b1 = bslice_put_u64_le_ret(b, 40, nt) in
        nt < 5 ? b1 : (
          let r1_type = rd8(b1, 20480) in
          (r1_type != 22 && r1_type != 21) ? bslice_put_u64_le_ret(b1, 48, 1) : (
          let r1_end = 5 + rd16be(b1, 20483) in
          (r1_type == 21 && nt >= r1_end) ? bslice_put_u64_le_ret(b1, 48, 1) : (
            nt < r1_end + 5 ? b1 : (
              let r2_end = r1_end + 5 + rd16be(b1, 20480 + r1_end + 3) in
              nt >= r2_end ? bslice_put_u64_le_ret(b1, 48, 1) : b1
            )
          ))
        )
      )
    )
  );

effect(mmap)
fn is_http_200_at(b:int, o:int, total:int) -> int =
  total < 12 ? 0 : (
    (rd8(b, o + 0) == 72 && rd8(b, o + 1) == 84 && rd8(b, o + 2) == 84 &&
     rd8(b, o + 3) == 80 && rd8(b, o + 4) == 47 && rd8(b, o + 5) == 49 &&
     rd8(b, o + 6) == 46 && rd8(b, o + 8) == 32 && rd8(b, o + 9) == 50 &&
     rd8(b, o + 10) == 48 && rd8(b, o + 11) == 48) ? 1 : 0
  );

// Scan up to 16 ServerHello extensions for key_share (0x0033, group 0x001d, len 32)
effect(mmap)
fn find_ks_step(b:int, _i:int) -> int =
  let found = bslice_get_u64_le(b, 72) in
  let pos = bslice_get_u64_le(b, 56) in
  let end = bslice_get_u64_le(b, 64) in
  (found != 0 || pos + 4 > end) ? b : (
    let et = rd16be(b, pos) in
    let el = rd16be(b, pos + 2) in
    pos + 4 + el > end ? bslice_put_u64_le_ret(b, 56, end) : (
      et == 51
        ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 72, pos), 56, end)
        : bslice_put_u64_le_ret(b, 56, pos + 4 + el)
    )
  );

effect(net_tcp, read, mmap)
fn recv_tls_http_step(b:int, step_i:int) -> int =
  bslice_get_u64_le(b, 48) != 0 ? b : (
    let fd = bslice_get_u64_le(b, 16) in
    let tot = bslice_get_u64_le(b, 40) in
    let rem = 4096 - tot in
    rem <= 0 ? bslice_put_u64_le_ret(b, 48, 1) : (
      let n = sys_read(fd, b + 24576 + tot, rem) in
      n <= 0 ? bslice_put_u64_le_ret(b, 48, 1) : (
        let nt = tot + n in
        let b1 = bslice_put_u64_le_ret(b, 40, nt) in
        nt < 5 ? b1 : (
          let r_end = 5 + rd16be(b1, 24579) in
          nt >= r_end ? bslice_put_u64_le_ret(b1, 48, 1) : b1
        )
      )
    )
  );

effect(net_tcp, read, write, close, mmap)
fn recv_and_check_http200(b:int) -> int =
  let b1 = iterate(recv_tls_http_step, 32, bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 40, 0), 48, 0)) in
  let rtot = bslice_get_u64_le(b1, 40) in
  let ro = 24576 in
  rtot < 22 ? 9 : (
    let rtype = rd8(b1, ro) in
    rtype == 21 ? 8 : (
      rtype != 23 ? 9 : (
        let rlen = rd16be(b1, ro + 3) in
        (rlen < 17 || 5 + rlen > rtot) ? 9 : (
          let rct_len = rlen - 16 in
          let sseq = bslice_get_u64_le(b1, 2304) in
          let b2 = make_tls13_nonce(bslice_put_u64_le_ret(b1, 2304, sseq + 1), sseq) in
          let rok = aes256_gcm_open(b2, 1280, 1328, ro, ro + 5, rct_len, 32768) in
          rok != 1 ? 11 : (
            rd8(b2, 32768 + rct_len - 1) != 23 ? 12 : (
              is_http_200_at(b2, 32768, rct_len - 1) == 1 ? 0 : 12
            )
          )
        )
      )
    )
  );

// Handle KeyUpdate (type=24, len=1, req in {0,1}) + bidirectional ratchet + Record 4 decrypt
effect(net_tcp, read, write, close, mmap)
fn handle_key_update(b:int, rct_len:int) -> int =
  rct_len < 6 ? 15 : (
    (rd8(b, 32768) != 24 || rd8(b, 32769) != 0 || rd8(b, 32770) != 0 || rd8(b, 32771) != 1) ? 15 : (
      let req = rd8(b, 32772) in
      (req != 0 && req != 1) ? 15 : (
        // Ratchet server traffic secret & reset server seq=0
        let b1 = bslice_put_u64_le_ret(tls13_ratchet_secret(b, 1248, 1280, 1312), 2304, 0) in
        req == 0 ? recv_and_check_http200(b1) : (
          // Respond with KeyUpdate(update_not_requested=0) encrypted under current c_key/c_iv/c_seq, then ratchet client
          let b2 = wr8(wr8(wr8(wr8(wr8(wr8(b1, 16512, 24), 16513, 0), 16514, 0), 16515, 1), 16516, 0), 16517, 22) in
          let cseq = bslice_get_u64_le(b2, 2312) in
          let b3 = make_tls13_nonce_from(bslice_put_u64_le_ret(b2, 2312, cseq + 1), 2112, cseq) in
          let b4 = aes256_gcm_seal(b3, 2080, 1328, 16512, 6, 16384) in
          let fd = bslice_get_u64_le(b4, 16) in
          let sw = sys_write(fd, b4 + 16384, 27) in
          sw != 27 ? 7 : (
            let b5 = bslice_put_u64_le_ret(tls13_ratchet_secret(b4, 2048, 2080, 2112), 2312, 0) in
            recv_and_check_http200(b5)
          )
        )
      )
    )
  );


// ---- Mission 4.4: Multi-Stream VPN Tunnel Framing (GSVM) + Sliding-Window Anti-Replay + Auto-Rekey ----
// Arena slots:
//   2320 = mux_init (0=unseen, 1=seen)
//   2328 = mux_max_seq
//   2336 = mux_win_lo (64-bit sliding replay bitmap)
//   2344 = mux_msg_cnt (since last rekey; auto-rekey limit = 4)
//   2352 = mux_byte_cnt (since last rekey; auto-rekey limit = 256)
//   2360 = mux_rekey_cnt (total rekeys)
//   2368 = mux_done (0=active, 1=FIN clean, 2=error)
//   2376 = mux_err (exit code on error: 16=replay, 17=idle/EOF, 18=corrupt/trunc)
//   2384 = mux_stream_mask (16-bit seen stream bitmask)
//   2392 = mux_msg_total
//   2400 = mux_byte_total
//   2408 = mux_idle_cnt
effect(mmap)
fn is_gsvm_at(b:int, o:int, total:int) -> int =
  total < 12 ? 0 : (
    (rd8(b, o) == 71 && rd8(b, o + 1) == 83 && rd8(b, o + 2) == 86 && rd8(b, o + 3) == 77) ? 1 : 0
  );

effect(mmap)
fn mux_fail(b:int, code:int) -> int =
  bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 2368, 2), 2376, code);

effect(mmap)
fn mux_replay_update(b:int, seq:int) -> int =
  let init = bslice_get_u64_le(b, 2320) in
  init == 0 ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 2320, 1), 2328, seq), 2336, 1) : (
    let maxs = bslice_get_u64_le(b, 2328) in
    let win = bslice_get_u64_le(b, 2336) in
    seq > maxs ? (
      let d = seq - maxs in
      let nw = d >= 64 ? 1 : ((win << d) | 1) in
      bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 2328, seq), 2336, nw)
    ) : (
      let d = maxs - seq in
      d >= 64 ? mux_fail(b, 16) : (
        ((win >> d) & 1) != 0 ? mux_fail(b, 16) : bslice_put_u64_le_ret(b, 2336, win | (1 << d))
      )
    )
  );

effect(net_tcp, read, write, close, mmap)
fn mux_send_ku_and_ratchet_both(b:int) -> int =
  let b1 = wr8(wr8(wr8(wr8(wr8(wr8(b, 16512, 24), 16513, 0), 16514, 0), 16515, 1), 16516, 0), 16517, 22) in
  let cseq = bslice_get_u64_le(b1, 2312) in
  let b2 = make_tls13_nonce_from(bslice_put_u64_le_ret(b1, 2312, cseq + 1), 2112, cseq) in
  let b3 = aes256_gcm_seal(b2, 2080, 1328, 16512, 6, 16384) in
  let fd = bslice_get_u64_le(b3, 16) in
  let sw = sys_write(fd, b3 + 16384, 27) in
  sw != 27 ? mux_fail(b3, 7) : (
    let b4 = bslice_put_u64_le_ret(tls13_ratchet_secret(b3, 2048, 2080, 2112), 2312, 0) in
    let b5 = bslice_put_u64_le_ret(tls13_ratchet_secret(b4, 1248, 1280, 1312), 2304, 0) in
    bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(b5, 2344, 0), 2352, 0), 2360, bslice_get_u64_le(b5, 2360) + 1)
  );

effect(net_tcp, read, write, close, mmap)
fn mux_maybe_rekey(b:int) -> int =
  (bslice_get_u64_le(b, 2344) >= 4 || bslice_get_u64_le(b, 2352) >= 256) ? mux_send_ku_and_ratchet_both(b) : b;

effect(net_tcp, read, write, close, mmap)
fn mux_send_frame(b:int, ftype:int, sid:int, seq:int, plen:int, p_off:int) -> int =
  let b0 = wr8(wr8(wr8(wr8(b, 18432, 71), 18433, 83), 18434, 86), 18435, 77) in
  let b1 = wr16be(wr8(wr8(b0, 18436, ftype), 18437, sid), 18438, seq) in
  let b2 = wr16be(wr16be(b1, 18440, 0), 18442, plen) in
  let b3 = plen > 0 ? copy_bytes(b2, p_off, 18444, plen) : b2 in
  let b4 = wr8(b3, 18444 + plen, 23) in
  let inner_len = 13 + plen in
  let cseq = bslice_get_u64_le(b4, 2312) in
  let b5 = make_tls13_nonce_from(bslice_put_u64_le_ret(b4, 2312, cseq + 1), 2112, cseq) in
  let b6 = aes256_gcm_seal(b5, 2080, 1328, 18432, inner_len, 16384) in
  let wire_len = 5 + inner_len + 16 in
  let fd = bslice_get_u64_le(b6, 16) in
  let sw = sys_write(fd, b6 + 16384, wire_len) in
  sw != wire_len ? mux_fail(b6, 7) : b6;

effect(net_tcp, read, write, close, mmap)
fn mux_handle_fin(b:int, sid:int, seq:int) -> int =
  let t0 = wr16be(b, 16768, bslice_get_u64_le(b, 2384) & 65535) in
  let t1 = wr16be(t0, 16770, bslice_get_u64_le(b, 2360) & 65535) in
  let t2 = wr16be(t1, 16772, bslice_get_u64_le(b, 2392) & 65535) in
  let t3 = wr16be(t2, 16774, bslice_get_u64_le(b, 2400) & 65535) in
  let b1 = mux_send_frame(t3, 5, sid, seq, 8, 16768) in
  bslice_get_u64_le(b1, 2368) != 0 ? b1 : bslice_put_u64_le_ret(b1, 2368, 1);

effect(net_tcp, read, write, close, mmap)
fn mux_handle_peer_ku(b:int, rct_len:int) -> int =
  rct_len < 6 ? mux_fail(b, 15) : (
    (rd8(b, 32768) != 24 || rd8(b, 32769) != 0 || rd8(b, 32770) != 0 || rd8(b, 32771) != 1) ? mux_fail(b, 15) : (
      let req = rd8(b, 32772) in
      (req != 0 && req != 1) ? mux_fail(b, 15) : (
        let b1 = bslice_put_u64_le_ret(tls13_ratchet_secret(b, 1248, 1280, 1312), 2304, 0) in
        let b2 = ev_mark_mask(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(b1, 2344, 0), 2352, 0), 2360, bslice_get_u64_le(b1, 2360) + 1), 4) in
        req == 0 ? b2 : (
          let b3 = wr8(wr8(wr8(wr8(wr8(wr8(b2, 16512, 24), 16513, 0), 16514, 0), 16515, 1), 16516, 0), 16517, 22) in
          let cseq = bslice_get_u64_le(b3, 2312) in
          let b4 = make_tls13_nonce_from(bslice_put_u64_le_ret(b3, 2312, cseq + 1), 2112, cseq) in
          let b5 = aes256_gcm_seal(b4, 2080, 1328, 16512, 6, 16384) in
          let fd = bslice_get_u64_le(b5, 16) in
          let sw = sys_write(fd, b5 + 16384, 27) in
          sw != 27 ? mux_fail(b5, 7) : bslice_put_u64_le_ret(tls13_ratchet_secret(b5, 2048, 2080, 2112), 2312, 0)
        )
      )
    )
  );


// ---- Mission 4.4 Relay Layer: Per-Stream State (0=OPEN,1=HALF_CLOSE,2=RST), Backpressure (512B),
//      Stream-to-Stream Forwarding (ftype=6), RST/HALF_CLOSE Isolation (7/10), Drain (9),
//      Polymorphic Padding (flags & 256), and Active-Probe Decoy Fallback ----
// Arena slots:
//   2416..2543 = stream_state[0..15] (u64)
//   2544..2671 = stream_used[0..15]  (u64, credit window max 512 B)
//   2672       = relay_rst_cnt
//   2680       = relay_bp_cnt
//   2688       = relay_fwd_cnt
//   2696       = relay_pad_cnt
effect(net_tcp, read, write, close, mmap)
fn send_active_probe_decoy(b:int) -> int =
  let d0 = wr8(b, 18432, 72) in
  let d1 = wr8(d0, 18433, 84) in
  let d2 = wr8(d1, 18434, 84) in
  let d3 = wr8(d2, 18435, 80) in
  let d4 = wr8(d3, 18436, 47) in
  let d5 = wr8(d4, 18437, 49) in
  let d6 = wr8(d5, 18438, 46) in
  let d7 = wr8(d6, 18439, 49) in
  let d8 = wr8(d7, 18440, 32) in
  let d9 = wr8(d8, 18441, 52) in
  let d10 = wr8(d9, 18442, 48) in
  let d11 = wr8(d10, 18443, 48) in
  let d12 = wr8(d11, 18444, 32) in
  let d13 = wr8(d12, 18445, 66) in
  let d14 = wr8(d13, 18446, 97) in
  let d15 = wr8(d14, 18447, 100) in
  let d16 = wr8(d15, 18448, 13) in
  let d17 = wr8(d16, 18449, 10) in
  let d18 = wr8(d17, 18450, 13) in
  let d19 = wr8(d18, 18451, 10) in
  let w = sys_write(bslice_get_u64_le(d19, 16), d19 + 18432, 20) in
  8 + w * 0;


// ---- Mission 4.4 Session-Ticket Resumption (8-slot SHA-256 Anti-Replay Cache)
//      & Weighted Fair Multi-Stream Relay Scheduler (zero dynamic alloc) ----
// Arena slots:
//   2704..2831 = stream_deficit[0..15] (u64)
//   2832..2959 = stream_weight[0..15]  (u64, default 1, range 1..8)
//   2960..3087 = stream_served[0..15]  (u64)
//   3088       = fair_drop_cnt
//   3096       = fair_cur_sid
//   3104       = tkt_head (ring index 0..7)
//   3112       = tkt_ok_cnt
//   3120       = tkt_rej_cnt
//   3128       = tkt_hit_flag
//   3152..3407 = tkt_cache_id[0..7] (8 * 32B SHA-256 digests)
//   3408..3471 = tkt_cache_used[0..7] (u64)
//   3472..3503 = tkt_secret[32]
//   3504..3535 = tkt_mac_buf[32]
//   3536..3567 = tkt_id_buf[32]
//   3584..3631 = tkt_out_buf[48]
effect(mmap)
fn fair_zero_step(b:int, i:int) -> int =
  let b0 = bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 2416 + i * 8, 0), 2544 + i * 8, 0) in
  let b1 = bslice_put_u64_le_ret(bslice_put_u64_le_ret(b0, 2704 + i * 8, 0), 2832 + i * 8, 1) in
  bslice_put_u64_le_ret(b1, 2960 + i * 8, 0);

effect(mmap)
fn fair_replenish_step(b:int, i:int) -> int =
  bslice_put_u64_le_ret(b, 2704 + i * 8, 0);

effect(mmap)
fn tkt_zero_step(b:int, i:int) -> int =
  bslice_put_u64_le_ret(b, 3408 + i * 8, 0);

effect(mmap)
fn tkt_scan_step(b:int, i:int) -> int =
  bslice_get_u64_le(b, 3408 + i * 8) == 0 ? b : (
    ct_eq(b, 3536, 3152 + i * 32, 32) == 1 ? bslice_put_u64_le_ret(b, 3128, 1) : b
  );

effect(net_tcp, read, write, close, mmap)
fn tkt_handle_issue(b:int, sid:int, seq:int, plen:int) -> int =
  plen != 16 ? mux_fail(bslice_put_u64_le_ret(b, 3120, bslice_get_u64_le(b, 3120) + 1), 19) : (
    let b0 = copy_bytes(b, 32780, 3584, 16) in
    let b1 = hmac_sha256(b0, 3472, 32, 3584, 16, 3600) in
    mux_send_frame(b1, 11, sid, seq, 48, 3584)
  );

effect(net_tcp, read, write, close, mmap)
fn tkt_handle_resume(b:int, sid:int, seq:int, plen:int) -> int =
  plen != 52 ? mux_fail(bslice_put_u64_le_ret(b, 3120, bslice_get_u64_le(b, 3120) + 1), 19) : (
    let now_ep = rd32be(b, 32780) in
    let iss_ep = rd32be(b, 32784) in
    let ttl_ep = rd32be(b, 32788) in
    let b1 = hmac_sha256(b, 3472, 32, 32784, 16, 3504) in
    ct_eq(b1, 3504, 32800, 32) != 1 ? mux_fail(bslice_put_u64_le_ret(b1, 3120, bslice_get_u64_le(b1, 3120) + 1), 19) : (
      (now_ep < iss_ep || now_ep > iss_ep + ttl_ep) ? mux_fail(bslice_put_u64_le_ret(b1, 3120, bslice_get_u64_le(b1, 3120) + 1), 20) : (
        let b2 = sha256_digest(b1, 32784, 48, 3536) in
        let b3 = iterate(tkt_scan_step, 8, bslice_put_u64_le_ret(b2, 3128, 0)) in
        bslice_get_u64_le(b3, 3128) == 1 ? mux_fail(bslice_put_u64_le_ret(b3, 3120, bslice_get_u64_le(b3, 3120) + 1), 21) : (
          let slot = bslice_get_u64_le(b3, 3104) & 7 in
          let b4 = copy_bytes(b3, 3536, 3152 + slot * 32, 32) in
          let b5 = bslice_put_u64_le_ret(b4, 3408 + slot * 8, 1) in
          let b6 = bslice_put_u64_le_ret(bslice_put_u64_le_ret(b5, 3104, bslice_get_u64_le(b5, 3104) + 1), 3112, bslice_get_u64_le(b5, 3112) + 1) in
          let b7 = wr16be(wr16be(wr16be(wr16be(b6, 3648, 1), 3650, bslice_get_u64_le(b6, 3112) & 65535), 3652, slot), 3654, bslice_get_u64_le(b6, 3120) & 65535) in
          mux_send_frame(b7, 12, sid, seq, 8, 3648)
        )
      )
    )
  );

effect(mmap)
fn relay_zero_stream_step(b:int, i:int) -> int =
  bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 2416 + i * 8, 0), 2544 + i * 8, 0);

effect(net_tcp, read, write, close, mmap)
fn relay_dispatch(b:int, ftype:int, sid:int, seq:int, flags:int, plen:int) -> int =
  let dst_sid = flags & 15 in
  let src_st = bslice_get_u64_le(b, 2416 + sid * 8) in
  ftype == 7 ? (
    let b1 = bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 2416 + sid * 8, 2), 2544 + sid * 8, 0), 2672, bslice_get_u64_le(b, 2672) + 1) in
    mux_send_frame(b1, 7, sid, seq, 0, 32780)
  ) : (
    ftype == 10 ? (
      let b1 = bslice_put_u64_le_ret(b, 2416 + sid * 8, 1) in
      mux_send_frame(b1, 10, sid, seq, 0, 32780)
    ) : (
      ftype == 9 ? (
        let b1 = bslice_put_u64_le_ret(b, 2544 + sid * 8, 0) in
        mux_send_frame(b1, 9, sid, seq, 0, 32780)
      ) : (
        src_st != 0 ? (
          mux_send_frame(b, 7, sid, seq, 0, 32780)
        ) : (
          ftype == 11 ? tkt_handle_issue(b, sid, seq, plen) : (
          ftype == 12 ? tkt_handle_resume(b, sid, seq, plen) : (
          ftype == 13 ? (
            let w_raw = flags & 15 in
            let w_cl = (w_raw < 1 ? 1 : (w_raw > 8 ? 8 : w_raw)) in
            mux_send_frame(bslice_put_u64_le_ret(b, 2832 + sid * 8, w_cl), 13, sid, seq, 0, 32780)
          ) : (
          ftype == 14 ? (
            let b_rep = iterate(fair_replenish_step, 16, b) in
            mux_send_frame(b_rep, 14, sid, seq, 0, 32780)
          ) : (
          ftype == 1 ? (
            let used = bslice_get_u64_le(b, 2544 + sid * 8) in
            let def_u = bslice_get_u64_le(b, 2704 + sid * 8) in
            let q_lim = bslice_get_u64_le(b, 2832 + sid * 8) * 256 in
            (used + plen > 512 || def_u + plen > q_lim) ? (
              let b1 = bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 2680, bslice_get_u64_le(b, 2680) + 1), 3088, bslice_get_u64_le(b, 3088) + 1) in
              mux_send_frame(bslice_put_u64_le_ret(b1, 3096, (sid + 1) & 15), 8, sid, seq, 0, 32780)
            ) : (
              let b1 = bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 2544 + sid * 8, used + plen), 2704 + sid * 8, def_u + plen) in
              let b1s = bslice_put_u64_le_ret(bslice_put_u64_le_ret(b1, 2960 + sid * 8, bslice_get_u64_le(b1, 2960 + sid * 8) + plen), 3096, sid) in
              let b2 = mux_send_frame(b1s, 1, sid, seq, plen, 32780) in
              bslice_get_u64_le(b2, 2368) != 0 ? b2 : mux_maybe_rekey(b2)
            )
          ) : (
            ftype == 6 ? (
              let dst_st = bslice_get_u64_le(b, 2416 + dst_sid * 8) in
              dst_st != 0 ? (
                mux_send_frame(b, 7, dst_sid, seq, 0, 32780)
              ) : (
                let dused = bslice_get_u64_le(b, 2544 + dst_sid * 8) in
                dused + plen > 512 ? (
                  let b1 = bslice_put_u64_le_ret(b, 2680, bslice_get_u64_le(b, 2680) + 1) in
                  mux_send_frame(b1, 8, dst_sid, seq, 0, 32780)
                ) : (
                  let b1 = bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 2544 + dst_sid * 8, dused + plen), 2384, bslice_get_u64_le(b, 2384) | (1 << dst_sid)) in
                  let b2 = bslice_put_u64_le_ret(b1, 2688, bslice_get_u64_le(b1, 2688) + 1) in
                  let b3 = mux_send_frame(b2, 6, dst_sid, seq, plen, 32780) in
                  bslice_get_u64_le(b3, 2368) != 0 ? b3 : mux_maybe_rekey(b3)
                )
              )
            ) : (
              ftype == 2 ? (
                let b4 = mux_send_frame(b, 3, sid, seq, 0, 32780) in
                bslice_get_u64_le(b4, 2368) != 0 ? b4 : mux_maybe_rekey(b4)
              ) : (
                ftype == 5 ? mux_handle_fin(b, sid, seq) : mux_fail(b, 18)
              )
            )
          )))))
        )
      )
    )
  );


// ---- Mission 4.4 Non-Blocking Event-Loop Adapter & Per-Tenant Burst Accounting ----
// Ready-to-flip into sys_epoll_wait right after owner bootstrap promotion.
// Arena slots (zero dynamic alloc):
//   3712..3743 = tenant_burst[0..3]    (u64, cap 384 B per tenant)
//   3744..3775 = tenant_throttle[0..3] (u64)
//   3776..3807 = tenant_total[0..3]    (u64)
//   3808       = ev_ready_mask         (u64, 16-bit ready bitmap)
//   3816       = ev_ticks              (u64)
//   3824       = ev_drained_cnt        (u64)
//   3832       = ev_bp_cnt             (u64)
//   3840       = ev_state              (u64: 0=IDLE, 1=ACTIVE, 2=DRAINING, 3=CLOSED)
//   3848..3855 = ev_reply_buf[8]
effect(mmap)
fn tenant_zero_step(b:int, i:int) -> int =
  bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 3712 + i * 8, 0), 3744 + i * 8, 0), 3776 + i * 8, 0);

effect(mmap)
fn ev_drain_tenant_streams(b:int, i:int) -> int =
  let tid = bslice_get_u64_le(b, 3856) in
  (i & 3) == tid ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 2704 + i * 8, 0), 2544 + i * 8, 0) : b;

effect(net_tcp, read, write, close, mmap)
fn ev_handle_tenant_drain(b:int, sid:int, seq:int) -> int =
  let tid = sid & 3 in
  let b1 = bslice_put_u64_le_ret(b, 3856, tid) in
  let b2 = iterate(ev_drain_tenant_streams, 16, b1) in
  let b3 = bslice_put_u64_le_ret(bslice_put_u64_le_ret(b2, 3712 + tid * 8, 0), 3824, bslice_get_u64_le(b2, 3824) + 1) in
  let b4 = bslice_put_u64_le_ret(b3, 3840, 2) in
  let r0 = wr16be(b4, 3848, tid) in
  let r1 = wr16be(r0, 3850, 0) in
  let r2 = wr16be(r1, 3852, bslice_get_u64_le(r1, 3744 + tid * 8) & 65535) in
  let r3 = wr16be(r2, 3854, bslice_get_u64_le(r2, 3776 + tid * 8) & 65535) in
  mux_send_frame(r3, 15, sid, seq, 8, 3848);

effect(net_tcp, read, write, close, mmap)
fn ev_handle_status(b:int, sid:int, seq:int) -> int =
  let r0 = wr16be(b, 3848, bslice_get_u64_le(b, 3840) & 65535) in
  let r1 = wr16be(r0, 3850, bslice_get_u64_le(r0, 3816) & 65535) in
  let r2 = wr16be(r1, 3852, bslice_get_u64_le(r1, 3832) & 65535) in
  let r3 = wr16be(r2, 3854, bslice_get_u64_le(r2, 3824) & 65535) in
  mux_send_frame(r3, 16, sid, seq, 8, 3848);


// ---- Mission 4.4 Unified Acceptance Gate & Opt-In Event-Loop Flip Hook ----
// Arena slots (zero dynamic alloc):
//   3864 = ev_backend_mode (0=PORTABLE_SYNC default, 1=EPOLL_FCNTL_SECCOMP_READY opt-in)
//   3872 = ev_accept_mask  (bit0=hs, bit1=tkt, bit2=ku, bit3=fair, bit4=drain, bit5=decoy, bit6=flip)
effect(mmap)
fn ev_loop_flip_ready(b:int) -> int =
  bslice_get_u64_le(b, 3864) == 1 ? 1 : 0;

effect(mmap)
fn ev_mark_mask(b:int, bit:int) -> int =
  bslice_put_u64_le_ret(b, 3872, bslice_get_u64_le(b, 3872) | bit);

effect(net_tcp, read, write, close, mmap)
fn ev_handle_accept_gate(b:int, sid:int, seq:int, flags:int) -> int =
  let b1 = (flags & 1) == 1 ? ev_mark_mask(bslice_put_u64_le_ret(b, 3864, 1), 64) : b in
  let r0 = wr16be(b1, 3848, bslice_get_u64_le(b1, 3864) & 65535) in
  let r1 = wr16be(r0, 3850, bslice_get_u64_le(r0, 3872) & 65535) in
  let r2 = wr16be(r1, 3852, bslice_get_u64_le(r1, 3112) & 65535) in
  let r3 = wr16be(r2, 3854, bslice_get_u64_le(r2, 3824) & 65535) in
  mux_send_frame(r3, 17, sid, seq, 8, 3848);


// ---- Mission 4.4 Priority-Lane Congestion Control & Adaptive Padding Policy Matrix ----
// Arena slots (zero dynamic alloc):
//   3880..3911 = lane_used[0..3]   (priority lane bytes: 0=CRIT, 1=HIGH, 2=NORM, 3=BULK)
//   3912..3943 = lane_drop[0..3]   (per-lane congestion drop/throttle counts)
//   3944       = pad_budget_bytes  (session adaptive padding budget, nominal 256 B)
//   3952       = pad_used_bytes    (cumulative padding bytes accepted)
//   3960       = pad_drop_cnt      (padding-budget throttle events)
//   3968       = degraded_mode     (0=NOMINAL, 1=DEGRADED_FALLBACK)
//   3976       = degraded_ev_cnt   (number of degraded-link transitions)
//   3984       = policy_mask       (bit0=lane_cc, bit1=pad_budget, bit2=degraded_seen)
effect(mmap)
fn policy_zero_step(b:int, i:int) -> int =
  bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 3880 + i * 8, 0), 3912 + i * 8, 0);

effect(mmap)
fn policy_lane_cap(lane:int, degraded:int) -> int =
  degraded == 1 ? (
    lane == 0 ? 384 : (lane == 1 ? 256 : (lane == 2 ? 128 : 64))
  ) : (
    lane == 0 ? 512 : (lane == 1 ? 384 : (lane == 2 ? 256 : 192))
  );

effect(mmap)
fn policy_total_drops(b:int) -> int =
  bslice_get_u64_le(b, 3912) + bslice_get_u64_le(b, 3920) + bslice_get_u64_le(b, 3928) + bslice_get_u64_le(b, 3936) + bslice_get_u64_le(b, 3960);

//   3992       = hyst_clean_cnt    (consecutive clean data frames in degraded mode)
//   4000       = hyst_hold_reject_cnt (premature recover attempts held by hysteresis)
//   4008       = hyst_threshold    (clean frames required before degraded->nominal, default 2)
effect(mmap)
fn policy_enter_degraded(b:int) -> int =
  let bh = bslice_put_u64_le_ret(b, 3992, 0) in
  bslice_get_u64_le(bh, 3968) == 1 ? bh :
  bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bh, 3968, 1), 3976, bslice_get_u64_le(bh, 3976) + 1), 3984, bslice_get_u64_le(bh, 3984) | 4);

effect(mmap)
fn policy_try_recover(b:int) -> int =
  bslice_get_u64_le(b, 3968) == 0 ? b : (
    let thr = bslice_get_u64_le(b, 4008) == 0 ? 2 : bslice_get_u64_le(b, 4008) in
    bslice_get_u64_le(b, 3992) >= thr ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 3968, 0), 3992, 0) :
    bslice_put_u64_le_ret(b, 4000, bslice_get_u64_le(b, 4000) + 1)
  );

effect(net_tcp, read, write, close, mmap)
fn ev_handle_policy_matrix(b:int, sid:int, seq:int, flags:int) -> int =
  let b0 = (flags & 1) != 0 ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 3984, bslice_get_u64_le(b, 3984) | 3), 4008, 2) : b in
  let b2 = (flags & 2) != 0 ? policy_enter_degraded(b0) : b0 in
  let b3 = (flags & 4) != 0 ? policy_try_recover(b2) : b2 in
  let b4 = (flags & 8) != 0 ? iterate(policy_zero_step, 4, bslice_put_u64_le_ret(bslice_put_u64_le_ret(b3, 3952, 0), 3960, 0)) : b3 in
  let is_hyst = (flags & 16) != 0 ? 1 : 0 in
  let r0 = wr16be(b4, 3848, (is_hyst == 1 ? bslice_get_u64_le(b4, 3976) : bslice_get_u64_le(b4, 3968)) & 65535) in
  let r1 = wr16be(r0, 3850, (is_hyst == 1 ? bslice_get_u64_le(r0, 3992) : bslice_get_u64_le(r0, 3984)) & 65535) in
  let r2 = wr16be(r1, 3852, (is_hyst == 1 ? bslice_get_u64_le(r1, 4000) : bslice_get_u64_le(r1, 3952)) & 65535) in
  let r3 = wr16be(r2, 3854, (is_hyst == 1 ? bslice_get_u64_le(r2, 2360) : policy_total_drops(r2)) & 65535) in
  mux_send_frame(r3, 18, sid, seq, 8, 3848);

// ---- Mission 4.4 Dynamic Path-MTU Adaptation & Half-Open Reaping (ftype=19) ----
//   4016 = path_mtu_cap       (0=disabled, nominal=1024, downgrade 1024->512->256)
//   4024 = mtu_drop_cnt       (oversize frames throttled by Path-MTU)
//   4032 = half_open_mask     (bitmask of up to 16 half-open streams)
//   4040 = half_open_reap_cnt (reaped half-open stream count)
effect(mmap)
fn mtu_step_down(cap:int) -> int =
  cap > 512 ? 512 : 256;

effect(mmap)
fn mtu_reap_step(b:int, i:int) -> int =
  let m = bslice_get_u64_le(b, 4032) in
  (m & (1 << i)) != 0 ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 4032, m ^ (1 << i)), 4040, bslice_get_u64_le(b, 4040) + 1) : b;

effect(net_tcp, read, write, close, mmap)
fn ev_handle_mtu_reap(b:int, sid:int, seq:int, flags:int) -> int =
  let b0 = (flags & 1) != 0 ? (bslice_get_u64_le(b, 4016) == 0 ? bslice_put_u64_le_ret(b, 4016, 1024) : b) : b in
  let b1 = (flags & 2) != 0 ? bslice_put_u64_le_ret(b0, 4016, mtu_step_down(bslice_get_u64_le(b0, 4016) == 0 ? 1024 : bslice_get_u64_le(b0, 4016))) : b0 in
  let b2 = (flags & 4) != 0 ? bslice_put_u64_le_ret(b1, 4032, bslice_get_u64_le(b1, 4032) | (1 << sid)) : b1 in
  let b3 = (flags & 8) != 0 ? iterate(mtu_reap_step, 16, b2) : b2 in
  let r0 = wr16be(b3, 3848, bslice_get_u64_le(b3, 4016) & 65535) in
  let r1 = wr16be(r0, 3850, bslice_get_u64_le(r0, 4024) & 65535) in
  let r2 = wr16be(r1, 3852, bslice_get_u64_le(r1, 4032) & 65535) in
  let r3 = wr16be(r2, 3854, bslice_get_u64_le(r2, 4040) & 65535) in
  mux_send_frame(r3, 19, sid, seq, 8, 3848);

// ---- Mission 4.4 Multi-Stream Priority Fairness & Backpressure Audit (ftype=20) ----
//   4048 = prio_high_ok (accepted frames on lanes 0/1)
//   4056 = prio_low_ok  (accepted frames on lanes 2/3)
//   4064 = bp_events    (backpressure ftype=8 events across MTU/lane/pad)
//   4072 = bp_recovered (high-priority frames accepted after a backpressure event)
effect(mmap)
fn mtu_step_up(cap:int) -> int =
  cap == 0 ? 1024 : (cap < 512 ? 512 : 1024);

effect(net_tcp, read, write, close, mmap)
fn ev_handle_fairness_audit(b:int, sid:int, seq:int, flags:int) -> int =
  let b0 = (flags & 1) != 0 ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 4048, 0), 4056, 0), 4064, 0), 4072, 0) : b in
  let b1 = (flags & 2) != 0 ? bslice_put_u64_le_ret(b0, 4016, mtu_step_up(bslice_get_u64_le(b0, 4016))) : b0 in
  let r0 = wr16be(b1, 3848, bslice_get_u64_le(b1, 4048) & 65535) in
  let r1 = wr16be(r0, 3850, bslice_get_u64_le(r0, 4056) & 65535) in
  let r2 = wr16be(r1, 3852, bslice_get_u64_le(r1, 4064) & 65535) in
  let r3 = wr16be(r2, 3854, bslice_get_u64_le(r2, 4072) & 65535) in
  mux_send_frame(r3, 20, sid, seq, 8, 3848);

// ---- Mission 4.4 Anti-Amplification Guard & Key-Epoch Rollback Rejection (ftype=21) ----
//   4200 = amp_rx_bytes             (unauthenticated RX budget basis)
//   4208 = amp_tx_bytes             (unauthenticated TX bytes; <= 3 * amp_rx_bytes)
//   4216 = amp_block_cnt            (blocked amplification attempts)
//   4224 = epoch_hwm                (key-epoch high-water mark)
//   4232 = epoch_rollback_reject_cnt (rejected key-epoch rollback attempts)
effect(net_tcp, read, write, close, mmap)
fn ev_handle_amp_epoch(b:int, sid:int, seq:int, flags:int, plen:int) -> int =
  let b0 = (flags & 1) != 0 ? bslice_put_u64_le_ret(b, 4200, bslice_get_u64_le(b, 4200) + (plen == 0 ? 64 : plen)) : b in
  let b1 = (flags & 2) != 0 ? (
    let lim = bslice_get_u64_le(b0, 4200) * 3 in
    let tx = bslice_get_u64_le(b0, 4208) in
    tx + 256 > lim ? bslice_put_u64_le_ret(b0, 4216, bslice_get_u64_le(b0, 4216) + 1) : bslice_put_u64_le_ret(b0, 4208, tx + 256)
  ) : b0 in
  let is_rb = ((flags & 4) != 0 && plen < bslice_get_u64_le(b1, 4224)) ? 1 : 0 in
  let b2 = (flags & 4) != 0 ? (
    is_rb == 1 ? bslice_put_u64_le_ret(b1, 4232, bslice_get_u64_le(b1, 4232) + 1) : bslice_put_u64_le_ret(b1, 4224, plen)
  ) : b1 in
  let b3 = (flags & 8) != 0 ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(b2, 4200, 0), 4208, 0) : b2 in
  is_rb == 1 ? mux_send_frame(b3, 8, sid, seq, 0, 32780) : (
    let r0 = wr16be(b3, 3848, bslice_get_u64_le(b3, 4208) & 65535) in
    let r1 = wr16be(r0, 3850, bslice_get_u64_le(r0, 4216) & 65535) in
    let r2 = wr16be(r1, 3852, bslice_get_u64_le(r1, 4224) & 65535) in
    let r3 = wr16be(r2, 3854, bslice_get_u64_le(r2, 4232) & 65535) in
    mux_send_frame(r3, 21, sid, seq, 8, 3848)
  );

// ---- Mission 4.4 Path Migration, Burst-Loss Re-Sync & Stateless Reset Guard (ftype=22) ----
//   4240 = path_id_cur              (current validated path ID)
//   4248 = path_mig_ok_cnt          (validated path migration count)
//   4256 = stateless_reset_spoof_cnt (rejected spoofed stateless-reset attempts)
//   4264 = loss_resync_cnt          (burst-loss re-sync completions)
//   4272 = reset_token_tag          (expected stateless-reset / migration token tag)
effect(net_tcp, read, write, close, mmap)
fn ev_handle_path_mig(b:int, sid:int, seq:int, flags:int, plen:int) -> int =
  let b0 = (flags & 1) != 0 ? bslice_put_u64_le_ret(b, 4272, plen & 65535) : b in
  let tok = bslice_get_u64_le(b0, 4272) in
  let bad_mig = ((flags & 2) != 0 && tok != 0 && plen != tok) ? 1 : 0 in
  let b1 = ((flags & 2) != 0 && bad_mig == 0) ? bslice_put_u64_le_ret(bslice_put_u64_le_ret(b0, 4240, sid + 1), 4248, bslice_get_u64_le(b0, 4248) + 1) : b0 in
  let bad_rst = ((flags & 4) != 0 && plen != tok) ? 1 : 0 in
  let b2 = bad_rst == 1 ? bslice_put_u64_le_ret(b1, 4256, bslice_get_u64_le(b1, 4256) + 1) : b1 in
  let b3 = (flags & 8) != 0 ? bslice_put_u64_le_ret(b2, 4264, bslice_get_u64_le(b2, 4264) + 1) : b2 in
  (bad_mig == 1 || bad_rst == 1) ? mux_send_frame(b3, 8, sid, seq, 0, 32780) : (
    let r0 = wr16be(b3, 3848, bslice_get_u64_le(b3, 4240) & 65535) in
    let r1 = wr16be(r0, 3850, bslice_get_u64_le(r0, 4248) & 65535) in
    let r2 = wr16be(r1, 3852, bslice_get_u64_le(r1, 4256) & 65535) in
    let r3 = wr16be(r2, 3854, bslice_get_u64_le(r2, 4264) & 65535) in
    mux_send_frame(r3, 22, sid, seq, 8, 3848)
  );

effect(net_tcp, read, write, close, mmap)
fn ev_dispatch_ready(b:int, ftype:int, sid:int, seq:int, flags:int, plen:int) -> int =
  let b_ev = bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 3816, bslice_get_u64_le(b, 3816) + 1), 3808, bslice_get_u64_le(b, 3808) | (1 << sid)), 3840, 1) in
  ftype == 22 ? ev_handle_path_mig(b_ev, sid, seq, flags, plen) : (
  ftype == 21 ? ev_handle_amp_epoch(b_ev, sid, seq, flags, plen) : (
  ftype == 20 ? ev_handle_fairness_audit(b_ev, sid, seq, flags) : (
  ftype == 19 ? ev_handle_mtu_reap(b_ev, sid, seq, flags) : (
  ftype == 18 ? ev_handle_policy_matrix(b_ev, sid, seq, flags) : (
  ftype == 17 ? ev_handle_accept_gate(b_ev, sid, seq, flags) : (
  ftype == 15 ? ev_handle_tenant_drain(ev_mark_mask(b_ev, 16), sid, seq) : (
    ftype == 16 ? ev_handle_status(b_ev, sid, seq) : (
      (ftype == 1 || ftype == 6) ? (
        let t_sid = (ftype == 6 ? (flags & 15) : sid) in
        let tid = t_sid & 3 in
        let mtu_cap = bslice_get_u64_le(b_ev, 4016) in
        (mtu_cap > 0 && plen > mtu_cap) ? (
          let bm0 = bslice_put_u64_le_ret(bslice_put_u64_le_ret(b_ev, 4024, bslice_get_u64_le(b_ev, 4024) + 1), 4016, mtu_step_down(mtu_cap)) in
          let bm1 = bslice_put_u64_le_ret(bslice_put_u64_le_ret(bm0, 3832, bslice_get_u64_le(bm0, 3832) + 1), 4064, bslice_get_u64_le(bm0, 4064) + 1) in
          mux_send_frame(bm1, 8, t_sid, seq, 0, 32780)
        ) : (
        let l_on = (bslice_get_u64_le(b_ev, 3984) & 1) != 0 ? 1 : 0 in
        let l_deg = bslice_get_u64_le(b_ev, 3968) in
        let l_cap = policy_lane_cap(tid, l_deg) in
        let l_used = bslice_get_u64_le(b_ev, 3880 + tid * 8) in
        (l_on == 1 && l_used + plen > l_cap) ? (
          let bd0 = bslice_put_u64_le_ret(bslice_put_u64_le_ret(b_ev, 3912 + tid * 8, bslice_get_u64_le(b_ev, 3912 + tid * 8) + 1), 3832, bslice_get_u64_le(b_ev, 3832) + 1) in
          let bd1 = bslice_put_u64_le_ret(policy_total_drops(bd0) >= 2 ? policy_enter_degraded(bd0) : bd0, 4064, bslice_get_u64_le(bd0, 4064) + 1) in
          mux_send_frame(bd1, 8, t_sid, seq, 0, 32780)
        ) : (
          let tb = bslice_get_u64_le(b_ev, 3712 + tid * 8) in
          (l_on == 0 && tb + plen > 384) ? (
            let bt = bslice_put_u64_le_ret(bslice_put_u64_le_ret(b_ev, 3744 + tid * 8, bslice_get_u64_le(b_ev, 3744 + tid * 8) + 1), 3832, bslice_get_u64_le(b_ev, 3832) + 1) in
            mux_send_frame(bt, 8, t_sid, seq, 0, 32780)
          ) : (
            let bl0 = bslice_put_u64_le_ret(b_ev, 3880 + tid * 8, l_used + plen) in
            let bl_p = tid < 2 ? bslice_put_u64_le_ret(bl0, 4048, bslice_get_u64_le(bl0, 4048) + 1) : bslice_put_u64_le_ret(bl0, 4056, bslice_get_u64_le(bl0, 4056) + 1) in
            let bl_r = (tid < 2 && bslice_get_u64_le(bl_p, 4064) > 0) ? bslice_put_u64_le_ret(bl_p, 4072, bslice_get_u64_le(bl_p, 4072) + 1) : bl_p in
            let bl = (bslice_get_u64_le(bl_r, 3968) == 1) ? bslice_put_u64_le_ret(bl_r, 3992, bslice_get_u64_le(bl_r, 3992) + 1) : bl_r in
            let ba = ev_mark_mask(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bl, 3712 + tid * 8, tb + plen), 3776 + tid * 8, bslice_get_u64_le(bl, 3776 + tid * 8) + plen), 8) in
            let br = relay_dispatch(ba, ftype, sid, seq, flags, plen) in
            ftype == 5 ? bslice_put_u64_le_ret(br, 3840, 3) : br
          )
        )
        )
      ) : (
        let bm = ftype == 12 ? ev_mark_mask(b_ev, 2) : ((ftype == 13 || ftype == 14) ? ev_mark_mask(b_ev, 8) : b_ev) in
        let br = relay_dispatch(bm, ftype, sid, seq, flags, plen) in
        ftype == 5 ? bslice_put_u64_le_ret(br, 3840, 3) : br
      )
    )
  )))))));

effect(net_tcp, read, write, close, mmap)
fn mux_process_one(b:int, rct_len:int) -> int =
  let ict = rd8(b, 32768 + rct_len - 1) in
  ict == 22 ? mux_handle_peer_ku(b, rct_len) : (
    ict != 23 ? mux_fail(b, 12) : (
      let plen_tot = rct_len - 1 in
      is_gsvm_at(b, 32768, plen_tot) != 1 ? mux_fail(b, 18) : (
        let ftype = rd8(b, 32772) in
        let sid = rd8(b, 32773) in
        let seq = rd16be(b, 32774) in
        let flags = rd16be(b, 32776) in
        let plen = rd16be(b, 32778) in
        let is_pad = ((flags & 256) == 0 ? 0 : 1) in
        let len_ok = (is_pad == 1 ? ((12 + plen > plen_tot || plen_tot > 1036) ? 0 : 1) : (12 + plen == plen_tot ? 1 : 0)) in
        (sid > 15 || plen > 1024 || len_ok != 1) ? mux_fail(b, 18) : (
          let br = mux_replay_update(b, seq) in
          bslice_get_u64_le(br, 2368) != 0 ? br : (
            let pad_len = (is_pad == 1 ? plen_tot - (12 + plen) : 0) in
            let pad_on = ((bslice_get_u64_le(br, 3984) & 2) != 0 ? 1 : 0) in
            let pad_cap = (bslice_get_u64_le(br, 3968) == 1 ? bslice_get_u64_le(br, 3944) / 2 : bslice_get_u64_le(br, 3944)) in
            let pad_used = bslice_get_u64_le(br, 3952) in
            (is_pad == 1 && pad_on == 1 && pad_used + pad_len > pad_cap) ? (
              let bp0 = bslice_put_u64_le_ret(bslice_put_u64_le_ret(br, 3960, bslice_get_u64_le(br, 3960) + 1), 3832, bslice_get_u64_le(br, 3832) + 1) in
              let bp1 = policy_enter_degraded(bp0) in
              mux_send_frame(bp1, 8, sid, seq, 0, 32780)
            ) : (
              let b_pu = (is_pad == 1 ? bslice_put_u64_le_ret(br, 3952, pad_used + pad_len) : br) in
              let b_pad = (is_pad == 1 ? bslice_put_u64_le_ret(b_pu, 2696, bslice_get_u64_le(b_pu, 2696) + 1) : b_pu) in
              let b1 = bslice_put_u64_le_ret(bslice_put_u64_le_ret(b_pad, 2384, bslice_get_u64_le(b_pad, 2384) | (1 << sid)), 2408, 0) in
              let b2 = bslice_put_u64_le_ret(bslice_put_u64_le_ret(b1, 2344, bslice_get_u64_le(b1, 2344) + 1), 2352, bslice_get_u64_le(b1, 2352) + plen) in
              let b3 = bslice_put_u64_le_ret(bslice_put_u64_le_ret(b2, 2392, bslice_get_u64_le(b2, 2392) + 1), 2400, bslice_get_u64_le(b2, 2400) + plen) in
              ev_dispatch_ready(b3, ftype, sid, seq, flags, plen)
            )
          )
        )
      )
    )
  );

effect(net_tcp, read, write, close, mmap)
fn mux_step(b:int, _i:int) -> int =
  bslice_get_u64_le(b, 2368) != 0 ? b : (
    let b1 = iterate(recv_tls_http_step, 32, bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 40, 0), 48, 0)) in
    let rtot = bslice_get_u64_le(b1, 40) in
    let ro = 24576 in
    rtot == 0 ? mux_fail(b1, 17) : (
      rtot < 22 ? mux_fail(b1, 18) : (
        let rtype = rd8(b1, ro) in
        rtype == 21 ? mux_fail(b1, 8) : (
          rtype != 23 ? mux_fail(b1, 18) : (
            let rlen = rd16be(b1, ro + 3) in
            (rlen < 17 || 5 + rlen > rtot) ? mux_fail(b1, 18) : (
              let rct_len = rlen - 16 in
              let sseq = bslice_get_u64_le(b1, 2304) in
              let b2 = make_tls13_nonce(bslice_put_u64_le_ret(b1, 2304, sseq + 1), sseq) in
              let rok = aes256_gcm_open(b2, 1280, 1328, ro, ro + 5, rct_len, 32768) in
              rok != 1 ? mux_fail(b2, 11) : mux_process_one(b2, rct_len)
            )
          )
        )
      )
    )
  );

effect(net_tcp, read, write, close, mmap)
fn run_mux_session(b:int, rct_len:int) -> int =
  let bi0 = bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 2320, 0), 2328, 0), 2336, 0), 2344, 0), 2352, 0) in
  let bi1 = bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bi0, 2360, 0), 2368, 0), 2376, 0), 2384, 0), 2392, 0), 2400, 0) in
  let bi2 = bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bi1, 2408, 0), 2672, 0), 2680, 0), 2688, 0) in
  let bi2b = bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bi2, 2696, 0), 3088, 0), 3096, 0), 3104, 0), 3112, 0) in
  let bi2c = bslice_put_u64_le_ret(bslice_put_u64_le_ret(bi2b, 3120, 0), 3128, 0) in
  let bi2d = iterate(fair_zero_step, 16, bi2c) in
  let bi2e0 = iterate(tkt_zero_step, 8, bi2d) in
  let bi2e1 = iterate(tenant_zero_step, 4, bi2e0) in
  let bi2e2 = bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bi2e1, 3808, 0), 3816, 0), 3824, 0), 3832, 0), 3840, 0), 3864, 0), 3872, 33) in
  let bi2e3 = iterate(policy_zero_step, 4, bi2e2) in
  let bi2e = bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(bi2e3, 3944, 256), 3952, 0), 3960, 0), 3968, 0), 3976, 0), 3984, 0) in
  let bi3 = sha256_digest(bi2e, 1248, 32, 3472) in
  let bf = mux_process_one(bi3, rct_len) in
  let bend = iterate(mux_step, 64, bf) in
  bslice_get_u64_le(bend, 2368) == 1 ? 0 : (bslice_get_u64_le(bend, 2368) == 2 ? bslice_get_u64_le(bend, 2376) : 17);

// Verify Certificate/SPKI pin (optional argv[2]) + TLS 1.3 Finished HMAC, send encrypted GET, verify encrypted HTTP 200
effect(net_tcp, read, write, close, mmap)
fn process_tls_response(b:int, total:int) -> int =
  total < 5 ? 9 : (
    let o = 20480 in
    let rec_type = rd8(b, o) in
    rec_type == 21 ? 8 : (
      (rec_type != 22 || rd8(b, o + 1) != 3) ? send_active_probe_decoy(b) : (
        total < 46 ? 9 : (
          rd8(b, o + 5) != 2 ? 8 : (
          let sh_rec_len = rd16be(b, o + 3) in
          let sh_end = 5 + sh_rec_len in
          (sh_rec_len < 41 || sh_end > total) ? 9 : (
            let sid_len = rd8(b, o + 43) in
            let cs_off = o + 44 + sid_len in
            cs_off + 3 > o + sh_end ? 9 : (
              let cs = rd16be(b, cs_off) in
              (cs != 4866) ? 9 : (
                let ext_len_off = cs_off + 3 in
                ext_len_off + 2 > o + sh_end ? 9 : (
                  let ext_len = rd16be(b, ext_len_off) in
                  ext_len < 40 || ext_len_off + 2 + ext_len > o + sh_end ? 9 : (
                    let bs = iterate(find_ks_step, 16, bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 56, ext_len_off + 2), 64, ext_len_off + 2 + ext_len), 72, 0)) in
                    let ks_off = bslice_get_u64_le(bs, 72) in
                    (ks_off == 0 || ks_off + 40 > ext_len_off + 2 + ext_len || rd16be(bs, ks_off + 4) != 29 || rd16be(bs, ks_off + 6) != 32) ? 9 : (
                      let b0 = copy_bytes(bs, ks_off + 8, 1024, 32) in
                      is_all_zero32(b0, 1024) == 1 ? 10 : (
                      let b1 = x25519_scalarmult(b0, 1056, 960, 1024) in
                      is_all_zero32(b1, 1056) == 1 ? 10 : (
                        let b2 = tls13_derive_hs_keys(b1, 12293, 100, o + 5, sh_rec_len) in
                        let app_off = o + sh_end in
                        app_off + 5 > o + total ? 9 : (
                          let app_type = rd8(b2, app_off) in
                          app_type == 21 ? 8 : (
                            app_type != 23 ? 9 : (
                              let app_len = rd16be(b2, app_off + 3) in
                              (app_len < 17 || app_off + 5 + app_len > o + total) ? 9 : (
                                let ct_len = app_len - 16 in
                                let b3 = make_tls13_nonce(b2, 0) in
                                let dec_ok = aes256_gcm_open(b3, 1280, 1328, app_off, app_off + 5, ct_len, 32768) in
                                dec_ok != 1 ? 11 : (
                                  let inner_ct = rd8(b3, 32768 + ct_len - 1) in
                                  inner_ct != 22 ? 12 : (
                                    let hs_len = ct_len - 1 in
                                    (hs_len < 40 || rd8(b3, 32768) != 11) ? 13 : (
                                      let clen = (rd8(b3, 32769) << 16) | (rd8(b3, 32770) << 8) | rd8(b3, 32771) in
                                      let fin_off = 32768 + 4 + clen in
                                      (4 + clen + 36 > hs_len || rd8(b3, fin_off) != 20 || rd8(b3, fin_off + 1) != 0 || rd8(b3, fin_off + 2) != 0 || rd8(b3, fin_off + 3) != 32) ? 13 : (
                                        let b4 = bslice_get_u64_le(b3, 2288) == 1 ? sha256_digest(b3, 32772, clen, 2192) : b3 in
                                        (bslice_get_u64_le(b4, 2288) == 1 && ct_eq(b4, 2192, 2224, 32) != 1) ? 14 : (
                                          // th_pre_fin = SHA-256(CH_body || SH_body || cert_hs)
                                          let b5 = copy_bytes(b4, 12293, 14336, 100) in
                                          let b6 = copy_bytes(b5, o + 5, 14436, sh_rec_len) in
                                          let b7 = copy_bytes(b6, 32768, 14436 + sh_rec_len, 4 + clen) in
                                          let b8 = sha256_digest(b7, 14336, 100 + sh_rec_len + 4 + clen, 2256) in
                                          let b9 = hmac_sha256(b8, 2128, 32, 2256, 32, 2160) in
                                          ct_eq(b9, 2160, fin_off + 4, 32) != 1 ? 13 : (
                                            // Encrypt & send client HTTP/1.1 GET (55B inner -> 76B TLSCiphertext)
                                            let b10 = build_http_get_inner(b9, 16512) in
                                            let b11 = make_tls13_nonce_from(b10, 2112, 0) in
                                            let b12 = aes256_gcm_seal(b11, 2080, 1328, 16512, 55, 16384) in
                                            let fd = bslice_get_u64_le(b12, 16) in
                                            let sw = sys_write(fd, b12 + 16384, 76) in
                                            sw != 76 ? 7 : (
                                              let b12s = bslice_put_u64_le_ret(bslice_put_u64_le_ret(b12, 2304, 2), 2312, 1) in
                                              let b13 = iterate(recv_tls_http_step, 32, bslice_put_u64_le_ret(bslice_put_u64_le_ret(b12s, 40, 0), 48, 0)) in
                                              let rtot = bslice_get_u64_le(b13, 40) in
                                              let ro = 24576 in
                                              rtot < 22 ? 9 : (
                                                let rtype = rd8(b13, ro) in
                                                rtype == 21 ? 8 : (
                                                  rtype != 23 ? 9 : (
                                                    let rlen = rd16be(b13, ro + 3) in
                                                    (rlen < 17 || 5 + rlen > rtot) ? 9 : (
                                                      let rct_len = rlen - 16 in
                                                      let b14 = make_tls13_nonce(b13, 1) in
                                                      let rok = aes256_gcm_open(b14, 1280, 1328, ro, ro + 5, rct_len, 32768) in
                                                      rok != 1 ? 11 : (
                                                        let ict3 = rd8(b14, 32768 + rct_len - 1) in
                                                        ict3 == 22 ? handle_key_update(b14, rct_len) : (
                                                          ict3 != 23 ? 12 : (
                                                            is_gsvm_at(b14, 32768, rct_len - 1) == 1 ? run_mux_session(b14, rct_len) : (is_http_200_at(b14, 32768, rct_len - 1) == 1 ? 0 : 12)
                                                          )
                                                        )
                                                      )
                                                    )
                                                  )
                                                )
                                              )
                                            )
                                          )
                                        )
                                      )
                                    )
                                  )
                                )
                              )
                            )
                          )
                        )
                      )
                      )
                    )
                  )
                )
              )
            )
          )
        )
      )
    )
    )
  );

effect(net_tcp, read, write, close, mmap)
fn run_tls13_aead_fetch(b:int, port:int) -> int =
  let fd = sys_socket(2, 1, 0) in
  fd < 0 ? 6 : (
    let b0 = wr8(wr8(wr8(wr8(wr8(wr8(wr8(wr8(b, 4608, 2), 4609, 0), 4610, (port >> 8) & 255), 4611, port & 255), 4612, 127), 4613, 0), 4614, 0), 4615, 1) in
    let b1 = bslice_put_u64_le_ret(b0, 4616, 0) in
    let cr = sys_connect(fd, b1 + 4608, 16) in
    cr < 0 ? (let c = sys_close(fd) in 6 + c * 0) : (
      let b2 = set_connect_req(b1) in
      let sr = sys_write(fd, b2 + 4096, 51) in
      sr != 51 ? (let c = sys_close(fd) in 7 + c * 0) : (
        let b3 = bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(b2, 16, fd), 24, 0), 32, 0) in
        let b4 = iterate(recv_connect_step, 16, b3) in
        is_http_200_at(b4, 8192, bslice_get_u64_le(b4, 24)) != 1 ? (let c = sys_close(fd) in 7 + c * 0) : (
          let b5 = build_client_hello(b4) in
          let tw = sys_write(fd, b5 + 12288, 105) in
          tw != 105 ? (let c = sys_close(fd) in 8 + c * 0) : (
            let b6 = bslice_put_u64_le_ret(bslice_put_u64_le_ret(b5, 40, 0), 48, 0) in
            let b7 = iterate(recv_tls_step, 32, b6) in
            let ttot = bslice_get_u64_le(b7, 40) in
            let res = process_tls_response(b7, ttot) in
            let c = sys_close(fd) in
            res + c * 0
          )
        )
      )
    )
  );

effect(net_tcp, read, write, close, mmap, exit_group)
fn main_with_pin(b:int, port:int) -> int =
  cli_argv_byte(2, 64) != 0 ? 2 : (
    let b2 = iterate(parse_spki_pin_step, 32, bslice_put_u64_le_ret(b, 2288, 1)) in
    bslice_get_u64_le(b2, 2288) != 1 ? 2 : run_tls13_aead_fetch(b2, port)
  );

effect(net_tcp, read, write, close, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(65536) in
  let ac = cli_argc() in
  let ok_ac = (ac == 2 ? 1 : (ac == 3 ? 1 : 0)) in
  ok_ac == 0 ? 2 : (
    cli_argv_byte(1, 0) == 0 ? 2 : (
      let b0 = bslice_put_u64_le_ret(bslice_put_u64_le_ret(bslice_put_u64_le_ret(b, 0, 0), 8, 0), 2288, 0) in
      let b1 = iterate(parse_port_step, 16, b0) in
      let st = bslice_get_u64_le(b1, 8) in
      let port = bslice_get_u64_le(b1, 0) in
      (st == 2 || port < 1 || port > 65535) ? 2 : (
        ac == 2 ? run_tls13_aead_fetch(b1, port) : main_with_pin(b1, port)
      )
    )
  );
