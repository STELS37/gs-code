// HDF5 Superblock v0/v2/v3 strict Pure-GS zero-libc verifier gate
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Memory layout in s:ints (8192 ints):
//   [0..511]     working HDF5 superblock buffer
//   [7936..7943] summary tuple:
//                (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

// Exact 8-byte HDF5 signature: 89 48 44 46 0D 0A 1A 0A
fn check_sig(s:ints) -> int =
  ((b_at(s, 0) == 137) && (b_at(s, 1) == 72) && (b_at(s, 2) == 68) &&
   (b_at(s, 3) == 70) && (b_at(s, 4) == 13) && (b_at(s, 5) == 10) &&
   (b_at(s, 6) == 26) && (b_at(s, 7) == 10)) ? 1 : 0;

fn valid_size_ol(v:int) -> int =
  ((v == 2) || (v == 4) || (v == 8)) ? 1 : 0;

fn is_zero_addr(s:ints, off:int, sz:int) -> int =
  (sz == 2) ? (((b_at(s, off) == 0) && (b_at(s, off + 1) == 0)) ? 1 : 0) :
  ((sz == 4) ? (((b_at(s, off) == 0) && (b_at(s, off + 1) == 0) &&
                 (b_at(s, off + 2) == 0) && (b_at(s, off + 3) == 0)) ? 1 : 0) :
   (((b_at(s, off) == 0) && (b_at(s, off + 1) == 0) &&
     (b_at(s, off + 2) == 0) && (b_at(s, off + 3) == 0) &&
     (b_at(s, off + 4) == 0) && (b_at(s, off + 5) == 0) &&
     (b_at(s, off + 6) == 0) && (b_at(s, off + 7) == 0)) ? 1 : 0));

fn is_undef_addr(s:ints, off:int, sz:int) -> int =
  (sz == 2) ? (((b_at(s, off) == 255) && (b_at(s, off + 1) == 255)) ? 1 : 0) :
  ((sz == 4) ? (((b_at(s, off) == 255) && (b_at(s, off + 1) == 255) &&
                 (b_at(s, off + 2) == 255) && (b_at(s, off + 3) == 255)) ? 1 : 0) :
   (((b_at(s, off) == 255) && (b_at(s, off + 1) == 255) &&
     (b_at(s, off + 2) == 255) && (b_at(s, off + 3) == 255) &&
     (b_at(s, off + 4) == 255) && (b_at(s, off + 5) == 255) &&
     (b_at(s, off + 6) == 255) && (b_at(s, off + 7) == 255)) ? 1 : 0));

// Safe positive signed i32 range check (rejects bit-31 and non-zero upper 32 bits)
fn addr_hi_ok(s:ints, off:int, sz:int) -> int =
  (sz == 2) ? 1 :
  ((sz == 4) ? (((b_at(s, off + 3) >= 0) && (b_at(s, off + 3) < 128)) ? 1 : 0) :
   (((b_at(s, off + 3) >= 0) && (b_at(s, off + 3) < 128) &&
     (b_at(s, off + 4) == 0) && (b_at(s, off + 5) == 0) &&
     (b_at(s, off + 6) == 0) && (b_at(s, off + 7) == 0)) ? 1 : 0));

fn addr_val(s:ints, off:int, sz:int) -> int =
  (sz == 2) ? (b_at(s, off) + (b_at(s, off + 1) * 256)) :
  (b_at(s, off) + (b_at(s, off + 1) * 256) +
   (b_at(s, off + 2) * 65536) + (b_at(s, off + 3) * 16777216));

fn check_opt_addr(s:ints, off:int, sz:int, hdr_sz:int, eof:int) -> int =
  (is_undef_addr(s, off, sz) == 1) ? 1 :
  ((addr_hi_ok(s, off, sz) == 0) ? 0 :
   (((addr_val(s, off, sz) >= hdr_sz) && (addr_val(s, off, sz) < eof)) ? 1 : 0));

fn check_v0_inner(s:ints, buf_len:int, osz:int, hdr_sz:int, eof:int) -> int =
  ((eof >= hdr_sz) && (eof <= buf_len) &&
   (check_opt_addr(s, 24 + (5 * osz), osz, hdr_sz, eof) == 1)) ? 1 : 0;

