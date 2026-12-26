// Pure-GS zero-libc replacement for test/zero-libc-core-suites/phase99/verify_parity.py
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
  let _w6 = wr64le(p + (_w5 & 0), 48, (1634234415 | (960062835 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1952542255 | (1600484969 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1601400420 | (1701998435 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1918986335 | (1936942446 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, 1718379822) in
  p + (_w10 & 0) - p;
effect(mmap) fn str_tmp_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1886221359 | (1936141871 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1601205855 | (1597585776 << 32))) in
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
  let _w3 = wr64le(p + (_w2 & 0), 24, 171522365) in
  p + (_w3 & 0) - p;
effect(mmap) fn str_hdr_elf_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1330791770 | (1112099935 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1380933443 | (1162625857 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1229014589 | (1752178764 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1030058849 | (670009 << 32))) in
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
  let _w2 = wr64le(p + (_w1 & 0), 16, (962949985 | (791756089 << 32))) in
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
  let _w0 = wr64le(p, 0, (1919251825 | (121 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c1_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1835104357 | (778398832 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 7171939) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c1_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 49) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c1_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 808859188) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c1_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (875770417 | (808464688 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (825241648 | (808464432 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (808464432 | (808464432 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (892745520 | (825636919 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (808936502 | (892756790 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (859190064 | (1681286710 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (808464432 | (808464688 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, 12592) in
  p + (_w7 & 0) - p;
effect(mmap) fn str_c2_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1919251825 | (121 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c2_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 0) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c2_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 49) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c2_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 48) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c2_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (808464432 | (808464688 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (825241648 | (808464432 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (808464432 | (808464432 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (808464432 | (808464688 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, 12592) in
  p + (_w4 & 0) - p;
effect(mmap) fn str_c3_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1919251825 | (121 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c3_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 46) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c3_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 14386) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c3_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (859125046 | (53 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c3_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1717986918 | (808464688 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (825241648 | (808464432 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (808464432 | (808464432 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (808464432 | (808477489 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, 12592) in
  p + (_w4 & 0) - p;
effect(mmap) fn str_c4_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1919251825 | (121 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c4_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1835104357 | (778398832 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 778923875) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c4_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 49) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c4_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 12852) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c4_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1630679088 | (808464688 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (825241648 | (808464432 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (808464432 | (808464432 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (892745520 | (825636919 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (808936502 | (892756790 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (859190064 | (1681286710 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (808464432 | (808464688 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, 12592) in
  p + (_w7 & 0) - p;
effect(mmap) fn str_c5_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1919251825 | (121 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c5_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1296128069 | (776293456 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 5074755) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c5_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 49) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c5_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 12852) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c5_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1630679088 | (808464688 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (825241648 | (808464432 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (808464432 | (808464432 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (892745520 | (825636919 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (808936502 | (892756790 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (859190064 | (1681286710 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (808464432 | (808464688 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, 12592) in
  p + (_w7 & 0) - p;
effect(mmap) fn str_c6_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1919251825 | (121 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c6_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1919251295 | (1701013878 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1668570926 | (2019896944 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1819307361 | (1868770917 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, 109) in
  p + (_w3 & 0) - p;
effect(mmap) fn str_c6_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 13107) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c6_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3158065) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c6_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (875966512 | (808464688 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (825241648 | (808464432 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (808464432 | (808464432 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1714763824 | (892744503 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (909586999 | (859191606 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (875574582 | (876045877 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (808923958 | (892745520 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (825636919 | (808936502 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (892756790 | (859190064 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1681286710 | (808464432 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (808464690 | (12592 << 32))) in
  p + (_w10 & 0) - p;
effect(mmap) fn str_c7_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1919251825 | (121 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c7_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1633771873 | (1633771873 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1633771873 | (1633771873 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1633771873 | (1633771873 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1633771873 | (1633771873 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1633771873 | (1633771873 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1633771873 | (1633771873 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1633771873 | (1633771873 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1633771873 | (778133857 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, 98) in
  p + (_w8 & 0) - p;
effect(mmap) fn str_c7_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 13873) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c7_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 55) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c7_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (925904944 | (808464688 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (825241648 | (808464432 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (808464432 | (808464432 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (825648691 | (825635126 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (825635126 | (825635126 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (825635126 | (825635126 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (825635126 | (825635126 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (825635126 | (825635126 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (825635126 | (825635126 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (825635126 | (825635126 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (825635126 | (825635126 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (825635126 | (825635126 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (825635126 | (825635126 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (825635126 | (825635126 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, (825635126 | (825635126 << 32))) in
  let _w15 = wr64le(p + (_w14 & 0), 120, (825635126 | (825635126 << 32))) in
  let _w16 = wr64le(p + (_w15 & 0), 128, (825635126 | (825635126 << 32))) in
  let _w17 = wr64le(p + (_w16 & 0), 136, (825635126 | (825635126 << 32))) in
  let _w18 = wr64le(p + (_w17 & 0), 144, (825635126 | (825635126 << 32))) in
  let _w19 = wr64le(p + (_w18 & 0), 152, (842412336 | (808464432 << 32))) in
  let _w20 = wr64le(p + (_w19 & 0), 160, (808464433 | (12592 << 32))) in
  p + (_w20 & 0) - p;
effect(mmap) fn str_c8_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1919251825 | (121 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c8_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (2021161080 | (2021161080 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (2021161080 | (2021161080 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (2021161080 | (2021161080 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2021161080 | (2021161080 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (2021161080 | (2021161080 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (2021161080 | (2021161080 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (2021161080 | (2021161080 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (2021161080 | (779647096 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (2021161080 | (2021161080 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (2021161080 | (2021161080 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (2021161080 | (2021161080 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (2021161080 | (2021161080 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (2021161080 | (2021161080 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (2021161080 | (2021161080 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, (2021161080 | (2021161080 << 32))) in
  let _w15 = wr64le(p + (_w14 & 0), 120, (2021161080 | (779647096 << 32))) in
  let _w16 = wr64le(p + (_w15 & 0), 128, (2021161080 | (2021161080 << 32))) in
  let _w17 = wr64le(p + (_w16 & 0), 136, (2021161080 | (2021161080 << 32))) in
  let _w18 = wr64le(p + (_w17 & 0), 144, (2021161080 | (2021161080 << 32))) in
  let _w19 = wr64le(p + (_w18 & 0), 152, (2021161080 | (2021161080 << 32))) in
  let _w20 = wr64le(p + (_w19 & 0), 160, (2021161080 | (2021161080 << 32))) in
  let _w21 = wr64le(p + (_w20 & 0), 168, (2021161080 | (2021161080 << 32))) in
  let _w22 = wr64le(p + (_w21 & 0), 176, (2021161080 | (2021161080 << 32))) in
  let _w23 = wr64le(p + (_w22 & 0), 184, (2021161080 | (779647096 << 32))) in
  let _w24 = wr64le(p + (_w23 & 0), 192, (2021161080 | (2021161080 << 32))) in
  let _w25 = wr64le(p + (_w24 & 0), 200, (2021161080 | (2021161080 << 32))) in
  let _w26 = wr64le(p + (_w25 & 0), 208, (2021161080 | (2021161080 << 32))) in
  let _w27 = wr64le(p + (_w26 & 0), 216, (2021161080 | (2021161080 << 32))) in
  let _w28 = wr64le(p + (_w27 & 0), 224, (2021161080 | (2021161080 << 32))) in
  let _w29 = wr64le(p + (_w28 & 0), 232, (2021161080 | (2021161080 << 32))) in
  let _w30 = wr64le(p + (_w29 & 0), 240, (2021161080 | (2021161080 << 32))) in
  let _w31 = wr64le(p + (_w30 & 0), 248, (2021161080 | (120 << 32))) in
  p + (_w31 & 0) - p;
effect(mmap) fn str_c8_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 49) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c8_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 49) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c8_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (825241648 | (808464688 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (825241648 | (808464432 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (808464432 | (808464432 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (943154739 | (943142967 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (943142967 | (943142967 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (943142967 | (943142967 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (943142967 | (943142967 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (943142967 | (943142967 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (943142967 | (943142967 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (943142967 | (943142967 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (943142967 | (943142967 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (943142967 | (943142967 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (943142967 | (943142967 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (943142967 | (943142967 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, (943142967 | (943142967 << 32))) in
  let _w15 = wr64le(p + (_w14 & 0), 120, (943142967 | (943142967 << 32))) in
  let _w16 = wr64le(p + (_w15 & 0), 128, (943142967 | (943142967 << 32))) in
  let _w17 = wr64le(p + (_w16 & 0), 136, (943142967 | (943142967 << 32))) in
  let _w18 = wr64le(p + (_w17 & 0), 144, (943142967 | (943142967 << 32))) in
  let _w19 = wr64le(p + (_w18 & 0), 152, (943154739 | (943142967 << 32))) in
  let _w20 = wr64le(p + (_w19 & 0), 160, (943142967 | (943142967 << 32))) in
  let _w21 = wr64le(p + (_w20 & 0), 168, (943142967 | (943142967 << 32))) in
  let _w22 = wr64le(p + (_w21 & 0), 176, (943142967 | (943142967 << 32))) in
  let _w23 = wr64le(p + (_w22 & 0), 184, (943142967 | (943142967 << 32))) in
  let _w24 = wr64le(p + (_w23 & 0), 192, (943142967 | (943142967 << 32))) in
  let _w25 = wr64le(p + (_w24 & 0), 200, (943142967 | (943142967 << 32))) in
  let _w26 = wr64le(p + (_w25 & 0), 208, (943142967 | (943142967 << 32))) in
  let _w27 = wr64le(p + (_w26 & 0), 216, (943142967 | (943142967 << 32))) in
  let _w28 = wr64le(p + (_w27 & 0), 224, (943142967 | (943142967 << 32))) in
  let _w29 = wr64le(p + (_w28 & 0), 232, (943142967 | (943142967 << 32))) in
  let _w30 = wr64le(p + (_w29 & 0), 240, (943142967 | (943142967 << 32))) in
  let _w31 = wr64le(p + (_w30 & 0), 248, (943142967 | (943142967 << 32))) in
  let _w32 = wr64le(p + (_w31 & 0), 256, (943142967 | (943142967 << 32))) in
  let _w33 = wr64le(p + (_w32 & 0), 264, (943142967 | (943142967 << 32))) in
  let _w34 = wr64le(p + (_w33 & 0), 272, (943142967 | (943142967 << 32))) in
  let _w35 = wr64le(p + (_w34 & 0), 280, (943154739 | (943142967 << 32))) in
  let _w36 = wr64le(p + (_w35 & 0), 288, (943142967 | (943142967 << 32))) in
  let _w37 = wr64le(p + (_w36 & 0), 296, (943142967 | (943142967 << 32))) in
  let _w38 = wr64le(p + (_w37 & 0), 304, (943142967 | (943142967 << 32))) in
  let _w39 = wr64le(p + (_w38 & 0), 312, (943142967 | (943142967 << 32))) in
  let _w40 = wr64le(p + (_w39 & 0), 320, (943142967 | (943142967 << 32))) in
  let _w41 = wr64le(p + (_w40 & 0), 328, (943142967 | (943142967 << 32))) in
  let _w42 = wr64le(p + (_w41 & 0), 336, (943142967 | (943142967 << 32))) in
  let _w43 = wr64le(p + (_w42 & 0), 344, (943142967 | (943142967 << 32))) in
  let _w44 = wr64le(p + (_w43 & 0), 352, (943142967 | (943142967 << 32))) in
  let _w45 = wr64le(p + (_w44 & 0), 360, (943142967 | (943142967 << 32))) in
  let _w46 = wr64le(p + (_w45 & 0), 368, (943142967 | (943142967 << 32))) in
  let _w47 = wr64le(p + (_w46 & 0), 376, (943142967 | (943142967 << 32))) in
  let _w48 = wr64le(p + (_w47 & 0), 384, (943142967 | (943142967 << 32))) in
  let _w49 = wr64le(p + (_w48 & 0), 392, (943142967 | (943142967 << 32))) in
  let _w50 = wr64le(p + (_w49 & 0), 400, (943142967 | (943142967 << 32))) in
  let _w51 = wr64le(p + (_w50 & 0), 408, (943154227 | (943142967 << 32))) in
  let _w52 = wr64le(p + (_w51 & 0), 416, (943142967 | (943142967 << 32))) in
  let _w53 = wr64le(p + (_w52 & 0), 424, (943142967 | (943142967 << 32))) in
  let _w54 = wr64le(p + (_w53 & 0), 432, (943142967 | (943142967 << 32))) in
  let _w55 = wr64le(p + (_w54 & 0), 440, (943142967 | (943142967 << 32))) in
  let _w56 = wr64le(p + (_w55 & 0), 448, (943142967 | (943142967 << 32))) in
  let _w57 = wr64le(p + (_w56 & 0), 456, (943142967 | (943142967 << 32))) in
  let _w58 = wr64le(p + (_w57 & 0), 464, (943142967 | (943142967 << 32))) in
  let _w59 = wr64le(p + (_w58 & 0), 472, (943142967 | (943142967 << 32))) in
  let _w60 = wr64le(p + (_w59 & 0), 480, (943142967 | (943142967 << 32))) in
  let _w61 = wr64le(p + (_w60 & 0), 488, (943142967 | (943142967 << 32))) in
  let _w62 = wr64le(p + (_w61 & 0), 496, (943142967 | (943142967 << 32))) in
  let _w63 = wr64le(p + (_w62 & 0), 504, (943142967 | (943142967 << 32))) in
  let _w64 = wr64le(p + (_w63 & 0), 512, (943142967 | (943142967 << 32))) in
  let _w65 = wr64le(p + (_w64 & 0), 520, (943142967 | (943142967 << 32))) in
  let _w66 = wr64le(p + (_w65 & 0), 528, (943142967 | (808464432 << 32))) in
  let _w67 = wr64le(p + (_w66 & 0), 536, (808464688 | (12592 << 32))) in
  p + (_w67 & 0) - p;
effect(mmap) fn str_c9_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1919251825 | (121 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c9_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (779628152 | (779628152 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (779628152 | (779628152 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (779628152 | (779628152 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (779628152 | (779628152 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (779628152 | (779628152 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (779628152 | (779628152 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (779628152 | (779628152 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (779628152 | (779628152 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (779628152 | (779628152 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (779628152 | (779628152 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (779628152 | (779628152 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (779628152 | (779628152 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (779628152 | (779628152 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (779628152 | (779628152 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, (779628152 | (779628152 << 32))) in
  let _w15 = wr64le(p + (_w14 & 0), 120, (779628152 | (779628152 << 32))) in
  let _w16 = wr64le(p + (_w15 & 0), 128, (779628152 | (779628152 << 32))) in
  let _w17 = wr64le(p + (_w16 & 0), 136, (779628152 | (779628152 << 32))) in
  let _w18 = wr64le(p + (_w17 & 0), 144, (779628152 | (779628152 << 32))) in
  let _w19 = wr64le(p + (_w18 & 0), 152, (779628152 | (779628152 << 32))) in
  let _w20 = wr64le(p + (_w19 & 0), 160, (779628152 | (779628152 << 32))) in
  let _w21 = wr64le(p + (_w20 & 0), 168, (779628152 | (779628152 << 32))) in
  let _w22 = wr64le(p + (_w21 & 0), 176, (779628152 | (779628152 << 32))) in
  let _w23 = wr64le(p + (_w22 & 0), 184, (779628152 | (779628152 << 32))) in
  let _w24 = wr64le(p + (_w23 & 0), 192, (779628152 | (779628152 << 32))) in
  let _w25 = wr64le(p + (_w24 & 0), 200, (779628152 | (779628152 << 32))) in
  let _w26 = wr64le(p + (_w25 & 0), 208, (779628152 | (779628152 << 32))) in
  let _w27 = wr64le(p + (_w26 & 0), 216, (779628152 | (779628152 << 32))) in
  let _w28 = wr64le(p + (_w27 & 0), 224, (779628152 | (779628152 << 32))) in
  let _w29 = wr64le(p + (_w28 & 0), 232, (779628152 | (779628152 << 32))) in
  let _w30 = wr64le(p + (_w29 & 0), 240, (779628152 | (779628152 << 32))) in
  let _w31 = wr64le(p + (_w30 & 0), 248, (779628152 | (120 << 32))) in
  p + (_w31 & 0) - p;
effect(mmap) fn str_c9_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 49) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c9_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 50) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c9_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (842018864 | (808464688 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (825241648 | (808464432 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (808464432 | (808464432 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (943141168 | (943141168 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (943141168 | (943141168 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (943141168 | (943141168 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (943141168 | (943141168 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (943141168 | (943141168 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (943141168 | (943141168 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (943141168 | (943141168 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (943141168 | (943141168 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (943141168 | (943141168 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (943141168 | (943141168 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (943141168 | (943141168 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, (943141168 | (943141168 << 32))) in
  let _w15 = wr64le(p + (_w14 & 0), 120, (943141168 | (943141168 << 32))) in
  let _w16 = wr64le(p + (_w15 & 0), 128, (943141168 | (943141168 << 32))) in
  let _w17 = wr64le(p + (_w16 & 0), 136, (943141168 | (943141168 << 32))) in
  let _w18 = wr64le(p + (_w17 & 0), 144, (943141168 | (943141168 << 32))) in
  let _w19 = wr64le(p + (_w18 & 0), 152, (943141168 | (943141168 << 32))) in
  let _w20 = wr64le(p + (_w19 & 0), 160, (943141168 | (943141168 << 32))) in
  let _w21 = wr64le(p + (_w20 & 0), 168, (943141168 | (943141168 << 32))) in
  let _w22 = wr64le(p + (_w21 & 0), 176, (943141168 | (943141168 << 32))) in
  let _w23 = wr64le(p + (_w22 & 0), 184, (943141168 | (943141168 << 32))) in
  let _w24 = wr64le(p + (_w23 & 0), 192, (943141168 | (943141168 << 32))) in
  let _w25 = wr64le(p + (_w24 & 0), 200, (943141168 | (943141168 << 32))) in
  let _w26 = wr64le(p + (_w25 & 0), 208, (943141168 | (943141168 << 32))) in
  let _w27 = wr64le(p + (_w26 & 0), 216, (943141168 | (943141168 << 32))) in
  let _w28 = wr64le(p + (_w27 & 0), 224, (943141168 | (943141168 << 32))) in
  let _w29 = wr64le(p + (_w28 & 0), 232, (943141168 | (943141168 << 32))) in
  let _w30 = wr64le(p + (_w29 & 0), 240, (943141168 | (943141168 << 32))) in
  let _w31 = wr64le(p + (_w30 & 0), 248, (943141168 | (943141168 << 32))) in
  let _w32 = wr64le(p + (_w31 & 0), 256, (943141168 | (943141168 << 32))) in
  let _w33 = wr64le(p + (_w32 & 0), 264, (943141168 | (943141168 << 32))) in
  let _w34 = wr64le(p + (_w33 & 0), 272, (943141168 | (943141168 << 32))) in
  let _w35 = wr64le(p + (_w34 & 0), 280, (943141168 | (943141168 << 32))) in
  let _w36 = wr64le(p + (_w35 & 0), 288, (943141168 | (943141168 << 32))) in
  let _w37 = wr64le(p + (_w36 & 0), 296, (943141168 | (943141168 << 32))) in
  let _w38 = wr64le(p + (_w37 & 0), 304, (943141168 | (943141168 << 32))) in
  let _w39 = wr64le(p + (_w38 & 0), 312, (943141168 | (943141168 << 32))) in
  let _w40 = wr64le(p + (_w39 & 0), 320, (943141168 | (943141168 << 32))) in
  let _w41 = wr64le(p + (_w40 & 0), 328, (943141168 | (943141168 << 32))) in
  let _w42 = wr64le(p + (_w41 & 0), 336, (943141168 | (943141168 << 32))) in
  let _w43 = wr64le(p + (_w42 & 0), 344, (943141168 | (943141168 << 32))) in
  let _w44 = wr64le(p + (_w43 & 0), 352, (943141168 | (943141168 << 32))) in
  let _w45 = wr64le(p + (_w44 & 0), 360, (943141168 | (943141168 << 32))) in
  let _w46 = wr64le(p + (_w45 & 0), 368, (943141168 | (943141168 << 32))) in
  let _w47 = wr64le(p + (_w46 & 0), 376, (943141168 | (943141168 << 32))) in
  let _w48 = wr64le(p + (_w47 & 0), 384, (943141168 | (943141168 << 32))) in
  let _w49 = wr64le(p + (_w48 & 0), 392, (943141168 | (943141168 << 32))) in
  let _w50 = wr64le(p + (_w49 & 0), 400, (943141168 | (943141168 << 32))) in
  let _w51 = wr64le(p + (_w50 & 0), 408, (943141168 | (943141168 << 32))) in
  let _w52 = wr64le(p + (_w51 & 0), 416, (943141168 | (943141168 << 32))) in
  let _w53 = wr64le(p + (_w52 & 0), 424, (943141168 | (943141168 << 32))) in
  let _w54 = wr64le(p + (_w53 & 0), 432, (943141168 | (943141168 << 32))) in
  let _w55 = wr64le(p + (_w54 & 0), 440, (943141168 | (943141168 << 32))) in
  let _w56 = wr64le(p + (_w55 & 0), 448, (943141168 | (943141168 << 32))) in
  let _w57 = wr64le(p + (_w56 & 0), 456, (943141168 | (943141168 << 32))) in
  let _w58 = wr64le(p + (_w57 & 0), 464, (943141168 | (943141168 << 32))) in
  let _w59 = wr64le(p + (_w58 & 0), 472, (943141168 | (943141168 << 32))) in
  let _w60 = wr64le(p + (_w59 & 0), 480, (943141168 | (943141168 << 32))) in
  let _w61 = wr64le(p + (_w60 & 0), 488, (943141168 | (943141168 << 32))) in
  let _w62 = wr64le(p + (_w61 & 0), 496, (943141168 | (943141168 << 32))) in
  let _w63 = wr64le(p + (_w62 & 0), 504, (943141168 | (943141168 << 32))) in
  let _w64 = wr64le(p + (_w63 & 0), 512, (943141168 | (943141168 << 32))) in
  let _w65 = wr64le(p + (_w64 & 0), 520, (943141168 | (943141168 << 32))) in
  let _w66 = wr64le(p + (_w65 & 0), 528, (943141168 | (808464432 << 32))) in
  let _w67 = wr64le(p + (_w66 & 0), 536, (808464688 | (12592 << 32))) in
  p + (_w67 & 0) - p;
effect(mmap) fn str_c10_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1919251825 | (121 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c10_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 11822) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c10_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 49) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c10_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 49) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c10_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 0) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c11_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1919251825 | (121 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c11_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 24878) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c11_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 49) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c11_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 49) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c11_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 0) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c12_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1919251825 | (121 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c12_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 1647193697) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c12_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 49) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c12_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 49) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c12_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 0) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c13_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1919251825 | (121 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c13_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1633771873 | (1633771873 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1633771873 | (1633771873 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1633771873 | (1633771873 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1633771873 | (1633771873 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1633771873 | (1633771873 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1633771873 | (1633771873 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1633771873 | (1633771873 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1633771873 | (1633771873 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, 0) in
  p + (_w8 & 0) - p;
effect(mmap) fn str_c13_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 49) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c13_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 49) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c13_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 0) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c14_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1919251825 | (121 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c14_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (778120801 | (778120801 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (778120801 | (778120801 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (778120801 | (778120801 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (778120801 | (778120801 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (778120801 | (778120801 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (778120801 | (778120801 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (778120801 | (778120801 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (778120801 | (778120801 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (778120801 | (778120801 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (778120801 | (778120801 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (778120801 | (778120801 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (778120801 | (778120801 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (778120801 | (778120801 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (778120801 | (778120801 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, (778120801 | (778120801 << 32))) in
  let _w15 = wr64le(p + (_w14 & 0), 120, (778120801 | (778120801 << 32))) in
  let _w16 = wr64le(p + (_w15 & 0), 128, (778120801 | (778120801 << 32))) in
  let _w17 = wr64le(p + (_w16 & 0), 136, (778120801 | (778120801 << 32))) in
  let _w18 = wr64le(p + (_w17 & 0), 144, (778120801 | (778120801 << 32))) in
  let _w19 = wr64le(p + (_w18 & 0), 152, (778120801 | (778120801 << 32))) in
  let _w20 = wr64le(p + (_w19 & 0), 160, (778120801 | (778120801 << 32))) in
  let _w21 = wr64le(p + (_w20 & 0), 168, (778120801 | (778120801 << 32))) in
  let _w22 = wr64le(p + (_w21 & 0), 176, (778120801 | (778120801 << 32))) in
  let _w23 = wr64le(p + (_w22 & 0), 184, (778120801 | (778120801 << 32))) in
  let _w24 = wr64le(p + (_w23 & 0), 192, (778120801 | (778120801 << 32))) in
  let _w25 = wr64le(p + (_w24 & 0), 200, (778120801 | (778120801 << 32))) in
  let _w26 = wr64le(p + (_w25 & 0), 208, (778120801 | (778120801 << 32))) in
  let _w27 = wr64le(p + (_w26 & 0), 216, (778120801 | (778120801 << 32))) in
  let _w28 = wr64le(p + (_w27 & 0), 224, (778120801 | (778120801 << 32))) in
  let _w29 = wr64le(p + (_w28 & 0), 232, (778120801 | (778120801 << 32))) in
  let _w30 = wr64le(p + (_w29 & 0), 240, (778120801 | (778120801 << 32))) in
  let _w31 = wr64le(p + (_w30 & 0), 248, (778120801 | (778120801 << 32))) in
  let _w32 = wr64le(p + (_w31 & 0), 256, 0) in
  p + (_w32 & 0) - p;
effect(mmap) fn str_c14_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 49) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c14_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 49) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c14_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 0) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c15_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1919251825 | (121 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c15_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (2021161080 | (2021161080 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (2021161080 | (2021161080 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (2021161080 | (2021161080 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2021161080 | (2021161080 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (2021161080 | (2021161080 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (2021161080 | (2021161080 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (2021161080 | (2021161080 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (2021161080 | (779647096 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (2021161080 | (2021161080 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (2021161080 | (2021161080 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (2021161080 | (2021161080 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (2021161080 | (2021161080 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (2021161080 | (2021161080 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (2021161080 | (2021161080 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, (2021161080 | (2021161080 << 32))) in
  let _w15 = wr64le(p + (_w14 & 0), 120, (2021161080 | (779647096 << 32))) in
  let _w16 = wr64le(p + (_w15 & 0), 128, (2021161080 | (2021161080 << 32))) in
  let _w17 = wr64le(p + (_w16 & 0), 136, (2021161080 | (2021161080 << 32))) in
  let _w18 = wr64le(p + (_w17 & 0), 144, (2021161080 | (2021161080 << 32))) in
  let _w19 = wr64le(p + (_w18 & 0), 152, (2021161080 | (2021161080 << 32))) in
  let _w20 = wr64le(p + (_w19 & 0), 160, (2021161080 | (2021161080 << 32))) in
  let _w21 = wr64le(p + (_w20 & 0), 168, (2021161080 | (2021161080 << 32))) in
  let _w22 = wr64le(p + (_w21 & 0), 176, (2021161080 | (2021161080 << 32))) in
  let _w23 = wr64le(p + (_w22 & 0), 184, (2021161080 | (779647096 << 32))) in
  let _w24 = wr64le(p + (_w23 & 0), 192, (2021161080 | (2021161080 << 32))) in
  let _w25 = wr64le(p + (_w24 & 0), 200, (2021161080 | (2021161080 << 32))) in
  let _w26 = wr64le(p + (_w25 & 0), 208, (2021161080 | (2021161080 << 32))) in
  let _w27 = wr64le(p + (_w26 & 0), 216, (2021161080 | (2021161080 << 32))) in
  let _w28 = wr64le(p + (_w27 & 0), 224, (2021161080 | (2021161080 << 32))) in
  let _w29 = wr64le(p + (_w28 & 0), 232, (2021161080 | (2021161080 << 32))) in
  let _w30 = wr64le(p + (_w29 & 0), 240, (2021161080 | (2021161080 << 32))) in
  let _w31 = wr64le(p + (_w30 & 0), 248, (2021161080 | (7895160 << 32))) in
  p + (_w31 & 0) - p;
effect(mmap) fn str_c15_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 49) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c15_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 49) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c15_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 0) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c16_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1919251825 | (121 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c16_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1835104357 | (778398832 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 7171939) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c16_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 49) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c16_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 12589) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c16_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 0) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c17_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1919251825 | (121 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c17_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1835104357 | (778398832 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 7171939) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c17_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 49) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c17_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (859125046 | (54 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c17_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 0) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c18_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1919251825 | (121 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c18_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1835104357 | (778398832 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 7171939) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c18_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 48) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c18_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 49) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c18_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 0) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c19_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1919251825 | (121 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c19_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1835104357 | (778398832 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 7171939) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c19_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (859125046 | (54 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c19_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 49) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c19_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 0) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c20_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1835101809 | (101 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c20_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1296128069 | (776293456 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 776826691) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c20_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (892745520 | (825636919 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (808936502 | (892756790 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (859190064 | (1681286710 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, 12336) in
  p + (_w3 & 0) - p;
effect(mmap) fn str_c21_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1634760805 | (1885299822 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 29300) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c21_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (808464432 | (808464432 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (808464432 | (808464432 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (808464432 | (808464432 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (892745520 | (825636919 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (808936502 | (892756790 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (859190064 | (1681286710 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (811806768 | (25392 << 32))) in
  p + (_w6 & 0) - p;
effect(mmap) fn str_c21_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 13618) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c21_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (892745520 | (825636919 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (808936502 | (892756790 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (859190064 | (1681286710 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, 12336) in
  p + (_w3 & 0) - p;
effect(mmap) fn str_c22_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1634760805 | (1885299822 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 29300) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c22_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (842018915 | (808464483 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 0) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c22_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 48) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c22_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 0) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c23_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1634760805 | (1885299822 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 29300) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c23_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 12387) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c23_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 48) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c23_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 0) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c24_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1768710518 | (1702125924 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1936028255 | (112 << 32))) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c24_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 808859188) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c24_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 808859188) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c24_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (825784368 | (12344 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c24_a4_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 48) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c24_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 19279) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c25_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1768710518 | (1702125924 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1936028255 | (112 << 32))) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c25_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 808859188) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c25_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 808859188) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c25_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (825784368 | (13112 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c25_a4_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 51) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c25_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 19279) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c26_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1768710518 | (1702125924 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1936028255 | (112 << 32))) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c26_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 808859188) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c26_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 825636404) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c26_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (825784368 | (12344 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c26_a4_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 48) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c26_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1096175177 | (4475212 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c27_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1768710518 | (1702125924 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1936028255 | (112 << 32))) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c27_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 808859188) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c27_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 808859188) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c27_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (825260080 | (12336 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c27_a4_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 48) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c27_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1096175177 | (4475212 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c28_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1768710518 | (1702125924 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1936028255 | (112 << 32))) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c28_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 808859188) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c28_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 808859188) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c28_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (825784368 | (12344 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c28_a4_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 52) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c28_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1096175177 | (4475212 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c29_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1852534389 | (1601075055 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 6581603) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c29_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 0) in
  p + (_w0 & 0) - p;

effect(mmap) fn init_strs(base:int) -> int =
  let _i0 = str_harness_init(base + 0 + (0 & 0)) in
  let _i1 = str_tmp_out_init(base + 88 + (_i0 & 0)) in
  let _i2 = str_devnull_init(base + 112 + (_i1 & 0)) in
  let _i3 = str_hdr_ok_init(base + 128 + (_i2 & 0)) in
  let _i4 = str_hdr_bad_init(base + 152 + (_i3 & 0)) in
  let _i5 = str_hdr_elf_init(base + 184 + (_i4 & 0)) in
  let _i6 = str_hdr_bad_arg_init(base + 216 + (_i5 & 0)) in
  let _i7 = str_flag_selftest_init(base + 240 + (_i6 & 0)) in
  let _i8 = str_ok_selftest_init(base + 256 + (_i7 & 0)) in
  let _i9 = str_c0_a0_init(base + 288 + (_i8 & 0)) in
  let _i10 = str_c0_out_init(base + 304 + (_i9 & 0)) in
  let _i11 = str_c1_a0_init(base + 328 + (_i10 & 0)) in
  let _i12 = str_c1_a1_init(base + 336 + (_i11 & 0)) in
  let _i13 = str_c1_a2_init(base + 352 + (_i12 & 0)) in
  let _i14 = str_c1_a3_init(base + 360 + (_i13 & 0)) in
  let _i15 = str_c1_out_init(base + 368 + (_i14 & 0)) in
  let _i16 = str_c2_a0_init(base + 432 + (_i15 & 0)) in
  let _i17 = str_c2_a1_init(base + 440 + (_i16 & 0)) in
  let _i18 = str_c2_a2_init(base + 448 + (_i17 & 0)) in
  let _i19 = str_c2_a3_init(base + 456 + (_i18 & 0)) in
  let _i20 = str_c2_out_init(base + 464 + (_i19 & 0)) in
  let _i21 = str_c3_a0_init(base + 504 + (_i20 & 0)) in
  let _i22 = str_c3_a1_init(base + 512 + (_i21 & 0)) in
  let _i23 = str_c3_a2_init(base + 520 + (_i22 & 0)) in
  let _i24 = str_c3_a3_init(base + 528 + (_i23 & 0)) in
  let _i25 = str_c3_out_init(base + 536 + (_i24 & 0)) in
  let _i26 = str_c4_a0_init(base + 576 + (_i25 & 0)) in
  let _i27 = str_c4_a1_init(base + 584 + (_i26 & 0)) in
  let _i28 = str_c4_a2_init(base + 600 + (_i27 & 0)) in
  let _i29 = str_c4_a3_init(base + 608 + (_i28 & 0)) in
  let _i30 = str_c4_out_init(base + 616 + (_i29 & 0)) in
  let _i31 = str_c5_a0_init(base + 680 + (_i30 & 0)) in
  let _i32 = str_c5_a1_init(base + 688 + (_i31 & 0)) in
  let _i33 = str_c5_a2_init(base + 704 + (_i32 & 0)) in
  let _i34 = str_c5_a3_init(base + 712 + (_i33 & 0)) in
  let _i35 = str_c5_out_init(base + 720 + (_i34 & 0)) in
  let _i36 = str_c6_a0_init(base + 784 + (_i35 & 0)) in
  let _i37 = str_c6_a1_init(base + 792 + (_i36 & 0)) in
  let _i38 = str_c6_a2_init(base + 824 + (_i37 & 0)) in
  let _i39 = str_c6_a3_init(base + 832 + (_i38 & 0)) in
  let _i40 = str_c6_out_init(base + 840 + (_i39 & 0)) in
  let _i41 = str_c7_a0_init(base + 928 + (_i40 & 0)) in
  let _i42 = str_c7_a1_init(base + 936 + (_i41 & 0)) in
  let _i43 = str_c7_a2_init(base + 1008 + (_i42 & 0)) in
  let _i44 = str_c7_a3_init(base + 1016 + (_i43 & 0)) in
  let _i45 = str_c7_out_init(base + 1024 + (_i44 & 0)) in
  let _i46 = str_c8_a0_init(base + 1192 + (_i45 & 0)) in
  let _i47 = str_c8_a1_init(base + 1200 + (_i46 & 0)) in
  let _i48 = str_c8_a2_init(base + 1456 + (_i47 & 0)) in
  let _i49 = str_c8_a3_init(base + 1464 + (_i48 & 0)) in
  let _i50 = str_c8_out_init(base + 1472 + (_i49 & 0)) in
  let _i51 = str_c9_a0_init(base + 2016 + (_i50 & 0)) in
  let _i52 = str_c9_a1_init(base + 2024 + (_i51 & 0)) in
  let _i53 = str_c9_a2_init(base + 2280 + (_i52 & 0)) in
  let _i54 = str_c9_a3_init(base + 2288 + (_i53 & 0)) in
  let _i55 = str_c9_out_init(base + 2296 + (_i54 & 0)) in
  let _i56 = str_c10_a0_init(base + 2840 + (_i55 & 0)) in
  let _i57 = str_c10_a1_init(base + 2848 + (_i56 & 0)) in
  let _i58 = str_c10_a2_init(base + 2856 + (_i57 & 0)) in
  let _i59 = str_c10_a3_init(base + 2864 + (_i58 & 0)) in
  let _i60 = str_c10_out_init(base + 2872 + (_i59 & 0)) in
  let _i61 = str_c11_a0_init(base + 2880 + (_i60 & 0)) in
  let _i62 = str_c11_a1_init(base + 2888 + (_i61 & 0)) in
  let _i63 = str_c11_a2_init(base + 2896 + (_i62 & 0)) in
  let _i64 = str_c11_a3_init(base + 2904 + (_i63 & 0)) in
  let _i65 = str_c11_out_init(base + 2912 + (_i64 & 0)) in
  let _i66 = str_c12_a0_init(base + 2920 + (_i65 & 0)) in
  let _i67 = str_c12_a1_init(base + 2928 + (_i66 & 0)) in
  let _i68 = str_c12_a2_init(base + 2936 + (_i67 & 0)) in
  let _i69 = str_c12_a3_init(base + 2944 + (_i68 & 0)) in
  let _i70 = str_c12_out_init(base + 2952 + (_i69 & 0)) in
  let _i71 = str_c13_a0_init(base + 2960 + (_i70 & 0)) in
  let _i72 = str_c13_a1_init(base + 2968 + (_i71 & 0)) in
  let _i73 = str_c13_a2_init(base + 3040 + (_i72 & 0)) in
  let _i74 = str_c13_a3_init(base + 3048 + (_i73 & 0)) in
  let _i75 = str_c13_out_init(base + 3056 + (_i74 & 0)) in
  let _i76 = str_c14_a0_init(base + 3064 + (_i75 & 0)) in
  let _i77 = str_c14_a1_init(base + 3072 + (_i76 & 0)) in
  let _i78 = str_c14_a2_init(base + 3336 + (_i77 & 0)) in
  let _i79 = str_c14_a3_init(base + 3344 + (_i78 & 0)) in
  let _i80 = str_c14_out_init(base + 3352 + (_i79 & 0)) in
  let _i81 = str_c15_a0_init(base + 3360 + (_i80 & 0)) in
  let _i82 = str_c15_a1_init(base + 3368 + (_i81 & 0)) in
  let _i83 = str_c15_a2_init(base + 3624 + (_i82 & 0)) in
  let _i84 = str_c15_a3_init(base + 3632 + (_i83 & 0)) in
  let _i85 = str_c15_out_init(base + 3640 + (_i84 & 0)) in
  let _i86 = str_c16_a0_init(base + 3648 + (_i85 & 0)) in
  let _i87 = str_c16_a1_init(base + 3656 + (_i86 & 0)) in
  let _i88 = str_c16_a2_init(base + 3672 + (_i87 & 0)) in
  let _i89 = str_c16_a3_init(base + 3680 + (_i88 & 0)) in
  let _i90 = str_c16_out_init(base + 3688 + (_i89 & 0)) in
  let _i91 = str_c17_a0_init(base + 3696 + (_i90 & 0)) in
  let _i92 = str_c17_a1_init(base + 3704 + (_i91 & 0)) in
  let _i93 = str_c17_a2_init(base + 3720 + (_i92 & 0)) in
  let _i94 = str_c17_a3_init(base + 3728 + (_i93 & 0)) in
  let _i95 = str_c17_out_init(base + 3736 + (_i94 & 0)) in
  let _i96 = str_c18_a0_init(base + 3744 + (_i95 & 0)) in
  let _i97 = str_c18_a1_init(base + 3752 + (_i96 & 0)) in
  let _i98 = str_c18_a2_init(base + 3768 + (_i97 & 0)) in
  let _i99 = str_c18_a3_init(base + 3776 + (_i98 & 0)) in
  let _i100 = str_c18_out_init(base + 3784 + (_i99 & 0)) in
  let _i101 = str_c19_a0_init(base + 3792 + (_i100 & 0)) in
  let _i102 = str_c19_a1_init(base + 3800 + (_i101 & 0)) in
  let _i103 = str_c19_a2_init(base + 3816 + (_i102 & 0)) in
  let _i104 = str_c19_a3_init(base + 3824 + (_i103 & 0)) in
  let _i105 = str_c19_out_init(base + 3832 + (_i104 & 0)) in
  let _i106 = str_c20_a0_init(base + 3840 + (_i105 & 0)) in
  let _i107 = str_c20_a1_init(base + 3848 + (_i106 & 0)) in
  let _i108 = str_c20_out_init(base + 3864 + (_i107 & 0)) in
  let _i109 = str_c21_a0_init(base + 3896 + (_i108 & 0)) in
  let _i110 = str_c21_a1_init(base + 3912 + (_i109 & 0)) in
  let _i111 = str_c21_a2_init(base + 3968 + (_i110 & 0)) in
  let _i112 = str_c21_out_init(base + 3976 + (_i111 & 0)) in
  let _i113 = str_c22_a0_init(base + 4008 + (_i112 & 0)) in
  let _i114 = str_c22_a1_init(base + 4024 + (_i113 & 0)) in
  let _i115 = str_c22_a2_init(base + 4040 + (_i114 & 0)) in
  let _i116 = str_c22_out_init(base + 4048 + (_i115 & 0)) in
  let _i117 = str_c23_a0_init(base + 4056 + (_i116 & 0)) in
  let _i118 = str_c23_a1_init(base + 4072 + (_i117 & 0)) in
  let _i119 = str_c23_a2_init(base + 4080 + (_i118 & 0)) in
  let _i120 = str_c23_out_init(base + 4088 + (_i119 & 0)) in
  let _i121 = str_c24_a0_init(base + 4096 + (_i120 & 0)) in
  let _i122 = str_c24_a1_init(base + 4112 + (_i121 & 0)) in
  let _i123 = str_c24_a2_init(base + 4120 + (_i122 & 0)) in
  let _i124 = str_c24_a3_init(base + 4128 + (_i123 & 0)) in
  let _i125 = str_c24_a4_init(base + 4136 + (_i124 & 0)) in
  let _i126 = str_c24_out_init(base + 4144 + (_i125 & 0)) in
  let _i127 = str_c25_a0_init(base + 4152 + (_i126 & 0)) in
  let _i128 = str_c25_a1_init(base + 4168 + (_i127 & 0)) in
  let _i129 = str_c25_a2_init(base + 4176 + (_i128 & 0)) in
  let _i130 = str_c25_a3_init(base + 4184 + (_i129 & 0)) in
  let _i131 = str_c25_a4_init(base + 4192 + (_i130 & 0)) in
  let _i132 = str_c25_out_init(base + 4200 + (_i131 & 0)) in
  let _i133 = str_c26_a0_init(base + 4208 + (_i132 & 0)) in
  let _i134 = str_c26_a1_init(base + 4224 + (_i133 & 0)) in
  let _i135 = str_c26_a2_init(base + 4232 + (_i134 & 0)) in
  let _i136 = str_c26_a3_init(base + 4240 + (_i135 & 0)) in
  let _i137 = str_c26_a4_init(base + 4248 + (_i136 & 0)) in
  let _i138 = str_c26_out_init(base + 4256 + (_i137 & 0)) in
  let _i139 = str_c27_a0_init(base + 4264 + (_i138 & 0)) in
  let _i140 = str_c27_a1_init(base + 4280 + (_i139 & 0)) in
  let _i141 = str_c27_a2_init(base + 4288 + (_i140 & 0)) in
  let _i142 = str_c27_a3_init(base + 4296 + (_i141 & 0)) in
  let _i143 = str_c27_a4_init(base + 4304 + (_i142 & 0)) in
  let _i144 = str_c27_out_init(base + 4312 + (_i143 & 0)) in
  let _i145 = str_c28_a0_init(base + 4320 + (_i144 & 0)) in
  let _i146 = str_c28_a1_init(base + 4336 + (_i145 & 0)) in
  let _i147 = str_c28_a2_init(base + 4344 + (_i146 & 0)) in
  let _i148 = str_c28_a3_init(base + 4352 + (_i147 & 0)) in
  let _i149 = str_c28_a4_init(base + 4360 + (_i148 & 0)) in
  let _i150 = str_c28_out_init(base + 4368 + (_i149 & 0)) in
  let _i151 = str_c29_a0_init(base + 4376 + (_i150 & 0)) in
  let _i152 = str_c29_out_init(base + 4392 + (_i151 & 0)) in
  _i152 & 0;

effect(mmap, fs_ro, proc, read)
fn chk_0(sb:int) -> int =
  let _a0 = wr64le(sb, 4416, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 4424, sb + 288) in
  let _an = wr64le(sb + (_a1 & 0), 4432, 0) in
  let _ev = wr64le(sb + (_an & 0), 4544, 0) in
  run_and_match(sb + 4576 + (_ev & 0), sb + 0, sb + 4416, sb + 4544, sb + 4560, sb + 88, sb + 112, sb + 4672, sb + 304, 17, 0);
effect(mmap, fs_ro, proc, read)
fn chk_1(sb:int) -> int =
  let _a0 = wr64le(sb, 4416, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 4424, sb + 328) in
  let _a2 = wr64le(sb + (_a1 & 0), 4432, sb + 336) in
  let _a3 = wr64le(sb + (_a2 & 0), 4440, sb + 352) in
  let _a4 = wr64le(sb + (_a3 & 0), 4448, sb + 360) in
  let _an = wr64le(sb + (_a4 & 0), 4456, 0) in
  let _ev = wr64le(sb + (_an & 0), 4544, 0) in
  run_and_match(sb + 4576 + (_ev & 0), sb + 0, sb + 4416, sb + 4544, sb + 4560, sb + 88, sb + 112, sb + 4672, sb + 368, 58, 0);
effect(mmap, fs_ro, proc, read)
fn chk_2(sb:int) -> int =
  let _a0 = wr64le(sb, 4416, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 4424, sb + 432) in
  let _a2 = wr64le(sb + (_a1 & 0), 4432, sb + 440) in
  let _a3 = wr64le(sb + (_a2 & 0), 4440, sb + 448) in
  let _a4 = wr64le(sb + (_a3 & 0), 4448, sb + 456) in
  let _an = wr64le(sb + (_a4 & 0), 4456, 0) in
  let _ev = wr64le(sb + (_an & 0), 4544, 0) in
  run_and_match(sb + 4576 + (_ev & 0), sb + 0, sb + 4416, sb + 4544, sb + 4560, sb + 88, sb + 112, sb + 4672, sb + 464, 34, 0);
effect(mmap, fs_ro, proc, read)
fn chk_3(sb:int) -> int =
  let _a0 = wr64le(sb, 4416, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 4424, sb + 504) in
  let _a2 = wr64le(sb + (_a1 & 0), 4432, sb + 512) in
  let _a3 = wr64le(sb + (_a2 & 0), 4440, sb + 520) in
  let _a4 = wr64le(sb + (_a3 & 0), 4448, sb + 528) in
  let _an = wr64le(sb + (_a4 & 0), 4456, 0) in
  let _ev = wr64le(sb + (_an & 0), 4544, 0) in
  run_and_match(sb + 4576 + (_ev & 0), sb + 0, sb + 4416, sb + 4544, sb + 4560, sb + 88, sb + 112, sb + 4672, sb + 536, 34, 0);
effect(mmap, fs_ro, proc, read)
fn chk_4(sb:int) -> int =
  let _a0 = wr64le(sb, 4416, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 4424, sb + 576) in
  let _a2 = wr64le(sb + (_a1 & 0), 4432, sb + 584) in
  let _a3 = wr64le(sb + (_a2 & 0), 4440, sb + 600) in
  let _a4 = wr64le(sb + (_a3 & 0), 4448, sb + 608) in
  let _an = wr64le(sb + (_a4 & 0), 4456, 0) in
  let _ev = wr64le(sb + (_an & 0), 4544, 0) in
  run_and_match(sb + 4576 + (_ev & 0), sb + 0, sb + 4416, sb + 4544, sb + 4560, sb + 88, sb + 112, sb + 4672, sb + 616, 58, 0);
effect(mmap, fs_ro, proc, read)
fn chk_5(sb:int) -> int =
  let _a0 = wr64le(sb, 4416, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 4424, sb + 680) in
  let _a2 = wr64le(sb + (_a1 & 0), 4432, sb + 688) in
  let _a3 = wr64le(sb + (_a2 & 0), 4440, sb + 704) in
  let _a4 = wr64le(sb + (_a3 & 0), 4448, sb + 712) in
  let _an = wr64le(sb + (_a4 & 0), 4456, 0) in
  let _ev = wr64le(sb + (_an & 0), 4544, 0) in
  run_and_match(sb + 4576 + (_ev & 0), sb + 0, sb + 4416, sb + 4544, sb + 4560, sb + 88, sb + 112, sb + 4672, sb + 720, 58, 0);
effect(mmap, fs_ro, proc, read)
fn chk_6(sb:int) -> int =
  let _a0 = wr64le(sb, 4416, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 4424, sb + 784) in
  let _a2 = wr64le(sb + (_a1 & 0), 4432, sb + 792) in
  let _a3 = wr64le(sb + (_a2 & 0), 4440, sb + 824) in
  let _a4 = wr64le(sb + (_a3 & 0), 4448, sb + 832) in
  let _an = wr64le(sb + (_a4 & 0), 4456, 0) in
  let _ev = wr64le(sb + (_an & 0), 4544, 0) in
  run_and_match(sb + 4576 + (_ev & 0), sb + 0, sb + 4416, sb + 4544, sb + 4560, sb + 88, sb + 112, sb + 4672, sb + 840, 86, 0);
effect(mmap, fs_ro, proc, read)
fn chk_7(sb:int) -> int =
  let _a0 = wr64le(sb, 4416, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 4424, sb + 928) in
  let _a2 = wr64le(sb + (_a1 & 0), 4432, sb + 936) in
  let _a3 = wr64le(sb + (_a2 & 0), 4440, sb + 1008) in
  let _a4 = wr64le(sb + (_a3 & 0), 4448, sb + 1016) in
  let _an = wr64le(sb + (_a4 & 0), 4456, 0) in
  let _ev = wr64le(sb + (_an & 0), 4544, 0) in
  run_and_match(sb + 4576 + (_ev & 0), sb + 0, sb + 4416, sb + 4544, sb + 4560, sb + 88, sb + 112, sb + 4672, sb + 1024, 166, 0);
effect(mmap, fs_ro, proc, read)
fn chk_8(sb:int) -> int =
  let _a0 = wr64le(sb, 4416, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 4424, sb + 1192) in
  let _a2 = wr64le(sb + (_a1 & 0), 4432, sb + 1200) in
  let _a3 = wr64le(sb + (_a2 & 0), 4440, sb + 1456) in
  let _a4 = wr64le(sb + (_a3 & 0), 4448, sb + 1464) in
  let _an = wr64le(sb + (_a4 & 0), 4456, 0) in
  let _ev = wr64le(sb + (_an & 0), 4544, 0) in
  run_and_match(sb + 4576 + (_ev & 0), sb + 0, sb + 4416, sb + 4544, sb + 4560, sb + 88, sb + 112, sb + 4672, sb + 1472, 542, 0);
effect(mmap, fs_ro, proc, read)
fn chk_9(sb:int) -> int =
  let _a0 = wr64le(sb, 4416, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 4424, sb + 2016) in
  let _a2 = wr64le(sb + (_a1 & 0), 4432, sb + 2024) in
  let _a3 = wr64le(sb + (_a2 & 0), 4440, sb + 2280) in
  let _a4 = wr64le(sb + (_a3 & 0), 4448, sb + 2288) in
  let _an = wr64le(sb + (_a4 & 0), 4456, 0) in
  let _ev = wr64le(sb + (_an & 0), 4544, 0) in
  run_and_match(sb + 4576 + (_ev & 0), sb + 0, sb + 4416, sb + 4544, sb + 4560, sb + 88, sb + 112, sb + 4672, sb + 2296, 542, 0);
effect(mmap, fs_ro, proc, read)
fn chk_10(sb:int) -> int =
  let _a0 = wr64le(sb, 4416, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 4424, sb + 2840) in
  let _a2 = wr64le(sb + (_a1 & 0), 4432, sb + 2848) in
  let _a3 = wr64le(sb + (_a2 & 0), 4440, sb + 2856) in
  let _a4 = wr64le(sb + (_a3 & 0), 4448, sb + 2864) in
  let _an = wr64le(sb + (_a4 & 0), 4456, 0) in
  let _ev = wr64le(sb + (_an & 0), 4544, 0) in
  run_and_match(sb + 4576 + (_ev & 0), sb + 0, sb + 4416, sb + 4544, sb + 4560, sb + 88, sb + 112, sb + 4672, sb + 2872, 0, 2);
effect(mmap, fs_ro, proc, read)
fn chk_11(sb:int) -> int =
  let _a0 = wr64le(sb, 4416, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 4424, sb + 2880) in
  let _a2 = wr64le(sb + (_a1 & 0), 4432, sb + 2888) in
  let _a3 = wr64le(sb + (_a2 & 0), 4440, sb + 2896) in
  let _a4 = wr64le(sb + (_a3 & 0), 4448, sb + 2904) in
  let _an = wr64le(sb + (_a4 & 0), 4456, 0) in
  let _ev = wr64le(sb + (_an & 0), 4544, 0) in
  run_and_match(sb + 4576 + (_ev & 0), sb + 0, sb + 4416, sb + 4544, sb + 4560, sb + 88, sb + 112, sb + 4672, sb + 2912, 0, 2);
effect(mmap, fs_ro, proc, read)
fn chk_12(sb:int) -> int =
  let _a0 = wr64le(sb, 4416, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 4424, sb + 2920) in
  let _a2 = wr64le(sb + (_a1 & 0), 4432, sb + 2928) in
  let _a3 = wr64le(sb + (_a2 & 0), 4440, sb + 2936) in
  let _a4 = wr64le(sb + (_a3 & 0), 4448, sb + 2944) in
  let _an = wr64le(sb + (_a4 & 0), 4456, 0) in
  let _ev = wr64le(sb + (_an & 0), 4544, 0) in
  run_and_match(sb + 4576 + (_ev & 0), sb + 0, sb + 4416, sb + 4544, sb + 4560, sb + 88, sb + 112, sb + 4672, sb + 2952, 0, 2);
effect(mmap, fs_ro, proc, read)
fn chk_13(sb:int) -> int =
  let _a0 = wr64le(sb, 4416, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 4424, sb + 2960) in
  let _a2 = wr64le(sb + (_a1 & 0), 4432, sb + 2968) in
  let _a3 = wr64le(sb + (_a2 & 0), 4440, sb + 3040) in
  let _a4 = wr64le(sb + (_a3 & 0), 4448, sb + 3048) in
  let _an = wr64le(sb + (_a4 & 0), 4456, 0) in
  let _ev = wr64le(sb + (_an & 0), 4544, 0) in
  run_and_match(sb + 4576 + (_ev & 0), sb + 0, sb + 4416, sb + 4544, sb + 4560, sb + 88, sb + 112, sb + 4672, sb + 3056, 0, 2);
effect(mmap, fs_ro, proc, read)
fn chk_14(sb:int) -> int =
  let _a0 = wr64le(sb, 4416, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 4424, sb + 3064) in
  let _a2 = wr64le(sb + (_a1 & 0), 4432, sb + 3072) in
  let _a3 = wr64le(sb + (_a2 & 0), 4440, sb + 3336) in
  let _a4 = wr64le(sb + (_a3 & 0), 4448, sb + 3344) in
  let _an = wr64le(sb + (_a4 & 0), 4456, 0) in
  let _ev = wr64le(sb + (_an & 0), 4544, 0) in
  run_and_match(sb + 4576 + (_ev & 0), sb + 0, sb + 4416, sb + 4544, sb + 4560, sb + 88, sb + 112, sb + 4672, sb + 3352, 0, 2);
effect(mmap, fs_ro, proc, read)
fn chk_15(sb:int) -> int =
  let _a0 = wr64le(sb, 4416, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 4424, sb + 3360) in
  let _a2 = wr64le(sb + (_a1 & 0), 4432, sb + 3368) in
  let _a3 = wr64le(sb + (_a2 & 0), 4440, sb + 3624) in
  let _a4 = wr64le(sb + (_a3 & 0), 4448, sb + 3632) in
  let _an = wr64le(sb + (_a4 & 0), 4456, 0) in
  let _ev = wr64le(sb + (_an & 0), 4544, 0) in
  run_and_match(sb + 4576 + (_ev & 0), sb + 0, sb + 4416, sb + 4544, sb + 4560, sb + 88, sb + 112, sb + 4672, sb + 3640, 0, 2);
effect(mmap, fs_ro, proc, read)
fn chk_16(sb:int) -> int =
  let _a0 = wr64le(sb, 4416, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 4424, sb + 3648) in
  let _a2 = wr64le(sb + (_a1 & 0), 4432, sb + 3656) in
  let _a3 = wr64le(sb + (_a2 & 0), 4440, sb + 3672) in
  let _a4 = wr64le(sb + (_a3 & 0), 4448, sb + 3680) in
  let _an = wr64le(sb + (_a4 & 0), 4456, 0) in
  let _ev = wr64le(sb + (_an & 0), 4544, 0) in
  run_and_match(sb + 4576 + (_ev & 0), sb + 0, sb + 4416, sb + 4544, sb + 4560, sb + 88, sb + 112, sb + 4672, sb + 3688, 0, 4);
effect(mmap, fs_ro, proc, read)
fn chk_17(sb:int) -> int =
  let _a0 = wr64le(sb, 4416, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 4424, sb + 3696) in
  let _a2 = wr64le(sb + (_a1 & 0), 4432, sb + 3704) in
  let _a3 = wr64le(sb + (_a2 & 0), 4440, sb + 3720) in
  let _a4 = wr64le(sb + (_a3 & 0), 4448, sb + 3728) in
  let _an = wr64le(sb + (_a4 & 0), 4456, 0) in
  let _ev = wr64le(sb + (_an & 0), 4544, 0) in
  run_and_match(sb + 4576 + (_ev & 0), sb + 0, sb + 4416, sb + 4544, sb + 4560, sb + 88, sb + 112, sb + 4672, sb + 3736, 0, 4);
effect(mmap, fs_ro, proc, read)
fn chk_18(sb:int) -> int =
  let _a0 = wr64le(sb, 4416, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 4424, sb + 3744) in
  let _a2 = wr64le(sb + (_a1 & 0), 4432, sb + 3752) in
  let _a3 = wr64le(sb + (_a2 & 0), 4440, sb + 3768) in
  let _a4 = wr64le(sb + (_a3 & 0), 4448, sb + 3776) in
  let _an = wr64le(sb + (_a4 & 0), 4456, 0) in
  let _ev = wr64le(sb + (_an & 0), 4544, 0) in
  run_and_match(sb + 4576 + (_ev & 0), sb + 0, sb + 4416, sb + 4544, sb + 4560, sb + 88, sb + 112, sb + 4672, sb + 3784, 0, 4);
effect(mmap, fs_ro, proc, read)
fn chk_19(sb:int) -> int =
  let _a0 = wr64le(sb, 4416, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 4424, sb + 3792) in
  let _a2 = wr64le(sb + (_a1 & 0), 4432, sb + 3800) in
  let _a3 = wr64le(sb + (_a2 & 0), 4440, sb + 3816) in
  let _a4 = wr64le(sb + (_a3 & 0), 4448, sb + 3824) in
  let _an = wr64le(sb + (_a4 & 0), 4456, 0) in
  let _ev = wr64le(sb + (_an & 0), 4544, 0) in
  run_and_match(sb + 4576 + (_ev & 0), sb + 0, sb + 4416, sb + 4544, sb + 4560, sb + 88, sb + 112, sb + 4672, sb + 3832, 0, 4);
effect(mmap, fs_ro, proc, read)
fn chk_20(sb:int) -> int =
  let _a0 = wr64le(sb, 4416, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 4424, sb + 3840) in
  let _a2 = wr64le(sb + (_a1 & 0), 4432, sb + 3848) in
  let _an = wr64le(sb + (_a2 & 0), 4440, 0) in
  let _ev = wr64le(sb + (_an & 0), 4544, 0) in
  run_and_match(sb + 4576 + (_ev & 0), sb + 0, sb + 4416, sb + 4544, sb + 4560, sb + 88, sb + 112, sb + 4672, sb + 3864, 26, 0);
effect(mmap, fs_ro, proc, read)
fn chk_21(sb:int) -> int =
  let _a0 = wr64le(sb, 4416, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 4424, sb + 3896) in
  let _a2 = wr64le(sb + (_a1 & 0), 4432, sb + 3912) in
  let _a3 = wr64le(sb + (_a2 & 0), 4440, sb + 3968) in
  let _an = wr64le(sb + (_a3 & 0), 4448, 0) in
  let _ev = wr64le(sb + (_an & 0), 4544, 0) in
  run_and_match(sb + 4576 + (_ev & 0), sb + 0, sb + 4416, sb + 4544, sb + 4560, sb + 88, sb + 112, sb + 4672, sb + 3976, 26, 0);
effect(mmap, fs_ro, proc, read)
fn chk_22(sb:int) -> int =
  let _a0 = wr64le(sb, 4416, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 4424, sb + 4008) in
  let _a2 = wr64le(sb + (_a1 & 0), 4432, sb + 4024) in
  let _a3 = wr64le(sb + (_a2 & 0), 4440, sb + 4040) in
  let _an = wr64le(sb + (_a3 & 0), 4448, 0) in
  let _ev = wr64le(sb + (_an & 0), 4544, 0) in
  run_and_match(sb + 4576 + (_ev & 0), sb + 0, sb + 4416, sb + 4544, sb + 4560, sb + 88, sb + 112, sb + 4672, sb + 4048, 0, 3);
effect(mmap, fs_ro, proc, read)
fn chk_23(sb:int) -> int =
  let _a0 = wr64le(sb, 4416, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 4424, sb + 4056) in
  let _a2 = wr64le(sb + (_a1 & 0), 4432, sb + 4072) in
  let _a3 = wr64le(sb + (_a2 & 0), 4440, sb + 4080) in
  let _an = wr64le(sb + (_a3 & 0), 4448, 0) in
  let _ev = wr64le(sb + (_an & 0), 4544, 0) in
  run_and_match(sb + 4576 + (_ev & 0), sb + 0, sb + 4416, sb + 4544, sb + 4560, sb + 88, sb + 112, sb + 4672, sb + 4088, 0, 3);
effect(mmap, fs_ro, proc, read)
fn chk_24(sb:int) -> int =
  let _a0 = wr64le(sb, 4416, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 4424, sb + 4096) in
  let _a2 = wr64le(sb + (_a1 & 0), 4432, sb + 4112) in
  let _a3 = wr64le(sb + (_a2 & 0), 4440, sb + 4120) in
  let _a4 = wr64le(sb + (_a3 & 0), 4448, sb + 4128) in
  let _a5 = wr64le(sb + (_a4 & 0), 4456, sb + 4136) in
  let _an = wr64le(sb + (_a5 & 0), 4464, 0) in
  let _ev = wr64le(sb + (_an & 0), 4544, 0) in
  run_and_match(sb + 4576 + (_ev & 0), sb + 0, sb + 4416, sb + 4544, sb + 4560, sb + 88, sb + 112, sb + 4672, sb + 4144, 2, 0);
effect(mmap, fs_ro, proc, read)
fn chk_25(sb:int) -> int =
  let _a0 = wr64le(sb, 4416, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 4424, sb + 4152) in
  let _a2 = wr64le(sb + (_a1 & 0), 4432, sb + 4168) in
  let _a3 = wr64le(sb + (_a2 & 0), 4440, sb + 4176) in
  let _a4 = wr64le(sb + (_a3 & 0), 4448, sb + 4184) in
  let _a5 = wr64le(sb + (_a4 & 0), 4456, sb + 4192) in
  let _an = wr64le(sb + (_a5 & 0), 4464, 0) in
  let _ev = wr64le(sb + (_an & 0), 4544, 0) in
  run_and_match(sb + 4576 + (_ev & 0), sb + 0, sb + 4416, sb + 4544, sb + 4560, sb + 88, sb + 112, sb + 4672, sb + 4200, 2, 0);
effect(mmap, fs_ro, proc, read)
fn chk_26(sb:int) -> int =
  let _a0 = wr64le(sb, 4416, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 4424, sb + 4208) in
  let _a2 = wr64le(sb + (_a1 & 0), 4432, sb + 4224) in
  let _a3 = wr64le(sb + (_a2 & 0), 4440, sb + 4232) in
  let _a4 = wr64le(sb + (_a3 & 0), 4448, sb + 4240) in
  let _a5 = wr64le(sb + (_a4 & 0), 4456, sb + 4248) in
  let _an = wr64le(sb + (_a5 & 0), 4464, 0) in
  let _ev = wr64le(sb + (_an & 0), 4544, 0) in
  run_and_match(sb + 4576 + (_ev & 0), sb + 0, sb + 4416, sb + 4544, sb + 4560, sb + 88, sb + 112, sb + 4672, sb + 4256, 7, 5);
effect(mmap, fs_ro, proc, read)
fn chk_27(sb:int) -> int =
  let _a0 = wr64le(sb, 4416, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 4424, sb + 4264) in
  let _a2 = wr64le(sb + (_a1 & 0), 4432, sb + 4280) in
  let _a3 = wr64le(sb + (_a2 & 0), 4440, sb + 4288) in
  let _a4 = wr64le(sb + (_a3 & 0), 4448, sb + 4296) in
  let _a5 = wr64le(sb + (_a4 & 0), 4456, sb + 4304) in
  let _an = wr64le(sb + (_a5 & 0), 4464, 0) in
  let _ev = wr64le(sb + (_an & 0), 4544, 0) in
  run_and_match(sb + 4576 + (_ev & 0), sb + 0, sb + 4416, sb + 4544, sb + 4560, sb + 88, sb + 112, sb + 4672, sb + 4312, 7, 5);
effect(mmap, fs_ro, proc, read)
fn chk_28(sb:int) -> int =
  let _a0 = wr64le(sb, 4416, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 4424, sb + 4320) in
  let _a2 = wr64le(sb + (_a1 & 0), 4432, sb + 4336) in
  let _a3 = wr64le(sb + (_a2 & 0), 4440, sb + 4344) in
  let _a4 = wr64le(sb + (_a3 & 0), 4448, sb + 4352) in
  let _a5 = wr64le(sb + (_a4 & 0), 4456, sb + 4360) in
  let _an = wr64le(sb + (_a5 & 0), 4464, 0) in
  let _ev = wr64le(sb + (_an & 0), 4544, 0) in
  run_and_match(sb + 4576 + (_ev & 0), sb + 0, sb + 4416, sb + 4544, sb + 4560, sb + 88, sb + 112, sb + 4672, sb + 4368, 7, 5);
effect(mmap, fs_ro, proc, read)
fn chk_29(sb:int) -> int =
  let _a0 = wr64le(sb, 4416, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 4424, sb + 4376) in
  let _an = wr64le(sb + (_a1 & 0), 4432, 0) in
  let _ev = wr64le(sb + (_an & 0), 4544, 0) in
  run_and_match(sb + 4576 + (_ev & 0), sb + 0, sb + 4416, sb + 4544, sb + 4560, sb + 88, sb + 112, sb + 4672, sb + 4392, 0, 1);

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
  let argc = count_argc(sb + 4416) in
  argc >= 2 ? (
    let a1 = argv_ptr(sb + 4416, 1) in
    c_streq(sb + 4672, a1, sb + 240) != 0 ? (
      let _w = fx_write(1, sb + 256, 26) in
      _w & 0
    ) : (
      let _w = fx_write(2, sb + 216, 16) in
      2 + (_w & 0)
    )
  ) :
  let er = check_zero_libc_elf(sb + 0, sb + 4672, sb + 4416) in
  er != 0 ? (let _w = fx_write(2, sb + 184, 31) in 3 + (_w & 0)) :
  let cr = run_all_cases(sb + (er & 0)) in
  cr != 0 ? (let _w = fx_write(2, sb + 152, 28) in 1 + (_w & 0)) :
  (let _w = fx_write(1, sb + 128, 20) in _w & 0);

effect(mmap, fs_ro, proc, read, write)
fn main() -> int = run_main(sys_mmap_rw(16384));
