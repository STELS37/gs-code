// Pure-GS zero-libc Master Gate for integration Waves 5-8
// Live-executes ALL 12/12 wave gate ELFs under envp=[NULL] with ELF64 zero-libc checks.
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
effect(mmap) fn s_devnull(p:int) -> int =
  let _w0 = wr64le(p, 0, (1986356271 | (1819635247 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (108 | (0 << 32))) in
  _w1 & 0;
effect(mmap) fn s_msg_st(p:int) -> int =
  let _w0 = wr64le(p, 0, (1163152969 | (1413567047 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1598967625 | (1163280727 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1095589715 | (1380275283 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1413564255 | (1163091781 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1163150924 | (1331647571 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1634148427 | (1030972788 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (825176625 | (2610 << 32))) in
  _w6 & 0;
effect(mmap) fn s_msg_ok(p:int) -> int =
  let _w0 = wr64le(p, 0, (1163152969 | (1413567047 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1598967625 | (1163280727 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1095589715 | (1380275283 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1413564255 | (1095786309 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1730171731 | (1936028769 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (791818557 | (668209 << 32))) in
  _w5 & 0;
effect(mmap) fn s_msg_bad(p:int) -> int =
  let _w0 = wr64le(p, 0, (1163152969 | (1413567047 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1598967625 | (1163280727 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1095589715 | (1380275283 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1413564255 | (1094868805 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1380015940 | (2631 << 32))) in
  _w4 & 0;
effect(mmap) fn s_msg_fail(p:int) -> int =
  let _w0 = wr64le(p, 0, (1163152969 | (1413567047 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1598967625 | (1163280727 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1095589715 | (1380275283 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1413564255 | (1095130949 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (674889 | (0 << 32))) in
  _w4 & 0;

effect(openat) fn fx_open_wo(p:int) -> int = sys_openat(0 - 100, p, 1, 0);
effect(proc)   fn fx_dup2(o:int, n:int) -> int = sys_dup2(o, n);
effect(proc)   fn fx_fork() -> int = sys_fork();
effect(proc)   fn fx_execve(p:int, av:int, ev:int) -> int = sys_execve(p, av, ev);
effect(proc)   fn fx_wait4(pid:int, st:int) -> int = sys_wait4(pid, st, 0, 0);
effect(exit_group) fn fx_exit(c:int) -> int = sys_exit(c);

effect(mmap, openat, proc, fs_ro, read, exit_group)
fn child_exec_gate(sb:int) -> int =
  let _dn = s_devnull(sb + 16384) in
  let fd = fx_open_wo(sb + 16384 + (_dn & 0)) in
  let _d1 = fd >= 0 ? fx_dup2(fd, 1) : 0 in
  let _d2 = fd >= 0 ? fx_dup2(fd + (_d1 & 0), 2) : 0 in
  let _cl = fd >= 0 ? sys_close(fd + (_d2 & 0)) : 0 in
  let _w0 = wr64le(sb + 16640, 0, sb + 256) in
  let _w1 = wr64le(sb + 16640 + (_w0 & 0), 8, sb + 0) in
  let _w2 = wr64le(sb + 16640 + (_w1 & 0), 16, 0) in
  let _e0 = wr64le(sb + 16704 + (_w2 & 0), 0, 0) in
  let _ex = fx_execve(sb + 256 + (_e0 & 0), sb + 16640, sb + 16704) in
  fx_exit(127 + (_ex & 0));

effect(mmap, openat, proc, fs_ro, read, exit_group)
fn run_one_gate(sb:int) -> int =
  let er = check_zero_libc_elf(sb + 256, sb + 4096, sb + 12288) in
  er != 0 ? er :
  let pid = fx_fork() in
  pid < 0 ? 301 :
  pid == 0 ? child_exec_gate(sb) :
  let _z = wr64le(sb + 16768, 0, 0) in
  let wr = fx_wait4(pid, sb + 16768 + (_z & 0)) in
  wr <= 0 ? 302 :
  let st = rd32le(sb + 16768 + (wr & 0), 0) in
  (st & 127) != 0 ? 303 :
  ((st >> 8) & 255) != 0 ? 304 : 0;

effect(mmap) fn s_gate_0(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1701147239 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1634231150 | (1785539956 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1702505843 | (1814916978 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (795042409 | (1668571490 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (762537320 | (1869768058 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1651076141 | (1634151779 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1731159412 | (1852138866 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1952540771 | (1936354655 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1952539231 | (1936025699 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1734304095 | (778400865 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (6712421 | (0 << 32))) in
  _w11 & 0;
effect(mmap, openat, proc, fs_ro, read, exit_group)
fn chk_gate_0(sb:int) -> int =
  let _p = s_gate_0(sb + 256) in
  run_one_gate(sb + (_p & 0));

effect(mmap) fn s_gate_1(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1701147239 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1634231150 | (1785539956 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1702505843 | (1814916978 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (795042409 | (1668571490 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (762537320 | (1869768058 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1651076141 | (1634151779 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1731159412 | (1852138866 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1952540771 | (1936354655 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1952539231 | (1936025699 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1734304351 | (778400865 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (6712421 | (0 << 32))) in
  _w11 & 0;
effect(mmap, openat, proc, fs_ro, read, exit_group)
fn chk_gate_1(sb:int) -> int =
  let _p = s_gate_1(sb + 256) in
  run_one_gate(sb + (_p & 0));

effect(mmap) fn s_gate_2(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1701147239 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1634231150 | (1702505844 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1814916978 | (795042409 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1668571490 | (762537320 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1869768058 | (1651076141 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1634151779 | (1731159412 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1852138866 | (1952540771 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1919253087 | (1768709999 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1633641314 | (1952540511 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1818570341 | (102 << 32))) in
  _w10 & 0;
effect(mmap, openat, proc, fs_ro, read, exit_group)
fn chk_gate_2(sb:int) -> int =
  let _p = s_gate_2(sb + 256) in
  run_one_gate(sb + (_p & 0));

effect(mmap) fn s_gate_3(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1701147239 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1634231150 | (1702505844 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1814916978 | (795042409 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1668571490 | (762537320 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1869768058 | (1651076141 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1634151779 | (1731159412 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1852138866 | (1952540771 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1919253087 | (1768709999 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1650418530 | (1952540511 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1818570341 | (102 << 32))) in
  _w10 & 0;
effect(mmap, openat, proc, fs_ro, read, exit_group)
fn chk_gate_3(sb:int) -> int =
  let _p = s_gate_3(sb + 256) in
  run_one_gate(sb + (_p & 0));

effect(mmap) fn s_gate_4(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1932354934 | (2037604981 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1835365491 | (1702505843 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1814916978 | (795042409 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1668571490 | (762537320 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1869768058 | (1651076141 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1634151779 | (1848599924 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1986622561 | (1970495333 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1937339234 | (1936549236 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1919253087 | (1768709999 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1650418530 | (1751348321 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1734308709 | (778400865 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (6712421 | (0 << 32))) in
  _w13 & 0;
effect(mmap, openat, proc, fs_ro, read, exit_group)
fn chk_gate_4(sb:int) -> int =
  let _p = s_gate_4(sb + 256) in
  run_one_gate(sb + (_p & 0));

effect(mmap) fn s_gate_5(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1697473910 | (1634890872 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1919253037 | (1768697199 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1647272802 | (1751348321 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (2049799013 | (762278501 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1667393900 | (1952540461 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1634611045 | (1702259060 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1954047327 | (2053071218 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1601139301 | (1667393900 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1952539231 | (1936025699 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1952540511 | (1818570341 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (102 | (0 << 32))) in
  _w12 & 0;
effect(mmap, openat, proc, fs_ro, read, exit_group)
fn chk_gate_5(sb:int) -> int =
  let _p = s_gate_5(sb + 256) in
  run_one_gate(sb + (_p & 0));

effect(mmap) fn s_gate_6(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1886680168 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1919253037 | (1768697199 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1647272802 | (1751348321 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (2049799013 | (762278501 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1667393900 | (1952540461 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1952984933 | (2053075060 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1601139301 | (1667393900 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1597470559 | (1702125927 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1718379822 | (0 << 32))) in
  _w9 & 0;
effect(mmap, openat, proc, fs_ro, read, exit_group)
fn chk_gate_6(sb:int) -> int =
  let _p = s_gate_6(sb + 256) in
  run_one_gate(sb + (_p & 0));

effect(mmap) fn s_gate_7(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1768318575 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1831691619 | (1734438497 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (796095077 | (1668571490 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (762537320 | (1869768058 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1651076141 | (1634151779 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1865377140 | (1667851878 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1634557797 | (1701273966 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (2002744178 | (1634164535 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1697539444 | (26220 << 32))) in
  _w9 & 0;
effect(mmap, openat, proc, fs_ro, read, exit_group)
fn chk_gate_7(sb:int) -> int =
  let _p = s_gate_7(sb + 256) in
  run_one_gate(sb + (_p & 0));

effect(mmap) fn s_gate_8(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (761492083 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1885430881 | (1936876916 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1685353261 | (761424236 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1869768058 | (1651076141 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1633824611 | (1701340020 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1702505843 | (1814916978 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (761487977 | (1702125927 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1668444975 | (1633968479 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1919251568 | (1953718131 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1651076196 | (1919253087 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1768709999 | (2002740066 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1634164535 | (1697539444 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (26220 | (0 << 32))) in
  _w13 & 0;
effect(mmap, openat, proc, fs_ro, read, exit_group)
fn chk_gate_8(sb:int) -> int =
  let _p = s_gate_8(sb + 256) in
  run_one_gate(sb + (_p & 0));

effect(mmap) fn s_gate_9(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1769234798 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1663919478 | (1801676136 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (762540645 | (1869768058 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1651076141 | (1633824611 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1701340020 | (1702505843 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1814916978 | (761487977 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1702125927 | (1952542255 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1600484969 | (1667590243 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1936876907 | (1919253087 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1768709999 | (2002740066 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (1634164535 | (1697539444 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (26220 | (0 << 32))) in
  _w12 & 0;
effect(mmap, openat, proc, fs_ro, read, exit_group)
fn chk_gate_9(sb:int) -> int =
  let _p = s_gate_9(sb + 256) in
  run_one_gate(sb + (_p & 0));

effect(mmap) fn s_gate_10(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1868788598 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (2049795428 | (762278501 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1667393900 | (1952539183 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1936025699 | (1919253037 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1768697199 | (1731027810 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (795178081 | (1868788598 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (2053072228 | (1601139301 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1667393900 | (1597470559 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1702125927 | (1718379822 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (0 | (0 << 32))) in
  _w10 & 0;
effect(mmap, openat, proc, fs_ro, read, exit_group)
fn chk_gate_10(sb:int) -> int =
  let _p = s_gate_10(sb + 256) in
  run_one_gate(sb + (_p & 0));

effect(mmap) fn s_gate_11(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1702257015 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1702505843 | (1814916978 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (761487977 | (1953718637 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1731031653 | (795178081 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1702129257 | (1952543335 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1601073001 | (1702257015 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1634164536 | (1697539444 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (26220 | (0 << 32))) in
  _w8 & 0;
effect(mmap, openat, proc, fs_ro, read, exit_group)
fn chk_gate_11(sb:int) -> int =
  let _p = s_gate_11(sb + 256) in
  run_one_gate(sb + (_p & 0));

effect(mmap, openat, proc, fs_ro, read, exit_group)
fn run_all(sb:int) -> int =
  let _r0 = chk_gate_0(sb) in
  _r0 != 0 ? _r0 :
  let _r1 = chk_gate_1(sb + (_r0 & 0)) in
  _r1 != 0 ? _r1 :
  let _r2 = chk_gate_2(sb + (_r1 & 0)) in
  _r2 != 0 ? _r2 :
  let _r3 = chk_gate_3(sb + (_r2 & 0)) in
  _r3 != 0 ? _r3 :
  let _r4 = chk_gate_4(sb + (_r3 & 0)) in
  _r4 != 0 ? _r4 :
  let _r5 = chk_gate_5(sb + (_r4 & 0)) in
  _r5 != 0 ? _r5 :
  let _r6 = chk_gate_6(sb + (_r5 & 0)) in
  _r6 != 0 ? _r6 :
  let _r7 = chk_gate_7(sb + (_r6 & 0)) in
  _r7 != 0 ? _r7 :
  let _r8 = chk_gate_8(sb + (_r7 & 0)) in
  _r8 != 0 ? _r8 :
  let _r9 = chk_gate_9(sb + (_r8 & 0)) in
  _r9 != 0 ? _r9 :
  let _r10 = chk_gate_10(sb + (_r9 & 0)) in
  _r10 != 0 ? _r10 :
  let _r11 = chk_gate_11(sb + (_r10 & 0)) in
  _r11 != 0 ? _r11 :
  _r11 & 0;
effect(mmap, openat, proc, fs_ro, read, write, exit_group)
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
        let _w = fx_write(2, sb + 64 + (_mf & 0), 35) in
        1 + (_w & 0)
      ) : (
        let _ms = s_msg_st(sb + 64) in
        let _w = fx_write(1, sb + 64 + (_ms & 0), 54) in
        _w & 0
      )
    ) : (
      let _mb = s_msg_bad(sb + 64) in
      let _w = fx_write(2, sb + 64 + (_mb & 0), 38) in
      2 + (_w & 0)
    )
  ) : (
    let rc = run_all(sb) in
    rc != 0 ? (
      let _mf = s_msg_fail(sb + 64) in
      let _w = fx_write(2, sb + 64 + (_mf & 0), 35) in
      1 + (_w & 0)
    ) : (
      let _mo = s_msg_ok(sb + 64) in
      let _w = fx_write(1, sb + 64 + (_mo & 0), 47) in
      _w & 0
    )
  );

effect(mmap, openat, proc, fs_ro, read, write, exit_group)
fn main() -> int = run_main(sys_mmap_rw(32768));

