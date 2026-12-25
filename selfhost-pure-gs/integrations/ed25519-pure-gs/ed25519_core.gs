// Pure-GS Zero-Libc Ed25519 (RFC 8032 §5.1)
// Disjoint workspace:
//   1024..1295 : Field arithmetic mod p = 2^255 - 19 (16 x 16-bit limbs)
//   2048..2943 : Extended twisted Edwards points (X, Y, Z, T) & decode temps
//   3072..3360 : Scalar arithmetic mod L (32 B little-endian)
//   4096..4447 : High-level keygen / sign / verify buffers
//
// Strict single-use linear `ints` passing, zero recursion, zero libc.

// ================= FIELD ARITHMETIC mod p = 2^255 - 19 =================

fn efe_copy_step(s:ints, k:int, dst:int, src:int) -> ints =
  ints_set(s, dst + k, ints_get(s, src + k, 0));

fn efe_copy(s:ints, dst:int, src:int) -> ints =
  iterate(efe_copy_step, 16, s, dst, src);

fn efe_zero_step(s:ints, k:int, dst:int) -> ints =
  ints_set(s, dst + k, 0);

fn efe_zero(s:ints, dst:int) -> ints =
  iterate(efe_zero_step, 16, s, dst);

fn efe_one(s:ints, dst:int) -> ints =
  ints_set(efe_zero(s, dst), dst, 1);

fn efe_carry_step(s:ints, k:int, base:int) -> ints =
  let c = ints_get(s, 1136, 0) in
  let v = ints_get(s, base + k, 0) + c in
  ints_set(ints_set(s, base + k, v % 65536), 1136, v / 65536);

fn efe_carry_wrap(s:ints, base:int) -> ints =
  let c = ints_get(s, 1136, 0) in
  c == 0 ? s :
  let s1 = iterate(efe_carry_step, 16, ints_set(s, 1136, c * 38), base) in
  let c2 = ints_get(s1, 1136, 0) in
  c2 == 0 ? s1 :
  iterate(efe_carry_step, 16, ints_set(s1, 1136, c2 * 38), base);

fn efe_carry(s:ints, base:int) -> ints =
  let s1 = iterate(efe_carry_step, 16, ints_set(s, 1136, 0), base) in
  efe_carry_wrap(s1, base);

fn efe_add_step(s:ints, k:int, dst:int, a:int, b:int) -> ints =
  ints_set(s, dst + k, ints_get(s, a + k, 0) + ints_get(s, b + k, 0));

fn efe_add(s:ints, dst:int, a:int, b:int) -> ints =
  efe_carry(iterate(efe_add_step, 16, s, dst, a, b), dst);

// Add 2*p = 2^256 - 38 bias so every limb stays strictly positive before carry.
fn efe_sub_step(s:ints, k:int, dst:int, a:int, b:int) -> ints =
  let bias = k == 0 ? 130996 : 131070 in
  ints_set(s, dst + k, ints_get(s, a + k, 0) + bias - ints_get(s, b + k, 0));

fn efe_sub(s:ints, dst:int, a:int, b:int) -> ints =
  efe_carry(iterate(efe_sub_step, 16, s, dst, a, b), dst);

fn efe_neg(s:ints, dst:int, a:int) -> ints =
  efe_sub(efe_zero(s, 1024), dst, 1024, a);

fn efe_mul_term(s:ints, a:int, b:int, k:int, i:int) -> int =
  let ai = ints_get(s, a + i, 0) in
  i <= k ? ai * ints_get(s, b + (k - i), 0) : 38 * ai * ints_get(s, b + (16 + k - i), 0);

fn efe_mul_acc(s:ints, a:int, b:int, k:int) -> int =
  efe_mul_term(s, a, b, k, 0) + efe_mul_term(s, a, b, k, 1) +
  efe_mul_term(s, a, b, k, 2) + efe_mul_term(s, a, b, k, 3) +
  efe_mul_term(s, a, b, k, 4) + efe_mul_term(s, a, b, k, 5) +
  efe_mul_term(s, a, b, k, 6) + efe_mul_term(s, a, b, k, 7) +
  efe_mul_term(s, a, b, k, 8) + efe_mul_term(s, a, b, k, 9) +
  efe_mul_term(s, a, b, k, 10) + efe_mul_term(s, a, b, k, 11) +
  efe_mul_term(s, a, b, k, 12) + efe_mul_term(s, a, b, k, 13) +
  efe_mul_term(s, a, b, k, 14) + efe_mul_term(s, a, b, k, 15);

