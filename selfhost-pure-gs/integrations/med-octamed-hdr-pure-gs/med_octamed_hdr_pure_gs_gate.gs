// Amiga OctaMED (.med/.mmd) 52-byte BE Header Strict Pure-GS zero-libc verifier gate
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Header layout (52 bytes, big-endian):
//   0..3:   ASCII magic "MMD0".."MMD3" (77, 77, 68, 48..51)
//   4..7:   BE32 modlen          (b0 < 128, modlen >= 52, modlen == buf_len)
//   8..11:  BE32 song_offset     (b0 < 128, 52 <= song_offset < buf_len)
//   16..19: BE32 blockarr_offset (b0 < 128, 0 or 52 <= off < buf_len)
//   24..27: BE32 smplarr_offset  (b0 < 128, 0 or 52 <= off < buf_len)
//   32..35: BE32 expdata_offset  (b0 < 128, 0 or 52 <= off < buf_len)
//   40..41: BE16 pstate          (<= 3)
//   42..43: BE16 pblock          (<= 255)
//   44..45: BE16 pline           (<= 255)
//   51:     u8   extra_songs     (<= 64)
//
// Memory layout in s:ints (8192 ints):
//   [0..511]     working MMD header buffer
//   [7936..7943] summary tuple:
//                (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

fn be16(s:ints, off:int) -> int =
  (b_at(s, off) * 256) + b_at(s, off + 1);

fn be32_hi_ok(s:ints, off:int) -> int =
  ((b_at(s, off) >= 0) && (b_at(s, off) < 128)) ? 1 : 0;

fn be32_pos(s:ints, off:int) -> int =
  (b_at(s, off) * 16777216) +
  (b_at(s, off + 1) * 65536) +
  (b_at(s, off + 2) * 256) +
  b_at(s, off + 3);

fn in_range(v:int, lo:int, hi:int) -> int =
  (v >= lo) ? ((v <= hi) ? 1 : 0) : 0;

fn check_magic(s:ints) -> int =
  (b_at(s, 0) != 77) ? 0 :
  ((b_at(s, 1) != 77) ? 0 :
  ((b_at(s, 2) != 68) ? 0 :
   in_range(b_at(s, 3), 48, 51)));

fn check_modlen(s:ints, buf_len:int) -> int =
  (be32_hi_ok(s, 4) == 0) ? 0 :
  ((be32_pos(s, 4) != buf_len) ? 0 : 1);

fn check_song_off(s:ints, buf_len:int) -> int =
  (be32_hi_ok(s, 8) == 0) ? 0 :
  in_range(be32_pos(s, 8), 52, buf_len - 1);

fn check_opt_off(s:ints, off:int, buf_len:int) -> int =
  (be32_hi_ok(s, off) == 0) ? 0 :
  ((be32_pos(s, off) == 0) ? 1 :
   in_range(be32_pos(s, off), 52, buf_len - 1));

fn check_play_fields(s:ints) -> int =
  (be16(s, 40) > 3) ? 0 :
  ((be16(s, 42) > 255) ? 0 :
  ((be16(s, 44) > 255) ? 0 :
   ((b_at(s, 51) > 64) ? 0 : 1)));

fn validate_mmd(s:ints, buf_len:int) -> int =
  (buf_len < 52) ? 0 :
  ((check_magic(s) == 0) ? 0 :
  ((check_modlen(s, buf_len) == 0) ? 0 :
  ((check_song_off(s, buf_len) == 0) ? 0 :
  ((check_opt_off(s, 16, buf_len) == 0) ? 0 :
  ((check_opt_off(s, 24, buf_len) == 0) ? 0 :
  ((check_opt_off(s, 32, buf_len) == 0) ? 0 :
   check_play_fields(s)))))));

fn __l_put_u16_be(s:ints, off:int, v:int) -> ints =
  ints_set(ints_set(s, off, (v / 256) % 256), off + 1, v % 256);

fn __l_put_u32_be(s:ints, off:int, v:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, off, (v / 16777216) % 256),
        off + 1, (v / 65536) % 256
      ),
      off + 2, (v / 256) % 256
    ),
    off + 3, v % 256
  );

