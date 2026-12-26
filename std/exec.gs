// std/exec.gs — std/kit Layer 2 subprocess: exec_capture(argv, timeout_ms)
// -> {rc, timed_out, stdout_len, stderr_len, elapsed_ms, out_total, err_total}
// using O_NONBLOCK pipe2 + fork/execve + interleaved wait4/drain + SIGKILL, env={}.
// Preserves trailing up to 64 KiB (65536 B) of stdout and stderr on timeout or overflow,
// and provides structured failure formatting: GS_ERR|E_TIMEOUT|stage=...|elapsed_ms=...|tail_bytes=...
// Pure-GS zero-libc; iterate(fn, n, acc, ctx).

/// [exec] exec tail max bytes. Params: (none). Returns: int (negative/non-zero signals contract error).
fn exec_tail_max_bytes() -> int = 65536;
/// [exec] exec o nonblock. Params: (none). Returns: int (negative/non-zero signals contract error).
fn exec_o_nonblock() -> int = 2048;
/// [exec] exec e timeout rc. Params: (none). Returns: int (negative/non-zero signals contract error).
fn exec_e_timeout_rc() -> int = 0 - 999;

effect(clock_gettime,mmap)
/// [exec] exec now ms. Params: (ts). Returns: int (negative/non-zero signals contract error).
fn exec_now_ms(ts:int) -> int =
  let _r = k_fx_clock_mono(ts) in
  k_get_u64_le(ts, 0) * 1000 + k_get_u64_le(ts, 8) / 1000000 + (_r & 0);

effect(nanosleep,mmap)
/// [exec] exec sleep ms. Params: (ts, ms). Returns: int (negative/non-zero signals contract error).
fn exec_sleep_ms(ts:int, ms:int) -> int =
  let _s = k_put_u64_le(ts, 0, ms / 1000) in
  let _n = k_put_u64_le(ts, 8, (ms % 1000) * 1000000) in
  k_fx_nanosleep(ts + ((_s + _n) & 0), 0);

/// [exec] exec decode status. Params: (st). Returns: int (negative/non-zero signals contract error).
fn exec_decode_status(st:int) -> int =
  (st & 127) == 0 ? ((st >> 8) & 255) : (0 - (st & 127));

// Fast forward byte copy supporting up to 65536 B (safe for left-overlap dst <= src).
effect(mmap)
/// [exec] exec copy q s. Params: (ctx, i, unused). Returns: int (negative/non-zero signals contract error).
fn exec_copy_q_s(ctx:int, i:int, unused:int) -> int =
  let n = k_get_u32_le(ctx, 16) in
  i >= n ? ctx :
  let dst = k_get_u64_le(ctx, 0) in
  let src = k_get_u64_le(ctx, 8) in
  let o = i * 8 in
  let _w = k_put_u64_le(dst, o, k_get_u64_le(src, o)) in
  ctx + (_w & 0);

effect(mmap)
/// [exec] exec copy b s. Params: (ctx, i, unused). Returns: int (negative/non-zero signals contract error).
fn exec_copy_b_s(ctx:int, i:int, unused:int) -> int =
  let n = k_get_u32_le(ctx, 20) in
  i >= n ? ctx :
  let dst = k_get_u64_le(ctx, 0) in
  let src = k_get_u64_le(ctx, 8) in
  let base = k_get_u32_le(ctx, 16) * 8 + i in
  let _w = ksb(dst, base, kb(src, base)) in
  ctx + (_w & 0);

effect(mmap)
/// [exec] exec copy bytes. Params: (dst, src, n, ctx). Returns: int (negative/non-zero signals contract error).
fn exec_copy_bytes(dst:int, src:int, n:int, ctx:int) -> int =
  n <= 0 ? 0 :
  let q = n / 8 in
  let r = n & 7 in
  let _0 = k_put_u64_le(ctx, 0, dst) in
  let _1 = k_put_u64_le(ctx, 8, src) in
  let _2 = k_put_u32_le(ctx, 16, q) in
  let _3 = k_put_u32_le(ctx, 20, r) in
  let c0 = ctx + ((_0 + _1 + _2 + _3) & 0) in
  let c1 = q > 0 ? iterate(exec_copy_q_s, 8192, c0, 0) : c0 in
  let c2 = r > 0 ? iterate(exec_copy_b_s, 8, c1, 0) : c1 in
  n + (c2 & 0);