fn efe_mul_limb_step(s:ints, k:int, a:int, b:int) -> ints =
  let total = efe_mul_acc(s, a, b, k) in
  ints_set(ints_set(s, 1104 + k, total % 65536), 1120 + k, total / 65536);

fn efe_mul_carry_step(s:ints, k:int, dst:int) -> ints =
  let c = ints_get(s, 1136, 0) in
  let v = ints_get(s, 1104 + k, 0) + c in
  ints_set(ints_set(s, dst + k, v % 65536), 1136, v / 65536 + ints_get(s, 1120 + k, 0));

fn efe_mul(s:ints, dst:int, a:int, b:int) -> ints =
  let s1 = iterate(efe_mul_limb_step, 16, s, a, b) in
  let s2 = iterate(efe_mul_carry_step, 16, ints_set(s1, 1136, 0), dst) in
  efe_carry_wrap(s2, dst);

fn efe_sq(s:ints, dst:int, a:int) -> ints =
  efe_mul(s, dst, a, a);

fn efe_add19_step(s:ints, k:int, base:int) -> ints =
  let c = ints_get(s, 1136, 0) in
  let v = ints_get(s, base + k, 0) + (k == 0 ? 19 : 0) + c in
  ints_set(ints_set(s, 1040 + k, v % 65536), 1136, v / 65536);

fn efe_sub_p_once(s:ints, base:int) -> ints =
  let s1 = iterate(efe_add19_step, 16, ints_set(s, 1136, 0), base) in
  let cout = ints_get(s1, 1136, 0) in
  let top = ints_get(s1, 1040 + 15, 0) in
  cout == 0 && top < 32768 ? s1 :
  let s2 = iterate(efe_copy_step, 15, s1, base, 1040) in
  ints_set(s2, base + 15, cout * 65536 + top - 32768);

fn efe_freeze(s:ints, base:int) -> ints =
  efe_sub_p_once(efe_sub_p_once(efe_carry(s, base), base), base);

// Compare two frozen field elements (a, b); sets s[1137] = 1 if equal, 0 else.
fn efe_eq_step(s:ints, k:int, a:int, b:int) -> ints =
  ints_get(s, a + k, 0) != ints_get(s, b + k, 0) ? ints_set(s, 1137, 0) : s;

fn efe_eq(s:ints, a:int, b:int) -> ints =
  let s0 = efe_freeze(efe_freeze(s, a), b) in
  iterate(efe_eq_step, 16, ints_set(s0, 1137, 1), a, b);

fn efe_is_zero_step(s:ints, k:int, a:int) -> ints =
  ints_get(s, a + k, 0) != 0 ? ints_set(s, 1137, 0) : s;

fn efe_is_zero(s:ints, a:int) -> ints =
  let s0 = efe_freeze(s, a) in
  iterate(efe_is_zero_step, 16, ints_set(s0, 1137, 1), a);

// Check strict canonical a < b for 16-limb unsigned values (MSB to LSB).
// s[1137]: 2 = undecided, 1 = a < b, 0 = a >= b.
fn efe_lt_step(s:ints, i:int, a:int, b:int) -> ints =
  let st = ints_get(s, 1137, 2) in
  st != 2 ? s :
  let k = 15 - i in
  let va = ints_get(s, a + k, 0) in
  let vb = ints_get(s, b + k, 0) in
  va < vb ? ints_set(s, 1137, 1) :
  va > vb ? ints_set(s, 1137, 0) : s;

fn efe_lt(s:ints, a:int, b:int) -> ints =
  let s0 = iterate(efe_lt_step, 16, ints_set(s, 1137, 2), a, b) in
  ints_get(s0, 1137, 0) == 1 ? ints_set(s0, 1137, 1) : ints_set(s0, 1137, 0);

