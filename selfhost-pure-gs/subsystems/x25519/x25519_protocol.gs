// RFC 7748 X25519 (Curve25519 ECDH) in Pure-GS (zero-libc).
// Completes TLS 1.3 + WireGuard cryptographic core alongside aes-gcm and sha256-protocol.
// Region ABI (2048 i32 words, 5 scalars):
//   s[0..31]   : 32-byte scalar k (0..255)
//   s[32..63]  : 32-byte u-coordinate (0..255; ignored if mode==1, uses basepoint u=9)
//   s[64..95]  : 32-byte output u_out (0..255)
//   s[96]      : ok (1=success, 0=error)
//   s[97]      : all_zero (1 if output is all-zero low-order point, 0 otherwise)
//   s[98]      : err_code (0=ok, 1=bad_mode, 2=bad_byte)
// Scalars:
//   mode : 0=scalarmult(k, u), 1=scalarmult_base(k, u=9)
//   rsv0..rsv3 : reserved (must be 0)
//
// Field elements: 16 limbs of 16 bits (0..65535), little-endian, mod 2^255 - 19 (2^256 == 38 mod p).
// Scratchpad slots (16 words each):
//   128=X1, 144=X2, 160=Z2, 176=X3, 192=Z3,
//   208=A, 224=AA, 240=B, 256=BB, 272=E, 288=C, 304=D, 320=DA, 336=CB,
//   352=T_LO, 368=T_HI, 384=T1, 400=T2, 416=K(32w), 448=CARRY(1w)

fn x25519_fail(s:ints, err:int)->ints =
  ints_set(ints_set(ints_set(s, 96, 0), 97, 0), 98, err);

fn fe_zero_step(s:ints, k:int, base:int)->ints =
  ints_set(s, base + k, 0);

fn fe_zero(s:ints, base:int)->ints =
  iterate(fe_zero_step, 16, s, base);

fn fe_one(s:ints, base:int)->ints =
  ints_set(fe_zero(s, base), base, 1);

fn fe_copy_step(s:ints, k:int, dst:int, src:int)->ints =
  ints_set(s, dst + k, ints_get(s, src + k, 0));

fn fe_copy(s:ints, dst:int, src:int)->ints =
  iterate(fe_copy_step, 16, s, dst, src);

fn fe_carry_step(s:ints, k:int, base:int)->ints =
  let c = ints_get(s, 448, 0) in
  let v = ints_get(s, base + k, 0) + c in
  ints_set(ints_set(s, base + k, v % 65536), 448, v / 65536);

fn fe_carry_wrap(s:ints, base:int)->ints =
  let c = ints_get(s, 448, 0) in
  c == 0 ? s :
  let s1 = iterate(fe_carry_step, 16, ints_set(s, 448, c * 38), base) in
  let c2 = ints_get(s1, 448, 0) in
  c2 == 0 ? s1 :
  iterate(fe_carry_step, 16, ints_set(s1, 448, c2 * 38), base);

fn fe_carry(s:ints, base:int)->ints =
  let s1 = iterate(fe_carry_step, 16, ints_set(s, 448, 0), base) in
  fe_carry_wrap(s1, base);

fn fe_add_step(s:ints, k:int, dst:int, a:int, b:int)->ints =
  ints_set(s, dst + k, ints_get(s, a + k, 0) + ints_get(s, b + k, 0));

fn fe_add(s:ints, dst:int, a:int, b:int)->ints =
  fe_carry(iterate(fe_add_step, 16, s, dst, a, b), dst);

// Add 4p = 4*(2^255 - 19) = 2*(2^256 - 38) so every limb stays strictly positive before carry.
fn fe_sub_step(s:ints, k:int, dst:int, a:int, b:int)->ints =
  let bias = k == 0 ? 130996 : 131070 in
  ints_set(s, dst + k, ints_get(s, a + k, 0) + bias - ints_get(s, b + k, 0));

