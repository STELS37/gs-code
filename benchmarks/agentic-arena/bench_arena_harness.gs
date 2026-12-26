// Pure-GS zero-libc port of benchmarks/agentic-arena/bench_arena_harness.c
// Target: deterministic ELF64 (INTERP=0 DYN_SEC=0 NEEDED=0, env -i PATH="")

effect(write) fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
effect(read) fn fx_read(fd:int, p:int, n:int) -> int = sys_read(fd, p, n);
effect(openat) fn fx_open_ro_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);
effect(fstat) fn fx_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
effect(proc) fn fx_pipe2(pf:int, fl:int) -> int = sys_pipe2(pf, fl);
effect(proc) fn fx_fork() -> int = sys_fork();
effect(proc) fn fx_dup2(o:int, n:int) -> int = sys_dup2(o, n);
effect(proc) fn fx_execve(p:int, av:int, ev:int) -> int = sys_execve(p, av, ev);
effect(proc) fn fx_wait4(pid:int, st:int, opt:int, ru:int) -> int = sys_wait4(pid, st, opt, ru);
effect(time) fn fx_clock(cid:int, ts:int) -> int = sys_clock_gettime(cid, ts);

effect(mmap)
fn buf_byte(p:int, i:int) -> int = load_byte(p + i);

effect(mmap)
fn wr64le(b:int, off:int, v:int) -> int =
  let _0 = (buf_set_byte(b, off, v & 255) + buf_set_byte(b, off + 1, (v >> 8) & 255) + buf_set_byte(b, off + 2, (v >> 16) & 255) + buf_set_byte(b, off + 3, (v >> 24) & 255)) & 0 in
  let _1 = (buf_set_byte(b, off + 4, (v >> 32) & 255) + buf_set_byte(b, off + 5, (v >> 40) & 255) + buf_set_byte(b, off + 6, (v >> 48) & 255) + buf_set_byte(b, off + 7, (v >> 56) & 255)) & 0 in
  (_0 + _1) & 0;

effect(mmap)
fn rd32le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);

effect(mmap)
fn rd64le(b:int, off:int) -> int =
  let lo = rd32le(b, off) in
  let hi = rd32le(b, off + 4) in
  lo | (hi << 32);

effect(mmap)
fn zero_step(b:int, i:int) -> int =
  let _ = buf_set_byte(b, i, 0) in b + (_ & 0);

effect(mmap)
fn zero_mem(b:int, n:int) -> int =
  iterate(zero_step, n, b) & 0;

// c_strlen: state = (p << 1) | 0 while active, or found_len when done;
// simpler: pack base ptr in ctx at state+0 (no, iterate passes int state).
// Pass packed state: use mmap ctx at m + 19616? Keep stateless pure steps via (len_acc | (done << 32)):
// Actually for max 512B paths/strings, pack base in global? No, GS has no globals.
// Wait: we have cli_argv_ptr / m! Store active ptr in state_box = m + 19616 (passed as initial state)!
effect(mmap)
fn strlen_step(box:int, i:int) -> int =
  let done = rd64le(box, 8) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  buf_byte(p, i) == 0 ? (let _ = wr64le(box, 8, 1) + wr64le(box, 16, i) in box + (_ & 0)) : box;

effect(mmap)
fn c_strlen(box:int, p:int) -> int =
  let _0 = wr64le(box, 0, p) + wr64le(box, 8, 0) + wr64le(box, 16, 0) in
  let _1 = iterate(strlen_step, 512, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 16);

effect(mmap)
fn streq_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let a = rd64le(box, 0) in
  let b = rd64le(box, 8) in
  let ca = buf_byte(a, i) in
  let cb = buf_byte(b, i) in
  ca != cb ? (let _ = wr64le(box, 16, 1) + wr64le(box, 24, 0) in box + (_ & 0)) :
  (ca == 0 ? (let _ = wr64le(box, 16, 1) + wr64le(box, 24, 1) in box + (_ & 0)) : box);

effect(mmap)
fn c_streq(box:int, a:int, b:int) -> int =
  let _0 = wr64le(box, 0, a) + wr64le(box, 8, b) + wr64le(box, 16, 0) + wr64le(box, 24, 1) in
  let _1 = iterate(streq_step, 128, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 24);

effect(mmap)
fn copy_step(box:int, i:int) -> int =
  let dst = rd64le(box, 0) in
  let src = rd64le(box, 8) in
  let _ = buf_set_byte(dst, i, buf_byte(src, i)) in
  box + (_ & 0);

