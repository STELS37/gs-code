// id Software Quake 1 Sprite (.spr) 36-byte LE Header & Frame Descriptor Verifier
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Header layout (36 bytes, little-endian):
//   0..3:   ASCII magic "IDSP" (73, 68, 83, 80)
//   4..7:   LE32 version         (== 1, b3 < 128)
//   8..11:  LE32 type            (0..4, b3 < 128)
//   12..15: LE32 bounding_radius (float32)
//   16..19: LE32 width           (1..4096, b3 < 128)
//   20..23: LE32 height          (1..4096, b3 < 128)
//   24..27: LE32 numframes       (1..256, b3 < 128)
//   28..31: LE32 beamlength      (float32)
//   32..35: LE32 synctype        (0 or 1, b3 < 128)
//
// Single frame descriptor at pos (ftype == 0):
//   pos+0..3:   LE32 ftype       (== 0, b3 < 128)
//   pos+4..7:   LE32 origin_x
//   pos+8..11:  LE32 origin_y
//   pos+12..15: LE32 f_width     (1..width, b3 < 128)
//   pos+16..19: LE32 f_height    (1..height, b3 < 128)
//   pos+20..:   f_width * f_height pixel bytes (fit in buf_len)
//
// Memory layout in s:ints (8192 ints):
//   [0..511]     working SPR buffer
//   [7900..7902] frame walk scratch (pos, ok, rem)
//   [7936..7943] summary tuple:
//                (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

fn le32_hi_ok(s:ints, off:int) -> int =
  ((b_at(s, off + 3) >= 0) && (b_at(s, off + 3) < 128)) ? 1 : 0;

fn le32_pos(s:ints, off:int) -> int =
  b_at(s, off) +
  (b_at(s, off + 1) * 256) +
  (b_at(s, off + 2) * 65536) +
  (b_at(s, off + 3) * 16777216);

fn in_range(v:int, lo:int, hi:int) -> int =
  (v >= lo) ? ((v <= hi) ? 1 : 0) : 0;

fn check_magic(s:ints) -> int =
  (b_at(s, 0) != 73) ? 0 :
  ((b_at(s, 1) != 68) ? 0 :
  ((b_at(s, 2) != 83) ? 0 :
  ((b_at(s, 3) != 80) ? 0 : 1)));

fn check_hdr_fields(s:ints) -> int =
  (le32_hi_ok(s, 4) == 0) ? 0 :
  ((le32_pos(s, 4) != 1) ? 0 :
  ((le32_hi_ok(s, 8) == 0) ? 0 :
  ((in_range(le32_pos(s, 8), 0, 4) == 0) ? 0 :
  ((le32_hi_ok(s, 16) == 0) ? 0 :
  ((in_range(le32_pos(s, 16), 1, 4096) == 0) ? 0 :
  ((le32_hi_ok(s, 20) == 0) ? 0 :
  ((in_range(le32_pos(s, 20), 1, 4096) == 0) ? 0 :
  ((le32_hi_ok(s, 24) == 0) ? 0 :
  ((in_range(le32_pos(s, 24), 1, 256) == 0) ? 0 :
  ((le32_hi_ok(s, 32) == 0) ? 0 :
   in_range(le32_pos(s, 32), 0, 1)))))))))));

fn check_frame_dims(fw:int, fh:int, max_w:int, max_h:int, pos:int, buf_len:int) -> int =
  (in_range(fw, 1, max_w) == 0) ? 0 :
  ((in_range(fh, 1, max_h) == 0) ? 0 :
   (((fw * fh) <= (buf_len - (pos + 20))) ? 1 : 0));

fn frame_valid_at(s:ints, pos:int, max_w:int, max_h:int, buf_len:int) -> int =
  ((pos + 20) > buf_len) ? 0 :
  ((le32_hi_ok(s, pos) == 0) ? 0 :
  ((le32_pos(s, pos) != 0) ? 0 :
  ((le32_hi_ok(s, pos + 12) == 0) ? 0 :
  ((le32_hi_ok(s, pos + 16) == 0) ? 0 :
   check_frame_dims(le32_pos(s, pos + 12), le32_pos(s, pos + 16), max_w, max_h, pos, buf_len)))));