fn fe_sub(s:ints, dst:int, a:int, b:int)->ints =
  fe_carry(iterate(fe_sub_step, 16, s, dst, a, b), dst);

// Compute limb k of a*b mod (2^256 - 38) in 64-bit int (unrolled 16 terms, zero recursion), then split into T_LO[k] and T_HI[k].
fn fe_mul_term(s:ints, a:int, b:int, k:int, i:int)->int =
  let ai = ints_get(s, a + i, 0) in
  i <= k ? ai * ints_get(s, b + (k - i), 0) : 38 * ai * ints_get(s, b + (16 + k - i), 0);

fn fe_mul_acc(s:ints, a:int, b:int, k:int)->int =
  fe_mul_term(s, a, b, k, 0) + fe_mul_term(s, a, b, k, 1) +
  fe_mul_term(s, a, b, k, 2) + fe_mul_term(s, a, b, k, 3) +
  fe_mul_term(s, a, b, k, 4) + fe_mul_term(s, a, b, k, 5) +
  fe_mul_term(s, a, b, k, 6) + fe_mul_term(s, a, b, k, 7) +
  fe_mul_term(s, a, b, k, 8) + fe_mul_term(s, a, b, k, 9) +
  fe_mul_term(s, a, b, k, 10) + fe_mul_term(s, a, b, k, 11) +
  fe_mul_term(s, a, b, k, 12) + fe_mul_term(s, a, b, k, 13) +
  fe_mul_term(s, a, b, k, 14) + fe_mul_term(s, a, b, k, 15);

fn fe_mul_limb_step(s:ints, k:int, a:int, b:int)->ints =
  let total = fe_mul_acc(s, a, b, k) in
  ints_set(ints_set(s, 352 + k, total % 65536), 368 + k, total / 65536);

fn fe_mul_carry_step(s:ints, k:int, dst:int)->ints =
  let c = ints_get(s, 448, 0) in
  let v = ints_get(s, 352 + k, 0) + c in
  ints_set(ints_set(s, dst + k, v % 65536), 448, v / 65536 + ints_get(s, 368 + k, 0));

fn fe_mul(s:ints, dst:int, a:int, b:int)->ints =
  let s1 = iterate(fe_mul_limb_step, 16, s, a, b) in
  let s2 = iterate(fe_mul_carry_step, 16, ints_set(s1, 448, 0), dst) in
  fe_carry_wrap(s2, dst);

fn fe_sq(s:ints, dst:int, a:int)->ints =
  fe_mul(s, dst, a, a);

fn fe_mul_a24_step(s:ints, k:int, dst:int, a:int)->ints =
  let c = ints_get(s, 448, 0) in
  let v = ints_get(s, a + k, 0) * 121665 + c in
  ints_set(ints_set(s, dst + k, v % 65536), 448, v / 65536);

fn fe_mul_a24(s:ints, dst:int, a:int)->ints =
  let s1 = iterate(fe_mul_a24_step, 16, ints_set(s, 448, 0), dst, a) in
  fe_carry_wrap(s1, dst);

fn fe_cswap_step(s:ints, k:int, swap:int, a:int, b:int)->ints =
  let va = ints_get(s, a + k, 0) in
  let vb = ints_get(s, b + k, 0) in
  let d = swap * (va - vb) in
  ints_set(ints_set(s, a + k, va - d), b + k, vb + d);

fn fe_cswap(s:ints, swap:int, a:int, b:int)->ints =
  iterate(fe_cswap_step, 16, s, swap, a, b);

// Fermat inversion: z^(p-2) mod p, p-2 = 2^255 - 21 (bits 254..0 are all 1 except bits 4 and 2).
fn fe_inv_step(s:ints, i:int, z:int)->ints =
  let bit = 254 - i in
  let s1 = fe_sq(s, 384, 384) in
  bit == 4 || bit == 2 ? s1 : fe_mul(s1, 384, 384, z);