fn check_v0(s:ints, buf_len:int, osz:int, lsz:int) -> int =
  ((valid_size_ol(osz) == 0) || (valid_size_ol(lsz) == 0)) ? 0 :
  ((buf_len < (48 + (6 * osz))) ? 0 :
  ((is_zero_addr(s, 24, osz) == 0) ? 0 :
  ((addr_hi_ok(s, 24 + (2 * osz), osz) == 0) ? 0 :
   check_v0_inner(s, buf_len, osz, 48 + (6 * osz), addr_val(s, 24 + (2 * osz), osz)))));

fn check_v23_flags(ver:int, fl:int) -> int =
  (ver == 2) ? ((fl == 0) ? 1 : 0) :
  (((fl & 250) == 0) ? 1 : 0);

fn check_v23_inner(s:ints, buf_len:int, osz:int, hdr_sz:int, eof:int) -> int =
  ((eof >= hdr_sz) && (eof <= buf_len) &&
   (check_opt_addr(s, 12 + osz, osz, hdr_sz, eof) == 1) &&
   (check_opt_addr(s, 12 + (3 * osz), osz, hdr_sz, eof) == 1)) ? 1 : 0;

fn check_v23(s:ints, buf_len:int, ver:int, osz:int, lsz:int, fl:int) -> int =
  ((valid_size_ol(osz) == 0) || (valid_size_ol(lsz) == 0)) ? 0 :
  ((check_v23_flags(ver, fl) == 0) ? 0 :
  ((buf_len < (16 + (4 * osz))) ? 0 :
  ((is_zero_addr(s, 12, osz) == 0) ? 0 :
  ((addr_hi_ok(s, 12 + (2 * osz), osz) == 0) ? 0 :
   check_v23_inner(s, buf_len, osz, 16 + (4 * osz), addr_val(s, 12 + (2 * osz), osz))))));

fn validate_hdf5_sb(s:ints, buf_len:int) -> int =
  (buf_len < 12) ? 0 :
  ((check_sig(s) == 0) ? 0 :
  ((b_at(s, 8) == 0) ?
    ((buf_len < 16) ? 0 : check_v0(s, buf_len, b_at(s, 13), b_at(s, 14))) :
  (((b_at(s, 8) == 2) || (b_at(s, 8) == 3)) ?
    check_v23(s, buf_len, b_at(s, 8), b_at(s, 9), b_at(s, 10), b_at(s, 11)) :
    0)));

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

fn set_le64_lo(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  set_le32(set_le32(s, off, b0, b1, b2, b3), off + 4, 0, 0, 0, 0);

fn set_le64_undef(s:ints, off:int) -> ints =
  set_le32(set_le32(s, off, 255, 255, 255, 255), off + 4, 255, 255, 255, 255);

fn set_sig(s:ints) -> ints =
  set_le32(set_le32(s, 0, 137, 72, 68, 70), 4, 13, 10, 26, 10);

// Seed valid v2 superblock with O=8, L=8, hdr_sz=48, eof=256, ext=undef, root=64
fn seed_v2(s:ints) -> ints =
  set_le64_lo(
    set_le64_lo(
      set_le64_undef(
        set_le64_lo(
          set_le32(set_sig(s), 8, 2, 8, 8, 0),
          12, 0, 0, 0, 0
        ),
        20
      ),
      28, 0, 1, 0, 0
    ),
    36, 64, 0, 0, 0
  );

// Seed valid v3 superblock with O=8, L=8, flags=0, hdr_sz=48, eof=256, ext=undef, root=64
fn seed_v3(s:ints) -> ints = ints_set(seed_v2(s), 8, 3);

// Seed valid v0 superblock with O=8, L=8, hdr_sz=96, eof=256, base=0, root=128 (at off 64)
fn seed_v0(s:ints) -> ints =
  set_le64_lo(
    set_le64_lo(
      set_le64_lo(
        set_le32(
          set_le32(
            set_sig(s),
            8, 0, 0, 0, 0
          ),
          12, 0, 8, 8, 0
        ),
        24, 0, 0, 0, 0
      ),
      40, 0, 1, 0, 0
    ),
    64, 128, 0, 0, 0
  );

// Seed valid v2 superblock with O=4, L=4, hdr_sz=32, eof=128, ext=undef, root=48
fn seed_v2_o4(s:ints) -> ints =
  set_le32(
    set_le32(
      set_le32(
        set_le32(
          set_le32(set_sig(s), 8, 2, 4, 4, 0),
          12, 0, 0, 0, 0
        ),
        16, 255, 255, 255, 255
      ),
      20, 128, 0, 0, 0
    ),
    24, 48, 0, 0, 0
  );

// Seed valid v2 superblock with O=2, L=2, hdr_sz=24, eof=64, ext=undef, root=32
fn seed_v2_o2(s:ints) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(
              ints_set(
                ints_set(
                  set_le32(set_sig(s), 8, 2, 2, 2, 0),
                  12, 0
                ),
                13, 0
              ),
              14, 255
            ),
            15, 255
          ),
          16, 64
        ),
        17, 0
      ),
      18, 32
    ),
    19, 0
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
  rec_case(s, id, validate_hdf5_sb(s, buf_len), exp);

