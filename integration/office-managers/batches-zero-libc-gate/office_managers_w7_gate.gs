// Pure-GS zero-libc gate for integration/office-managers
// Verifies all 13 ELF64 binaries (PT_INTERP=0 && PT_DYNAMIC=0) and .gs sources.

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
  let _w2 = wr64le(p + (_w1 & 0), 16, (1717989181 | (1600480105 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1634623853 | (1936876903 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1597470559 | (1702125927 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1769304864 | (1030972788 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, 668465) in
  p + (_w6 & 0) - p;

effect(mmap) fn s_msg_ok_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1163280727 | (1095196471 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1866286420 | (1667851878 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1634557797 | (1701273966 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2002744178 | (1634164535 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1931502964 | (1702127989 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (858865011 | (540225839 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1869768058 | (1651076191 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1263484259 | (10 << 32))) in
  p + (_w7 & 0) - p;

effect(mmap) fn s_msg_bad_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (978473541 | (1802401056 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1853321070 | (1735549216 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, 10) in
  p + (_w2 & 0) - p;

effect(mmap) fn s_msg_fail_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (978473541 | (1952540448 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1634082917 | (1684368489 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, 10) in
  p + (_w2 & 0) - p;

effect(mmap) fn se_0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1852387173 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919378804 | (1869182049 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1718562670 | (1701013862 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1851878701 | (1919248225 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1702506355 | (1814916978 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (795042409 | (1668571490 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (791687528 | (1650421103 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1751348321 | (1885286449 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1667853423 | (1634164601 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1697539444 | (26220 << 32))) in
  p + (_w11 & 0) - p;

effect(mmap) fn sg_0_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1852387173 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919378804 | (1869182049 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1718562670 | (1701013862 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1851878701 | (1919248225 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1702506355 | (1814916978 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (795042409 | (1668571490 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (791687528 | (1650421103 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1751348321 | (1885286449 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1667853423 | (1634164601 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1731093876 | (115 << 32))) in
  p + (_w11 & 0) - p;

effect(mmap) fn se_1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1852387173 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919378804 | (1869182049 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1718562670 | (1701013862 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1851878701 | (1919248225 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1702506355 | (1814916978 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (795042409 | (1668571490 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (791753064 | (1650421103 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1751348321 | (1885286705 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1667853423 | (1634164601 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1697539444 | (26220 << 32))) in
  p + (_w11 & 0) - p;

effect(mmap) fn sg_1_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1852387173 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919378804 | (1869182049 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1718562670 | (1701013862 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1851878701 | (1919248225 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1702506355 | (1814916978 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (795042409 | (1668571490 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (791753064 | (1650421103 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1751348321 | (1885286705 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1667853423 | (1634164601 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1731093876 | (115 << 32))) in
  p + (_w11 & 0) - p;

effect(mmap) fn se_2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1852387173 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919378804 | (1869182049 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1718562670 | (1701013862 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1851878701 | (1919248225 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1702506355 | (1814916978 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (795042409 | (1668571490 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (791818600 | (1650421103 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1751348321 | (1885286961 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1667853423 | (1634164601 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1697539444 | (26220 << 32))) in
  p + (_w11 & 0) - p;

effect(mmap) fn sg_2_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1852387173 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919378804 | (1869182049 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1718562670 | (1701013862 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1851878701 | (1919248225 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1702506355 | (1814916978 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (795042409 | (1668571490 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (791818600 | (1650421103 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1751348321 | (1885286961 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1667853423 | (1634164601 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1731093876 | (115 << 32))) in
  p + (_w11 & 0) - p;

effect(mmap) fn se_3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1852387173 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919378804 | (1869182049 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1718562670 | (1701013862 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1851878701 | (1919248225 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1702506355 | (1814916978 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (795042409 | (1668571490 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (791884136 | (1650421103 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1751348321 | (1885287217 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1667853423 | (1634164601 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1697539444 | (26220 << 32))) in
  p + (_w11 & 0) - p;

effect(mmap) fn sg_3_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1852387173 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919378804 | (1869182049 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1718562670 | (1701013862 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1851878701 | (1919248225 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1702506355 | (1814916978 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (795042409 | (1668571490 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (791884136 | (1650421103 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1751348321 | (1885287217 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1667853423 | (1634164601 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1731093876 | (115 << 32))) in
  p + (_w11 & 0) - p;

effect(mmap) fn se_4_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1852387173 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919378804 | (1869182049 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1718562670 | (1701013862 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1851878701 | (1919248225 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1702506355 | (1814916978 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (795042409 | (1668571490 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1865364072 | (1633836909 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (845702004 | (1819242591 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1601790825 | (1702125927 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, 1718379822) in
  p + (_w11 & 0) - p;

effect(mmap) fn sg_4_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1852387173 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919378804 | (1869182049 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1718562670 | (1701013862 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1851878701 | (1919248225 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1702506355 | (1814916978 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (795042409 | (1668571490 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1865364072 | (1633836909 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (845702004 | (1819242591 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1601790825 | (1702125927 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, 7563054) in
  p + (_w11 & 0) - p;

effect(mmap) fn se_5_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1852387173 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919378804 | (1869182049 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1718562670 | (1701013862 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1851878701 | (1919248225 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1702506355 | (1814916978 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (795042409 | (1668571490 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1865364328 | (1633836909 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (862479220 | (1819242591 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1601790825 | (1702125927 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, 1718379822) in
  p + (_w11 & 0) - p;

effect(mmap) fn sg_5_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1852387173 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919378804 | (1869182049 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1718562670 | (1701013862 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1851878701 | (1919248225 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1702506355 | (1814916978 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (795042409 | (1668571490 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1865364328 | (1633836909 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (862479220 | (1819242591 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1601790825 | (1702125927 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, 7563054) in
  p + (_w11 & 0) - p;

effect(mmap) fn se_6_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1852387173 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919378804 | (1869182049 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1718562670 | (1701013862 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1851878701 | (1919248225 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1702506355 | (1814916978 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (795042409 | (1668571490 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1865364584 | (1633836909 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (879256436 | (1819242591 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1601790825 | (1702125927 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, 1718379822) in
  p + (_w11 & 0) - p;

effect(mmap) fn sg_6_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1852387173 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919378804 | (1869182049 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1718562670 | (1701013862 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1851878701 | (1919248225 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1702506355 | (1814916978 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (795042409 | (1668571490 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1865364584 | (1633836909 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (879256436 | (1819242591 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1601790825 | (1702125927 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, 7563054) in
  p + (_w11 & 0) - p;

effect(mmap) fn se_7_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1852387173 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919378804 | (1869182049 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1718562670 | (1701013862 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1851878701 | (1919248225 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1702506355 | (1814916978 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (795042409 | (1668571490 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1865364840 | (1633836909 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (896033652 | (1819242591 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1601790825 | (1702125927 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, 1718379822) in
  p + (_w11 & 0) - p;

effect(mmap) fn sg_7_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1852387173 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919378804 | (1869182049 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1718562670 | (1701013862 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1851878701 | (1919248225 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1702506355 | (1814916978 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (795042409 | (1668571490 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1865364840 | (1633836909 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (896033652 | (1819242591 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1601790825 | (1702125927 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, 7563054) in
  p + (_w11 & 0) - p;

effect(mmap) fn se_8_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1852387173 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919378804 | (1869182049 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1718562670 | (1701013862 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1851878701 | (1919248225 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1702506355 | (1814916978 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (795042409 | (1668571490 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1865365096 | (1633836909 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (912810868 | (1819242591 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1601790825 | (1702125927 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, 1718379822) in
  p + (_w11 & 0) - p;

effect(mmap) fn sg_8_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1852387173 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919378804 | (1869182049 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1718562670 | (1701013862 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1851878701 | (1919248225 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1702506355 | (1814916978 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (795042409 | (1668571490 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1865365096 | (1633836909 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (912810868 | (1819242591 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1601790825 | (1702125927 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, 7563054) in
  p + (_w11 & 0) - p;

effect(mmap) fn se_9_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1852387173 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919378804 | (1869182049 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1718562670 | (1701013862 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1851878701 | (1919248225 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1702506355 | (1814916978 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (795042409 | (1668571490 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1865365352 | (1633836909 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (929588084 | (1819242591 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1601790825 | (1702125927 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, 1718379822) in
  p + (_w11 & 0) - p;

effect(mmap) fn sg_9_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1852387173 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919378804 | (1869182049 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1718562670 | (1701013862 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1851878701 | (1919248225 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1702506355 | (1814916978 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (795042409 | (1668571490 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1865365352 | (1633836909 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (929588084 | (1819242591 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1601790825 | (1702125927 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, 7563054) in
  p + (_w11 & 0) - p;

effect(mmap) fn se_10_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1852387173 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919378804 | (1869182049 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1718562670 | (1701013862 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1851878701 | (1919248225 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1702506355 | (1814916978 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (795042409 | (1668571490 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1865365608 | (1633836909 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (946365300 | (1819242591 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1601790825 | (1702125927 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, 1718379822) in
  p + (_w11 & 0) - p;

effect(mmap) fn sg_10_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1852387173 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919378804 | (1869182049 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1718562670 | (1701013862 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1851878701 | (1919248225 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1702506355 | (1814916978 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (795042409 | (1668571490 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1865365608 | (1633836909 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (946365300 | (1819242591 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1601790825 | (1702125927 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, 7563054) in
  p + (_w11 & 0) - p;

effect(mmap) fn se_11_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1852387173 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919378804 | (1869182049 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1718562670 | (1701013862 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1851878701 | (1919248225 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1702506355 | (1814916978 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (795042409 | (1668571490 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1865365864 | (1633836909 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (963142516 | (1819242591 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1601790825 | (1702125927 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, 1718379822) in
  p + (_w11 & 0) - p;

effect(mmap) fn sg_11_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1852387173 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919378804 | (1869182049 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1718562670 | (1701013862 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1851878701 | (1919248225 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1702506355 | (1814916978 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (795042409 | (1668571490 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1865365864 | (1633836909 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (963142516 | (1819242591 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1601790825 | (1702125927 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, 7563054) in
  p + (_w11 & 0) - p;

effect(mmap) fn se_12_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1852387173 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919378804 | (1869182049 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1718562670 | (1701013862 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1851878701 | (1919248225 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1702506355 | (1814916978 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (795042409 | (1885302127 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1667853423 | (1634164601 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1697539444 | (26220 << 32))) in
  p + (_w9 & 0) - p;

effect(mmap) fn sg_12_init(p:int) -> int =
  let _w0 = wr64le(p, 0, (1987212079 | (1869770799 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1952671082 | (1936142195 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685021485 | (1852387173 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919378804 | (1869182049 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1718562670 | (1701013862 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1851878701 | (1919248225 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1702506355 | (1814916978 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (795042409 | (1885302127 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1667853423 | (1634164601 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1731093876 | (115 << 32))) in
  p + (_w9 & 0) - p;

effect(mmap)
fn init_grp_0(mem:int) -> int =
  let _s_flag_st = s_flag_st_init(mem + 0) in
  let _s_msg_st = s_msg_st_init(mem + (_s_flag_st & 0) + 16) in
  let _s_msg_ok = s_msg_ok_init(mem + (_s_msg_st & 0) + 72) in
  let _s_msg_bad = s_msg_bad_init(mem + (_s_msg_ok & 0) + 136) in
  let _s_msg_fail = s_msg_fail_init(mem + (_s_msg_bad & 0) + 160) in
  let _se_0 = se_0_init(mem + (_s_msg_fail & 0) + 184) in
  let _sg_0 = sg_0_init(mem + (_se_0 & 0) + 280) in
  let _se_1 = se_1_init(mem + (_sg_0 & 0) + 376) in
  let _sg_1 = sg_1_init(mem + (_se_1 & 0) + 472) in
  let _se_2 = se_2_init(mem + (_sg_1 & 0) + 568) in
  let _sg_2 = sg_2_init(mem + (_se_2 & 0) + 664) in
  let _se_3 = se_3_init(mem + (_sg_2 & 0) + 760) in
  let _sg_3 = sg_3_init(mem + (_se_3 & 0) + 856) in
  let _se_4 = se_4_init(mem + (_sg_3 & 0) + 952) in
  let _sg_4 = sg_4_init(mem + (_se_4 & 0) + 1048) in
  let _se_5 = se_5_init(mem + (_sg_4 & 0) + 1144) in
  let _sg_5 = sg_5_init(mem + (_se_5 & 0) + 1240) in
  let _se_6 = se_6_init(mem + (_sg_5 & 0) + 1336) in
  let _sg_6 = sg_6_init(mem + (_se_6 & 0) + 1432) in
  let _se_7 = se_7_init(mem + (_sg_6 & 0) + 1528) in
  mem + (_se_7 & 0) - mem;

effect(mmap)
fn init_grp_1(mem:int) -> int =
  let _sg_7 = sg_7_init(mem + 1624) in
  let _se_8 = se_8_init(mem + (_sg_7 & 0) + 1720) in
  let _sg_8 = sg_8_init(mem + (_se_8 & 0) + 1816) in
  let _se_9 = se_9_init(mem + (_sg_8 & 0) + 1912) in
  let _sg_9 = sg_9_init(mem + (_se_9 & 0) + 2008) in
  let _se_10 = se_10_init(mem + (_sg_9 & 0) + 2104) in
  let _sg_10 = sg_10_init(mem + (_se_10 & 0) + 2200) in
  let _se_11 = se_11_init(mem + (_sg_10 & 0) + 2296) in
  let _sg_11 = sg_11_init(mem + (_se_11 & 0) + 2392) in
  let _se_12 = se_12_init(mem + (_sg_11 & 0) + 2488) in
  let _sg_12 = sg_12_init(mem + (_se_12 & 0) + 2568) in
  mem + (_sg_12 & 0) - mem;

effect(mmap)
fn init_strs(mem:int) -> int =
  let _ig0 = init_grp_0(mem) in
  let _ig1 = init_grp_1(mem + (_ig0 & 0)) in
  mem + (_ig1 & 0) - mem;

effect(mmap, fs_ro, read)
fn chk_0(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 184, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 280 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_1(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 376, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 472 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_2(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 568, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 664 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_3(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 760, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 856 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_4(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 952, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 1048 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_5(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 1144, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 1240 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_6(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 1336, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 1432 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_7(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 1528, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 1624 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_8(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 1720, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 1816 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_9(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 1912, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 2008 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_10(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 2104, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 2200 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_11(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 2296, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 2392 + (e & 0), sb + 16384);

effect(mmap, fs_ro, read)
fn chk_12(sb:int) -> int =
  let e = check_zero_libc_elf(sb + 2488, sb + 16384, sb + 20480) in
  e != 0 ? e :
  check_file_nonempty(sb + 2568 + (e & 0), sb + 16384);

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
  _r12 & 0;

effect(mmap, fs_ro, read)
fn run_all(sb:int) -> int =
  let _g0 = run_grp_0(sb) in
  _g0 != 0 ? _g0 :
  let _g1 = run_grp_1(sb + (_g0 & 0)) in
  _g1 != 0 ? _g1 :
  _g1 & 0;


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
      let _w = fx_write(1, sb + 16, 51) in
      _w & 0
    ) : (
      let _w = fx_write(2, sb + 136, 17) in
      2 + (_w & 0)
    )
  ) :
  let rc = run_all(sb) in
  rc != 0 ? (
    let _w = fx_write(2, sb + 160, 17) in
    1 + (_w & 0)
  ) : (
    let _w = fx_write(1, sb + 72, 61) in
    _w & 0
  );

effect(mmap, fs_ro, read, write)
fn main() -> int = run_main(sys_mmap_rw(32768));