// Fermat inversion: z^(p-2) mod p, p-2 = 2^255 - 21 (all bits 1 except 4 and 2).
fn efe_inv_step(s:ints, i:int, z:int) -> ints =
  let bit = 254 - i in
  let s1 = efe_sq(s, 2900, 2900) in
  bit == 4 || bit == 2 ? s1 : efe_mul(s1, 2900, 2900, z);

fn efe_inv(s:ints, dst:int, z:int) -> ints =
  let s0 = efe_one(s, 2900) in
  let s1 = iterate(efe_inv_step, 255, s0, z) in
  efe_copy(s1, dst, 2900);

// Exponentiation z^((p-5)/8) mod p, (p-5)/8 = 2^252 - 3 (252 bits: all 1 except bit 1).
fn efe_pow2523_step(s:ints, i:int, z:int) -> ints =
  let bit = 251 - i in
  let s1 = efe_sq(s, 2900, 2900) in
  bit == 1 ? s1 : efe_mul(s1, 2900, 2900, z);

fn efe_pow2523(s:ints, dst:int, z:int) -> ints =
  let s0 = efe_one(s, 2900) in
  let s1 = iterate(efe_pow2523_step, 252, s0, z) in
  efe_copy(s1, dst, 2900);

fn efe_load_bytes_step(s:ints, k:int, dst:int, src:int) -> ints =
  let b0 = ints_get(s, src + 2 * k, 0) & 255 in
  let b1 = ints_get(s, src + 2 * k + 1, 0) & 255 in
  ints_set(s, dst + k, b0 + b1 * 256);

fn efe_store_bytes_step(s:ints, k:int, dst:int, src:int) -> ints =
  let limb = ints_get(s, src + k, 0) in
  ints_set(ints_set(s, dst + 2 * k, limb % 256), dst + 2 * k + 1, limb / 256);

fn ed_init_p(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1280, 65517), 1281, 65535), 1282, 65535), 1283, 65535), 1284, 65535), 1285, 65535), 1286, 65535), 1287, 65535), 1288, 65535), 1289, 65535), 1290, 65535), 1291, 65535), 1292, 65535), 1293, 65535), 1294, 65535), 1295, 32767);

fn ed_init_d(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1200, 30883), 1201, 4953), 1202, 19914), 1203, 30187), 1204, 55467), 1205, 16705), 1206, 2637), 1207, 112), 1208, 59544), 1209, 30585), 1210, 16505), 1211, 36039), 1212, 65139), 1213, 11119), 1214, 27886), 1215, 20995);

fn ed_init_2d(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1216, 61785), 1217, 9906), 1218, 39828), 1219, 60374), 1220, 45398), 1221, 33411), 1222, 5274), 1223, 224), 1224, 53552), 1225, 61171), 1226, 33010), 1227, 6542), 1228, 64743), 1229, 22239), 1230, 55772), 1231, 9222);

fn ed_init_sqrt_m1(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1232, 41136), 1233, 18958), 1234, 6951), 1235, 50414), 1236, 58488), 1237, 44335), 1238, 6150), 1239, 12099), 1240, 55207), 1241, 15867), 1242, 153), 1243, 11085), 1244, 57099), 1245, 20417), 1246, 9344), 1247, 11139);

fn ed_init_bx(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1248, 54554), 1249, 36645), 1250, 11616), 1251, 51542), 1252, 42930), 1253, 38181), 1254, 51040), 1255, 26924), 1256, 56412), 1257, 64982), 1258, 57905), 1259, 49316), 1260, 21502), 1261, 52590), 1262, 14035), 1263, 8553);

fn ed_init_by(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 1264, 26200), 1265, 26214), 1266, 26214), 1267, 26214), 1268, 26214), 1269, 26214), 1270, 26214), 1271, 26214), 1272, 26214), 1273, 26214), 1274, 26214), 1275, 26214), 1276, 26214), 1277, 26214), 1278, 26214), 1279, 26214);

fn ed_init_l_lo(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 3072, 237), 3073, 211), 3074, 245), 3075, 92), 3076, 26), 3077, 99), 3078, 18), 3079, 88), 3080, 214), 3081, 156), 3082, 247), 3083, 162), 3084, 222), 3085, 249), 3086, 222), 3087, 20);