// Batch 1: valid baselines v0/v2/v3 + O=2/4/8 + signature/truncation (tests 0..9)
fn t00(s:ints) -> ints = __l_run_one(seed_v2(s), 0, 256, 1);
fn t01(s:ints) -> ints = __l_run_one(seed_v3(s), 1, 256, 1);
fn t02(s:ints) -> ints = __l_run_one(seed_v0(s), 2, 256, 1);
fn t03(s:ints) -> ints = __l_run_one(seed_v2_o4(s), 3, 128, 1);
fn t04(s:ints) -> ints = __l_run_one(seed_v2_o2(s), 4, 64, 1);
fn t05(s:ints) -> ints = __l_run_one(seed_v2(s), 5, 11, 0);
fn t06(s:ints) -> ints = __l_run_one(seed_v2(s), 6, 47, 0);
fn t07(s:ints) -> ints = __l_run_one(seed_v0(s), 7, 95, 0);
fn t08(s:ints) -> ints = __l_run_one(ints_set(seed_v2(s), 0, 138), 8, 256, 0);
fn t09(s:ints) -> ints = __l_run_one(ints_set(seed_v2(s), 7, 11), 9, 256, 0);

// Batch 2: version allowlist + offset/length size allowlist (tests 10..19)
fn t10(s:ints) -> ints = __l_run_one(ints_set(seed_v2(s), 8, 1), 10, 256, 0);
fn t11(s:ints) -> ints = __l_run_one(ints_set(seed_v2(s), 8, 4), 11, 256, 0);
fn t12(s:ints) -> ints = __l_run_one(ints_set(seed_v2(s), 8, 255), 12, 256, 0);
fn t13(s:ints) -> ints = __l_run_one(ints_set(seed_v2(s), 9, 0), 13, 256, 0);
fn t14(s:ints) -> ints = __l_run_one(ints_set(seed_v2(s), 9, 1), 14, 256, 0);
fn t15(s:ints) -> ints = __l_run_one(ints_set(seed_v2(s), 9, 16), 15, 256, 0);
fn t16(s:ints) -> ints = __l_run_one(ints_set(seed_v2(s), 10, 3), 16, 256, 0);
fn t17(s:ints) -> ints = __l_run_one(ints_set(seed_v0(s), 13, 16), 17, 256, 0);
fn t18(s:ints) -> ints = __l_run_one(ints_set(seed_v0(s), 14, 0), 18, 256, 0);
fn t19(s:ints) -> ints = __l_run_one(seed_v0(s), 19, 15, 0);

// Batch 3: v2/v3 consistency_flags checks (tests 20..25)
fn t20(s:ints) -> ints = __l_run_one(ints_set(seed_v2(s), 11, 1), 20, 256, 0);
fn t21(s:ints) -> ints = __l_run_one(ints_set(seed_v2(s), 11, 4), 21, 256, 0);
fn t22(s:ints) -> ints = __l_run_one(ints_set(seed_v3(s), 11, 1), 22, 256, 1);
fn t23(s:ints) -> ints = __l_run_one(ints_set(seed_v3(s), 11, 4), 23, 256, 1);
fn t24(s:ints) -> ints = __l_run_one(ints_set(seed_v3(s), 11, 5), 24, 256, 1);
fn t25(s:ints) -> ints = __l_run_one(ints_set(seed_v3(s), 11, 2), 25, 256, 0);

