  let _w12 = wr64le(p + (_w11 & 0), 96, (1953391981 | (1718379822 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, 0) in
  p + (_w13 & 0) - p;

effect(mmap) fn sg_26_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1852387173 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919378804 | (1869182049 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1919364974 | (1668179301 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (762601832 | (762538605 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1869768058 | (1651076141 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1633824611 | (845702004 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1936142135 | (1701996383 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1751346789 | (1834972257 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (2002744170 | (1701604449 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1702059892 | (1701606516 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1953391981 | (7563054 << 32))) in
  p + (_w12 & 0) - p;

effect(mmap)
fn init_grp_0(mem:int) -> int =
  let _s_flag_st = s_flag_st_init(mem + 0) in
  let _s_msg_st = s_msg_st_init(mem + (_s_flag_st & 0) + 16) in
  let _s_msg_ok = s_msg_ok_init(mem + (_s_msg_st & 0) + 80) in
  let _s_msg_bad = s_msg_bad_init(mem + (_s_msg_ok & 0) + 152) in
  let _s_msg_fail = s_msg_fail_init(mem + (_s_msg_bad & 0) + 176) in
  let _se_0 = se_0_init(mem + (_s_msg_fail & 0) + 200) in
  let _sg_0 = sg_0_init(mem + (_se_0 & 0) + 304) in
  let _se_1 = se_1_init(mem + (_sg_0 & 0) + 408) in
  let _sg_1 = sg_1_init(mem + (_se_1 & 0) + 520) in
  let _se_2 = se_2_init(mem + (_sg_1 & 0) + 632) in
  let _sg_2 = sg_2_init(mem + (_se_2 & 0) + 736) in
  let _se_3 = se_3_init(mem + (_sg_2 & 0) + 840) in
  let _sg_3 = sg_3_init(mem + (_se_3 & 0) + 952) in
  let _se_4 = se_4_init(mem + (_sg_3 & 0) + 1064) in
  let _sg_4 = sg_4_init(mem + (_se_4 & 0) + 1168) in
  let _se_5 = se_5_init(mem + (_sg_4 & 0) + 1272) in
  let _sg_5 = sg_5_init(mem + (_se_5 & 0) + 1384) in
  let _se_6 = se_6_init(mem + (_sg_5 & 0) + 1496) in
  let _sg_6 = sg_6_init(mem + (_se_6 & 0) + 1616) in
  let _se_7 = se_7_init(mem + (_sg_6 & 0) + 1736) in
  mem + (_se_7 & 0) - mem;

effect(mmap)
fn init_grp_1(mem:int) -> int =
  let _sg_7 = sg_7_init(mem + 1848) in
  let _se_8 = se_8_init(mem + (_sg_7 & 0) + 1960) in
  let _sg_8 = sg_8_init(mem + (_se_8 & 0) + 2072) in
  let _se_9 = se_9_init(mem + (_sg_8 & 0) + 2184) in
  let _sg_9 = sg_9_init(mem + (_se_9 & 0) + 2304) in
  let _se_10 = se_10_init(mem + (_sg_9 & 0) + 2424) in
  let _sg_10 = sg_10_init(mem + (_se_10 & 0) + 2528) in
  let _se_11 = se_11_init(mem + (_sg_10 & 0) + 2632) in
  let _sg_11 = sg_11_init(mem + (_se_11 & 0) + 2744) in
  let _se_12 = se_12_init(mem + (_sg_11 & 0) + 2856) in
  let _sg_12 = sg_12_init(mem + (_se_12 & 0) + 2968) in
  let _se_13 = se_13_init(mem + (_sg_12 & 0) + 3080) in
  let _sg_13 = sg_13_init(mem + (_se_13 & 0) + 3184) in
  let _se_14 = se_14_init(mem + (_sg_13 & 0) + 3288) in
  let _sg_14 = sg_14_init(mem + (_se_14 & 0) + 3392) in
  let _se_15 = se_15_init(mem + (_sg_14 & 0) + 3488) in
  let _sg_15 = sg_15_init(mem + (_se_15 & 0) + 3592) in
  let _se_16 = se_16_init(mem + (_sg_15 & 0) + 3696) in
  let _sg_16 = sg_16_init(mem + (_se_16 & 0) + 3808) in
  let _se_17 = se_17_init(mem + (_sg_16 & 0) + 3912) in
  mem + (_se_17 & 0) - mem;

effect(mmap)
fn init_grp_2(mem:int) -> int =
  let _sg_17 = sg_17_init(mem + 4024) in
  let _se_18 = se_18_init(mem + (_sg_17 & 0) + 4128) in
  let _sg_18 = sg_18_init(mem + (_se_18 & 0) + 4232) in
  let _se_19 = se_19_init(mem + (_sg_18 & 0) + 4336) in
  let _sg_19 = sg_19_init(mem + (_se_19 & 0) + 4440) in
  let _se_20 = se_20_init(mem + (_sg_19 & 0) + 4536) in
  let _sg_20 = sg_20_init(mem + (_se_20 & 0) + 4632) in
  let _se_21 = se_21_init(mem + (_sg_20 & 0) + 4728) in
  let _sg_21 = sg_21_init(mem + (_se_21 & 0) + 4832) in
  let _se_22 = se_22_init(mem + (_sg_21 & 0) + 4936) in
  let _sg_22 = sg_22_init(mem + (_se_22 & 0) + 5040) in
  let _se_23 = se_23_init(mem + (_sg_22 & 0) + 5144) in
  let _sg_23 = sg_23_init(mem + (_se_23 & 0) + 5248) in
  let _se_24 = se_24_init(mem + (_sg_23 & 0) + 5352) in
  let _sg_24 = sg_24_init(mem + (_se_24 & 0) + 5456) in
  let _se_25 = se_25_init(mem + (_sg_24 & 0) + 5560) in
  let _sg_25 = sg_25_init(mem + (_se_25 & 0) + 5664) in
  let _se_26 = se_26_init(mem + (_sg_25 & 0) + 5768) in
  let _sg_26 = sg_26_init(mem + (_se_26 & 0) + 5880) in
  mem + (_sg_26 & 0) - mem;

effect(mmap)
fn init_strs(mem:int) -> int =
  let _ig0 = init_grp_0(mem) in
  let _ig1 = init_grp_1(mem + (_ig0 & 0)) in
  let _ig2 = init_grp_2(mem + (_ig1 & 0)) in
  mem + (_ig2 & 0) - mem;

effect(mmap, fs_ro, read)
fn chk_0(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 200, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 304 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_1(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 408, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 520 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_2(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 632, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 736 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_3(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 840, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 952 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_4(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 1064, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 1168 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_5(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 1272, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 1384 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_6(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 1496, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 1616 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_7(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 1736, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 1848 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_8(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 1960, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 2072 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_9(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 2184, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 2304 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_10(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 2424, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 2528 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_11(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 2632, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 2744 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_12(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 2856, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 2968 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_13(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 3080, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 3184 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_14(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 3288, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 3392 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_15(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 3488, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 3592 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_16(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 3696, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 3808 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_17(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 3912, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 4024 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_18(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 4128, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 4232 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_19(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 4336, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 4440 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_20(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 4536, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 4632 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_21(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 4728, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 4832 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_22(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 4936, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 5040 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_23(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 5144, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 5248 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_24(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 5352, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 5456 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_25(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 5560, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 5664 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_26(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 5768, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 5880 + (e & 0), sb + 16384);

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
  _r26 & 0;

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
      let _w = fx_write(1, sb + 16, 57) in
      _w & 0
    ) : (
      let _w = fx_write(2, sb + 152, 17) in
      2 + (_w & 0)
    )
  ) :
  let rc = run_all(sb) in
  rc != 0 ? (
    let _w = fx_write(2, sb + 176, 17) in
    1 + (_w & 0)
  ) : (
    let _w = fx_write(1, sb + 80, 68) in
    _w & 0
  );

effect(mmap, fs_ro, read, write)
fn main() -> int = run_main(sys_mmap_rw(32768));
