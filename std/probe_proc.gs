// Pure-GS zero-libc integration test for std/proc syscall ABI (replaces std/probe_proc.c).
// Exercises Linux x86-64: pipe2(293), fork(57), dup2(33), execve(59),
// wait4(61), kill(62), exit_group(231), close(3), read(0), write(1), nanosleep(35).
// Built with: gs_driver_p3.elf --det-compile std/probe_proc.gs std/probe_proc.elf --cli --no-isolate --regions 0 --scalars 0

fn pp_ub(p:int, i:int) -> int = buf_byte(p, i) & 255;
fn pp_wr_b(b:int, off:int, v:int) -> int =
  let rc = buf_set_byte(b, off, v & 255) in (rc >= 0) ? b : b;
fn rd32le(p:int, off:int) -> int =
  pp_ub(p, off) | (pp_ub(p, off + 1) << 8) | (pp_ub(p, off + 2) << 16) | (pp_ub(p, off + 3) << 24);
fn rd64le(p:int, off:int) -> int =
  (rd32le(p, off) & 4294967295) | ((rd32le(p, off + 4) & 4294967295) << 32);
fn wr32le(b:int, off:int, v:int) -> int =
  let b1 = pp_wr_b(b, off, v) in
  let b2 = pp_wr_b(b1, off + 1, v >> 8) in
  let b3 = pp_wr_b(b2, off + 2, v >> 16) in
  pp_wr_b(b3, off + 3, v >> 24);
fn wr64le(b:int, off:int, v:int) -> int =
  let b1 = wr32le(b, off, v & 4294967295) in
  wr32le(b1, off + 4, (v >> 32) & 4294967295);

fn gs_wtermsig(s:int) -> int = s & 127;
fn gs_wifexited(s:int) -> int = (gs_wtermsig(s) == 0) ? 1 : 0;
fn gs_wifsignaled(s:int) -> int =
  let t = gs_wtermsig(s) in (t > 0 && t < 127) ? 1 : 0;
fn gs_wexitstatus(s:int) -> int = (s & 65280) >> 8;

fn bytes_eq11(a:int, b:int) -> int =
  let d0 = (pp_ub(a, 0) ^ pp_ub(b, 0)) | (pp_ub(a, 1) ^ pp_ub(b, 1)) | (pp_ub(a, 2) ^ pp_ub(b, 2)) | (pp_ub(a, 3) ^ pp_ub(b, 3)) in
  let d1 = (pp_ub(a, 4) ^ pp_ub(b, 4)) | (pp_ub(a, 5) ^ pp_ub(b, 5)) | (pp_ub(a, 6) ^ pp_ub(b, 6)) | (pp_ub(a, 7) ^ pp_ub(b, 7)) in
  let d2 = (pp_ub(a, 8) ^ pp_ub(b, 8)) | (pp_ub(a, 9) ^ pp_ub(b, 9)) | (pp_ub(a, 10) ^ pp_ub(b, 10)) in
  ((d0 | d1 | d2) == 0) ? 1 : 0;

effect(mmap) fn fx_mmap(n:int) -> int = sys_mmap_rw(n);
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(write) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);
effect(dup2) fn fx_dup2(o:int, n:int) -> int = sys_dup2(o, n);
effect(fork) fn fx_fork() -> int = sys_fork();
effect(execve) fn fx_execve(p:int, av:int, ep:int) -> int = sys_execve(p, av, ep);
effect(exit_group) fn fx_exit(c:int) -> int = sys_exit(c);
effect(wait4) fn fx_wait4(pid:int, st:int, opt:int, ru:int) -> int = sys_wait4(pid, st, opt, ru);
effect(pipe2) fn fx_pipe2(fds:int, fl:int) -> int = sys_pipe2(fds, fl);
effect(kill) fn fx_kill(pid:int, sig:int) -> int = sys_kill(pid, sig);
effect(nanosleep) fn fx_nanosleep(req:int, rem:int) -> int = sys_nanosleep(req, rem);

fn wr_echo_path(d:int) -> int =
  let w0 = wr32le(d, 0, 1852400175) in
  let w1 = wr32le(w0, 4, 1751344431) in
  let w2 = pp_wr_b(w1, 8, 111) in
  pp_wr_b(w2, 9, 0);