effect(mmap)
fn c_copy(box:int, dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 :
  let _0 = wr64le(box, 0, dst) + wr64le(box, 8, src) in
  let _1 = iterate(copy_step, n, box + (_0 & 0)) in
  _1 & 0;

effect(mmap, write)
fn wr_cstr(fd:int, box:int, p:int) -> int =
  let n = c_strlen(box, p) in
  n <= 0 ? 0 : fx_write(fd, p, n);

effect(mmap)
fn path_join(box:int, dst:int, cap:int, dir:int, name:int) -> int =
  let ld = c_strlen(box, dir) in
  let ln = c_strlen(box, name) in
  let need_slash = (ld > 0 && buf_byte(dir, ld - 1) != 47) ? 1 : 0 in
  let tot = ld + need_slash + ln in
  tot + 1 > cap ? 0 :
  let _1 = c_copy(box, dst, dir, ld) in
  let _2 = need_slash != 0 ? buf_set_byte(dst, ld, 47) : 0 in
  let _3 = c_copy(box, dst + ld + need_slash, name, ln) in
  let _4 = buf_set_byte(dst, tot, 0) in
  1 + ((_1 + _2 + _3 + _4) & 0);

effect(mmap)
fn fmt_u64_step(box:int, i:int) -> int =
  let v = rd64le(box, 0) in
  v == 0 ? box :
  let pos = rd64le(box, 8) in
  let tmp = rd64le(box, 16) in
  let _0 = buf_set_byte(tmp, pos, 48 + (v % 10)) in
  let _1 = wr64le(box, 0, v / 10) + wr64le(box, 8, pos + 1) in
  box + ((_0 + _1) & 0);

effect(mmap)
fn rev_copy_step(box:int, i:int) -> int =
  let dst = rd64le(box, 0) in
  let tmp = rd64le(box, 8) in
  let n = rd64le(box, 16) in
  let _ = buf_set_byte(dst, i, buf_byte(tmp, n - 1 - i)) in
  box + (_ & 0);

effect(mmap)
fn u64_to_str(box:int, dst:int, tmp:int, v:int) -> int =
  v == 0 ?
    (let _ = buf_set_byte(dst, 0, 48) + buf_set_byte(dst, 1, 0) in 1 + (_ & 0)) :
  (let _0 = wr64le(box, 0, v) + wr64le(box, 8, 0) + wr64le(box, 16, tmp) in
   let _1 = iterate(fmt_u64_step, 24, box + (_0 & 0)) in
   let n = rd64le(box + (_1 & 0), 8) in
   let _2 = wr64le(box, 0, dst) + wr64le(box, 8, tmp) + wr64le(box, 16, n) in
   let _3 = iterate(rev_copy_step, n, box + (_2 & 0)) in
   let _4 = buf_set_byte(dst, n, 0) in
   n + ((_3 + _4) & 0));

effect(mmap, write)
fn wr_u64(fd:int, box:int, tmp:int, v:int) -> int =
  let out = tmp + 32 in
  let n = u64_to_str(box, out, tmp, v) in
  fx_write(fd, out, n);

effect(mmap, write)
fn wr_i64(fd:int, box:int, tmp:int, v:int) -> int =
  v < 0 ?
    (let _1 = buf_set_byte(tmp + 32, 0, 45) in
     let _2 = fx_write(fd, tmp + 32, 1) in
     let _3 = wr_u64(fd, box, tmp, 0 - v) in
     (_1 + _2 + _3) & 0) :
  wr_u64(fd, box, tmp, v);

effect(mmap, write)
fn wr_ch(fd:int, tmp:int, ch:int) -> int =
  let _ = buf_set_byte(tmp + 63, 0, ch) in
  fx_write(fd, tmp + 63, 1);

effect(mmap)
fn parse_u64_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  let c = buf_byte(p, i) in
  c == 0 ? (let _ = wr64le(box, 16, 1) in box + (_ & 0)) :
  (c < 48 || c > 57) ? (let _ = wr64le(box, 16, 2) + wr64le(box, 8, -1) in box + (_ & 0)) :
  (let acc = rd64le(box, 8) in
   let _ = wr64le(box, 8, acc * 10 + (c - 48)) + wr64le(box, 24, 1) in
   box + (_ & 0));

effect(mmap)
fn parse_u64(box:int, p:int) -> int =
  let _0 = wr64le(box, 0, p) + wr64le(box, 8, 0) + wr64le(box, 16, 0) + wr64le(box, 24, 0) in
  let _1 = iterate(parse_u64_step, 32, box + (_0 & 0)) in
  let done = rd64le(box + (_1 & 0), 16) in
  let has = rd64le(box, 24) in
  (done == 1 && has != 0) ? rd64le(box, 8) : -1;

effect(mmap)
fn parse_i64_trim_step(box:int, i:int) -> int =
  let mode = rd64le(box, 16) in
  mode == 2 ? box :
  let buf = rd64le(box, 0) in
  let len = rd64le(box, 8) in
  i >= len ? (let _ = wr64le(box, 16, 2) in box + (_ & 0)) :
  let c = buf_byte(buf, i) in
  mode == 0 ?
    ((c == 32 || c == 9 || c == 10 || c == 13) ? box :
     c == 45 ? (let _ = wr64le(box, 24, 1) + wr64le(box, 16, 1) in box + (_ & 0)) :
     (c >= 48 && c <= 57) ? (let _ = wr64le(box, 16, 1) + wr64le(box, 32, c - 48) + wr64le(box, 40, 1) in box + (_ & 0)) :
     (let _ = wr64le(box, 16, 2) in box + (_ & 0))) :
  ((c >= 48 && c <= 57) ?
    (let acc = rd64le(box, 32) in
     let _ = wr64le(box, 32, acc * 10 + (c - 48)) + wr64le(box, 40, 1) in box + (_ & 0)) :
   (let _ = wr64le(box, 16, 2) in box + (_ & 0)));

effect(mmap)
fn parse_i64_trim(box:int, buf:int, len:int) -> int =
  let _0 = wr64le(box, 0, buf) + wr64le(box, 8, len) + wr64le(box, 16, 0) + wr64le(box, 24, 0) + wr64le(box, 32, 0) + wr64le(box, 40, 0) in
  let _1 = iterate(parse_i64_trim_step, 256, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 40);

effect(mmap, openat, read, close)
fn read_all_step(box:int, i:int) -> int =
  let done = rd64le(box, 24) in
  done != 0 ? box :
  let fd = rd64le(box, 0) in
  let buf = rd64le(box, 8) in
  let cap = rd64le(box, 16) in
  let off = rd64le(box, 32) in
  off >= cap ? (let _ = wr64le(box, 24, 1) in box + (_ & 0)) :
  (let r = fx_read(fd, buf + off, cap - off) in
   r <= 0 ? (let _ = wr64le(box, 24, 1) in box + (_ & 0)) :
   (let _ = wr64le(box, 32, off + r) in box + (_ & 0)));

effect(mmap, read)
fn read_all(box:int, fd:int, buf:int, cap:int) -> int =
  let _0 = wr64le(box, 0, fd) + wr64le(box, 8, buf) + wr64le(box, 16, cap) + wr64le(box, 24, 0) + wr64le(box, 32, 0) in
  let _1 = iterate(read_all_step, 64, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 32);

effect(mmap, openat, read, close)
fn read_file_nf(box:int, path:int, buf:int, cap:int) -> int =
  let fd = fx_open_ro_nf(path) in
  fd < 0 ? -1 :
  let n = read_all(box, fd, buf, cap) in
  let _c = fx_close(fd) in
  let _z = buf_set_byte(buf, n, 0) in
  n + ((_c + _z) & 0);

effect(mmap, openat, fstat, close)
fn file_size_nf(path:int, st:int) -> int =
  let fd = fx_open_ro_nf(path) in
  fd < 0 ? 0 :
  let r = fx_fstat(fd, st) in
  let sz = r == 0 ? rd64le(st, 48) : 0 in
  let _c = fx_close(fd) in
  sz + (_c & 0);

effect(mmap, write)
fn write_all_step(box:int, i:int) -> int =
  let done = rd64le(box, 24) in
  done != 0 ? box :
  let fd = rd64le(box, 0) in
  let buf = rd64le(box, 8) in
  let n = rd64le(box, 16) in
  let off = rd64le(box, 32) in
  off >= n ? (let _ = wr64le(box, 24, 1) in box + (_ & 0)) :
  (let w = fx_write(fd, buf + off, n - off) in
   w <= 0 ? (let _ = wr64le(box, 24, 1) in box + (_ & 0)) :
   (let _ = wr64le(box, 32, off + w) in box + (_ & 0)));

effect(mmap, write)
fn write_all(box:int, fd:int, buf:int, n:int) -> int =
  let _0 = wr64le(box, 0, fd) + wr64le(box, 8, buf) + wr64le(box, 16, n) + wr64le(box, 24, 0) + wr64le(box, 32, 0) in
  let _1 = iterate(write_all_step, 16, box + (_0 & 0)) in
  _1 & 0;

effect(mmap, proc, time, read, write, close, exit_group)
fn run_child_exec(exe:int, av:int, ev:int, in_buf:int, in_p0:int, in_p1:int, out_p0:int, out_p1:int) -> int =
  let _1 = in_buf != 0 ? (fx_dup2(in_p0, 0) + fx_close(in_p0) + fx_close(in_p1)) : 0 in
  let _2 = fx_dup2(out_p1, 1) + fx_close(out_p0) + fx_close(out_p1) in
  let _r = fx_execve(exe, av, ev) in
  sys_exit(127 + ((_1 + _2 + _r) & 0));

effect(mmap, proc, time, read, write, close, exit_group)
fn run_child(m:int, exe:int, av:int, in_buf:int, in_len:int, out_buf:int, out_cap:int) -> int =
  let ev = m + 18648 in
  let ip = m + 18664 in
  let op = m + 18672 in
  let st = m + 18680 in
  let ts0 = m + 18688 in
  let ts1 = m + 18704 in
  let ru = m + 18720 in
  let state = m + 19440 in
  let box = m + 19616 in
  let _ip = in_buf != 0 ? fx_pipe2(ip, 524288) : 0 in
  _ip < 0 ? -1 :
  (let _op = fx_pipe2(op, 524288) in
   _op < 0 ?
     (let _ci = in_buf != 0 ? (fx_close(rd32le(ip, 0)) + fx_close(rd32le(ip, 4))) : 0 in -1 + (_ci & 0)) :
   (let in0 = in_buf != 0 ? rd32le(ip, 0) : -1 in
    let in1 = in_buf != 0 ? rd32le(ip, 4) : -1 in
    let out0 = rd32le(op, 0) in
    let out1 = rd32le(op, 4) in
    let _t0 = fx_clock(1, ts0) in
    let pid = fx_fork() + (_t0 & 0) in
    pid < 0 ?
      (let _c1 = in_buf != 0 ? (fx_close(in0) + fx_close(in1)) : 0 in
       let _c2 = fx_close(out0) + fx_close(out1) in -1 + ((_c1 + _c2) & 0)) :
    pid == 0 ?
      run_child_exec(exe, av, ev, in_buf, in0, in1, out0, out1) :
    (let _wi = in_buf != 0 ? (fx_close(in0) + write_all(box, in1, in_buf, in_len) + fx_close(in1)) : 0 in
     let _co = fx_close(out1) in
     let got = read_all(box, out0, out_buf, out_cap) in
     let _cr = fx_close(out0) in
     let _zs = wr64le(st, 0, 0) in
     let _zr = zero_mem(ru, 176) in
     let _w4 = fx_wait4(pid, st, 0, ru) in
     let _t1 = fx_clock(1, ts1) in
     let ns = ((rd64le(ts1, 0) - rd64le(ts0, 0)) * 1000000000) + (rd64le(ts1, 8) - rd64le(ts0, 8)) in
     let rss = rd64le(ru, 32) in
     let _sl = wr64le(state, 112, ns) + wr64le(state, 120, got) + wr64le(state, 128, rss) in
     let ws = rd32le(st, 0) in
     ((ws & 127) == 0 ? ((ws >> 8) & 255) : -1) + ((_wi + _co + _cr + _zs + _zr + _w4 + _t1 + _sl) & 0))));

effect(mmap)
fn sort5_swap(arr:int, i:int, j:int) -> int =
  let a = rd64le(arr, i * 8) in
  let b = rd64le(arr, j * 8) in
  b < a ? (wr64le(arr, i * 8, b) + wr64le(arr, j * 8, a)) : 0;

effect(mmap)
fn sort5(arr:int) -> int =
  let _0 = sort5_swap(arr, 0, 1) + sort5_swap(arr, 0, 2) + sort5_swap(arr, 0, 3) + sort5_swap(arr, 0, 4) in
  let _1 = sort5_swap(arr, 1, 2) + sort5_swap(arr, 1, 3) + sort5_swap(arr, 1, 4) in
  let _2 = sort5_swap(arr, 2, 3) + sort5_swap(arr, 2, 4) in
  let _3 = sort5_swap(arr, 3, 4) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn wr_s_selftest(b:int) -> int =
  let _0 = buf_set_byte(b,0,66)+buf_set_byte(b,1,69)+buf_set_byte(b,2,78)+buf_set_byte(b,3,67)+buf_set_byte(b,4,72)+buf_set_byte(b,5,95)+buf_set_byte(b,6,65)+buf_set_byte(b,7,82)+buf_set_byte(b,8,69)+buf_set_byte(b,9,78) in
  let _1 = buf_set_byte(b,10,65)+buf_set_byte(b,11,95)+buf_set_byte(b,12,72)+buf_set_byte(b,13,65)+buf_set_byte(b,14,82)+buf_set_byte(b,15,78)+buf_set_byte(b,16,69)+buf_set_byte(b,17,83)+buf_set_byte(b,18,83)+buf_set_byte(b,19,95) in
  let _2 = buf_set_byte(b,20,83)+buf_set_byte(b,21,69)+buf_set_byte(b,22,76)+buf_set_byte(b,23,70)+buf_set_byte(b,24,84)+buf_set_byte(b,25,69)+buf_set_byte(b,26,83)+buf_set_byte(b,27,84)+buf_set_byte(b,28,61)+buf_set_byte(b,29,80) in
  let _3 = buf_set_byte(b,30,65)+buf_set_byte(b,31,83)+buf_set_byte(b,32,83)+buf_set_byte(b,33,32)+buf_set_byte(b,34,122)+buf_set_byte(b,35,101)+buf_set_byte(b,36,114)+buf_set_byte(b,37,111)+buf_set_byte(b,38,95)+buf_set_byte(b,39,108) in
  let _4 = buf_set_byte(b,40,105)+buf_set_byte(b,41,98)+buf_set_byte(b,42,99)+buf_set_byte(b,43,61)+buf_set_byte(b,44,49)+buf_set_byte(b,45,10) in
  46 + ((_0+_1+_2+_3+_4) & 0);

effect(mmap)
fn wr_s_flag_st(b:int) -> int =
  let _0 = buf_set_byte(b,0,45)+buf_set_byte(b,1,45)+buf_set_byte(b,2,115)+buf_set_byte(b,3,101)+buf_set_byte(b,4,108)+buf_set_byte(b,5,102)+buf_set_byte(b,6,116)+buf_set_byte(b,7,101)+buf_set_byte(b,8,115)+buf_set_byte(b,9,116)+buf_set_byte(b,10,0) in
  10 + (_0 & 0);

effect(mmap)
fn wr_s_usage(b:int) -> int =
  let _0 = buf_set_byte(b,0,85)+buf_set_byte(b,1,115)+buf_set_byte(b,2,97)+buf_set_byte(b,3,103)+buf_set_byte(b,4,101)+buf_set_byte(b,5,58)+buf_set_byte(b,6,32)+buf_set_byte(b,7,98)+buf_set_byte(b,8,101)+buf_set_byte(b,9,110) in
  let _1 = buf_set_byte(b,10,99)+buf_set_byte(b,11,104)+buf_set_byte(b,12,95)+buf_set_byte(b,13,97)+buf_set_byte(b,14,114)+buf_set_byte(b,15,101)+buf_set_byte(b,16,110)+buf_set_byte(b,17,97)+buf_set_byte(b,18,95)+buf_set_byte(b,19,104) in
  let _2 = buf_set_byte(b,20,97)+buf_set_byte(b,21,114)+buf_set_byte(b,22,110)+buf_set_byte(b,23,101)+buf_set_byte(b,24,115)+buf_set_byte(b,25,115)+buf_set_byte(b,26,46)+buf_set_byte(b,27,101)+buf_set_byte(b,28,108)+buf_set_byte(b,29,102) in
  let _3 = buf_set_byte(b,30,32)+buf_set_byte(b,31,60)+buf_set_byte(b,32,97)+buf_set_byte(b,33,114)+buf_set_byte(b,34,101)+buf_set_byte(b,35,110)+buf_set_byte(b,36,97)+buf_set_byte(b,37,95)+buf_set_byte(b,38,100)+buf_set_byte(b,39,105) in
  let _4 = buf_set_byte(b,40,114)+buf_set_byte(b,41,62)+buf_set_byte(b,42,32)+buf_set_byte(b,43,60)+buf_set_byte(b,44,101)+buf_set_byte(b,45,108)+buf_set_byte(b,46,102)+buf_set_byte(b,47,95)+buf_set_byte(b,48,100)+buf_set_byte(b,49,105) in
  let _5 = buf_set_byte(b,50,114)+buf_set_byte(b,51,62)+buf_set_byte(b,52,10) in
  53 + ((_0+_1+_2+_3+_4+_5) & 0);

effect(mmap)
fn wr_s_tasks_name(b:int) -> int =
  let _0 = buf_set_byte(b,0,116)+buf_set_byte(b,1,97)+buf_set_byte(b,2,115)+buf_set_byte(b,3,107)+buf_set_byte(b,4,115)+buf_set_byte(b,5,46)+buf_set_byte(b,6,116)+buf_set_byte(b,7,115)+buf_set_byte(b,8,118)+buf_set_byte(b,9,0) in
  9 + (_0 & 0);

effect(mmap)
fn wr_s_fail_join(b:int) -> int =
  let _0 = buf_set_byte(b,0,66)+buf_set_byte(b,1,69)+buf_set_byte(b,2,78)+buf_set_byte(b,3,67)+buf_set_byte(b,4,72)+buf_set_byte(b,5,95)+buf_set_byte(b,6,65)+buf_set_byte(b,7,82)+buf_set_byte(b,8,69)+buf_set_byte(b,9,78) in
  let _1 = buf_set_byte(b,10,65)+buf_set_byte(b,11,61)+buf_set_byte(b,12,70)+buf_set_byte(b,13,65)+buf_set_byte(b,14,73)+buf_set_byte(b,15,76)+buf_set_byte(b,16,32)+buf_set_byte(b,17,114)+buf_set_byte(b,18,101)+buf_set_byte(b,19,97) in
  let _2 = buf_set_byte(b,20,115)+buf_set_byte(b,21,111)+buf_set_byte(b,22,110)+buf_set_byte(b,23,61)+buf_set_byte(b,24,112)+buf_set_byte(b,25,97)+buf_set_byte(b,26,116)+buf_set_byte(b,27,104)+buf_set_byte(b,28,95)+buf_set_byte(b,29,106) in
  let _3 = buf_set_byte(b,30,111)+buf_set_byte(b,31,105)+buf_set_byte(b,32,110)+buf_set_byte(b,33,10) in
  34 + ((_0+_1+_2+_3) & 0);

effect(mmap)
fn wr_s_fail_miss(b:int) -> int =
  let _0 = buf_set_byte(b,0,66)+buf_set_byte(b,1,69)+buf_set_byte(b,2,78)+buf_set_byte(b,3,67)+buf_set_byte(b,4,72)+buf_set_byte(b,5,95)+buf_set_byte(b,6,65)+buf_set_byte(b,7,82)+buf_set_byte(b,8,69)+buf_set_byte(b,9,78) in
  let _1 = buf_set_byte(b,10,65)+buf_set_byte(b,11,61)+buf_set_byte(b,12,70)+buf_set_byte(b,13,65)+buf_set_byte(b,14,73)+buf_set_byte(b,15,76)+buf_set_byte(b,16,32)+buf_set_byte(b,17,114)+buf_set_byte(b,18,101)+buf_set_byte(b,19,97) in
  let _2 = buf_set_byte(b,20,115)+buf_set_byte(b,21,111)+buf_set_byte(b,22,110)+buf_set_byte(b,23,61)+buf_set_byte(b,24,109)+buf_set_byte(b,25,105)+buf_set_byte(b,26,115)+buf_set_byte(b,27,115)+buf_set_byte(b,28,105)+buf_set_byte(b,29,110) in
  let _3 = buf_set_byte(b,30,103)+buf_set_byte(b,31,95)+buf_set_byte(b,32,116)+buf_set_byte(b,33,97)+buf_set_byte(b,34,115)+buf_set_byte(b,35,107)+buf_set_byte(b,36,115)+buf_set_byte(b,37,10) in
  38 + ((_0+_1+_2+_3) & 0);

effect(mmap)
fn wr_s_py_exe(b:int) -> int =
  let _0 = buf_set_byte(b,0,47)+buf_set_byte(b,1,117)+buf_set_byte(b,2,115)+buf_set_byte(b,3,114)+buf_set_byte(b,4,47)+buf_set_byte(b,5,98)+buf_set_byte(b,6,105)+buf_set_byte(b,7,110)+buf_set_byte(b,8,47)+buf_set_byte(b,9,112) in
  let _1 = buf_set_byte(b,10,121)+buf_set_byte(b,11,116)+buf_set_byte(b,12,104)+buf_set_byte(b,13,111)+buf_set_byte(b,14,110)+buf_set_byte(b,15,51)+buf_set_byte(b,16,0) in
  16 + ((_0+_1) & 0);

effect(mmap)
fn wr_s_env_path(b:int) -> int =
  let _0 = buf_set_byte(b,0,80)+buf_set_byte(b,1,65)+buf_set_byte(b,2,84)+buf_set_byte(b,3,72)+buf_set_byte(b,4,61)+buf_set_byte(b,5,0) in
  5 + (_0 & 0);

effect(mmap)
fn wr_s_hdr_1(b:int) -> int =
  let _0 = buf_set_byte(b,0,105)+buf_set_byte(b,1,100)+buf_set_byte(b,2,9)+buf_set_byte(b,3,100)+buf_set_byte(b,4,111)+buf_set_byte(b,5,109)+buf_set_byte(b,6,97)+buf_set_byte(b,7,105)+buf_set_byte(b,8,110)+buf_set_byte(b,9,9) in
  let _1 = buf_set_byte(b,10,101)+buf_set_byte(b,11,120)+buf_set_byte(b,12,112)+buf_set_byte(b,13,101)+buf_set_byte(b,14,99)+buf_set_byte(b,15,116)+buf_set_byte(b,16,101)+buf_set_byte(b,17,100)+buf_set_byte(b,18,9)+buf_set_byte(b,19,103) in
  let _2 = buf_set_byte(b,20,115)+buf_set_byte(b,21,95)+buf_set_byte(b,22,103)+buf_set_byte(b,23,111)+buf_set_byte(b,24,116)+buf_set_byte(b,25,9)+buf_set_byte(b,26,112)+buf_set_byte(b,27,121)+buf_set_byte(b,28,95)+buf_set_byte(b,29,103) in
  let _3 = buf_set_byte(b,30,111)+buf_set_byte(b,31,116)+buf_set_byte(b,32,9)+buf_set_byte(b,33,112)+buf_set_byte(b,34,97)+buf_set_byte(b,35,114)+buf_set_byte(b,36,105)+buf_set_byte(b,37,116)+buf_set_byte(b,38,121)+buf_set_byte(b,39,95) in
  let _4 = buf_set_byte(b,40,111)+buf_set_byte(b,41,107)+buf_set_byte(b,42,9)+buf_set_byte(b,43,103)+buf_set_byte(b,44,115)+buf_set_byte(b,45,95)+buf_set_byte(b,46,98)+buf_set_byte(b,47,121)+buf_set_byte(b,48,116)+buf_set_byte(b,49,101) in
  let _5 = buf_set_byte(b,50,115)+buf_set_byte(b,51,9)+buf_set_byte(b,52,112)+buf_set_byte(b,53,121)+buf_set_byte(b,54,95)+buf_set_byte(b,55,98)+buf_set_byte(b,56,121)+buf_set_byte(b,57,116)+buf_set_byte(b,58,101)+buf_set_byte(b,59,115) in
  let _6 = buf_set_byte(b,60,9)+buf_set_byte(b,61,103)+buf_set_byte(b,62,115)+buf_set_byte(b,63,95)+buf_set_byte(b,64,99)+buf_set_byte(b,65,111)+buf_set_byte(b,66,108)+buf_set_byte(b,67,100)+buf_set_byte(b,68,95)+buf_set_byte(b,69,117) in
  let _7 = buf_set_byte(b,70,115)+buf_set_byte(b,71,9) in
  72 + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0);

