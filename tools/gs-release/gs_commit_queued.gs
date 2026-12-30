/// Pure-GS zero-libc rewrite of /usr/local/bin/gs-commit-queued (Goal #4 Wave 1 candidate #3).
/// Implements CLI flag parsing (--queue-dir, --ttl, --wait-sec, --, -h/--help),
/// atomic flock(LOCK_EX) queue init on .init.lock, pipe-captured enqueue ticket=<N>,
/// deadline-bounded acquire poll loop (50ms nanosleep, rc=75 on timeout),
/// git execve passthrough, and release cleanup. Zero libc, strict W^X, fn params<=6, iterate()<=6.

/// Read one unsigned byte from arena[off].
effect(mmap) fn cq_rd8(b: int, off: int) -> int =
  (buf_u64(b, off & (0 - 8)) >> ((off & 7) * 8)) & 255;

/// Overwrite one byte at arena[off] via masked 8-byte RMW.
effect(mmap) fn cq_wr8(b: int, off: int, val: int) -> int =
  let a = off & (0 - 8) in
  let sh = (off & 7) * 8 in
  let m = (0 - 1) ^ (255 << sh) in
  let cur = buf_u64(b, a) in
  let _p = buf_set_u64(b, a, (cur & m) | ((val & 255) << sh)) in
  b;

/// Write one 64-bit word at arena[off] and return arena base.
effect(mmap) fn cq_put64(b: int, off: int, v: int) -> int =
  let _p = buf_set_u64(b, off, v) in b;

/// Copy one byte of cli_argv(idx) into arena[dst+i], stopping at NUL.
effect(mmap) fn cq_argv_step(b: int, i: int) -> int =
  let idx = buf_u64(b, 0) in
  let dst = buf_u64(b, 8) in
  let done = buf_u64(b, 16) in
  done != 0 ? b :
  (let c = cli_argv_byte(idx, i) in
   c == 0 ?
     (let _w = cq_wr8(b, dst + i, 0) in
      let _d = cq_put64(b, 16, 1) in
      cq_put64(b, 24, i)) :
     (let _w = cq_wr8(b, dst + i, c) in
      cq_put64(b, 24, i + 1)));

/// Copy NUL-terminated cli_argv(idx) into arena[dst..dst+maxn), returning length.
effect(mmap) fn cq_copy_argv(b: int, idx: int, dst: int, maxn: int) -> int =
  let _p0 = cq_put64(b, 0, idx) in
  let _p1 = cq_put64(b, 8, dst) in
  let _p2 = cq_put64(b, 16, 0) in
  let _p3 = cq_put64(b, 24, 0) in
  let _it = iterate(cq_argv_step, maxn, b) in
  let _z = cq_wr8(b, dst + buf_u64(b, 24), 0) in
  buf_u64(b, 24);

/// Copy one byte from arena[src+i] to arena[dst+i].
effect(mmap) fn cq_copy_step(b: int, i: int) -> int =
  let src = buf_u64(b, 32) in
  let dst = buf_u64(b, 40) in
  cq_wr8(b, dst + i, cq_rd8(b, src + i));

/// Copy len bytes from arena[src..src+len) to arena[dst..dst+len).
effect(mmap) fn cq_copy_mem(b: int, src: int, dst: int, n: int) -> int =
  let _p0 = cq_put64(b, 32, src) in
  let _p1 = cq_put64(b, 40, dst) in
  let _it = iterate(cq_copy_step, n, b) in
  b;

/// Measure NUL-terminated string length starting at arena[off], bounded by maxn.
effect(mmap) fn cq_slen_step(b: int, i: int) -> int =
  let off = buf_u64(b, 48) in
  let done = buf_u64(b, 56) in
  done != 0 ? b :
  (cq_rd8(b, off + i) == 0 ?
     (let _d = cq_put64(b, 56, 1) in cq_put64(b, 64, i)) :
     cq_put64(b, 64, i + 1));

/// Return length of NUL-terminated string at arena[off].
effect(mmap) fn cq_slen(b: int, off: int, maxn: int) -> int =
  let _p0 = cq_put64(b, 48, off) in
  let _p1 = cq_put64(b, 56, 0) in
  let _p2 = cq_put64(b, 64, 0) in
  let _it = iterate(cq_slen_step, maxn, b) in
  buf_u64(b, 64);