fn frame_next_pos(s:ints, pos:int) -> int =
  pos + 20 + (le32_pos(s, pos + 12) * le32_pos(s, pos + 16));

fn __l_set_walk(s:ints, pos:int, ok:int, rem:int) -> ints =
  ints_set(ints_set(ints_set(s, 7900, pos), 7901, ok), 7902, rem);

fn __l_step_eval(s:ints, pos:int, ok:int, rem:int, max_w:int, max_h:int, buf_len:int) -> ints =
  (ok == 0) ? s :
  ((rem <= 0) ? s :
   ((frame_valid_at(s, pos, max_w, max_h, buf_len) == 0) ?
     __l_set_walk(s, pos, 0, rem - 1) :
     __l_set_walk(s, frame_next_pos(s, pos), 1, rem - 1)));

fn __l_step_frame(s:ints, max_w:int, max_h:int, buf_len:int) -> ints =
  __l_step_eval(
    s,
    ints_get(s, 7900, 0),
    ints_get(s, 7901, 0),
    ints_get(s, 7902, 0),
    max_w,
    max_h,
    buf_len
  );

fn __l_step4(s:ints, max_w:int, max_h:int, buf_len:int) -> ints =
  __l_step_frame(
    __l_step_frame(
      __l_step_frame(
        __l_step_frame(s, max_w, max_h, buf_len),
        max_w, max_h, buf_len),
      max_w, max_h, buf_len),
    max_w, max_h, buf_len);

fn __l_step16(s:ints, max_w:int, max_h:int, buf_len:int) -> ints =
  __l_step4(
    __l_step4(
      __l_step4(
        __l_step4(s, max_w, max_h, buf_len),
        max_w, max_h, buf_len),
      max_w, max_h, buf_len),
    max_w, max_h, buf_len);

fn __l_validate_walk(s:ints, buf_len:int, max_w:int, max_h:int, nf:int) -> ints =
  ((nf * 21) > (buf_len - 36)) ?
    __l_set_walk(s, 36, 0, 0) :
    __l_step16(__l_set_walk(s, 36, 1, nf), max_w, max_h, buf_len);

fn __l_validate_spr_state(s:ints, buf_len:int) -> ints =
  (buf_len < 36) ? __l_set_walk(s, 0, 0, 0) :
  ((check_magic(s) == 0) ? __l_set_walk(s, 0, 0, 0) :
  ((check_hdr_fields(s) == 0) ? __l_set_walk(s, 0, 0, 0) :
   __l_validate_walk(s, buf_len, le32_pos(s, 16), le32_pos(s, 20), le32_pos(s, 24))));

fn __l_put_u32_le(s:ints, off:int, v:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, off, v % 256),
        off + 1, (v / 256) % 256
      ),
      off + 2, (v / 65536) % 256
    ),
    off + 3, (v / 16777216) % 256
  );

fn __l_zero_hdr(s:ints) -> ints =
  __l_put_u32_le(
    __l_put_u32_le(
      __l_put_u32_le(
        __l_put_u32_le(
          __l_put_u32_le(
            __l_put_u32_le(
              __l_put_u32_le(
                __l_put_u32_le(
                  __l_put_u32_le(
                    __l_put_u32_le(
                      __l_put_u32_le(
                        __l_put_u32_le(
                          __l_put_u32_le(
                            __l_put_u32_le(s, 0, 0),
                            4, 0),
                          8, 0),
                        12, 0),
                      16, 0),
                    20, 0),
                  24, 0),
                28, 0),
              32, 0),
            36, 0),
          40, 0),
        44, 0),
      48, 0),
    52, 0);

fn add_frame(s:ints, pos:int, ftype:int, fw:int, fh:int) -> ints =
  __l_put_u32_le(
    __l_put_u32_le(
      __l_put_u32_le(
        __l_put_u32_le(
          __l_put_u32_le(s, pos, ftype),
          pos + 4, 0),
        pos + 8, 0),
      pos + 12, fw),
    pos + 16, fh);

