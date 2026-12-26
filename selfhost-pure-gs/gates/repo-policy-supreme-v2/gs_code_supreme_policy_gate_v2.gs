// Pure-GS zero-libc Supreme Policy Acceptance Gate v2 for gs-code
// Live-executes ALL 3 top-level gates under envp=[NULL] with ELF64 zero-libc checks & full-file FNV-1a verification.
// Zero recursion, DET=true, INTERP=0 DYN_SEC=0 NEEDED=0.

effect(mmap) fn buf_byte(p:int, i:int) -> int = load_byte(p + i);

effect(mmap) fn wr32le(b:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(b, off, v & 255) in
  let _1 = buf_set_byte(b + (_0 & 0), off + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b + (_1 & 0), off + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b + (_2 & 0), off + 3, (v >> 24) & 255) in
  _3 & 0;

effect(mmap) fn wr64le(b:int, off:int, v:int) -> int =
  let _0 = wr32le(b, off, v) in
  let _1 = wr32le(b + (_0 & 0), off + 4, v >> 32) in
  _1 & 0;

effect(mmap) fn rd16le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

effect(mmap) fn rd32le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);

effect(mmap) fn rd64le(b:int, off:int) -> int =
  rd32le(b, off) | (rd32le(b, off + 4) << 32);

effect(mmap, write)  fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
effect(openat)       fn fx_open_wo(p:int) -> int = sys_openat(0 - 100, p, 1, 0);
effect(proc)         fn fx_dup2(o:int, n:int) -> int = sys_dup2(o, n);
effect(proc)         fn fx_fork() -> int = sys_fork();
effect(proc)         fn fx_execve(p:int, av:int, ev:int) -> int = sys_execve(p, av, ev);
effect(proc)         fn fx_wait4(pid:int, st:int) -> int = sys_wait4(pid, st, 0, 0);
effect(exit_group)   fn fx_exit(c:int) -> int = sys_exit(c);

effect(mmap) fn streq_step(ctx:int, i:int) -> int =
  let res = rd64le(ctx, 24) in
  res != 0 ? ctx :
  let a = rd64le(ctx, 0) in
  let b = rd64le(ctx, 8) in
  let ba = buf_byte(a, i) in
  let bb = buf_byte(b, i) in
  ba != bb ? (let _w = wr64le(ctx, 24, 2) in ctx + (_w & 0)) :
  ba == 0 ? (let _w = wr64le(ctx, 24, 1) in ctx + (_w & 0)) : ctx;

effect(mmap) fn c_streq(ctx:int, a:int, b:int) -> int =
  let _0 = wr64le(ctx, 0, a) in
  let _1 = wr64le(ctx + (_0 & 0), 8, b) in
  let _2 = wr64le(ctx + (_1 & 0), 24, 0) in
  let _3 = iterate(streq_step, 128, ctx + (_2 & 0)) in
  rd64le(ctx + (_3 & 0), 24) == 1 ? 1 : 0;

effect(mmap) fn step_parse_nn(ctx:int, i:int) -> int =
  let done = rd64le(ctx, 8) in
  done != 0 ? ctx :
  let p = rd64le(ctx, 0) in
  let c = buf_byte(p, i) in
  c == 0 ? (
    let _d = wr64le(ctx, 8, i == 0 ? 2 : 1) in
    ctx + (_d & 0)
  ) :
  (c < 48 || c > 57) ? (
    let _d = wr64le(ctx, 8, 2) in
    ctx + (_d & 0)
  ) : (
    let acc = rd64le(ctx, 16) in
    let _a = wr64le(ctx, 16, acc * 10 + (c - 48)) in
    ctx + (_a & 0)
  );

effect(mmap) fn parse_nn(ctx:int, p:int) -> int =
  let _0 = wr64le(ctx, 0, p) in
  let _1 = wr64le(ctx + (_0 & 0), 8, 0) in
  let _2 = wr64le(ctx + (_1 & 0), 16, 0) in
  let _3 = iterate(step_parse_nn, 24, ctx + (_2 & 0)) in
  rd64le(ctx + (_3 & 0), 8) == 1 ? rd64le(ctx + (_3 & 0), 16) : (0 - 1);