/// Parse decimal ASCII integer from arena[off..off+n).
effect(mmap) fn cq_atoi_step(b: int, i: int) -> int =
  let off = buf_u64(b, 72) in
  let c = cq_rd8(b, off + i) in
  (c < 48 || c > 57) ? cq_put64(b, 88, 1) :
  (let acc = buf_u64(b, 80) in
   cq_put64(b, 80, acc * 10 + (c - 48)));

/// Parse decimal uint at arena[off], returning -1 if empty or non-digit.
effect(mmap) fn cq_parse_u64(b: int, off: int) -> int =
  let n = cq_slen(b, off, 32) in
  n == 0 ? (0 - 1) :
  (let _p0 = cq_put64(b, 72, off) in
   let _p1 = cq_put64(b, 80, 0) in
   let _p2 = cq_put64(b, 88, 0) in
   let _it = iterate(cq_atoi_step, n, b) in
   buf_u64(b, 88) != 0 ? (0 - 1) : buf_u64(b, 80));

/// Format unsigned integer digit step (reverse buffer at arena[tmp]).
effect(mmap) fn cq_itoa_rev(b: int, i: int) -> int =
  let v = buf_u64(b, 96) in
  let tmp = buf_u64(b, 104) in
  let cnt = buf_u64(b, 112) in
  (v == 0 && cnt > 0) ? b :
  (let d = v % 10 in
   let _w = cq_wr8(b, tmp + cnt, 48 + d) in
   let _nv = cq_put64(b, 96, v / 10) in
   cq_put64(b, 112, cnt + 1));

/// Reverse one byte of formatted digits from arena[tmp] to arena[dst].
effect(mmap) fn cq_itoa_flip(b: int, i: int) -> int =
  let tmp = buf_u64(b, 104) in
  let dst = buf_u64(b, 120) in
  let cnt = buf_u64(b, 112) in
  cq_wr8(b, dst + i, cq_rd8(b, tmp + (cnt - 1 - i)));

/// Format unsigned integer val into NUL-terminated string at arena[dst], returning length.
effect(mmap) fn cq_itoa(b: int, val: int, dst: int) -> int =
  let tmp = 256 in
  let _p0 = cq_put64(b, 96, val) in
  let _p1 = cq_put64(b, 104, tmp) in
  let _p2 = cq_put64(b, 112, 0) in
  let _p3 = cq_put64(b, 120, dst) in
  let _r = iterate(cq_itoa_rev, 20, b) in
  let cnt = buf_u64(b, 112) in
  let _f = iterate(cq_itoa_flip, cnt, b) in
  let _z = cq_wr8(b, dst + cnt, 0) in
  cnt;

/// Concatenate dir (arena[d_off]) + suffix (arena[s_off]) into arena[dst] (NUL-terminated).
effect(mmap) fn cq_join(b: int, d_off: int, s_off: int, dst: int) -> int =
  let dl = cq_slen(b, d_off, 512) in
  let sl = cq_slen(b, s_off, 128) in
  let _c1 = cq_copy_mem(b, d_off, dst, dl) in
  let _c2 = cq_copy_mem(b, s_off, dst + dl, sl) in
  let _z = cq_wr8(b, dst + dl + sl, 0) in
  dl + sl;

/// Write exact literal "/usr/local/bin/gs-commit-queue\0".
effect(mmap) fn cq_str_cqbin(b: int, off: int) -> int =
  let _w0 = cq_put64(b, off + 0, 7165064483209180463) in
  let _w1 = cq_put64(b, off + 8, 7435282908709874785) in
  let _w2 = cq_put64(b, off + 16, 8388356097741892979) in
  let _w3 = cq_put64(b, off + 24, 111554887774509) in
  b;

/// Write exact literal "/usr/bin/git\0".
effect(mmap) fn cq_str_git(b: int, off: int) -> int =
  let _w0 = cq_put64(b, off + 0, 7955998172649846063) in
  let _w1 = cq_put64(b, off + 8, 1953064751) in
  b;

/// Write exact literal "/.init.lock\0".
effect(mmap) fn cq_str_initlock(b: int, off: int) -> int =
  let _w0 = cq_put64(b, off + 0, 7795296001197682223) in
  let _w1 = cq_put64(b, off + 8, 7037807) in
  b;