fn wr_echo_arg(d:int) -> int =
  let w0 = wr32le(d, 0, 1348424519) in
  let w1 = wr32le(w0, 4, 1598246738) in
  let w2 = pp_wr_b(w1, 8, 79) in
  let w3 = pp_wr_b(w2, 9, 75) in
  pp_wr_b(w3, 10, 0);
fn wr_echo_expect(d:int) -> int =
  let w0 = wr32le(d, 0, 1348424519) in
  let w1 = wr32le(w0, 4, 1598246738) in
  let w2 = pp_wr_b(w1, 8, 79) in
  let w3 = pp_wr_b(w2, 9, 75) in
  let w4 = pp_wr_b(w3, 10, 10) in
  pp_wr_b(w4, 11, 0);
fn wr_false_path(d:int) -> int =
  let w0 = wr32le(d, 0, 1852400175) in
  let w1 = wr32le(w0, 4, 1818322479) in
  let w2 = pp_wr_b(w1, 8, 115) in
  let w3 = pp_wr_b(w2, 9, 101) in
  pp_wr_b(w3, 10, 0);
fn wr_sleep_path(d:int) -> int =
  let w0 = wr32le(d, 0, 1852400175) in
  let w1 = wr32le(w0, 4, 1701606191) in
  let w2 = pp_wr_b(w1, 8, 101) in
  let w3 = pp_wr_b(w2, 9, 112) in
  pp_wr_b(w3, 10, 0);
fn wr_sleep_arg(d:int) -> int =
  let w0 = pp_wr_b(d, 0, 51) in
  let w1 = pp_wr_b(w0, 1, 48) in
  pp_wr_b(w1, 2, 0);
fn wr_missing_path(d:int) -> int =
  let w0 = wr32le(d, 0, 1852796463) in
  let w1 = wr32le(w0, 4, 1936291941) in
  let w2 = wr32le(w1, 8, 1953391988) in
  let w3 = wr32le(w2, 12, 1601398575) in
  let w4 = wr32le(w3, 16, 1935634286) in
  let w5 = wr32le(w4, 20, 1600676725) in
  let w6 = pp_wr_b(w5, 24, 98) in
  let w7 = pp_wr_b(w6, 25, 105) in
  let w8 = pp_wr_b(w7, 26, 110) in
  pp_wr_b(w8, 27, 0);
fn wr_pass_msg(d:int) -> int =
  let w0 = wr32le(d, 0, 1112494672) in
  let w1 = wr32le(w0, 4, 1380998981) in
  let w2 = wr32le(w1, 8, 1346192207) in
  let w3 = wr32le(w2, 12, 542331713) in
  let w4 = wr32le(w3, 16, 1667590243) in
  let w5 = wr32le(w4, 20, 876442475) in
  let w6 = pp_wr_b(w5, 24, 47) in
  let w7 = pp_wr_b(w6, 25, 52) in
  let w8 = pp_wr_b(w7, 26, 10) in
  pp_wr_b(w8, 27, 0);
fn wr_fail_echo(d:int) -> int =
  let w0 = wr32le(d, 0, 1279869254) in
  let w1 = wr32le(w0, 4, 1751344416) in
  let w2 = pp_wr_b(w1, 8, 111) in
  let w3 = pp_wr_b(w2, 9, 10) in
  pp_wr_b(w3, 10, 0);
fn wr_fail_false(d:int) -> int =
  let w0 = wr32le(d, 0, 1279869254) in
  let w1 = wr32le(w0, 4, 1818322464) in
  let w2 = pp_wr_b(w1, 8, 115) in
  let w3 = pp_wr_b(w2, 9, 101) in
  let w4 = pp_wr_b(w3, 10, 10) in
  pp_wr_b(w4, 11, 0);
fn wr_fail_wnohang(d:int) -> int =
  let w0 = wr32le(d, 0, 1279869254) in
  let w1 = wr32le(w0, 4, 1869510432) in
  let w2 = wr32le(w1, 8, 1735287144) in
  let w3 = pp_wr_b(w2, 12, 10) in
  pp_wr_b(w3, 13, 0);
fn wr_fail_kill(d:int) -> int =
  let w0 = wr32le(d, 0, 1279869254) in
  let w1 = wr32le(w0, 4, 1818848032) in
  let w2 = pp_wr_b(w1, 8, 108) in
  let w3 = pp_wr_b(w2, 9, 10) in
  pp_wr_b(w3, 10, 0);