// Append src[0..n] to sliding tail window dst[0..cap] (cap clamped to <= 65536).
// Returns new preserved length in [0, cap].
effect(mmap)
/// [exec] exec tail append. Params: (dst, cap_in, cur_len, src, n, ctx). Returns: int (negative/non-zero signals contract error).
fn exec_tail_append(dst:int, cap_in:int, cur_len:int, src:int, n:int, ctx:int) -> int =
  let cap = cap_in > 65536 ? 65536 : cap_in in
  n <= 0 || cap <= 0 ? cur_len :
  n >= cap ?
    let _c = exec_copy_bytes(dst, src + (n - cap), cap, ctx) in
    cap + (_c & 0) :
  cur_len + n <= cap ?
    let _c = exec_copy_bytes(dst + cur_len, src, n, ctx) in
    cur_len + n + (_c & 0) :
    let drop = cur_len + n - cap in
    let keep = cap - n in
    let _s = exec_copy_bytes(dst, dst + drop, keep, ctx) in
    let _c = exec_copy_bytes(dst + keep, src, n, ctx + (_s & 0)) in
    cap + (_c & 0);

// Legacy single-stream drain helper kept for compatibility with existing callers.
effect(read,mmap)
/// [exec] exec drain s. Params: (out, i, wrk). Returns: int (negative/non-zero signals contract error).
fn exec_drain_s(out:int, i:int, wrk:int) -> int =
  let _u = k_get_u32_le(wrk, 72) != 0 ? 0 :
    let off = k_get_u32_le(wrk, 64) in
    let cap = k_get_u32_le(wrk, 68) in
    off >= cap ? k_put_u32_le(wrk, 72, 1) :
    let r = k_fx_read(k_get_u32_le(wrk, 76), out + off, cap - off) in
    r <= 0 ? k_put_u32_le(wrk, 72, 1) :
    k_put_u32_le(wrk, 64, off + r) in
  out + (_u & 0);

// Non-blocking drain tick for one stream (is_err: 0=stdout, 1=stderr) into tail window.
// Uses scratch at wrk+168 (u64 ptr, 4096 B) and copy ctx at wrk+176 (24 B).
effect(read,mmap)
/// [exec] exec drain one s. Params: (wrk, i, is_err). Returns: int (negative/non-zero signals contract error).
fn exec_drain_one_s(wrk:int, i:int, is_err:int) -> int =
  let eof_off = is_err == 0 ? 144 : 148 in
  k_get_u32_le(wrk, eof_off) != 0 ? wrk :
  k_get_u32_le(wrk, 72) != 0 ? wrk :
  let fd = is_err == 0 ? k_get_u32_le(wrk, 0) : k_get_u32_le(wrk + 104, 0) in
  let scr = k_get_u64_le(wrk, 168) in
  let r = k_fx_read(fd, scr, 4096) in
  r == 0 ?
    let _e = k_put_u32_le(wrk, eof_off, 1) in
    let _d = k_put_u32_le(wrk, 72, 1 + (_e & 0)) in
    wrk + (_d & 0) :
  r < 0 ?
    let _d = k_put_u32_le(wrk, 72, 1) in
    wrk + (_d & 0) :
    let buf_off = is_err == 0 ? 112 : 120 in
    let cap_off = is_err == 0 ? 128 : 132 in
    let len_off = is_err == 0 ? 136 : 140 in
    let tot_off = is_err == 0 ? 152 : 156 in
    let dst = k_get_u64_le(wrk, buf_off) in
    let cap = k_get_u32_le(wrk, cap_off) in
    let cur = k_get_u32_le(wrk, len_off) in
    let nlen = exec_tail_append(dst, cap, cur, scr, r, wrk + 176) in
    let _l = k_put_u32_le(wrk, len_off, nlen) in
    let _t = k_put_u32_le(wrk, tot_off, k_get_u32_le(wrk, tot_off) + r + (_l & 0)) in
    wrk + (_t & 0);

effect(read,mmap)
/// [exec] exec drain stream. Params: (wrk, is_err, max_reads). Returns: int (negative/non-zero signals contract error).
fn exec_drain_stream(wrk:int, is_err:int, max_reads:int) -> int =
  let _d = k_put_u32_le(wrk, 72, 0) in
  let w0 = wrk + (_d & 0) in
  iterate(exec_drain_one_s, max_reads, w0, is_err);