/// Write exact literal "/state.bin\0".
effect(mmap) fn cq_str_statebin(b: int, off: int) -> int =
  let _w0 = cq_put64(b, off + 0, 7074703615171261231) in
  let _w1 = cq_put64(b, off + 8, 28265) in
  b;

/// Write exact literal "init\0".
effect(mmap) fn cq_str_init(b: int, off: int) -> int =
  cq_put64(b, off, 1953066601);

/// Write exact literal "enqueue\0".
effect(mmap) fn cq_str_enqueue(b: int, off: int) -> int =
  cq_put64(b, off, 28558051270291045);

/// Write exact literal "acquire\0".
effect(mmap) fn cq_str_acquire(b: int, off: int) -> int =
  cq_put64(b, off, 28554769915274081);

/// Write exact literal "release\0".
effect(mmap) fn cq_str_release(b: int, off: int) -> int =
  cq_put64(b, off, 28555834798400882);

/// Write exact usage line to stdout (fd 1) and return 0.
effect(mmap, write) fn cq_emit_usage(b: int) -> int =
  let _w0 = cq_put64(b, 2048 + 0, 7431003592361866069) in
  let _w1 = cq_put64(b, 2048 + 8, 8388356097741892979) in
  let _w2 = cq_put64(b, 2048 + 16, 2334102061772534061) in
  let _w3 = cq_put64(b, 2048 + 24, 7310861125190233435) in
  let _w4 = cq_put64(b, 2048 + 32, 7594260981709628461) in
  let _w5 = cq_put64(b, 2048 + 40, 8371397151759875698) in
  let _w6 = cq_put64(b, 2048 + 48, 4495548398650289268) in
  let _w7 = cq_put64(b, 2048 + 56, 7593481482641547357) in
  let _w8 = cq_put64(b, 2048 + 64, 8303547424240250228) in
  let _w9 = cq_put64(b, 2048 + 72, 3255358300220187493) in
  let _w10 = cq_put64(b, 2048 + 80, 7002380991683371101) in
  let _w11 = cq_put64(b, 2048 + 88, 738078164818028402) in
  let _wr = sys_write(1, b + 2048, 96) in
  0;

/// Write exact missing-args error message to stderr (fd 2) and return 2.
effect(mmap, write) fn cq_emit_missing(b: int) -> int =
  let _w0 = cq_put64(b, 2208 + 0, 7596848471616615271) in
  let _w1 = cq_put64(b, 2208 + 8, 7234317455063068020) in
  let _w2 = cq_put64(b, 2208 + 16, 7956017156253884474) in
  let _w3 = cq_put64(b, 2208 + 24, 8463143809115955303) in
  let _w4 = cq_put64(b, 2208 + 32, 7236828773846311778) in
  let _w5 = cq_put64(b, 2208 + 40, 11490773066031) in
  let _wr = sys_write(2, b + 2208, 46) in
  2;

/// Extract child exit code from Linux wait4 wstatus word.
effect(mmap) fn cq_wexit(st: int) -> int =
  (st >> 8) & 255;

/// Monotonic clock seconds via sys_clock_gettime(CLOCK_MONOTONIC=1).
effect(mmap, clock_gettime) fn cq_now_sec(b: int) -> int =
  let _rc = sys_clock_gettime(1, b + 512) in
  buf_u64(b, 512);

/// Sleep 50ms via sys_nanosleep.
effect(mmap, nanosleep) fn cq_sleep_50ms(b: int) -> int =
  let _s = cq_put64(b, 528, 0) in
  let _n = cq_put64(b, 536, 50000000) in
  sys_nanosleep(b + 528, 0);

