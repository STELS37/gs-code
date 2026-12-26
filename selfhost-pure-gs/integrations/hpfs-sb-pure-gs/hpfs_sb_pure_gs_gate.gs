// OS/2 HPFS SuperBlock (512-byte sector) strict Pure-GS zero-libc verifier gate
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Layout (512-byte sector, little-endian):
//   0x00 (0):   magic            LE32 == 0xF995E849 (bytes 73, 232, 149, 249)
//   0x04 (4):   magic1           LE32 == 0xF995E84A (bytes 74, 232, 149, 249)
//   0x08 (8):   version          u8   in [1..4]
//   0x09 (9):   func_version     u8   in [1..4]
//   0x0C (12):  root_fnode       LE32 in [18, num_sectors - 1]
//   0x10 (16):  num_sectors      LE32 >= 64
//   0x14 (20):  bad_count        LE32 < num_sectors
//   0x20 (32):  bad_block_list   LE32 in [1, num_sectors - 1]
//   0x30 (48):  dirband_size     LE32 > 0 && dirband_size % 4 == 0
//   0x34 (52):  dirband_start    LE32, dirband_start + dirband_size <= num_sectors
//   0x3C (60):  dirband_bitmap   LE32 < num_sectors
//   0x68 (104): codepage_dir_blk LE32 < num_sectors
//
// Memory layout in s:ints (8192 ints):
//   [0..511]     working 512-byte sector buffer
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

fn check_magic(s:ints) -> int =
  ((b_at(s, 0) == 73) && (b_at(s, 1) == 232) &&
   (b_at(s, 2) == 149) && (b_at(s, 3) == 249)) ? 1 : 0;

fn check_magic1(s:ints) -> int =
  ((b_at(s, 4) == 74) && (b_at(s, 5) == 232) &&
   (b_at(s, 6) == 149) && (b_at(s, 7) == 249)) ? 1 : 0;

fn check_ver(v:int) -> int =
  ((v >= 1) && (v <= 4)) ? 1 : 0;

fn check_overflows(s:ints) -> int =
  ((le32_hi_ok(s, 12) == 1) && (le32_hi_ok(s, 16) == 1) &&
   (le32_hi_ok(s, 20) == 1) && (le32_hi_ok(s, 32) == 1) &&
   (le32_hi_ok(s, 48) == 1) && (le32_hi_ok(s, 52) == 1) &&
   (le32_hi_ok(s, 60) == 1) && (le32_hi_ok(s, 104) == 1)) ? 1 : 0;

fn check_fields(nsec:int, rf:int, badc:int, badl:int, dbs:int, dbst:int, dbb:int, cpd:int) -> int =
  ((nsec >= 64) &&
   (rf >= 18) && (rf < nsec) &&
   (badc >= 0) && (badc < nsec) &&
   (badl >= 1) && (badl < nsec) &&
   (dbs > 0) && ((dbs % 4) == 0) && (dbs <= nsec) &&
   (dbst >= 0) && (dbst <= (nsec - dbs)) &&
   (dbb >= 0) && (dbb < nsec) &&
   (cpd >= 0) && (cpd < nsec)) ? 1 : 0;

fn validate_hpfs_sb(s:ints, buf_len:int) -> int =
  (buf_len < 512) ? 0 :
  ((check_magic(s) == 0) ? 0 :
  ((check_magic1(s) == 0) ? 0 :
  ((check_ver(b_at(s, 8)) == 0) ? 0 :
  ((check_ver(b_at(s, 9)) == 0) ? 0 :
  ((check_overflows(s) == 0) ? 0 :
  check_fields(
    le32_pos(s, 16),
    le32_pos(s, 12),
    le32_pos(s, 20),
    le32_pos(s, 32),
    le32_pos(s, 48),
    le32_pos(s, 52),
    le32_pos(s, 60),
    le32_pos(s, 104)
  ))))));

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