// Interleaved poll tick: drain stdout/stderr (non-blocking), check wait4(WNOHANG),
// enforce timeout_ms -> SIGKILL + wait4, else sleep 5ms.
effect(proc,read,kill,nanosleep,clock_gettime,mmap)
/// [exec] exec watch s. Params: (wrk, i, unused). Returns: int (negative/non-zero signals contract error).
fn exec_watch_s(wrk:int, i:int, unused:int) -> int =
  k_get_u32_le(wrk, 84) != 0 ? wrk :
  let _ds1 = exec_drain_stream(wrk, 0, 16) in
  let _ds2 = exec_drain_stream(wrk + (_ds1 & 0), 1, 16) in
  let w0 = wrk + (_ds2 & 0) in
  let pid = k_get_u32_le(w0, 80) in
  let w = k_fx_wait4(pid, w0 + 8, 1) in
  w == pid || w < 0 ?
    let _el = k_put_u64_le(w0, 160, exec_now_ms(w0 + 16) - k_get_u64_le(w0, 96)) in
    let _st = k_put_u32_le(w0, 84, 1 + (_el & 0)) in
    w0 + (_st & 0) :
    let elapsed = exec_now_ms(w0 + 16) - k_get_u64_le(w0, 96) in
    let tmo = k_get_u32_le(w0, 88) in
    tmo > 0 && elapsed >= tmo ?
      let _k = k_fx_kill(pid, 9) in
      let _w2 = k_fx_wait4(pid, w0 + 8 + (_k & 0), 0) in
      let _el = k_put_u64_le(w0, 160, exec_now_ms(w0 + 16 + (_w2 & 0)) - k_get_u64_le(w0, 96)) in
      let _st = k_put_u32_le(w0, 84, 2 + (_el & 0)) in
      w0 + (_st & 0) :
      let _sl = exec_sleep_ms(w0 + 16, 5) in
      w0 + (_sl & 0);

effect(proc,read,kill,nanosleep,clock_gettime,mmap)
/// [exec] exec watch outer. Params: (wrk, i, unused). Returns: int (negative/non-zero signals contract error).
fn exec_watch_outer(wrk:int, i:int, unused:int) -> int =
  k_get_u32_le(wrk, 84) != 0 ? wrk :
  iterate(exec_watch_s, 100, wrk, 0);

// Execute prog with argv_ptrs and empty env={}, enforcing timeout_ms.
// Captures trailing up to min(cap, 65536) bytes of stdout and stderr.
// res layout (28 B): [0]=rc, [4]=timed_out, [8]=olen, [12]=elen, [16]=elapsed_ms, [20]=out_total, [24]=err_total.
// wrk layout requires >= 200 B (all callers allocate 256 B).
effect(proc,read,close,kill,nanosleep,clock_gettime,mmap,exit_group)
/// [exec] exec capture. Params: (prog, argv_ptrs, wrk, res, out_buf, out_cap, err_buf, err_cap, timeout_ms). Returns: int (negative/non-zero signals contract error).
fn exec_capture(prog:int, argv_ptrs:int, wrk:int, res:int, out_buf:int, out_cap:int, err_buf:int, err_cap:int, timeout_ms:int) -> int =
  let _e = k_put_u64_le(wrk, 32, 0) in
  let p1 = k_fx_pipe2(wrk + (_e & 0), 2048) in
  let p2 = k_fx_pipe2(wrk + 104 + (p1 & 0), 2048) in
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
    let scr = k_fx_mmap(4096) in
    let _ob = k_put_u64_le(wrk, 112, out_buf) in
    let _eb = k_put_u64_le(wrk, 120, err_buf) in
    let _oc = k_put_u32_le(wrk, 128, out_cap > 65536 ? 65536 : out_cap) in
    let _ec = k_put_u32_le(wrk, 132, err_cap > 65536 ? 65536 : err_cap) in
    let _ol = k_put_u32_le(wrk, 136, 0) in
    let _el = k_put_u32_le(wrk, 140, 0) in
    let _of = k_put_u32_le(wrk, 144, 0) in
    let _ef = k_put_u32_le(wrk, 148, 0) in
    let _ot = k_put_u32_le(wrk, 152, 0) in
    let _et = k_put_u32_le(wrk, 156, 0) in
    let _em = k_put_u64_le(wrk, 160, 0) in
    let _sc = k_put_u64_le(wrk, 168, scr) in
    let _p = k_put_u32_le(wrk, 80, pid) in
    let _d = k_put_u32_le(wrk, 84, 0) in
    let _tm = k_put_u32_le(wrk, 88, timeout_ms) in
    let _t0 = k_put_u64_le(wrk, 96, exec_now_ms(wrk + 16)) in
    let _k = (_cw2+_ob+_eb+_oc+_ec+_ol+_el+_of+_ef+_ot+_et+_em+_sc+_p+_d+_tm+_t0) & 0 in
    let _ws = iterate(exec_watch_outer, 240, wrk + _k, 0) in
    let _do = exec_drain_stream(wrk + (_ws & 0), 0, 64) in
    let _de = exec_drain_stream(wrk + (_do & 0), 1, 64) in
    let _cr1 = k_fx_close(r_out + (_de & 0)) in
    let _cr2 = k_fx_close(r_err + (_cr1 & 0)) in
    let wstat = k_get_u32_le(wrk, 84 + (_cr2 & 0)) in
    let to = wstat == 2 ? 1 : 0 in
    let elapsed_raw = k_get_u64_le(wrk, 160) in
    let elapsed = elapsed_raw > 0 ? elapsed_raw : (exec_now_ms(wrk + 16) - k_get_u64_le(wrk, 96)) in
    let olen = k_get_u32_le(wrk, 136) in
    let elen = k_get_u32_le(wrk, 140) in
    let otot = k_get_u32_le(wrk, 152) in
    let etot = k_get_u32_le(wrk, 156) in
    let rc = to == 1 ? (0 - 999) : exec_decode_status(k_get_u32_le(wrk, 8)) in
    let _r0 = k_put_u32_le(res, 0, rc) in
    let _r1 = k_put_u32_le(res, 4, to) in
    let _r2 = k_put_u32_le(res, 8, olen) in
    let _r3 = k_put_u32_le(res, 12, elen) in
    let _r4 = k_put_u32_le(res, 16, elapsed) in
    let _r5 = k_put_u32_le(res, 20, otot) in
    let _r6 = k_put_u32_le(res, 24, etot) in
    rc + ((_r0+_r1+_r2+_r3+_r4+_r5+_r6) & 0);