fn fe_inv(s:ints, dst:int, z:int)->ints =
  let s0 = fe_one(s, 384) in
  let s1 = iterate(fe_inv_step, 255, s0, z) in
  fe_copy(s1, dst, 384);

// Canonical reduction mod p = 2^255 - 19: subtract p if x >= p (run twice for [0, 2^256-1]).
fn fe_add19_step(s:ints, k:int, base:int)->ints =
  let c = ints_get(s, 448, 0) in
  let v = ints_get(s, base + k, 0) + (k == 0 ? 19 : 0) + c in
  ints_set(ints_set(s, 384 + k, v % 65536), 448, v / 65536);

fn fe_sub_p_once(s:ints, base:int)->ints =
  let s1 = iterate(fe_add19_step, 16, ints_set(s, 448, 0), base) in
  let cout = ints_get(s1, 448, 0) in
  let top = ints_get(s1, 384 + 15, 0) in
  cout == 0 && top < 32768 ? s1 :
  let s2 = iterate(fe_copy_step, 15, s1, base, 384) in
  ints_set(s2, base + 15, cout * 65536 + top - 32768);

fn fe_freeze(s:ints, base:int)->ints =
  fe_sub_p_once(fe_sub_p_once(fe_carry(s, base), base), base);

// Decode 32 bytes at src into 16 limbs at dst (masking MSB of byte 31 per RFC 7748).
fn fe_load_bytes_step(s:ints, k:int, dst:int, src:int)->ints =
  let b0 = ints_get(s, src + 2 * k, 0) in
  let b1_raw = ints_get(s, src + 2 * k + 1, 0) in
  let b1 = k == 15 ? b1_raw % 128 : b1_raw in
  ints_set(s, dst + k, b0 + b1 * 256);

fn fe_store_bytes_step(s:ints, k:int, dst:int, src:int)->ints =
  let limb = ints_get(s, src + k, 0) in
  ints_set(ints_set(s, dst + 2 * k, limb % 256), dst + 2 * k + 1, limb / 256);

fn x25519_check_byte_step(s:ints, i:int, base:int)->ints =
  let b = ints_get(s, base + i, 0) in
  b < 0 || b > 255 ? ints_set(s, 450, 0) : s;

fn x25519_check_bytes(s:ints, base:int)->ints =
  iterate(x25519_check_byte_step, 32, ints_set(s, 450, 1), base);

fn x25519_clamp_step(s:ints, i:int)->ints =
  let b = ints_get(s, i, 0) in
  let v = i == 0 ? b - (b % 8) :
          i == 31 ? (b % 64) + 64 :
          b in
  ints_set(s, 416 + i, v);

fn x25519_bit_k(s:ints, t:int)->int =
  let byte_val = ints_get(s, 416 + t / 8, 0) in
  let shift = t % 8 in
  let div = shift == 0 ? 1 :
            shift == 1 ? 2 :
            shift == 2 ? 4 :
            shift == 3 ? 8 :
            shift == 4 ? 16 :
            shift == 5 ? 32 :
            shift == 6 ? 64 : 128 in
  (byte_val / div) % 2;