fn wr_fail_wait(d:int) -> int =
  let w0 = wr32le(d, 0, 1279869254) in
  let w1 = wr32le(w0, 4, 1767995168) in
  let w2 = wr32le(w1, 8, 1769168756) in
  let w3 = wr32le(w2, 12, 1818848103) in
  let w4 = pp_wr_b(w3, 16, 108) in
  let w5 = pp_wr_b(w4, 17, 10) in
  pp_wr_b(w5, 18, 0);
fn wr_fail_enoent(d:int) -> int =
  let w0 = wr32le(d, 0, 1279869254) in
  let w1 = wr32le(w0, 4, 1869505824) in
  let w2 = wr32le(w1, 8, 175402597) in
  pp_wr_b(w2, 12, 0);

fn pp_read_all_step(st:int, _i:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let got = rd64le(st, 24) in
   let cap = rd64le(st, 32) in
   (got >= cap) ? wr64le(st, 0, 1) :
   (let r = fx_read(rd64le(st, 8), rd64le(st, 16) + got, cap - got) in
    (r <= 0) ? wr64le(st, 0, 1) : wr64le(st, 24, got + r)));

effect(pipe2, fork, dup2, close, execve, exit_group, read, wait4)
fn spawn_capture(fds:int, path:int, av:int, ep:int, out:int, st_buf:int) -> int =
  let p = fx_pipe2(fds, 524288) in
  let fd0 = rd32le(fds + (p & 0), 0) in
  let fd1 = rd32le(fds + (p & 0), 4) in
  let pid = fx_fork() in
  (pid == 0) ?
    (let a = fx_close(fd0) in
     let b = fx_dup2(fd1, 1) in
     let c = fx_close(fd1) in
     let e = fx_execve(path + ((a + b + c) & 0), av, ep) in
     fx_exit(127 + (e & 0))) :
    (let d = fx_close(fd1) in
     let rf = iterate(pp_read_all_step, 128, wr64le(wr64le(wr64le(wr64le(wr64le(fds + 832, 0, 0), 8, fd0 + (d & 0)), 16, out), 24, 0), 32, 127)) in
     let n = rd64le(rf, 24) in
     let _z = pp_wr_b(out, n, 0) in
     let e2 = fx_close(fd0 + ((n + _z) & 0)) in
     let _ws = wr32le(st_buf, 0, 0) in
     let w = fx_wait4(pid, st_buf + ((e2 + _ws) & 0), 0, 0) in
     (p != 0 || pid < 0 || w != pid) ? (0 - 1) : n);

effect(write, exit_group)
fn fail_with(msg:int, len:int, rc:int) -> int =
  let _w = fx_write(2, msg, len) in
  fx_exit(rc + (_w & 0));

effect(pipe2, fork, dup2, close, execve, exit_group, read, wait4)
fn check_echo(mem:int) -> int =
  let path = mem + 256 in
  let arg1 = mem + 320 in
  let exp  = mem + 384 in
  let out  = mem + 512 in
  let av   = mem + 64 in
  let ep   = mem + 96 in
  let st_b = mem + 16 in
  let _p0 = wr_echo_path(path) in
  let _p1 = wr_echo_arg(arg1) in
  let _p2 = wr_echo_expect(exp) in
  let _a0 = wr64le(av, 0, path) in
  let _a1 = wr64le(av, 8, arg1) in
  let _a2 = wr64le(av, 16, 0) in
  let _e0 = wr64le(ep, 0, 0) in
  let _dep = (_p0 + _p1 + _p2 + _a0 + _a1 + _a2 + _e0) & 0 in
  let n = spawn_capture(mem, path + _dep, av, ep, out, st_b) in
  let st = rd32le(st_b + (n & 0), 0) in
  (n == 11 && bytes_eq11(out, exp) == 1 && gs_wifexited(st) == 1 && gs_wexitstatus(st) == 0) ? 0 : 1;

effect(pipe2, fork, dup2, close, execve, exit_group, read, wait4)
fn check_false(mem:int) -> int =
  let path = mem + 256 in
  let out  = mem + 512 in
  let av   = mem + 64 in
  let ep   = mem + 96 in
  let st_b = mem + 16 in
  let _p0 = wr_false_path(path) in
  let _a0 = wr64le(av, 0, path) in
  let _a1 = wr64le(av, 8, 0) in
  let _e0 = wr64le(ep, 0, 0) in
  let _dep = (_p0 + _a0 + _a1 + _e0) & 0 in
  let n = spawn_capture(mem, path + _dep, av, ep, out, st_b) in
  let st = rd32le(st_b + (n & 0), 0) in
  (n == 0 && gs_wifexited(st) == 1 && gs_wexitstatus(st) == 1) ? 0 : 2;