effect(mmap)
fn wr_s_hdr_2(b:int) -> int =
  let _0 = buf_set_byte(b,0,103)+buf_set_byte(b,1,115)+buf_set_byte(b,2,95)+buf_set_byte(b,3,112)+buf_set_byte(b,4,53)+buf_set_byte(b,5,48)+buf_set_byte(b,6,95)+buf_set_byte(b,7,117)+buf_set_byte(b,8,115)+buf_set_byte(b,9,9) in
  let _1 = buf_set_byte(b,10,103)+buf_set_byte(b,11,115)+buf_set_byte(b,12,95)+buf_set_byte(b,13,112)+buf_set_byte(b,14,57)+buf_set_byte(b,15,53)+buf_set_byte(b,16,95)+buf_set_byte(b,17,117)+buf_set_byte(b,18,115)+buf_set_byte(b,19,9) in
  let _2 = buf_set_byte(b,20,103)+buf_set_byte(b,21,115)+buf_set_byte(b,22,95)+buf_set_byte(b,23,114)+buf_set_byte(b,24,115)+buf_set_byte(b,25,115)+buf_set_byte(b,26,95)+buf_set_byte(b,27,107)+buf_set_byte(b,28,98)+buf_set_byte(b,29,9) in
  let _3 = buf_set_byte(b,30,112)+buf_set_byte(b,31,121)+buf_set_byte(b,32,95)+buf_set_byte(b,33,99)+buf_set_byte(b,34,111)+buf_set_byte(b,35,108)+buf_set_byte(b,36,100)+buf_set_byte(b,37,95)+buf_set_byte(b,38,117)+buf_set_byte(b,39,115) in
  let _4 = buf_set_byte(b,40,9)+buf_set_byte(b,41,112)+buf_set_byte(b,42,121)+buf_set_byte(b,43,95)+buf_set_byte(b,44,112)+buf_set_byte(b,45,53)+buf_set_byte(b,46,48)+buf_set_byte(b,47,95)+buf_set_byte(b,48,117)+buf_set_byte(b,49,115) in
  let _5 = buf_set_byte(b,50,9)+buf_set_byte(b,51,112)+buf_set_byte(b,52,121)+buf_set_byte(b,53,95)+buf_set_byte(b,54,112)+buf_set_byte(b,55,57)+buf_set_byte(b,56,53)+buf_set_byte(b,57,95)+buf_set_byte(b,58,117)+buf_set_byte(b,59,115) in
  let _6 = buf_set_byte(b,60,9)+buf_set_byte(b,61,112)+buf_set_byte(b,62,121)+buf_set_byte(b,63,95)+buf_set_byte(b,64,114)+buf_set_byte(b,65,115)+buf_set_byte(b,66,115)+buf_set_byte(b,67,95)+buf_set_byte(b,68,107)+buf_set_byte(b,69,98) in
  let _7 = buf_set_byte(b,70,10) in
  71 + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0);

