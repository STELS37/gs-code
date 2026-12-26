// Pure-GS zero-libc Linux ext2/ext3/ext4 Superblock Security Guard
// Strict linear s:ints, zero recursion, zero nested iterate, zero libc.
// Avoids signed i32 bit-31 shifts (LE32 read via 16-bit halves).
// ABI: region=8192 int32s (32768 B), summary at s[7936..7943] (offset 31744)
// Summary: (err=0, total, passed, failed, max_err_code=16, abi_ver=1, magic=0x45585434 "EXT4", det_ok)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b_at(s:ints, base:int, off:int) -> int = r(s, base + off);
fn le16(s:ints, base:int, off:int) -> int = b_at(s, base, off) + b_at(s, base, off + 1) * 256;

fn u32_zero(s:ints, base:int, off:int) -> int =
  (le16(s, base, off) == 0 && le16(s, base, off + 2) == 0) ? 1 : 0;

// Returns 1 if unsigned LE32 at off a > unsigned LE32 at off b
fn u32_gt(s:ints, base:int, a:int, b:int) -> int =
  (le16(s, base, a + 2) > le16(s, base, b + 2)) ? 1 :
  (le16(s, base, a + 2) < le16(s, base, b + 2) ? 0 :
  (le16(s, base, a) > le16(s, base, b) ? 1 : 0));

fn inode_sz_ok(sz:int) -> int =
  (sz == 128 || sz == 256 || sz == 512 || sz == 1024) ? 1 : 0;

fn state_ok(st:int) -> int = (st == 1 || st == 2 || st == 4) ? 1 : 0;
fn errors_ok(er:int) -> int = (er == 1 || er == 2 || er == 3) ? 1 : 0;

fn check_features(s:ints, base:int) -> int =
  (u32_zero(s, base, 76) == 1) ?
    ((u32_zero(s, base, 92) == 0 || u32_zero(s, base, 96) == 0 || u32_zero(s, base, 100) == 0) ? 16 : 0) :
    (((le16(s, base, 96) / 128) % 2 == 1 && le16(s, base, 254) < 64) ? 16 : 0);

fn check_ext4_geom(s:ints, base:int) -> int =
  (u32_zero(s, base, 0) == 1) ? 8 :
  (u32_zero(s, base, 4) == 1 ? 9 :
  (u32_gt(s, base, 8, 4) == 1 ? 10 :
  (u32_gt(s, base, 12, 4) == 1 ? 11 :
  (u32_gt(s, base, 16, 0) == 1 ? 12 :
  (u32_zero(s, base, 32) == 1 ? 13 :
  (u32_zero(s, base, 40) == 1 ? 14 :
  ((le16(s, base, 76) >= 1 && inode_sz_ok(le16(s, base, 88)) == 0) ? 15 :
  check_features(s, base))))))));

fn check_ext4_hdr(s:ints, base:int) -> int =
  (le16(s, base, 26) != 0 || le16(s, base, 24) > 6) ? 3 :
  (((le16(s, base, 24) == 0 && (le16(s, base, 20) != 1 || le16(s, base, 22) != 0)) ||
    (le16(s, base, 24) > 0 && (le16(s, base, 20) != 0 || le16(s, base, 22) != 0))) ? 4 :
  ((le16(s, base, 78) != 0 || le16(s, base, 76) > 1) ? 5 :
  (state_ok(le16(s, base, 58)) == 0 ? 6 :
  (errors_ok(le16(s, base, 60)) == 0 ? 7 :
  check_ext4_geom(s, base)))));

fn verify_ext4(s:ints, base:int, buf_len:int) -> int =
  (buf_len < 1024) ? 1 :
  (le16(s, base, 56) != 61267 ? 2 :
  check_ext4_hdr(s, base));

fn record_res_b(s:ints, i:int, ok:int) -> ints =
  w(w(w(s, 7700 + i, ok), 7938, r(s, 7938) + ok), 7939, r(s, 7939) + (1 - ok));

fn record_res(s:ints, i:int, got:int, exp:int) -> ints =
  record_res_b(w(s, 7600 + i, got), i, (got == exp) ? 1 : 0);

