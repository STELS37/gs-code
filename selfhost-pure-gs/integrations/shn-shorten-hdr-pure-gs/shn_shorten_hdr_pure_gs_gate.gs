// Shorten (.shn) lossless audio header strict Pure-GS zero-libc verifier gate
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Header layout (16 bytes + optional skip_bytes + optional "SEEK" table):
//   0..3:   ASCII magic "ajkg" (97, 106, 107, 103)
//   4:      version     u8   in [1..3]
//   5:      file_type   u8   in [1..6]
//   6:      channels    u8   in [1..8]
//   7:      max_lpc     u8   in [0..32]
//   8..11:  block_size  BE32 in [1..65536] (b0 < 128 anti-overflow)
//   12:     mean        u8   in [0..16]
//   13:     nwrap       u8   in [0..32]
//   14..15: skip_bytes  BE16 <= buf_len - 16
//   optional at off = 16 + skip_bytes:
//     if bytes[off..off+3] == "SEEK" (83, 69, 69, 75):
//       require off + 8 <= buf_len, BE32 seek_len hi_ok, seek_len <= buf_len - (off + 8)
//
// Memory layout in s:ints (8192 ints):
//   [0..511]     working SHN buffer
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

fn check_magic(s:ints) -> int =
  (b_at(s, 0) != 97) ? 0 :
  ((b_at(s, 1) != 106) ? 0 :
  ((b_at(s, 2) != 107) ? 0 :
  ((b_at(s, 3) != 103) ? 0 : 1)));

fn in_range(v:int, lo:int, hi:int) -> int =
  (v >= lo) ? ((v <= hi) ? 1 : 0) : 0;

fn is_seek_sig(s:ints, off:int) -> int =
  (b_at(s, off) != 83) ? 0 :
  ((b_at(s, off + 1) != 69) ? 0 :
  ((b_at(s, off + 2) != 69) ? 0 :
  ((b_at(s, off + 3) != 75) ? 0 : 1)));

fn check_seek_inner(s:ints, off:int, buf_len:int) -> int =
  ((off + 8) > buf_len) ? 0 :
  ((be32_hi_ok(s, off + 4) == 0) ? 0 :
   ((be32_pos(s, off + 4) <= (buf_len - (off + 8))) ? 1 : 0));

fn check_opt_seek(s:ints, off:int, buf_len:int) -> int =
  ((off + 4) > buf_len) ? 1 :
  ((is_seek_sig(s, off) == 0) ? 1 :
   check_seek_inner(s, off, buf_len));

fn validate_shn_inner(s:ints, buf_len:int, bsz:int, skip:int) -> int =
  (in_range(bsz, 1, 65536) == 0) ? 0 :
  ((skip < 0) ? 0 :
  ((skip > (buf_len - 16)) ? 0 :
   check_opt_seek(s, 16 + skip, buf_len)));

fn validate_shn(s:ints, buf_len:int) -> int =
  (buf_len < 16) ? 0 :
  ((check_magic(s) == 0) ? 0 :
  ((in_range(b_at(s, 4), 1, 3) == 0) ? 0 :
  ((in_range(b_at(s, 5), 1, 6) == 0) ? 0 :
  ((in_range(b_at(s, 6), 1, 8) == 0) ? 0 :
  ((in_range(b_at(s, 7), 0, 32) == 0) ? 0 :
  ((be32_hi_ok(s, 8) == 0) ? 0 :
  ((in_range(b_at(s, 12), 0, 16) == 0) ? 0 :
  ((in_range(b_at(s, 13), 0, 32) == 0) ? 0 :
   validate_shn_inner(s, buf_len, be32_pos(s, 8), be16(s, 14))))))))));

fn set4(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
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

// Seed valid 16-byte SHN header:
//   "ajkg", ver=2, file_type=5, channels=2, max_lpc=8, block_size=256 (0,0,1,0),
//   mean=4, nwrap=3, skip_bytes=0, plus zeroed tail [16..27]
fn seed_valid(s:ints) -> ints =
  set4(
    set4(
      set4(
        set4(
          set4(
            set4(
              set4(s, 0, 97, 106, 107, 103),
              4, 2, 5, 2, 8
            ),
            8, 0, 0, 1, 0
          ),
          12, 4, 3, 0, 0
        ),
        16, 0, 0, 0, 0
      ),
      20, 0, 0, 0, 0
    ),
    24, 0, 0, 0, 0
  );

fn add_seek(s:ints, off:int, slen_b2:int, slen_b3:int) -> ints =
  set4(set4(s, off, 83, 69, 69, 75), off + 4, 0, 0, slen_b2, slen_b3);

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
  rec_case(s, id, validate_shn(s, buf_len), exp);

// Batch 1: valid baseline, truncation, magic corruption (tests 0..9)
fn t00(s:ints) -> ints = __l_run_one(seed_valid(s), 0, 16, 1);
fn t01(s:ints) -> ints = __l_run_one(seed_valid(s), 1, 32, 1);
fn t02(s:ints) -> ints = __l_run_one(seed_valid(s), 2, 0, 0);
fn t03(s:ints) -> ints = __l_run_one(seed_valid(s), 3, 15, 0);
fn t04(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 0, 65), 4, 16, 0);
fn t05(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 1, 107), 5, 16, 0);
fn t06(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 2, 108), 6, 16, 0);
fn t07(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 3, 104), 7, 16, 0);
fn t08(s:ints) -> ints = __l_run_one(set4(seed_valid(s), 0, 0, 0, 0, 0), 8, 16, 0);
fn t09(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 4, 1), 9, 16, 1);