effect(mmap)
fn wr_s_sum_prefix(b:int) -> int =
  let _0 = buf_set_byte(b,0,66)+buf_set_byte(b,1,69)+buf_set_byte(b,2,78)+buf_set_byte(b,3,67)+buf_set_byte(b,4,72)+buf_set_byte(b,5,95)+buf_set_byte(b,6,65)+buf_set_byte(b,7,82)+buf_set_byte(b,8,69)+buf_set_byte(b,9,78) in
  let _1 = buf_set_byte(b,10,65)+buf_set_byte(b,11,95)+buf_set_byte(b,12,83)+buf_set_byte(b,13,85)+buf_set_byte(b,14,77)+buf_set_byte(b,15,77)+buf_set_byte(b,16,65)+buf_set_byte(b,17,82)+buf_set_byte(b,18,89)+buf_set_byte(b,19,32) in
  let _2 = buf_set_byte(b,20,112)+buf_set_byte(b,21,97)+buf_set_byte(b,22,114)+buf_set_byte(b,23,105)+buf_set_byte(b,24,116)+buf_set_byte(b,25,121)+buf_set_byte(b,26,61) in
  27 + ((_0+_1+_2) & 0);

effect(mmap)
fn wr_s_gs_p50(b:int) -> int =
  let _0 = buf_set_byte(b,0,32)+buf_set_byte(b,1,103)+buf_set_byte(b,2,115)+buf_set_byte(b,3,95)+buf_set_byte(b,4,112)+buf_set_byte(b,5,53)+buf_set_byte(b,6,48)+buf_set_byte(b,7,95)+buf_set_byte(b,8,115)+buf_set_byte(b,9,117)+buf_set_byte(b,10,109)+buf_set_byte(b,11,95)+buf_set_byte(b,12,117)+buf_set_byte(b,13,115)+buf_set_byte(b,14,61) in
  15 + (_0 & 0);

