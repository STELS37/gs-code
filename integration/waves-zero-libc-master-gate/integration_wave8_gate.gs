// Pure-GS zero-libc Wave 8 gate for integration/*
// Verifies 47 unique retired-sh directories (ELF64 PT_INTERP=0 && PT_DYNAMIC=0 + .gs non-empty).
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

effect(mmap) fn s_flag_st(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702047021 | (1702127212 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (29811 | (0 << 32))) in
  _w1 & 0;
effect(mmap) fn s_msg_st(p:int) -> int =
  let _w0 = wr64le(p, 0, (1163280727 | (1095196472 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1398752596 | (1413893189 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1599361861 | (1931496271 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1702127989 | (926170483 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (171389999 | (0 << 32))) in
  _w4 & 0;
effect(mmap) fn s_msg_ok(p:int) -> int =
  let _w0 = wr64le(p, 0, (1163280727 | (1095196472 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1348420948 | (542331713 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1953068403 | (876442469 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (926166839 | (10 << 32))) in
  _w3 & 0;
effect(mmap) fn s_msg_bad(p:int) -> int =
  let _w0 = wr64le(p, 0, (1163280727 | (1095196472 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1113539924 | (1096762433 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (673618 | (0 << 32))) in
  _w2 & 0;
effect(mmap) fn s_msg_fail(p:int) -> int =
  let _w0 = wr64le(p, 0, (1163280727 | (1095196472 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1180648788 | (172771649 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (0 | (0 << 32))) in
  _w2 & 0;
effect(mmap) fn s_e0(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1852139361 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1667575156 | (1937339247 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (762144116 | (1702125927 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1601398575 | (1852139361 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1667587956 | (1937339247 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1601004916 | (1702125927 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1718379822 | (0 << 32))) in
  _w7 & 0;
effect(mmap) fn s_g0(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1852139361 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1667575156 | (1937339247 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (762144116 | (1702125927 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1601398575 | (1852139361 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1667587956 | (1937339247 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1601004916 | (1702125927 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (7563054 | (0 << 32))) in
  _w7 & 0;
effect(mmap, fs_ro, read)
fn chk_0(sb:int) -> int =
  let _a = s_e0(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g0(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e1(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1852139361 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (761489780 | (1852142177 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1936142177 | (1701994847 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1683972462 | (1886741605 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1952540511 | (1818570341 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (102 | (0 << 32))) in
  _w6 & 0;
effect(mmap) fn s_g1(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1852139361 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (761489780 | (1852142177 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1936142177 | (1701994847 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1683972462 | (1886741605 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1952540511 | (1936141925 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (0 | (0 << 32))) in
  _w6 & 0;
effect(mmap, fs_ro, read)
fn chk_1(sb:int) -> int =
  let _a = s_e1(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g1(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e2(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (762080353 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1701147252 | (1634545011 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919251571 | (1952540461 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1936142181 | (1819042143 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1701999711 | (1667199845 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1634164585 | (1697539444 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (26220 | (0 << 32))) in
  _w7 & 0;
effect(mmap) fn s_g2(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (762080353 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1701147252 | (1634545011 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919251571 | (1952540461 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1936142181 | (1819042143 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1701999711 | (1667199845 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1634164585 | (1731093876 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (115 | (0 << 32))) in
  _w7 & 0;
effect(mmap, fs_ro, read)
fn chk_2(sb:int) -> int =
  let _a = s_e2(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g2(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e3(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1936748641 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1919253037 | (1768697199 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049925986 | (1601139301 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1920427378 | (1600484457 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1953785203 | (1701668204 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1985967214 | (1718186597 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (779249001 | (6712421 << 32))) in
  _w7 & 0;
effect(mmap) fn s_g3(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1936748641 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1919253037 | (1768697199 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049925986 | (1601139301 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1920427378 | (1600484457 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1953785203 | (1701668204 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1985967214 | (1718186597 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (779249001 | (29543 << 32))) in
  _w7 & 0;
effect(mmap, fs_ro, read)
fn chk_3(sb:int) -> int =
  let _a = s_e3(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g3(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e4(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1668179298 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (2019896680 | (1819307361 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1731031909 | (1936142195 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1635280223 | (1701605485 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970429811 | (1919250030 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1718379822 | (0 << 32))) in
  _w6 & 0;
effect(mmap) fn s_g4(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1668179298 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (2019896680 | (1819307361 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1731031909 | (1936142195 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1635280223 | (1701605485 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1970429811 | (1919250030 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (7563054 | (0 << 32))) in
  _w6 & 0;
effect(mmap, fs_ro, read)
fn chk_4(sb:int) -> int =
  let _a = s_e4(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g4(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e5(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (762733924 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1949135722 | (1937011557 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (796092205 | (1683977063 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1952413285 | (1601467237 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1852732786 | (1697542757 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (26220 | (0 << 32))) in
  _w6 & 0;
effect(mmap) fn s_g5(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (762733924 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1949135722 | (1937011557 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (796092205 | (1683977063 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1952413285 | (1601467237 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1852732786 | (1731097189 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (115 | (0 << 32))) in
  _w6 & 0;
effect(mmap, fs_ro, read)
fn chk_5(sb:int) -> int =
  let _a = s_e5(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g5(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e6(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (761606757 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1868787823 | (762537316 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1697593394 | (1868522802 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1685021552 | (845116261 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1818570296 | (102 << 32))) in
  _w5 & 0;
effect(mmap) fn s_g6(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (761606757 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1868787823 | (762537316 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1697593394 | (1868522802 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1685021552 | (845116261 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1936141880 | (0 << 32))) in
  _w5 & 0;
effect(mmap, fs_ro, read)
fn chk_6(sb:int) -> int =
  let _a = s_e6(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g6(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e7(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1634625894 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1702505836 | (1814916978 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1667327845 | (1936142201 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1701273951 | (1667855470 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1701994847 | (1697538414 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (26220 | (0 << 32))) in
  _w6 & 0;
effect(mmap) fn s_g7(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1634625894 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1702505836 | (1814916978 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1667327845 | (1936142201 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1701273951 | (1667855470 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1701994847 | (1731092846 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (115 | (0 << 32))) in
  _w6 & 0;
effect(mmap, fs_ro, read)
fn chk_7(sb:int) -> int =
  let _a = s_e7(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g7(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e8(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1835102822 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1852124517 | (1869374838 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1647142256 | (1768189545 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (796092270 | (1953066341 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1953785951 | (1953718128 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1937077345 | (1718379822 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (0 | (0 << 32))) in
  _w7 & 0;
effect(mmap) fn s_g8(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1835102822 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1852124517 | (1869374838 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1647142256 | (1768189545 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (796092270 | (1835102822 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1852137317 | (1869374838 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1650419056 | (1768189545 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1601398638 | (778383973 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (29543 | (0 << 32))) in
  _w8 & 0;
effect(mmap, fs_ro, read)
fn chk_8(sb:int) -> int =
  let _a = s_e8(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g8(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e9(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1701147239 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1634231150 | (1869163892 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1853190701 | (1701669236 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1701996335 | (1751346789 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1717531745 | (1851879017 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1667196259 | (778400367 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (6712421 | (0 << 32))) in
  _w7 & 0;
effect(mmap) fn s_g9(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1701147239 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1634231150 | (1869163892 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1853190701 | (1701669236 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1701996335 | (1751346789 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1717531745 | (1851879017 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1667196259 | (778400367 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (29543 | (0 << 32))) in
  _w7 & 0;
effect(mmap, fs_ro, read)
fn chk_9(sb:int) -> int =
  let _a = s_e9(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g9(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e10(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1701147239 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1634231150 | (1869163892 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1986098989 | (1731146085 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1869176675 | (1869374047 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1634754402 | (1751083124 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1600680801 | (1701998435 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1718379822 | (0 << 32))) in
  _w7 & 0;
effect(mmap) fn s_g10(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1701147239 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1634231150 | (1869163892 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1986098989 | (1731146085 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1869176675 | (1869374047 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1634754402 | (1751083124 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1600680801 | (1701998435 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (7563054 | (0 << 32))) in
  _w7 & 0;
effect(mmap, fs_ro, read)
fn chk_10(sb:int) -> int =
  let _a = s_e10(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g10(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e11(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1701147239 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1634231150 | (1869163892 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1986098989 | (1731146341 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1869176675 | (1952538418 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1751343476 | (1953391981 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1835625823 | (1818320741 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1601662828 | (1701998435 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (779315039 | (6712421 << 32))) in
  _w8 & 0;
effect(mmap) fn s_g11(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1701147239 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1634231150 | (1869163892 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1986098989 | (1731146341 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1869176675 | (1952538418 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1751343476 | (1953391981 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1835625823 | (1818320741 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1601662828 | (1701998435 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (7563054 | (0 << 32))) in
  _w8 & 0;
effect(mmap, fs_ro, read)
fn chk_11(sb:int) -> int =
  let _a = s_e11(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g11(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e12(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1701147239 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1634231150 | (1869163892 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1986098989 | (774845285 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1697543015 | (26220 << 32))) in
  _w4 & 0;
effect(mmap) fn s_g12(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1701147239 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1634231150 | (1869163892 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1986098989 | (1731146597 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1869176675 | (1969315635 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1700751476 | (1919512696 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1868783481 | (1731093874 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (115 | (0 << 32))) in
  _w7 & 0;
effect(mmap, fs_ro, read)
fn chk_12(sb:int) -> int =
  let _a = s_e12(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g12(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e13(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1701147239 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1634231150 | (1953705332 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1633971809 | (1701736300 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1600349999 | (1601009253 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1701012850 | (1952412782 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1885302889 | (1718579058 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1952540511 | (1818570341 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (102 | (0 << 32))) in
  _w8 & 0;
effect(mmap) fn s_g13(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1701147239 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1634231150 | (1953705332 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1633971809 | (1701736300 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1600349999 | (1601009253 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1701012850 | (1952412782 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1885302889 | (1718579058 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1952540511 | (1936141925 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (0 | (0 << 32))) in
  _w8 & 0;
effect(mmap, fs_ro, read)
fn chk_13(sb:int) -> int =
  let _a = s_e13(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g13(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e14(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1701147239 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1634231150 | (1702506356 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1814916978 | (795042409 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (762148453 | (761619814 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1886220131 | (1852141167 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1731162996 | (1986355043 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1701207917 | (1868783461 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1852797037 | (1937010277 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1718379822 | (0 << 32))) in
  _w9 & 0;
effect(mmap) fn s_g14(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1701147239 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1634231150 | (1702506356 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1814916978 | (795042409 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (762148453 | (761619814 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1886220131 | (1852141167 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1731162996 | (1986355043 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1701207917 | (1868783461 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1852797037 | (1937010277 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (7563054 | (0 << 32))) in
  _w9 & 0;
effect(mmap, fs_ro, read)
fn chk_14(sb:int) -> int =
  let _a = s_e14(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g14(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e15(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (762278759 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1751343459 | (1702505829 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1814916978 | (795042409 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1734308711 | (1667198835 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1701340001 | (1952540511 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1818570341 | (102 << 32))) in
  _w6 & 0;
effect(mmap) fn s_g15(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (762278759 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1751343459 | (1702505829 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1814916978 | (795042409 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1734308711 | (1667198835 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1701340001 | (1952540511 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1936141925 | (0 << 32))) in
  _w6 & 0;
effect(mmap, fs_ro, read)
fn chk_15(sb:int) -> int =
  let _a = s_e15(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g15(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e16(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1886680168 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1919253039 | (1768697199 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1731158882 | (1952997235 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1717530740 | (1953394546 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1600417381 | (1702060655 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1919252082 | (1718379822 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (0 | (0 << 32))) in
  _w7 & 0;
effect(mmap) fn s_g16(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1886680168 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1919253039 | (1768697199 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1731158882 | (1952997235 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1717530740 | (1953394546 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1600417381 | (1702060655 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1919252082 | (7563054 << 32))) in
  _w6 & 0;
effect(mmap, fs_ro, read)
fn chk_16(sb:int) -> int =
  let _a = s_e16(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g16(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e17(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1702259052 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685024301 | (1969302885 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (796158308 | (1818194791 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1600484969 | (1701080942 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1685414239 | (1697543273 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (26220 | (0 << 32))) in
  _w6 & 0;
effect(mmap) fn s_g17(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1702259052 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685024301 | (1969302885 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (796158308 | (1818194791 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1600484969 | (1701080942 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1685414239 | (1731097705 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (115 | (0 << 32))) in
  _w6 & 0;
effect(mmap, fs_ro, read)
fn chk_17(sb:int) -> int =
  let _a = s_e17(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g17(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e18(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1630365046 | (2049929328 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (762278501 | (1667393900 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1952542255 | (1600484969 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1601204321 | (1702454635 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1919901540 | (779248996 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (6712421 | (0 << 32))) in
  _w7 & 0;
effect(mmap) fn s_g18(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1630365046 | (2049929328 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (762278501 | (1667393900 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1952542255 | (1600484969 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1601204321 | (1702454635 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1919901540 | (779248996 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (29543 | (0 << 32))) in
  _w7 & 0;
effect(mmap, fs_ro, read)
fn chk_18(sb:int) -> int =
  let _a = s_e18(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g18(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e19(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1647142262 | (1751346789 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919253037 | (1768697199 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1647272802 | (1751346789 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1952670047 | (1600484969 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1818324839 | (1684957535 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1697544293 | (26220 << 32))) in
  _w7 & 0;
effect(mmap) fn s_g19(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1647142262 | (1751346789 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919253037 | (1768697199 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1647272802 | (1751346789 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1952670047 | (1600484969 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1818324839 | (1684957535 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1731098725 | (115 << 32))) in
  _w7 & 0;
effect(mmap, fs_ro, read)
fn chk_19(sb:int) -> int =
  let _a = s_e19(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g19(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e20(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1663919478 | (1953528178 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1702505839 | (1814916978 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (795042409 | (1769234798 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1667196278 | (1953528178 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1868783471 | (1634890862 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1734308963 | (778400865 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (6712421 | (0 << 32))) in
  _w8 & 0;
effect(mmap) fn s_g20(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1663919478 | (1953528178 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1702505839 | (1814916978 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (795042409 | (1769234798 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1667196278 | (1953528178 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1868783471 | (1634890862 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1734308963 | (778400865 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (29543 | (0 << 32))) in
  _w8 & 0;
effect(mmap, fs_ro, read)
fn chk_20(sb:int) -> int =
  let _a = s_e20(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g20(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e21(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1680696694 | (2049799022 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (762278501 | (1667393900 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1952542255 | (1600484969 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1601400420 | (1953394531 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1952670066 | (1952540511 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1818570341 | (102 << 32))) in
  _w7 & 0;
effect(mmap) fn s_g21(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1680696694 | (2049799022 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (762278501 | (1667393900 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1952542255 | (1600484969 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1601400420 | (1953394531 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1952670066 | (1952540511 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1936141925 | (0 << 32))) in
  _w7 & 0;
effect(mmap, fs_ro, read)
fn chk_21(sb:int) -> int =
  let _a = s_e21(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g21(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e22(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1747805558 | (762344564 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (913731689 | (1919253037 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1768697199 | (1731158882 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1952997235 | (1767862388 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1597404784 | (1667199863 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1920233071 | (1601463137 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1702125927 | (1718379822 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (0 | (0 << 32))) in
  _w9 & 0;
effect(mmap) fn s_g22(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1747805558 | (762344564 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (913731689 | (1919253037 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1768697199 | (1731158882 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1952997235 | (1767862388 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1597404784 | (1667199863 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1920233071 | (1601463137 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1702125927 | (7563054 << 32))) in
  _w8 & 0;
effect(mmap, fs_ro, read)
fn chk_22(sb:int) -> int =
  let _a = s_e22(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g22(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e23(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1747805558 | (762344564 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1701996919 | (1919253037 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1768697199 | (1731158882 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1952997235 | (1597075572 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1701996919 | (1685021535 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1697538917 | (26220 << 32))) in
  _w7 & 0;
effect(mmap) fn s_g23(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1747805558 | (762344564 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1701996919 | (1919253037 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1768697199 | (1731158882 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1952997235 | (1597075572 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1701996919 | (1685021535 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1731093349 | (115 << 32))) in
  _w7 & 0;
effect(mmap, fs_ro, read)
fn chk_23(sb:int) -> int =
  let _a = s_e23(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g23(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e24(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1781359990 | (762212211 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1818522739 | (2049794665 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (762278501 | (1667393900 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1869834799 | (1936023406 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1701863779 | (1952540511 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1818570341 | (102 << 32))) in
  _w7 & 0;
effect(mmap) fn s_g24(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1781359990 | (762212211 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1818522739 | (2049794665 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (762278501 | (1667393900 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1869834799 | (1936023406 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1701863779 | (1952540511 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1936141925 | (0 << 32))) in
  _w7 & 0;
effect(mmap, fs_ro, read)
fn chk_24(sb:int) -> int =
  let _a = s_e24(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g24(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e25(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1781359990 | (762212211 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1869768058 | (1651076141 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1634611043 | (1702259060 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1919903327 | (1634497901 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1919514463 | (1634164581 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1697539444 | (26220 << 32))) in
  _w7 & 0;
effect(mmap) fn s_g25(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1781359990 | (762212211 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1869768058 | (1651076141 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1634611043 | (1702259060 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1919903327 | (1634497901 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1919514463 | (1634164581 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1731093876 | (115 << 32))) in
  _w7 & 0;
effect(mmap, fs_ro, read)
fn chk_25(sb:int) -> int =
  let _a = s_e25(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g25(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e26(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1781359990 | (762212211 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1869768058 | (1651076141 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1953705827 | (1835099506 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1601398575 | (1601466479 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1768841581 | (1953719654 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1634164595 | (1697539444 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (26220 | (0 << 32))) in
  _w8 & 0;
effect(mmap) fn s_g26(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1781359990 | (762212211 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1869768058 | (1651076141 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1953705827 | (1835099506 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1601398575 | (1601466479 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1768841581 | (1953719654 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1634164595 | (1731093876 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (115 | (0 << 32))) in
  _w8 & 0;
effect(mmap, fs_ro, read)
fn chk_26(sb:int) -> int =
  let _a = s_e26(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g26(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e27(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1831691638 | (2049798243 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (762278501 | (1667393900 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (762537775 | (762340205 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1768191091 | (1818570351 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (102 | (0 << 32))) in
  _w6 & 0;
effect(mmap) fn s_g27(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1831691638 | (2049798243 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (762278501 | (1667393900 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1601398575 | (1601201005 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1768191091 | (1936141935 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (0 | (0 << 32))) in
  _w6 & 0;
effect(mmap, fs_ro, read)
fn chk_27(sb:int) -> int =
  let _a = s_e27(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g27(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e28(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1865246070 | (1903373683 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1702127980 | (1919253037 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1768697199 | (1731158882 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1903386483 | (1702127980 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1936615775 | (1952671088 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1718379822 | (0 << 32))) in
  _w7 & 0;
effect(mmap) fn s_g28(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1865246070 | (1903373683 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1702127980 | (1919253037 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1768697199 | (1731158882 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1903386483 | (1702127980 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1936615775 | (1952671088 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (7563054 | (0 << 32))) in
  _w7 & 0;
effect(mmap, fs_ro, read)
fn chk_28(sb:int) -> int =
  let _a = s_e28(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g28(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e29(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1915577718 | (2019911525 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919253037 | (1768697199 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1731158882 | (1701994355 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1601725799 | (778660963 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (6712421 | (0 << 32))) in
  _w6 & 0;
effect(mmap) fn s_g29(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1915577718 | (2019911525 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919253037 | (1768697199 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1731158882 | (1701994355 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1601725799 | (778660963 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (29543 | (0 << 32))) in
  _w6 & 0;
effect(mmap, fs_ro, read)
fn chk_29(sb:int) -> int =
  let _a = s_e29(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g29(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e30(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1915577718 | (1769238133 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1680696685 | (1634759529 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (795370356 | (1851749223 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1768185714 | (1952542835 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1697540195 | (26220 << 32))) in
  _w6 & 0;
effect(mmap) fn s_g30(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1915577718 | (1769238133 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1680696685 | (1634759529 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (795370356 | (1851749223 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1768185714 | (1952542835 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1731094627 | (115 << 32))) in
  _w6 & 0;
effect(mmap, fs_ro, read)
fn chk_30(sb:int) -> int =
  let _a = s_e30(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g30(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e31(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1932354934 | (1634889588 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049795431 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1952542255 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1600484969 | (1919906931 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1600481121 | (1953394531 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1952670066 | (1952540511 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1818570341 | (102 << 32))) in
  _w8 & 0;
effect(mmap) fn s_g31(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1932354934 | (1634889588 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (2049795431 | (762278501 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1667393900 | (1952542255 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1600484969 | (1919906931 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1600481121 | (1953394531 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1952670066 | (1952540511 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1936141925 | (0 << 32))) in
  _w8 & 0;
effect(mmap, fs_ro, read)
fn chk_31(sb:int) -> int =
  let _a = s_e31(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g31(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e32(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1932354934 | (1868721529 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1953705324 | (761623151 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1869768058 | (1651076141 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1936142179 | (1836675935 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1600941922 | (1919906931 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1634164581 | (1697539444 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (26220 | (0 << 32))) in
  _w8 & 0;
effect(mmap) fn s_g32(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1932354934 | (1868721529 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1953705324 | (761623151 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1869768058 | (1651076141 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1936142179 | (1836675935 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1600941922 | (1919906931 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1634164581 | (1731093876 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (115 | (0 << 32))) in
  _w8 & 0;
effect(mmap, fs_ro, read)
fn chk_32(sb:int) -> int =
  let _a = s_e32(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g32(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e33(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1949132150 | (858878828 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1851877421 | (1634235236 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (2049795435 | (762278501 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1667393900 | (1936487471 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1751069489 | (1935961697 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1701536104 | (1952540511 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1818570341 | (102 << 32))) in
  _w8 & 0;
effect(mmap) fn s_g33(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1949132150 | (858878828 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1851877421 | (1634235236 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (2049795435 | (762278501 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1667393900 | (1936487471 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1751069489 | (1935961697 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1701536104 | (1952540511 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1936141925 | (0 << 32))) in
  _w8 & 0;
effect(mmap, fs_ro, read)
fn chk_33(sb:int) -> int =
  let _a = s_e33(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g33(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e34(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1982686582 | (1718186597 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1970482553 | (761623657 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1869768058 | (1651076141 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1936142179 | (1919252063 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1601791593 | (1953068403 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1868783461 | (1634890862 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1734308963 | (778400865 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (6712421 | (0 << 32))) in
  _w9 & 0;
effect(mmap) fn s_g34(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1982686582 | (1718186597 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1970482553 | (761623657 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1869768058 | (1651076141 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1936142179 | (1919252063 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1601791593 | (1953068403 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1868783461 | (1634890862 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1734308963 | (778400865 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (29543 | (0 << 32))) in
  _w9 & 0;
effect(mmap, fs_ro, read)
fn chk_34(sb:int) -> int =
  let _a = s_e34(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g34(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e35(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1868984174 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (2003790956 | (1685414189 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1731163241 | (1869504371 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1819045734 | (1633646447 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1953064053 | (1718379822 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (0 | (0 << 32))) in
  _w6 & 0;
effect(mmap) fn s_g35(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1868984174 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (2003790956 | (1685414189 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1731163241 | (1869504371 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1819045734 | (1633646447 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1953064053 | (7563054 << 32))) in
  _w5 & 0;
effect(mmap, fs_ro, read)
fn chk_35(sb:int) -> int =
  let _a = s_e35(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g35(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e36(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (761752432 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (761883747 | (1731162983 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1802526579 | (1818451815 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1818570345 | (102 << 32))) in
  _w4 & 0;
effect(mmap) fn s_g36(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (761752432 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (761883747 | (1731162983 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1802526579 | (1818451815 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1936141929 | (0 << 32))) in
  _w4 & 0;
effect(mmap, fs_ro, read)
fn chk_36(sb:int) -> int =
  let _a = s_e36(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g36(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e37(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769104243 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (762541168 | (1869768058 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (796487725 | (1935635303 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1935631476 | (1767861605 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (2019910766 | (1718379822 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (0 | (0 << 32))) in
  _w6 & 0;
effect(mmap) fn s_g37(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769104243 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (762541168 | (1869768058 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (796487725 | (1935635303 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1935631476 | (1767861605 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (2019910766 | (7563054 << 32))) in
  _w5 & 0;
effect(mmap, fs_ro, read)
fn chk_37(sb:int) -> int =
  let _a = s_e37(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g37(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e38(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1969448307 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (2037672306 | (1685414189 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1731032169 | (795178081 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (2053075815 | (1601139301 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1667393900 | (1667593055 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1952540511 | (1818570341 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (102 | (0 << 32))) in
  _w7 & 0;
effect(mmap) fn s_g38(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1969448307 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (2037672306 | (1685414189 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1731032169 | (795178081 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (2053075815 | (1601139301 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1667393900 | (1667593055 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1952540511 | (1936141925 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (0 | (0 << 32))) in
  _w7 & 0;
effect(mmap, fs_ro, read)
fn chk_38(sb:int) -> int =
  let _a = s_e38(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g38(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e39(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1702128755 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1634429043 | (1601398575 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1702128755 | (1634429043 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1919252063 | (779708009 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (6712421 | (0 << 32))) in
  _w5 & 0;
effect(mmap) fn s_g39(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1702128755 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1634429043 | (1601398575 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1702128755 | (1634429043 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1919252063 | (779708009 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (29543 | (0 << 32))) in
  _w5 & 0;
effect(mmap, fs_ro, read)
fn chk_39(sb:int) -> int =
  let _a = s_e39(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g39(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e40(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (761492083 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1869768058 | (762541101 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1702125927 | (1668444975 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1919253087 | (1937006447 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1952540511 | (1818570341 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (102 | (0 << 32))) in
  _w6 & 0;
effect(mmap) fn s_g40(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (761492083 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1869768058 | (762541101 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1702125927 | (1668444975 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1919253087 | (1937006447 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1952540511 | (1936141925 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (0 | (0 << 32))) in
  _w6 & 0;
effect(mmap, fs_ro, read)
fn chk_40(sb:int) -> int =
  let _a = s_e40(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g40(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e41(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1953719668 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1919902509 | (762541424 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1702125927 | (1601398575 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1953719668 | (1919902559 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1601402224 | (1702125927 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1718379822 | (0 << 32))) in
  _w6 & 0;
effect(mmap) fn s_g41(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1953719668 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1919902509 | (762541424 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1702125927 | (1601398575 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1953719668 | (1919902559 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1601402224 | (1702125927 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (7563054 | (0 << 32))) in
  _w6 & 0;
effect(mmap, fs_ro, read)
fn chk_41(sb:int) -> int =
  let _a = s_e41(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g41(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e42(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1953719668 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1936354605 | (1919902509 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1634151781 | (1731159412 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1702125427 | (1834972275 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1650422634 | (1600484193 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1953068403 | (1818570341 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (102 | (0 << 32))) in
  _w7 & 0;
effect(mmap) fn s_g42(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1953719668 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1936354605 | (1919902509 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1634151781 | (1731159412 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1702125427 | (1834972275 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1650422634 | (1600484193 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1953068403 | (1936141925 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (0 | (0 << 32))) in
  _w7 & 0;
effect(mmap, fs_ro, read)
fn chk_42(sb:int) -> int =
  let _a = s_e42(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g42(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e43(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769104758 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1882028390 | (1818439033 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1920299887 | (1936142181 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1953392991 | (1634887525 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1852795252 | (1919252063 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1601791593 | (1701998435 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1718379822 | (0 << 32))) in
  _w7 & 0;
effect(mmap) fn s_g43(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769104758 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1882028390 | (1818439033 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1920299887 | (1936142181 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1953392991 | (1634887525 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1852795252 | (1919252063 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1601791593 | (1701998435 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (7563054 | (0 << 32))) in
  _w7 & 0;
effect(mmap, fs_ro, read)
fn chk_43(sb:int) -> int =
  let _a = s_e43(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g43(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e44(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1869768058 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1651076141 | (1868770659 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1852796269 | (1601398575 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1601465961 | (1600547941 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1768191329 | (1818570356 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (102 | (0 << 32))) in
  _w6 & 0;
effect(mmap) fn s_g44(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1869768058 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1651076141 | (1868770659 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1852796269 | (1601398575 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1601465961 | (1600547941 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1768191329 | (1936141940 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (0 | (0 << 32))) in
  _w6 & 0;
effect(mmap, fs_ro, read)
fn chk_44(sb:int) -> int =
  let _a = s_e44(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g44(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e45(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1869768058 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685024301 | (1868836197 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919906915 | (796092205 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (2053075815 | (1601139301 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1701080942 | (1668244575 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (779251572 | (6712421 << 32))) in
  _w6 & 0;
effect(mmap) fn s_g45(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1869768058 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685024301 | (1868836197 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919906915 | (796092205 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (2053075815 | (1601139301 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1701080942 | (1668244575 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (779251572 | (29543 << 32))) in
  _w6 & 0;
effect(mmap, fs_ro, read)
fn chk_45(sb:int) -> int =
  let _a = s_e45(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g45(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

effect(mmap) fn s_e46(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1869768058 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685024301 | (1701326181 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1952804210 | (1882022761 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1718579058 | (1601398575 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1836213608 | (1667855461 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1869770847 | (1697539695 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (26220 | (0 << 32))) in
  _w7 & 0;
effect(mmap) fn s_g46(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1869768058 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1685024301 | (1701326181 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1952804210 | (1882022761 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1718579058 | (1601398575 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1836213608 | (1667855461 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1869770847 | (1731094127 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (115 | (0 << 32))) in
  _w7 & 0;
effect(mmap, fs_ro, read)
fn chk_46(sb:int) -> int =
  let _a = s_e46(sb + 256) in
  let r1 = check_zero_libc_elf(sb + 256 + (_a & 0), sb + 4096, sb + 12288) in
  r1 != 0 ? r1 :
  let _b = s_g46(sb + 256 + (r1 & 0)) in
  check_file_nonempty(sb + 256 + (_b & 0), sb + 4096);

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
fn run_grp_8(sb:int) -> int =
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
fn run_grp_16(sb:int) -> int =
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
fn run_grp_24(sb:int) -> int =
  let _r24 = chk_24(sb) in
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
  let _r30 = chk_30(sb + (_r29 & 0)) in
  _r30 != 0 ? _r30 :
  let _r31 = chk_31(sb + (_r30 & 0)) in
  _r31 != 0 ? _r31 :
  _r31 & 0;
effect(mmap, fs_ro, read)
fn run_grp_32(sb:int) -> int =
  let _r32 = chk_32(sb) in
  _r32 != 0 ? _r32 :
  let _r33 = chk_33(sb + (_r32 & 0)) in
  _r33 != 0 ? _r33 :
  let _r34 = chk_34(sb + (_r33 & 0)) in
  _r34 != 0 ? _r34 :
  let _r35 = chk_35(sb + (_r34 & 0)) in
  _r35 != 0 ? _r35 :
  let _r36 = chk_36(sb + (_r35 & 0)) in
  _r36 != 0 ? _r36 :
  let _r37 = chk_37(sb + (_r36 & 0)) in
  _r37 != 0 ? _r37 :
  let _r38 = chk_38(sb + (_r37 & 0)) in
  _r38 != 0 ? _r38 :
  let _r39 = chk_39(sb + (_r38 & 0)) in
  _r39 != 0 ? _r39 :
  _r39 & 0;
effect(mmap, fs_ro, read)
fn run_grp_40(sb:int) -> int =
  let _r40 = chk_40(sb) in
  _r40 != 0 ? _r40 :
  let _r41 = chk_41(sb + (_r40 & 0)) in
  _r41 != 0 ? _r41 :
  let _r42 = chk_42(sb + (_r41 & 0)) in
  _r42 != 0 ? _r42 :
  let _r43 = chk_43(sb + (_r42 & 0)) in
  _r43 != 0 ? _r43 :
  let _r44 = chk_44(sb + (_r43 & 0)) in
  _r44 != 0 ? _r44 :
  let _r45 = chk_45(sb + (_r44 & 0)) in
  _r45 != 0 ? _r45 :
  let _r46 = chk_46(sb + (_r45 & 0)) in
  _r46 != 0 ? _r46 :
  _r46 & 0;
effect(mmap, fs_ro, read)
fn run_all(sb:int) -> int =
  let _g0 = run_grp_0(sb) in
  _g0 != 0 ? _g0 :
  let _g1 = run_grp_8(sb + (_g0 & 0)) in
  _g1 != 0 ? _g1 :
  let _g2 = run_grp_16(sb + (_g1 & 0)) in
  _g2 != 0 ? _g2 :
  let _g3 = run_grp_24(sb + (_g2 & 0)) in
  _g3 != 0 ? _g3 :
  let _g4 = run_grp_32(sb + (_g3 & 0)) in
  _g4 != 0 ? _g4 :
  let _g5 = run_grp_40(sb + (_g4 & 0)) in
  _g5 != 0 ? _g5 :
  _g5 & 0;
effect(mmap, fs_ro, read, write)
fn run_main(mem:int) -> int =
  let _f = s_flag_st(mem + 0) in
  let sb = mem + (_f & 0) in
  let argc = count_argc(sb + 20480) in
  argc >= 2 ? (
    let a1 = argv_ptr(sb + 20480, 1) in
    c_streq(sb + 20480, a1, sb + 0) != 0 ? (
      let rc = run_all(sb) in
      rc != 0 ? (
        let _mf = s_msg_fail(sb + 64) in
        let _w = fx_write(2, sb + 64 + (_mf & 0), 16) in
        1 + (_w & 0)
      ) : (
        let _ms = s_msg_st(sb + 64) in
        let _w = fx_write(1, sb + 64 + (_ms & 0), 36) in
        _w & 0
      )
    ) : (
      let _mb = s_msg_bad(sb + 64) in
      let _w = fx_write(2, sb + 64 + (_mb & 0), 19) in
      2 + (_w & 0)
    )
  ) : (
    let rc = run_all(sb) in
    rc != 0 ? (
      let _mf = s_msg_fail(sb + 64) in
      let _w = fx_write(2, sb + 64 + (_mf & 0), 16) in
      1 + (_w & 0)
    ) : (
      let _mo = s_msg_ok(sb + 64) in
      let _w = fx_write(1, sb + 64 + (_mo & 0), 29) in
      _w & 0
    )
  );

effect(mmap, fs_ro, read, write)
fn main() -> int = run_main(sys_mmap_rw(32768));