// Montgomery ladder step (RFC 7748 Section 5), t = 254 - i, swap state kept in s[449].
fn x25519_ladder_step(s:ints, i:int)->ints =
  let t = 254 - i in
  let kt = x25519_bit_k(s, t) in
  let prev_swap = ints_get(s, 449, 0) in
  let do_swap = prev_swap == kt ? 0 : 1 in
  let s0 = fe_cswap(fe_cswap(s, do_swap, 144, 176), do_swap, 160, 192) in
  let s1 = ints_set(s0, 449, kt) in
  let s2 = fe_add(s1, 208, 144, 160) in          // A = X2 + Z2
  let s3 = fe_sq(s2, 224, 208) in                // AA = A^2
  let s4 = fe_sub(s3, 240, 144, 160) in          // B = X2 - Z2
  let s5 = fe_sq(s4, 256, 240) in                // BB = B^2
  let s6 = fe_sub(s5, 272, 224, 256) in          // E = AA - BB
  let s7 = fe_add(s6, 288, 176, 192) in          // C = X3 + Z3
  let s8 = fe_sub(s7, 304, 176, 192) in          // D = X3 - Z3
  let s9 = fe_mul(s8, 320, 304, 208) in          // DA = D * A
  let s10 = fe_mul(s9, 336, 288, 240) in         // CB = C * B
  let s11 = fe_add(s10, 400, 320, 336) in        // T2 = DA + CB
  let s12 = fe_sq(s11, 176, 400) in              // X3 = (DA + CB)^2
  let s13 = fe_sub(s12, 400, 320, 336) in        // T2 = DA - CB
  let s14 = fe_sq(s13, 384, 400) in              // T1 = (DA - CB)^2
  let s15 = fe_mul(s14, 192, 128, 384) in        // Z3 = X1 * (DA - CB)^2
  let s16 = fe_mul(s15, 144, 224, 256) in        // X2 = AA * BB
  let s17 = fe_mul_a24(s16, 384, 272) in         // T1 = a24 * E
  let s18 = fe_add(s17, 400, 224, 384) in        // T2 = AA + a24 * E
  fe_mul(s18, 160, 272, 400);                    // Z2 = E * (AA + a24 * E)

fn x25519_nz_step(s:ints, i:int)->ints =
  ints_get(s, 64 + i, 0) != 0 ? ints_set(s, 450, 1) : s;

fn x25519_run(s:ints, mode:int)->ints =
  let s0 = iterate(x25519_clamp_step, 32, s) in
  let s1 = mode == 1 ? ints_set(fe_zero(s0, 128), 128, 9) : iterate(fe_load_bytes_step, 16, s0, 128, 32) in
  let s2 = fe_one(s1, 144) in                    // X2 = 1
  let s3 = fe_zero(s2, 160) in                   // Z2 = 0
  let s4 = fe_copy(s3, 176, 128) in              // X3 = X1
  let s5 = fe_one(s4, 192) in                    // Z3 = 1
  let s6 = ints_set(s5, 449, 0) in               // swap = 0
  let s7 = iterate(x25519_ladder_step, 255, s6) in
  let final_swap = ints_get(s7, 449, 0) in
  let s8 = fe_cswap(fe_cswap(s7, final_swap, 144, 176), final_swap, 160, 192) in
  let s9 = fe_inv(s8, 400, 160) in               // T2 = Z2^(p-2)
  let s10 = fe_mul(s9, 144, 144, 400) in         // X2 = X2 * Z2^(p-2)
  let s11 = fe_freeze(s10, 144) in
  let s12 = iterate(fe_store_bytes_step, 16, s11, 64, 144) in
  let s13 = iterate(x25519_nz_step, 32, ints_set(s12, 450, 0)) in
  let nz = ints_get(s13, 450, 0) in
  ints_set(ints_set(ints_set(s13, 96, 1), 97, nz == 0 ? 1 : 0), 98, 0);

fn x25519_protocol(s:ints, mode:int, rsv0:int, rsv1:int, rsv2:int, rsv3:int)->ints =
  ints_len(s) < 2048 ? x25519_fail(s, 1) :
  rsv0 != 0 || rsv1 != 0 || rsv2 != 0 || rsv3 != 0 || (mode != 0 && mode != 1) ? x25519_fail(s, 1) :
  let ck = x25519_check_bytes(s, 0) in
  ints_get(ck, 450, 0) == 0 ? x25519_fail(ck, 2) :
  mode == 1 ? x25519_run(ck, 1) :
  let cu = x25519_check_bytes(ck, 32) in
  ints_get(cu, 450, 0) == 0 ? x25519_fail(cu, 2) :
  x25519_run(cu, 0);