effect(mmap)
fn wr_s_py_p50(b:int) -> int =
  let _0 = buf_set_byte(b,0,32)+buf_set_byte(b,1,112)+buf_set_byte(b,2,121)+buf_set_byte(b,3,95)+buf_set_byte(b,4,112)+buf_set_byte(b,5,53)+buf_set_byte(b,6,48)+buf_set_byte(b,7,95)+buf_set_byte(b,8,115)+buf_set_byte(b,9,117)+buf_set_byte(b,10,109)+buf_set_byte(b,11,95)+buf_set_byte(b,12,117)+buf_set_byte(b,13,115)+buf_set_byte(b,14,61) in
  15 + (_0 & 0);

effect(mmap)
fn wr_s_gs_bytes(b:int) -> int =
  let _0 = buf_set_byte(b,0,32)+buf_set_byte(b,1,103)+buf_set_byte(b,2,115)+buf_set_byte(b,3,95)+buf_set_byte(b,4,98)+buf_set_byte(b,5,121)+buf_set_byte(b,6,116)+buf_set_byte(b,7,101)+buf_set_byte(b,8,115)+buf_set_byte(b,9,95)+buf_set_byte(b,10,115)+buf_set_byte(b,11,117)+buf_set_byte(b,12,109)+buf_set_byte(b,13,61) in
  14 + (_0 & 0);

