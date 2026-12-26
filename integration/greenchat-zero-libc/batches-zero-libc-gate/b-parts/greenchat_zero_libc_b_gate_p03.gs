fn init_grp_0(mem:int) -> int =
  let _s_flag_st = s_flag_st_init(mem + 0) in
  let _s_msg_st = s_msg_st_init(mem + (_s_flag_st & 0) + 16) in
  let _s_msg_ok = s_msg_ok_init(mem + (_s_msg_st & 0) + 72) in
  let _s_msg_bad = s_msg_bad_init(mem + (_s_msg_ok & 0) + 144) in
  let _s_msg_fail = s_msg_fail_init(mem + (_s_msg_bad & 0) + 168) in
  let _se_0 = se_0_init(mem + (_s_msg_fail & 0) + 192) in
  let _sg_0 = sg_0_init(mem + (_se_0 & 0) + 288) in
  let _se_1 = se_1_init(mem + (_sg_0 & 0) + 384) in
  let _sg_1 = sg_1_init(mem + (_se_1 & 0) + 480) in
  let _se_2 = se_2_init(mem + (_sg_1 & 0) + 568) in
  let _sg_2 = sg_2_init(mem + (_se_2 & 0) + 672) in
  let _se_3 = se_3_init(mem + (_sg_2 & 0) + 776) in
  let _sg_3 = sg_3_init(mem + (_se_3 & 0) + 872) in
  let _se_4 = se_4_init(mem + (_sg_3 & 0) + 968) in
  let _sg_4 = sg_4_init(mem + (_se_4 & 0) + 1072) in
  let _se_5 = se_5_init(mem + (_sg_4 & 0) + 1168) in
  let _sg_5 = sg_5_init(mem + (_se_5 & 0) + 1272) in
  let _se_6 = se_6_init(mem + (_sg_5 & 0) + 1376) in
  let _sg_6 = sg_6_init(mem + (_se_6 & 0) + 1488) in
  let _se_7 = se_7_init(mem + (_sg_6 & 0) + 1600) in
  mem + (_se_7 & 0) - mem;

effect(mmap)
fn init_grp_1(mem:int) -> int =
  let _sg_7 = sg_7_init(mem + 1712) in
  let _se_8 = se_8_init(mem + (_sg_7 & 0) + 1824) in
  let _sg_8 = sg_8_init(mem + (_se_8 & 0) + 1920) in
  let _se_9 = se_9_init(mem + (_sg_8 & 0) + 2016) in
  let _sg_9 = sg_9_init(mem + (_se_9 & 0) + 2104) in
  let _se_10 = se_10_init(mem + (_sg_9 & 0) + 2192) in
  let _sg_10 = sg_10_init(mem + (_se_10 & 0) + 2296) in
  let _se_11 = se_11_init(mem + (_sg_10 & 0) + 2400) in
  let _sg_11 = sg_11_init(mem + (_se_11 & 0) + 2504) in
  let _se_12 = se_12_init(mem + (_sg_11 & 0) + 2608) in
  let _sg_12 = sg_12_init(mem + (_se_12 & 0) + 2712) in
  let _se_13 = se_13_init(mem + (_sg_12 & 0) + 2816) in
  let _sg_13 = sg_13_init(mem + (_se_13 & 0) + 2912) in
  let _se_14 = se_14_init(mem + (_sg_13 & 0) + 3008) in
  let _sg_14 = sg_14_init(mem + (_se_14 & 0) + 3112) in
  let _se_15 = se_15_init(mem + (_sg_14 & 0) + 3208) in
  let _sg_15 = sg_15_init(mem + (_se_15 & 0) + 3312) in
  let _se_16 = se_16_init(mem + (_sg_15 & 0) + 3416) in
  let _sg_16 = sg_16_init(mem + (_se_16 & 0) + 3512) in
  let _se_17 = se_17_init(mem + (_sg_16 & 0) + 3608) in
  mem + (_se_17 & 0) - mem;

