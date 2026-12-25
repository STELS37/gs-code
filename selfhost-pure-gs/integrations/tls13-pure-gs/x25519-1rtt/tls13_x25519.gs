// Pure-GS Zero-Libc Constant-Time X25519 (RFC 7748 Curve25519 ECDH)
// Adapted from selfhost-pure-gs/subsystems/x25519/x25519_protocol.gs onto a
// disjoint workspace at s[8000..8511] so it composes directly with tls13_kdf.gs,
// tls13_record.gs, and tls13_handshake.gs without colliding with std/sha256 (0..2047)
// or std/hkdf (2912..4063).
//
// Strict single-use linear `ints` passing for gs_driver_p3.elf.
// Field arithmetic: 16 limbs of 16 bits mod (2^255 - 19), strict carry/borrow bounds.
// Private workspace layout (base = 8000):
//   8000..8031 : k input (32 B)
//   8032..8063 : u input (32 B)
//   8064..8095 : out output (32 B)
//   8096..8098 : internal status (ok, all_zero, err)
//   8128..8143 : X1
//   8144..8159 : X2
//   8160..8175 : Z2
//   8176..8191 : X3
//   8192..8207 : Z3
//   8208..8351 : ladder temps (A, AA, B, BB, E, C, D, DA, CB)
//   8352..8383 : T_LO, T_HI for multiply
//   8384..8415 : T1, T2
//   8416..8447 : clamped scalar k (32 B)
//   8448       : carry accumulator
//   8449       : Montgomery ladder swap bit
//   8450       : scratch flag (byte check / nz check)

fn xfe_copy_step(s:ints, k:int, dst:int, src:int) -> ints =
  ints_set(s, dst + k, ints_get(s, src + k, 0));

fn xfe_copy(s:ints, dst:int, src:int) -> ints =
  iterate(xfe_copy_step, 16, s, dst, src);

fn xfe_zero_step(s:ints, k:int, dst:int) -> ints =
  ints_set(s, dst + k, 0);

fn xfe_zero(s:ints, dst:int) -> ints =
  iterate(xfe_zero_step, 16, s, dst);

fn xfe_one(s:ints, dst:int) -> ints =
  ints_set(xfe_zero(s, dst), dst, 1);

fn xfe_carry_step(s:ints, k:int, base:int) -> ints =
  let c = ints_get(s, 8448, 0) in
  let v = ints_get(s, base + k, 0) + c in
  ints_set(ints_set(s, base + k, v % 65536), 8448, v / 65536);

fn xfe_carry_wrap(s:ints, base:int) -> ints =
  let c = ints_get(s, 8448, 0) in
  c == 0 ? s :
  let s1 = iterate(xfe_carry_step, 16, ints_set(s, 8448, c * 38), base) in
  let c2 = ints_get(s1, 8448, 0) in
  c2 == 0 ? s1 :
  iterate(xfe_carry_step, 16, ints_set(s1, 8448, c2 * 38), base);

fn xfe_carry(s:ints, base:int) -> ints =
  let s1 = iterate(xfe_carry_step, 16, ints_set(s, 8448, 0), base) in
  xfe_carry_wrap(s1, base);

fn xfe_add_step(s:ints, k:int, dst:int, a:int, b:int) -> ints =
  ints_set(s, dst + k, ints_get(s, a + k, 0) + ints_get(s, b + k, 0));

fn xfe_add(s:ints, dst:int, a:int, b:int) -> ints =
  xfe_carry(iterate(xfe_add_step, 16, s, dst, a, b), dst);

// Add 2*p = 2^256 - 38 bias so every limb stays strictly positive before carry.
fn xfe_sub_step(s:ints, k:int, dst:int, a:int, b:int) -> ints =
  let bias = k == 0 ? 130996 : 131070 in
  ints_set(s, dst + k, ints_get(s, a + k, 0) + bias - ints_get(s, b + k, 0));

fn xfe_sub(s:ints, dst:int, a:int, b:int) -> ints =
  xfe_carry(iterate(xfe_sub_step, 16, s, dst, a, b), dst);

fn xfe_mul_term(s:ints, a:int, b:int, k:int, i:int) -> int =
  let ai = ints_get(s, a + i, 0) in
  i <= k ? ai * ints_get(s, b + (k - i), 0) : 38 * ai * ints_get(s, b + (16 + k - i), 0);