fn seed_spr(s:ints, w:int, h:int, nf:int, typ:int, sync:int) -> ints =
  __l_put_u32_le(
    __l_put_u32_le(
      __l_put_u32_le(
        __l_put_u32_le(
          __l_put_u32_le(
            __l_put_u32_le(
              __l_put_u32_le(
                ints_set(
                  ints_set(
                    ints_set(
                      ints_set(__l_zero_hdr(s), 0, 73),
                      1, 68),
                    2, 83),
                  3, 80),
                4, 1),
              8, typ),
            16, w),
          20, h),
        24, nf),
      32, sync),
    36, 0);

// Default valid 1-frame 8x4 sprite (header 36 + frame hdr 20 + 32 pixels = 88 bytes)
fn seed_valid(s:ints) -> ints =
  add_frame(seed_spr(s, 8, 4, 1, 0, 0), 36, 0, 8, 4);

fn seed_two(s:ints) -> ints =
  add_frame(
    add_frame(seed_spr(s, 8, 4, 2, 2, 1), 36, 0, 4, 4),
    72, 0, 8, 2);

fn __l_write_res(s:ints, idx:int, ok:int, tot:int, pas:int, fal:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(s, 8000 + idx, ok),
            7937, tot
          ),
          7938, pas
        ),
        7939, fal
      ),
      7940, idx
    ),
    7941, ok
  );

fn __l_record_res(s:ints, idx:int, ok:int) -> ints =
  __l_write_res(
    s,
    idx,
    ok,
    ints_get(s, 7937, 0) + 1,
    ints_get(s, 7938, 0) + ok,
    ints_get(s, 7939, 0) + (1 - ok)
  );

fn __l_check_walk_res(s:ints, idx:int, exp:int) -> ints =
  __l_record_res(s, idx, (ints_get(s, 7901, 0) == exp) ? 1 : 0);

fn __l_run_one(s:ints, idx:int, buf_len:int, exp:int) -> ints =
  __l_check_walk_res(__l_validate_spr_state(s, buf_len), idx, exp);

// Batch 1: valid headers, types, synctype, multi-frame (tests 0..9)
fn t00(s:ints) -> ints = __l_run_one(seed_valid(s), 0, 88, 1);
fn t01(s:ints) -> ints = __l_run_one(seed_valid(s), 1, 128, 1);
fn t02(s:ints) -> ints = __l_run_one(__l_put_u32_le(seed_valid(s), 8, 1), 2, 88, 1);
fn t03(s:ints) -> ints = __l_run_one(__l_put_u32_le(seed_valid(s), 8, 2), 3, 88, 1);
fn t04(s:ints) -> ints = __l_run_one(__l_put_u32_le(seed_valid(s), 8, 3), 4, 88, 1);
fn t05(s:ints) -> ints = __l_run_one(__l_put_u32_le(seed_valid(s), 8, 4), 5, 88, 1);
fn t06(s:ints) -> ints = __l_run_one(__l_put_u32_le(seed_valid(s), 32, 1), 6, 88, 1);
fn t07(s:ints) -> ints = __l_run_one(seed_two(s), 7, 108, 1);
fn t08(s:ints) -> ints = __l_run_one(add_frame(seed_spr(s, 4096, 4096, 1, 0, 0), 36, 0, 1, 1), 8, 57, 1);
fn t09(s:ints) -> ints = __l_run_one(add_frame(seed_spr(s, 1, 1, 1, 4, 1), 36, 0, 1, 1), 9, 57, 1);

// Batch 2: truncation & invalid magic (tests 10..19)
fn t10(s:ints) -> ints = __l_run_one(seed_valid(s), 10, 0, 0);
fn t11(s:ints) -> ints = __l_run_one(seed_valid(s), 11, 3, 0);
fn t12(s:ints) -> ints = __l_run_one(seed_valid(s), 12, 35, 0);
fn t13(s:ints) -> ints = __l_run_one(seed_valid(s), 13, 36, 0);
fn t14(s:ints) -> ints = __l_run_one(seed_valid(s), 14, 55, 0);
fn t15(s:ints) -> ints = __l_run_one(seed_valid(s), 15, 56, 0);
fn t16(s:ints) -> ints = __l_run_one(seed_valid(s), 16, 87, 0);
fn t17(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 0, 105), 17, 88, 0);
fn t18(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 1, 69), 18, 88, 0);
fn t19(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 3, 81), 19, 88, 0);

