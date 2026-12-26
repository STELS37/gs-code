// Pure-GS zero-libc wave gate for test/zero-libc-core-suites/wave-91-100/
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
  let _w2 = wr64le(p + (_w1 & 0), 16, (1986099005 | (825843557 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (808464735 | (1952540511 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1970479205 | (1936028777 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, 170930493) in
  p + (_w5 & 0) - p;

effect(mmap) fn s_msg_ok_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1163280727 | (1413564255 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1635204421 | (962553206 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (808542001 | (1634164528 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1931502964 | (1702127989 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (808533363 | (540029231 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1869768058 | (1651076191 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1263484259 | (10 << 32))) in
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
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (825830757 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (808464685 | (1870030127 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1769239916 | (1697607279 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1970040694 | (1852795252 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1919902559 | (1634230117 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1936027250 | (1818570355 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, 102) in
  p + (_w12 & 0) - p;

effect(mmap) fn s_gs_0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (825830757 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (808464685 | (1870030127 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1769239916 | (1697607279 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1970040694 | (1852795252 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1919902559 | (1634230117 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1936027250 | (1936141939 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, 0) in
  p + (_w12 & 0) - p;

effect(mmap) fn s_elf_1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (825830757 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (808464685 | (1952542255 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1600484969 | (1953067617 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1952804200 | (1700750185 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1869508451 | (1848605037 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1986622561 | (1918984037 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1835562089 | (1667855461 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (1868784991 | (2037215086 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, (1919902559 | (1634230117 << 32))) in
  let _w15 = wr64le(p + (_w14 & 0), 120, (1936027250 | (1818570355 << 32))) in
  let _w16 = wr64le(p + (_w15 & 0), 128, 102) in
  p + (_w16 & 0) - p;

effect(mmap) fn s_gs_1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (825830757 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (808464685 | (1952542255 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1600484969 | (1953067617 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1952804200 | (1700750185 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1869508451 | (1848605037 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1986622561 | (1918984037 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1835562089 | (1667855461 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (1868784991 | (2037215086 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, (1919902559 | (1634230117 << 32))) in
  let _w15 = wr64le(p + (_w14 & 0), 120, (1936027250 | (1936141939 << 32))) in
  let _w16 = wr64le(p + (_w15 & 0), 128, 0) in
  p + (_w16 & 0) - p;

effect(mmap) fn s_elf_2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (825830757 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (808464685 | (1952542255 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1600484969 | (1953654115 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1667851881 | (795178081 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1769234798 | (1667196278 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1769239141 | (1633904998 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1667196276 | (1600483951 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (1852989800 | (779318117 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, 6712421) in
  p + (_w14 & 0) - p;

effect(mmap) fn s_gs_2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (825830757 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (808464685 | (1952542255 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1600484969 | (1953654115 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1667851881 | (795178081 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1769234798 | (1667196278 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1769239141 | (1633904998 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1667196276 | (1600483951 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (1852989800 | (779318117 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, 29543) in
  p + (_w14 & 0) - p;

effect(mmap) fn s_elf_3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (825830757 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (808464685 | (1952542255 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1600484969 | (1886220131 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1852141167 | (1848603508 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1986622561 | (1868783461 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1852797037 | (1937010277 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1919902559 | (1634230117 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (1936027250 | (1818570355 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, 102) in
  p + (_w14 & 0) - p;

effect(mmap) fn s_gs_3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (825830757 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (808464685 | (1952542255 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1600484969 | (1886220131 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1852141167 | (1848603508 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1986622561 | (1868783461 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1852797037 | (1937010277 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1919902559 | (1634230117 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (1936027250 | (1936141939 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, 0) in
  p + (_w14 & 0) - p;

effect(mmap) fn s_elf_4_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (825830757 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (808464685 | (1952542255 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1600484969 | (796094052 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1769234798 | (1683973494 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1667199854 | (1600483951 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1852989800 | (779318117 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, 6712421) in
  p + (_w12 & 0) - p;

effect(mmap) fn s_gs_4_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (825830757 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (808464685 | (1952542255 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1600484969 | (796094052 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1769234798 | (1683973494 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1667199854 | (1600483951 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1852989800 | (779318117 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, 29543) in
  p + (_w12 & 0) - p;

effect(mmap) fn s_elf_5_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (825830757 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (808464685 | (1952542255 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1600484969 | (1936876912 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1702130537 | (1935635566 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1702195557 | (795173742 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1769234798 | (1885300086 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1769173605 | (1852142707 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (1702059892 | (1852142961 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, (1667196259 | (1600483951 << 32))) in
  let _w15 = wr64le(p + (_w14 & 0), 120, (1852989800 | (779318117 << 32))) in
  let _w16 = wr64le(p + (_w15 & 0), 128, 6712421) in
  p + (_w16 & 0) - p;

effect(mmap) fn s_gs_5_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (825830757 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (808464685 | (1952542255 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1600484969 | (1936876912 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1702130537 | (1935635566 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1702195557 | (795173742 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1769234798 | (1885300086 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1769173605 | (1852142707 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (1702059892 | (1852142961 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, (1667196259 | (1600483951 << 32))) in
  let _w15 = wr64le(p + (_w14 & 0), 120, (1852989800 | (779318117 << 32))) in
  let _w16 = wr64le(p + (_w15 & 0), 128, 29543) in
  p + (_w16 & 0) - p;

effect(mmap) fn s_elf_6_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (825830757 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (808464685 | (1952542255 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1600484969 | (1634493810 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1852795252 | (1835361375 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (795111009 | (1769234798 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1918854518 | (1952541797 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1601073001 | (1634559332 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (1667196014 | (1600483951 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, (1852989800 | (779318117 << 32))) in
  let _w15 = wr64le(p + (_w14 & 0), 120, 6712421) in
  p + (_w15 & 0) - p;

effect(mmap) fn s_gs_6_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (825830757 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (808464685 | (1952542255 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1600484969 | (1634493810 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1852795252 | (1835361375 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (795111009 | (1769234798 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1918854518 | (1952541797 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1601073001 | (1634559332 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (1667196014 | (1600483951 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, (1852989800 | (779318117 << 32))) in
  let _w15 = wr64le(p + (_w14 & 0), 120, 29543) in
  p + (_w15 & 0) - p;

effect(mmap) fn s_elf_7_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (825830757 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (808464685 | (1952542255 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1600484969 | (2003134838 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1953656688 | (1952542255 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1600484969 | (2003134838 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1953656688 | (1919902559 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1634230117 | (1936027250 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (1818570355 | (102 << 32))) in
  p + (_w13 & 0) - p;

effect(mmap) fn s_gs_7_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (825830757 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (808464685 | (1952542255 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1600484969 | (2003134838 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1953656688 | (1952542255 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1600484969 | (2003134838 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1953656688 | (1919902559 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1634230117 | (1936027250 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, 1936141939) in
  p + (_w13 & 0) - p;

effect(mmap) fn s_elf_8_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (825830757 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (808464685 | (1952542255 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1600484969 | (1970497910 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1667198049 | (1869639023 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1769236851 | (1848602223 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1986622561 | (1769365349 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1818326387 | (1836016479 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (1769172848 | (1852795252 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, (1919902559 | (1634230117 << 32))) in
  let _w15 = wr64le(p + (_w14 & 0), 120, (1936027250 | (1818570355 << 32))) in
  let _w16 = wr64le(p + (_w15 & 0), 128, 102) in
  p + (_w16 & 0) - p;

effect(mmap) fn s_gs_8_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (825830757 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (808464685 | (1952542255 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1600484969 | (1970497910 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1667198049 | (1869639023 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1769236851 | (1848602223 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1986622561 | (1769365349 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1818326387 | (1836016479 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (1769172848 | (1852795252 << 32))) in
  let _w14 = wr64le(p + (_w13 & 0), 112, (1919902559 | (1634230117 << 32))) in
  let _w15 = wr64le(p + (_w14 & 0), 120, (1936027250 | (1936141939 << 32))) in
  let _w16 = wr64le(p + (_w15 & 0), 128, 0) in
  p + (_w16 & 0) - p;

effect(mmap) fn s_elf_9_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (825830757 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (808464685 | (1952542255 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1600484969 | (1935828343 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1701536623 | (1634611060 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1702259060 | (1650816863 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1801678707 | (1667200101 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1600483951 | (1852989800 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (779318117 | (6712421 << 32))) in
  p + (_w13 & 0) - p;

effect(mmap) fn s_gs_9_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1702113125 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049930355 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1919902509 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970482533 | (1936028777 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1986098991 | (825830757 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (808464685 | (1952542255 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1600484969 | (1935828343 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1701536623 | (1634611060 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1702259060 | (1650816863 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1801678707 | (1667200101 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1600483951 | (1852989800 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (779318117 | (29543 << 32))) in
  p + (_w13 & 0) - p;

effect(mmap)
fn init_strs(mem:int) -> int =
  let _s_flag_st = s_flag_st_init(mem + 0) in
  let _s_msg_st = s_msg_st_init(mem + (_s_flag_st & 0) + 16) in
  let _s_msg_ok = s_msg_ok_init(mem + (_s_msg_st & 0) + 64) in
  let _s_msg_bad = s_msg_bad_init(mem + (_s_msg_ok & 0) + 120) in
  let _s_msg_fail = s_msg_fail_init(mem + (_s_msg_bad & 0) + 144) in
  let _s_elf_0 = s_elf_0_init(mem + (_s_msg_fail & 0) + 168) in
  let _s_gs_0 = s_gs_0_init(mem + (_s_elf_0 & 0) + 272) in
  let _s_elf_1 = s_elf_1_init(mem + (_s_gs_0 & 0) + 376) in
  let _s_gs_1 = s_gs_1_init(mem + (_s_elf_1 & 0) + 512) in
  let _s_elf_2 = s_elf_2_init(mem + (_s_gs_1 & 0) + 648) in
  let _s_gs_2 = s_gs_2_init(mem + (_s_elf_2 & 0) + 768) in
  let _s_elf_3 = s_elf_3_init(mem + (_s_gs_2 & 0) + 888) in
  let _s_gs_3 = s_gs_3_init(mem + (_s_elf_3 & 0) + 1008) in
  let _s_elf_4 = s_elf_4_init(mem + (_s_gs_3 & 0) + 1128) in
  let _s_gs_4 = s_gs_4_init(mem + (_s_elf_4 & 0) + 1232) in
  let _s_elf_5 = s_elf_5_init(mem + (_s_gs_4 & 0) + 1336) in
  let _s_gs_5 = s_gs_5_init(mem + (_s_elf_5 & 0) + 1472) in
  let _s_elf_6 = s_elf_6_init(mem + (_s_gs_5 & 0) + 1608) in
  let _s_gs_6 = s_gs_6_init(mem + (_s_elf_6 & 0) + 1736) in
  let _s_elf_7 = s_elf_7_init(mem + (_s_gs_6 & 0) + 1864) in
  let _s_gs_7 = s_gs_7_init(mem + (_s_elf_7 & 0) + 1976) in
  let _s_elf_8 = s_elf_8_init(mem + (_s_gs_7 & 0) + 2088) in
  let _s_gs_8 = s_gs_8_init(mem + (_s_elf_8 & 0) + 2224) in
  let _s_elf_9 = s_elf_9_init(mem + (_s_gs_8 & 0) + 2360) in
  let _s_gs_9 = s_gs_9_init(mem + (_s_elf_9 & 0) + 2472) in
  mem + (_s_gs_9 & 0) - mem;

effect(mmap, fs_ro, read)
fn chk_suite_0(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 168, sb + 4096, sb + 8192) in
  e != 0 ? e :
  check_file_nonempty(sb + 272 + (e & 0), sb + 4096);

effect(mmap, fs_ro, read)
fn chk_suite_1(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 376, sb + 4096, sb + 8192) in
  e != 0 ? e :
  check_file_nonempty(sb + 512 + (e & 0), sb + 4096);

effect(mmap, fs_ro, read)
fn chk_suite_2(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 648, sb + 4096, sb + 8192) in
  e != 0 ? e :
  check_file_nonempty(sb + 768 + (e & 0), sb + 4096);

effect(mmap, fs_ro, read)
fn chk_suite_3(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 888, sb + 4096, sb + 8192) in
  e != 0 ? e :
  check_file_nonempty(sb + 1008 + (e & 0), sb + 4096);

effect(mmap, fs_ro, read)
fn chk_suite_4(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 1128, sb + 4096, sb + 8192) in
  e != 0 ? e :
  check_file_nonempty(sb + 1232 + (e & 0), sb + 4096);

effect(mmap, fs_ro, read)
fn chk_suite_5(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 1336, sb + 4096, sb + 8192) in
  e != 0 ? e :
  check_file_nonempty(sb + 1472 + (e & 0), sb + 4096);

effect(mmap, fs_ro, read)
fn chk_suite_6(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 1608, sb + 4096, sb + 8192) in
  e != 0 ? e :
  check_file_nonempty(sb + 1736 + (e & 0), sb + 4096);

effect(mmap, fs_ro, read)
fn chk_suite_7(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 1864, sb + 4096, sb + 8192) in
  e != 0 ? e :
  check_file_nonempty(sb + 1976 + (e & 0), sb + 4096);

effect(mmap, fs_ro, read)
fn chk_suite_8(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 2088, sb + 4096, sb + 8192) in
  e != 0 ? e :
  check_file_nonempty(sb + 2224 + (e & 0), sb + 4096);

effect(mmap, fs_ro, read)
fn chk_suite_9(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 2360, sb + 4096, sb + 8192) in
  e != 0 ? e :
  check_file_nonempty(sb + 2472 + (e & 0), sb + 4096);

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
      let _w = fx_write(1, sb + 16, 44) in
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
    let _w = fx_write(1, sb + 64, 53) in
    _w & 0
  );

effect(mmap, fs_ro, read, write)
fn main() -> int = run_main(sys_mmap_rw(16384));