// magic = 0xF995E849 (LE: 73, 232, 149, 249)
fn __l_seed_1(s:ints) -> ints = set_le32(s, 0, 73, 232, 149, 249);
// magic1 = 0xF995E84A (LE: 74, 232, 149, 249)
fn __l_seed_2(s:ints) -> ints = set_le32(s, 4, 74, 232, 149, 249);
// version=2, func_version=2
fn __l_seed_3(s:ints) -> ints = ints_set(ints_set(s, 8, 2), 9, 2);
// root_fnode=18 (offset 12)
fn __l_seed_4(s:ints) -> ints = set_le32(s, 12, 18, 0, 0, 0);
// num_sectors=4096 (0x1000, offset 16)
fn __l_seed_5(s:ints) -> ints = set_le32(s, 16, 0, 16, 0, 0);
// bad_count=0 (offset 20), bad_block_list=1 (offset 32)
fn __l_seed_6(s:ints) -> ints = set_le32(set_le32(s, 20, 0, 0, 0, 0), 32, 1, 0, 0, 0);
// dirband_size=2048 (0x0800, offset 48), dirband_start=1024 (0x0400, offset 52)
fn __l_seed_7(s:ints) -> ints = set_le32(set_le32(s, 48, 0, 8, 0, 0), 52, 0, 4, 0, 0);
// dirband_bitmap=100 (offset 60), codepage_dir_blk=200 (offset 104)
fn __l_seed_8(s:ints) -> ints = set_le32(set_le32(s, 60, 100, 0, 0, 0), 104, 200, 0, 0, 0);

fn seed_valid(s:ints) -> ints =
  __l_seed_8(
    __l_seed_7(
      __l_seed_6(
        __l_seed_5(
          __l_seed_4(
            __l_seed_3(
              __l_seed_2(
                __l_seed_1(s)
              )
            )
          )
        )
      )
    )
  );

fn zero_hdr(s:ints) -> ints =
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
                      set_le32(s, 0, 0, 0, 0, 0),
                      4, 0, 0, 0, 0
                    ),
                    8, 0, 0, 0, 0
                  ),
                  12, 0, 0, 0, 0
                ),
                16, 0, 0, 0, 0
              ),
              20, 0, 0, 0, 0
            ),
            32, 0, 0, 0, 0
          ),
          48, 0, 0, 0, 0
        ),
        52, 0, 0, 0, 0
      ),
      60, 0, 0, 0, 0
    ),
    104, 0, 0, 0, 0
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
  rec_case(s, id, validate_hpfs_sb(s, buf_len), exp);

// Batch 1: valid baseline + truncation + magic/magic1 corruption (tests 0..9)
fn t00(s:ints) -> ints = __l_run_one(seed_valid(s), 0, 512, 1);
fn t01(s:ints) -> ints = __l_run_one(seed_valid(s), 1, 1024, 1);
fn t02(s:ints) -> ints = __l_run_one(seed_valid(s), 2, 511, 0);
fn t03(s:ints) -> ints = __l_run_one(seed_valid(s), 3, 0, 0);
fn t04(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 0, 74), 4, 512, 0);
fn t05(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 1, 231), 5, 512, 0);
fn t06(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 2, 150), 6, 512, 0);
fn t07(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 3, 248), 7, 512, 0);
fn t08(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 4, 73), 8, 512, 0);
fn t09(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 7, 250), 9, 512, 0);

// Batch 2: version & func_version bounds (tests 10..17)
fn t10(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 8, 0), 10, 512, 0);
fn t11(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 8, 1), 11, 512, 1);
fn t12(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 8, 4), 12, 512, 1);
fn t13(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 8, 5), 13, 512, 0);
fn t14(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 9, 0), 14, 512, 0);
fn t15(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 9, 1), 15, 512, 1);
fn t16(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 9, 4), 16, 512, 1);
fn t17(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 9, 5), 17, 512, 0);

// Batch 3: num_sectors & root_fnode bounds (tests 18..25)
fn t18(s:ints) -> ints = __l_run_one(set_le32(seed_valid(s), 16, 0, 0, 0, 0), 18, 512, 0);
fn t19(s:ints) -> ints = __l_run_one(set_le32(seed_valid(s), 16, 63, 0, 0, 0), 19, 512, 0);
fn t20(s:ints) -> ints = __l_run_one(set_le32(set_le32(set_le32(set_le32(set_le32(set_le32(seed_valid(s), 16, 64, 0, 0, 0), 48, 4, 0, 0, 0), 52, 60, 0, 0, 0), 60, 63, 0, 0, 0), 104, 63, 0, 0, 0), 32, 63, 0, 0, 0), 20, 512, 1);
fn t21(s:ints) -> ints = __l_run_one(set_le32(seed_valid(s), 16, 1, 0, 0, 128), 21, 512, 0);
fn t22(s:ints) -> ints = __l_run_one(set_le32(seed_valid(s), 12, 17, 0, 0, 0), 22, 512, 0);
fn t23(s:ints) -> ints = __l_run_one(set_le32(seed_valid(s), 12, 255, 15, 0, 0), 23, 512, 1);
fn t24(s:ints) -> ints = __l_run_one(set_le32(seed_valid(s), 12, 0, 16, 0, 0), 24, 512, 0);
fn t25(s:ints) -> ints = __l_run_one(set_le32(seed_valid(s), 12, 0, 0, 0, 128), 25, 512, 0);