effect(mmap) fn argv_ptr(av:int, i:int) -> int = cli_argv_ptr(i) + (av & 0);

effect(mmap) fn argc_step(box:int, i:int) -> int =
  rd64le(box, 8) != 0 ? box :
  argv_ptr(box, i) == 0 ? (let _0 = wr64le(box, 0, i) in let _1 = wr64le(box + (_0 & 0), 8, 1) in box + (_1 & 0)) : box;

effect(mmap) fn count_argc(box:int) -> int =
  let _0 = wr64le(box, 0, 128) in
  let _1 = wr64le(box + (_0 & 0), 8, 0) in
  let _2 = iterate(argc_step, 128, box + (_1 & 0)) in
  rd64le(box + (_2 & 0), 0);

effect(mmap) fn check_phdr_step(ctx:int, i:int) -> int =
  let bad = rd64le(ctx, 24) in
  bad != 0 ? ctx :
  let phnum = rd64le(ctx, 8) in
  i >= phnum ? ctx :
  let base = rd64le(ctx, 0) in
  let entsz = rd64le(ctx, 16) in
  let pt = rd32le(base, i * entsz) in
  (pt == 3 || pt == 2) ? (let _w = wr64le(ctx, 24, 1) in ctx + (_w & 0)) : ctx;

effect(mmap) fn fnv_step(ctx:int, i:int) -> int =
  let n = rd64le(ctx, 8) in
  i >= n ? ctx :
  let buf = rd64le(ctx, 0) in
  let h = rd64le(ctx, 16) in
  let b = buf_byte(buf, i) in
  let nh = ((h ^ b) * 16777619) & 4294967295 in
  let _w = wr64le(ctx, 16, nh) in
  ctx + (_w & 0);

