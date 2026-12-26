// Pure-GS zero-libc replacement for test/zero-libc-core-suites/phase92/verify_parity.py
// Verifies ELF64 PT_INTERP=0 && PT_DYNAMIC=0 + all 21 parity checks with env={}.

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
  let _w6 = wr64le(p + (_w5 & 0), 48, (1634234415 | (842622323 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1952542255 | (1600484969 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1970497910 | (1667198049 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1869639023 | (1769236851 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1667198575 | (1600483951 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1852989800 | (779318117 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, 6712421) in
  p + (_w12 & 0) - p;
effect(mmap) fn str_tmp_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1886221359 | (1936141871 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1601205855 | (1597127024 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, 7632239) in
  p + (_w2 & 0) - p;
effect(mmap) fn str_devnull_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1986356271 | (1819635247 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 108) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_hdr_ok_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1230127440 | (1381980500 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1280660293 | (825376084 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, 170996271) in
  p + (_w2 & 0) - p;
effect(mmap) fn str_hdr_bad_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1230127440 | (1381980500 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1280660293 | (1095122260 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1881164873 | (1702060392 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, 171063613) in
  p + (_w3 & 0) - p;
effect(mmap) fn str_hdr_elf_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1330791770 | (1112099935 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1380933443 | (1162625857 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1229014589 | (1752178764 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1030058849 | (668217 << 32))) in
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
  let _w2 = wr64le(p + (_w1 & 0), 16, (962949985 | (791756082 << 32))) in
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
  let _w0 = wr64le(p, 0, (1768714355 | (13172 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c1_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 51) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c1_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1952543859 | (1883075445 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1701011820 | (1600200804 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (540032376 | (1031233377 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1600266289 | (540097912 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1031233378 | (50 << 32))) in
  p + (_w4 & 0) - p;
effect(mmap) fn str_c2_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1768714355 | (13172 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c2_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 52) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c2_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1952543859 | (1883075445 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1701011820 | (1600200804 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (540032376 | (1031233377 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1600266289 | (540097912 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1031233378 | (51 << 32))) in
  p + (_w4 & 0) - p;
effect(mmap) fn str_c3_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1768714355 | (13172 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c3_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 53) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c3_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1952543859 | (1883075445 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1701011820 | (1600200804 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (540032376 | (1031233377 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1600266290 | (540163448 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1031233378 | (51 << 32))) in
  p + (_w4 & 0) - p;
effect(mmap) fn str_c4_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1768714355 | (13172 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c4_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 14649) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c4_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1952543859 | (1883075445 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1701011820 | (1600200804 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (540032376 | (1031233377 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1646277427 | (859666527 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1600266291 | (909524343 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, 0) in
  p + (_w5 & 0) - p;
effect(mmap) fn str_c5_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1768714355 | (13172 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c5_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3158065) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c5_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1952543859 | (1883075445 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1701011820 | (1600200804 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (540032376 | (1031233377 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1646277427 | (859666527 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1600266291 | (926301559 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, 0) in
  p + (_w5 & 0) - p;
effect(mmap) fn str_c6_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1768714355 | (13172 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c6_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3223601) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c6_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1952543859 | (1883075445 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1701011820 | (1600200804 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (540032376 | (1031233377 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1646277683 | (859666527 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1600266292 | (926301559 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, 0) in
  p + (_w5 & 0) - p;
effect(mmap) fn str_c7_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1768714355 | (13172 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c7_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3749169) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c7_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1952543859 | (1883075445 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1701011820 | (1600200804 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (540032376 | (1031233377 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1646277429 | (893220959 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1600266291 | (808533367 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, 54) in
  p + (_w5 & 0) - p;
effect(mmap) fn str_c8_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1886744419 | (6579564 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c8_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3158067) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c8_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 12338) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c8_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1952543859 | (1883075445 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1701011820 | (1600200804 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (808729976 | (2036293920 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (540291389 | (1031233377 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1629499446 | (842885215 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1600266288 | (808992120 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (2036294176 | (540029245 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1031233378 | (540029490 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1030250338 | (12338 << 32))) in
  p + (_w8 & 0) - p;
effect(mmap) fn str_c9_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1886744419 | (6579564 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c9_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 12344) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c9_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 12338) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c9_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1952543859 | (1966961525 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1936028270 | (1702259823 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, 100) in
  p + (_w2 & 0) - p;
effect(mmap) fn str_c10_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1953391971 | (29285 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c10_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3158068) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c10_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1952543859 | (1883075445 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1701011820 | (1600200804 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (825310584 | (1600200752 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (808992119 | (2019516960 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (808530493 | (2002739744 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, 3160125) in
  p + (_w5 & 0) - p;
effect(mmap) fn str_c11_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1953391971 | (29285 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c11_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3158066) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c11_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1952543859 | (1883075445 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1701011820 | (1600200804 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (808533368 | (2002739488 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (540031037 | (1031298914 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (540029233 | (1031233378 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, 12344) in
  p + (_w5 & 0) - p;
effect(mmap) fn str_c12_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1953391971 | (29285 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c12_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3159857) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c12_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1952543859 | (1966961525 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1936028270 | (1702259823 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, 100) in
  p + (_w2 & 0) - p;
effect(mmap) fn str_c13_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702390118 | (100 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c13_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3158065) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c13_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1952543859 | (1883075445 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1701011820 | (1600200804 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (540032376 | (1031233377 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, 3158065) in
  p + (_w3 & 0) - p;
effect(mmap) fn str_c14_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702390118 | (100 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c14_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3223601) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c14_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1952543859 | (1966961525 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1936028270 | (1702259823 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, 100) in
  p + (_w2 & 0) - p;
effect(mmap) fn str_c15_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 1885957219) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c15_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 12338) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c15_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 12337) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c15_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1952543859 | (1966961525 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1936028270 | (1702259823 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, 100) in
  p + (_w2 & 0) - p;
effect(mmap) fn str_c16_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 1885957219) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c16_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 12337) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c16_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 12338) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c16_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1952543859 | (1883075445 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1701011820 | (100 << 32))) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c17_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1818326642 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 0) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c17_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3158065) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c17_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3158065) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c17_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3158065) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c17_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1668571501 | (3226984 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c18_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1818326642 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 0) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c18_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3158065) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c18_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3158065) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c18_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 14649) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c18_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1668571501 | (3161448 << 32))) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c19_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1818326642 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 0) in
  p + (_w1 & 0) - p;
effect(mmap) fn str_c19_a1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3158066) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c19_a2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3158065) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c19_a3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 3159345) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c19_out_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 0) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c20_a0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, 6578530) in
  p + (_w0 & 0) - p;
effect(mmap) fn str_c20_out_init(p:int) -> int =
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
  let _i13 = str_c1_out_init(base + 360 + (_i12 & 0)) in
  let _i14 = str_c2_a0_init(base + 400 + (_i13 & 0)) in
  let _i15 = str_c2_a1_init(base + 408 + (_i14 & 0)) in
  let _i16 = str_c2_out_init(base + 416 + (_i15 & 0)) in
  let _i17 = str_c3_a0_init(base + 456 + (_i16 & 0)) in
  let _i18 = str_c3_a1_init(base + 464 + (_i17 & 0)) in
  let _i19 = str_c3_out_init(base + 472 + (_i18 & 0)) in
  let _i20 = str_c4_a0_init(base + 512 + (_i19 & 0)) in
  let _i21 = str_c4_a1_init(base + 520 + (_i20 & 0)) in
  let _i22 = str_c4_out_init(base + 528 + (_i21 & 0)) in
  let _i23 = str_c5_a0_init(base + 576 + (_i22 & 0)) in
  let _i24 = str_c5_a1_init(base + 584 + (_i23 & 0)) in
  let _i25 = str_c5_out_init(base + 592 + (_i24 & 0)) in
  let _i26 = str_c6_a0_init(base + 640 + (_i25 & 0)) in
  let _i27 = str_c6_a1_init(base + 648 + (_i26 & 0)) in
  let _i28 = str_c6_out_init(base + 656 + (_i27 & 0)) in
  let _i29 = str_c7_a0_init(base + 704 + (_i28 & 0)) in
  let _i30 = str_c7_a1_init(base + 712 + (_i29 & 0)) in
  let _i31 = str_c7_out_init(base + 720 + (_i30 & 0)) in
  let _i32 = str_c8_a0_init(base + 768 + (_i31 & 0)) in
  let _i33 = str_c8_a1_init(base + 776 + (_i32 & 0)) in
  let _i34 = str_c8_a2_init(base + 784 + (_i33 & 0)) in
  let _i35 = str_c8_out_init(base + 792 + (_i34 & 0)) in
  let _i36 = str_c9_a0_init(base + 864 + (_i35 & 0)) in
  let _i37 = str_c9_a1_init(base + 872 + (_i36 & 0)) in
  let _i38 = str_c9_a2_init(base + 880 + (_i37 & 0)) in
  let _i39 = str_c9_out_init(base + 888 + (_i38 & 0)) in
  let _i40 = str_c10_a0_init(base + 912 + (_i39 & 0)) in
  let _i41 = str_c10_a1_init(base + 920 + (_i40 & 0)) in
  let _i42 = str_c10_out_init(base + 928 + (_i41 & 0)) in
  let _i43 = str_c11_a0_init(base + 976 + (_i42 & 0)) in
  let _i44 = str_c11_a1_init(base + 984 + (_i43 & 0)) in
  let _i45 = str_c11_out_init(base + 992 + (_i44 & 0)) in
  let _i46 = str_c12_a0_init(base + 1040 + (_i45 & 0)) in
  let _i47 = str_c12_a1_init(base + 1048 + (_i46 & 0)) in
  let _i48 = str_c12_out_init(base + 1056 + (_i47 & 0)) in
  let _i49 = str_c13_a0_init(base + 1080 + (_i48 & 0)) in
  let _i50 = str_c13_a1_init(base + 1088 + (_i49 & 0)) in
  let _i51 = str_c13_out_init(base + 1096 + (_i50 & 0)) in
  let _i52 = str_c14_a0_init(base + 1128 + (_i51 & 0)) in
  let _i53 = str_c14_a1_init(base + 1136 + (_i52 & 0)) in
  let _i54 = str_c14_out_init(base + 1144 + (_i53 & 0)) in
  let _i55 = str_c15_a0_init(base + 1168 + (_i54 & 0)) in
  let _i56 = str_c15_a1_init(base + 1176 + (_i55 & 0)) in
  let _i57 = str_c15_a2_init(base + 1184 + (_i56 & 0)) in
  let _i58 = str_c15_out_init(base + 1192 + (_i57 & 0)) in
  let _i59 = str_c16_a0_init(base + 1216 + (_i58 & 0)) in
  let _i60 = str_c16_a1_init(base + 1224 + (_i59 & 0)) in
  let _i61 = str_c16_a2_init(base + 1232 + (_i60 & 0)) in
  let _i62 = str_c16_out_init(base + 1240 + (_i61 & 0)) in
  let _i63 = str_c17_a0_init(base + 1256 + (_i62 & 0)) in
  let _i64 = str_c17_a1_init(base + 1272 + (_i63 & 0)) in
  let _i65 = str_c17_a2_init(base + 1280 + (_i64 & 0)) in
  let _i66 = str_c17_a3_init(base + 1288 + (_i65 & 0)) in
  let _i67 = str_c17_out_init(base + 1296 + (_i66 & 0)) in
  let _i68 = str_c18_a0_init(base + 1304 + (_i67 & 0)) in
  let _i69 = str_c18_a1_init(base + 1320 + (_i68 & 0)) in
  let _i70 = str_c18_a2_init(base + 1328 + (_i69 & 0)) in
  let _i71 = str_c18_a3_init(base + 1336 + (_i70 & 0)) in
  let _i72 = str_c18_out_init(base + 1344 + (_i71 & 0)) in
  let _i73 = str_c19_a0_init(base + 1352 + (_i72 & 0)) in
  let _i74 = str_c19_a1_init(base + 1368 + (_i73 & 0)) in
  let _i75 = str_c19_a2_init(base + 1376 + (_i74 & 0)) in
  let _i76 = str_c19_a3_init(base + 1384 + (_i75 & 0)) in
  let _i77 = str_c19_out_init(base + 1392 + (_i76 & 0)) in
  let _i78 = str_c20_a0_init(base + 1400 + (_i77 & 0)) in
  let _i79 = str_c20_out_init(base + 1408 + (_i78 & 0)) in
  _i79 & 0;

effect(mmap, fs_ro, proc, read)
fn chk_0(sb:int) -> int =
  let _a0 = wr64le(sb, 1472, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 1480, sb + 304) in
  let _an = wr64le(sb + (_a1 & 0), 1488, 0) in
  let _ev = wr64le(sb + (_an & 0), 1600, 0) in
  run_and_match(sb + 1632 + (_ev & 0), sb + 0, sb + 1472, sb + 1600, sb + 1616, sb + 104, sb + 128, sb + 1728, sb + 320, 17, 0);
effect(mmap, fs_ro, proc, read)
fn chk_1(sb:int) -> int =
  let _a0 = wr64le(sb, 1472, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 1480, sb + 344) in
  let _a2 = wr64le(sb + (_a1 & 0), 1488, sb + 352) in
  let _an = wr64le(sb + (_a2 & 0), 1496, 0) in
  let _ev = wr64le(sb + (_an & 0), 1600, 0) in
  run_and_match(sb + 1632 + (_ev & 0), sb + 0, sb + 1472, sb + 1600, sb + 1616, sb + 104, sb + 128, sb + 1728, sb + 360, 37, 0);
effect(mmap, fs_ro, proc, read)
fn chk_2(sb:int) -> int =
  let _a0 = wr64le(sb, 1472, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 1480, sb + 400) in
  let _a2 = wr64le(sb + (_a1 & 0), 1488, sb + 408) in
  let _an = wr64le(sb + (_a2 & 0), 1496, 0) in
  let _ev = wr64le(sb + (_an & 0), 1600, 0) in
  run_and_match(sb + 1632 + (_ev & 0), sb + 0, sb + 1472, sb + 1600, sb + 1616, sb + 104, sb + 128, sb + 1728, sb + 416, 37, 0);
effect(mmap, fs_ro, proc, read)
fn chk_3(sb:int) -> int =
  let _a0 = wr64le(sb, 1472, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 1480, sb + 456) in
  let _a2 = wr64le(sb + (_a1 & 0), 1488, sb + 464) in
  let _an = wr64le(sb + (_a2 & 0), 1496, 0) in
  let _ev = wr64le(sb + (_an & 0), 1600, 0) in
  run_and_match(sb + 1632 + (_ev & 0), sb + 0, sb + 1472, sb + 1600, sb + 1616, sb + 104, sb + 128, sb + 1728, sb + 472, 37, 0);
effect(mmap, fs_ro, proc, read)
fn chk_4(sb:int) -> int =
  let _a0 = wr64le(sb, 1472, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 1480, sb + 512) in
  let _a2 = wr64le(sb + (_a1 & 0), 1488, sb + 520) in
  let _an = wr64le(sb + (_a2 & 0), 1496, 0) in
  let _ev = wr64le(sb + (_an & 0), 1600, 0) in
  run_and_match(sb + 1632 + (_ev & 0), sb + 0, sb + 1472, sb + 1600, sb + 1616, sb + 104, sb + 128, sb + 1728, sb + 528, 40, 0);
effect(mmap, fs_ro, proc, read)
fn chk_5(sb:int) -> int =
  let _a0 = wr64le(sb, 1472, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 1480, sb + 576) in
  let _a2 = wr64le(sb + (_a1 & 0), 1488, sb + 584) in
  let _an = wr64le(sb + (_a2 & 0), 1496, 0) in
  let _ev = wr64le(sb + (_an & 0), 1600, 0) in
  run_and_match(sb + 1632 + (_ev & 0), sb + 0, sb + 1472, sb + 1600, sb + 1616, sb + 104, sb + 128, sb + 1728, sb + 592, 40, 0);
effect(mmap, fs_ro, proc, read)
fn chk_6(sb:int) -> int =
  let _a0 = wr64le(sb, 1472, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 1480, sb + 640) in
  let _a2 = wr64le(sb + (_a1 & 0), 1488, sb + 648) in
  let _an = wr64le(sb + (_a2 & 0), 1496, 0) in
  let _ev = wr64le(sb + (_an & 0), 1600, 0) in
  run_and_match(sb + 1632 + (_ev & 0), sb + 0, sb + 1472, sb + 1600, sb + 1616, sb + 104, sb + 128, sb + 1728, sb + 656, 40, 0);
effect(mmap, fs_ro, proc, read)
fn chk_7(sb:int) -> int =
  let _a0 = wr64le(sb, 1472, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 1480, sb + 704) in
  let _a2 = wr64le(sb + (_a1 & 0), 1488, sb + 712) in
  let _an = wr64le(sb + (_a2 & 0), 1496, 0) in
  let _ev = wr64le(sb + (_an & 0), 1600, 0) in
  run_and_match(sb + 1632 + (_ev & 0), sb + 0, sb + 1472, sb + 1600, sb + 1616, sb + 104, sb + 128, sb + 1728, sb + 720, 41, 0);
effect(mmap, fs_ro, proc, read)
fn chk_8(sb:int) -> int =
  let _a0 = wr64le(sb, 1472, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 1480, sb + 768) in
  let _a2 = wr64le(sb + (_a1 & 0), 1488, sb + 776) in
  let _a3 = wr64le(sb + (_a2 & 0), 1496, sb + 784) in
  let _an = wr64le(sb + (_a3 & 0), 1504, 0) in
  let _ev = wr64le(sb + (_an & 0), 1600, 0) in
  run_and_match(sb + 1632 + (_ev & 0), sb + 0, sb + 1472, sb + 1600, sb + 1616, sb + 104, sb + 128, sb + 1728, sb + 792, 70, 0);
effect(mmap, fs_ro, proc, read)
fn chk_9(sb:int) -> int =
  let _a0 = wr64le(sb, 1472, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 1480, sb + 864) in
  let _a2 = wr64le(sb + (_a1 & 0), 1488, sb + 872) in
  let _a3 = wr64le(sb + (_a2 & 0), 1496, sb + 880) in
  let _an = wr64le(sb + (_a3 & 0), 1504, 0) in
  let _ev = wr64le(sb + (_an & 0), 1600, 0) in
  run_and_match(sb + 1632 + (_ev & 0), sb + 0, sb + 1472, sb + 1600, sb + 1616, sb + 104, sb + 128, sb + 1728, sb + 888, 17, 0);
effect(mmap, fs_ro, proc, read)
fn chk_10(sb:int) -> int =
  let _a0 = wr64le(sb, 1472, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 1480, sb + 912) in
  let _a2 = wr64le(sb + (_a1 & 0), 1488, sb + 920) in
  let _an = wr64le(sb + (_a2 & 0), 1496, 0) in
  let _ev = wr64le(sb + (_an & 0), 1600, 0) in
  run_and_match(sb + 1632 + (_ev & 0), sb + 0, sb + 1472, sb + 1600, sb + 1616, sb + 104, sb + 128, sb + 1728, sb + 928, 43, 0);
effect(mmap, fs_ro, proc, read)
fn chk_11(sb:int) -> int =
  let _a0 = wr64le(sb, 1472, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 1480, sb + 976) in
  let _a2 = wr64le(sb + (_a1 & 0), 1488, sb + 984) in
  let _an = wr64le(sb + (_a2 & 0), 1496, 0) in
  let _ev = wr64le(sb + (_an & 0), 1600, 0) in
  run_and_match(sb + 1632 + (_ev & 0), sb + 0, sb + 1472, sb + 1600, sb + 1616, sb + 104, sb + 128, sb + 1728, sb + 992, 42, 0);
effect(mmap, fs_ro, proc, read)
fn chk_12(sb:int) -> int =
  let _a0 = wr64le(sb, 1472, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 1480, sb + 1040) in
  let _a2 = wr64le(sb + (_a1 & 0), 1488, sb + 1048) in
  let _an = wr64le(sb + (_a2 & 0), 1496, 0) in
  let _ev = wr64le(sb + (_an & 0), 1600, 0) in
  run_and_match(sb + 1632 + (_ev & 0), sb + 0, sb + 1472, sb + 1600, sb + 1616, sb + 104, sb + 128, sb + 1728, sb + 1056, 17, 0);
effect(mmap, fs_ro, proc, read)
fn chk_13(sb:int) -> int =
  let _a0 = wr64le(sb, 1472, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 1480, sb + 1080) in
  let _a2 = wr64le(sb + (_a1 & 0), 1488, sb + 1088) in
  let _an = wr64le(sb + (_a2 & 0), 1496, 0) in
  let _ev = wr64le(sb + (_an & 0), 1600, 0) in
  run_and_match(sb + 1632 + (_ev & 0), sb + 0, sb + 1472, sb + 1600, sb + 1616, sb + 104, sb + 128, sb + 1728, sb + 1096, 27, 0);
effect(mmap, fs_ro, proc, read)
fn chk_14(sb:int) -> int =
  let _a0 = wr64le(sb, 1472, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 1480, sb + 1128) in
  let _a2 = wr64le(sb + (_a1 & 0), 1488, sb + 1136) in
  let _an = wr64le(sb + (_a2 & 0), 1496, 0) in
  let _ev = wr64le(sb + (_an & 0), 1600, 0) in
  run_and_match(sb + 1632 + (_ev & 0), sb + 0, sb + 1472, sb + 1600, sb + 1616, sb + 104, sb + 128, sb + 1728, sb + 1144, 17, 0);
effect(mmap, fs_ro, proc, read)
fn chk_15(sb:int) -> int =
  let _a0 = wr64le(sb, 1472, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 1480, sb + 1168) in
  let _a2 = wr64le(sb + (_a1 & 0), 1488, sb + 1176) in
  let _a3 = wr64le(sb + (_a2 & 0), 1496, sb + 1184) in
  let _an = wr64le(sb + (_a3 & 0), 1504, 0) in
  let _ev = wr64le(sb + (_an & 0), 1600, 0) in
  run_and_match(sb + 1632 + (_ev & 0), sb + 0, sb + 1472, sb + 1600, sb + 1616, sb + 104, sb + 128, sb + 1728, sb + 1192, 17, 0);
effect(mmap, fs_ro, proc, read)
fn chk_16(sb:int) -> int =
  let _a0 = wr64le(sb, 1472, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 1480, sb + 1216) in
  let _a2 = wr64le(sb + (_a1 & 0), 1488, sb + 1224) in
  let _a3 = wr64le(sb + (_a2 & 0), 1496, sb + 1232) in
  let _an = wr64le(sb + (_a3 & 0), 1504, 0) in
  let _ev = wr64le(sb + (_an & 0), 1600, 0) in
  run_and_match(sb + 1632 + (_ev & 0), sb + 0, sb + 1472, sb + 1600, sb + 1616, sb + 104, sb + 128, sb + 1728, sb + 1240, 13, 0);
effect(mmap, fs_ro, proc, read)
fn chk_17(sb:int) -> int =
  let _a0 = wr64le(sb, 1472, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 1480, sb + 1256) in
  let _a2 = wr64le(sb + (_a1 & 0), 1488, sb + 1272) in
  let _a3 = wr64le(sb + (_a2 & 0), 1496, sb + 1280) in
  let _a4 = wr64le(sb + (_a3 & 0), 1504, sb + 1288) in
  let _an = wr64le(sb + (_a4 & 0), 1512, 0) in
  let _ev = wr64le(sb + (_an & 0), 1600, 0) in
  run_and_match(sb + 1632 + (_ev & 0), sb + 0, sb + 1472, sb + 1600, sb + 1616, sb + 104, sb + 128, sb + 1728, sb + 1296, 7, 0);
effect(mmap, fs_ro, proc, read)
fn chk_18(sb:int) -> int =
  let _a0 = wr64le(sb, 1472, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 1480, sb + 1304) in
  let _a2 = wr64le(sb + (_a1 & 0), 1488, sb + 1320) in
  let _a3 = wr64le(sb + (_a2 & 0), 1496, sb + 1328) in
  let _a4 = wr64le(sb + (_a3 & 0), 1504, sb + 1336) in
  let _an = wr64le(sb + (_a4 & 0), 1512, 0) in
  let _ev = wr64le(sb + (_an & 0), 1600, 0) in
  run_and_match(sb + 1632 + (_ev & 0), sb + 0, sb + 1472, sb + 1600, sb + 1616, sb + 104, sb + 128, sb + 1728, sb + 1344, 7, 0);
effect(mmap, fs_ro, proc, read)
fn chk_19(sb:int) -> int =
  let _a0 = wr64le(sb, 1472, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 1480, sb + 1352) in
  let _a2 = wr64le(sb + (_a1 & 0), 1488, sb + 1368) in
  let _a3 = wr64le(sb + (_a2 & 0), 1496, sb + 1376) in
  let _a4 = wr64le(sb + (_a3 & 0), 1504, sb + 1384) in
  let _an = wr64le(sb + (_a4 & 0), 1512, 0) in
  let _ev = wr64le(sb + (_an & 0), 1600, 0) in
  run_and_match(sb + 1632 + (_ev & 0), sb + 0, sb + 1472, sb + 1600, sb + 1616, sb + 104, sb + 128, sb + 1728, sb + 1392, 0, 2);
effect(mmap, fs_ro, proc, read)
fn chk_20(sb:int) -> int =
  let _a0 = wr64le(sb, 1472, sb + 0) in
  let _a1 = wr64le(sb + (_a0 & 0), 1480, sb + 1400) in
  let _an = wr64le(sb + (_a1 & 0), 1488, 0) in
  let _ev = wr64le(sb + (_an & 0), 1600, 0) in
  run_and_match(sb + 1632 + (_ev & 0), sb + 0, sb + 1472, sb + 1600, sb + 1616, sb + 104, sb + 128, sb + 1728, sb + 1408, 0, 2);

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
  _r20 & 0;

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
  let argc = count_argc(sb + 1472) in
  argc >= 2 ? (
    let a1 = argv_ptr(sb + 1472, 1) in
    c_streq(sb + 1728, a1, sb + 256) != 0 ? (
      let _w = fx_write(1, sb + 272, 26) in
      _w & 0
    ) : (
      let _w = fx_write(2, sb + 232, 16) in
      2 + (_w & 0)
    )
  ) :
  let er = check_zero_libc_elf(sb + 0, sb + 1728, sb + 1472) in
  er != 0 ? (let _w = fx_write(2, sb + 200, 31) in 3 + (_w & 0)) :
  let cr = run_all_cases(sb + (er & 0)) in
  cr != 0 ? (let _w = fx_write(2, sb + 168, 28) in 1 + (_w & 0)) :
  (let _w = fx_write(1, sb + 144, 20) in _w & 0);

effect(mmap, fs_ro, proc, read, write)
fn main() -> int = run_main(sys_mmap_rw(16384));
