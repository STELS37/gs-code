// Binary STL 3D mesh format strict Pure-GS zero-libc verifier gate
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Format (little-endian):
//   0..79:   80-byte header (reject starting with ASCII "solid " = 115,111,108,105,100,32)
//   80..83:  LE32 num_triangles (1 <= n <= 32, high byte < 128 anti-overflow)
//   Exact size: 84 + num_triangles * 50 == buf_len
//   Each 50-byte triangle at off = 84 + i * 50:
//     12 IEEE-754 LE32 floats (normal + v1 + v2 + v3): exp != 0xFF (reject NaN/Inf)
//     attr_byte_count LE16 at off + 48: must equal 0
//
// Memory layout in s:ints (8192 ints):
//   [0..1999]    working STL buffer (supports up to 32 triangles = 1684 bytes)
//   [7936..7943] summary tuple:
//                (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

fn le32_hi_ok(s:ints, off:int) -> int =
  ((b_at(s, off + 3) >= 0) && (b_at(s, off + 3) < 128)) ? 1 : 0;

fn le32_pos(s:ints, off:int) -> int =
  b_at(s, off)
  + (b_at(s, off + 1) * 256)
  + (b_at(s, off + 2) * 65536)
  + (b_at(s, off + 3) * 16777216);

// Reject ASCII "solid " prefix (ambiguous ASCII vs Binary STL)
fn is_solid_prefix(s:ints) -> int =
  ((b_at(s, 0) == 115) && (b_at(s, 1) == 111) && (b_at(s, 2) == 108) &&
   (b_at(s, 3) == 105) && (b_at(s, 4) == 100) && (b_at(s, 5) == 32)) ? 1 : 0;

// IEEE-754 binary32 exponent from LE bytes at foff:
//   b2 bit 7 is exp[0]; b3 bits 6..0 are exp[7..1]
// Finite iff exp != 255 (rejects +Inf, -Inf, +NaN, -NaN, sNaN)
fn f32_finite(s:ints, foff:int) -> int =
  ((((b_at(s, foff + 3) & 127) * 2) + ((b_at(s, foff + 2) >> 7) & 1)) != 255) ? 1 : 0;

fn check_tri_f_group_a(s:ints, off:int) -> int =
  ((f32_finite(s, off + 0) == 1) &&
   (f32_finite(s, off + 4) == 1) &&
   (f32_finite(s, off + 8) == 1) &&
   (f32_finite(s, off + 12) == 1) &&
   (f32_finite(s, off + 16) == 1) &&
   (f32_finite(s, off + 20) == 1)) ? 1 : 0;

fn check_tri_f_group_b(s:ints, off:int) -> int =
  ((f32_finite(s, off + 24) == 1) &&
   (f32_finite(s, off + 28) == 1) &&
   (f32_finite(s, off + 32) == 1) &&
   (f32_finite(s, off + 36) == 1) &&
   (f32_finite(s, off + 40) == 1) &&
   (f32_finite(s, off + 44) == 1)) ? 1 : 0;

fn check_tri_at(s:ints, idx:int, ntri:int) -> int =
  (idx >= ntri) ? 1 :
  (((check_tri_f_group_a(s, 84 + (idx * 50)) == 1) &&
    (check_tri_f_group_b(s, 84 + (idx * 50)) == 1) &&
    (b_at(s, 84 + (idx * 50) + 48) == 0) &&
    (b_at(s, 84 + (idx * 50) + 49) == 0)) ? 1 : 0);

fn check_tris_0_7(s:ints, ntri:int) -> int =
  ((check_tri_at(s, 0, ntri) == 1) && (check_tri_at(s, 1, ntri) == 1) &&
   (check_tri_at(s, 2, ntri) == 1) && (check_tri_at(s, 3, ntri) == 1) &&
   (check_tri_at(s, 4, ntri) == 1) && (check_tri_at(s, 5, ntri) == 1) &&
   (check_tri_at(s, 6, ntri) == 1) && (check_tri_at(s, 7, ntri) == 1)) ? 1 : 0;

fn check_tris_8_15(s:ints, ntri:int) -> int =
  ((check_tri_at(s, 8, ntri) == 1) && (check_tri_at(s, 9, ntri) == 1) &&
   (check_tri_at(s, 10, ntri) == 1) && (check_tri_at(s, 11, ntri) == 1) &&
   (check_tri_at(s, 12, ntri) == 1) && (check_tri_at(s, 13, ntri) == 1) &&
   (check_tri_at(s, 14, ntri) == 1) && (check_tri_at(s, 15, ntri) == 1)) ? 1 : 0;