/// Spawn binary via sys_fork + sys_execve + sys_wait4; if cap!=0 capture stdout via pipe2 into arena[2560].
effect(proc, mmap, pipe2, fork, dup2, close, execve, read, wait4, exit_group) fn cq_spawn_argv(b: int, bin_off: int, ap_off: int, cap: int) -> int =
  let pfd_off = 600 in
  let _pr = cap != 0 ? sys_pipe2(b + pfd_off, 0) : 0 in
  let rfd = cap != 0 ? (buf_u64(b, pfd_off) & 4294967295) : (0 - 1) in
  let wfd = cap != 0 ? ((buf_u64(b, pfd_off) >> 32) & 4294967295) : (0 - 1) in
  let pid = sys_fork() in
  pid < 0 ? 1 :
  (pid == 0 ?
     (let _d1 = cap != 0 ? sys_dup2(wfd, 1) : 0 in
      let _c1 = cap != 0 ? sys_close(rfd) : 0 in
      let _c2 = cap != 0 ? sys_close(wfd) : 0 in
      let _ex = sys_execve(b + bin_off, b + ap_off, 0) in
      sys_exit(127)) :
     (let _cw = cap != 0 ? sys_close(wfd) : 0 in
      let _nr = cap != 0 ?
        (let n = sys_read(rfd, b + 2560, 127) in
         let _z = cq_wr8(b, 2560 + (n > 0 ? n : 0), 0) in
         let _cr = sys_close(rfd) in
         cq_put64(b, 480, n > 0 ? n : 0)) : b in
      let _zw = cq_put64(b, 544, 0) in
      let _w = sys_wait4(pid, b + 544, 0, 0) in
      cq_wexit(buf_u64(b, 544) & 4294967295)));

/// Parse "ticket=<N>" from arena[2560] and copy N digits into arena[1920].
effect(mmap) fn cq_extract_ticket(b: int) -> int =
  let c0 = cq_rd8(b, 2560) in
  let c1 = cq_rd8(b, 2561) in
  let c6 = cq_rd8(b, 2566) in
  (c0 == 116 && c1 == 105 && c6 == 61) ?
    (let n = cq_slen(b, 2567, 30) in
     let _cp = cq_copy_mem(b, 2567, 1920, n) in
     let _tr = (n > 0 && cq_rd8(b, 1920 + n - 1) == 10) ? cq_wr8(b, 1920 + n - 1, 0) : cq_wr8(b, 1920 + n, 0) in
     0) :
    (let _d = cq_itoa(b, 1, 1920) in 1);

/// Spawn gs-commit-queue with 2 args (sub, queue_dir).
effect(proc, mmap, pipe2, fork, dup2, close, execve, read, wait4, exit_group) fn cq_run_sub1(b: int, sub_off: int, qdir_off: int, cap: int) -> int =
  let ap = 4096 in
  let _p0 = cq_put64(b, ap, b + 1024) in
  let _p1 = cq_put64(b, ap + 8, b + sub_off) in
  let _p2 = cq_put64(b, ap + 16, b + qdir_off) in
  let _p3 = cq_put64(b, ap + 24, 0) in
  cq_spawn_argv(b, 1024, ap, cap);

/// Spawn gs-commit-queue release (sub, qdir, tkt, pid).
effect(proc, mmap, pipe2, fork, dup2, close, execve, read, wait4, exit_group) fn cq_run_release(b: int, qdir_off: int, tkt_off: int, pid_off: int) -> int =
  let ap = 4096 in
  let _p0 = cq_put64(b, ap, b + 1024) in
  let _p1 = cq_put64(b, ap + 8, b + 1120) in
  let _p2 = cq_put64(b, ap + 16, b + qdir_off) in
  let _p3 = cq_put64(b, ap + 24, b + tkt_off) in
  let _p4 = cq_put64(b, ap + 32, b + pid_off) in
  let _p5 = cq_put64(b, ap + 40, 0) in
  cq_spawn_argv(b, 1024, ap, 1);

/// Spawn gs-commit-queue acquire (sub, qdir, tkt, ttl, pid).
effect(proc, mmap, pipe2, fork, dup2, close, execve, read, wait4, exit_group) fn cq_run_acquire(b: int, qdir_off: int, tkt_off: int, ttl_off: int, pid_off: int) -> int =
  let ap = 4096 in
  let _p0 = cq_put64(b, ap, b + 1024) in
  let _p1 = cq_put64(b, ap + 8, b + 1104) in
  let _p2 = cq_put64(b, ap + 16, b + qdir_off) in
  let _p3 = cq_put64(b, ap + 24, b + tkt_off) in
  let _p4 = cq_put64(b, ap + 32, b + ttl_off) in
  let _p5 = cq_put64(b, ap + 40, b + pid_off) in
  let _p6 = cq_put64(b, ap + 48, 0) in
  cq_spawn_argv(b, 1024, ap, 1);

