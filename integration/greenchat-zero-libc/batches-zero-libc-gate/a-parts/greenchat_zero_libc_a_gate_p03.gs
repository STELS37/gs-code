fn init_grp_2(mem:int) -> int =
  let _sg_17 = sg_17_init(mem + 3560) in
  let _se_18 = se_18_init(mem + (_sg_17 & 0) + 3656) in
  let _sg_18 = sg_18_init(mem + (_se_18 & 0) + 3752) in
  let _se_19 = se_19_init(mem + (_sg_18 & 0) + 3848) in
  let _sg_19 = sg_19_init(mem + (_se_19 & 0) + 3936) in
  let _se_20 = se_20_init(mem + (_sg_19 & 0) + 4024) in
  let _sg_20 = sg_20_init(mem + (_se_20 & 0) + 4128) in
  let _se_21 = se_21_init(mem + (_sg_20 & 0) + 4232) in
  let _sg_21 = sg_21_init(mem + (_se_21 & 0) + 4320) in
  let _se_22 = se_22_init(mem + (_sg_21 & 0) + 4408) in
  let _sg_22 = sg_22_init(mem + (_se_22 & 0) + 4504) in
  let _se_23 = se_23_init(mem + (_sg_22 & 0) + 4600) in
  let _sg_23 = sg_23_init(mem + (_se_23 & 0) + 4696) in
  let _se_24 = se_24_init(mem + (_sg_23 & 0) + 4792) in
  let _sg_24 = sg_24_init(mem + (_se_24 & 0) + 4896) in
  let _se_25 = se_25_init(mem + (_sg_24 & 0) + 4992) in
  let _sg_25 = sg_25_init(mem + (_se_25 & 0) + 5096) in
  let _se_26 = se_26_init(mem + (_sg_25 & 0) + 5200) in
  let _sg_26 = sg_26_init(mem + (_se_26 & 0) + 5296) in
  let _se_27 = se_27_init(mem + (_sg_26 & 0) + 5392) in
  mem + (_se_27 & 0) - mem;

effect(mmap)
fn init_grp_3(mem:int) -> int =
  let _sg_27 = sg_27_init(mem + 5488) in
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
  check_file_nonempty(sb + 296 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_1(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 400, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 488 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_2(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 576, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 672 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_3(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 768, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 864 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_4(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 960, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 1056 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_5(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 1152, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 1248 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_6(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 1344, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 1440 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_7(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 1536, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 1632 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_8(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 1728, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 1824 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_9(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 1920, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 2016 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_10(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 2112, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 2208 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_11(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 2304, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 2392 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_12(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 2480, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 2576 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_13(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 2672, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 2768 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_14(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 2864, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 2968 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_15(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 3072, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 3176 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_16(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 3272, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 3368 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_17(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 3464, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 3560 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_18(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 3656, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 3752 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_19(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 3848, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 3936 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_20(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 4024, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 4128 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_21(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 4232, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 4320 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_22(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 4408, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 4504 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_23(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 4600, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 4696 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_24(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 4792, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 4896 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_25(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 4992, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 5096 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_26(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 5200, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 5296 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_27(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 5392, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 5488 + (e & 0), sb + 16384);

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