fn check_tris_16_23(s:ints, ntri:int) -> int =
  ((check_tri_at(s, 16, ntri) == 1) && (check_tri_at(s, 17, ntri) == 1) &&
   (check_tri_at(s, 18, ntri) == 1) && (check_tri_at(s, 19, ntri) == 1) &&
   (check_tri_at(s, 20, ntri) == 1) && (check_tri_at(s, 21, ntri) == 1) &&
   (check_tri_at(s, 22, ntri) == 1) && (check_tri_at(s, 23, ntri) == 1)) ? 1 : 0;

fn check_tris_24_31(s:ints, ntri:int) -> int =
  ((check_tri_at(s, 24, ntri) == 1) && (check_tri_at(s, 25, ntri) == 1) &&
   (check_tri_at(s, 26, ntri) == 1) && (check_tri_at(s, 27, ntri) == 1) &&
   (check_tri_at(s, 28, ntri) == 1) && (check_tri_at(s, 29, ntri) == 1) &&
   (check_tri_at(s, 30, ntri) == 1) && (check_tri_at(s, 31, ntri) == 1)) ? 1 : 0;

fn check_all_tris(s:ints, ntri:int) -> int =
  ((check_tris_0_7(s, ntri) == 1) &&
   (check_tris_8_15(s, ntri) == 1) &&
   (check_tris_16_23(s, ntri) == 1) &&
   (check_tris_24_31(s, ntri) == 1)) ? 1 : 0;

fn validate_stl_inner(s:ints, buf_len:int, ntri:int) -> int =
  ((ntri >= 1) && (ntri <= 32) && ((84 + (ntri * 50)) == buf_len)) ?
  check_all_tris(s, ntri) : 0;

fn validate_stl_bin(s:ints, buf_len:int) -> int =
  (buf_len < 84) ? 0 :
  ((is_solid_prefix(s) == 1) ? 0 :
  ((le32_hi_ok(s, 80) == 0) ? 0 :
  validate_stl_inner(s, buf_len, le32_pos(s, 80))));

fn set_le32(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, off, b0),
        off + 1, b1
      ),
      off + 2, b2
    ),
    off + 3, b3
  );

// Reset header prefix [0..5], num_triangles [80..83], and triangle 0..1 attr bytes
// Also reset mutated float offsets in tests to known finite value 0.0 (0,0,0,0)
fn clear_tri_f(s:ints, off:int) -> ints =
  set_le32(
    set_le32(
      set_le32(
        set_le32(
          set_le32(
            set_le32(
              set_le32(
                set_le32(
                  set_le32(
                    set_le32(
                      set_le32(
                        set_le32(s, off + 0, 0, 0, 0, 0),
                        off + 4, 0, 0, 0, 0
                      ),
                      off + 8, 0, 0, 0, 0
                    ),
                    off + 12, 0, 0, 0, 0
                  ),
                  off + 16, 0, 0, 0, 0
                ),
                off + 20, 0, 0, 0, 0
              ),
              off + 24, 0, 0, 0, 0
            ),
            off + 28, 0, 0, 0, 0
          ),
          off + 32, 0, 0, 0, 0
        ),
        off + 36, 0, 0, 0, 0
      ),
      off + 40, 0, 0, 0, 0
    ),
    off + 44, 0, 0, 0, 0
  );

fn clear_tri_attr(s:ints, off:int) -> ints =
  ints_set(ints_set(s, off + 48, 0), off + 49, 0);

// Clean valid 1-triangle Binary STL with header "MESH\0\0" and float 1.0 (0,0,128,63)
fn seed_valid_1(s:ints) -> ints =
  set_le32(
    clear_tri_attr(
      clear_tri_attr(
        clear_tri_f(
          clear_tri_f(
            set_le32(
              set_le32(
                ints_set(ints_set(s, 4, 0), 5, 0),
                0, 77, 69, 83, 72
              ),
              80, 1, 0, 0, 0
            ),
            84
          ),
          134
        ),
        84
      ),
      134
    ),
    84 + 8, 0, 0, 128, 63
  );

fn seed_valid_2(s:ints) -> ints =
  set_le32(seed_valid_1(s), 80, 2, 0, 0, 0);

fn seed_solid(s:ints) -> ints =
  ints_set(
    ints_set(
      set_le32(seed_valid_1(s), 0, 115, 111, 108, 105),
      4, 100
    ),
    5, 32
  );

fn __l_rec_upd(s:ints, id:int, ok:int, got:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(s, 8000 + id, ok),
            7937, ints_get(s, 7937, 0) + 1
          ),
          7938, ints_get(s, 7938, 0) + ok
        ),
        7939, ints_get(s, 7939, 0) + (1 - ok)
      ),
      7940, id
    ),
    7941, got
  );

