// std/exec.gs — std/kit Layer 2 subprocess: exec_capture(argv, timeout_ms)
// -> {rc, timed_out, stdout_len, stderr_len} using pipe2 + fork/execve + poll + SIGKILL, env={}.
// Pure-GS zero-libc; iterate(fn, n, acc, ctx).

effect(clock_gettime,mmap)
fn exec_now_ms(ts:int) -> int =
  let _r = k_fx_clock_mono(ts) in
  k_get_u64_le(ts, 0) * 1000 + k_get_u64_le(ts, 8) / 1000000 + (_r & 0);

effect(nanosleep,mmap)
fn exec_sleep_ms(ts:int, ms:int) -> int =
  let _s = k_put_u64_le(ts, 0, ms / 1000) in
  let _n = k_put_u64_le(ts, 8, (ms % 1000) * 1000000) in
  k_fx_nanosleep(ts + ((_s + _n) & 0), 0);

fn exec_decode_status(st:int) -> int =
  (st & 127) == 0 ? ((st >> 8) & 255) : (0 - (st & 127));

effect(read,mmap)
fn exec_drain_s(out:int, i:int, wrk:int) -> int =
  let _u = k_get_u32_le(wrk, 72) != 0 ? 0 :
    let off = k_get_u32_le(wrk, 64) in
    let cap = k_get_u32_le(wrk, 68) in
    off >= cap ? k_put_u32_le(wrk, 72, 1) :
    let r = k_fx_read(k_get_u32_le(wrk, 76), out + off, cap - off) in
    r <= 0 ? k_put_u32_le(wrk, 72, 1) :
    k_put_u32_le(wrk, 64, off + r) in
  out + (_u & 0);

effect(proc,kill,nanosleep,clock_gettime,mmap)
fn exec_watch_s(wrk:int, i:int, unused:int) -> int =
  let _u = k_get_u32_le(wrk, 84) != 0 ? 0 :
    let pid = k_get_u32_le(wrk, 80) in
    let w = k_fx_wait4(pid, wrk + 8, 1) in
    w == pid || w < 0 ? k_put_u32_le(wrk, 84, 1) :
    let elapsed = exec_now_ms(wrk + 16) - k_get_u64_le(wrk, 96) in
    let tmo = k_get_u32_le(wrk, 88) in
    tmo > 0 && elapsed >= tmo ?
      let _k = k_fx_kill(pid, 9) in
      let _w2 = k_fx_wait4(pid, wrk + 8 + (_k & 0), 0) in
      k_put_u32_le(wrk, 84, 2 + (_w2 & 0)) :
      exec_sleep_ms(wrk + 16, 5) in
  wrk + (_u & 0);

effect(proc,read,close,kill,nanosleep,clock_gettime,mmap,exit_group)
fn exec_capture(prog:int, argv_ptrs:int, wrk:int, res:int, out_buf:int, out_cap:int, err_buf:int, err_cap:int, timeout_ms:int) -> int =
  let _e = k_put_u64_le(wrk, 32, 0) in
  let p1 = k_fx_pipe2(wrk + (_e & 0), 0) in
  let p2 = k_fx_pipe2(wrk + 104 + (p1 & 0), 0) in
  p1 != 0 || p2 != 0 ? (0 - 1) :
  let r_out = k_get_u32_le(wrk, 0) in
  let w_out = k_get_u32_le(wrk, 4) in
  let r_err = k_get_u32_le(wrk + 104, 0) in
  let w_err = k_get_u32_le(wrk + 104, 4) in
  let pid = k_fx_fork() in
  pid < 0 ? (0 - 2) :
  pid == 0 ?
    let _d1 = k_fx_dup2(w_out, 1) in
    let _d2 = k_fx_dup2(w_err, 2) in
    let _c1 = k_fx_close(r_out) in
    let _c2 = k_fx_close(w_out) in
    let _c3 = k_fx_close(r_err) in
    let _c4 = k_fx_close(w_err) in
    let _ex = k_fx_execve(prog, argv_ptrs, wrk + 32 + ((_d1+_d2+_c1+_c2+_c3+_c4) & 0)) in
    k_fx_exit(127 + (_ex & 0)) :
    let _cw1 = k_fx_close(w_out) in
    let _cw2 = k_fx_close(w_err + (_cw1 & 0)) in
    let _p = k_put_u32_le(wrk, 80, pid) in
    let _d = k_put_u32_le(wrk, 84, 0) in
    let _tm = k_put_u32_le(wrk, 88, timeout_ms) in
    let _t0 = k_put_u64_le(wrk, 96, exec_now_ms(wrk + 16)) in
    let _ws = iterate(exec_watch_s, 1000, wrk + ((_cw2+_p+_d+_tm+_t0) & 0), 0) in
    let _o0 = k_put_u32_le(wrk, 64, 0) in
    let _o1 = k_put_u32_le(wrk, 68, out_cap) in
    let _o2 = k_put_u32_le(wrk, 72, 0) in
    let _o3 = k_put_u32_le(wrk, 76, r_out) in
    let _do = iterate(exec_drain_s, 32, out_buf, wrk + ((_ws+_o0+_o1+_o2+_o3) & 0)) in
    let olen = k_get_u32_le(wrk, 64 + (_do & 0)) in
    let _cr1 = k_fx_close(r_out) in
    let _e0 = k_put_u32_le(wrk, 64, 0) in
    let _e1 = k_put_u32_le(wrk, 68, err_cap) in
    let _e2 = k_put_u32_le(wrk, 72, 0) in
    let _e3 = k_put_u32_le(wrk, 76, r_err) in
    let _de = iterate(exec_drain_s, 32, err_buf, wrk + ((_cr1+_e0+_e1+_e2+_e3) & 0)) in
    let elen = k_get_u32_le(wrk, 64 + (_de & 0)) in
    let _cr2 = k_fx_close(r_err) in
    let to = k_get_u32_le(wrk, 84 + (_cr2 & 0)) == 2 ? 1 : 0 in
    let rc = to == 1 ? (0 - 999) : exec_decode_status(k_get_u32_le(wrk, 8)) in
    let _r0 = k_put_u32_le(res, 0, rc) in
    let _r1 = k_put_u32_le(res, 4, to) in
    let _r2 = k_put_u32_le(res, 8, olen) in
    let _r3 = k_put_u32_le(res, 12, elen) in
    rc + ((_r0+_r1+_r2+_r3) & 0);