// Batch 4: bad_count & bad_block_list bounds (tests 26..32)
fn t26(s:ints) -> ints = __l_run_one(set_le32(seed_valid(s), 20, 255, 15, 0, 0), 26, 512, 1);
fn t27(s:ints) -> ints = __l_run_one(set_le32(seed_valid(s), 20, 0, 16, 0, 0), 27, 512, 0);
fn t28(s:ints) -> ints = __l_run_one(set_le32(seed_valid(s), 20, 0, 0, 0, 200), 28, 512, 0);
fn t29(s:ints) -> ints = __l_run_one(set_le32(seed_valid(s), 32, 0, 0, 0, 0), 29, 512, 0);
fn t30(s:ints) -> ints = __l_run_one(set_le32(seed_valid(s), 32, 255, 15, 0, 0), 30, 512, 1);
fn t31(s:ints) -> ints = __l_run_one(set_le32(seed_valid(s), 32, 0, 16, 0, 0), 31, 512, 0);
fn t32(s:ints) -> ints = __l_run_one(set_le32(seed_valid(s), 32, 1, 0, 0, 129), 32, 512, 0);

// Batch 5: dirband_size, dirband_start, dirband_bitmap, codepage_dir_blk (tests 33..45)
fn t33(s:ints) -> ints = __l_run_one(set_le32(seed_valid(s), 48, 0, 0, 0, 0), 33, 512, 0);
fn t34(s:ints) -> ints = __l_run_one(set_le32(seed_valid(s), 48, 3, 0, 0, 0), 34, 512, 0);
fn t35(s:ints) -> ints = __l_run_one(set_le32(seed_valid(s), 48, 6, 0, 0, 0), 35, 512, 0);
fn t36(s:ints) -> ints = __l_run_one(set_le32(seed_valid(s), 48, 4, 0, 0, 0), 36, 512, 1);
fn t37(s:ints) -> ints = __l_run_one(set_le32(set_le32(seed_valid(s), 48, 0, 8, 0, 0), 52, 0, 8, 0, 0), 37, 512, 1);
fn t38(s:ints) -> ints = __l_run_one(set_le32(set_le32(seed_valid(s), 48, 0, 8, 0, 0), 52, 1, 8, 0, 0), 38, 512, 0);
fn t39(s:ints) -> ints = __l_run_one(set_le32(seed_valid(s), 48, 4, 16, 0, 0), 39, 512, 0);
fn t40(s:ints) -> ints = __l_run_one(set_le32(seed_valid(s), 52, 0, 0, 0, 128), 40, 512, 0);
fn t41(s:ints) -> ints = __l_run_one(set_le32(seed_valid(s), 60, 255, 15, 0, 0), 41, 512, 1);
fn t42(s:ints) -> ints = __l_run_one(set_le32(seed_valid(s), 60, 0, 16, 0, 0), 42, 512, 0);
fn t43(s:ints) -> ints = __l_run_one(set_le32(seed_valid(s), 104, 255, 15, 0, 0), 43, 512, 1);
fn t44(s:ints) -> ints = __l_run_one(set_le32(seed_valid(s), 104, 0, 16, 0, 0), 44, 512, 0);
fn t45(s:ints) -> ints = __l_run_one(set_le32(seed_valid(s), 104, 0, 0, 0, 128), 45, 512, 0);

// Batch 6: anti-overflow on dirband_size + zeroed header (tests 46..47)
fn t46(s:ints) -> ints = __l_run_one(set_le32(seed_valid(s), 48, 0, 0, 0, 128), 46, 512, 0);
fn t47(s:ints) -> ints = __l_run_one(zero_hdr(s), 47, 512, 0);

fn run_b1(s:ints) -> ints = t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))));
fn run_b2(s:ints) -> ints = t17(t16(t15(t14(t13(t12(t11(t10(s))))))));
fn run_b3(s:ints) -> ints = t25(t24(t23(t22(t21(t20(t19(t18(s))))))));
fn run_b4(s:ints) -> ints = t32(t31(t30(t29(t28(t27(t26(s)))))));
fn run_b5(s:ints) -> ints = t45(t44(t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(t33(s)))))))))))));
fn run_b6(s:ints) -> ints = t47(t46(s));

// Summary tag: magic_tag = 0x48504653 ("HPFS" = 1213220435), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(
    ints_set(
      ints_set(s, 7936, 0),
      7942, 1213220435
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