// Format structured timeout error:
//   GS_ERR|E_TIMEOUT|stage=<stage>|elapsed_ms=<ms>|tail_bytes=<n>\n
// Returns number of bytes written to out.
effect(mmap)
/// [exec] exec fmt timeout err. Params: (out, stage_ptr, stage_len, elapsed_ms, tail_bytes, scr). Returns: int (negative/non-zero signals contract error).
fn exec_fmt_timeout_err(out:int, stage_ptr:int, stage_len:int, elapsed_ms:int, tail_bytes:int, scr:int) -> int =
  let _p0 = k_p8(out, 0, 71, 83, 95, 69, 82, 82, 124, 69) in  // "GS_ERR|E"
  let _p1 = k_p8(out, 8, 95, 84, 73, 77, 69, 79, 85, 84) in  // "_TIMEOUT"
  let _p2 = k_p8(out, 16, 124, 115, 116, 97, 103, 101, 61, 0) in // "|stage="
  let pos1 = 23 + ((_p0 + _p1 + _p2) & 0) in
  let _ps = k_memcpy(out, pos1, stage_ptr, 0, stage_len) in
  let pos2 = pos1 + stage_len + (_ps & 0) in
  let _p3 = k_p8(out, pos2, 124, 101, 108, 97, 112, 115, 101, 100) in // "|elapsed"
  let _p4 = k_p4(out, pos2 + 8, 95, 109, 115, 61) in // "_ms="
  let pos3 = pos2 + 12 + ((_p3 + _p4) & 0) in
  let pos4 = k_put_i64(out, pos3, elapsed_ms, scr) in
  let _p5 = k_p8(out, pos4, 124, 116, 97, 105, 108, 95, 98, 121) in // "|tail_by"
  let _p6 = k_p4(out, pos4 + 8, 116, 101, 115, 61) in // "tes="
  let pos5 = pos4 + 12 + ((_p5 + _p6) & 0) in
  let pos6 = k_put_i64(out, pos5, tail_bytes, scr) in
  let _nl = ksb(out, pos6, 10) in
  pos6 + 1 + (_nl & 0);

// Write structured timeout line to fd.
effect(write,mmap)
/// [exec] exec emit timeout err. Params: (fd, stage_ptr, stage_len, elapsed_ms, tail_bytes, out, scr). Returns: int (negative/non-zero signals contract error).
fn exec_emit_timeout_err(fd:int, stage_ptr:int, stage_len:int, elapsed_ms:int, tail_bytes:int, out:int, scr:int) -> int =
  let n = exec_fmt_timeout_err(out, stage_ptr, stage_len, elapsed_ms, tail_bytes, scr) in
  k_write_all_fd(fd, out, 0, n, scr);

// If res indicates timeout (res[4] == 1), write structured GS_ERR|E_TIMEOUT line
// plus preserved stderr and stdout tails (up to 64 KiB each) to fd.
// Returns 1 if timeout was reported, 0 otherwise.
effect(write,mmap)
/// [exec] exec report timeout. Params: (fd, stage_ptr, stage_len, res, out_buf, err_buf, hdr_buf, scr). Returns: int (negative/non-zero signals contract error).
fn exec_report_timeout(fd:int, stage_ptr:int, stage_len:int, res:int, out_buf:int, err_buf:int, hdr_buf:int, scr:int) -> int =
  k_get_u32_le(res, 4) != 1 ? 0 :
  let olen = k_get_u32_le(res, 8) in
  let elen = k_get_u32_le(res, 12) in
  let elapsed = k_get_u32_le(res, 16) in
  let _h = exec_emit_timeout_err(fd, stage_ptr, stage_len, elapsed, olen + elen, hdr_buf, scr) in
  let _e = elen > 0 ? k_write_all_fd(fd, err_buf, 0, elen, scr + (_h & 0)) : 0 in
  let _o = olen > 0 ? k_write_all_fd(fd, out_buf, 0, olen, scr + (_e & 0)) : 0 in
  1 + (_o & 0);