/// Atomically initialize queue_dir/state.bin under flock(LOCK_EX) on .init.lock.
effect(proc, mmap, fs_ro, fs_rw, fstat, pipe2, fork, dup2, close, execve, read, wait4, exit_group) fn cq_ensure_init(b: int, qdir_off: int) -> int =
  let state_off = 5120 in
  let lock_off = 5632 in
  let _s1 = cq_join(b, qdir_off, 1184, state_off) in
  let fd_s = sys_openat(0 - 100, b + state_off, 131072, 0) in
  fd_s >= 0 ?
    (let _c = sys_close(fd_s) in 0) :
    (let _l1 = cq_join(b, qdir_off, 1152, lock_off) in
     let fd_l = sys_openat(0 - 100, b + lock_off, 131138, 384) in
     fd_l < 0 ? 1 :
     (let _fl = sys_flock(fd_l, 2) in
      let fd_s2 = sys_openat(0 - 100, b + state_off, 131072, 0) in
      let rc = fd_s2 >= 0 ? (let _c2 = sys_close(fd_s2) in 0) : cq_run_sub1(b, 1072, qdir_off, 1) in
      let _ul = sys_flock(fd_l, 8) in
      let _cl = sys_close(fd_l) in
      rc));

/// Build git argv pointer table starting at cli_argv index first_idx.
effect(mmap) fn cq_git_argv_step(b: int, i: int) -> int =
  let argc = buf_u64(b, 400) in
  let first = buf_u64(b, 408) in
  let idx = first + i in
  idx >= argc ? b :
  (let dst = 8192 + i * 256 in
   let _cp = cq_copy_argv(b, idx, dst, 255) in
   cq_put64(b, 4096 + (i + 1) * 8, b + dst));

/// Execute /usr/bin/git with remaining CLI args.
effect(proc, mmap, pipe2, fork, dup2, close, execve, read, wait4, exit_group) fn cq_exec_git(b: int, first_idx: int, argc: int) -> int =
  let cnt = argc - first_idx in
  let _p0 = cq_put64(b, 400, argc) in
  let _p1 = cq_put64(b, 408, first_idx) in
  let _a0 = cq_put64(b, 4096, b + 1056) in
  let _it = iterate(cq_git_argv_step, cnt, b) in
  let _az = cq_put64(b, 4096 + (cnt + 1) * 8, 0) in
  cq_spawn_argv(b, 1056, 4096, 0);

/// Parse flag options step: advances pos in arena[416], done in arena[424], mode in arena[432].
effect(mmap) fn cq_parse_step(b: int, i: int) -> int =
  let argc = buf_u64(b, 400) in
  let pos = buf_u64(b, 416) in
  let done = buf_u64(b, 424) in
  (done != 0 || pos >= argc) ? b :
  (let _cp = cq_copy_argv(b, pos, 6144, 255) in
   let c0 = cq_rd8(b, 6144) in
   let c1 = cq_rd8(b, 6145) in
   let c2 = cq_rd8(b, 6146) in
   (c0 == 45 && c1 == 104 && c2 == 0) ?
     (let _m = cq_put64(b, 432, 1) in cq_put64(b, 424, 1)) :
   ((c0 == 45 && c1 == 45 && c2 == 0) ?
      (let _p = cq_put64(b, 416, pos + 1) in cq_put64(b, 424, 1)) :
    ((c0 == 45 && c1 == 45 && c2 == 104) ?
       (let _m = cq_put64(b, 432, 1) in cq_put64(b, 424, 1)) :
     ((c0 == 45 && c1 == 45 && c2 == 113 && (pos + 1 < argc)) ?
        (let _q = cq_copy_argv(b, pos + 1, 1280, 511) in
         let _hq = cq_put64(b, 440, 1) in
         cq_put64(b, 416, pos + 2)) :
      ((c0 == 45 && c1 == 45 && c2 == 116 && (pos + 1 < argc)) ?
         (let _t = cq_copy_argv(b, pos + 1, 1792, 31) in
          let tv = cq_parse_u64(b, 1792) in
          let _st = tv > 0 ? cq_put64(b, 448, tv) : b in
          cq_put64(b, 416, pos + 2)) :
       ((c0 == 45 && c1 == 45 && c2 == 119 && (pos + 1 < argc)) ?
          (let _w = cq_copy_argv(b, pos + 1, 1856, 31) in
           let wv = cq_parse_u64(b, 1856) in
           let _sw = wv >= 0 ? cq_put64(b, 456, wv) : b in
           cq_put64(b, 416, pos + 2)) :
        cq_put64(b, 424, 1)))))));