fn ed_init_l(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ed_init_l_lo(s), 3088, 0), 3089, 0), 3090, 0), 3091, 0), 3092, 0), 3093, 0), 3094, 0), 3095, 0), 3096, 0), 3097, 0), 3098, 0), 3099, 0), 3100, 0), 3101, 0), 3102, 0), 3103, 16);


fn ed_init_constants(s:ints) -> ints =
  let s0 = ed_init_l(ed_init_by(ed_init_bx(ed_init_sqrt_m1(ed_init_2d(ed_init_d(ed_init_p(s))))))) in
  // Initialize basepoint P_B at 2048: (Bx, By, 1, Bx*By)
  let s1 = efe_copy(s0, 2048, 1248) in
  let s2 = efe_copy(s1, 2064, 1264) in
  let s3 = efe_one(s2, 2080) in
  efe_mul(s3, 2096, 1248, 1264);

// ================= EXTENDED TWISTED EDWARDS POINTS =================
// Layout of point at base p: X=+0, Y=+16, Z=+32, T=+48 (64 words)

fn ed_pt_copy(s:ints, dst:int, src:int) -> ints =
  let s0 = efe_copy(s, dst + 0, src + 0) in
  let s1 = efe_copy(s0, dst + 16, src + 16) in
  let s2 = efe_copy(s1, dst + 32, src + 32) in
  efe_copy(s2, dst + 48, src + 48);

fn ed_pt_zero(s:ints, dst:int) -> ints =
  let s0 = efe_zero(s, dst + 0) in
  let s1 = efe_one(s0, dst + 16) in
  let s2 = efe_one(s1, dst + 32) in
  efe_zero(s2, dst + 48);

// Complete unified extended point addition (RFC 8032 §5.1.4): dst = p + q.
// Safe when p == q, dst == p, or dst == q. Uses scratch 2560..2687 (A..H).
fn ed_pt_add(s:ints, dst:int, p:int, q:int) -> ints =
  let s0 = efe_sub(s, 2560, p + 16, p + 0) in          // t_A = Y1 - X1
  let s1 = efe_sub(s0, 2576, q + 16, q + 0) in         // t_B = Y2 - X2
  let s2 = efe_mul(s1, 2560, 2560, 2576) in            // A = (Y1-X1)*(Y2-X2)
  let s3 = efe_add(s2, 2576, p + 16, p + 0) in         // t_B = Y1 + X1
  let s4 = efe_add(s3, 2592, q + 16, q + 0) in         // t_C = Y2 + X2
  let s5 = efe_mul(s4, 2576, 2576, 2592) in            // B = (Y1+X1)*(Y2+X2)
  let s6 = efe_mul(s5, 2592, p + 48, 1216) in          // t_C = T1 * 2d
  let s7 = efe_mul(s6, 2592, 2592, q + 48) in          // C = T1 * 2d * T2
  let s8 = efe_mul(s7, 2608, p + 32, q + 32) in        // t_D = Z1 * Z2
  let s9 = efe_add(s8, 2608, 2608, 2608) in            // D = 2 * Z1 * Z2
  let s10 = efe_sub(s9, 2624, 2576, 2560) in           // E = B - A
  let s11 = efe_sub(s10, 2640, 2608, 2592) in          // F = D - C
  let s12 = efe_add(s11, 2656, 2608, 2592) in          // G = D + C
  let s13 = efe_add(s12, 2672, 2576, 2560) in          // H = B + A
  let s14 = efe_mul(s13, dst + 0, 2624, 2640) in       // X3 = E * F
  let s15 = efe_mul(s14, dst + 16, 2656, 2672) in      // Y3 = G * H
  let s16 = efe_mul(s15, dst + 48, 2624, 2672) in      // T3 = E * H
  efe_mul(s16, dst + 32, 2640, 2656);                  // Z3 = F * G

fn ed_copy_b_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, ints_get(s, src + i, 0) & 255);