fn xfe_mul_acc(s:ints, a:int, b:int, k:int) -> int =
  xfe_mul_term(s, a, b, k, 0) + xfe_mul_term(s, a, b, k, 1) +
  xfe_mul_term(s, a, b, k, 2) + xfe_mul_term(s, a, b, k, 3) +
  xfe_mul_term(s, a, b, k, 4) + xfe_mul_term(s, a, b, k, 5) +
  xfe_mul_term(s, a, b, k, 6) + xfe_mul_term(s, a, b, k, 7) +
  xfe_mul_term(s, a, b, k, 8) + xfe_mul_term(s, a, b, k, 9) +
  xfe_mul_term(s, a, b, k, 10) + xfe_mul_term(s, a, b, k, 11) +
  xfe_mul_term(s, a, b, k, 12) + xfe_mul_term(s, a, b, k, 13) +
  xfe_mul_term(s, a, b, k, 14) + xfe_mul_term(s, a, b, k, 15);

fn xfe_mul_limb_step(s:ints, k:int, a:int, b:int) -> ints =
  let total = xfe_mul_acc(s, a, b, k) in
  ints_set(ints_set(s, 8352 + k, total % 65536), 8368 + k, total / 65536);

fn xfe_mul_carry_step(s:ints, k:int, dst:int) -> ints =
  let c = ints_get(s, 8448, 0) in
  let v = ints_get(s, 8352 + k, 0) + c in
  ints_set(ints_set(s, dst + k, v % 65536), 8448, v / 65536 + ints_get(s, 8368 + k, 0));

fn xfe_mul(s:ints, dst:int, a:int, b:int) -> ints =
  let s1 = iterate(xfe_mul_limb_step, 16, s, a, b) in
  let s2 = iterate(xfe_mul_carry_step, 16, ints_set(s1, 8448, 0), dst) in
  xfe_carry_wrap(s2, dst);

fn xfe_sq(s:ints, dst:int, a:int) -> ints =
  xfe_mul(s, dst, a, a);

fn xfe_mul_a24_step(s:ints, k:int, dst:int, a:int) -> ints =
  let c = ints_get(s, 8448, 0) in
  let v = ints_get(s, a + k, 0) * 121665 + c in
  ints_set(ints_set(s, dst + k, v % 65536), 8448, v / 65536);

fn xfe_mul_a24(s:ints, dst:int, a:int) -> ints =
  let s1 = iterate(xfe_mul_a24_step, 16, ints_set(s, 8448, 0), dst, a) in
  xfe_carry_wrap(s1, dst);

fn xfe_cswap_step(s:ints, k:int, swap:int, a:int, b:int) -> ints =
  let va = ints_get(s, a + k, 0) in
  let vb = ints_get(s, b + k, 0) in
  let d = swap * (va - vb) in
  ints_set(ints_set(s, a + k, va - d), b + k, vb + d);

fn xfe_cswap(s:ints, swap:int, a:int, b:int) -> ints =
  iterate(xfe_cswap_step, 16, s, swap, a, b);

// Fermat inversion: z^(p-2) mod p, p-2 = 2^255 - 21 (all bits 1 except 4 and 2).
fn xfe_inv_step(s:ints, i:int, z:int) -> ints =
  let bit = 254 - i in
  let s1 = xfe_sq(s, 8384, 8384) in
  bit == 4 || bit == 2 ? s1 : xfe_mul(s1, 8384, 8384, z);

fn xfe_inv(s:ints, dst:int, z:int) -> ints =
  let s0 = xfe_one(s, 8384) in
  let s1 = iterate(xfe_inv_step, 255, s0, z) in
  xfe_copy(s1, dst, 8384);

// Canonical reduction mod p = 2^255 - 19.
fn xfe_add19_step(s:ints, k:int, base:int) -> ints =
  let c = ints_get(s, 8448, 0) in
  let v = ints_get(s, base + k, 0) + (k == 0 ? 19 : 0) + c in
  ints_set(ints_set(s, 8384 + k, v % 65536), 8448, v / 65536);