effect(mmap)
fn wr_s_py_bytes(b:int) -> int =
  let _0 = buf_set_byte(b,0,32)+buf_set_byte(b,1,112)+buf_set_byte(b,2,121)+buf_set_byte(b,3,95)+buf_set_byte(b,4,98)+buf_set_byte(b,5,121)+buf_set_byte(b,6,116)+buf_set_byte(b,7,101)+buf_set_byte(b,8,115)+buf_set_byte(b,9,95)+buf_set_byte(b,10,115)+buf_set_byte(b,11,117)+buf_set_byte(b,12,109)+buf_set_byte(b,13,61) in
  14 + (_0 & 0);

effect(mmap)
fn wr_s_gs_rss(b:int) -> int =
  let _0 = buf_set_byte(b,0,32)+buf_set_byte(b,1,103)+buf_set_byte(b,2,115)+buf_set_byte(b,3,95)+buf_set_byte(b,4,109)+buf_set_byte(b,5,97)+buf_set_byte(b,6,120)+buf_set_byte(b,7,95)+buf_set_byte(b,8,114)+buf_set_byte(b,9,115)+buf_set_byte(b,10,115)+buf_set_byte(b,11,95)+buf_set_byte(b,12,107)+buf_set_byte(b,13,98)+buf_set_byte(b,14,61) in
  15 + (_0 & 0);

effect(mmap)
fn wr_s_py_rss(b:int) -> int =
  let _0 = buf_set_byte(b,0,32)+buf_set_byte(b,1,112)+buf_set_byte(b,2,121)+buf_set_byte(b,3,95)+buf_set_byte(b,4,109)+buf_set_byte(b,5,97)+buf_set_byte(b,6,120)+buf_set_byte(b,7,95)+buf_set_byte(b,8,114)+buf_set_byte(b,9,115)+buf_set_byte(b,10,115)+buf_set_byte(b,11,95)+buf_set_byte(b,12,107)+buf_set_byte(b,13,98)+buf_set_byte(b,14,61) in
  15 + (_0 & 0);

effect(mmap)
fn split_tabs_step(box:int, i:int) -> int =
  let done = rd64le(box, 16) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  let cols = rd64le(box, 8) in
  let nc = rd64le(box, 24) in
  let c = buf_byte(p, i) in
  (c == 0 || nc >= 5) ? (let _ = wr64le(box, 16, 1) in box + (_ & 0)) :
  c == 9 ?
    (let _ = buf_set_byte(p, i, 0) + wr64le(cols, nc * 8, p + i + 1) + wr64le(box, 24, nc + 1) in box + (_ & 0)) :
  box;

effect(mmap)
fn split_tabs(box:int, p:int, cols:int) -> int =
  let _0 = wr64le(cols, 0, p) + wr64le(box, 0, p) + wr64le(box, 8, cols) + wr64le(box, 16, 0) + wr64le(box, 24, 1) in
  let _1 = iterate(split_tabs_step, 512, box + (_0 & 0)) in
  rd64le(box + (_1 & 0), 24);

effect(mmap, proc, time, read, write, close, exit_group)
fn gs_iter_step(m:int, it:int) -> int =
  let in_buf = m + 16640 in
  let g_out = m + 16384 in
  let gs_av = m + 18560 in
  let gs_lat = m + 19040 in
  let gs_file = m + 17168 in
  let state = m + 19440 in
  let exp = rd64le(state, 136) in
  let rc = run_child(m, gs_file, gs_av, in_buf, 16, g_out, 256) in
  let ns = rd64le(state, 112) in
  let ol = rd64le(state, 120) in
  let rss = rd64le(state, 128) in
  let _l = wr64le(gs_lat, it * 8, ns / 1000) in
  let _r = rss > rd64le(state, 96) ? wr64le(state, 96, rss) : 0 in
  let _f = (it == 0 && rc == 0 && ol >= 8) ?
    (let got = rd64le(g_out, 0) in wr64le(state, 64, got) + wr64le(state, 80, got == exp ? 1 : 0)) : 0 in
  m + ((_l + _r + _f) & 0);

