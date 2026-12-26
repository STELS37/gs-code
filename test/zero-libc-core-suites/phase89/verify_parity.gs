// Pure-GS zero-libc replacement for test/zero-libc-core-suites/phase89/verify_parity.py
// Verifies ELF64 PT_INTERP=0 && PT_DYNAMIC=0 + all 30 parity checks with env={}.

effect(mmap)
fn buf_byte(p:int, i:int) -> int = load_byte(p + i);

effect(mmap)
fn wr32le(b:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(b, off, v & 255) in
  let _1 = buf_set_byte(b + (_0 & 0), off + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b + (_1 & 0), off + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b + (_2 & 0), off + 3, (v >> 24) & 255) in
  _3 & 0;

effect(mmap)
fn wr64le(b:int, off:int, v:int) -> int =
  let _0 = wr32le(b, off, v) in
  let _1 = wr32le(b + (_0 & 0), off + 4, v >> 32) in
  _1 & 0;

effect(mmap)
fn rd16le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

effect(mmap)
fn rd32le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);

effect(mmap)
fn rd64le(b:int, off:int) -> int =
  rd32le(b, off) | (rd32le(b, off + 4) << 32);

effect(mmap, write)
fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);

effect(mmap)
fn streq_step(ctx:int, i:int) -> int =
  let res = rd64le(ctx, 24) in
  res != 0 ? ctx :
  let a = rd64le(ctx, 0) in
  let b = rd64le(ctx, 8) in
  let ba = buf_byte(a, i) in
  let bb = buf_byte(b, i) in
  ba != bb ? (let _w = wr64le(ctx, 24, 2) in ctx + (_w & 0)) :
  ba == 0 ? (let _w = wr64le(ctx, 24, 1) in ctx + (_w & 0)) : ctx;

effect(mmap)
fn c_streq(ctx:int, a:int, b:int) -> int =
  let _0 = wr64le(ctx, 0, a) in
  let _1 = wr64le(ctx + (_0 & 0), 8, b) in
  let _2 = wr64le(ctx + (_1 & 0), 24, 0) in
  let _3 = iterate(streq_step, 128, ctx + (_2 & 0)) in
  rd64le(ctx + (_3 & 0), 24) == 1 ? 1 : 0;

effect(mmap)
fn trim_len_step(ctx:int, i:int) -> int =
  let n = rd64le(ctx, 8) in
  n <= 0 ? ctx :
  let p = rd64le(ctx, 0) in
  let c = buf_byte(p, n - 1) in
  (c == 10 || c == 13 || c == 32 || c == 9) ? (let _w = wr64le(ctx, 8, n - 1) in ctx + (_w & 0)) : ctx;

effect(mmap)
fn eq_bytes_step(ctx:int, i:int) -> int =
  let bad = rd64le(ctx, 24) in
  bad != 0 ? ctx :
  let n = rd64le(ctx, 16) in
  i >= n ? ctx :
  buf_byte(rd64le(ctx, 0), i) != buf_byte(rd64le(ctx, 8), i) ? (let _w = wr64le(ctx, 24, 1) in ctx + (_w & 0)) : ctx;

effect(mmap)
fn bytes_eq(ctx:int, a:int, b:int, n:int) -> int =
  let _0 = wr64le(ctx, 0, a) in
  let _1 = wr64le(ctx + (_0 & 0), 8, b) in
  let _2 = wr64le(ctx + (_1 & 0), 16, n) in
  let _3 = wr64le(ctx + (_2 & 0), 24, 0) in
  let _4 = iterate(eq_bytes_step, n, ctx + (_3 & 0)) in
  rd64le(ctx + (_4 & 0), 24) == 0 ? 1 : 0;

effect(mmap)
fn check_phdr_step(ctx:int, i:int) -> int =
  let bad = rd64le(ctx, 24) in
  bad != 0 ? ctx :
  let phnum = rd64le(ctx, 8) in
  i >= phnum ? ctx :
  let base = rd64le(ctx, 0) in
  let entsz = rd64le(ctx, 16) in
  let pt = rd32le(base, i * entsz) in
  (pt == 3 || pt == 2) ? (let _w = wr64le(ctx, 24, 1) in ctx + (_w & 0)) : ctx;