fn ed_bit_of(s:ints, base:int, t:int) -> int =
  let b = ints_get(s, base + t / 8, 0) & 255 in
  (b >> (t % 8)) & 1;

fn ed_smul_step(s:ints, i:int) -> ints =
  let bit = ed_bit_of(s, 2700, i) in
  let s0 = bit == 1 ? ed_pt_add(s, 2112, 2112, 2176) : s in
  i == 255 ? s0 : ed_pt_add(s0, 2176, 2176, 2176);

// dst = [scalar_off[0..31]] * base_pt_off
fn ed_scalar_mult(s:ints, dst:int, scalar_off:int, base_pt_off:int) -> ints =
  let s0 = iterate(ed_copy_b_step, 32, s, scalar_off, 2700) in
  let s1 = ed_pt_copy(s0, 2176, base_pt_off) in
  let s2 = ed_pt_zero(s1, 2112) in
  let s3 = iterate(ed_smul_step, 256, s2) in
  ed_pt_copy(s3, dst, 2112);

// Encode extended point at pt_off -> 32 bytes at out_off (uses 1056, 1072, 1088)
fn ed_encode_point(s:ints, out_off:int, pt_off:int) -> ints =
  let s0 = efe_inv(s, 1056, pt_off + 32) in
  let s1 = efe_freeze(efe_mul(s0, 1072, pt_off + 0, 1056), 1072) in
  let s2 = efe_freeze(efe_mul(s1, 1088, pt_off + 16, 1056), 1088) in
  let s3 = iterate(efe_store_bytes_step, 16, s2, out_off, 1088) in
  let x0 = ints_get(s3, 1072, 0) & 1 in
  ints_set(s3, out_off + 31, (ints_get(s3, out_off + 31, 0) & 127) | (x0 * 128));

// Decode 32-byte compressed point at enc_off -> pt_off.
// Sets s[1137] = 1 on success, 0 on invalid encoding / y >= p / not on curve.
fn ed_decode_point_ok(s:ints, pt_off:int, sign:int) -> ints =
  let s0 = efe_freeze(s, 2880) in
  let s1 = efe_is_zero(s0, 2880) in
  let is_z = ints_get(s1, 1137, 0) in
  (is_z == 1 && sign == 1) ? ints_set(s1, 1137, 0) :
  let x0 = ints_get(s1, 2880, 0) & 1 in
  let s2 = x0 != sign ? efe_freeze(efe_neg(s1, 2880, 2880), 2880) : s1 in
  let s3 = efe_copy(s2, pt_off + 0, 2880) in
  let s4 = efe_copy(s3, pt_off + 16, 2800) in
  let s5 = efe_one(s4, pt_off + 32) in
  let s6 = efe_mul(s5, pt_off + 48, 2880, 2800) in
  ints_set(s6, 1137, 1);

fn ed_decode_point_chk_x(s:ints, pt_off:int, sign:int) -> ints =
  // 2880 = candidate x, 2832 = u, 2848 = v
  let s0 = efe_mul(s, 1072, 2880, 2880) in     // x^2
  let s1 = efe_mul(s0, 1072, 1072, 2848) in    // v*x^2
  let s2 = efe_eq(s1, 1072, 2832) in           // v*x^2 == u?
  ints_get(s2, 1137, 0) == 1 ? ed_decode_point_ok(s2, pt_off, sign) :
  let s3 = efe_neg(s2, 1088, 2832) in          // -u
  let s4 = efe_eq(s3, 1072, 1088) in           // v*x^2 == -u?
  ints_get(s4, 1137, 0) == 0 ? ints_set(s4, 1137, 0) :
  let s5 = efe_mul(s4, 2880, 2880, 1232) in    // x = x * sqrt(-1)
  ed_decode_point_ok(s5, pt_off, sign);