fn xfe_sub_p_once(s:ints, base:int) -> ints =
  let s1 = iterate(xfe_add19_step, 16, ints_set(s, 8448, 0), base) in
  let cout = ints_get(s1, 8448, 0) in
  let top = ints_get(s1, 8384 + 15, 0) in
  cout == 0 && top < 32768 ? s1 :
  let s2 = iterate(xfe_copy_step, 15, s1, base, 8384) in
  ints_set(s2, base + 15, cout * 65536 + top - 32768);

fn xfe_freeze(s:ints, base:int) -> ints =
  xfe_sub_p_once(xfe_sub_p_once(xfe_carry(s, base), base), base);

fn xfe_load_bytes_step(s:ints, k:int, dst:int, src:int) -> ints =
  let b0 = ints_get(s, src + 2 * k, 0) in
  let b1_raw = ints_get(s, src + 2 * k + 1, 0) in
  let b1 = k == 15 ? b1_raw % 128 : b1_raw in
  ints_set(s, dst + k, b0 + b1 * 256);

fn xfe_store_bytes_step(s:ints, k:int, dst:int, src:int) -> ints =
  let limb = ints_get(s, src + k, 0) in
  ints_set(ints_set(s, dst + 2 * k, limb % 256), dst + 2 * k + 1, limb / 256);

fn x25_check_byte_step(s:ints, i:int, base:int) -> ints =
  let b = ints_get(s, base + i, 0) in
  b < 0 || b > 255 ? ints_set(s, 8450, 0) : s;

fn x25_check_bytes(s:ints, base:int) -> ints =
  iterate(x25_check_byte_step, 32, ints_set(s, 8450, 1), base);

fn x25_clamp_step(s:ints, i:int) -> ints =
  let b = ints_get(s, 8000 + i, 0) in
  let v = i == 0 ? b - (b % 8) :
          i == 31 ? (b % 64) + 64 :
          b in
  ints_set(s, 8416 + i, v);

fn x25_bit_k(s:ints, t:int) -> int =
  let byte_val = ints_get(s, 8416 + t / 8, 0) in
  let shift = t % 8 in
  let div = shift == 0 ? 1 :
            shift == 1 ? 2 :
            shift == 2 ? 4 :
            shift == 3 ? 8 :
            shift == 4 ? 16 :
            shift == 5 ? 32 :
            shift == 6 ? 64 : 128 in
  (byte_val / div) % 2;

fn x25_ladder_step(s:ints, i:int) -> ints =
  let t = 254 - i in
  let kt = x25_bit_k(s, t) in
  let prev_swap = ints_get(s, 8449, 0) in
  let do_swap = prev_swap == kt ? 0 : 1 in
  let s0 = xfe_cswap(xfe_cswap(s, do_swap, 8144, 8176), do_swap, 8160, 8192) in
  let s1 = ints_set(s0, 8449, kt) in
  let s2 = xfe_add(s1, 8208, 8144, 8160) in          // A = X2 + Z2
  let s3 = xfe_sq(s2, 8224, 8208) in                 // AA = A^2
  let s4 = xfe_sub(s3, 8240, 8144, 8160) in          // B = X2 - Z2
  let s5 = xfe_sq(s4, 8256, 8240) in                 // BB = B^2
  let s6 = xfe_sub(s5, 8272, 8224, 8256) in          // E = AA - BB
  let s7 = xfe_add(s6, 8288, 8176, 8192) in          // C = X3 + Z3
  let s8 = xfe_sub(s7, 8304, 8176, 8192) in          // D = X3 - Z3
  let s9 = xfe_mul(s8, 8320, 8304, 8208) in          // DA = D * A
  let s10 = xfe_mul(s9, 8336, 8288, 8240) in         // CB = C * B
  let s11 = xfe_add(s10, 8400, 8320, 8336) in        // T2 = DA + CB
  let s12 = xfe_sq(s11, 8176, 8400) in               // X3 = (DA + CB)^2
  let s13 = xfe_sub(s12, 8400, 8320, 8336) in        // T2 = DA - CB
  let s14 = xfe_sq(s13, 8384, 8400) in               // T1 = (DA - CB)^2
  let s15 = xfe_mul(s14, 8192, 8128, 8384) in        // Z3 = X1 * (DA - CB)^2
  let s16 = xfe_mul(s15, 8144, 8224, 8256) in        // X2 = AA * BB
  let s17 = xfe_mul_a24(s16, 8384, 8272) in          // T1 = a24 * E
  let s18 = xfe_add(s17, 8400, 8224, 8384) in        // T2 = AA + a24 * E
  xfe_mul(s18, 8160, 8272, 8400);                    // Z2 = E * (AA + a24 * E)