effect(mmap)
fn init_grp_2(mem:int) -> int =
  let _sg_17 = sg_17_init(mem + 3712) in
  let _se_18 = se_18_init(mem + (_sg_17 & 0) + 3816) in
  let _sg_18 = sg_18_init(mem + (_se_18 & 0) + 3912) in
  let _se_19 = se_19_init(mem + (_sg_18 & 0) + 4008) in
  let _sg_19 = sg_19_init(mem + (_se_19 & 0) + 4096) in
  let _se_20 = se_20_init(mem + (_sg_19 & 0) + 4184) in
  let _sg_20 = sg_20_init(mem + (_se_20 & 0) + 4280) in
  let _se_21 = se_21_init(mem + (_sg_20 & 0) + 4376) in
  let _sg_21 = sg_21_init(mem + (_se_21 & 0) + 4472) in
  let _se_22 = se_22_init(mem + (_sg_21 & 0) + 4568) in
  let _sg_22 = sg_22_init(mem + (_se_22 & 0) + 4664) in
  let _se_23 = se_23_init(mem + (_sg_22 & 0) + 4760) in
  let _sg_23 = sg_23_init(mem + (_se_23 & 0) + 4856) in
  let _se_24 = se_24_init(mem + (_sg_23 & 0) + 4952) in
  let _sg_24 = sg_24_init(mem + (_se_24 & 0) + 5048) in
  let _se_25 = se_25_init(mem + (_sg_24 & 0) + 5144) in
  let _sg_25 = sg_25_init(mem + (_se_25 & 0) + 5256) in
  let _se_26 = se_26_init(mem + (_sg_25 & 0) + 5368) in
  let _sg_26 = sg_26_init(mem + (_se_26 & 0) + 5472) in
  let _se_27 = se_27_init(mem + (_sg_26 & 0) + 5568) in
  mem + (_se_27 & 0) - mem;

effect(mmap)
fn init_grp_3(mem:int) -> int =
  let _sg_27 = sg_27_init(mem + 5664) in
  mem + (_sg_27 & 0) - mem;

effect(mmap)
fn init_strs(mem:int) -> int =
  let _ig0 = init_grp_0(mem) in
  let _ig1 = init_grp_1(mem + (_ig0 & 0)) in
  let _ig2 = init_grp_2(mem + (_ig1 & 0)) in
  let _ig3 = init_grp_3(mem + (_ig2 & 0)) in
  mem + (_ig3 & 0) - mem;