fn __l_zero_hdr(s:ints) -> ints =
  __l_put_u32_be(
    __l_put_u32_be(
      __l_put_u32_be(
        __l_put_u32_be(
          __l_put_u32_be(
            __l_put_u32_be(
              __l_put_u32_be(
                __l_put_u32_be(
                  __l_put_u32_be(
                    __l_put_u32_be(
                      __l_put_u32_be(
                        __l_put_u32_be(
                          __l_put_u32_be(s, 0, 0),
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
    48, 0);

fn seed_mmd(s:ints, ver_ch:int, buf_len:int) -> ints =
  __l_put_u32_be(
    __l_put_u32_be(
      ints_set(
        ints_set(
          ints_set(
            ints_set(__l_zero_hdr(s), 0, 77),
            1, 77
          ),
          2, 68
        ),
        3, ver_ch
      ),
      4, buf_len
    ),
    8, 52
  );

fn seed_valid(s:ints) -> ints = seed_mmd(s, 48, 256);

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

fn __l_run_one(s:ints, idx:int, buf_len:int, exp:int) -> ints =
  __l_record_res(s, idx, (validate_mmd(s, buf_len) == exp) ? 1 : 0);

// Batch 1: valid MMD0..MMD3 & boundary offsets (tests 0..9)
fn t00(s:ints) -> ints = __l_run_one(seed_mmd(s, 48, 256), 0, 256, 1);
fn t01(s:ints) -> ints = __l_run_one(seed_mmd(s, 49, 256), 1, 256, 1);
fn t02(s:ints) -> ints = __l_run_one(seed_mmd(s, 50, 256), 2, 256, 1);
fn t03(s:ints) -> ints = __l_run_one(seed_mmd(s, 51, 256), 3, 256, 1);
fn t04(s:ints) -> ints = __l_run_one(seed_mmd(s, 48, 53), 4, 53, 1);
fn t05(s:ints) -> ints = __l_run_one(seed_mmd(s, 49, 65536), 5, 65536, 1);
fn t06(s:ints) -> ints = __l_run_one(__l_put_u32_be(__l_put_u32_be(__l_put_u32_be(seed_mmd(s, 50, 512), 16, 100), 24, 200), 32, 300), 6, 512, 1);
fn t07(s:ints) -> ints = __l_run_one(__l_put_u32_be(__l_put_u32_be(__l_put_u32_be(seed_mmd(s, 51, 512), 16, 52), 24, 511), 32, 52), 7, 512, 1);
fn t08(s:ints) -> ints = __l_run_one(__l_put_u16_be(__l_put_u16_be(__l_put_u16_be(seed_valid(s), 40, 3), 42, 255), 44, 255), 8, 256, 1);
fn t09(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 51, 64), 9, 256, 1);

// Batch 2: truncation & invalid magic (tests 10..19)
fn t10(s:ints) -> ints = __l_run_one(seed_mmd(s, 48, 0), 10, 0, 0);
fn t11(s:ints) -> ints = __l_run_one(seed_mmd(s, 48, 1), 11, 1, 0);
fn t12(s:ints) -> ints = __l_run_one(seed_mmd(s, 48, 3), 12, 3, 0);
fn t13(s:ints) -> ints = __l_run_one(seed_mmd(s, 48, 51), 13, 51, 0);
fn t14(s:ints) -> ints = __l_run_one(seed_mmd(s, 48, 52), 14, 52, 0);
fn t15(s:ints) -> ints = __l_run_one(seed_mmd(s, 52, 256), 15, 256, 0);
fn t16(s:ints) -> ints = __l_run_one(seed_mmd(s, 47, 256), 16, 256, 0);
fn t17(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 0, 109), 17, 256, 0);
fn t18(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 1, 78), 18, 256, 0);
fn t19(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 2, 69), 19, 256, 0);

// Batch 3: modlen & song_offset guards (tests 20..29)
fn t20(s:ints) -> ints = __l_run_one(__l_put_u32_be(seed_valid(s), 4, 255), 20, 256, 0);
fn t21(s:ints) -> ints = __l_run_one(__l_put_u32_be(seed_valid(s), 4, 257), 21, 256, 0);
fn t22(s:ints) -> ints = __l_run_one(__l_put_u32_be(seed_valid(s), 4, 0), 22, 256, 0);
fn t23(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 4, 128), 23, 256, 0);
fn t24(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 4, 255), 24, 256, 0);
fn t25(s:ints) -> ints = __l_run_one(__l_put_u32_be(seed_valid(s), 8, 0), 25, 256, 0);
fn t26(s:ints) -> ints = __l_run_one(__l_put_u32_be(seed_valid(s), 8, 51), 26, 256, 0);
fn t27(s:ints) -> ints = __l_run_one(__l_put_u32_be(seed_valid(s), 8, 256), 27, 256, 0);
fn t28(s:ints) -> ints = __l_run_one(__l_put_u32_be(seed_valid(s), 8, 300), 28, 256, 0);
fn t29(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 8, 128), 29, 256, 0);

// Batch 4: blockarr_offset, smplarr_offset, expdata_offset guards (tests 30..41)
fn t30(s:ints) -> ints = __l_run_one(__l_put_u32_be(seed_valid(s), 16, 1), 30, 256, 0);
fn t31(s:ints) -> ints = __l_run_one(__l_put_u32_be(seed_valid(s), 16, 51), 31, 256, 0);
fn t32(s:ints) -> ints = __l_run_one(__l_put_u32_be(seed_valid(s), 16, 256), 32, 256, 0);
fn t33(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 16, 128), 33, 256, 0);
fn t34(s:ints) -> ints = __l_run_one(__l_put_u32_be(seed_valid(s), 24, 1), 34, 256, 0);
fn t35(s:ints) -> ints = __l_run_one(__l_put_u32_be(seed_valid(s), 24, 51), 35, 256, 0);
fn t36(s:ints) -> ints = __l_run_one(__l_put_u32_be(seed_valid(s), 24, 256), 36, 256, 0);
fn t37(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 24, 128), 37, 256, 0);
fn t38(s:ints) -> ints = __l_run_one(__l_put_u32_be(seed_valid(s), 32, 1), 38, 256, 0);
fn t39(s:ints) -> ints = __l_run_one(__l_put_u32_be(seed_valid(s), 32, 51), 39, 256, 0);
fn t40(s:ints) -> ints = __l_run_one(__l_put_u32_be(seed_valid(s), 32, 256), 40, 256, 0);
fn t41(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 32, 128), 41, 256, 0);

// Batch 5: pstate/pblock/pline/extra_songs bounds & extra valid combo (tests 42..47)
fn t42(s:ints) -> ints = __l_run_one(__l_put_u16_be(seed_valid(s), 40, 4), 42, 256, 0);
fn t43(s:ints) -> ints = __l_run_one(__l_put_u16_be(seed_valid(s), 40, 65535), 43, 256, 0);
fn t44(s:ints) -> ints = __l_run_one(__l_put_u16_be(seed_valid(s), 42, 256), 44, 256, 0);
fn t45(s:ints) -> ints = __l_run_one(__l_put_u16_be(seed_valid(s), 44, 256), 45, 256, 0);
fn t46(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 51, 65), 46, 256, 0);
fn t47(s:ints) -> ints = __l_run_one(__l_put_u32_be(seed_mmd(s, 51, 1024), 8, 100), 47, 1024, 1);

fn run_b1(s:ints) -> ints = t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))));
fn run_b2(s:ints) -> ints = t19(t18(t17(t16(t15(t14(t13(t12(t11(t10(s))))))))));
fn run_b3(s:ints) -> ints = t29(t28(t27(t26(t25(t24(t23(t22(t21(t20(s))))))))));
fn run_b4(s:ints) -> ints = t41(t40(t39(t38(t37(t36(t35(t34(t33(t32(t31(t30(s))))))))))));
fn run_b5(s:ints) -> ints = t47(t46(t45(t44(t43(t42(s))))));

// Summary tag: magic_tag = 0x4D4D4431 ("MMD1" = 1296910385), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(
    ints_set(
      ints_set(s, 7936, 0),
      7942, 1296910385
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