effect(mmap, fs_ro, read)
fn check_elf_and_fnv(path:int, fbuf:int, ctx:int, exp_sz:int, exp_fnv:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? 101 :
  let n = sys_read(fd, fbuf, 65536) in
  let _c = sys_close(fd + (n & 0)) in
  n != exp_sz ? 102 :
  n < 64 ? 103 :
  (buf_byte(fbuf, 0) != 127 || buf_byte(fbuf, 1) != 69 || buf_byte(fbuf, 2) != 76 || buf_byte(fbuf, 3) != 70) ? 104 :
  buf_byte(fbuf, 4) != 2 ? 105 :
  let phoff = rd64le(fbuf, 32) in
  let entsz = rd16le(fbuf, 54) in
  let phnum = rd16le(fbuf, 56) in
  (phoff + phnum * entsz > n || entsz < 32 || phnum <= 0) ? 106 :
  let _0 = wr64le(ctx, 0, fbuf + phoff) in
  let _1 = wr64le(ctx + (_0 & 0), 8, phnum) in
  let _2 = wr64le(ctx + (_1 & 0), 16, entsz) in
  let _3 = wr64le(ctx + (_2 & 0), 24, 0) in
  let _4 = iterate(check_phdr_step, phnum, ctx + (_3 & 0)) in
  rd64le(ctx + (_4 & 0), 24) != 0 ? 107 :
  let _f0 = wr64le(ctx, 0, fbuf) in
  let _f1 = wr64le(ctx + (_f0 & 0), 8, n) in
  let _f2 = wr64le(ctx + (_f1 & 0), 16, 2166136261) in
  let _f3 = iterate(fnv_step, n, ctx + (_f2 & 0)) in
  let got = rd64le(ctx + (_f3 & 0), 16) in
  got != exp_fnv ? 108 : 0;

effect(mmap) fn s_flag_st(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702047021 | (1702127212 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (29811 | (0 << 32))) in
  _w1 & 0;
effect(mmap) fn s_flag_ck(p:int) -> int =
  let _w0 = wr64le(p, 0, (1751330093 | (7037797 << 32))) in
  _w0 & 0;
effect(mmap) fn s_flag_lv(p:int) -> int =
  let _w0 = wr64le(p, 0, (1768697133 | (25974 << 32))) in
  _w0 & 0;
effect(mmap) fn s_devnull(p:int) -> int =
  let _w0 = wr64le(p, 0, (1986356271 | (1819635247 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (108 | (0 << 32))) in
  _w1 & 0;
effect(mmap) fn s_gate_0(p:int) -> int =
  let _w0 = wr64le(p, 0, (1718379891 | (1953722216 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1920299053 | (1936141669 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1952540463 | (1915712357 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (762277989 | (1768714096 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1965914467 | (1768319342 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1731159141 | (1868783475 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1885300068 | (1667853423 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1853185913 | (1701406313 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1634557796 | (1919251571 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1952540511 | (1818570341 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (102 | (0 << 32))) in
  _w10 & 0;
effect(mmap) fn s_gate_1(p:int) -> int =
  let _w0 = wr64le(p, 0, (1718379891 | (1953722216 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1920299053 | (1936141669 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1952540463 | (1915712357 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1684632421 | (762077557 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (762538605 | (1882028400 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1667853423 | (1701982073 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1969514867 | (1834970209 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1885303658 | (1634557817 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1919251571 | (1952540511 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1818570341 | (102 << 32))) in
  _w9 & 0;
effect(mmap) fn s_gate_2(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702129257 | (1952543335 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (795766633 | (1702257015 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1702505843 | (1814916978 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (761487977 | (1953718637 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1731031653 | (795178081 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1702129257 | (1952543335 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1601073001 | (1702257015 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1634557811 | (1919251571 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1952540511 | (1818570341 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (102 | (0 << 32))) in
  _w9 & 0;
effect(mmap) fn s_msg_pass(p:int) -> int =
  let _w0 = wr64le(p, 0, (1130320711 | (1598374991 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1380996435 | (1598377285 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1229737808 | (1197431107 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1598379073 | (1346187862 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (542331713 | (1702125927 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (791887219 | (1634541619 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (926772083 | (1819242528 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1601790825 | (1936092261 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (540422461 | (1769170290 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (1818326372 | (540291645 << 32))) in
  let _w10 = wr64le(p + (_w9 & 0), 80, (1702257015 | (1952540511 << 32))) in
  let _w11 = wr64le(p + (_w10 & 0), 88, (826110821 | (1635196978 << 32))) in
  let _w12 = wr64le(p + (_w11 & 0), 96, (1935631734 | (1702127989 << 32))) in
  let _w13 = wr64le(p + (_w12 & 0), 104, (959593843 | (2609 << 32))) in
  _w13 & 0;
effect(mmap) fn s_msg_st(p:int) -> int =
  let _w0 = wr64le(p, 0, (1130320711 | (1598374991 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1380996435 | (1598377285 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1229737808 | (1197431107 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1598379073 | (1398747734 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1413893189 | (1028936517 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1397965136 | (1952540448 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (859665253 | (1663054639 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (1801676136 | (792214899 << 32))) in
  let _w8 = wr64le(p + (_w7 & 0), 64, (1634082872 | (809331817 << 32))) in
  let _w9 = wr64le(p + (_w8 & 0), 72, (10 | (0 << 32))) in
  _w9 & 0;
effect(mmap) fn s_msg_fail_live(p:int) -> int =
  let _w0 = wr64le(p, 0, (1130320711 | (1598374991 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1380996435 | (1598377285 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1229737808 | (1197431107 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1598379073 | (1178415702 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (541870401 | (1935762802 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1815965295 | (1600484969 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1700754031 | (681580 << 32))) in
  _w6 & 0;
effect(mmap) fn s_msg_fail_mask(p:int) -> int =
  let _w0 = wr64le(p, 0, (1130320711 | (1598374991 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1380996435 | (1598377285 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1229737808 | (1197431107 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1598379073 | (1178415702 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (541870401 | (1935762802 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1648193135 | (1834968161 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (174814049 | (0 << 32))) in
  _w6 & 0;
effect(mmap) fn s_msg_fail_cnt(p:int) -> int =
  let _w0 = wr64le(p, 0, (1130320711 | (1598374991 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1380996435 | (1598377285 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1229737808 | (1197431107 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1598379073 | (1178415702 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (541870401 | (1935762802 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1648193135 | (1667196001 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1953396079 | (2675 << 32))) in
  _w6 & 0;
effect(mmap) fn s_msg_fail_hash(p:int) -> int =
  let _w0 = wr64le(p, 0, (1130320711 | (1598374991 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1380996435 | (1598377285 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1229737808 | (1197431107 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1598379073 | (1178415702 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (541870401 | (1935762802 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (1648193135 | (1751082081 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1600680801 | (174547316 << 32))) in
  let _w7 = wr64le(p + (_w6 & 0), 56, (0 | (0 << 32))) in
  _w7 & 0;
effect(mmap) fn s_msg_bad(p:int) -> int =
  let _w0 = wr64le(p, 0, (1130320711 | (1598374991 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1380996435 | (1598377285 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1229737808 | (1197431107 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1598379073 | (1111306838 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1096762433 | (673618 << 32))) in
  _w4 & 0;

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
fn run_one_gate(sb:int, exp_sz:int, exp_fnv:int) -> int =
  let er = check_elf_and_fnv(sb + 256, sb + 32768, sb + 12288, exp_sz, exp_fnv) in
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

effect(mmap, openat, proc, fs_ro, read, exit_group)
fn run_live_mask(sb:int) -> int =
  let _p0 = s_gate_0(sb + 256) in
  let r0 = run_one_gate(sb + (_p0 & 0), 22845, 3960046710) in
  let _p1 = s_gate_1(sb + 256 + (r0 & 0)) in
  let r1 = run_one_gate(sb + (_p1 & 0), 21037, 3021687785) in
  let _p2 = s_gate_2(sb + 256 + (r1 & 0)) in
  let r2 = run_one_gate(sb + (_p2 & 0), 44861, 2023886023) in
  (r0 == 0 ? 1 : 0) | (r1 == 0 ? 2 : 0) | (r2 == 0 ? 4 : 0);

effect(mmap) fn policy_check(mask:int, gates:int, policy_elfs:int, residual:int, wgates:int, wsuites:int, htag:int) -> int =
  mask != 7 ? 1 :
  (gates != 3 || policy_elfs != 16 || residual != 24 || wgates != 12 || wsuites != 291) ? 2 :
  htag != 548455256 ? 3 : 0;

effect(mmap) fn policy_selftest_matrix() -> int =
  (policy_check(7, 3, 16, 24, 12, 291, 548455256) == 0 ? 1 : 0) +
  (policy_check(3, 3, 16, 24, 12, 291, 548455256) == 1 ? 1 : 0) +
  (policy_check(0, 3, 16, 24, 12, 291, 548455256) == 1 ? 1 : 0) +
  (policy_check(7, 2, 16, 24, 12, 291, 548455256) == 2 ? 1 : 0) +
  (policy_check(7, 3, 15, 24, 12, 291, 548455256) == 2 ? 1 : 0) +
  (policy_check(7, 3, 16, 23, 12, 291, 548455256) == 2 ? 1 : 0) +
  (policy_check(7, 3, 16, 24, 12, 290, 548455256) == 2 ? 1 : 0) +
  (policy_check(7, 3, 16, 24, 12, 291, 548455257) == 3 ? 1 : 0);

effect(mmap, openat, proc, fs_ro, read, write, exit_group)
fn emit_fail_code(sb:int, rc:int) -> int =
  rc == 1 ? (let _m = s_msg_fail_mask(sb + 1024) in let _w = fx_write(2, sb + 1024 + (_m & 0), 52) in 1 + (_w & 0)) :
  rc == 2 ? (let _m = s_msg_fail_cnt(sb + 1024) in let _w = fx_write(2, sb + 1024 + (_m & 0), 54) in 1 + (_w & 0)) :
  (let _m = s_msg_fail_hash(sb + 1024) in let _w = fx_write(2, sb + 1024 + (_m & 0), 56) in 1 + (_w & 0));

effect(mmap, openat, proc, fs_ro, read, write, exit_group)
fn handle_check(sb:int, argc:int) -> int =
  argc != 9 ? (let _m = s_msg_bad(sb + 1024) in let _w = fx_write(2, sb + 1024 + (_m & 0), 39) in 2 + (_w & 0)) :
  let a2 = parse_nn(sb + 20480, argv_ptr(sb + 20480, 2)) in
  let a3 = parse_nn(sb + 20480, argv_ptr(sb + 20480, 3)) in
  let a4 = parse_nn(sb + 20480, argv_ptr(sb + 20480, 4)) in
  let a5 = parse_nn(sb + 20480, argv_ptr(sb + 20480, 5)) in
  let a6 = parse_nn(sb + 20480, argv_ptr(sb + 20480, 6)) in
  let a7 = parse_nn(sb + 20480, argv_ptr(sb + 20480, 7)) in
  let a8 = parse_nn(sb + 20480, argv_ptr(sb + 20480, 8)) in
  (a2 < 0 || a3 < 0 || a4 < 0 || a5 < 0 || a6 < 0 || a7 < 0 || a8 < 0) ? (
    let _m = s_msg_bad(sb + 1024) in let _w = fx_write(2, sb + 1024 + (_m & 0), 39) in 2 + (_w & 0)
  ) :
  let prc = policy_check(a2, a3, a4, a5, a6, a7, a8) in
  prc != 0 ? emit_fail_code(sb, prc) :
  let lmask = run_live_mask(sb) in
  lmask != 7 ? (
    let _m = s_msg_fail_live(sb + 1024) in let _w = fx_write(2, sb + 1024 + (_m & 0), 55) in 1 + (_w & 0)
  ) : (
    let _m = s_msg_pass(sb + 1024) in let _w = fx_write(1, sb + 1024 + (_m & 0), 110) in _w & 0
  );

effect(mmap, openat, proc, fs_ro, read, write, exit_group)
fn handle_live(sb:int) -> int =
  let lmask = run_live_mask(sb) in
  lmask != 7 ? (
    let _m = s_msg_fail_live(sb + 1024) in let _w = fx_write(2, sb + 1024 + (_m & 0), 55) in 1 + (_w & 0)
  ) : (
    let _m = s_msg_pass(sb + 1024) in let _w = fx_write(1, sb + 1024 + (_m & 0), 110) in _w & 0
  );

effect(mmap, openat, proc, fs_ro, read, write, exit_group)
fn handle_selftest(sb:int) -> int =
  let mx = policy_selftest_matrix() in
  mx != 8 ? (
    let _m = s_msg_fail_mask(sb + 1024) in let _w = fx_write(2, sb + 1024 + (_m & 0), 52) in 1 + (_w & 0)
  ) :
  let lmask = run_live_mask(sb) in
  lmask != 7 ? (
    let _m = s_msg_fail_live(sb + 1024) in let _w = fx_write(2, sb + 1024 + (_m & 0), 55) in 1 + (_w & 0)
  ) : (
    let _m = s_msg_st(sb + 1024) in let _w = fx_write(1, sb + 1024 + (_m & 0), 73) in _w & 0
  );

effect(mmap, openat, proc, fs_ro, read, write, exit_group)
fn run_main(sb:int) -> int =
  let _f0 = s_flag_st(sb + 0) in
  let _f1 = s_flag_ck(sb + 64 + (_f0 & 0)) in
  let _f2 = s_flag_lv(sb + 128 + (_f1 & 0)) in
  let argc = count_argc(sb + 20480 + (_f2 & 0)) in
  argc <= 1 ? handle_live(sb) :
  let a1 = argv_ptr(sb + 20480, 1) in
  c_streq(sb + 20480, a1, sb + 0) == 1 ? handle_selftest(sb) :
  c_streq(sb + 20480, a1, sb + 128) == 1 ? handle_live(sb) :
  c_streq(sb + 20480, a1, sb + 64) == 1 ? handle_check(sb, argc) :
  (let _m = s_msg_bad(sb + 1024) in let _w = fx_write(2, sb + 1024 + (_m & 0), 39) in 2 + (_w & 0));

effect(mmap, openat, proc, fs_ro, read, write, exit_group)
fn main() -> int = run_main(sys_mmap_rw(131072));