fn x25_nz_step(s:ints, i:int) -> ints =
  ints_get(s, 8064 + i, 0) != 0 ? ints_set(s, 8450, 1) : s;

fn x25_copy_bytes_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, ints_get(s, src + i, 0));

fn x25_run(s:ints, mode:int) -> ints =
  let s0 = iterate(x25_clamp_step, 32, s) in
  let s1 = mode == 1 ? ints_set(xfe_zero(s0, 8128), 8128, 9) : iterate(xfe_load_bytes_step, 16, s0, 8128, 8032) in
  let s2 = xfe_one(s1, 8144) in                      // X2 = 1
  let s3 = xfe_zero(s2, 8160) in                     // Z2 = 0
  let s4 = xfe_copy(s3, 8176, 8128) in               // X3 = X1
  let s5 = xfe_one(s4, 8192) in                      // Z3 = 1
  let s6 = ints_set(s5, 8449, 0) in                  // swap = 0
  let s7 = iterate(x25_ladder_step, 255, s6) in
  let final_swap = ints_get(s7, 8449, 0) in
  let s8 = xfe_cswap(xfe_cswap(s7, final_swap, 8144, 8176), final_swap, 8160, 8192) in
  let s9 = xfe_inv(s8, 8400, 8160) in                // T2 = Z2^(p-2)
  let s10 = xfe_mul(s9, 8144, 8144, 8400) in         // X2 = X2 * Z2^(p-2)
  let s11 = xfe_freeze(s10, 8144) in
  let s12 = iterate(xfe_store_bytes_step, 16, s11, 8064, 8144) in
  let s13 = iterate(x25_nz_step, 32, ints_set(s12, 8450, 0)) in
  let nz = ints_get(s13, 8450, 0) in
  ints_set(ints_set(ints_set(s13, 8096, 1), 8097, nz == 0 ? 1 : 0), 8098, 0);

fn x25_finish(s:ints, out_off:int, status_off:int) -> ints =
  let s0 = iterate(x25_copy_bytes_step, 32, s, 8064, out_off) in
  let ok = ints_get(s0, 8096, 0) in
  let az = ints_get(s0, 8097, 0) in
  let er = ints_get(s0, 8098, 0) in
  ints_set(ints_set(ints_set(s0, status_off, ok), status_off + 1, az), status_off + 2, er);

fn x25_fail_status(s:ints, status_off:int, code:int) -> ints =
  ints_set(ints_set(ints_set(s, status_off, 0), status_off + 1, 0), status_off + 2, code);

// Public API: compute X25519(k, u) -> out (32 B).
// status_off[0]=ok, status_off[1]=all_zero, status_off[2]=err (0=ok,1=bounds,2=bad_byte).
fn tls13_x25519_scalarmult(s:ints, k_off:int, u_off:int, out_off:int, status_off:int) -> ints =
  ints_len(s) < 8512 ? x25_fail_status(s, status_off, 1) :
  let s0 = iterate(x25_copy_bytes_step, 32, s, k_off, 8000) in
  let s1 = iterate(x25_copy_bytes_step, 32, s0, u_off, 8032) in
  let ck = x25_check_bytes(s1, 8000) in
  ints_get(ck, 8450, 0) == 0 ? x25_fail_status(ck, status_off, 2) :
  let cu = x25_check_bytes(ck, 8032) in
  ints_get(cu, 8450, 0) == 0 ? x25_fail_status(cu, status_off, 2) :
  x25_finish(x25_run(cu, 0), out_off, status_off);

// Public API: compute X25519(k, basepoint=9) -> out (32 B).
fn tls13_x25519_base(s:ints, k_off:int, out_off:int, status_off:int) -> ints =
  ints_len(s) < 8512 ? x25_fail_status(s, status_off, 1) :
  let s0 = iterate(x25_copy_bytes_step, 32, s, k_off, 8000) in
  let ck = x25_check_bytes(s0, 8000) in
  ints_get(ck, 8450, 0) == 0 ? x25_fail_status(ck, status_off, 2) :
  x25_finish(x25_run(ck, 1), out_off, status_off);