fn rec_case(s:ints, id:int, got:int, exp:int) -> ints =
  __l_rec_upd(s, id, (got == exp) ? 1 : 0, got);

fn __l_run_one(s:ints, id:int, buf_len:int, exp:int) -> ints =
  rec_case(s, id, validate_stl_bin(s, buf_len), exp);

// Batch 1: valid baselines, truncation, trailing garbage (tests 0..9)
fn t00(s:ints) -> ints = __l_run_one(seed_valid_1(s), 0, 134, 1);
fn t01(s:ints) -> ints = __l_run_one(seed_valid_2(s), 1, 184, 1);
fn t02(s:ints) -> ints = __l_run_one(set_le32(seed_valid_1(s), 80, 32, 0, 0, 0), 2, 1684, 1);
fn t03(s:ints) -> ints = __l_run_one(seed_valid_1(s), 3, 0, 0);
fn t04(s:ints) -> ints = __l_run_one(seed_valid_1(s), 4, 83, 0);
fn t05(s:ints) -> ints = __l_run_one(seed_valid_1(s), 5, 84, 0);
fn t06(s:ints) -> ints = __l_run_one(seed_valid_1(s), 6, 133, 0);
fn t07(s:ints) -> ints = __l_run_one(seed_valid_1(s), 7, 135, 0);
fn t08(s:ints) -> ints = __l_run_one(seed_valid_2(s), 8, 183, 0);
fn t09(s:ints) -> ints = __l_run_one(seed_valid_2(s), 9, 185, 0);

// Batch 2: "solid " prefix rejection & near-miss headers (tests 10..17)
fn t10(s:ints) -> ints = __l_run_one(seed_solid(s), 10, 134, 0);
fn t11(s:ints) -> ints = __l_run_one(ints_set(seed_solid(s), 5, 88), 11, 134, 1);
fn t12(s:ints) -> ints = __l_run_one(ints_set(seed_solid(s), 0, 83), 12, 134, 1);
fn t13(s:ints) -> ints = __l_run_one(ints_set(seed_solid(s), 4, 68), 13, 134, 1);
fn t14(s:ints) -> ints = __l_run_one(set_le32(seed_valid_1(s), 0, 0, 0, 0, 0), 14, 134, 1);
fn t15(s:ints) -> ints = __l_run_one(seed_solid(s), 15, 83, 0);
fn t16(s:ints) -> ints = __l_run_one(set_le32(seed_valid_1(s), 0, 115, 111, 108, 105), 16, 134, 1);
fn t17(s:ints) -> ints = __l_run_one(ints_set(set_le32(seed_valid_1(s), 0, 115, 111, 108, 105), 4, 100), 17, 134, 1);

// Batch 3: num_triangles anti-bomb & anti-overflow (tests 18..25)
fn t18(s:ints) -> ints = __l_run_one(set_le32(seed_valid_1(s), 80, 0, 0, 0, 0), 18, 84, 0);
fn t19(s:ints) -> ints = __l_run_one(set_le32(seed_valid_1(s), 80, 33, 0, 0, 0), 19, 1734, 0);
fn t20(s:ints) -> ints = __l_run_one(set_le32(seed_valid_1(s), 80, 255, 255, 255, 127), 20, 134, 0);
fn t21(s:ints) -> ints = __l_run_one(set_le32(seed_valid_1(s), 80, 1, 0, 0, 128), 21, 134, 0);
fn t22(s:ints) -> ints = __l_run_one(set_le32(seed_valid_1(s), 80, 0, 1, 0, 0), 22, 12884, 0);
fn t23(s:ints) -> ints = __l_run_one(set_le32(seed_valid_1(s), 80, 16, 0, 0, 0), 23, 884, 1);
fn t24(s:ints) -> ints = __l_run_one(set_le32(seed_valid_1(s), 80, 32, 0, 0, 0), 24, 1685, 0);
fn t25(s:ints) -> ints = __l_run_one(set_le32(seed_valid_1(s), 80, 32, 0, 0, 0), 25, 1683, 0);