// Batch 3: version, type, synctype & bit-31 guards (tests 20..29)
fn t20(s:ints) -> ints = __l_run_one(__l_put_u32_le(seed_valid(s), 4, 0), 20, 88, 0);
fn t21(s:ints) -> ints = __l_run_one(__l_put_u32_le(seed_valid(s), 4, 2), 21, 88, 0);
fn t22(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 7, 128), 22, 88, 0);
fn t23(s:ints) -> ints = __l_run_one(__l_put_u32_le(seed_valid(s), 8, 5), 23, 88, 0);
fn t24(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 11, 128), 24, 88, 0);
fn t25(s:ints) -> ints = __l_run_one(__l_put_u32_le(seed_valid(s), 32, 2), 25, 88, 0);
fn t26(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 35, 128), 26, 88, 0);
fn t27(s:ints) -> ints = __l_run_one(__l_put_u32_le(seed_valid(s), 16, 0), 27, 88, 0);
fn t28(s:ints) -> ints = __l_run_one(__l_put_u32_le(seed_valid(s), 16, 4097), 28, 88, 0);
fn t29(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 19, 128), 29, 88, 0);

// Batch 4: height, numframes anti-bomb & bit-31 guards (tests 30..37)
fn t30(s:ints) -> ints = __l_run_one(__l_put_u32_le(seed_valid(s), 20, 0), 30, 88, 0);
fn t31(s:ints) -> ints = __l_run_one(__l_put_u32_le(seed_valid(s), 20, 4097), 31, 88, 0);
fn t32(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 23, 128), 32, 88, 0);
fn t33(s:ints) -> ints = __l_run_one(__l_put_u32_le(seed_valid(s), 24, 0), 33, 88, 0);
fn t34(s:ints) -> ints = __l_run_one(__l_put_u32_le(seed_valid(s), 24, 257), 34, 88, 0);
fn t35(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 27, 128), 35, 88, 0);
fn t36(s:ints) -> ints = __l_run_one(__l_put_u32_le(seed_valid(s), 24, 256), 36, 512, 0);
fn t37(s:ints) -> ints = __l_run_one(__l_put_u32_le(seed_valid(s), 24, 2), 37, 88, 0);

// Batch 5: frame descriptor guards (tests 38..47)
fn t38(s:ints) -> ints = __l_run_one(__l_put_u32_le(seed_valid(s), 36, 1), 38, 88, 0);
fn t39(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 39, 128), 39, 88, 0);
fn t40(s:ints) -> ints = __l_run_one(__l_put_u32_le(seed_valid(s), 48, 0), 40, 88, 0);
fn t41(s:ints) -> ints = __l_run_one(__l_put_u32_le(seed_valid(s), 48, 9), 41, 128, 0);
fn t42(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 51, 128), 42, 88, 0);
fn t43(s:ints) -> ints = __l_run_one(__l_put_u32_le(seed_valid(s), 52, 0), 43, 88, 0);
fn t44(s:ints) -> ints = __l_run_one(__l_put_u32_le(seed_valid(s), 52, 5), 44, 128, 0);
fn t45(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 55, 128), 45, 88, 0);
fn t46(s:ints) -> ints = __l_run_one(seed_two(s), 46, 107, 0);
fn t47(s:ints) -> ints = __l_run_one(__l_put_u32_le(seed_two(s), 72, 1), 47, 108, 0);

fn run_b1(s:ints) -> ints = t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))));
fn run_b2(s:ints) -> ints = t19(t18(t17(t16(t15(t14(t13(t12(t11(t10(s))))))))));
fn run_b3(s:ints) -> ints = t29(t28(t27(t26(t25(t24(t23(t22(t21(t20(s))))))))));
fn run_b4(s:ints) -> ints = t37(t36(t35(t34(t33(t32(t31(t30(s))))))));
fn run_b5(s:ints) -> ints = t47(t46(t45(t44(t43(t42(t41(t40(t39(t38(s))))))))));

// Summary tag: magic_tag = 0x49445350 ("IDSP" = 1229214544), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(
    ints_set(
      ints_set(s, 7936, 0),
      7942, 1229214544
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
  );