effect(mmap, proc, time, read, write, close, exit_group)
fn py_iter_step(m:int, it:int) -> int =
  let g_out = m + 16384 in
  let py_exe = m + 18512 in
  let py_av = m + 18600 in
  let py_lat = m + 19080 in
  let state = m + 19440 in
  let box = m + 19616 in
  let exp = rd64le(state, 136) in
  let rc = run_child(m, py_exe, py_av, 0, 0, g_out, 256) in
  let ns = rd64le(state, 112) in
  let ol = rd64le(state, 120) in
  let rss = rd64le(state, 128) in
  let _l = wr64le(py_lat, it * 8, ns / 1000) in
  let _r = rss > rd64le(state, 104) ? wr64le(state, 104, rss) : 0 in
  let _f = (it == 0 && rc == 0 && parse_i64_trim(box, g_out, ol) != 0) ?
    (let raw = rd64le(box, 32) in
     let got = rd64le(box, 24) != 0 ? (0 - raw) : raw in
     wr64le(state, 72, got) + wr64le(state, 88, got == exp ? 1 : 0)) : 0 in
  m + ((_l + _r + _f) & 0);

effect(mmap, openat, fstat, proc, time, read, write, close, exit_group)
fn process_task(m:int, arena_dir:int, elf_dir:int, cols:int) -> int =
  let box = m + 19616 in
  let id = rd64le(cols, 0) in
  let dom = rd64le(cols, 8) in
  let a = parse_u64(box, rd64le(cols, 16)) in
  let b = parse_u64(box, rd64le(cols, 24)) in
  let exp = parse_u64(box, rd64le(cols, 32)) in
  (a < 0 || b < 0 || exp < 0) ? 0 :
  (let lid = c_strlen(box, id) in
   lid + 8 >= 128 ? 0 :
   (let elf_name = m + 18192 in
    let py_name = m + 18320 in
    let gs_file = m + 17168 in
    let py_file = m + 17680 in
    let _e0 = c_copy(box, elf_name, id, lid) in
    let _e1 = buf_set_byte(elf_name, lid, 46)+buf_set_byte(elf_name, lid+1, 101)+buf_set_byte(elf_name, lid+2, 108)+buf_set_byte(elf_name, lid+3, 102)+buf_set_byte(elf_name, lid+4, 0) in
    let _p0 = c_copy(box, py_name, id, lid) in
    let _p1 = buf_set_byte(py_name, lid, 46)+buf_set_byte(py_name, lid+1, 112)+buf_set_byte(py_name, lid+2, 121)+buf_set_byte(py_name, lid+3, 0) in
    let _j1 = path_join(box, gs_file, 512, elf_dir, elf_name) in
    let _j2 = path_join(box, py_file, 512, arena_dir, py_name) in
    let st = m + 18896 in
    let gs_sz = file_size_nf(gs_file, st) in
    let py_sz = file_size_nf(py_file, st) in
    let in_buf = m + 16640 in
    let _i = wr64le(in_buf, 0, a) + wr64le(in_buf, 8, b) in
    let state = m + 19440 in
    let _rs = wr64le(state, 64, -1) + wr64le(state, 72, -1) + wr64le(state, 80, 0) + wr64le(state, 88, 0) + wr64le(state, 96, 0) + wr64le(state, 104, 0) + wr64le(state, 136, exp) in
    let gs_av = m + 18560 in
    let _ga = wr64le(gs_av, 0, gs_file) + wr64le(gs_av, 8, 0) in
    let _rg = iterate(gs_iter_step, 5, m + ((_e0+_e1+_p0+_p1+_j1+_j2+_i+_rs+_ga) & 0)) in
    let tmp = m + 19120 in
    let a_str = m + 18448 in
    let b_str = m + 18480 in
    let _as = u64_to_str(box, a_str, tmp, a) in
    let _bs = u64_to_str(box, b_str, tmp, b) in
    let py_exe = m + 18512 in
    let py_av = m + 18600 in
    let _pa = wr64le(py_av, 0, py_exe) + wr64le(py_av, 8, py_file) + wr64le(py_av, 16, a_str) + wr64le(py_av, 24, b_str) + wr64le(py_av, 32, 0) in
    let _rp = iterate(py_iter_step, 5, m + ((_rg+_as+_bs+_pa) & 0)) in
    let gs_lat = m + 19040 in
    let py_lat = m + 19080 in
    let gs_cold = rd64le(gs_lat, 0) in
    let py_cold = rd64le(py_lat, 0) in
    let _sg = sort5(gs_lat) in
    let _sp = sort5(py_lat) in
    let gs_p50 = rd64le(gs_lat, 16) in
    let gs_p95 = rd64le(gs_lat, 32) in
    let py_p50 = rd64le(py_lat, 16) in
    let py_p95 = rd64le(py_lat, 32) in
    let gs_got = rd64le(state, 64) in
    let py_got = rd64le(state, 72) in
    let gs_ok = rd64le(state, 80) in
    let py_ok = rd64le(state, 88) in
    let gs_rss = rd64le(state, 96) in
    let py_rss = rd64le(state, 104) in
    let pok = (gs_ok != 0 && py_ok != 0 && gs_got == py_got) ? 1 : 0 in
    let _u1 = wr64le(state, 0, rd64le(state, 0) + 1) + wr64le(state, 8, rd64le(state, 8) + pok) + wr64le(state, 16, rd64le(state, 16) + gs_p50) + wr64le(state, 24, rd64le(state, 24) + py_p50) + wr64le(state, 32, rd64le(state, 32) + gs_sz) + wr64le(state, 40, rd64le(state, 40) + py_sz) in
    let _u2 = (gs_rss > rd64le(state, 48) ? wr64le(state, 48, gs_rss) : 0) + (py_rss > rd64le(state, 56) ? wr64le(state, 56, py_rss) : 0) in
    let _w0 = wr_cstr(1, box, id) + wr_ch(1, tmp, 9) + wr_cstr(1, box, dom) + wr_ch(1, tmp, 9) in
    let _w1 = wr_u64(1, box, tmp, exp) + wr_ch(1, tmp, 9) + wr_i64(1, box, tmp, gs_got) + wr_ch(1, tmp, 9) + wr_i64(1, box, tmp, py_got) + wr_ch(1, tmp, 9) + wr_u64(1, box, tmp, pok) + wr_ch(1, tmp, 9) in
    let _w2 = wr_u64(1, box, tmp, gs_sz) + wr_ch(1, tmp, 9) + wr_u64(1, box, tmp, py_sz) + wr_ch(1, tmp, 9) in
    let _w3 = wr_u64(1, box, tmp, gs_cold) + wr_ch(1, tmp, 9) + wr_u64(1, box, tmp, gs_p50) + wr_ch(1, tmp, 9) + wr_u64(1, box, tmp, gs_p95) + wr_ch(1, tmp, 9) + wr_i64(1, box, tmp, gs_rss) + wr_ch(1, tmp, 9) in
    let _w4 = wr_u64(1, box, tmp, py_cold) + wr_ch(1, tmp, 9) + wr_u64(1, box, tmp, py_p50) + wr_ch(1, tmp, 9) + wr_u64(1, box, tmp, py_p95) + wr_ch(1, tmp, 9) + wr_i64(1, box, tmp, py_rss) + wr_ch(1, tmp, 10) in
    (_rp+_sg+_sp+_u1+_u2+_w0+_w1+_w2+_w3+_w4) & 0));