// Batch 4: IEEE-754 float32 finite checks - normal coords (tests 26..33)
// +Inf = (0,0,128,127), -Inf = (0,0,128,255), +qNaN = (0,0,192,127), -qNaN = (0,0,192,255)
// sNaN = (1,0,128,127), max finite = (255,255,127,127), -1.0 = (0,0,128,191), subnormal = (1,0,0,0)
fn t26(s:ints) -> ints = __l_run_one(set_le32(seed_valid_1(s), 84, 0, 0, 128, 127), 26, 134, 0);
fn t27(s:ints) -> ints = __l_run_one(set_le32(seed_valid_1(s), 84, 0, 0, 128, 255), 27, 134, 0);
fn t28(s:ints) -> ints = __l_run_one(set_le32(seed_valid_1(s), 88, 0, 0, 192, 127), 28, 134, 0);
fn t29(s:ints) -> ints = __l_run_one(set_le32(seed_valid_1(s), 92, 0, 0, 192, 255), 29, 134, 0);
fn t30(s:ints) -> ints = __l_run_one(set_le32(seed_valid_1(s), 84, 1, 0, 128, 127), 30, 134, 0);
fn t31(s:ints) -> ints = __l_run_one(set_le32(seed_valid_1(s), 84, 255, 255, 127, 127), 31, 134, 1);
fn t32(s:ints) -> ints = __l_run_one(set_le32(seed_valid_1(s), 88, 0, 0, 128, 191), 32, 134, 1);
fn t33(s:ints) -> ints = __l_run_one(set_le32(seed_valid_1(s), 92, 1, 0, 0, 0), 33, 134, 1);

// Batch 5: IEEE-754 float32 finite checks - vertices & triangle 1 (tests 34..41)
fn t34(s:ints) -> ints = __l_run_one(set_le32(seed_valid_1(s), 96, 0, 0, 128, 127), 34, 134, 0);
fn t35(s:ints) -> ints = __l_run_one(set_le32(seed_valid_1(s), 108, 0, 0, 192, 127), 35, 134, 0);
fn t36(s:ints) -> ints = __l_run_one(set_le32(seed_valid_1(s), 120, 0, 0, 128, 255), 36, 134, 0);
fn t37(s:ints) -> ints = __l_run_one(set_le32(seed_valid_1(s), 128, 1, 0, 128, 255), 37, 134, 0);
fn t38(s:ints) -> ints = __l_run_one(set_le32(seed_valid_2(s), 134, 0, 0, 128, 127), 38, 184, 0);
fn t39(s:ints) -> ints = __l_run_one(set_le32(seed_valid_2(s), 178, 0, 0, 192, 127), 39, 184, 0);
fn t40(s:ints) -> ints = __l_run_one(set_le32(seed_valid_1(s), 128, 255, 255, 127, 255), 40, 134, 1);
fn t41(s:ints) -> ints = __l_run_one(set_le32(seed_valid_1(s), 128, 0, 0, 0, 128), 41, 134, 1);

// Batch 6: attr_byte_count strict zero checks + triangle 2 boundary (tests 42..47)
fn t42(s:ints) -> ints = __l_run_one(ints_set(seed_valid_1(s), 132, 1), 42, 134, 0);
fn t43(s:ints) -> ints = __l_run_one(ints_set(seed_valid_1(s), 133, 1), 43, 134, 0);
fn t44(s:ints) -> ints = __l_run_one(ints_set(seed_valid_2(s), 182, 255), 44, 184, 0);
fn t45(s:ints) -> ints = __l_run_one(ints_set(seed_valid_2(s), 183, 128), 45, 184, 0);
fn t46(s:ints) -> ints = __l_run_one(set_le32(seed_valid_1(s), 100, 0, 0, 128, 63), 46, 134, 1);
fn t47(s:ints) -> ints = __l_run_one(set_le32(seed_valid_1(s), 104, 0, 0, 128, 127), 47, 134, 0);

fn run_b1(s:ints) -> ints = t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))));
fn run_b2(s:ints) -> ints = t17(t16(t15(t14(t13(t12(t11(t10(s))))))));
fn run_b3(s:ints) -> ints = t25(t24(t23(t22(t21(t20(t19(t18(s))))))));
fn run_b4(s:ints) -> ints = t33(t32(t31(t30(t29(t28(t27(t26(s))))))));
fn run_b5(s:ints) -> ints = t41(t40(t39(t38(t37(t36(t35(t34(s))))))));
fn run_b6(s:ints) -> ints = t47(t46(t45(t44(t43(t42(s))))));

// Summary tag: magic_tag = 0x53544C42 ("STLB" = 1398033474), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(
    ints_set(
      ints_set(s, 7936, 0),
      7942, 1398033474
    ),
    7943, (ints_get(s, 7939, 0) == 0) ? 1 : 0
  );

fn init_summary(s:ints) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, 7936, 0),
        7937, 0
      ),
      7938, 0
    ),
    7939, 0
  );

fn main(s:ints) -> ints =
  finalize_summary(
    run_b6(
      run_b5(
        run_b4(
          run_b3(
            run_b2(
              run_b1(
                init_summary(s)
              )
            )
          )
        )
      )
    )
  );