// Batch 2: version 1..3 & file_type 1..6 (tests 10..19)
fn t10(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 4, 3), 10, 16, 1);
fn t11(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 4, 0), 11, 16, 0);
fn t12(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 4, 4), 12, 16, 0);
fn t13(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 4, 255), 13, 16, 0);
fn t14(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 5, 1), 14, 16, 1);
fn t15(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 5, 6), 15, 16, 1);
fn t16(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 5, 0), 16, 16, 0);
fn t17(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 5, 7), 17, 16, 0);
fn t18(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 5, 255), 18, 16, 0);
fn t19(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 6, 1), 19, 16, 1);

// Batch 3: channels 1..8 & max_lpc 0..32 (tests 20..27)
fn t20(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 6, 8), 20, 16, 1);
fn t21(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 6, 0), 21, 16, 0);
fn t22(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 6, 9), 22, 16, 0);
fn t23(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 6, 255), 23, 16, 0);
fn t24(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 7, 0), 24, 16, 1);
fn t25(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 7, 32), 25, 16, 1);
fn t26(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 7, 33), 26, 16, 0);
fn t27(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 7, 128), 27, 16, 0);

// Batch 4: block_size 1..65536 & bit-31 overflow (tests 28..33)
fn t28(s:ints) -> ints = __l_run_one(set4(seed_valid(s), 8, 0, 0, 0, 1), 28, 16, 1);
fn t29(s:ints) -> ints = __l_run_one(set4(seed_valid(s), 8, 0, 1, 0, 0), 29, 16, 1);
fn t30(s:ints) -> ints = __l_run_one(set4(seed_valid(s), 8, 0, 0, 0, 0), 30, 16, 0);
fn t31(s:ints) -> ints = __l_run_one(set4(seed_valid(s), 8, 0, 1, 0, 1), 31, 16, 0);
fn t32(s:ints) -> ints = __l_run_one(set4(seed_valid(s), 8, 128, 0, 0, 0), 32, 16, 0);
fn t33(s:ints) -> ints = __l_run_one(set4(seed_valid(s), 8, 255, 0, 0, 0), 33, 16, 0);

// Batch 5: mean 0..16, nwrap 0..32, skip_bytes bounds (tests 34..41)
fn t34(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 12, 0), 34, 16, 1);
fn t35(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 12, 16), 35, 16, 1);
fn t36(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 12, 17), 36, 16, 0);
fn t37(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 13, 0), 37, 16, 1);
fn t38(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 13, 32), 38, 16, 1);
fn t39(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 13, 33), 39, 16, 0);
fn t40(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 15, 8), 40, 24, 1);
fn t41(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 15, 9), 41, 24, 0);

// Batch 6: optional "SEEK" table signature & bounds (tests 42..47)
fn t42(s:ints) -> ints = __l_run_one(add_seek(seed_valid(s), 16, 0, 8), 42, 32, 1);
fn t43(s:ints) -> ints = __l_run_one(add_seek(seed_valid(s), 16, 0, 9), 43, 32, 0);
fn t44(s:ints) -> ints = __l_run_one(add_seek(seed_valid(s), 16, 0, 0), 44, 23, 0);
fn t45(s:ints) -> ints = __l_run_one(ints_set(add_seek(seed_valid(s), 16, 0, 0), 20, 128), 45, 32, 0);
fn t46(s:ints) -> ints = __l_run_one(add_seek(ints_set(seed_valid(s), 15, 4), 20, 0, 4), 46, 32, 1);
fn t47(s:ints) -> ints = __l_run_one(add_seek(ints_set(seed_valid(s), 15, 4), 20, 0, 5), 47, 32, 0);

fn run_b1(s:ints) -> ints = t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))));
fn run_b2(s:ints) -> ints = t19(t18(t17(t16(t15(t14(t13(t12(t11(t10(s))))))))));
fn run_b3(s:ints) -> ints = t27(t26(t25(t24(t23(t22(t21(t20(s))))))));
fn run_b4(s:ints) -> ints = t33(t32(t31(t30(t29(t28(s))))));
fn run_b5(s:ints) -> ints = t41(t40(t39(t38(t37(t36(t35(t34(s))))))));
fn run_b6(s:ints) -> ints = t47(t46(t45(t44(t43(t42(s))))));

// Summary tag: magic_tag = 0x53484E31 ("SHN1" = 1397247537), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(
    ints_set(
      ints_set(s, 7936, 0),
      7942, 1397247537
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