effect(mmap)
fn find_eol_step(box:int, i:int) -> int =
  let done = rd64le(box, 8) in
  done != 0 ? box :
  let p = rd64le(box, 0) in
  let c = buf_byte(p, i) in
  (c == 0 || c == 10) ? (let _ = wr64le(box, 8, 1) + wr64le(box, 16, i) in box + (_ & 0)) : box;

effect(mmap, openat, fstat, proc, time, read, write, close, exit_group)
fn line_step(m:int, it:int) -> int =
  let state = m + 19440 in
  let p = rd64le(state, 144) in
  buf_byte(p, 0) == 0 ? m :
  (let box = m + 19616 in
   let _fe0 = wr64le(box, 0, p) + wr64le(box, 8, 0) + wr64le(box, 16, 0) in
   let _fe1 = iterate(find_eol_step, 512, box + (_fe0 & 0)) in
   let eol_off = rd64le(box + (_fe1 & 0), 16) in
   let has_nl = buf_byte(p, eol_off) == 10 ? 1 : 0 in
   let _t = has_nl != 0 ? buf_set_byte(p, eol_off, 0) : 0 in
   let next_p = p + eol_off + has_nl in
   let _np = wr64le(state, 144, next_p) in
   let c0 = buf_byte(p, 0) in
   let _row = (c0 == 0 || c0 == 35) ? 0 :
     (let cols = m + 19712 in
      let nc = split_tabs(box, p, cols) in
      nc < 5 ? 0 : process_task(m, rd64le(state, 152), rd64le(state, 160), cols)) in
   m + ((_t + _np + _row) & 0));

effect(mmap, openat, fstat, proc, time, read, write, close, exit_group)
fn run_harness(m:int, arena_dir:int, elf_dir:int) -> int =
  let sb = m + 19184 in
  let tmp = m + 19120 in
  let box = m + 19616 in
  let tasks_name = m + 19312 in
  let tasks_path = m + 16656 in
  let _tn = wr_s_tasks_name(tasks_name) in
  let jp = path_join(box, tasks_path, 512, arena_dir, tasks_name) + (_tn & 0) in
  jp == 0 ?
    (let l = wr_s_fail_join(sb) in let _w = fx_write(2, sb, l) in 1 + (_w & 0)) :
  (let tlen = read_file_nf(box, tasks_path, m, 16383) in
   tlen < 0 ?
     (let l = wr_s_fail_miss(sb) in let _w = fx_write(2, sb, l) in 1 + (_w & 0)) :
   (let _pe = wr_s_py_exe(m + 18512) in
    let _ep = wr_s_env_path(m + 18544) in
    let _ev = wr64le(m + 18648, 0, m + 18544) + wr64le(m + 18648, 8, 0) in
    let _h1 = fx_write(1, sb, wr_s_hdr_1(sb)) in
    let _h2 = fx_write(1, sb, wr_s_hdr_2(sb)) in
    let state = m + 19440 in
    let _z = zero_mem(state, 168) in
    let _init = wr64le(state, 144, m) + wr64le(state, 152, arena_dir) + wr64le(state, 160, elf_dir) in
    let _pl = iterate(line_step, 128, m + ((_pe+_ep+_ev+_h1+_h2+_z+_init) & 0)) in
    let total = rd64le(state, 0) in
    let passed = rd64le(state, 8) in
    let _w0 = fx_write(2, sb, wr_s_sum_prefix(sb)) + wr_u64(2, box, tmp, passed) + wr_ch(2, tmp, 47) + wr_u64(2, box, tmp, total) in
    let _w1 = fx_write(2, sb, wr_s_gs_p50(sb)) + wr_u64(2, box, tmp, rd64le(state, 16)) in
    let _w2 = fx_write(2, sb, wr_s_py_p50(sb)) + wr_u64(2, box, tmp, rd64le(state, 24)) in
    let _w3 = fx_write(2, sb, wr_s_gs_bytes(sb)) + wr_u64(2, box, tmp, rd64le(state, 32)) in
    let _w4 = fx_write(2, sb, wr_s_py_bytes(sb)) + wr_u64(2, box, tmp, rd64le(state, 40)) in
    let _w5 = fx_write(2, sb, wr_s_gs_rss(sb)) + wr_i64(2, box, tmp, rd64le(state, 48)) in
    let _w6 = fx_write(2, sb, wr_s_py_rss(sb)) + wr_i64(2, box, tmp, rd64le(state, 56)) + wr_ch(2, tmp, 10) in
    ((total > 0 && passed == total) ? 0 : 1) + ((_pl+_w0+_w1+_w2+_w3+_w4+_w5+_w6) & 0)));

effect(mmap, openat, fstat, proc, time, read, write, close, exit_group)
fn main_selftest(sb:int) -> int =
  let l = wr_s_selftest(sb) in
  let _w = fx_write(1, sb, l) in
  0 + (_w & 0);

effect(mmap, openat, fstat, proc, time, read, write, close, exit_group)
fn main_usage(sb:int) -> int =
  let l = wr_s_usage(sb) in
  let _w = fx_write(2, sb, l) in
  2 + (_w & 0);

effect(mmap, openat, fstat, proc, time, read, write, close, exit_group)
fn main_dispatch(m:int, ac:int, a1:int, a2:int) -> int =
  let sb = m + 19184 in
  let fl = m + 19312 in
  let box = m + 19616 in
  let _f = wr_s_flag_st(fl) in
  let is_st = (ac >= 2 && c_streq(box, a1, fl) != 0) ? 1 : 0 in
  let rc = is_st != 0 ? main_selftest(sb) : (ac < 3 ? main_usage(sb) : run_harness(m, a1, a2)) in
  rc + (_f & 0);

effect(mmap, openat, fstat, proc, time, read, write, close, exit_group)
fn main(x:int) -> int =
  let m = sys_mmap_rw(65536) in
  m <= 0 ? sys_exit(1) :
  (let ac = cli_argc() + (x & 0) in
   let a1 = ac >= 2 ? cli_argv_ptr(1) : 0 in
   let a2 = ac >= 3 ? cli_argv_ptr(2) : 0 in
   sys_exit(main_dispatch(m, ac, a1, a2)));
