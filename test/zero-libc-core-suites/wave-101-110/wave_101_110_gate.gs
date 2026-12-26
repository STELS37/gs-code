// Pure-GS zero-libc wave gate for test/zero-libc-core-suites/wave-101-110/
// Verifies all 10 suite ELF64 binaries (PT_INTERP=0 && PT_DYNAMIC=0) and .gs sources.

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

effect(mmap, fs_ro, read)
fn check_file_nonempty(path:int, buf:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? 201 :
  let n = sys_read(fd, buf, 64) in
  let _c = sys_close(fd + (n & 0)) in
  n <= 0 ? (202 + (_c & 0)) : (_c & 0);


effect(mmap) fn s_flag_st_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702047021 | (1702127212 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 29811) in
  p + (_w1 & 0) - p;

effect(mmap) fn s_msg_st_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1179403603 | (1414743380 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (541806431 | (1702125927 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1986099005 | (808542053 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (825319217 | (1634164528 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1931502964 | (1702127989 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (808533363 | (10 << 32))) in
  p + (_w5 & 0) - p;

effect(mmap) fn s_msg_ok_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1163280727 | (1413564255 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1635204421 | (828335478 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (828322096 | (1734291505 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (543519841 | (1953068403 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (826110821 | (808529712 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1919253024 | (1768709999 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1329423202 | (2635 << 32))) in
  p + (_w6 & 0) - p;

effect(mmap) fn s_msg_bad_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (978473541 | (1802401056 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1853321070 | (1735549216 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, 10) in
  p + (_w2 & 0) - p;

effect(mmap) fn s_msg_fail_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (978473541 | (1769304864 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1730176372 | (543519841 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1818845542 | (681061 << 32))) in
  p + (_w2 & 0) - p;

effect(mmap) fn s_elf_0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (808529253 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (825306417 | (1986342704 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1953852527 | (1601073001 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1701733735 | (1768710514 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1697604986 | (1970040694 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1852795252 | (1852139359 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1818325605 | (1600485993 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (1701998435 | (1918986335 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, (1936942446 | (1718379822 << 32))) in
  let _w15 = wr64le(p + (_w14 & 0), 120, 0) in
  p + (_w15 & 0) - p;

effect(mmap) fn s_gs_0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (808529253 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (825306417 | (1986342704 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1953852527 | (1601073001 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1701733735 | (1768710514 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1697604986 | (1970040694 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1852795252 | (1852139359 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1818325605 | (1600485993 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (1701998435 | (1918986335 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, (1936942446 | (7563054 << 32))) in
  p + (_w14 & 0) - p;

effect(mmap) fn s_elf_1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (808529253 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (825306417 | (1986342704 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1953852527 | (1601073001 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (2003791467 | (1734632812 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (2019909477 | (1851877475 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1697604967 | (1970040694 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1852795252 | (1869507423 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (1684368503 | (1700750695 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, (1634231160 | (1600481134 << 32))) in
  let _w15 = wr64le(p + (_w14 & 0), 120, (1701998435 | (1918986335 << 32))) in
  let _w16 = wr64le(p + (_w15 & 0), 128, (1936942446 | (1718379822 << 32))) in
  let _w17 = wr64le(p + (_w16 & 0), 136, 0) in
  p + (_w17 & 0) - p;

effect(mmap) fn s_gs_1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (808529253 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (825306417 | (1986342704 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1953852527 | (1601073001 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (2003791467 | (1734632812 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (2019909477 | (1851877475 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1697604967 | (1970040694 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1852795252 | (1869507423 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (1684368503 | (1700750695 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, (1634231160 | (1600481134 << 32))) in
  let _w15 = wr64le(p + (_w14 & 0), 120, (1701998435 | (1918986335 << 32))) in
  let _w16 = wr64le(p + (_w15 & 0), 128, (1936942446 | (7563054 << 32))) in
  p + (_w16 & 0) - p;

effect(mmap) fn s_elf_2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (808529253 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (825306417 | (1634610992 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1702259060 | (2037539679 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (795833456 | (1769234798 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1667196278 | (1953528178 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1868783471 | (1751082354 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1701737057 | (1697543027 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, 26220) in
  p + (_w13 & 0) - p;

effect(mmap) fn s_gs_2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (808529253 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (825306417 | (1634610992 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1702259060 | (2037539679 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (795833456 | (1769234798 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1667196278 | (1953528178 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1868783471 | (1751082354 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1701737057 | (1731097459 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, 115) in
  p + (_w13 & 0) - p;

effect(mmap) fn s_elf_3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (808529253 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (825306417 | (1634610992 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1702259060 | (1970235999 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1818324594 | (1784835935 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1601463141 | (1701273968 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1634611059 | (1702259060 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1970235999 | (1818324594 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (1784835935 | (1601463141 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, (1701273968 | (1868783475 << 32))) in
  let _w15 = wr64le(p + (_w14 & 0), 120, (1751082354 | (1701737057 << 32))) in
  let _w16 = wr64le(p + (_w15 & 0), 128, (1697543027 | (26220 << 32))) in
  p + (_w16 & 0) - p;

effect(mmap) fn s_gs_3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (808529253 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (825306417 | (1634610992 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1702259060 | (1970235999 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1818324594 | (1784835935 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1601463141 | (1701273968 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1634611059 | (1702259060 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1970235999 | (1818324594 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (1784835935 | (1601463141 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, (1701273968 | (1868783475 << 32))) in
  let _w15 = wr64le(p + (_w14 & 0), 120, (1751082354 | (1701737057 << 32))) in
  let _w16 = wr64le(p + (_w15 & 0), 128, (1731097459 | (115 << 32))) in
  p + (_w16 & 0) - p;

effect(mmap) fn s_elf_4_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (808529253 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (825306417 | (1634610992 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1702259060 | (1952542047 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1634300517 | (1634611052 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1702259060 | (1952542047 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1634300517 | (1868783468 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1751082354 | (1701737057 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (1697543027 | (26220 << 32))) in
  p + (_w13 & 0) - p;

effect(mmap) fn s_gs_4_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (808529253 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (825306417 | (1634610992 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1702259060 | (1952542047 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1634300517 | (1634611052 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1702259060 | (1952542047 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1634300517 | (1868783468 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1751082354 | (1701737057 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (1731097459 | (115 << 32))) in
  p + (_w13 & 0) - p;

effect(mmap) fn s_elf_5_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (808529253 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (825306417 | (1634610992 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1702259060 | (1952542815 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1634611048 | (1702259060 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1952542815 | (1868783464 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1751082354 | (1701737057 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1697543027 | (26220 << 32))) in
  p + (_w12 & 0) - p;

effect(mmap) fn s_gs_5_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (808529253 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (825306417 | (1634610992 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1702259060 | (1952542815 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1634611048 | (1702259060 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1952542815 | (1868783464 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1751082354 | (1701737057 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1731097459 | (115 << 32))) in
  p + (_w12 & 0) - p;

effect(mmap) fn s_elf_6_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (808529253 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (825306417 | (1634610992 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1702259060 | (1936683103 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1701996404 | (1668505459 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (795697522 | (1769234798 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1885300086 | (1735684975 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1601398130 | (1634886515 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (1868783469 | (1751082354 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, (1701737057 | (1697543027 << 32))) in
  let _w15 = wr64le(p + (_w14 & 0), 120, 26220) in
  p + (_w15 & 0) - p;

effect(mmap) fn s_gs_6_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (808529253 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (825306417 | (1634610992 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1702259060 | (1936683103 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1701996404 | (1668505459 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (795697522 | (1769234798 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1885300086 | (1735684975 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1601398130 | (1634886515 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (1868783469 | (1751082354 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, (1701737057 | (1731097459 << 32))) in
  let _w15 = wr64le(p + (_w14 & 0), 120, 115) in
  p + (_w15 & 0) - p;

effect(mmap) fn s_elf_7_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (808529253 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (825306417 | (1634610992 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1702259060 | (1818587743 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1869182049 | (1935635310 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1701998452 | (1952542255 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1600484969 | (1634493810 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1852795252 | (1953718131 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (1600483951 | (1701998435 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, (1918986335 | (1936942446 << 32))) in
  let _w15 = wr64le(p + (_w14 & 0), 120, 1718379822) in
  p + (_w15 & 0) - p;

effect(mmap) fn s_gs_7_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (808529253 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (825306417 | (1634610992 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1702259060 | (1818587743 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1869182049 | (1935635310 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1701998452 | (1952542255 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1600484969 | (1634493810 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1852795252 | (1953718131 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (1600483951 | (1701998435 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, (1918986335 | (1936942446 << 32))) in
  let _w15 = wr64le(p + (_w14 & 0), 120, 7563054) in
  p + (_w15 & 0) - p;

effect(mmap) fn s_elf_8_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (808529253 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (825306417 | (1634610992 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1702259060 | (1635021663 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1834968436 | (1953392993 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1851879013 | (1848599907 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1986622561 | (1953718117 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1600484449 | (1852399981 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (1634624884 | (1600480110 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, (1701998435 | (1918986335 << 32))) in
  let _w15 = wr64le(p + (_w14 & 0), 120, (1936942446 | (1718379822 << 32))) in
  let _w16 = wr64le(p + (_w15 & 0), 128, 0) in
  p + (_w16 & 0) - p;

effect(mmap) fn s_gs_8_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (808529253 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (825306417 | (1634610992 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1702259060 | (1635021663 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1834968436 | (1953392993 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1851879013 | (1848599907 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1986622561 | (1953718117 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1600484449 | (1852399981 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (1634624884 | (1600480110 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, (1701998435 | (1918986335 << 32))) in
  let _w15 = wr64le(p + (_w14 & 0), 120, (1936942446 | (7563054 << 32))) in
  p + (_w15 & 0) - p;

effect(mmap) fn s_elf_9_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (808529253 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (825306417 | (1634610992 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1702259060 | (1852142687 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1601335155 | (1953656688 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1768714086 | (1634611055 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1702259060 | (1852142687 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1601335155 | (1953656688 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (1768714086 | (1868783471 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, (1751082354 | (1701737057 << 32))) in
  let _w15 = wr64le(p + (_w14 & 0), 120, (1697543027 | (26220 << 32))) in
  p + (_w15 & 0) - p;

effect(mmap) fn s_gs_9_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (808529253 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (825306417 | (1634610992 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1702259060 | (1852142687 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1601335155 | (1953656688 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1768714086 | (1634611055 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1702259060 | (1852142687 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1601335155 | (1953656688 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (1768714086 | (1868783471 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, (1751082354 | (1701737057 << 32))) in
  let _w15 = wr64le(p + (_w14 & 0), 120, (1731097459 | (115 << 32))) in
  p + (_w15 & 0) - p;

effect(mmap)
fn init_strs(mem:int) -> int =
  let _s_flag_st = s_flag_st_init(mem + 0) in
  let _s_msg_st = s_msg_st_init(mem + (_s_flag_st & 0) + 16) in
  let _s_msg_ok = s_msg_ok_init(mem + (_s_msg_st & 0) + 64) in
  let _s_msg_bad = s_msg_bad_init(mem + (_s_msg_ok & 0) + 120) in
  let _s_msg_fail = s_msg_fail_init(mem + (_s_msg_bad & 0) + 144) in
  let _s_elf_0 = s_elf_0_init(mem + (_s_msg_fail & 0) + 168) in
  let _s_gs_0 = s_gs_0_init(mem + (_s_elf_0 & 0) + 296) in
  let _s_elf_1 = s_elf_1_init(mem + (_s_gs_0 & 0) + 416) in
  let _s_gs_1 = s_gs_1_init(mem + (_s_elf_1 & 0) + 560) in
  let _s_elf_2 = s_elf_2_init(mem + (_s_gs_1 & 0) + 696) in
  let _s_gs_2 = s_gs_2_init(mem + (_s_elf_2 & 0) + 808) in
  let _s_elf_3 = s_elf_3_init(mem + (_s_gs_2 & 0) + 920) in
  let _s_gs_3 = s_gs_3_init(mem + (_s_elf_3 & 0) + 1056) in
  let _s_elf_4 = s_elf_4_init(mem + (_s_gs_3 & 0) + 1192) in
  let _s_gs_4 = s_gs_4_init(mem + (_s_elf_4 & 0) + 1304) in
  let _s_elf_5 = s_elf_5_init(mem + (_s_gs_4 & 0) + 1416) in
  let _s_gs_5 = s_gs_5_init(mem + (_s_elf_5 & 0) + 1520) in
  let _s_elf_6 = s_elf_6_init(mem + (_s_gs_5 & 0) + 1624) in
  let _s_gs_6 = s_gs_6_init(mem + (_s_elf_6 & 0) + 1752) in
  let _s_elf_7 = s_elf_7_init(mem + (_s_gs_6 & 0) + 1880) in
  let _s_gs_7 = s_gs_7_init(mem + (_s_elf_7 & 0) + 2008) in
  let _s_elf_8 = s_elf_8_init(mem + (_s_gs_7 & 0) + 2136) in
  let _s_gs_8 = s_gs_8_init(mem + (_s_elf_8 & 0) + 2272) in
  let _s_elf_9 = s_elf_9_init(mem + (_s_gs_8 & 0) + 2400) in
  let _s_gs_9 = s_gs_9_init(mem + (_s_elf_9 & 0) + 2528) in
  mem + (_s_gs_9 & 0) - mem;

effect(mmap, fs_ro, read)
fn chk_suite_0(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 168, sb + 4096, sb + 8192) in
  e != 0 ? e :
  check_file_nonempty(sb + 296 + (e & 0), sb + 4096);

effect(mmap, fs_ro, read)
fn chk_suite_1(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 416, sb + 4096, sb + 8192) in
  e != 0 ? e :
  check_file_nonempty(sb + 560 + (e & 0), sb + 4096);

effect(mmap, fs_ro, read)
fn chk_suite_2(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 696, sb + 4096, sb + 8192) in
  e != 0 ? e :
  check_file_nonempty(sb + 808 + (e & 0), sb + 4096);

effect(mmap, fs_ro, read)
fn chk_suite_3(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 920, sb + 4096, sb + 8192) in
  e != 0 ? e :
  check_file_nonempty(sb + 1056 + (e & 0), sb + 4096);

effect(mmap, fs_ro, read)
fn chk_suite_4(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 1192, sb + 4096, sb + 8192) in
  e != 0 ? e :
  check_file_nonempty(sb + 1304 + (e & 0), sb + 4096);

effect(mmap, fs_ro, read)
fn chk_suite_5(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 1416, sb + 4096, sb + 8192) in
  e != 0 ? e :
  check_file_nonempty(sb + 1520 + (e & 0), sb + 4096);

effect(mmap, fs_ro, read)
fn chk_suite_6(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 1624, sb + 4096, sb + 8192) in
  e != 0 ? e :
  check_file_nonempty(sb + 1752 + (e & 0), sb + 4096);

effect(mmap, fs_ro, read)
fn chk_suite_7(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 1880, sb + 4096, sb + 8192) in
  e != 0 ? e :
  check_file_nonempty(sb + 2008 + (e & 0), sb + 4096);

effect(mmap, fs_ro, read)
fn chk_suite_8(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 2136, sb + 4096, sb + 8192) in
  e != 0 ? e :
  check_file_nonempty(sb + 2272 + (e & 0), sb + 4096);

effect(mmap, fs_ro, read)
fn chk_suite_9(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 2400, sb + 4096, sb + 8192) in
  e != 0 ? e :
  check_file_nonempty(sb + 2528 + (e & 0), sb + 4096);

effect(mmap, fs_ro, read)
fn run_all(sb:int) -> int =
  let _r0 = chk_suite_0(sb) in
  _r0 != 0 ? _r0 :
  let _r1 = chk_suite_1(sb + (_r0 & 0)) in
  _r1 != 0 ? _r1 :
  let _r2 = chk_suite_2(sb + (_r1 & 0)) in
  _r2 != 0 ? _r2 :
  let _r3 = chk_suite_3(sb + (_r2 & 0)) in
  _r3 != 0 ? _r3 :
  let _r4 = chk_suite_4(sb + (_r3 & 0)) in
  _r4 != 0 ? _r4 :
  let _r5 = chk_suite_5(sb + (_r4 & 0)) in
  _r5 != 0 ? _r5 :
  let _r6 = chk_suite_6(sb + (_r5 & 0)) in
  _r6 != 0 ? _r6 :
  let _r7 = chk_suite_7(sb + (_r6 & 0)) in
  _r7 != 0 ? _r7 :
  let _r8 = chk_suite_8(sb + (_r7 & 0)) in
  _r8 != 0 ? _r8 :
  let _r9 = chk_suite_9(sb + (_r8 & 0)) in
  _r9 != 0 ? _r9 :
  _r9 & 0;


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
  let argc = count_argc(sb + 8192) in
  argc >= 2 ? (
    let a1 = argv_ptr(sb + 8192, 1) in
    c_streq(sb + 8192, a1, sb + 0) != 0 ? (
      let _w = fx_write(1, sb + 16, 45) in
      _w & 0
    ) : (
      let _w = fx_write(2, sb + 120, 17) in
      2 + (_w & 0)
    )
  ) :
  let rc = run_all(sb) in
  rc != 0 ? (
    let _w = fx_write(2, sb + 144, 23) in
    1 + (_w & 0)
  ) : (
    let _w = fx_write(1, sb + 64, 54) in
    _w & 0
  );

effect(mmap, fs_ro, read, write)
fn main() -> int = run_main(sys_mmap_rw(16384));