// Batch 4: base_addr == 0 & eof_addr bounds + anti-overflow (tests 26..33)
fn t26(s:ints) -> ints = __l_run_one(set_le64_lo(seed_v2(s), 12, 1, 0, 0, 0), 26, 256, 0);
fn t27(s:ints) -> ints = __l_run_one(set_le64_lo(seed_v0(s), 24, 16, 0, 0, 0), 27, 256, 0);
fn t28(s:ints) -> ints = __l_run_one(set_le64_lo(seed_v2(s), 28, 47, 0, 0, 0), 28, 256, 0);
fn t29(s:ints) -> ints = __l_run_one(set_le64_lo(seed_v2(s), 28, 48, 0, 0, 0), 29, 256, 0);
fn t30(s:ints) -> ints = __l_run_one(set_le64_undef(set_le64_lo(seed_v2(s), 28, 48, 0, 0, 0), 36), 30, 256, 1);
fn t31(s:ints) -> ints = __l_run_one(set_le64_lo(seed_v2(s), 28, 1, 1, 0, 0), 31, 256, 0);
fn t32(s:ints) -> ints = __l_run_one(ints_set(seed_v2(s), 32, 1), 32, 256, 0);
fn t33(s:ints) -> ints = __l_run_one(ints_set(seed_v2(s), 31, 128), 33, 256, 0);

// Batch 5: v2/v3 superblock_ext_addr & root_group_addr bounds (tests 34..41)
fn t34(s:ints) -> ints = __l_run_one(set_le64_lo(seed_v2(s), 20, 48, 0, 0, 0), 34, 256, 1);
fn t35(s:ints) -> ints = __l_run_one(set_le64_lo(seed_v2(s), 20, 47, 0, 0, 0), 35, 256, 0);
fn t36(s:ints) -> ints = __l_run_one(set_le64_lo(seed_v2(s), 20, 0, 1, 0, 0), 36, 256, 0);
fn t37(s:ints) -> ints = __l_run_one(set_le64_lo(seed_v2(s), 36, 47, 0, 0, 0), 37, 256, 0);
fn t38(s:ints) -> ints = __l_run_one(set_le64_lo(seed_v2(s), 36, 255, 0, 0, 0), 38, 256, 1);
fn t39(s:ints) -> ints = __l_run_one(set_le64_lo(seed_v2(s), 36, 0, 1, 0, 0), 39, 256, 0);
fn t40(s:ints) -> ints = __l_run_one(set_le64_undef(seed_v2(s), 36), 40, 256, 1);
fn t41(s:ints) -> ints = __l_run_one(ints_set(seed_v2(s), 40, 1), 41, 256, 0);

// Batch 6: v0 root_group_addr, eof_addr, overflow, and O=4 bad base (tests 42..47)
fn t42(s:ints) -> ints = __l_run_one(set_le64_lo(seed_v0(s), 64, 95, 0, 0, 0), 42, 256, 0);
fn t43(s:ints) -> ints = __l_run_one(set_le64_lo(seed_v0(s), 64, 96, 0, 0, 0), 43, 256, 1);
fn t44(s:ints) -> ints = __l_run_one(set_le64_undef(seed_v0(s), 64), 44, 256, 1);
fn t45(s:ints) -> ints = __l_run_one(set_le64_lo(seed_v0(s), 64, 0, 1, 0, 0), 45, 256, 0);
fn t46(s:ints) -> ints = __l_run_one(ints_set(seed_v0(s), 44, 1), 46, 256, 0);
fn t47(s:ints) -> ints = __l_run_one(set_le32(seed_v2_o4(s), 12, 8, 0, 0, 0), 47, 128, 0);

fn run_b1(s:ints) -> ints = t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))));
fn run_b2(s:ints) -> ints = t19(t18(t17(t16(t15(t14(t13(t12(t11(t10(s))))))))));
fn run_b3(s:ints) -> ints = t25(t24(t23(t22(t21(t20(s))))));
fn run_b4(s:ints) -> ints = t33(t32(t31(t30(t29(t28(t27(t26(s))))))));
fn run_b5(s:ints) -> ints = t41(t40(t39(t38(t37(t36(t35(t34(s))))))));
fn run_b6(s:ints) -> ints = t47(t46(t45(t44(t43(t42(s))))));

// Summary tag: magic_tag = 0x48444635 ("HDF5" = 1212433973), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(
    ints_set(
      ints_set(s, 7936, 0),
      7942, 1212433973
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