effect(fork, execve, exit_group, nanosleep, wait4, kill)
fn check_sleep_kill(mem:int) -> int =
  let path = mem + 256 in
  let arg1 = mem + 320 in
  let ts   = mem + 32 in
  let av   = mem + 64 in
  let ep   = mem + 96 in
  let st_b = mem + 16 in
  let _p0 = wr_sleep_path(path) in
  let _p1 = wr_sleep_arg(arg1) in
  let _a0 = wr64le(av, 0, path) in
  let _a1 = wr64le(av, 8, arg1) in
  let _a2 = wr64le(av, 16, 0) in
  let _e0 = wr64le(ep, 0, 0) in
  let _t0 = wr64le(ts, 0, 0) in
  let _t1 = wr64le(ts, 8, 20000000) in
  let _dep = (_p0 + _p1 + _a0 + _a1 + _a2 + _e0 + _t0 + _t1) & 0 in
  let pid = fx_fork() in
  (pid < 0) ? 3 :
  (pid == 0) ?
    (let _ex = fx_execve(path + _dep, av, ep) in fx_exit(127 + (_ex & 0))) :
    (let _ns = fx_nanosleep(ts + _dep, 0) in
     let _ws0 = wr32le(st_b, 0, 0) in
     let w0 = fx_wait4(pid, st_b + ((_ns + _ws0) & 0), 1, 0) in
     (w0 != 0) ? 3 :
     (let k = fx_kill(pid, 9) in
      (k != 0) ? 4 :
      (let _ws1 = wr32le(st_b, 0, 0) in
       let w1 = fx_wait4(pid, st_b + (_ws1 & 0), 0, 0) in
       let st = rd32le(st_b + (w1 & 0), 0) in
       (w1 == pid && gs_wifsignaled(st) == 1 && gs_wtermsig(st) == 9) ? 0 : 5)));

effect(pipe2, fork, dup2, close, execve, exit_group, read, wait4)
fn check_enoent(mem:int) -> int =
  let path = mem + 256 in
  let out  = mem + 512 in
  let av   = mem + 64 in
  let ep   = mem + 96 in
  let st_b = mem + 16 in
  let _p0 = wr_missing_path(path) in
  let _a0 = wr64le(av, 0, path) in
  let _a1 = wr64le(av, 8, 0) in
  let _e0 = wr64le(ep, 0, 0) in
  let _dep = (_p0 + _a0 + _a1 + _e0) & 0 in
  let n = spawn_capture(mem, path + _dep, av, ep, out, st_b) in
  let st = rd32le(st_b + (n & 0), 0) in
  (n >= 0 && gs_wifexited(st) == 1 && gs_wexitstatus(st) == 127) ? 0 : 6;

effect(mmap, pipe2, fork, dup2, close, execve, exit_group, read, wait4, nanosleep, kill, write)
fn main(argc:int, argv:int) -> int =
  let mem = fx_mmap(4096) in
  let msg = mem + 768 in
  (mem < 0) ? 7 :
  (let r1 = check_echo(mem + (argc & 0) + (argv & 0)) in
   (r1 != 0) ? (let _m = wr_fail_echo(msg) in fail_with(msg + (_m & 0), 10, 1)) :
   (let r2 = check_false(mem + (r1 & 0)) in
    (r2 != 0) ? (let _m = wr_fail_false(msg) in fail_with(msg + (_m & 0), 11, 2)) :
    (let r3 = check_sleep_kill(mem + (r2 & 0)) in
     (r3 == 3) ? (let _m = wr_fail_wnohang(msg) in fail_with(msg + (_m & 0), 13, 3)) :
     (r3 == 4) ? (let _m = wr_fail_kill(msg) in fail_with(msg + (_m & 0), 10, 4)) :
     (r3 == 5) ? (let _m = wr_fail_wait(msg) in fail_with(msg + (_m & 0), 18, 5)) :
     (let r4 = check_enoent(mem + (r3 & 0)) in
      (r4 != 0) ? (let _m = wr_fail_enoent(msg) in fail_with(msg + (_m & 0), 12, 6)) :
      (let _m = wr_pass_msg(msg) in
       let _w = fx_write(1, msg + (_m & 0), 27) in
       0 + (_w & 0))))));
