import "std/arena.gs"
import "std/codec_json.gs"

/// Stage a bounded JSON object as little-endian byte words and call the public i64 getter.
effect(mmap) fn jint_gate_value(p:int, a:int, b:int, c:int, d:int, n:int) -> int =
  let _a = k_put_u64_le(p, 0, a) in
  let _b = k_put_u64_le(p, 8, b) in
  let _c = k_put_u64_le(p, 16, c) in
  let _d = k_put_u64_le(p, 24, d) in
  let _k = k_put_u64_le(p, 32, 110) in
  let sl = slice_make(p + 40 + ((_a + _b + _c + _d + _k) & 0), p, n) in
  json_get_i64(sl, p + 32, p + 64);

/// Sign consumes one byte of the supplied length; bytes outside a slice are ignored.
effect(mmap) fn jint_gate_bounds(p:int) -> int =
  let _input = k_put_u64_le(p + 128, 0, 14125) in
  let src = p + 128 + (_input & 0) in
  let scr = p + 64 in
  let a = std_jint_parse_i64(src, 0, 1, scr) in
  (a != 0 || k_get_u32_le(scr, 8 + (a & 0)) != 0) ? 17 :
  let b = std_jint_parse_i64(src, 0, 2, scr) in
  (b != (0 - 7) || k_get_u32_le(scr, 8 + (b & 0)) != 1) ? 18 :
  let c = std_jint_parse_i64(0, 0, 0, scr) in
  (c != 0 || k_get_u32_le(scr, 8 + (c & 0)) != 0) ? 19 : 0;

/// Return the number of the first failed range/compatibility case, zero if all pass.
effect(mmap, exit) fn main() -> int =
  let p = sys_mmap_rw(4096) in
  sys_exit(p <= 0 ? 99 :
    // 1: {"n":9223372036854775807} (max)
    let v1 = jint_gate_value(p, 3617016372580459131, 4050481196960265011, 3976740272178934837, 125, 25) in
    (v1 != (9223372036854775807) || k_get_u32_le(p + 64, 28 + (v1 & 0)) != 1) ? 1 :
    // 2: {"n":-9223372036854775808} (min)
    let v2 = jint_gate_value(p, 3618973503277900411, 3905518294092952370, 3474585623781979448, 32056, 26) in
    (v2 != ((0 - 9223372036854775807) - 1) || k_get_u32_le(p + 64, 28 + (v2 & 0)) != 1) ? 2 :
    // 3: {"n":9223372036854775808} (positive overflow)
    let v3 = jint_gate_value(p, 3617016372580459131, 4050481196960265011, 4048797866216862773, 125, 25) in
    (v3 != (0) || k_get_u32_le(p + 64, 28 + (v3 & 0)) != 0) ? 3 :
    // 4: {"n":-9223372036854775809} (negative overflow)
    let v4 = jint_gate_value(p, 3618973503277900411, 3905518294092952370, 3474585623781979448, 32057, 26) in
    (v4 != (0) || k_get_u32_le(p + 64, 28 + (v4 & 0)) != 0) ? 4 :
    // 5: {"n":18446744073709551616} (long overflow)
    let v5 = jint_gate_value(p, 3762811614423556731, 3690471420425877044, 3546075861196812343, 32054, 26) in
    (v5 != (0) || k_get_u32_le(p + 64, 28 + (v5 & 0)) != 0) ? 5 :
    // 6: {"n":0} (zero)
    let v6 = jint_gate_value(p, 35237398332711547, 0, 0, 0, 7) in
    (v6 != (0) || k_get_u32_le(p + 64, 28 + (v6 & 0)) != 1) ? 6 :
    // 7: {"n":-0} (negative zero)
    let v7 = jint_gate_value(p, 9020759781332099707, 0, 0, 0, 8) in
    (v7 != (0) || k_get_u32_le(p + 64, 28 + (v7 & 0)) != 1) ? 7 :
    // 8: {"n": -42} (negative)
    let v8 = jint_gate_value(p, 3759696697982067323, 32050, 0, 0, 10) in
    (v8 != (0 - 42) || k_get_u32_le(p + 64, 28 + (v8 & 0)) != 1) ? 8 :
    // 9: {"n":9223372036854775806} (positive adjacent)
    let v9 = jint_gate_value(p, 3617016372580459131, 4050481196960265011, 3904682678141006901, 125, 25) in
    (v9 != (9223372036854775806) || k_get_u32_le(p + 64, 28 + (v9 & 0)) != 1) ? 9 :
    // 10: {"n":-9223372036854775807} (negative adjacent)
    let v10 = jint_gate_value(p, 3618973503277900411, 3905518294092952370, 3474585623781979448, 32055, 26) in
    (v10 != (0 - 9223372036854775807) || k_get_u32_le(p + 64, 28 + (v10 & 0)) != 1) ? 10 :
    // 11: {"n":12.5} (decimal prefix)
    let v11 = jint_gate_value(p, 3328777200335725179, 32053, 0, 0, 10) in
    (v11 != (12) || k_get_u32_le(p + 64, 28 + (v11 & 0)) != 1) ? 11 :
    // 12: {"n":19e3} (exponent prefix)
    let v12 = jint_gate_value(p, 7293915197258736251, 32051, 0, 0, 10) in
    (v12 != (19) || k_get_u32_le(p + 64, 28 + (v12 & 0)) != 1) ? 12 :
    // 13: {"x":5} (missing)
    let v13 = jint_gate_value(p, 35242895891505787, 0, 0, 0, 7) in
    (v13 != (0) || k_get_u32_le(p + 64, 28 + (v13 & 0)) != 0) ? 13 :
    // 14: {"n":"9"} (non numeric)
    let v14 = jint_gate_value(p, 2466039904043147899, 125, 0, 0, 9) in
    (v14 != (0) || k_get_u32_le(p + 64, 28 + (v14 & 0)) != 0) ? 14 :
    // 15: {"n":-18446744073709551616} (large negative overflow)
    let v15 = jint_gate_value(p, 4049067267691782779, 3976735869837390900, 3904960854615930675, 8205873, 27) in
    (v15 != (0) || k_get_u32_le(p + 64, 28 + (v15 & 0)) != 0) ? 15 :
    // 16: {"n":-} (no digits)
    let v16 = jint_gate_value(p, 35234099797828219, 0, 0, 0, 7) in
    (v16 != (0) || k_get_u32_le(p + 64, 28 + (v16 & 0)) != 0) ? 16 :
    jint_gate_bounds(p));