/// Poll acquire loop step until acquired (state=1), timeout (state=2), or error (state=3).
effect(proc, mmap, pipe2, fork, dup2, close, execve, read, wait4, clock_gettime, nanosleep, exit_group) fn cq_wait_step(b: int, i: int) -> int =
  let st = buf_u64(b, 472) in
  st != 0 ? b :
  (let rc = cq_run_acquire(b, 1280, 1920, 1792, 1984) in
   rc == 0 ? cq_put64(b, 472, 1) :
   (rc != 2 ? cq_put64(b, 472, 3) :
    (cq_now_sec(b) >= buf_u64(b, 464) ? cq_put64(b, 472, 2) :
     (let _sl = cq_sleep_50ms(b) in b))));

/// Seed static command/path strings into arena[1024..1200).
effect(mmap) fn cq_seed_strings(b: int) -> int =
  let _s0 = cq_str_cqbin(b, 1024) in
  let _s1 = cq_str_git(b, 1056) in
  let _s2 = cq_str_init(b, 1072) in
  let _s3 = cq_str_enqueue(b, 1088) in
  let _s4 = cq_str_acquire(b, 1104) in
  let _s5 = cq_str_release(b, 1120) in
  let _s6 = cq_str_initlock(b, 1152) in
  cq_str_statebin(b, 1184);

/// Execute enqueue -> acquire poll -> git -> release sequence.
effect(proc, mmap, pipe2, fork, dup2, close, execve, read, wait4, clock_gettime, nanosleep, exit_group) fn cq_run_queued(b: int, first: int, argc: int) -> int =
  let enq_rc = cq_run_sub1(b, 1088, 1280, 1) in
  enq_rc != 0 ? 1 :
  (let _et = cq_extract_ticket(b) in
   let _wt = iterate(cq_wait_step, 200, b) in
   let ws = buf_u64(b, 472) in
   ws == 2 ? 75 :
   (ws == 3 ? 1 :
    (ws != 1 ? 75 :
     (let rc_g = cq_exec_git(b, first, argc) in
      let _rel = cq_run_release(b, 1280, 1920, 1984) in
      rc_g))));

/// Main entrypoint: parse CLI flags, init queue under flock, run acquire->git->release, return exit code.
effect(proc, mmap, fs_ro, fs_rw, fstat, pipe2, fork, dup2, close, execve, read, write, wait4, clock_gettime, nanosleep, exit_group) fn main() -> int =
  let b = sys_mmap_rw(131072) in
  let _sd = cq_seed_strings(b) in
  let argc = cli_argc() in
  let _ac = cq_put64(b, 400, argc) in
  let _p1 = cq_put64(b, 416, 1) in
  let _p2 = cq_put64(b, 424, 0) in
  let _p3 = cq_put64(b, 432, 0) in
  let _p4 = cq_put64(b, 440, 0) in
  let _p5 = cq_put64(b, 448, 60) in
  let _p6 = cq_put64(b, 456, 120) in
  let _tl = cq_itoa(b, 60, 1792) in
  let _ps = iterate(cq_parse_step, 16, b) in
  buf_u64(b, 432) == 1 ? cq_emit_usage(b) :
  (let first = buf_u64(b, 416) in
   first >= argc ? cq_emit_missing(b) :
   (let _ir = buf_u64(b, 440) == 1 ? cq_ensure_init(b, 1280) : 0 in
    _ir != 0 ? 1 :
    (let mypid = sys_getpid() in
     let _pl = cq_itoa(b, mypid, 1984) in
     let _tl2 = cq_itoa(b, buf_u64(b, 448), 1792) in
     let _dl = cq_put64(b, 464, cq_now_sec(b) + buf_u64(b, 456)) in
     let _ws = cq_put64(b, 472, 0) in
     buf_u64(b, 440) == 1 ? cq_run_queued(b, first, argc) : cq_exec_git(b, first, argc))));