fn ed_decode_point(s:ints, pt_off:int, enc_off:int) -> ints =
  let s0 = iterate(ed_copy_b_step, 32, s, enc_off, 2736) in
  let sign = (ints_get(s0, 2736 + 31, 0) >> 7) & 1 in
  let s1 = ints_set(s0, 2736 + 31, ints_get(s0, 2736 + 31, 0) & 127) in
  let s2 = iterate(efe_load_bytes_step, 16, s1, 2800, 2736) in
  // Check canonical y < p
  let s3 = efe_lt(s2, 2800, 1280) in
  ints_get(s3, 1137, 0) == 0 ? ints_set(s3, 1137, 0) :
  let s4 = efe_sq(s3, 2816, 2800) in           // y2
  let s5 = efe_sub(efe_one(s4, 1024), 2832, 2816, 1024) in   // u = y2 - 1
  let s6 = efe_mul(s5, 2848, 2816, 1200) in    // d*y2
  let s7 = efe_add(efe_one(s6, 1024), 2848, 2848, 1024) in   // v = d*y2 + 1
  let s8 = efe_sq(s7, 2864, 2848) in           // v2
  let s9 = efe_mul(s8, 2864, 2864, 2848) in    // v3
  let s10 = efe_mul(s9, 2880, 2832, 2864) in   // u*v3
  let s11 = efe_mul(s10, 1056, 2880, 2864) in  // u*v6
  let s12 = efe_mul(s11, 1056, 1056, 2848) in  // u*v7
  let s13 = efe_pow2523(s12, 1056, 1056) in    // (u*v7)^((p-5)/8)
  let s14 = efe_mul(s13, 2880, 2880, 1056) in  // x = u*v3 * (u*v7)^((p-5)/8)
  ed_decode_point_chk_x(s14, pt_off, sign);

// Check projective equality P == Q without inversion: X1*Z2 == X2*Z1 && Y1*Z2 == Y2*Z1.
// Sets s[1137] = 1 if equal, 0 else.
fn ed_points_equal(s:ints, p:int, q:int) -> ints =
  let s0 = efe_mul(s, 1056, p + 0, q + 32) in
  let s1 = efe_mul(s0, 1072, q + 0, p + 32) in
  let s2 = efe_eq(s1, 1056, 1072) in
  ints_get(s2, 1137, 0) == 0 ? ints_set(s2, 1137, 0) :
  let s3 = efe_mul(s2, 1056, p + 16, q + 32) in
  let s4 = efe_mul(s3, 1072, q + 16, p + 32) in
  efe_eq(s4, 1056, 1072);

// ================= SCALAR ARITHMETIC mod L (32 B LE) =================

fn sc_zero_step(s:ints, i:int, dst:int) -> ints = ints_set(s, dst + i, 0);
fn sc_zero(s:ints, dst:int) -> ints = iterate(sc_zero_step, 32, s, dst);
fn sc_copy(s:ints, dst:int, src:int) -> ints = iterate(ed_copy_b_step, 32, s, src, dst);

// Compare a < b (32 B LE). Sets s[3360] = 1 if a < b, 0 if a >= b.
fn sc_lt_step(s:ints, i:int, a:int, b:int) -> ints =
  let st = ints_get(s, 3360, 2) in
  st != 2 ? s :
  let k = 31 - i in
  let va = ints_get(s, a + k, 0) & 255 in
  let vb = ints_get(s, b + k, 0) & 255 in
  va < vb ? ints_set(s, 3360, 1) :
  va > vb ? ints_set(s, 3360, 0) : s;

fn sc_lt(s:ints, a:int, b:int) -> ints =
  let s0 = iterate(sc_lt_step, 32, ints_set(s, 3360, 2), a, b) in
  ints_get(s0, 3360, 0) == 1 ? ints_set(s0, 3360, 1) : ints_set(s0, 3360, 0);

// Canonical check: S < L
fn sc_is_canonical(s:ints, a:int) -> ints = sc_lt(s, a, 3072);

// dst = dst - L (assumes dst >= L)
fn sc_sub_l_step(s:ints, i:int, dst:int) -> ints =
  let bor = ints_get(s, 3360, 0) in
  let va = ints_get(s, dst + i, 0) & 255 in
  let vl = ints_get(s, 3072 + i, 0) & 255 in
  let diff = va - vl - bor in
  diff < 0 ? ints_set(ints_set(s, dst + i, diff + 256), 3360, 1) :
             ints_set(ints_set(s, dst + i, diff), 3360, 0);