effect(mmap, fs_ro, read)
fn check_zero_libc_elf(path:int, buf:int, ctx:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? 101 :
  let n = sys_read(fd, buf, 4096) in
  let _c = sys_close(fd + (n & 0)) in
  n < 64 ? 102 :
  (buf_byte(buf, 0) != 127 || buf_byte(buf, 1) != 69 || buf_byte(buf, 2) != 76 || buf_byte(buf, 3) != 70) ? 103 :
  buf_byte(buf, 4) != 2 ? 104 :
  let phoff = rd64le(buf, 32) in
  let entsz = rd16le(buf, 54) in
  let phnum = rd16le(buf, 56) in
  (phoff + phnum * entsz > n || entsz < 32 || phnum <= 0) ? 105 :
  let _0 = wr64le(ctx, 0, buf + phoff) in
  let _1 = wr64le(ctx + (_0 & 0), 8, phnum) in
  let _2 = wr64le(ctx + (_1 & 0), 16, entsz) in
  let _3 = wr64le(ctx + (_2 & 0), 24, 0) in
  let _4 = iterate(check_phdr_step, phnum, ctx + (_3 & 0)) in
  rd64le(ctx + (_4 & 0), 24) != 0 ? 106 : 0;

effect(mmap, fs_ro, proc)
fn spawn_child(path:int, av:int, envp:int, tmpf:int, devn:int) -> int =
  let dw = sys_openat(0 - 100, tmpf, 577, 384) in
  let _d1 = dw >= 0 ? sys_dup2(dw, 1) : 0 in
  let _cw = dw > 2 ? sys_close(dw + (_d1 & 0)) : (_d1 & 0) in
  let dn = sys_openat(0 - 100, devn, 1, 0) in
  let _d2 = dn >= 0 ? sys_dup2(dn + (_cw & 0), 2) : (_cw & 0) in
  let _cn = dn > 2 ? sys_close(dn + (_d2 & 0)) : (_d2 & 0) in
  let dr = sys_openat(0 - 100, devn, 0, 0) in
  let _d0 = dr >= 0 ? sys_dup2(dr + (_cn & 0), 0) : (_cn & 0) in
  let _cr = dr > 2 ? sys_close(dr + (_d0 & 0)) : (_d0 & 0) in
  let _ex = sys_execve(path + (_cr & 0), av, envp) in
  sys_exit(127 + (_ex & 0));

effect(mmap, fs_ro, proc, read)
fn run_and_match(ctx:int, path:int, av:int, envp:int, ws:int, tmpf:int, devn:int, rbuf:int, exp:int, exp_len:int, exp_rc:int) -> int =
  let pid = sys_fork() in
  pid < 0 ? 201 :
  pid == 0 ? spawn_child(path, av, envp, tmpf, devn) :
  let _w0 = wr64le(ws, 0, 0) in
  let wr = sys_wait4(pid, ws + (_w0 & 0), 0, 0) in
  wr < 0 ? 202 :
  let st = rd32le(ws, 0) in
  let sig = st & 127 in
  let rc = (st >> 8) & 255 in
  (sig != 0 || rc != exp_rc) ? 203 :
  let fd = sys_openat(0 - 100, tmpf, 0, 0) in
  fd < 0 ? 204 :
  let n = sys_read(fd, rbuf, 4095) in
  let _c = sys_close(fd + (n & 0)) in
  n < 0 ? 205 :
  let _t0 = wr64le(ctx, 0, rbuf + (_c & 0)) in
  let _t1 = wr64le(ctx + (_t0 & 0), 8, n) in
  let _t2 = iterate(trim_len_step, 8, ctx + (_t1 & 0)) in
  let tn = rd64le(ctx + (_t2 & 0), 8) in
  tn != exp_len ? 206 :
  bytes_eq(ctx, rbuf, exp, exp_len) == 1 ? 0 : 207;

effect(mmap) fn str_harness_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1634234415 | (959997299 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1952542255 | (1600484969 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1701147239 | (1634231150 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1819500404 | (1936024425 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1919902559 | (1634230117 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1936027250 | (1818570355 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, 102) in
  p + (_w12 & 0) - p;
effect(mmap) fn str_tmp_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1886221359 | (1936141871 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1601205855 | (1597585520 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, 7632239) in
  p + (_w2 & 0) - p;
effect(mmap) fn str_devnull_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1986356271 | (1819635247 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 108) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_hdr_ok_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1230127440 | (1381980500 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1280660293 | (808664404 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, 170930991) in
  p + (_w2 & 0) - p;
effect(mmap) fn str_hdr_bad_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1230127440 | (1381980500 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1280660293 | (1095122260 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1881164873 | (1702060392 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, 171522109) in
  p + (_w3 & 0) - p;
effect(mmap) fn str_hdr_elf_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1330791770 | (1112099935 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1380933443 | (1162625857 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1229014589 | (1752178764 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1030058849 | (670008 << 32))) in
  p + (_w3 & 0) - p;
effect(mmap) fn str_hdr_bad_arg_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1028805189 | (1313558101 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1598969679 | (172446273 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, 0) in
  p + (_w2 & 0) - p;
effect(mmap) fn str_flag_selftest_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702047021 | (1702127212 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 29811) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_ok_selftest_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1179403603 | (1414743380 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1396789343 | (1752178771 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (946172769 | (791756089 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, 2609) in
  p + (_w3 & 0) - p;
effect(mmap) fn str_c0_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702047021 | (1702127212 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 29811) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c0_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1179403603 | (1414743380 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1396789343 | (792207443 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, 56) in
  p + (_w2 & 0) - p;
effect(mmap) fn str_c1_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 1701273968) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c1_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 12852) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c1_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 12337) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c1_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 49) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c1_a4_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3158065) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c1_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1701273968 | (3290173 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c2_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 1701273968) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c2_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 48) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c2_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 12337) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c2_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 49) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c2_a4_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3158065) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c2_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1701273968 | (12605 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c3_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 1701273968) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c3_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3750201) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c3_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 12337) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c3_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 49) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c3_a4_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3158065) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c3_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1701273968 | (808464701 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 0) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c4_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 1701273968) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c4_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 6513249) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c4_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 12337) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c4_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 49) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c4_a4_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3158065) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c4_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1701273968 | (3158333 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c5_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1735681390 | (1685217653 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 0) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c5_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (775369265 | (774909488 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 49) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c5_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1651666790 | (1701078121 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 3226990) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c6_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1735681390 | (1685217653 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 0) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c6_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (808333361 | (825110574 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 0) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c6_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1651666790 | (1701078121 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 3226990) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c7_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1735681390 | (1685217653 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 0) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c7_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (775501361 | (775173426 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (775501361 | (3421490 << 32))) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c7_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1651666790 | (1701078121 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 3226990) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c8_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1735681390 | (1685217653 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 0) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c8_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (775042865 | (808334897 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 13614) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c8_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1651666790 | (1701078121 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 3226990) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c9_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1735681390 | (1685217653 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 0) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c9_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (775043377 | (775435825 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 3223089) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c9_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1651666790 | (1701078121 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 3226990) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c10_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1735681390 | (1685217653 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 0) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c10_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (775433784 | (3681848 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c10_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1651666790 | (1701078121 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 3161454) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c11_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1735681390 | (1685217653 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 0) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c11_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (774975025 | (3223089 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c11_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1651666790 | (1701078121 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 3161454) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c12_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1735681390 | (1685217653 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 0) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c12_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (775040561 | (960048691 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 57) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c12_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1651666790 | (1701078121 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 3226990) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c13_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 6645094) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c13_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1768907623 | (110 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c13_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (808465713 | (3158064 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c13_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1935764579 | (1667710323 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (544106863 | (1699114868 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (826110821 | (808465714 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1948266544 | (1986351727 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1702194789 | (808792637 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (540028976 | (1936617315 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1702261349 | (3226980 << 32))) in
  p + (_w6 & 0) - p;
effect(mmap) fn str_c14_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 6645094) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c14_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1634297447 | (116 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c14_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (808464433 | (3158064 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c14_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1935764579 | (1953709427 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1701601889 | (1181709344 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1030972773 | (808464440 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1948266544 | (1986351727 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1702194789 | (808464957 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (540028976 | (1936617315 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1702261349 | (3226980 << 32))) in
  p + (_w6 & 0) - p;
effect(mmap) fn str_c15_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 6645094) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c15_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 1869440356) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c15_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3158069) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c15_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1935764579 | (1701068147 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1948282733 | (1701135983 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (808795507 | (1869881392 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1702258002 | (1030059374 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1868767280 | (1919251310 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1029989750 | (49 << 32))) in
  p + (_w5 & 0) - p;
effect(mmap) fn str_c16_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 1685288295) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c16_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (808464433 | (808464432 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (808464432 | (48 << 32))) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c16_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (808792113 | (808464432 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (808464432 | (48 << 32))) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c16_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (808464433 | (808464432 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 12336) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c16_a4_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (808464433 | (808464437 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 12336) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c16_a5_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 12337) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c16_a6_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3158067) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c16_a7_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3158065) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c16_a8_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 13623) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c16_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1818322280 | (1031366772 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1701978161 | (1852797793 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, 7040829) in
  p + (_w2 & 0) - p;
effect(mmap) fn str_c17_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 1685288295) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c17_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (808464433 | (808464432 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (808464432 | (48 << 32))) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c17_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (808792113 | (808464432 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (808464432 | (48 << 32))) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c17_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (808466489 | (808464432 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 48) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c17_a4_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (808466489 | (808464432 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 48) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c17_a5_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 12337) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c17_a6_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3158067) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c17_a7_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3158065) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c17_a8_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 13623) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c17_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1818322280 | (1031366772 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1701978160 | (1852797793 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1635021629 | (1600482402 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1701864804 | (103 << 32))) in
  p + (_w3 & 0) - p;
effect(mmap) fn str_c18_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 1685288295) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c18_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (808464433 | (808464432 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (808464432 | (48 << 32))) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c18_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (808464441 | (808464432 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 808464432) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c18_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (808464433 | (808464432 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 12336) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c18_a4_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (808464433 | (808464432 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 12336) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c18_a5_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 12337) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c18_a6_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3158067) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c18_a7_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3158065) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c18_a8_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 13623) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c18_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1818322280 | (1031366772 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1701978160 | (1852797793 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1936028221 | (1702261349 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1869116255 | (1634104434 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, 27756) in
  p + (_w4 & 0) - p;
effect(mmap) fn str_c19_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 1685288295) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c19_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (808464433 | (808464432 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (808464432 | (48 << 32))) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c19_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (808792113 | (808464432 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (808464432 | (48 << 32))) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c19_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (808464433 | (808464432 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 12336) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c19_a4_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (808464433 | (808464432 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 12336) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c19_a5_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3223603) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c19_a6_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3158067) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c19_a7_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3158065) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c19_a8_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 13623) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c19_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1818322280 | (1031366772 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1701978160 | (1852797793 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1635021629 | (1868522860 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1818452338 | (101 << 32))) in
  p + (_w3 & 0) - p;
effect(mmap) fn str_c20_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 1685288295) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c20_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (808464433 | (808464432 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (808464432 | (48 << 32))) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c20_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (808792113 | (808464432 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (808464432 | (48 << 32))) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c20_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (808464433 | (808464432 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 12336) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c20_a4_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (942682161 | (808464432 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 12336) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c20_a5_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 12337) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c20_a6_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3158067) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c20_a7_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3158065) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c20_a8_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 13623) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c20_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1818322280 | (1031366772 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1701978160 | (1852797793 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1634889533 | (1600482403 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1702259044 | (1852139378 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, 25955) in
  p + (_w4 & 0) - p;
effect(mmap) fn str_c21_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1633969522 | (29795 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c21_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1701081679 | (842080370 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (909456435 | (544437792 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (875770417 | (3618357 << 32))) in
  p + (_w2 & 0) - p;
effect(mmap) fn str_c21_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1701081679 | (842080370 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (909456435 | (544437792 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (589505315 | (2302755 << 32))) in
  p + (_w2 & 0) - p;
effect(mmap) fn str_c22_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1633969522 | (29795 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c22_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1679847278 | (1953064809 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 115) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c22_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1679847278 | (1953064809 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 115) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c23_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1633969522 | (29795 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c23_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1030646128 | (909588537 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (842216501 | (2175025 << 32))) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c23_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1030646128 | (589505315 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 555950883) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c24_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (913600105 | (52 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c24_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (858927673 | (808597299 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (892876339 | (892811060 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, 3616824) in
  p + (_w2 & 0) - p;
effect(mmap) fn str_c24_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (826108783 | (1818326560 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (842152253 | (842478387 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (943076144 | (926364725 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, 925906997) in
  p + (_w3 & 0) - p;
effect(mmap) fn str_c25_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (913600105 | (52 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c25_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (858927673 | (808597299 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (892876339 | (892811060 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, 3682360) in
  p + (_w2 & 0) - p;
effect(mmap) fn str_c25_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 809331567) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c26_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702060386 | (12851 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c26_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (875770417 | (943142453 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (842084409 | (909456435 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, 809056311) in
  p + (_w2 & 0) - p;
effect(mmap) fn str_c26_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1146766663 | (1447185991 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1412651335 | (1363824465 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1146766663 | (1447185991 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1412651335 | (1363824465 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, 0) in
  p + (_w4 & 0) - p;
effect(mmap) fn str_c27_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702060386 | (12851 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c27_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 7303014) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c27_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1465408077 | (54 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c28_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 6578530) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c28_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 0) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c29_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 6645094) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c29_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1852534389 | (7239535 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c29_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3158065) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c29_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 0) in
  p + (_w0 & 0) - p;

effect(mmap) fn init_strs(base:int) -> int =
  let _i0 = str_harness_init(base + 0 + (0 & 0)) in
  let _i1 = str_tmp_out_init(base + 104 + (_i0 & 0)) in
  let _i2 = str_devnull_init(base + 128 + (_i1 & 0)) in
  let _i3 = str_hdr_ok_init(base + 144 + (_i2 & 0)) in
  let _i4 = str_hdr_bad_init(base + 168 + (_i3 & 0)) in
  let _i5 = str_hdr_elf_init(base + 200 + (_i4 & 0)) in
  let _i6 = str_hdr_bad_arg_init(base + 232 + (_i5 & 0)) in
  let _i7 = str_flag_selftest_init(base + 256 + (_i6 & 0)) in
  let _i8 = str_ok_selftest_init(base + 272 + (_i7 & 0)) in
  let _i9 = str_c0_a0_init(base + 304 + (_i8 & 0)) in
  let _i10 = str_c0_out_init(base + 320 + (_i9 & 0)) in
  let _i11 = str_c1_a0_init(base + 344 + (_i10 & 0)) in
  let _i12 = str_c1_a1_init(base + 352 + (_i11 & 0)) in
  let _i13 = str_c1_a2_init(base + 360 + (_i12 & 0)) in
  let _i14 = str_c1_a3_init(base + 368 + (_i13 & 0)) in
  let _i15 = str_c1_a4_init(base + 376 + (_i14 & 0)) in
  let _i16 = str_c1_out_init(base + 384 + (_i15 & 0)) in
  let _i17 = str_c2_a0_init(base + 392 + (_i16 & 0)) in
  let _i18 = str_c2_a1_init(base + 400 + (_i17 & 0)) in
  let _i19 = str_c2_a2_init(base + 408 + (_i18 & 0)) in
  let _i20 = str_c2_a3_init(base + 416 + (_i19 & 0)) in
  let _i21 = str_c2_a4_init(base + 424 + (_i20 & 0)) in
  let _i22 = str_c2_out_init(base + 432 + (_i21 & 0)) in
  let _i23 = str_c3_a0_init(base + 440 + (_i22 & 0)) in
  let _i24 = str_c3_a1_init(base + 448 + (_i23 & 0)) in
  let _i25 = str_c3_a2_init(base + 456 + (_i24 & 0)) in
  let _i26 = str_c3_a3_init(base + 464 + (_i25 & 0)) in
  let _i27 = str_c3_a4_init(base + 472 + (_i26 & 0)) in
  let _i28 = str_c3_out_init(base + 480 + (_i27 & 0)) in
  let _i29 = str_c4_a0_init(base + 496 + (_i28 & 0)) in
  let _i30 = str_c4_a1_init(base + 504 + (_i29 & 0)) in
  let _i31 = str_c4_a2_init(base + 512 + (_i30 & 0)) in
  let _i32 = str_c4_a3_init(base + 520 + (_i31 & 0)) in
  let _i33 = str_c4_a4_init(base + 528 + (_i32 & 0)) in
  let _i34 = str_c4_out_init(base + 536 + (_i33 & 0)) in
  let _i35 = str_c5_a0_init(base + 544 + (_i34 & 0)) in
  let _i36 = str_c5_a1_init(base + 560 + (_i35 & 0)) in
  let _i37 = str_c5_out_init(base + 576 + (_i36 & 0)) in
  let _i38 = str_c6_a0_init(base + 592 + (_i37 & 0)) in
  let _i39 = str_c6_a1_init(base + 608 + (_i38 & 0)) in
  let _i40 = str_c6_out_init(base + 624 + (_i39 & 0)) in
  let _i41 = str_c7_a0_init(base + 640 + (_i40 & 0)) in
  let _i42 = str_c7_a1_init(base + 656 + (_i41 & 0)) in
  let _i43 = str_c7_out_init(base + 672 + (_i42 & 0)) in
  let _i44 = str_c8_a0_init(base + 688 + (_i43 & 0)) in
  let _i45 = str_c8_a1_init(base + 704 + (_i44 & 0)) in
  let _i46 = str_c8_out_init(base + 720 + (_i45 & 0)) in
  let _i47 = str_c9_a0_init(base + 736 + (_i46 & 0)) in
  let _i48 = str_c9_a1_init(base + 752 + (_i47 & 0)) in
  let _i49 = str_c9_out_init(base + 768 + (_i48 & 0)) in
  let _i50 = str_c10_a0_init(base + 784 + (_i49 & 0)) in
  let _i51 = str_c10_a1_init(base + 800 + (_i50 & 0)) in
  let _i52 = str_c10_out_init(base + 808 + (_i51 & 0)) in
  let _i53 = str_c11_a0_init(base + 824 + (_i52 & 0)) in
  let _i54 = str_c11_a1_init(base + 840 + (_i53 & 0)) in
  let _i55 = str_c11_out_init(base + 848 + (_i54 & 0)) in
  let _i56 = str_c12_a0_init(base + 864 + (_i55 & 0)) in
  let _i57 = str_c12_a1_init(base + 880 + (_i56 & 0)) in
  let _i58 = str_c12_out_init(base + 896 + (_i57 & 0)) in
  let _i59 = str_c13_a0_init(base + 912 + (_i58 & 0)) in
  let _i60 = str_c13_a1_init(base + 920 + (_i59 & 0)) in
  let _i61 = str_c13_a2_init(base + 928 + (_i60 & 0)) in
  let _i62 = str_c13_out_init(base + 936 + (_i61 & 0)) in
  let _i63 = str_c14_a0_init(base + 992 + (_i62 & 0)) in
  let _i64 = str_c14_a1_init(base + 1000 + (_i63 & 0)) in
  let _i65 = str_c14_a2_init(base + 1008 + (_i64 & 0)) in
  let _i66 = str_c14_out_init(base + 1016 + (_i65 & 0)) in
  let _i67 = str_c15_a0_init(base + 1072 + (_i66 & 0)) in
  let _i68 = str_c15_a1_init(base + 1080 + (_i67 & 0)) in
  let _i69 = str_c15_a2_init(base + 1088 + (_i68 & 0)) in
  let _i70 = str_c15_out_init(base + 1096 + (_i69 & 0)) in
  let _i71 = str_c16_a0_init(base + 1144 + (_i70 & 0)) in
  let _i72 = str_c16_a1_init(base + 1152 + (_i71 & 0)) in
  let _i73 = str_c16_a2_init(base + 1168 + (_i72 & 0)) in
  let _i74 = str_c16_a3_init(base + 1184 + (_i73 & 0)) in
  let _i75 = str_c16_a4_init(base + 1200 + (_i74 & 0)) in
  let _i76 = str_c16_a5_init(base + 1216 + (_i75 & 0)) in
  let _i77 = str_c16_a6_init(base + 1224 + (_i76 & 0)) in
  let _i78 = str_c16_a7_init(base + 1232 + (_i77 & 0)) in
  let _i79 = str_c16_a8_init(base + 1240 + (_i78 & 0)) in
  let _i80 = str_c16_out_init(base + 1248 + (_i79 & 0)) in
  let _i81 = str_c17_a0_init(base + 1272 + (_i80 & 0)) in
  let _i82 = str_c17_a1_init(base + 1280 + (_i81 & 0)) in
  let _i83 = str_c17_a2_init(base + 1296 + (_i82 & 0)) in
  let _i84 = str_c17_a3_init(base + 1312 + (_i83 & 0)) in
  let _i85 = str_c17_a4_init(base + 1328 + (_i84 & 0)) in
  let _i86 = str_c17_a5_init(base + 1344 + (_i85 & 0)) in
  let _i87 = str_c17_a6_init(base + 1352 + (_i86 & 0)) in
  let _i88 = str_c17_a7_init(base + 1360 + (_i87 & 0)) in
  let _i89 = str_c17_a8_init(base + 1368 + (_i88 & 0)) in
  let _i90 = str_c17_out_init(base + 1376 + (_i89 & 0)) in
  let _i91 = str_c18_a0_init(base + 1408 + (_i90 & 0)) in
  let _i92 = str_c18_a1_init(base + 1416 + (_i91 & 0)) in
  let _i93 = str_c18_a2_init(base + 1432 + (_i92 & 0)) in
  let _i94 = str_c18_a3_init(base + 1448 + (_i93 & 0)) in
  let _i95 = str_c18_a4_init(base + 1464 + (_i94 & 0)) in
  let _i96 = str_c18_a5_init(base + 1480 + (_i95 & 0)) in
  let _i97 = str_c18_a6_init(base + 1488 + (_i96 & 0)) in
  let _i98 = str_c18_a7_init(base + 1496 + (_i97 & 0)) in
  let _i99 = str_c18_a8_init(base + 1504 + (_i98 & 0)) in
  let _i100 = str_c18_out_init(base + 1512 + (_i99 & 0)) in
  let _i101 = str_c19_a0_init(base + 1552 + (_i100 & 0)) in
  let _i102 = str_c19_a1_init(base + 1560 + (_i101 & 0)) in
  let _i103 = str_c19_a2_init(base + 1576 + (_i102 & 0)) in
  let _i104 = str_c19_a3_init(base + 1592 + (_i103 & 0)) in
  let _i105 = str_c19_a4_init(base + 1608 + (_i104 & 0)) in
  let _i106 = str_c19_a5_init(base + 1624 + (_i105 & 0)) in
  let _i107 = str_c19_a6_init(base + 1632 + (_i106 & 0)) in
  let _i108 = str_c19_a7_init(base + 1640 + (_i107 & 0)) in
  let _i109 = str_c19_a8_init(base + 1648 + (_i108 & 0)) in
  let _i110 = str_c19_out_init(base + 1656 + (_i109 & 0)) in
  let _i111 = str_c20_a0_init(base + 1688 + (_i110 & 0)) in
  let _i112 = str_c20_a1_init(base + 1696 + (_i111 & 0)) in
  let _i113 = str_c20_a2_init(base + 1712 + (_i112 & 0)) in
  let _i114 = str_c20_a3_init(base + 1728 + (_i113 & 0)) in
  let _i115 = str_c20_a4_init(base + 1744 + (_i114 & 0)) in
  let _i116 = str_c20_a5_init(base + 1760 + (_i115 & 0)) in
  let _i117 = str_c20_a6_init(base + 1768 + (_i116 & 0)) in
  let _i118 = str_c20_a7_init(base + 1776 + (_i117 & 0)) in
  let _i119 = str_c20_a8_init(base + 1784 + (_i118 & 0)) in
  let _i120 = str_c20_out_init(base + 1792 + (_i119 & 0)) in
  let _i121 = str_c21_a0_init(base + 1832 + (_i120 & 0)) in
  let _i122 = str_c21_a1_init(base + 1840 + (_i121 & 0)) in
  let _i123 = str_c21_out_init(base + 1864 + (_i122 & 0)) in
  let _i124 = str_c22_a0_init(base + 1888 + (_i123 & 0)) in
  let _i125 = str_c22_a1_init(base + 1896 + (_i124 & 0)) in
  let _i126 = str_c22_out_init(base + 1912 + (_i125 & 0)) in
  let _i127 = str_c23_a0_init(base + 1928 + (_i126 & 0)) in
  let _i128 = str_c23_a1_init(base + 1936 + (_i127 & 0)) in
  let _i129 = str_c23_out_init(base + 1952 + (_i128 & 0)) in
  let _i130 = str_c24_a0_init(base + 1968 + (_i129 & 0)) in
  let _i131 = str_c24_a1_init(base + 1976 + (_i130 & 0)) in
  let _i132 = str_c24_out_init(base + 2000 + (_i131 & 0)) in
  let _i133 = str_c25_a0_init(base + 2032 + (_i132 & 0)) in
  let _i134 = str_c25_a1_init(base + 2040 + (_i133 & 0)) in
  let _i135 = str_c25_out_init(base + 2064 + (_i134 & 0)) in
  let _i136 = str_c26_a0_init(base + 2072 + (_i135 & 0)) in
  let _i137 = str_c26_a1_init(base + 2080 + (_i136 & 0)) in
  let _i138 = str_c26_out_init(base + 2104 + (_i137 & 0)) in
  let _i139 = str_c27_a0_init(base + 2144 + (_i138 & 0)) in
  let _i140 = str_c27_a1_init(base + 2152 + (_i139 & 0)) in
  let _i141 = str_c27_out_init(base + 2160 + (_i140 & 0)) in
  let _i142 = str_c28_a0_init(base + 2168 + (_i141 & 0)) in
  let _i143 = str_c28_out_init(base + 2176 + (_i142 & 0)) in
  let _i144 = str_c29_a0_init(base + 2184 + (_i143 & 0)) in
  let _i145 = str_c29_a1_init(base + 2192 + (_i144 & 0)) in
  let _i146 = str_c29_a2_init(base + 2200 + (_i145 & 0)) in
  let _i147 = str_c29_out_init(base + 2208 + (_i146 & 0)) in
  _i147 & 0;

effect(mmap, fs_ro, proc, read)
fn chk_0(sb:int) -> int =
  let _a0 = wr64le(sb, 2240, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 2248, sb + 304) in
  let _an = wr64le(sb + (_a1 & 0), 2256, 0) in
  let _ev = wr64le(sb + (_an & 0), 2368, 0) in
  run_and_match(sb + 2400 + (_ev & 0), sb + 0, sb + 2240, sb + 2368, sb + 2384, sb + 104, sb + 128, sb + 2496, sb + 320, 17, 0);
effect(mmap, fs_ro, proc, read)
fn chk_1(sb:int) -> int =
  let _a0 = wr64le(sb, 2240, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 2248, sb + 344) in
  let _a2 = wr64le(sb + (_a1 & 0), 2256, sb + 352) in
  let _a3 = wr64le(sb + (_a2 & 0), 2264, sb + 360) in
  let _a4 = wr64le(sb + (_a3 & 0), 2272, sb + 368) in
  let _a5 = wr64le(sb + (_a4 & 0), 2280, sb + 376) in
  let _an = wr64le(sb + (_a5 & 0), 2288, 0) in
  let _ev = wr64le(sb + (_an & 0), 2368, 0) in
  run_and_match(sb + 2400 + (_ev & 0), sb + 0, sb + 2240, sb + 2368, sb + 2384, sb + 104, sb + 128, sb + 2496, sb + 384, 7, 0);
effect(mmap, fs_ro, proc, read)
fn chk_2(sb:int) -> int =
  let _a0 = wr64le(sb, 2240, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 2248, sb + 392) in
  let _a2 = wr64le(sb + (_a1 & 0), 2256, sb + 400) in
  let _a3 = wr64le(sb + (_a2 & 0), 2264, sb + 408) in
  let _a4 = wr64le(sb + (_a3 & 0), 2272, sb + 416) in
  let _a5 = wr64le(sb + (_a4 & 0), 2280, sb + 424) in
  let _an = wr64le(sb + (_a5 & 0), 2288, 0) in
  let _ev = wr64le(sb + (_an & 0), 2368, 0) in
  run_and_match(sb + 2400 + (_ev & 0), sb + 0, sb + 2240, sb + 2368, sb + 2384, sb + 104, sb + 128, sb + 2496, sb + 432, 6, 0);
effect(mmap, fs_ro, proc, read)
fn chk_3(sb:int) -> int =
  let _a0 = wr64le(sb, 2240, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 2248, sb + 440) in
  let _a2 = wr64le(sb + (_a1 & 0), 2256, sb + 448) in
  let _a3 = wr64le(sb + (_a2 & 0), 2264, sb + 456) in
  let _a4 = wr64le(sb + (_a3 & 0), 2272, sb + 464) in
  let _a5 = wr64le(sb + (_a4 & 0), 2280, sb + 472) in
  let _an = wr64le(sb + (_a5 & 0), 2288, 0) in
  let _ev = wr64le(sb + (_an & 0), 2368, 0) in
  run_and_match(sb + 2400 + (_ev & 0), sb + 0, sb + 2240, sb + 2368, sb + 2384, sb + 104, sb + 128, sb + 2496, sb + 480, 8, 0);
effect(mmap, fs_ro, proc, read)
fn chk_4(sb:int) -> int =
  let _a0 = wr64le(sb, 2240, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 2248, sb + 496) in
  let _a2 = wr64le(sb + (_a1 & 0), 2256, sb + 504) in
  let _a3 = wr64le(sb + (_a2 & 0), 2264, sb + 512) in
  let _a4 = wr64le(sb + (_a3 & 0), 2272, sb + 520) in
  let _a5 = wr64le(sb + (_a4 & 0), 2280, sb + 528) in
  let _an = wr64le(sb + (_a5 & 0), 2288, 0) in
  let _ev = wr64le(sb + (_an & 0), 2368, 0) in
  run_and_match(sb + 2400 + (_ev & 0), sb + 0, sb + 2240, sb + 2368, sb + 2384, sb + 104, sb + 128, sb + 2496, sb + 536, 7, 0);
effect(mmap, fs_ro, proc, read)
fn chk_5(sb:int) -> int =
  let _a0 = wr64le(sb, 2240, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 2248, sb + 544) in
  let _a2 = wr64le(sb + (_a1 & 0), 2256, sb + 560) in
  let _an = wr64le(sb + (_a2 & 0), 2264, 0) in
  let _ev = wr64le(sb + (_an & 0), 2368, 0) in
  run_and_match(sb + 2400 + (_ev & 0), sb + 0, sb + 2240, sb + 2368, sb + 2384, sb + 104, sb + 128, sb + 2496, sb + 576, 11, 0);
effect(mmap, fs_ro, proc, read)
fn chk_6(sb:int) -> int =
  let _a0 = wr64le(sb, 2240, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 2248, sb + 592) in
  let _a2 = wr64le(sb + (_a1 & 0), 2256, sb + 608) in
  let _an = wr64le(sb + (_a2 & 0), 2264, 0) in
  let _ev = wr64le(sb + (_an & 0), 2368, 0) in
  run_and_match(sb + 2400 + (_ev & 0), sb + 0, sb + 2240, sb + 2368, sb + 2384, sb + 104, sb + 128, sb + 2496, sb + 624, 11, 0);
effect(mmap, fs_ro, proc, read)
fn chk_7(sb:int) -> int =
  let _a0 = wr64le(sb, 2240, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 2248, sb + 640) in
  let _a2 = wr64le(sb + (_a1 & 0), 2256, sb + 656) in
  let _an = wr64le(sb + (_a2 & 0), 2264, 0) in
  let _ev = wr64le(sb + (_an & 0), 2368, 0) in
  run_and_match(sb + 2400 + (_ev & 0), sb + 0, sb + 2240, sb + 2368, sb + 2384, sb + 104, sb + 128, sb + 2496, sb + 672, 11, 0);
effect(mmap, fs_ro, proc, read)
fn chk_8(sb:int) -> int =
  let _a0 = wr64le(sb, 2240, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 2248, sb + 688) in
  let _a2 = wr64le(sb + (_a1 & 0), 2256, sb + 704) in
  let _an = wr64le(sb + (_a2 & 0), 2264, 0) in
  let _ev = wr64le(sb + (_an & 0), 2368, 0) in
  run_and_match(sb + 2400 + (_ev & 0), sb + 0, sb + 2240, sb + 2368, sb + 2384, sb + 104, sb + 128, sb + 2496, sb + 720, 11, 0);
effect(mmap, fs_ro, proc, read)
fn chk_9(sb:int) -> int =
  let _a0 = wr64le(sb, 2240, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 2248, sb + 736) in
  let _a2 = wr64le(sb + (_a1 & 0), 2256, sb + 752) in
  let _an = wr64le(sb + (_a2 & 0), 2264, 0) in
  let _ev = wr64le(sb + (_an & 0), 2368, 0) in
  run_and_match(sb + 2400 + (_ev & 0), sb + 0, sb + 2240, sb + 2368, sb + 2384, sb + 104, sb + 128, sb + 2496, sb + 768, 11, 0);
effect(mmap, fs_ro, proc, read)
fn chk_10(sb:int) -> int =
  let _a0 = wr64le(sb, 2240, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 2248, sb + 784) in
  let _a2 = wr64le(sb + (_a1 & 0), 2256, sb + 800) in
  let _an = wr64le(sb + (_a2 & 0), 2264, 0) in
  let _ev = wr64le(sb + (_an & 0), 2368, 0) in
  run_and_match(sb + 2400 + (_ev & 0), sb + 0, sb + 2240, sb + 2368, sb + 2384, sb + 104, sb + 128, sb + 2496, sb + 808, 11, 0);
effect(mmap, fs_ro, proc, read)
fn chk_11(sb:int) -> int =
  let _a0 = wr64le(sb, 2240, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 2248, sb + 824) in
  let _a2 = wr64le(sb + (_a1 & 0), 2256, sb + 840) in
  let _an = wr64le(sb + (_a2 & 0), 2264, 0) in
  let _ev = wr64le(sb + (_an & 0), 2368, 0) in
  run_and_match(sb + 2400 + (_ev & 0), sb + 0, sb + 2240, sb + 2368, sb + 2384, sb + 104, sb + 128, sb + 2496, sb + 848, 11, 0);
effect(mmap, fs_ro, proc, read)
fn chk_12(sb:int) -> int =
  let _a0 = wr64le(sb, 2240, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 2248, sb + 864) in
  let _a2 = wr64le(sb + (_a1 & 0), 2256, sb + 880) in
  let _an = wr64le(sb + (_a2 & 0), 2264, 0) in
  let _ev = wr64le(sb + (_an & 0), 2368, 0) in
  run_and_match(sb + 2400 + (_ev & 0), sb + 0, sb + 2240, sb + 2368, sb + 2384, sb + 104, sb + 128, sb + 2496, sb + 896, 11, 0);
effect(mmap, fs_ro, proc, read)
fn chk_13(sb:int) -> int =
  let _a0 = wr64le(sb, 2240, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 2248, sb + 912) in
  let _a2 = wr64le(sb + (_a1 & 0), 2256, sb + 920) in
  let _a3 = wr64le(sb + (_a2 & 0), 2264, sb + 928) in
  let _an = wr64le(sb + (_a3 & 0), 2272, 0) in
  let _ev = wr64le(sb + (_an & 0), 2368, 0) in
  run_and_match(sb + 2400 + (_ev & 0), sb + 0, sb + 2240, sb + 2368, sb + 2384, sb + 104, sb + 128, sb + 2496, sb + 936, 55, 0);
effect(mmap, fs_ro, proc, read)
fn chk_14(sb:int) -> int =
  let _a0 = wr64le(sb, 2240, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 2248, sb + 992) in
  let _a2 = wr64le(sb + (_a1 & 0), 2256, sb + 1000) in
  let _a3 = wr64le(sb + (_a2 & 0), 2264, sb + 1008) in
  let _an = wr64le(sb + (_a3 & 0), 2272, 0) in
  let _ev = wr64le(sb + (_an & 0), 2368, 0) in
  run_and_match(sb + 2400 + (_ev & 0), sb + 0, sb + 2240, sb + 2368, sb + 2384, sb + 104, sb + 128, sb + 2496, sb + 1016, 55, 0);
effect(mmap, fs_ro, proc, read)
fn chk_15(sb:int) -> int =
  let _a0 = wr64le(sb, 2240, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 2248, sb + 1072) in
  let _a2 = wr64le(sb + (_a1 & 0), 2256, sb + 1080) in
  let _a3 = wr64le(sb + (_a2 & 0), 2264, sb + 1088) in
  let _an = wr64le(sb + (_a3 & 0), 2272, 0) in
  let _ev = wr64le(sb + (_an & 0), 2368, 0) in
  run_and_match(sb + 2400 + (_ev & 0), sb + 0, sb + 2240, sb + 2368, sb + 2384, sb + 104, sb + 128, sb + 2496, sb + 1096, 45, 0);
effect(mmap, fs_ro, proc, read)
fn chk_16(sb:int) -> int =
  let _a0 = wr64le(sb, 2240, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 2248, sb + 1144) in
  let _a2 = wr64le(sb + (_a1 & 0), 2256, sb + 1152) in
  let _a3 = wr64le(sb + (_a2 & 0), 2264, sb + 1168) in
  let _a4 = wr64le(sb + (_a3 & 0), 2272, sb + 1184) in
  let _a5 = wr64le(sb + (_a4 & 0), 2280, sb + 1200) in
  let _a6 = wr64le(sb + (_a5 & 0), 2288, sb + 1216) in
  let _a7 = wr64le(sb + (_a6 & 0), 2296, sb + 1224) in
  let _a8 = wr64le(sb + (_a7 & 0), 2304, sb + 1232) in
  let _a9 = wr64le(sb + (_a8 & 0), 2312, sb + 1240) in
  let _an = wr64le(sb + (_a9 & 0), 2320, 0) in
  let _ev = wr64le(sb + (_an & 0), 2368, 0) in
  run_and_match(sb + 2400 + (_ev & 0), sb + 0, sb + 2240, sb + 2368, sb + 2384, sb + 104, sb + 128, sb + 2496, sb + 1248, 19, 0);
effect(mmap, fs_ro, proc, read)
fn chk_17(sb:int) -> int =
  let _a0 = wr64le(sb, 2240, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 2248, sb + 1272) in
  let _a2 = wr64le(sb + (_a1 & 0), 2256, sb + 1280) in
  let _a3 = wr64le(sb + (_a2 & 0), 2264, sb + 1296) in
  let _a4 = wr64le(sb + (_a3 & 0), 2272, sb + 1312) in
  let _a5 = wr64le(sb + (_a4 & 0), 2280, sb + 1328) in
  let _a6 = wr64le(sb + (_a5 & 0), 2288, sb + 1344) in
  let _a7 = wr64le(sb + (_a6 & 0), 2296, sb + 1352) in
  let _a8 = wr64le(sb + (_a7 & 0), 2304, sb + 1360) in
  let _a9 = wr64le(sb + (_a8 & 0), 2312, sb + 1368) in
  let _an = wr64le(sb + (_a9 & 0), 2320, 0) in
  let _ev = wr64le(sb + (_an & 0), 2368, 0) in
  run_and_match(sb + 2400 + (_ev & 0), sb + 0, sb + 2240, sb + 2368, sb + 2384, sb + 104, sb + 128, sb + 2496, sb + 1376, 29, 0);
effect(mmap, fs_ro, proc, read)
fn chk_18(sb:int) -> int =
  let _a0 = wr64le(sb, 2240, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 2248, sb + 1408) in
  let _a2 = wr64le(sb + (_a1 & 0), 2256, sb + 1416) in
  let _a3 = wr64le(sb + (_a2 & 0), 2264, sb + 1432) in
  let _a4 = wr64le(sb + (_a3 & 0), 2272, sb + 1448) in
  let _a5 = wr64le(sb + (_a4 & 0), 2280, sb + 1464) in
  let _a6 = wr64le(sb + (_a5 & 0), 2288, sb + 1480) in
  let _a7 = wr64le(sb + (_a6 & 0), 2296, sb + 1488) in
  let _a8 = wr64le(sb + (_a7 & 0), 2304, sb + 1496) in
  let _a9 = wr64le(sb + (_a8 & 0), 2312, sb + 1504) in
  let _an = wr64le(sb + (_a9 & 0), 2320, 0) in
  let _ev = wr64le(sb + (_an & 0), 2368, 0) in
  run_and_match(sb + 2400 + (_ev & 0), sb + 0, sb + 2240, sb + 2368, sb + 2384, sb + 104, sb + 128, sb + 2496, sb + 1512, 34, 0);
effect(mmap, fs_ro, proc, read)
fn chk_19(sb:int) -> int =
  let _a0 = wr64le(sb, 2240, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 2248, sb + 1552) in
  let _a2 = wr64le(sb + (_a1 & 0), 2256, sb + 1560) in
  let _a3 = wr64le(sb + (_a2 & 0), 2264, sb + 1576) in
  let _a4 = wr64le(sb + (_a3 & 0), 2272, sb + 1592) in
  let _a5 = wr64le(sb + (_a4 & 0), 2280, sb + 1608) in
  let _a6 = wr64le(sb + (_a5 & 0), 2288, sb + 1624) in
  let _a7 = wr64le(sb + (_a6 & 0), 2296, sb + 1632) in
  let _a8 = wr64le(sb + (_a7 & 0), 2304, sb + 1640) in
  let _a9 = wr64le(sb + (_a8 & 0), 2312, sb + 1648) in
  let _an = wr64le(sb + (_a9 & 0), 2320, 0) in
  let _ev = wr64le(sb + (_an & 0), 2368, 0) in
  run_and_match(sb + 2400 + (_ev & 0), sb + 0, sb + 2240, sb + 2368, sb + 2384, sb + 104, sb + 128, sb + 2496, sb + 1656, 29, 0);
effect(mmap, fs_ro, proc, read)
fn chk_20(sb:int) -> int =
  let _a0 = wr64le(sb, 2240, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 2248, sb + 1688) in
  let _a2 = wr64le(sb + (_a1 & 0), 2256, sb + 1696) in
  let _a3 = wr64le(sb + (_a2 & 0), 2264, sb + 1712) in
  let _a4 = wr64le(sb + (_a3 & 0), 2272, sb + 1728) in
  let _a5 = wr64le(sb + (_a4 & 0), 2280, sb + 1744) in
  let _a6 = wr64le(sb + (_a5 & 0), 2288, sb + 1760) in
  let _a7 = wr64le(sb + (_a6 & 0), 2296, sb + 1768) in
  let _a8 = wr64le(sb + (_a7 & 0), 2304, sb + 1776) in
  let _a9 = wr64le(sb + (_a8 & 0), 2312, sb + 1784) in
  let _an = wr64le(sb + (_a9 & 0), 2320, 0) in
  let _ev = wr64le(sb + (_an & 0), 2368, 0) in
  run_and_match(sb + 2400 + (_ev & 0), sb + 0, sb + 2240, sb + 2368, sb + 2384, sb + 104, sb + 128, sb + 2496, sb + 1792, 34, 0);
effect(mmap, fs_ro, proc, read)
fn chk_21(sb:int) -> int =
  let _a0 = wr64le(sb, 2240, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 2248, sb + 1832) in
  let _a2 = wr64le(sb + (_a1 & 0), 2256, sb + 1840) in
  let _an = wr64le(sb + (_a2 & 0), 2264, 0) in
  let _ev = wr64le(sb + (_an & 0), 2368, 0) in
  run_and_match(sb + 2400 + (_ev & 0), sb + 0, sb + 2240, sb + 2368, sb + 2384, sb + 104, sb + 128, sb + 2496, sb + 1864, 23, 0);
effect(mmap, fs_ro, proc, read)
fn chk_22(sb:int) -> int =
  let _a0 = wr64le(sb, 2240, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 2248, sb + 1888) in
  let _a2 = wr64le(sb + (_a1 & 0), 2256, sb + 1896) in
  let _an = wr64le(sb + (_a2 & 0), 2264, 0) in
  let _ev = wr64le(sb + (_an & 0), 2368, 0) in
  run_and_match(sb + 2400 + (_ev & 0), sb + 0, sb + 2240, sb + 2368, sb + 2384, sb + 104, sb + 128, sb + 2496, sb + 1912, 9, 0);
effect(mmap, fs_ro, proc, read)
fn chk_23(sb:int) -> int =
  let _a0 = wr64le(sb, 2240, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 2248, sb + 1928) in
  let _a2 = wr64le(sb + (_a1 & 0), 2256, sb + 1936) in
  let _an = wr64le(sb + (_a2 & 0), 2264, 0) in
  let _ev = wr64le(sb + (_an & 0), 2368, 0) in
  run_and_match(sb + 2400 + (_ev & 0), sb + 0, sb + 2240, sb + 2368, sb + 2384, sb + 104, sb + 128, sb + 2496, sb + 1952, 12, 0);
effect(mmap, fs_ro, proc, read)
fn chk_24(sb:int) -> int =
  let _a0 = wr64le(sb, 2240, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 2248, sb + 1968) in
  let _a2 = wr64le(sb + (_a1 & 0), 2256, sb + 1976) in
  let _an = wr64le(sb + (_a2 & 0), 2264, 0) in
  let _ev = wr64le(sb + (_an & 0), 2368, 0) in
  run_and_match(sb + 2400 + (_ev & 0), sb + 0, sb + 2240, sb + 2368, sb + 2384, sb + 104, sb + 128, sb + 2496, sb + 2000, 28, 0);
effect(mmap, fs_ro, proc, read)
fn chk_25(sb:int) -> int =
  let _a0 = wr64le(sb, 2240, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 2248, sb + 2032) in
  let _a2 = wr64le(sb + (_a1 & 0), 2256, sb + 2040) in
  let _an = wr64le(sb + (_a2 & 0), 2264, 0) in
  let _ev = wr64le(sb + (_an & 0), 2368, 0) in
  run_and_match(sb + 2400 + (_ev & 0), sb + 0, sb + 2240, sb + 2368, sb + 2384, sb + 104, sb + 128, sb + 2496, sb + 2064, 4, 2);
effect(mmap, fs_ro, proc, read)
fn chk_26(sb:int) -> int =
  let _a0 = wr64le(sb, 2240, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 2248, sb + 2072) in
  let _a2 = wr64le(sb + (_a1 & 0), 2256, sb + 2080) in
  let _an = wr64le(sb + (_a2 & 0), 2264, 0) in
  let _ev = wr64le(sb + (_an & 0), 2368, 0) in
  run_and_match(sb + 2400 + (_ev & 0), sb + 0, sb + 2240, sb + 2368, sb + 2384, sb + 104, sb + 128, sb + 2496, sb + 2104, 32, 0);
effect(mmap, fs_ro, proc, read)
fn chk_27(sb:int) -> int =
  let _a0 = wr64le(sb, 2240, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 2248, sb + 2144) in
  let _a2 = wr64le(sb + (_a1 & 0), 2256, sb + 2152) in
  let _an = wr64le(sb + (_a2 & 0), 2264, 0) in
  let _ev = wr64le(sb + (_an & 0), 2368, 0) in
  run_and_match(sb + 2400 + (_ev & 0), sb + 0, sb + 2240, sb + 2368, sb + 2384, sb + 104, sb + 128, sb + 2496, sb + 2160, 5, 0);
effect(mmap, fs_ro, proc, read)
fn chk_28(sb:int) -> int =
  let _a0 = wr64le(sb, 2240, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 2248, sb + 2168) in
  let _an = wr64le(sb + (_a1 & 0), 2256, 0) in
  let _ev = wr64le(sb + (_an & 0), 2368, 0) in
  run_and_match(sb + 2400 + (_ev & 0), sb + 0, sb + 2240, sb + 2368, sb + 2384, sb + 104, sb + 128, sb + 2496, sb + 2176, 0, 2);
effect(mmap, fs_ro, proc, read)
fn chk_29(sb:int) -> int =
  let _a0 = wr64le(sb, 2240, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 2248, sb + 2184) in
  let _a2 = wr64le(sb + (_a1 & 0), 2256, sb + 2192) in
  let _a3 = wr64le(sb + (_a2 & 0), 2264, sb + 2200) in
  let _an = wr64le(sb + (_a3 & 0), 2272, 0) in
  let _ev = wr64le(sb + (_an & 0), 2368, 0) in
  run_and_match(sb + 2400 + (_ev & 0), sb + 0, sb + 2240, sb + 2368, sb + 2384, sb + 104, sb + 128, sb + 2496, sb + 2208, 0, 2);

effect(mmap, fs_ro, proc, read)
fn run_grp_0(sb:int) -> int =
  let _r0 = chk_0(sb + (0 & 0)) in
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
  let _r8 = chk_8(sb + (_r7 & 0)) in
  _r8 != 0 ? _r8 :
  let _r9 = chk_9(sb + (_r8 & 0)) in
  _r9 != 0 ? _r9 :
  _r9 & 0;
effect(mmap, fs_ro, proc, read)
fn run_grp_1(sb:int) -> int =
  let _r10 = chk_10(sb + (0 & 0)) in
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
  let _r16 = chk_16(sb + (_r15 & 0)) in
  _r16 != 0 ? _r16 :
  let _r17 = chk_17(sb + (_r16 & 0)) in
  _r17 != 0 ? _r17 :
  let _r18 = chk_18(sb + (_r17 & 0)) in
  _r18 != 0 ? _r18 :
  let _r19 = chk_19(sb + (_r18 & 0)) in
  _r19 != 0 ? _r19 :
  _r19 & 0;
effect(mmap, fs_ro, proc, read)
fn run_grp_2(sb:int) -> int =
  let _r20 = chk_20(sb + (0 & 0)) in
  _r20 != 0 ? _r20 :
  let _r21 = chk_21(sb + (_r20 & 0)) in
  _r21 != 0 ? _r21 :
  let _r22 = chk_22(sb + (_r21 & 0)) in
  _r22 != 0 ? _r22 :
  let _r23 = chk_23(sb + (_r22 & 0)) in
  _r23 != 0 ? _r23 :
  let _r24 = chk_24(sb + (_r23 & 0)) in
  _r24 != 0 ? _r24 :
  let _r25 = chk_25(sb + (_r24 & 0)) in
  _r25 != 0 ? _r25 :
  let _r26 = chk_26(sb + (_r25 & 0)) in
  _r26 != 0 ? _r26 :
  let _r27 = chk_27(sb + (_r26 & 0)) in
  _r27 != 0 ? _r27 :
  let _r28 = chk_28(sb + (_r27 & 0)) in
  _r28 != 0 ? _r28 :
  let _r29 = chk_29(sb + (_r28 & 0)) in
  _r29 != 0 ? _r29 :
  _r29 & 0;

effect(mmap, fs_ro, proc, read)
fn run_all_cases(sb:int) -> int =
  let _g0 = run_grp_0(sb + (0 & 0)) in
  _g0 != 0 ? _g0 :
  let _g1 = run_grp_1(sb + (_g0 & 0)) in
  _g1 != 0 ? _g1 :
  let _g2 = run_grp_2(sb + (_g1 & 0)) in
  _g2 != 0 ? _g2 :
  _g2 & 0;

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

effect(mmap, fs_ro, proc, read, write)
fn run_main(mem:int) -> int =
  let _si = init_strs(mem) in
  let sb = mem + (_si & 0) in
  let argc = count_argc(sb + 2240) in
  argc >= 2 ? (
    let a1 = argv_ptr(sb + 2240, 1) in
    c_streq(sb + 2496, a1, sb + 256) != 0 ? (
      let _w = fx_write(1, sb + 272, 26) in
      _w & 0
    ) : (
      let _w = fx_write(2, sb + 232, 16) in
      2 + (_w & 0)
    )
  ) :
  let er = check_zero_libc_elf(sb + 0, sb + 2496, sb + 2240) in
  er != 0 ? (let _w = fx_write(2, sb + 200, 31) in 3 + (_w & 0)) :
  let cr = run_all_cases(sb + (er & 0)) in
  cr != 0 ? (let _w = fx_write(2, sb + 168, 28) in 1 + (_w & 0)) :
  (let _w = fx_write(1, sb + 144, 20) in _w & 0);

effect(mmap, fs_ro, proc, read, write)
fn main() -> int = run_main(sys_mmap_rw(16384));