fn init_base(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 2, 1), 6, 4), 8, 51), 9, 51), 12, 64), 13, 13), 14, 3), 16, 232), 17, 253), 24, 2), 33, 128), 41, 32), 56, 83), 57, 239), 58, 1), 60, 1), 76, 1), 89, 1), 92, 60), 96, 194), 97, 2), 100, 123), 254, 64);
fn patch_1(s:ints) -> ints = s;
fn restore_1(s:ints) -> ints = s;
fn run_c1(s:ints) -> ints = record_res(s, 0, verify_ext4(s, 0, 1024), 0);
fn step_1(s:ints) -> ints = restore_1(run_c1(patch_1(s)));
fn patch_2(s:ints) -> ints = w(w(s, 20, 1), 24, 0);
fn restore_2(s:ints) -> ints = w(w(s, 20, 0), 24, 2);
fn run_c2(s:ints) -> ints = record_res(s, 1, verify_ext4(s, 0, 1024), 0);
fn step_2(s:ints) -> ints = restore_2(run_c2(patch_2(s)));
fn patch_3(s:ints) -> ints = w(s, 24, 1);
fn restore_3(s:ints) -> ints = w(s, 24, 2);
fn run_c3(s:ints) -> ints = record_res(s, 2, verify_ext4(s, 0, 1024), 0);
fn step_3(s:ints) -> ints = restore_3(run_c3(patch_3(s)));
fn patch_4(s:ints) -> ints = w(s, 24, 3);
fn restore_4(s:ints) -> ints = w(s, 24, 2);
fn run_c4(s:ints) -> ints = record_res(s, 3, verify_ext4(s, 0, 1024), 0);
fn step_4(s:ints) -> ints = restore_4(run_c4(patch_4(s)));
fn patch_5(s:ints) -> ints = w(s, 24, 4);
fn restore_5(s:ints) -> ints = w(s, 24, 2);
fn run_c5(s:ints) -> ints = record_res(s, 4, verify_ext4(s, 0, 1024), 0);
fn step_5(s:ints) -> ints = restore_5(run_c5(patch_5(s)));
fn patch_6(s:ints) -> ints = w(s, 24, 5);
fn restore_6(s:ints) -> ints = w(s, 24, 2);
fn run_c6(s:ints) -> ints = record_res(s, 5, verify_ext4(s, 0, 1024), 0);
fn step_6(s:ints) -> ints = restore_6(run_c6(patch_6(s)));
fn patch_7(s:ints) -> ints = w(s, 24, 6);
fn restore_7(s:ints) -> ints = w(s, 24, 2);
fn run_c7(s:ints) -> ints = record_res(s, 6, verify_ext4(s, 0, 1024), 0);
fn step_7(s:ints) -> ints = restore_7(run_c7(patch_7(s)));
fn patch_8(s:ints) -> ints = w(s, 58, 2);
fn restore_8(s:ints) -> ints = w(s, 58, 1);
fn run_c8(s:ints) -> ints = record_res(s, 7, verify_ext4(s, 0, 1024), 0);
fn step_8(s:ints) -> ints = restore_8(run_c8(patch_8(s)));
fn patch_9(s:ints) -> ints = w(s, 58, 4);
fn restore_9(s:ints) -> ints = w(s, 58, 1);
fn run_c9(s:ints) -> ints = record_res(s, 8, verify_ext4(s, 0, 1024), 0);
fn step_9(s:ints) -> ints = restore_9(run_c9(patch_9(s)));
fn patch_10(s:ints) -> ints = w(s, 60, 2);
fn restore_10(s:ints) -> ints = w(s, 60, 1);
fn run_c10(s:ints) -> ints = record_res(s, 9, verify_ext4(s, 0, 1024), 0);
fn step_10(s:ints) -> ints = restore_10(run_c10(patch_10(s)));
fn patch_11(s:ints) -> ints = w(s, 60, 3);
fn restore_11(s:ints) -> ints = w(s, 60, 1);
fn run_c11(s:ints) -> ints = record_res(s, 10, verify_ext4(s, 0, 1024), 0);
fn step_11(s:ints) -> ints = restore_11(run_c11(patch_11(s)));
fn patch_12(s:ints) -> ints = w(w(w(w(w(w(s, 76, 0), 89, 0), 92, 0), 96, 0), 97, 0), 100, 0);
fn restore_12(s:ints) -> ints = w(w(w(w(w(w(s, 76, 1), 89, 1), 92, 60), 96, 194), 97, 2), 100, 123);
fn run_c12(s:ints) -> ints = record_res(s, 11, verify_ext4(s, 0, 1024), 0);
fn step_12(s:ints) -> ints = restore_12(run_c12(patch_12(s)));
fn patch_13(s:ints) -> ints = w(w(s, 88, 128), 89, 0);
fn restore_13(s:ints) -> ints = w(w(s, 88, 0), 89, 1);
fn run_c13(s:ints) -> ints = record_res(s, 12, verify_ext4(s, 0, 1024), 0);
fn step_13(s:ints) -> ints = restore_13(run_c13(patch_13(s)));
fn patch_14(s:ints) -> ints = w(s, 89, 2);
fn restore_14(s:ints) -> ints = w(s, 89, 1);
fn run_c14(s:ints) -> ints = record_res(s, 13, verify_ext4(s, 0, 1024), 0);
fn step_14(s:ints) -> ints = restore_14(run_c14(patch_14(s)));
fn patch_15(s:ints) -> ints = w(s, 89, 4);
fn restore_15(s:ints) -> ints = w(s, 89, 1);
fn run_c15(s:ints) -> ints = record_res(s, 14, verify_ext4(s, 0, 1024), 0);
fn step_15(s:ints) -> ints = restore_15(run_c15(patch_15(s)));
fn patch_16(s:ints) -> ints = w(w(w(w(w(w(w(w(w(s, 8, 0), 9, 0), 10, 4), 12, 0), 13, 0), 14, 4), 16, 0), 17, 0), 18, 1);
fn restore_16(s:ints) -> ints = w(w(w(w(w(w(w(w(w(s, 8, 51), 9, 51), 10, 0), 12, 64), 13, 13), 14, 3), 16, 232), 17, 253), 18, 0);
fn run_c16(s:ints) -> ints = record_res(s, 15, verify_ext4(s, 0, 1024), 0);
fn step_16(s:ints) -> ints = restore_16(run_c16(patch_16(s)));
fn patch_17(s:ints) -> ints = w(w(w(w(w(w(w(w(w(s, 6, 0), 7, 240), 8, 0), 9, 0), 11, 128), 12, 255), 13, 255), 14, 255), 15, 239);
fn restore_17(s:ints) -> ints = w(w(w(w(w(w(w(w(w(s, 6, 4), 7, 0), 8, 51), 9, 51), 11, 0), 12, 64), 13, 13), 14, 3), 15, 0);
fn run_c17(s:ints) -> ints = record_res(s, 16, verify_ext4(s, 0, 1024), 0);
fn step_17(s:ints) -> ints = restore_17(run_c17(patch_17(s)));
fn patch_18(s:ints) -> ints = w(w(s, 96, 66), 254, 32);
fn restore_18(s:ints) -> ints = w(w(s, 96, 194), 254, 64);
fn run_c18(s:ints) -> ints = record_res(s, 17, verify_ext4(s, 0, 1024), 0);
fn step_18(s:ints) -> ints = restore_18(run_c18(patch_18(s)));
fn patch_19(s:ints) -> ints = s;
fn restore_19(s:ints) -> ints = s;
fn run_c19(s:ints) -> ints = record_res(s, 18, verify_ext4(s, 0, 1023), 1);
fn step_19(s:ints) -> ints = restore_19(run_c19(patch_19(s)));
fn patch_20(s:ints) -> ints = s;
fn restore_20(s:ints) -> ints = s;
fn run_c20(s:ints) -> ints = record_res(s, 19, verify_ext4(s, 0, 0), 1);
fn step_20(s:ints) -> ints = restore_20(run_c20(patch_20(s)));
fn patch_21(s:ints) -> ints = w(s, 56, 82);
fn restore_21(s:ints) -> ints = w(s, 56, 83);
fn run_c21(s:ints) -> ints = record_res(s, 20, verify_ext4(s, 0, 1024), 2);
fn step_21(s:ints) -> ints = restore_21(run_c21(patch_21(s)));
fn patch_22(s:ints) -> ints = w(w(s, 56, 0), 57, 0);
fn restore_22(s:ints) -> ints = w(w(s, 56, 83), 57, 239);
fn run_c22(s:ints) -> ints = record_res(s, 21, verify_ext4(s, 0, 1024), 2);
fn step_22(s:ints) -> ints = restore_22(run_c22(patch_22(s)));
fn patch_23(s:ints) -> ints = w(s, 24, 7);
fn restore_23(s:ints) -> ints = w(s, 24, 2);
fn run_c23(s:ints) -> ints = record_res(s, 22, verify_ext4(s, 0, 1024), 3);
fn step_23(s:ints) -> ints = restore_23(run_c23(patch_23(s)));
fn patch_24(s:ints) -> ints = w(w(s, 24, 0), 26, 1);
fn restore_24(s:ints) -> ints = w(w(s, 24, 2), 26, 0);
fn run_c24(s:ints) -> ints = record_res(s, 23, verify_ext4(s, 0, 1024), 3);
fn step_24(s:ints) -> ints = restore_24(run_c24(patch_24(s)));
fn patch_25(s:ints) -> ints = w(s, 24, 0);
fn restore_25(s:ints) -> ints = w(s, 24, 2);
fn run_c25(s:ints) -> ints = record_res(s, 24, verify_ext4(s, 0, 1024), 4);
fn step_25(s:ints) -> ints = restore_25(run_c25(patch_25(s)));
fn patch_26(s:ints) -> ints = w(s, 20, 1);
fn restore_26(s:ints) -> ints = w(s, 20, 0);
fn run_c26(s:ints) -> ints = record_res(s, 25, verify_ext4(s, 0, 1024), 4);
fn step_26(s:ints) -> ints = restore_26(run_c26(patch_26(s)));
fn patch_27(s:ints) -> ints = w(s, 76, 2);
fn restore_27(s:ints) -> ints = w(s, 76, 1);
fn run_c27(s:ints) -> ints = record_res(s, 26, verify_ext4(s, 0, 1024), 5);
fn step_27(s:ints) -> ints = restore_27(run_c27(patch_27(s)));
fn patch_28(s:ints) -> ints = w(w(s, 76, 0), 78, 1);
fn restore_28(s:ints) -> ints = w(w(s, 76, 1), 78, 0);
fn run_c28(s:ints) -> ints = record_res(s, 27, verify_ext4(s, 0, 1024), 5);
fn step_28(s:ints) -> ints = restore_28(run_c28(patch_28(s)));
fn patch_29(s:ints) -> ints = w(s, 58, 0);
fn restore_29(s:ints) -> ints = w(s, 58, 1);
fn run_c29(s:ints) -> ints = record_res(s, 28, verify_ext4(s, 0, 1024), 6);
fn step_29(s:ints) -> ints = restore_29(run_c29(patch_29(s)));
fn patch_30(s:ints) -> ints = w(s, 58, 3);
fn restore_30(s:ints) -> ints = w(s, 58, 1);
fn run_c30(s:ints) -> ints = record_res(s, 29, verify_ext4(s, 0, 1024), 6);
fn step_30(s:ints) -> ints = restore_30(run_c30(patch_30(s)));
fn patch_31(s:ints) -> ints = w(s, 60, 0);
fn restore_31(s:ints) -> ints = w(s, 60, 1);
fn run_c31(s:ints) -> ints = record_res(s, 30, verify_ext4(s, 0, 1024), 7);
fn step_31(s:ints) -> ints = restore_31(run_c31(patch_31(s)));
fn patch_32(s:ints) -> ints = w(s, 60, 4);
fn restore_32(s:ints) -> ints = w(s, 60, 1);
fn run_c32(s:ints) -> ints = record_res(s, 31, verify_ext4(s, 0, 1024), 7);
fn step_32(s:ints) -> ints = restore_32(run_c32(patch_32(s)));
fn patch_33(s:ints) -> ints = w(s, 2, 0);
fn restore_33(s:ints) -> ints = w(s, 2, 1);
fn run_c33(s:ints) -> ints = record_res(s, 32, verify_ext4(s, 0, 1024), 8);
fn step_33(s:ints) -> ints = restore_33(run_c33(patch_33(s)));
fn patch_34(s:ints) -> ints = w(s, 6, 0);
fn restore_34(s:ints) -> ints = w(s, 6, 4);
fn run_c34(s:ints) -> ints = record_res(s, 33, verify_ext4(s, 0, 1024), 9);
fn step_34(s:ints) -> ints = restore_34(run_c34(patch_34(s)));
fn patch_35(s:ints) -> ints = w(w(w(s, 8, 1), 9, 0), 10, 4);
fn restore_35(s:ints) -> ints = w(w(w(s, 8, 51), 9, 51), 10, 0);
fn run_c35(s:ints) -> ints = record_res(s, 34, verify_ext4(s, 0, 1024), 10);
fn step_35(s:ints) -> ints = restore_35(run_c35(patch_35(s)));
fn patch_36(s:ints) -> ints = w(w(w(s, 8, 0), 9, 0), 11, 128);
fn restore_36(s:ints) -> ints = w(w(w(s, 8, 51), 9, 51), 11, 0);
fn run_c36(s:ints) -> ints = record_res(s, 35, verify_ext4(s, 0, 1024), 10);
fn step_36(s:ints) -> ints = restore_36(run_c36(patch_36(s)));
fn patch_37(s:ints) -> ints = w(w(w(s, 12, 1), 13, 0), 14, 4);
fn restore_37(s:ints) -> ints = w(w(w(s, 12, 64), 13, 13), 14, 3);
fn run_c37(s:ints) -> ints = record_res(s, 36, verify_ext4(s, 0, 1024), 11);
fn step_37(s:ints) -> ints = restore_37(run_c37(patch_37(s)));
fn patch_38(s:ints) -> ints = w(w(w(s, 16, 1), 17, 0), 18, 1);
fn restore_38(s:ints) -> ints = w(w(w(s, 16, 232), 17, 253), 18, 0);
fn run_c38(s:ints) -> ints = record_res(s, 37, verify_ext4(s, 0, 1024), 12);
fn step_38(s:ints) -> ints = restore_38(run_c38(patch_38(s)));
fn patch_39(s:ints) -> ints = w(s, 33, 0);
fn restore_39(s:ints) -> ints = w(s, 33, 128);
fn run_c39(s:ints) -> ints = record_res(s, 38, verify_ext4(s, 0, 1024), 13);
fn step_39(s:ints) -> ints = restore_39(run_c39(patch_39(s)));
fn patch_40(s:ints) -> ints = w(s, 41, 0);
fn restore_40(s:ints) -> ints = w(s, 41, 32);
fn run_c40(s:ints) -> ints = record_res(s, 39, verify_ext4(s, 0, 1024), 14);
fn step_40(s:ints) -> ints = restore_40(run_c40(patch_40(s)));
fn patch_41(s:ints) -> ints = w(w(s, 88, 64), 89, 0);
fn restore_41(s:ints) -> ints = w(w(s, 88, 0), 89, 1);
fn run_c41(s:ints) -> ints = record_res(s, 40, verify_ext4(s, 0, 1024), 15);
fn step_41(s:ints) -> ints = restore_41(run_c41(patch_41(s)));
fn patch_42(s:ints) -> ints = w(s, 88, 128);
fn restore_42(s:ints) -> ints = w(s, 88, 0);
fn run_c42(s:ints) -> ints = record_res(s, 41, verify_ext4(s, 0, 1024), 15);
fn step_42(s:ints) -> ints = restore_42(run_c42(patch_42(s)));
fn patch_43(s:ints) -> ints = w(s, 89, 8);
fn restore_43(s:ints) -> ints = w(s, 89, 1);
fn run_c43(s:ints) -> ints = record_res(s, 42, verify_ext4(s, 0, 1024), 15);
fn step_43(s:ints) -> ints = restore_43(run_c43(patch_43(s)));
fn patch_44(s:ints) -> ints = w(s, 89, 0);
fn restore_44(s:ints) -> ints = w(s, 89, 1);
fn run_c44(s:ints) -> ints = record_res(s, 43, verify_ext4(s, 0, 1024), 15);
fn step_44(s:ints) -> ints = restore_44(run_c44(patch_44(s)));
fn patch_45(s:ints) -> ints = w(w(w(w(w(s, 76, 0), 92, 1), 96, 0), 97, 0), 100, 0);
fn restore_45(s:ints) -> ints = w(w(w(w(w(s, 76, 1), 92, 60), 96, 194), 97, 2), 100, 123);
fn run_c45(s:ints) -> ints = record_res(s, 44, verify_ext4(s, 0, 1024), 16);
fn step_45(s:ints) -> ints = restore_45(run_c45(patch_45(s)));
fn patch_46(s:ints) -> ints = w(s, 254, 32);
fn restore_46(s:ints) -> ints = w(s, 254, 64);
fn run_c46(s:ints) -> ints = record_res(s, 45, verify_ext4(s, 0, 1024), 16);
fn step_46(s:ints) -> ints = restore_46(run_c46(patch_46(s)));
fn grp_0(s:ints) -> ints = step_10(step_9(step_8(step_7(step_6(step_5(step_4(step_3(step_2(step_1(s))))))))));
fn grp_1(s:ints) -> ints = step_20(step_19(step_18(step_17(step_16(step_15(step_14(step_13(step_12(step_11(s))))))))));
fn grp_2(s:ints) -> ints = step_30(step_29(step_28(step_27(step_26(step_25(step_24(step_23(step_22(step_21(s))))))))));
fn grp_3(s:ints) -> ints = step_40(step_39(step_38(step_37(step_36(step_35(step_34(step_33(step_32(step_31(s))))))))));
fn grp_4(s:ints) -> ints = step_46(step_45(step_44(step_43(step_42(step_41(s))))));

fn finalize(s:ints) -> ints =
  w(w(w(w(w(w(s, 7936, r(s, 7939) == 0 ? 0 : 1), 7937, 46), 7940, 16), 7941, 1), 7942, 1163416628), 7943, 1);

fn run_all(s:ints) -> ints = finalize(grp_4(grp_3(grp_2(grp_1(grp_0(s))))));

fn main(s:ints) -> ints = run_all(init_base(w(w(s, 7938, 0), 7939, 0)));