fn sc_sub_l_branch(s:ints, dst:int) -> ints =
  ints_get(s, 3360, 0) == 1 ? s :
  iterate(sc_sub_l_step, 32, ints_set(s, 3360, 0), dst);

fn sc_sub_l_if_ge(s:ints, dst:int) -> ints =
  sc_sub_l_branch(sc_lt(s, dst, 3072), dst);

// dst = (a + b) mod L (assumes a, b < L; since 2L < 2^254, no carry out of byte 31!)
fn sc_add_step(s:ints, i:int, dst:int, a:int, b:int) -> ints =
  let c = ints_get(s, 3360, 0) in
  let v = (ints_get(s, a + i, 0) & 255) + (ints_get(s, b + i, 0) & 255) + c in
  ints_set(ints_set(s, dst + i, v & 255), 3360, v >> 8);

fn sc_add_mod_l(s:ints, dst:int, a:int, b:int) -> ints =
  let s0 = iterate(sc_add_step, 32, ints_set(s, 3360, 0), dst, a, b) in
  sc_sub_l_if_ge(s0, dst);

// Shift 32-byte remainder at 3104 left by 1 bit and inject bit `b`.
fn sc_shl1_step(s:ints, i:int) -> ints =
  let c = ints_get(s, 3360, 0) in
  let v = ((ints_get(s, 3104 + i, 0) & 255) << 1) | c in
  ints_set(ints_set(s, 3104 + i, v & 255), 3360, (v >> 8) & 1);

fn sc_reduce64_step(s:ints, i:int) -> ints =
  let t = 511 - i in
  let b = ed_bit_of(s, 3296, t) in
  let s0 = iterate(sc_shl1_step, 32, ints_set(s, 3360, b)) in
  sc_sub_l_if_ge(s0, 3104);

// Reduce 64-byte LE integer at in64_off mod L -> dst (32 B LE).
fn sc_copy64_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, ints_get(s, src + i, 0) & 255);

fn sc_reduce64(s:ints, dst:int, in64_off:int) -> ints =
  let s0 = iterate(sc_copy64_step, 64, s, in64_off, 3296) in
  let s1 = sc_zero(s0, 3104) in
  let s2 = iterate(sc_reduce64_step, 512, s1) in
  sc_copy(s2, dst, 3104);

fn sc_reduce32(s:ints, dst:int, src:int) -> ints =
  let s0 = sc_zero(s, 3296 + 32) in
  let s1 = sc_copy(s0, 3296, src) in
  sc_reduce64(s1, dst, 3296);

// dst = (a * b) mod L (reduces a, b mod L first; 253-bit double-and-add).
fn sc_mul_step(s:ints, i:int, a:int, b:int) -> ints =
  let t = 252 - i in
  let bit = ed_bit_of(s, a, t) in
  let s0 = sc_add_mod_l(s, 3232, 3232, 3232) in
  bit == 1 ? sc_add_mod_l(s0, 3232, 3232, b) : s0;

fn sc_mul_mod_l(s:ints, dst:int, a:int, b:int) -> ints =
  let s0 = sc_zero(s, 3232) in
  let s1 = iterate(sc_mul_step, 253, s0, a, b) in
  sc_copy(s1, dst, 3232);

// ================= ED25519 PUBLIC API (RFC 8032 §5.1) =================

fn ed_clamp_32(s:ints, dst:int, src:int) -> ints =
  let s0 = sc_copy(s, dst, src) in
  let s1 = ints_set(s0, dst + 0, ints_get(s0, dst + 0, 0) & 248) in
  let s2 = ints_set(s1, dst + 31, (ints_get(s1, dst + 31, 0) & 127) | 64) in
  s2;

// Public key generation: pk = encode([clamp(SHA512(sk)[0..31])] * B)
fn ed25519_pubkey(s:ints, sk_off:int, pk_off:int) -> ints =
  let s0 = ed_init_constants(s) in
  let s1 = ed_sha512(s0, sk_off, 32, 4096) in
  let s2 = ed_clamp_32(s1, 3136, 4096) in
  let s3 = ed_scalar_mult(s2, 2304, 3136, 2048) in
  ed_encode_point(s3, pk_off, 2304);