effect(mmap, fs_ro, read)
fn chk_0(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 192, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 288 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_1(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 384, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 480 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_2(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 568, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 672 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_3(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 776, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 872 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_4(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 968, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 1072 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_5(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 1168, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 1272 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_6(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 1376, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 1488 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_7(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 1600, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 1712 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_8(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 1824, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 1920 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_9(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 2016, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 2104 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_10(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 2192, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 2296 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_11(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 2400, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 2504 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_12(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 2608, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 2712 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_13(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 2816, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 2912 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_14(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 3008, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 3112 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_15(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 3208, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 3312 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_16(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 3416, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 3512 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_17(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 3608, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 3712 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_18(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 3816, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 3912 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_19(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 4008, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 4096 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_20(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 4184, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 4280 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_21(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 4376, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 4472 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_22(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 4568, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 4664 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_23(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 4760, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 4856 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_24(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 4952, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 5048 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_25(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 5144, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 5256 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_26(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 5368, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 5472 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_27(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 5568, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 5664 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn run_grp_0(sb:int) -> int =
  let _r0 = chk_0(sb) in
  _r0 != 0 ? _r0 :
  let _r1 = chk_1(sb + (_r0 & 0)) in
  _r1 != 0 ? _r1 :
  let _r2 = chk_2(sb + (_r1 & 0)) in
  _r2 != 0 ? _r2 :
  let _r3 = chk_3(sb + (_r2 & 0)) in
  _r3 != 0 ? _r3 :
  let _r4 = chk_4(sb + (_r3 & 0)) in
  _r4 != 0 ? _r4 :
  let _r5 = chk_5(sb + (_r4 & 0)) in
  _r5 != 0 ? _r5 :
  let _r6 = chk_6(sb + (_r5 & 0)) in
  _r6 != 0 ? _r6 :
  let _r7 = chk_7(sb + (_r6 & 0)) in
  _r7 != 0 ? _r7 :
  _r7 & 0;

effect(mmap, fs_ro, read)
fn run_grp_1(sb:int) -> int =
  let _r8 = chk_8(sb) in
  _r8 != 0 ? _r8 :
  let _r9 = chk_9(sb + (_r8 & 0)) in
  _r9 != 0 ? _r9 :
  let _r10 = chk_10(sb + (_r9 & 0)) in
  _r10 != 0 ? _r10 :
  let _r11 = chk_11(sb + (_r10 & 0)) in
  _r11 != 0 ? _r11 :
  let _r12 = chk_12(sb + (_r11 & 0)) in
  _r12 != 0 ? _r12 :
  let _r13 = chk_13(sb + (_r12 & 0)) in
  _r13 != 0 ? _r13 :
  let _r14 = chk_14(sb + (_r13 & 0)) in
  _r14 != 0 ? _r14 :
  let _r15 = chk_15(sb + (_r14 & 0)) in
  _r15 != 0 ? _r15 :
  _r15 & 0;

effect(mmap, fs_ro, read)
fn run_grp_2(sb:int) -> int =
  let _r16 = chk_16(sb) in
  _r16 != 0 ? _r16 :
  let _r17 = chk_17(sb + (_r16 & 0)) in
  _r17 != 0 ? _r17 :
  let _r18 = chk_18(sb + (_r17 & 0)) in
  _r18 != 0 ? _r18 :
  let _r19 = chk_19(sb + (_r18 & 0)) in
  _r19 != 0 ? _r19 :
  let _r20 = chk_20(sb + (_r19 & 0)) in
  _r20 != 0 ? _r20 :
  let _r21 = chk_21(sb + (_r20 & 0)) in
  _r21 != 0 ? _r21 :
  let _r22 = chk_22(sb + (_r21 & 0)) in
  _r22 != 0 ? _r22 :
  let _r23 = chk_23(sb + (_r22 & 0)) in
  _r23 != 0 ? _r23 :
  _r23 & 0;

effect(mmap, fs_ro, read)
fn run_grp_3(sb:int) -> int =
  let _r24 = chk_24(sb) in
  _r24 != 0 ? _r24 :
  let _r25 = chk_25(sb + (_r24 & 0)) in
  _r25 != 0 ? _r25 :
  let _r26 = chk_26(sb + (_r25 & 0)) in
  _r26 != 0 ? _r26 :
  let _r27 = chk_27(sb + (_r26 & 0)) in
  _r27 != 0 ? _r27 :
  _r27 & 0;

effect(mmap, fs_ro, read)
fn run_all(sb:int) -> int =
  let _g0 = run_grp_0(sb) in
  _g0 != 0 ? _g0 :
  let _g1 = run_grp_1(sb + (_g0 & 0)) in
  _g1 != 0 ? _g1 :
  let _g2 = run_grp_2(sb + (_g1 & 0)) in
  _g2 != 0 ? _g2 :
  let _g3 = run_grp_3(sb + (_g2 & 0)) in
  _g3 != 0 ? _g3 :
  _g3 & 0;


effect(mmap)
fn argv_ptr(av:int, i:int) -> int = cli_argv_ptr(i) + (av & 0);

effect(mmap)
fn argc_step(box:int, i:int) -> int =
  rd64le(box, 8) != 0 ? box :
  argv_ptr(box, i) == 0 ? (let _0 = wr64le(box, 0, i) in let _1 = wr64le(box + (_0 & 0), 8, 1) in box + (_1 & 0)) : box;

effect(mmap)
fn count_argc(box:int) -> int =
  let _0 = wr64le(box, 0, 128) in
  let _1 = wr64le(box + (_0 & 0), 8, 0) in
  let _2 = iterate(argc_step, 128, box + (_1 & 0)) in
  rd64le(box + (_2 & 0), 0);

effect(mmap, fs_ro, read, write)
fn run_main(mem:int) -> int =
  let _si = init_strs(mem) in
  let sb = mem + (_si & 0) in
  let argc = count_argc(sb + 20480) in
  argc >= 2 ? (
    let a1 = argv_ptr(sb + 20480, 1) in
    c_streq(sb + 20480, a1, sb + 0) != 0 ? (
      let _w = fx_write(1, sb + 16, 54) in
      _w & 0
    ) : (
      let _w = fx_write(2, sb + 144, 17) in
      2 + (_w & 0)
    )
  ) :
  let rc = run_all(sb) in
  rc != 0 ? (
    let _w = fx_write(2, sb + 168, 17) in
    1 + (_w & 0)
  ) : (
    let _w = fx_write(1, sb + 72, 64) in
    _w & 0
  );

effect(mmap, fs_ro, read, write)
fn main() -> int = run_main(sys_mmap_rw(32768));