// Sign: sig[0..63] = R || S (supports msg_len 0..448)
fn ed25519_sign(s:ints, sk_off:int, pk_off:int, msg_off:int, msg_len:int, sig_off:int) -> ints =
  let s0 = ed_init_constants(s) in
  let s1 = ed_sha512(s0, sk_off, 32, 4096) in
  let s2 = ed_clamp_32(s1, 3136, 4096) in
  // Build prefix || M at 4448..
  let s3 = iterate(ed_copy_b_step, 32, s2, 4096 + 32, 4448) in
  let s4 = msg_len == 0 ? s3 : iterate(ed_copy_b_step, msg_len, s3, msg_off, 4448 + 32) in
  let s5 = ed_sha512(s4, 4448, 32 + msg_len, 4320) in
  let s6 = sc_reduce64(s5, 3200, 4320) in                   // r = h_r mod L
  let s7 = ed_scalar_mult(s6, 2304, 3200, 2048) in          // R = [r]B
  let s8 = ed_encode_point(s7, 4192, 2304) in               // enc_R
  // Build R || A || M at 4448..
  let s9 = iterate(ed_copy_b_step, 32, s8, 4192, 4448) in
  let s10 = iterate(ed_copy_b_step, 32, s9, pk_off, 4448 + 32) in
  let s11 = msg_len == 0 ? s10 : iterate(ed_copy_b_step, msg_len, s10, msg_off, 4448 + 64) in
  let s12 = ed_sha512(s11, 4448, 64 + msg_len, 4256) in
  let s13 = sc_reduce64(s12, 3168, 4256) in                 // k = h_k mod L
  let s14 = sc_mul_mod_l(sc_reduce32(s13, 3136, 3136), 3264, 3168, 3136) in // k * a mod L
  let s15 = sc_add_mod_l(s14, 4224, 3200, 3264) in          // S = (r + k*a) mod L
  let s16 = iterate(ed_copy_b_step, 32, s15, 4192, sig_off) in
  iterate(ed_copy_b_step, 32, s16, 4224, sig_off + 32);

// Verify (RFC 8032 §5.1.7, fail-closed canonical S < L):
// Writes 1 to s[res_off] if valid, 0 if invalid.
fn ed25519_verify(s:ints, pk_off:int, msg_off:int, msg_len:int, sig_off:int, res_off:int) -> ints =
  let s0 = ed_init_constants(s) in
  // Check canonical S < L first (fail-closed)
  let s1 = sc_is_canonical(s0, sig_off + 32) in
  ints_get(s1, 3360, 0) == 0 ? ints_set(s1, res_off, 0) :
  // Decode A (public key)
  let s2 = ed_decode_point(s1, 2304, pk_off) in
  ints_get(s2, 1137, 0) == 0 ? ints_set(s2, res_off, 0) :
  // Decode R (first 32 B of sig)
  let s3 = ed_decode_point(s2, 2368, sig_off) in
  ints_get(s3, 1137, 0) == 0 ? ints_set(s3, res_off, 0) :
  // Compute k = SHA-512(R || A || M) mod L
  let s4 = iterate(ed_copy_b_step, 32, s3, sig_off, 4448) in
  let s5 = iterate(ed_copy_b_step, 32, s4, pk_off, 4448 + 32) in
  let s6 = msg_len == 0 ? s5 : iterate(ed_copy_b_step, msg_len, s5, msg_off, 4448 + 64) in
  let s7 = ed_sha512(s6, 4448, 64 + msg_len, 4256) in
  let s8 = sc_reduce64(s7, 3168, 4256) in
  // Compute LHS = [S]B at 2432
  let s9 = ed_scalar_mult(s8, 2432, sig_off + 32, 2048) in
  // Compute RHS = R + [k]A at 2368
  let s10 = ed_scalar_mult(s9, 2304, 3168, 2304) in
  let s11 = ed_pt_add(s10, 2368, 2368, 2304) in
  let s12 = ed_points_equal(s11, 2432, 2368) in
  ints_set(s12, res_off, ints_get(s12, 1137, 0) == 1 ? 1 : 0);
