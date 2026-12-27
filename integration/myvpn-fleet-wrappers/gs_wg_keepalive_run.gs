// MYVPN-FLEET-WRAPPERS-B2-ZERO-LIBC-CUTOVER (salts=135401..135420)
// Pure-GS zero-libc pipeline runner replacing bash -eo pipefail in
// de3:gs-wg-keepalive-check.service:
//   /usr/bin/wg show all dump | /usr/local/libexec/gs/gs_wg_keepalive_check.elf --stdin
// Verifies both binaries via O_RDONLY|O_NOFOLLOW + fstat(S_ISREG && exec_bit) before fork.
// Exit: pipefail (rc1 != 0 ? rc1 : rc2), 1=selftest fail, 2=arg/open/stat/exec error.

/// Return salt value.
fn fw_wg_keepalive_run_salt() -> int = 135401;

/// Open ro nf and return fd or negative errno.
effect(openat) fn wkr_open_ro_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
/// Perform fstat (effect: fstat).
effect(fstat)  fn wkr_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
/// Perform read (effect: read).
effect(read)   fn wkr_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
/// Perform write (effect: write).
effect(write)  fn wkr_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
/// Perform close (effect: close).
effect(close)  fn wkr_close(fd:int) -> int = sys_close(fd);
/// Perform mmap rw (effect: mmap).
effect(mmap)   fn wkr_mmap_rw(n:int) -> int = sys_mmap_rw(n);
/// Perform pipe2 (effect: proc).
effect(proc)   fn wkr_pipe2(pfds:int) -> int = sys_pipe2(pfds, 0);
/// Perform fork (effect: proc).
effect(proc)   fn wkr_fork() -> int = sys_fork();
/// Perform dup2 (effect: proc).
effect(proc)   fn wkr_dup2(o:int, n:int) -> int = sys_dup2(o, n);
/// Perform execve (effect: proc).
effect(proc)   fn wkr_execve(p:int, av:int, ep:int) -> int = sys_execve(p, av, ep);
/// Perform wait4 (effect: proc).
effect(proc)   fn wkr_wait4(pid:int, st:int) -> int = sys_wait4(pid, st, 0, 0);
/// Perform exit (effect: proc).
effect(proc)   fn wkr_exit(rc:int) -> int = sys_exit(rc);

/// Read unsigned byte from buffer at the given offset.
effect(mmap) fn wkr_ub(p:int, i:int) -> int = buf_byte(p, i) & 255;
/// Write low 8 bits of value v to buffer at the given offset.
effect(mmap) fn wkr_sb(p:int, i:int, b:int) -> int = let _w = buf_set_byte(p, i, b & 255) in (_w & 0);
/// Read little-endian 64-bit integer from buffer at the given offset.
effect(mmap) fn wkr_r64(p:int, o:int) -> int = buf_u64(p, o);
/// Perform u32 (effect: mmap).
effect(mmap) fn wkr_u32(p:int, o:int) -> int =
  wkr_ub(p, o) | (wkr_ub(p, o + 1) << 8) | (wkr_ub(p, o + 2) << 16) | (wkr_ub(p, o + 3) << 24);
/// Perform i32 (effect: mmap).
effect(mmap) fn wkr_i32(p:int, o:int) -> int =
  let v = wkr_u32(p, o) in v >= 2147483648 ? v - 4294967296 : v;
/// Write little-endian 64-bit integer v to buffer at the given offset.
effect(mmap) fn wkr_w64(p:int, o:int, v:int) -> int = let _w = buf_set_u64(p, o, v) in (_w & 0);

/// Perform s wg bin (effect: mmap).
effect(mmap) fn s_wg_bin(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7955998172649846063) in let _s1 = buf_set_u64(p, 8, 6780719) in 11;

/// Perform s wg a0 (effect: mmap).
effect(mmap) fn s_wg_a0(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 26487) in 2;

/// Perform s wg a1 (effect: mmap).
effect(mmap) fn s_wg_a1(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 2003789939) in 4;

/// Perform s wg a2 (effect: mmap).
effect(mmap) fn s_wg_a2(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 7105633) in 3;

/// Perform s wg a3 (effect: mmap).
effect(mmap) fn s_wg_a3(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 1886221668) in 4;

/// Perform s chk bin (effect: mmap).
effect(mmap) fn s_chk_bin(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7165064483209180463) in let _w1 = buf_set_u64(p, 8, 8675448462125263969) in let _w2 = buf_set_u64(p, 16, 8315667409661813605) in let _w3 = buf_set_u64(p, 24, 8098991016732227423) in let _w4 = buf_set_u64(p, 32, 7521960692021816417) in let _w5 = buf_set_u64(p, 40, 28829629450773349) in 47;

/// Perform s chk a0 (effect: mmap).
effect(mmap) fn s_chk_a0(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7308039718327776103) in let _w1 = buf_set_u64(p, 8, 6874030601412898917) in let _w2 = buf_set_u64(p, 16, 7810700167507961955) in let _s3 = buf_set_u64(p, 24, 102) in 25;

/// Perform s chk a1 (effect: mmap).
effect(mmap) fn s_chk_a1(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 31078127609523501) in 7;

/// Perform s selftest (effect: mmap).
effect(mmap) fn s_selftest(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7310580710873705773) in let _s1 = buf_set_u64(p, 8, 29811) in 10;

/// Perform s missing (effect: mmap).
effect(mmap) fn s_missing(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8316310563956157999) in let _w1 = buf_set_u64(p, 8, 6877954509439395188) in let _w2 = buf_set_u64(p, 16, 7021223305338120055) in let _w3 = buf_set_u64(p, 24, 7959393670496938348) in let _w4 = buf_set_u64(p, 32, 7453010377923194207) in let _s5 = wkr_sb(p, 40, 0) in 40;

/// Perform say pass (effect: write).
effect(write) fn say_pass(fd:int) -> int =
  let b = wkr_mmap_rw(64) in
  let _w0 = buf_set_u64(b, 0, 4993189371883508551) in let _w1 = buf_set_u64(b, 8, 6864988079808139333) in let _w2 = buf_set_u64(b, 16, 5065499905268536658) in let _w3 = buf_set_u64(b, 24, 5999164402972181844) in let _s4 = buf_set_u64(b, 32, 11227836588115) in   wkr_write(fd, b, 38);

/// Perform say fail (effect: write).
effect(write) fn say_fail(fd:int) -> int =
  let b = wkr_mmap_rw(64) in
  let _w0 = buf_set_u64(b, 0, 4993189371883508551) in let _w1 = buf_set_u64(b, 8, 6864988079808139333) in let _w2 = buf_set_u64(b, 16, 5065499905268536658) in let _w3 = buf_set_u64(b, 24, 5278577467476624724) in let _s4 = buf_set_u64(b, 32, 2636) in   wkr_write(fd, b, 34);

/// Perform say usage (effect: write).
effect(write) fn say_usage(fd:int) -> int =
  let b = wkr_mmap_rw(64) in
  let _w0 = buf_set_u64(b, 0, 7431003592361866101) in let _w1 = buf_set_u64(b, 8, 7306364027980439411) in let _w2 = buf_set_u64(b, 16, 8241417402360553840) in let _w3 = buf_set_u64(b, 24, 6566360872446226037) in let _w4 = buf_set_u64(b, 32, 7310580710873705773) in let _s5 = buf_set_u64(b, 40, 173896819) in   wkr_write(fd, b, 44);

/// Perform say err bin (effect: write).
effect(write) fn say_err_bin(fd:int) -> int =
  let b = wkr_mmap_rw(64) in
  let _w0 = buf_set_u64(b, 0, 8316298172101186117) in let _w1 = buf_set_u64(b, 8, 7957700216464763251) in let _w2 = buf_set_u64(b, 16, 8751390604861662509) in let _w3 = buf_set_u64(b, 24, 7593667567486069869) in let _s4 = buf_set_u64(b, 32, 44987212142) in   wkr_write(fd, b, 37);

/// Perform say err pipe (effect: write).
effect(write) fn say_err_pipe(fd:int) -> int =
  let b = wkr_mmap_rw(64) in
  let _w0 = buf_set_u64(b, 0, 8100128688522285637) in let _w1 = buf_set_u64(b, 8, 7308332162361602661) in let _s2 = buf_set_u64(b, 16, 2660) in   wkr_write(fd, b, 18);

/// Perform say err fork (effect: write).
effect(write) fn say_err_fork(fd:int) -> int =
  let b = wkr_mmap_rw(64) in
  let _w0 = buf_set_u64(b, 0, 8245921731342127685) in let _w1 = buf_set_u64(b, 8, 7234307576302018667) in let _s2 = wkr_sb(b, 16, 10) in   wkr_write(fd, b, 17);

/// Extract exit code or signal status (128+sig) from wait4 status word.
fn wkr_exit_from_status(st:int) -> int =
  let sig = st & 127 in
  sig == 0 ? ((st >> 8) & 255) : (128 + sig);

/// Combine two pipeline exit codes using pipefail precedence.
fn wkr_pipefail_rc(rc1:int, rc2:int) -> int =
  rc1 != 0 ? rc1 : rc2;

/// Iterative step helper for streq.
effect(mmap) fn wkr_streq_step(ctx:int, i:int) -> int =
  wkr_r64(ctx, 16) != 0 ? ctx :
  (wkr_ub(wkr_r64(ctx, 0), i) != wkr_ub(wkr_r64(ctx, 8), i) ?
     (let _1 = wkr_w64(ctx, 16, 1) in ctx + (_1 & 0)) :
     (wkr_ub(wkr_r64(ctx, 0), i) == 0 ?
        (let _2 = wkr_w64(ctx, 16, 2) in ctx + (_2 & 0)) : ctx));

/// Return 1 if both null-terminated C strings match, else 0.
effect(mmap) fn wkr_streq(a:int, b:int, maxn:int) -> int =
  let ctx = wkr_mmap_rw(32) in
  let _0 = wkr_w64(ctx, 0, a) in
  let _1 = wkr_w64(ctx, 8, b) in
  let _2 = buf_set_u64(ctx, 16, 0) in
  let c1 = iterate(wkr_streq_step, maxn, ctx + ((_0 + _1 + _2) & 0)) in
  wkr_r64(c1, 16) == 2 ? 1 : 0;

// Verify regular executable file without following symlinks
/// Check exec and return pass/fail status.
effect(openat, fstat, close, mmap) fn wkr_check_exec(path:int) -> int =
  let fd = wkr_open_ro_nf(path) in
  fd < 0 ? 0 :
  (let st = wkr_mmap_rw(256) in
   let r = wkr_fstat(fd, st) in
   let _c = wkr_close(fd) in
   r != 0 ? 0 :
   (let mode = wkr_u32(st, 24) in
    ((mode & 61440) == 32768) && ((mode & 73) != 0) ? 1 : 0));

// Run child 1: /usr/bin/wg show all dump -> stdout = wfd
/// Perform child wg (effect: proc, close, mmap).
effect(proc, close, mmap) fn wkr_child_wg(rfd:int, wfd:int) -> int =
  let _c1 = wkr_close(rfd) in
  let _d1 = wkr_dup2(wfd, 1) in
  let _c2 = wfd != 1 ? wkr_close(wfd) : 0 in
  let bin = wkr_mmap_rw(64) in
  let _b = s_wg_bin(bin) in
  let a0 = wkr_mmap_rw(32) in let _0 = s_wg_a0(a0) in
  let a1 = wkr_mmap_rw(32) in let _1 = s_wg_a1(a1) in
  let a2 = wkr_mmap_rw(32) in let _2 = s_wg_a2(a2) in
  let a3 = wkr_mmap_rw(32) in let _3 = s_wg_a3(a3) in
  let argv = wkr_mmap_rw(64) in
  let _v0 = wkr_w64(argv, 0, a0) in
  let _v1 = wkr_w64(argv, 8, a1) in
  let _v2 = wkr_w64(argv, 16, a2) in
  let _v3 = wkr_w64(argv, 24, a3) in
  let _v4 = buf_set_u64(argv, 32, 0) in
  let envp = wkr_mmap_rw(16) in
  let _e0 = buf_set_u64(envp, 0, 0) in
  let _ex = wkr_execve(bin, argv, envp) in
  wkr_exit(127);

// Run child 2: gs_wg_keepalive_check.elf --stdin <- stdin = rfd
/// Perform child chk (effect: proc, close, mmap).
effect(proc, close, mmap) fn wkr_child_chk(rfd:int, wfd:int) -> int =
  let _c1 = wkr_close(wfd) in
  let _d0 = wkr_dup2(rfd, 0) in
  let _c2 = rfd != 0 ? wkr_close(rfd) : 0 in
  let bin = wkr_mmap_rw(96) in
  let _b = s_chk_bin(bin) in
  let a0 = wkr_mmap_rw(64) in let _0 = s_chk_a0(a0) in
  let a1 = wkr_mmap_rw(32) in let _1 = s_chk_a1(a1) in
  let argv = wkr_mmap_rw(48) in
  let _v0 = wkr_w64(argv, 0, a0) in
  let _v1 = wkr_w64(argv, 8, a1) in
  let _v2 = buf_set_u64(argv, 16, 0) in
  let envp = wkr_mmap_rw(16) in
  let _e0 = buf_set_u64(envp, 0, 0) in
  let _ex = wkr_execve(bin, argv, envp) in
  wkr_exit(127);

/// Run pipeline and return status code.
effect(openat, fstat, proc, read, write, close, mmap) fn wkr_run_pipeline() -> int =
  let wg_p = wkr_mmap_rw(64) in let _wb = s_wg_bin(wg_p) in
  let chk_p = wkr_mmap_rw(96) in let _cb = s_chk_bin(chk_p) in
  (wkr_check_exec(wg_p) == 0 || wkr_check_exec(chk_p) == 0) ? (let _ = say_err_bin(2) in 2) :
  (let pfds = wkr_mmap_rw(16) in
   let pr = wkr_pipe2(pfds) in
   pr != 0 ? (let _ = say_err_pipe(2) in 2) :
   (let rfd = wkr_i32(pfds, 0) in
    let wfd = wkr_i32(pfds, 4) in
    let p1 = wkr_fork() in
    p1 < 0 ? (let _c1 = wkr_close(rfd) in let _c2 = wkr_close(wfd) in let _ = say_err_fork(2) in 2) :
    p1 == 0 ? wkr_child_wg(rfd, wfd) :
    (let p2 = wkr_fork() in
     p2 < 0 ?
       (let _c1 = wkr_close(rfd) in let _c2 = wkr_close(wfd) in
        let st1 = wkr_mmap_rw(16) in let _w1 = wkr_wait4(p1, st1) in
        let _ = say_err_fork(2) in 2) :
     p2 == 0 ? wkr_child_chk(rfd, wfd) :
     (let _c1 = wkr_close(rfd) in
      let _c2 = wkr_close(wfd) in
      let st1 = wkr_mmap_rw(16) in
      let st2 = wkr_mmap_rw(16) in
      let _w1 = wkr_wait4(p1, st1) in
      let _w2 = wkr_wait4(p2, st2) in
      let rc1 = wkr_exit_from_status(wkr_i32(st1, 0)) in
      let rc2 = wkr_exit_from_status(wkr_i32(st2, 0)) in
      wkr_pipefail_rc(rc1, rc2)))));

/// Perform selftest (effect: openat, fstat, proc, read, write, close, mmap).
effect(openat, fstat, proc, read, write, close, mmap) fn wkr_selftest() -> int =
  let t1 = wkr_exit_from_status(0) == 0 ? 1 : 0 in
  let t2 = wkr_exit_from_status(1280) == 5 ? 1 : 0 in
  let t3 = wkr_exit_from_status(9) == 137 ? 1 : 0 in
  let t4 = (wkr_pipefail_rc(0, 0) == 0 && wkr_pipefail_rc(2, 0) == 2 && wkr_pipefail_rc(0, 3) == 3) ? 1 : 0 in
  let mp = wkr_mmap_rw(64) in let _m = s_missing(mp) in
  let t5 = wkr_check_exec(mp) == 0 ? 1 : 0 in
  let pf = wkr_mmap_rw(16) in
  let pr = wkr_pipe2(pf) in
  let t6 = pr != 0 ? 0 :
    (let rf = wkr_i32(pf, 0) in
     let wf = wkr_i32(pf, 4) in
     let ob = wkr_mmap_rw(16) in let _o0 = buf_set_u64(ob, 0, 19279) in
     let ib = wkr_mmap_rw(16) in
     let wn = wkr_write(wf, ob, 2) in
     let rn = wkr_read(rf, ib, 2) in
     let _c1 = wkr_close(wf) in
     let _c2 = wkr_close(rf) in
     (wn == 2 && rn == 2 && wkr_ub(ib, 0) == 79 && wkr_ub(ib, 1) == 75) ? 1 : 0) in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 in
  ok == 6 ? (let _ = say_pass(1) in 0) : (let _ = say_fail(2) in 1);


// ==== --warp-proxy-egress (pure-GS zero-libc port of fleet-warp-proxy-egress.sh) ====
/// Open wr nf and return fd or negative errno.
effect(openat)        fn wpe_open_wr_nf(p:int, m:int) -> int = sys_openat(0 - 100, p, 131649, m);
/// Perform fchmod (effect: fs_rw).
effect(fs_rw)         fn wpe_fchmod(fd:int, m:int) -> int = sys_fchmod(fd, m);
/// Perform socket tcp nb (effect: net_tcp).
effect(net_tcp)       fn wpe_socket_tcp_nb() -> int = sys_socket(2, 2049, 0);
/// Perform connect (effect: net_tcp).
effect(net_tcp)       fn wpe_connect(fd:int, sa:int, n:int) -> int = sys_connect(fd, sa, n);
/// Perform poll (effect: poll).
effect(poll)          fn wpe_poll(fds:int, nfds:int, ms:int) -> int = sys_poll(fds, nfds, ms);
/// Perform nanosleep (effect: nanosleep).
effect(nanosleep)     fn wpe_nanosleep(req:int) -> int = sys_nanosleep(req, 0);
/// Perform clock rt (effect: clock_gettime).
effect(clock_gettime) fn wpe_clock_rt(ts:int) -> int = sys_clock_gettime(0, ts);
/// Perform getpid (effect: proc).
effect(proc)          fn wpe_getpid() -> int = sys_getpid();
/// Perform mkdir (effect: mkdirat).
effect(mkdirat)       fn wpe_mkdir(p:int, m:int) -> int = sys_mkdirat(0 - 100, p, m);
/// Perform rename (effect: rename).
effect(rename)        fn wpe_rename(o:int, n:int) -> int = sys_rename(o, n);
/// Perform unlink (effect: unlinkat).
effect(unlinkat)      fn wpe_unlink(p:int) -> int = sys_unlinkat(0 - 100, p, 0);
/// Perform u16 be (effect: mmap).
effect(mmap)          fn wpe_u16_be(p:int, o:int, v:int) -> int =
  let _0 = wkr_sb(p, o, (v >> 8) & 255) in
  let _1 = wkr_sb(p, o + 1, v & 255) in (_0 + _1) & 0;

/// Perform ws flag run (effect: mmap).
effect(mmap) fn ws_flag_run(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8083240542763691309) in let _w1 = buf_set_u64(p, 8, 8243668888910851954) in let _s2 = buf_set_u64(p, 16, 7566181) in 19;

/// Perform ws flag st (effect: mmap).
effect(mmap) fn ws_flag_st(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8083240542763691309) in let _w1 = buf_set_u64(p, 8, 8243668888910851954) in let _w2 = buf_set_u64(p, 16, 7380385434711585637) in let _s3 = buf_set_u64(p, 24, 1953719668) in 28;

/// Perform ws env state (effect: mmap).
effect(mmap) fn ws_env_state(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 5787760314641564493) in let _w1 = buf_set_u64(p, 8, 6007618663758319711) in let _s2 = buf_set_u64(p, 16, 263156154708) in 21;

/// Perform ws env sel (effect: mmap).
effect(mmap) fn ws_env_sel(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 5787760314641564493) in let _w1 = buf_set_u64(p, 8, 4991194922080161887) in let _w2 = buf_set_u64(p, 16, 6071772916508483410) in let _s3 = buf_set_u64(p, 24, 1028542281) in 28;

/// Perform ws env host (effect: mmap).
effect(mmap) fn ws_env_host(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 5787760314641564493) in let _w1 = buf_set_u64(p, 8, 4991194922080161887) in let _w2 = buf_set_u64(p, 16, 17262690368511826) in 23;

/// Perform ws env oai (effect: mmap).
effect(mmap) fn ws_env_oai(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 5787760314641564493) in let _w1 = buf_set_u64(p, 8, 6866090911329177439) in let _w2 = buf_set_u64(p, 16, 5932752835200373328) in let _s3 = buf_set_u64(p, 24, 15692) in 26;

/// Perform ws env trace (effect: mmap).
effect(mmap) fn ws_env_trace(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 5787760314641564493) in let _w1 = buf_set_u64(p, 8, 6151711771172426847) in let _s2 = buf_set_u64(p, 16, 4017234) in 19;

/// Perform ws def state c0 (effect: mmap).
effect(mmap) fn ws_def_state_c0(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8098436605426364975) in let _w1 = buf_set_u64(p, 8, 7954877984780154669) in let _w2 = buf_set_u64(p, 16, 3274242692035343220) in let _w3 = buf_set_u64(p, 24, 7450411158289216112) in 32;
/// Perform ws def state c1 (effect: mmap).
effect(mmap) fn ws_def_state_c1(p:int) -> int =
  let _w0 = buf_set_u64(p, 32, 8030879308269708658) in let _s1 = buf_set_u64(p, 40, 110) in 10;
/// Perform ws def state (effect: mmap).
effect(mmap) fn ws_def_state(p:int) -> int =
  let _c0 = ws_def_state_c0(p) in let _c1 = ws_def_state_c1(p) in 41;

/// Perform ws def sel c0 (effect: mmap).
effect(mmap) fn ws_def_sel_c0(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8536974619141567023) in let _w1 = buf_set_u64(p, 8, 7599383958533402224) in let _w2 = buf_set_u64(p, 16, 8102645844084417892) in let _w3 = buf_set_u64(p, 24, 7598807758542304047) in 32;
/// Perform ws def sel c1 (effect: mmap).
effect(mmap) fn ws_def_sel_c1(p:int) -> int =
  let _w0 = buf_set_u64(p, 32, 31084788931522159) in 8;
/// Perform ws def sel (effect: mmap).
effect(mmap) fn ws_def_sel(p:int) -> int =
  let _c0 = ws_def_sel_c0(p) in let _c1 = ws_def_sel_c1(p) in 39;

/// Perform ws def host (effect: mmap).
effect(mmap) fn ws_def_host(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 3329344514173777457) in let _s1 = buf_set_u64(p, 8, 215523407154) in 13;

/// Perform ws def oai c0 (effect: mmap).
effect(mmap) fn ws_def_oai_c0(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 3400000511170344040) in let _w1 = buf_set_u64(p, 8, 7954887939642191969) in let _w2 = buf_set_u64(p, 16, 8516145745553680737) in let _w3 = buf_set_u64(p, 24, 8317134093887024945) in 32;
/// Perform ws def oai c1 (effect: mmap).
effect(mmap) fn ws_def_oai_c1(p:int) -> int =
  let _0 = wkr_sb(p, 32, 0) in 1;
/// Perform ws def oai (effect: mmap).
effect(mmap) fn ws_def_oai(p:int) -> int =
  let _c0 = ws_def_oai_c0(p) in let _c1 = ws_def_oai_c1(p) in 32;

/// Perform ws def trace c0 (effect: mmap).
effect(mmap) fn ws_def_trace_c0(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 3400000511170344040) in let _w1 = buf_set_u64(p, 8, 8462101398089594743) in let _w2 = buf_set_u64(p, 16, 7146761200618727012) in let _w3 = buf_set_u64(p, 24, 7146489561146682735) in 32;
/// Perform ws def trace c1 (effect: mmap).
effect(mmap) fn ws_def_trace_c1(p:int) -> int =
  let _w0 = buf_set_u64(p, 32, 7305790164728506727) in let _s1 = wkr_sb(p, 40, 0) in 9;
/// Perform ws def trace (effect: mmap).
effect(mmap) fn ws_def_trace(p:int) -> int =
  let _c0 = ws_def_trace_c0(p) in let _c1 = ws_def_trace_c1(p) in 40;

/// Perform ws curl bin (effect: mmap).
effect(mmap) fn ws_curl_bin(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7955998172649846063) in let _s1 = buf_set_u64(p, 8, 465776763695) in 13;

/// Perform ws curl a0 (effect: mmap).
effect(mmap) fn ws_curl_a0(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 1819440483) in 4;

/// Perform ws proc stat (effect: mmap).
effect(mmap) fn ws_proc_stat(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7310238724270485551) in let _w1 = buf_set_u64(p, 8, 8463496752512591468) in let _s2 = buf_set_u64(p, 16, 115) in 17;

/// Perform ws uid pref (effect: mmap).
effect(mmap) fn ws_uid_pref(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 39634364757) in 5;

/// Perform ws schema k (effect: mmap).
effect(mmap) fn ws_schema_k(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 2477381552340955938) in let _s1 = wkr_sb(p, 8, 0) in 8;

/// Perform ws schema v c0 (effect: mmap).
effect(mmap) fn ws_schema_v_c0(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8246140870071843181) in let _w1 = buf_set_u64(p, 8, 8587645844267300463) in let _w2 = buf_set_u64(p, 16, 7308327840673460833) in let _w3 = buf_set_u64(p, 24, 3564088306472416355) in 32;
/// Perform ws schema v c1 (effect: mmap).
effect(mmap) fn ws_schema_v_c1(p:int) -> int =
  let _0 = wkr_sb(p, 32, 0) in 1;
/// Perform ws schema v (effect: mmap).
effect(mmap) fn ws_schema_v(p:int) -> int =
  let _c0 = ws_schema_v_c0(p) in let _c1 = ws_schema_v_c1(p) in 32;

/// Perform ws carrier k (effect: mmap).
effect(mmap) fn ws_carrier_k(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8243110633237734178) in let _s1 = buf_set_u64(p, 8, 34) in 9;

/// Perform ws carrier v (effect: mmap).
effect(mmap) fn ws_carrier_v(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 1886544247) in 4;

/// Perform ws port k (effect: mmap).
effect(mmap) fn ws_port_k(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8097324213208248354) in let _s1 = buf_set_u64(p, 8, 578056815) in 12;

/// Perform ws cc k (effect: mmap).
effect(mmap) fn ws_cc_k(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 576938786) in 4;

/// Perform ws exit k (effect: mmap).
effect(mmap) fn ws_exit_k(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7235419229937755426) in let _s1 = buf_set_u64(p, 8, 34) in 9;

/// Perform ws gen k (effect: mmap).
effect(mmap) fn ws_gen_k(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7453295074141627170) in let _w1 = buf_set_u64(p, 8, 8386109761109976927) in let _s2 = buf_set_u64(p, 16, 577662825) in 20;

/// Perform ws ip pref (effect: mmap).
effect(mmap) fn ws_ip_pref(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 4026473) in 3;

/// Perform ws warp pref (effect: mmap).
effect(mmap) fn ws_warp_pref(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 263879549303) in 5;

/// Perform ws colo pref (effect: mmap).
effect(mmap) fn ws_colo_pref(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 263862382435) in 5;

/// Perform ws geo err c0 (effect: mmap).
effect(mmap) fn ws_geo_err_c0(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8245933071047814773) in let _w1 = buf_set_u64(p, 8, 7959390389040080244) in let _w2 = buf_set_u64(p, 16, 7595150838486102644) in let _w3 = buf_set_u64(p, 24, 7598261301397122671) in 32;
/// Perform ws geo err c1 (effect: mmap).
effect(mmap) fn ws_geo_err_c1(p:int) -> int =
  let _0 = buf_set_u64(p, 32, 2037542772) in 5;
/// Perform ws geo err (effect: mmap).
effect(mmap) fn ws_geo_err(p:int) -> int =
  let _c0 = ws_geo_err_c0(p) in let _c1 = ws_geo_err_c1(p) in 36;

/// Perform ws fmt code (effect: mmap).
effect(mmap) fn ws_fmt_code(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7160565578013899557) in let _s1 = buf_set_u64(p, 8, 2103796847) in 12;

/// Perform ws http pref (effect: mmap).
effect(mmap) fn ws_http_pref(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 13281251946689640) in 7;

/// Perform ws next suf (effect: mmap).
effect(mmap) fn ws_next_suf(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 51077770997294) in 6;

/// Perform ws tmp body (effect: mmap).
effect(mmap) fn ws_tmp_body(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 199336488750) in 5;

/// Perform ws unknown (effect: mmap).
effect(mmap) fn ws_unknown(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 31093567915781749) in 7;

/// Perform ws fs (effect: mmap).
effect(mmap) fn ws_fs(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 1400071725) in 4;

/// Perform ws s (effect: mmap).
effect(mmap) fn ws_s(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 5468973) in 3;

/// Perform ws x (effect: mmap).
effect(mmap) fn ws_x(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 30765) in 2;

/// Perform ws ct (effect: mmap).
effect(mmap) fn ws_ct(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7162252202996870445) in let _w1 = buf_set_u64(p, 8, 8462093745447513460) in let _s2 = buf_set_u64(p, 16, 116) in 17;

/// Perform ws mt (effect: mmap).
effect(mmap) fn ws_mt(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7598748466334739757) in let _s1 = buf_set_u64(p, 8, 25965) in 10;

/// Perform ws 8 (effect: mmap).
effect(mmap) fn ws_8(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 56) in 1;

/// Perform ws 12 (effect: mmap).
effect(mmap) fn ws_12(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 12849) in 2;

/// Perform ws o (effect: mmap).
effect(mmap) fn ws_o(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 28461) in 2;

/// Perform ws w (effect: mmap).
effect(mmap) fn ws_w(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 30509) in 2;

/// Perform ws st pass c0 (effect: mmap).
effect(mmap) fn ws_st_pass_c0(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 6868079872332223303) in let _w1 = buf_set_u64(p, 8, 5135615787424240208) in let _w2 = buf_set_u64(p, 16, 5495890589160523090) in let _w3 = buf_set_u64(p, 24, 4706329042985768006) in 32;
/// Perform ws st pass c1 (effect: mmap).
effect(mmap) fn ws_st_pass_c1(p:int) -> int =
  let _w0 = buf_set_u64(p, 32, 2875425694962515) in 8;
/// Perform ws st pass (effect: mmap).
effect(mmap) fn ws_st_pass(p:int) -> int =
  let _c0 = ws_st_pass_c0(p) in let _c1 = ws_st_pass_c1(p) in 39;

/// Perform ws st fail c0 (effect: mmap).
effect(mmap) fn ws_st_fail_c0(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 6868079872332223303) in let _w1 = buf_set_u64(p, 8, 5135615787424240208) in let _w2 = buf_set_u64(p, 16, 5495890589160523090) in let _w3 = buf_set_u64(p, 24, 4703514293218661446) in 32;
/// Perform ws st fail c1 (effect: mmap).
effect(mmap) fn ws_st_fail_c1(p:int) -> int =
  let _0 = buf_set_u64(p, 32, 674889) in 4;
/// Perform ws st fail (effect: mmap).
effect(mmap) fn ws_st_fail(p:int) -> int =
  let _c0 = ws_st_fail_c0(p) in let _c1 = ws_st_fail_c1(p) in 35;

/// Perform ws e root c0 (effect: mmap).
effect(mmap) fn ws_e_root_c0(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8243668832385909079) in let _w1 = buf_set_u64(p, 8, 8241997878851236709) in let _w2 = buf_set_u64(p, 16, 8244249722772136036) in let _w3 = buf_set_u64(p, 24, 753349562124497765) in 32;
/// Perform ws e root c1 (effect: mmap).
effect(mmap) fn ws_e_root_c1(p:int) -> int =
  let _0 = wkr_sb(p, 32, 0) in 1;
/// Perform ws e root (effect: mmap).
effect(mmap) fn ws_e_root(p:int) -> int =
  let _c0 = ws_e_root_c0(p) in let _c1 = ws_e_root_c1(p) in 32;

/// Perform ws e curl (effect: mmap).
effect(mmap) fn ws_e_curl(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7020677651236025699) in let _w1 = buf_set_u64(p, 8, 7308324465885667702) in let _s2 = buf_set_u64(p, 16, 10) in 17;

/// Perform ws e sel c0 (effect: mmap).
effect(mmap) fn ws_e_sel_c0(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 4708267456166525261) in let _w1 = buf_set_u64(p, 8, 7599383958532411474) in let _w2 = buf_set_u64(p, 16, 7308327840455484772) in let _w3 = buf_set_u64(p, 24, 7959303575134893155) in 32;
/// Perform ws e sel c1 (effect: mmap).
effect(mmap) fn ws_e_sel_c1(p:int) -> int =
  let _w0 = buf_set_u64(p, 32, 7809911822066218593) in let _s1 = buf_set_u64(p, 40, 2661) in 11;
/// Perform ws e sel (effect: mmap).
effect(mmap) fn ws_e_sel(p:int) -> int =
  let _c0 = ws_e_sel_c0(p) in let _c1 = ws_e_sel_c1(p) in 42;

/// Perform ws e tcp c0 (effect: mmap).
effect(mmap) fn ws_e_tcp_c0(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 4708267456166525261) in let _w1 = buf_set_u64(p, 8, 7599383958532411474) in let _w2 = buf_set_u64(p, 16, 8678280832872506724) in let _w3 = buf_set_u64(p, 24, 8390045716468801657) in 32;
/// Perform ws e tcp c1 (effect: mmap).
effect(mmap) fn ws_e_tcp_c1(p:int) -> int =
  let _w0 = buf_set_u64(p, 32, 7089062064502960672) in let _s1 = buf_set_u64(p, 40, 681324) in 12;
/// Perform ws e tcp (effect: mmap).
effect(mmap) fn ws_e_tcp(p:int) -> int =
  let _c0 = ws_e_tcp_c0(p) in let _c1 = ws_e_tcp_c1(p) in 43;

/// Perform ws e ip c0 (effect: mmap).
effect(mmap) fn ws_e_ip_c0(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8243105097092919920) in let _w1 = buf_set_u64(p, 8, 8223706477751332896) in let _w2 = buf_set_u64(p, 16, 2334102031925867621) in let _w3 = buf_set_u64(p, 24, 8243122753413082990) in 32;
/// Perform ws e ip c1 (effect: mmap).
effect(mmap) fn ws_e_ip_c1(p:int) -> int =
  let _w0 = buf_set_u64(p, 32, 2903024773914990) in 8;
/// Perform ws e ip (effect: mmap).
effect(mmap) fn ws_e_ip(p:int) -> int =
  let _c0 = ws_e_ip_c0(p) in let _c1 = ws_e_ip_c1(p) in 39;

/// Perform ws e geo c0 (effect: mmap).
effect(mmap) fn ws_e_geo_c0(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8223653464952369231) in let _w1 = buf_set_u64(p, 8, 8367815051375372901) in let _w2 = buf_set_u64(p, 16, 7162249965381641576) in let _w3 = buf_set_u64(p, 24, 5787760313585919348) in 32;
/// Perform ws e geo c1 (effect: mmap).
effect(mmap) fn ws_e_geo_c1(p:int) -> int =
  let _w0 = buf_set_u64(p, 32, 7306080452898615341) in let _w1 = buf_set_u64(p, 40, 8319104478718795890) in let _w2 = buf_set_u64(p, 48, 751660686314402336) in let _s3 = wkr_sb(p, 56, 0) in 25;
/// Perform ws e geo (effect: mmap).
effect(mmap) fn ws_e_geo(p:int) -> int =
  let _c0 = ws_e_geo_c0(p) in let _c1 = ws_e_geo_c1(p) in 56;

/// Perform ws e oai c0 (effect: mmap).
effect(mmap) fn ws_e_oai_c0(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8386658464824651381) in let _w1 = buf_set_u64(p, 8, 4714817392941753445) in let _w2 = buf_set_u64(p, 16, 2334380212662313033) in let _w3 = buf_set_u64(p, 24, 2322295506163823731) in 32;
/// Perform ws e oai c1 (effect: mmap).
effect(mmap) fn ws_e_oai_c1(p:int) -> int =
  let _0 = wkr_sb(p, 32, 0) in 1;
/// Perform ws e oai (effect: mmap).
effect(mmap) fn ws_e_oai(p:int) -> int =
  let _c0 = ws_e_oai_c0(p) in let _c1 = ws_e_oai_c1(p) in 32;

/// Perform ws e retry c0 (effect: mmap).
effect(mmap) fn ws_e_retry_c0(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8030604369643848023) in let _w1 = buf_set_u64(p, 8, 8246126593414818166) in let _w2 = buf_set_u64(p, 16, 7811882119908909679) in let _w3 = buf_set_u64(p, 24, 8243122676036559973) in 32;
/// Perform ws e retry c1 (effect: mmap).
effect(mmap) fn ws_e_retry_c1(p:int) -> int =
  let _w0 = buf_set_u64(p, 32, 7236850772479062560) in let _w1 = buf_set_u64(p, 40, 7882834765976462437) in let _s2 = buf_set_u64(p, 48, 175338608) in 21;
/// Perform ws e retry (effect: mmap).
effect(mmap) fn ws_e_retry(p:int) -> int =
  let _c0 = ws_e_retry_c0(p) in let _c1 = ws_e_retry_c1(p) in 52;

/// Perform ws st json bad c0 (effect: mmap).
effect(mmap) fn ws_st_json_bad_c0(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7020378893159965307) in let _w1 = buf_set_u64(p, 8, 3180214656298007074) in let _w2 = buf_set_u64(p, 16, 8243110633237734178) in let _w3 = buf_set_u64(p, 24, 2481609157617269282) in 32;
/// Perform ws st json bad c1 (effect: mmap).
effect(mmap) fn ws_st_json_bad_c1(p:int) -> int =
  let _w0 = buf_set_u64(p, 32, 6879662325841797676) in let _w1 = buf_set_u64(p, 40, 4049362934616452976) in let _s2 = buf_set_u64(p, 48, 2100376372) in 21;
/// Perform ws st json bad (effect: mmap).
effect(mmap) fn ws_st_json_bad(p:int) -> int =
  let _c0 = ws_st_json_bad_c0(p) in let _c1 = ws_st_json_bad_c1(p) in 52;

/// Perform ws st json ok c0 (effect: mmap).
effect(mmap) fn ws_st_json_ok_c0(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7020378893159965307) in let _w1 = buf_set_u64(p, 8, 7957990805457746466) in let _w2 = buf_set_u64(p, 16, 7306080452898615341) in let _w3 = buf_set_u64(p, 24, 8299413324877475186) in 32;
/// Perform ws st json ok c1 (effect: mmap).
effect(mmap) fn ws_st_json_ok_c1(p:int) -> int =
  let _w0 = buf_set_u64(p, 32, 7957695015191669861) in let _w1 = buf_set_u64(p, 40, 7017490217320937007) in let _w2 = buf_set_u64(p, 48, 2466321620661793394) in let _w3 = buf_set_u64(p, 56, 8080069207883145591) in 32;
/// Perform ws st json ok c2 (effect: mmap).
effect(mmap) fn ws_st_json_ok_c2(p:int) -> int =
  let _w0 = buf_set_u64(p, 64, 8245932998100807538) in let _w1 = buf_set_u64(p, 72, 3545234747636195956) in let _w2 = buf_set_u64(p, 80, 4909550463158002220) in let _w3 = buf_set_u64(p, 88, 8388368156714607173) in 32;
/// Perform ws st json ok c3 (effect: mmap).
effect(mmap) fn ws_st_json_ok_c3(p:int) -> int =
  let _w0 = buf_set_u64(p, 96, 8675377890279582047) in let _w1 = buf_set_u64(p, 104, 8386092979561050413) in let _w2 = buf_set_u64(p, 112, 7954877976274758753) in let _w3 = buf_set_u64(p, 120, 2481042943442514533) in 32;
/// Perform ws st json ok c4 (effect: mmap).
effect(mmap) fn ws_st_json_ok_c4(p:int) -> int =
  let _w0 = buf_set_u64(p, 128, 2466052223132967482) in let _s1 = buf_set_u64(p, 136, 125) in 10;
/// Perform ws st json ok (effect: mmap).
effect(mmap) fn ws_st_json_ok(p:int) -> int =
  let _c0 = ws_st_json_ok_c0(p) in let _c1 = ws_st_json_ok_c1(p) in let _c2 = ws_st_json_ok_c2(p) in let _c3 = ws_st_json_ok_c3(p) in let _c4 = ws_st_json_ok_c4(p) in 137;

/// Perform ws st trace c0 (effect: mmap).
effect(mmap) fn ws_st_trace_c0(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 4427153926201896038) in let _w1 = buf_set_u64(p, 8, 3330468215056972081) in let _w2 = buf_set_u64(p, 16, 734712572606035249) in let _w3 = buf_set_u64(p, 24, 7378707349163368823) in 32;
/// Perform ws st trace c1 (effect: mmap).
effect(mmap) fn ws_st_trace_c1(p:int) -> int =
  let _w0 = buf_set_u64(p, 32, 6144103340410102538) in let _s1 = buf_set_u64(p, 40, 2643) in 11;
/// Perform ws st trace (effect: mmap).
effect(mmap) fn ws_st_trace(p:int) -> int =
  let _c0 = ws_st_trace_c0(p) in let _c1 = ws_st_trace_c1(p) in 42;

/// Perform ws st 401 (effect: mmap).
effect(mmap) fn ws_st_401(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 3223604) in 3;

/// Perform wa ok1 c0 (effect: mmap).
effect(mmap) fn wa_ok1_c0(p:int, o:int) -> int =
  let _0 = wkr_sb(p, o + 0, 119) in let _1 = wkr_sb(p, o + 1, 97) in let _2 = wkr_sb(p, o + 2, 114) in let _3 = wkr_sb(p, o + 3, 112) in let _4 = wkr_sb(p, o + 4, 95) in let _5 = wkr_sb(p, o + 5, 112) in let _6 = wkr_sb(p, o + 6, 114) in let _7 = wkr_sb(p, o + 7, 111) in let _8 = wkr_sb(p, o + 8, 118) in let _9 = wkr_sb(p, o + 9, 105) in let _10 = wkr_sb(p, o + 10, 100) in let _11 = wkr_sb(p, o + 11, 101) in let _12 = wkr_sb(p, o + 12, 114) in let _13 = wkr_sb(p, o + 13, 95) in let _14 = wkr_sb(p, o + 14, 101) in let _15 = wkr_sb(p, o + 15, 103) in let _16 = wkr_sb(p, o + 16, 114) in let _17 = wkr_sb(p, o + 17, 101) in let _18 = wkr_sb(p, o + 18, 115) in let _19 = wkr_sb(p, o + 19, 115) in let _20 = wkr_sb(p, o + 20, 61) in let _21 = wkr_sb(p, o + 21, 111) in let _22 = wkr_sb(p, o + 22, 107) in let _23 = wkr_sb(p, o + 23, 32) in let _24 = wkr_sb(p, o + 24, 112) in let _25 = wkr_sb(p, o + 25, 114) in let _26 = wkr_sb(p, o + 26, 111) in let _27 = wkr_sb(p, o + 27, 120) in o + 28;
/// Perform wa ok1 c1 (effect: mmap).
effect(mmap) fn wa_ok1_c1(p:int, o:int) -> int =
  let _0 = wkr_sb(p, o + 0, 121) in let _1 = wkr_sb(p, o + 1, 61) in o + 2;
/// Perform wa ok1 (effect: mmap).
effect(mmap) fn wa_ok1(p:int, o:int) -> int =
  let o1 = wa_ok1_c0(p, o) in let o2 = wa_ok1_c1(p, o1) in o2;

/// Perform wa ok2 c0 (effect: mmap).
effect(mmap) fn wa_ok2_c0(p:int, o:int) -> int =
  let _0 = wkr_sb(p, o + 0, 32) in let _1 = wkr_sb(p, o + 1, 99) in let _2 = wkr_sb(p, o + 2, 97) in let _3 = wkr_sb(p, o + 3, 114) in let _4 = wkr_sb(p, o + 4, 114) in let _5 = wkr_sb(p, o + 5, 105) in let _6 = wkr_sb(p, o + 6, 101) in let _7 = wkr_sb(p, o + 7, 114) in let _8 = wkr_sb(p, o + 8, 61) in let _9 = wkr_sb(p, o + 9, 119) in let _10 = wkr_sb(p, o + 10, 97) in let _11 = wkr_sb(p, o + 11, 114) in let _12 = wkr_sb(p, o + 12, 112) in let _13 = wkr_sb(p, o + 13, 32) in let _14 = wkr_sb(p, o + 14, 99) in let _15 = wkr_sb(p, o + 15, 99) in let _16 = wkr_sb(p, o + 16, 61) in o + 17;
/// Perform wa ok2 (effect: mmap).
effect(mmap) fn wa_ok2(p:int, o:int) -> int =
  let o1 = wa_ok2_c0(p, o) in o1;

/// Perform wa ok3 c0 (effect: mmap).
effect(mmap) fn wa_ok3_c0(p:int, o:int) -> int =
  let _0 = wkr_sb(p, o + 0, 32) in let _1 = wkr_sb(p, o + 1, 101) in let _2 = wkr_sb(p, o + 2, 103) in let _3 = wkr_sb(p, o + 3, 114) in let _4 = wkr_sb(p, o + 4, 101) in let _5 = wkr_sb(p, o + 5, 115) in let _6 = wkr_sb(p, o + 6, 115) in let _7 = wkr_sb(p, o + 7, 95) in let _8 = wkr_sb(p, o + 8, 105) in let _9 = wkr_sb(p, o + 9, 112) in let _10 = wkr_sb(p, o + 10, 61) in o + 11;
/// Perform wa ok3 (effect: mmap).
effect(mmap) fn wa_ok3(p:int, o:int) -> int =
  let o1 = wa_ok3_c0(p, o) in o1;

/// Perform wa ok4 c0 (effect: mmap).
effect(mmap) fn wa_ok4_c0(p:int, o:int) -> int =
  let _0 = wkr_sb(p, o + 0, 32) in let _1 = wkr_sb(p, o + 1, 111) in let _2 = wkr_sb(p, o + 2, 112) in let _3 = wkr_sb(p, o + 3, 101) in let _4 = wkr_sb(p, o + 4, 110) in let _5 = wkr_sb(p, o + 5, 97) in let _6 = wkr_sb(p, o + 6, 105) in let _7 = wkr_sb(p, o + 7, 95) in let _8 = wkr_sb(p, o + 8, 104) in let _9 = wkr_sb(p, o + 9, 116) in let _10 = wkr_sb(p, o + 10, 116) in let _11 = wkr_sb(p, o + 11, 112) in let _12 = wkr_sb(p, o + 12, 61) in let _13 = wkr_sb(p, o + 13, 52) in let _14 = wkr_sb(p, o + 14, 48) in let _15 = wkr_sb(p, o + 15, 49) in let _16 = wkr_sb(p, o + 16, 10) in o + 17;
/// Perform wa ok4 (effect: mmap).
effect(mmap) fn wa_ok4(p:int, o:int) -> int =
  let o1 = wa_ok4_c0(p, o) in o1;

/// Perform wa j1 c0 (effect: mmap).
effect(mmap) fn wa_j1_c0(p:int, o:int) -> int =
  let _0 = wkr_sb(p, o + 0, 123) in let _1 = wkr_sb(p, o + 1, 34) in let _2 = wkr_sb(p, o + 2, 99) in let _3 = wkr_sb(p, o + 3, 97) in let _4 = wkr_sb(p, o + 4, 114) in let _5 = wkr_sb(p, o + 5, 114) in let _6 = wkr_sb(p, o + 6, 105) in let _7 = wkr_sb(p, o + 7, 101) in let _8 = wkr_sb(p, o + 8, 114) in let _9 = wkr_sb(p, o + 9, 34) in let _10 = wkr_sb(p, o + 10, 58) in let _11 = wkr_sb(p, o + 11, 34) in let _12 = wkr_sb(p, o + 12, 119) in let _13 = wkr_sb(p, o + 13, 97) in let _14 = wkr_sb(p, o + 14, 114) in let _15 = wkr_sb(p, o + 15, 112) in let _16 = wkr_sb(p, o + 16, 34) in let _17 = wkr_sb(p, o + 17, 44) in let _18 = wkr_sb(p, o + 18, 34) in let _19 = wkr_sb(p, o + 19, 99) in let _20 = wkr_sb(p, o + 20, 97) in let _21 = wkr_sb(p, o + 21, 116) in let _22 = wkr_sb(p, o + 22, 97) in let _23 = wkr_sb(p, o + 23, 108) in let _24 = wkr_sb(p, o + 24, 111) in let _25 = wkr_sb(p, o + 25, 103) in let _26 = wkr_sb(p, o + 26, 95) in let _27 = wkr_sb(p, o + 27, 103) in o + 28;
/// Perform wa j1 c1 (effect: mmap).
effect(mmap) fn wa_j1_c1(p:int, o:int) -> int =
  let _0 = wkr_sb(p, o + 0, 101) in let _1 = wkr_sb(p, o + 1, 110) in let _2 = wkr_sb(p, o + 2, 101) in let _3 = wkr_sb(p, o + 3, 114) in let _4 = wkr_sb(p, o + 4, 97) in let _5 = wkr_sb(p, o + 5, 116) in let _6 = wkr_sb(p, o + 6, 105) in let _7 = wkr_sb(p, o + 7, 111) in let _8 = wkr_sb(p, o + 8, 110) in let _9 = wkr_sb(p, o + 9, 34) in let _10 = wkr_sb(p, o + 10, 58) in let _11 = wkr_sb(p, o + 11, 34) in o + 12;
/// Perform wa j1 (effect: mmap).
effect(mmap) fn wa_j1(p:int, o:int) -> int =
  let o1 = wa_j1_c0(p, o) in let o2 = wa_j1_c1(p, o1) in o2;

/// Perform wa j2 c0 (effect: mmap).
effect(mmap) fn wa_j2_c0(p:int, o:int) -> int =
  let _0 = wkr_sb(p, o + 0, 34) in let _1 = wkr_sb(p, o + 1, 44) in let _2 = wkr_sb(p, o + 2, 34) in let _3 = wkr_sb(p, o + 3, 99) in let _4 = wkr_sb(p, o + 4, 108) in let _5 = wkr_sb(p, o + 5, 111) in let _6 = wkr_sb(p, o + 6, 117) in let _7 = wkr_sb(p, o + 7, 100) in let _8 = wkr_sb(p, o + 8, 102) in let _9 = wkr_sb(p, o + 9, 108) in let _10 = wkr_sb(p, o + 10, 97) in let _11 = wkr_sb(p, o + 11, 114) in let _12 = wkr_sb(p, o + 12, 101) in let _13 = wkr_sb(p, o + 13, 95) in let _14 = wkr_sb(p, o + 14, 99) in let _15 = wkr_sb(p, o + 15, 111) in let _16 = wkr_sb(p, o + 16, 108) in let _17 = wkr_sb(p, o + 17, 111) in let _18 = wkr_sb(p, o + 18, 34) in let _19 = wkr_sb(p, o + 19, 58) in let _20 = wkr_sb(p, o + 20, 34) in o + 21;
/// Perform wa j2 (effect: mmap).
effect(mmap) fn wa_j2(p:int, o:int) -> int =
  let o1 = wa_j2_c0(p, o) in o1;

/// Perform wa j3 c0 (effect: mmap).
effect(mmap) fn wa_j3_c0(p:int, o:int) -> int =
  let _0 = wkr_sb(p, o + 0, 34) in let _1 = wkr_sb(p, o + 1, 44) in let _2 = wkr_sb(p, o + 2, 34) in let _3 = wkr_sb(p, o + 3, 99) in let _4 = wkr_sb(p, o + 4, 108) in let _5 = wkr_sb(p, o + 5, 111) in let _6 = wkr_sb(p, o + 6, 117) in let _7 = wkr_sb(p, o + 7, 100) in let _8 = wkr_sb(p, o + 8, 102) in let _9 = wkr_sb(p, o + 9, 108) in let _10 = wkr_sb(p, o + 10, 97) in let _11 = wkr_sb(p, o + 11, 114) in let _12 = wkr_sb(p, o + 12, 101) in let _13 = wkr_sb(p, o + 13, 95) in let _14 = wkr_sb(p, o + 14, 116) in let _15 = wkr_sb(p, o + 15, 114) in let _16 = wkr_sb(p, o + 16, 97) in let _17 = wkr_sb(p, o + 17, 99) in let _18 = wkr_sb(p, o + 18, 101) in let _19 = wkr_sb(p, o + 19, 95) in let _20 = wkr_sb(p, o + 20, 119) in let _21 = wkr_sb(p, o + 21, 97) in let _22 = wkr_sb(p, o + 22, 114) in let _23 = wkr_sb(p, o + 23, 112) in let _24 = wkr_sb(p, o + 24, 34) in let _25 = wkr_sb(p, o + 25, 58) in let _26 = wkr_sb(p, o + 26, 34) in o + 27;
/// Perform wa j3 (effect: mmap).
effect(mmap) fn wa_j3(p:int, o:int) -> int =
  let o1 = wa_j3_c0(p, o) in o1;

/// Perform wa j4 c0 (effect: mmap).
effect(mmap) fn wa_j4_c0(p:int, o:int) -> int =
  let _0 = wkr_sb(p, o + 0, 34) in let _1 = wkr_sb(p, o + 1, 44) in let _2 = wkr_sb(p, o + 2, 34) in let _3 = wkr_sb(p, o + 3, 101) in let _4 = wkr_sb(p, o + 4, 103) in let _5 = wkr_sb(p, o + 5, 114) in let _6 = wkr_sb(p, o + 6, 101) in let _7 = wkr_sb(p, o + 7, 115) in let _8 = wkr_sb(p, o + 8, 115) in let _9 = wkr_sb(p, o + 9, 95) in let _10 = wkr_sb(p, o + 10, 105) in let _11 = wkr_sb(p, o + 11, 112) in let _12 = wkr_sb(p, o + 12, 34) in let _13 = wkr_sb(p, o + 13, 58) in let _14 = wkr_sb(p, o + 14, 34) in o + 15;
/// Perform wa j4 (effect: mmap).
effect(mmap) fn wa_j4(p:int, o:int) -> int =
  let o1 = wa_j4_c0(p, o) in o1;

/// Perform wa j5 c0 (effect: mmap).
effect(mmap) fn wa_j5_c0(p:int, o:int) -> int =
  let _0 = wkr_sb(p, o + 0, 34) in let _1 = wkr_sb(p, o + 1, 44) in let _2 = wkr_sb(p, o + 2, 34) in let _3 = wkr_sb(p, o + 3, 101) in let _4 = wkr_sb(p, o + 4, 120) in let _5 = wkr_sb(p, o + 5, 105) in let _6 = wkr_sb(p, o + 6, 116) in let _7 = wkr_sb(p, o + 7, 95) in let _8 = wkr_sb(p, o + 8, 105) in let _9 = wkr_sb(p, o + 9, 100) in let _10 = wkr_sb(p, o + 10, 34) in let _11 = wkr_sb(p, o + 11, 58) in let _12 = wkr_sb(p, o + 12, 34) in o + 13;
/// Perform wa j5 (effect: mmap).
effect(mmap) fn wa_j5(p:int, o:int) -> int =
  let o1 = wa_j5_c0(p, o) in o1;

/// Perform wa j6 c0 (effect: mmap).
effect(mmap) fn wa_j6_c0(p:int, o:int) -> int =
  let _0 = wkr_sb(p, o + 0, 34) in let _1 = wkr_sb(p, o + 1, 44) in let _2 = wkr_sb(p, o + 2, 34) in let _3 = wkr_sb(p, o + 3, 104) in let _4 = wkr_sb(p, o + 4, 101) in let _5 = wkr_sb(p, o + 5, 97) in let _6 = wkr_sb(p, o + 6, 108) in let _7 = wkr_sb(p, o + 7, 116) in let _8 = wkr_sb(p, o + 8, 104) in let _9 = wkr_sb(p, o + 9, 121) in let _10 = wkr_sb(p, o + 10, 34) in let _11 = wkr_sb(p, o + 11, 58) in let _12 = wkr_sb(p, o + 12, 116) in let _13 = wkr_sb(p, o + 13, 114) in let _14 = wkr_sb(p, o + 14, 117) in let _15 = wkr_sb(p, o + 15, 101) in let _16 = wkr_sb(p, o + 16, 44) in let _17 = wkr_sb(p, o + 17, 34) in let _18 = wkr_sb(p, o + 18, 108) in let _19 = wkr_sb(p, o + 19, 105) in let _20 = wkr_sb(p, o + 20, 115) in let _21 = wkr_sb(p, o + 21, 116) in let _22 = wkr_sb(p, o + 22, 101) in let _23 = wkr_sb(p, o + 23, 110) in let _24 = wkr_sb(p, o + 24, 34) in let _25 = wkr_sb(p, o + 25, 58) in let _26 = wkr_sb(p, o + 26, 34) in o + 27;
/// Perform wa j6 (effect: mmap).
effect(mmap) fn wa_j6(p:int, o:int) -> int =
  let o1 = wa_j6_c0(p, o) in o1;

/// Perform wa j7 c0 (effect: mmap).
effect(mmap) fn wa_j7_c0(p:int, o:int) -> int =
  let _0 = wkr_sb(p, o + 0, 34) in let _1 = wkr_sb(p, o + 1, 44) in let _2 = wkr_sb(p, o + 2, 34) in let _3 = wkr_sb(p, o + 3, 109) in let _4 = wkr_sb(p, o + 4, 111) in let _5 = wkr_sb(p, o + 5, 100) in let _6 = wkr_sb(p, o + 6, 101) in let _7 = wkr_sb(p, o + 7, 34) in let _8 = wkr_sb(p, o + 8, 58) in let _9 = wkr_sb(p, o + 9, 34) in let _10 = wkr_sb(p, o + 10, 109) in let _11 = wkr_sb(p, o + 11, 121) in let _12 = wkr_sb(p, o + 12, 118) in let _13 = wkr_sb(p, o + 13, 112) in let _14 = wkr_sb(p, o + 14, 110) in let _15 = wkr_sb(p, o + 15, 95) in let _16 = wkr_sb(p, o + 16, 119) in let _17 = wkr_sb(p, o + 17, 97) in let _18 = wkr_sb(p, o + 18, 114) in let _19 = wkr_sb(p, o + 19, 112) in let _20 = wkr_sb(p, o + 20, 95) in let _21 = wkr_sb(p, o + 21, 112) in let _22 = wkr_sb(p, o + 22, 114) in let _23 = wkr_sb(p, o + 23, 111) in let _24 = wkr_sb(p, o + 24, 118) in let _25 = wkr_sb(p, o + 25, 105) in let _26 = wkr_sb(p, o + 26, 100) in let _27 = wkr_sb(p, o + 27, 101) in o + 28;
/// Perform wa j7 c1 (effect: mmap).
effect(mmap) fn wa_j7_c1(p:int, o:int) -> int =
  let _0 = wkr_sb(p, o + 0, 114) in let _1 = wkr_sb(p, o + 1, 95) in let _2 = wkr_sb(p, o + 2, 104) in let _3 = wkr_sb(p, o + 3, 116) in let _4 = wkr_sb(p, o + 4, 116) in let _5 = wkr_sb(p, o + 5, 112) in let _6 = wkr_sb(p, o + 6, 95) in let _7 = wkr_sb(p, o + 7, 112) in let _8 = wkr_sb(p, o + 8, 114) in let _9 = wkr_sb(p, o + 9, 111) in let _10 = wkr_sb(p, o + 10, 120) in let _11 = wkr_sb(p, o + 11, 121) in let _12 = wkr_sb(p, o + 12, 34) in let _13 = wkr_sb(p, o + 13, 44) in let _14 = wkr_sb(p, o + 14, 34) in let _15 = wkr_sb(p, o + 15, 111) in let _16 = wkr_sb(p, o + 16, 98) in let _17 = wkr_sb(p, o + 17, 115) in let _18 = wkr_sb(p, o + 18, 101) in let _19 = wkr_sb(p, o + 19, 114) in let _20 = wkr_sb(p, o + 20, 118) in let _21 = wkr_sb(p, o + 21, 101) in let _22 = wkr_sb(p, o + 22, 100) in let _23 = wkr_sb(p, o + 23, 95) in let _24 = wkr_sb(p, o + 24, 97) in let _25 = wkr_sb(p, o + 25, 116) in let _26 = wkr_sb(p, o + 26, 34) in let _27 = wkr_sb(p, o + 27, 58) in o + 28;
/// Perform wa j7 (effect: mmap).
effect(mmap) fn wa_j7(p:int, o:int) -> int =
  let o1 = wa_j7_c0(p, o) in let o2 = wa_j7_c1(p, o1) in o2;

/// Perform wa j8 c0 (effect: mmap).
effect(mmap) fn wa_j8_c0(p:int, o:int) -> int =
  let _0 = wkr_sb(p, o + 0, 44) in let _1 = wkr_sb(p, o + 1, 34) in let _2 = wkr_sb(p, o + 2, 111) in let _3 = wkr_sb(p, o + 3, 112) in let _4 = wkr_sb(p, o + 4, 101) in let _5 = wkr_sb(p, o + 5, 110) in let _6 = wkr_sb(p, o + 6, 97) in let _7 = wkr_sb(p, o + 7, 105) in let _8 = wkr_sb(p, o + 8, 95) in let _9 = wkr_sb(p, o + 9, 104) in let _10 = wkr_sb(p, o + 10, 116) in let _11 = wkr_sb(p, o + 11, 116) in let _12 = wkr_sb(p, o + 12, 112) in let _13 = wkr_sb(p, o + 13, 95) in let _14 = wkr_sb(p, o + 14, 115) in let _15 = wkr_sb(p, o + 15, 116) in let _16 = wkr_sb(p, o + 16, 97) in let _17 = wkr_sb(p, o + 17, 116) in let _18 = wkr_sb(p, o + 18, 117) in let _19 = wkr_sb(p, o + 19, 115) in let _20 = wkr_sb(p, o + 20, 34) in let _21 = wkr_sb(p, o + 21, 58) in let _22 = wkr_sb(p, o + 22, 52) in let _23 = wkr_sb(p, o + 23, 48) in let _24 = wkr_sb(p, o + 24, 49) in let _25 = wkr_sb(p, o + 25, 44) in let _26 = wkr_sb(p, o + 26, 34) in let _27 = wkr_sb(p, o + 27, 112) in o + 28;
/// Perform wa j8 c1 (effect: mmap).
effect(mmap) fn wa_j8_c1(p:int, o:int) -> int =
  let _0 = wkr_sb(p, o + 0, 114) in let _1 = wkr_sb(p, o + 1, 111) in let _2 = wkr_sb(p, o + 2, 118) in let _3 = wkr_sb(p, o + 3, 105) in let _4 = wkr_sb(p, o + 4, 100) in let _5 = wkr_sb(p, o + 5, 101) in let _6 = wkr_sb(p, o + 6, 114) in let _7 = wkr_sb(p, o + 7, 95) in let _8 = wkr_sb(p, o + 8, 99) in let _9 = wkr_sb(p, o + 9, 99) in let _10 = wkr_sb(p, o + 10, 34) in let _11 = wkr_sb(p, o + 11, 58) in let _12 = wkr_sb(p, o + 12, 34) in o + 13;
/// Perform wa j8 (effect: mmap).
effect(mmap) fn wa_j8(p:int, o:int) -> int =
  let o1 = wa_j8_c0(p, o) in let o2 = wa_j8_c1(p, o1) in o2;

/// Perform wa j9 c0 (effect: mmap).
effect(mmap) fn wa_j9_c0(p:int, o:int) -> int =
  let _0 = wkr_sb(p, o + 0, 34) in let _1 = wkr_sb(p, o + 1, 44) in let _2 = wkr_sb(p, o + 2, 34) in let _3 = wkr_sb(p, o + 3, 115) in let _4 = wkr_sb(p, o + 4, 99) in let _5 = wkr_sb(p, o + 5, 104) in let _6 = wkr_sb(p, o + 6, 101) in let _7 = wkr_sb(p, o + 7, 109) in let _8 = wkr_sb(p, o + 8, 97) in let _9 = wkr_sb(p, o + 9, 95) in let _10 = wkr_sb(p, o + 10, 118) in let _11 = wkr_sb(p, o + 11, 101) in let _12 = wkr_sb(p, o + 12, 114) in let _13 = wkr_sb(p, o + 13, 115) in let _14 = wkr_sb(p, o + 14, 105) in let _15 = wkr_sb(p, o + 15, 111) in let _16 = wkr_sb(p, o + 16, 110) in let _17 = wkr_sb(p, o + 17, 34) in let _18 = wkr_sb(p, o + 18, 58) in let _19 = wkr_sb(p, o + 19, 50) in let _20 = wkr_sb(p, o + 20, 125) in let _21 = wkr_sb(p, o + 21, 10) in o + 22;
/// Perform wa j9 (effect: mmap).
effect(mmap) fn wa_j9(p:int, o:int) -> int =
  let o1 = wa_j9_c0(p, o) in o1;


/// Iterative step helper for strlen.
effect(mmap) fn wpe_strlen_step(c:int, i:int) -> int =
  wkr_r64(c, 8) != 0 ? c :
  (wkr_ub(wkr_r64(c, 0), i) == 0 ? (let _ = wkr_w64(c, 8, 1) in let _2 = wkr_w64(c, 16, i) in c + ((_ + _2) & 0)) : c);

/// Perform strlen (effect: mmap).
effect(mmap) fn wpe_strlen(p:int, maxn:int) -> int =
  let c = wkr_mmap_rw(24) in
  let _0 = wkr_w64(c, 0, p) in let _1 = buf_set_u64(c, 8, 0) in let _2 = wkr_w64(c, 16, maxn) in
  let c1 = iterate(wpe_strlen_step, maxn, c + ((_0 + _1 + _2) & 0)) in
  wkr_r64(c1, 16);

/// Iterative step helper for copy.
effect(mmap) fn wpe_copy_step(c:int, i:int) -> int =
  let dst = wkr_r64(c, 0) in let src = wkr_r64(c, 8) in let n = wkr_r64(c, 16) in
  i < n ? (let _ = wkr_sb(dst, i, wkr_ub(src, i)) in c + (_ & 0)) : c;

/// Perform copy (effect: mmap).
effect(mmap) fn wpe_copy(dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 :
  (let c = wkr_mmap_rw(24) in
   let _0 = wkr_w64(c, 0, dst) in let _1 = wkr_w64(c, 8, src) in let _2 = wkr_w64(c, 16, n) in
   let _r = iterate(wpe_copy_step, n, c + ((_0 + _1 + _2) & 0)) in n + (_r & 0));

/// Perform app cstr (effect: mmap).
effect(mmap) fn wpe_app_cstr(dst:int, off:int, src:int, maxn:int) -> int =
  let n = wpe_strlen(src, maxn) in
  let _c = wpe_copy(dst + off, src, n) in off + n + (_c & 0);

/// Perform app byte (effect: mmap).
effect(mmap) fn wpe_app_byte(dst:int, off:int, b:int) -> int =
  let _ = wkr_sb(dst, off, b) in off + 1 + (_ & 0);

/// Iterative step helper for app uint.
effect(mmap) fn wpe_app_uint_step(c:int, i:int) -> int =
  let v = wkr_r64(c, 8) in let len = wkr_r64(c, 16) in
  (v == 0 && len > 0) ? c :
  (let _ = wkr_sb(wkr_r64(c, 0), len, 48 + (v % 10)) in
   let _1 = wkr_w64(c, 8, v / 10) in let _2 = wkr_w64(c, 16, len + 1) in c + ((_ + _1 + _2) & 0));

/// Iterative step helper for rev.
effect(mmap) fn wpe_rev_step(c:int, i:int) -> int =
  let dst = wkr_r64(c, 0) in let tmp = wkr_r64(c, 8) in let len = wkr_r64(c, 16) in
  i < len ? (let _ = wkr_sb(dst, i, wkr_ub(tmp, len - 1 - i)) in c + (_ & 0)) : c;

/// Perform app uint (effect: mmap).
effect(mmap) fn wpe_app_uint(dst:int, off:int, val:int) -> int =
  let tmp = wkr_mmap_rw(32) in
  let c = wkr_mmap_rw(24) in
  let _0 = wkr_w64(c, 0, tmp) in let _1 = wkr_w64(c, 8, val) in let _2 = buf_set_u64(c, 16, 0) in
  let c1 = iterate(wpe_app_uint_step, 20, c + ((_0 + _1 + _2) & 0)) in
  let len = wkr_r64(c1, 16) in
  let c2 = wkr_mmap_rw(24) in
  let _a = wkr_w64(c2, 0, dst + off) in let _b = wkr_w64(c2, 8, tmp) in let _d = wkr_w64(c2, 16, len) in
  let _r = iterate(wpe_rev_step, len, c2 + ((_a + _b + _d) & 0)) in
  off + len + (_r & 0);

/// Perform app usec6 (effect: mmap).
effect(mmap) fn wpe_app_usec6(dst:int, off:int, nsec:int) -> int =
  let u = nsec / 1000 in
  let d0 = 48 + ((u / 100000) % 10) in
  let d1 = 48 + ((u / 10000) % 10) in
  let d2 = 48 + ((u / 1000) % 10) in
  let d3 = 48 + ((u / 100) % 10) in
  let d4 = 48 + ((u / 10) % 10) in
  let d5 = 48 + (u % 10) in
  let o1 = wpe_app_byte(dst, off, 46) in
  let _0 = wkr_sb(dst, o1, d0) in let _1 = wkr_sb(dst, o1 + 1, d1) in
  let _2 = wkr_sb(dst, o1 + 2, d2) in let _3 = wkr_sb(dst, o1 + 3, d3) in
  let _4 = wkr_sb(dst, o1 + 4, d4) in let _5 = wkr_sb(dst, o1 + 5, d5) in
  o1 + 6 + ((_0 + _1 + _2 + _3 + _4 + _5) & 0);

/// Iterative step helper for eq n.
effect(mmap) fn wpe_eq_n_step(c:int, i:int) -> int =
  wkr_r64(c, 16) != 0 ? c :
  (wkr_ub(wkr_r64(c, 0), i) != wkr_ub(wkr_r64(c, 8), i) ?
     (let _ = wkr_w64(c, 16, 1) in c + (_ & 0)) : c);

/// Return 1 if buffer range matches n, else 0.
effect(mmap) fn wpe_eq_n(a:int, b:int, n:int) -> int =
  n <= 0 ? 1 :
  (let c = wkr_mmap_rw(24) in
   let _0 = wkr_w64(c, 0, a) in let _1 = wkr_w64(c, 8, b) in let _2 = buf_set_u64(c, 16, 0) in
   let c1 = iterate(wpe_eq_n_step, n, c + ((_0 + _1 + _2) & 0)) in
   wkr_r64(c1, 16) == 0 ? 1 : 0);

/// Iterative step helper for find.
effect(mmap) fn wpe_find_step(c:int, i:int) -> int =
  wkr_r64(c, 32) >= 0 ? c :
  (let h = wkr_r64(c, 0) in let n = wkr_r64(c, 8) in let hl = wkr_r64(c, 16) in let nl = wkr_r64(c, 24) in
   i + nl <= hl ? (wpe_eq_n(h + i, n, nl) == 1 ? (let _ = wkr_w64(c, 32, i) in c + (_ & 0)) : c) : c);

/// Perform find (effect: mmap).
effect(mmap) fn wpe_find(hay:int, hl:int, needle:int, nl:int) -> int =
  (nl <= 0 || nl > hl) ? (0 - 1) :
  (let c = wkr_mmap_rw(40) in
   let _0 = wkr_w64(c, 0, hay) in let _1 = wkr_w64(c, 8, needle) in
   let _2 = wkr_w64(c, 16, hl) in let _3 = wkr_w64(c, 24, nl) in let _4 = wkr_w64(c, 32, 0 - 1) in
   let c1 = iterate(wpe_find_step, hl - nl + 1, c + ((_0 + _1 + _2 + _3 + _4) & 0)) in
   wkr_r64(c1, 32));

/// Iterative step helper for env.
effect(mmap) fn wpe_env_step(c:int, i:int) -> int =
  wkr_r64(c, 24) != 0 ? c :
  (let ep = wkr_r64(c, 0) in let p = wkr_r64(ep, i * 8) in
   p == 0 ? (let _ = wkr_w64(c, 24, 1) in c + (_ & 0)) :
   (let pref = wkr_r64(c, 8) in let pl = wkr_r64(c, 16) in
    wpe_eq_n(p, pref, pl) == 1 ?
      (let _ = wkr_w64(c, 24, 2) in let _2 = wkr_w64(c, 32, p + pl) in c + ((_ + _2) & 0)) : c));

/// Perform getenv (effect: mmap).
effect(mmap) fn wpe_getenv(pref:int, defv:int) -> int =
  let ep = cli_envp() in
  ep == 0 ? defv :
  (let pl = wpe_strlen(pref, 128) in
   let c = wkr_mmap_rw(40) in
   let _0 = wkr_w64(c, 0, ep) in let _1 = wkr_w64(c, 8, pref) in
   let _2 = wkr_w64(c, 16, pl) in let _3 = buf_set_u64(c, 24, 0) in let _4 = buf_set_u64(c, 32, 0) in
   let c1 = iterate(wpe_env_step, 512, c + ((_0 + _1 + _2 + _3 + _4) & 0)) in
   wkr_r64(c1, 24) == 2 ?
     (let v = wkr_r64(c1, 32) in wkr_ub(v, 0) == 0 ? defv : v) : defv);

/// Iterative step helper for parse uint.
effect(mmap) fn wpe_parse_uint_step(c:int, i:int) -> int =
  wkr_r64(c, 16) != 0 ? c :
  (let b = wkr_ub(wkr_r64(c, 0), i) in
   (b >= 48 && b <= 57) ?
     (let _ = wkr_w64(c, 8, wkr_r64(c, 8) * 10 + (b - 48)) in
      let _2 = wkr_w64(c, 24, wkr_r64(c, 24) + 1) in c + ((_ + _2) & 0)) :
     (let _ = wkr_w64(c, 16, 1) in c + (_ & 0)));

/// Parse uint from the input buffer or path.
effect(mmap) fn wpe_parse_uint(p:int, maxn:int) -> int =
  let c = wkr_mmap_rw(32) in
  let _0 = wkr_w64(c, 0, p) in let _1 = buf_set_u64(c, 8, 0) in
  let _2 = buf_set_u64(c, 16, 0) in let _3 = buf_set_u64(c, 24, 0) in
  let c1 = iterate(wpe_parse_uint_step, maxn, c + ((_0 + _1 + _2 + _3) & 0)) in
  wkr_r64(c1, 24) == 0 ? (0 - 1) : wkr_r64(c1, 8);

/// Iterative step helper for skip ws.
effect(mmap) fn wpe_skip_ws_step(c:int, i:int) -> int =
  wkr_r64(c, 16) != 0 ? c :
  (let p = wkr_r64(c, 0) in let pos = wkr_r64(c, 8) in let lim = wkr_r64(c, 24) in
   pos >= lim ? (let _ = wkr_w64(c, 16, 1) in c + (_ & 0)) :
   (let b = wkr_ub(p, pos) in
    (b == 32 || b == 9 || b == 10 || b == 13 || b == 58) ?
      (let _ = wkr_w64(c, 8, pos + 1) in c + (_ & 0)) :
      (let _ = wkr_w64(c, 16, 1) in c + (_ & 0))));

/// Advance index past ws.
effect(mmap) fn wpe_skip_ws(p:int, pos:int, lim:int) -> int =
  let c = wkr_mmap_rw(32) in
  let _0 = wkr_w64(c, 0, p) in let _1 = wkr_w64(c, 8, pos) in
  let _2 = buf_set_u64(c, 16, 0) in let _3 = wkr_w64(c, 24, lim) in
  let c1 = iterate(wpe_skip_ws_step, 128, c + ((_0 + _1 + _2 + _3) & 0)) in
  wkr_r64(c1, 8);

/// Iterative step helper for read qstr.
effect(mmap) fn wpe_read_qstr_step(c:int, i:int) -> int =
  wkr_r64(c, 32) != 0 ? c :
  (let src = wkr_r64(c, 0) in let lim = wkr_r64(c, 16) in let dst = wkr_r64(c, 8) in
   let m = wkr_r64(c, 24) in let pos = wkr_r64(c, 40) in
   (pos >= lim || i >= m - 1) ? (let _ = wkr_w64(c, 32, 1) in c + (_ & 0)) :
   (let b = wkr_ub(src, pos) in
    b == 34 ? (let _ = wkr_w64(c, 32, 1) in c + (_ & 0)) :
    (b == 92 ? (let _ = wkr_w64(c, 32, 2) in c + (_ & 0)) :
     (let _s = wkr_sb(dst, i, b) in let _p = wkr_w64(c, 40, pos + 1) in
      let _l = wkr_w64(c, 48, i + 1) in c + ((_s + _p + _l) & 0)))));

/// Perform json str (effect: mmap).
effect(mmap) fn wpe_json_str(buf:int, blen:int, key:int, dst:int, maxn:int) -> int =
  let kl = wpe_strlen(key, 64) in
  let ki = wpe_find(buf, blen, key, kl) in
  ki < 0 ? (0 - 1) :
  (let p1 = wpe_skip_ws(buf, ki + kl, blen) in
   (p1 >= blen || wkr_ub(buf, p1) != 34) ? (0 - 1) :
   (let c = wkr_mmap_rw(56) in
    let _0 = wkr_w64(c, 0, buf) in let _1 = wkr_w64(c, 8, dst) in
    let _2 = wkr_w64(c, 16, blen) in let _3 = wkr_w64(c, 24, maxn) in
    let _4 = buf_set_u64(c, 32, 0) in let _5 = wkr_w64(c, 40, p1 + 1) in let _6 = buf_set_u64(c, 48, 0) in
    let c1 = iterate(wpe_read_qstr_step, maxn, c + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0)) in
    let len = wkr_r64(c1, 48) in
    let _z = wkr_sb(dst, len, 0) in
    wkr_r64(c1, 32) == 2 ? (0 - 1) : (len + (_z & 0))));

/// Perform json int (effect: mmap).
effect(mmap) fn wpe_json_int(buf:int, blen:int, key:int) -> int =
  let kl = wpe_strlen(key, 64) in
  let ki = wpe_find(buf, blen, key, kl) in
  ki < 0 ? (0 - 1) :
  (let p1 = wpe_skip_ws(buf, ki + kl, blen) in
   p1 >= blen ? (0 - 1) : wpe_parse_uint(buf + p1, blen - p1));

/// Iterative step helper for line val.
effect(mmap) fn wpe_line_val_step(c:int, i:int) -> int =
  wkr_r64(c, 32) != 0 ? c :
  (let src = wkr_r64(c, 0) in let lim = wkr_r64(c, 16) in let dst = wkr_r64(c, 8) in
   let m = wkr_r64(c, 24) in let pos = wkr_r64(c, 40) in
   (pos >= lim || i >= m - 1) ? (let _ = wkr_w64(c, 32, 1) in c + (_ & 0)) :
   (let b = wkr_ub(src, pos) in
    (b == 10 || b == 13 || b == 0) ? (let _ = wkr_w64(c, 32, 1) in c + (_ & 0)) :
    (let _s = wkr_sb(dst, i, b) in let _p = wkr_w64(c, 40, pos + 1) in
     let _l = wkr_w64(c, 48, i + 1) in c + ((_s + _p + _l) & 0))));

/// Iterative step helper for find line.
effect(mmap) fn wpe_find_line_step(c:int, i:int) -> int =
  wkr_r64(c, 32) >= 0 ? c :
  (let h = wkr_r64(c, 0) in let n = wkr_r64(c, 8) in let hl = wkr_r64(c, 16) in let nl = wkr_r64(c, 24) in
   let at_bol = (i == 0 || wkr_ub(h, i - 1) == 10) ? 1 : 0 in
   (at_bol == 1 && i + nl <= hl && wpe_eq_n(h + i, n, nl) == 1) ?
     (let _ = wkr_w64(c, 32, i + nl) in c + (_ & 0)) : c);

/// Perform kv line (effect: mmap).
effect(mmap) fn wpe_kv_line(buf:int, blen:int, pref:int, dst:int, maxn:int) -> int =
  let pl = wpe_strlen(pref, 32) in
  let c0 = wkr_mmap_rw(40) in
  let _0 = wkr_w64(c0, 0, buf) in let _1 = wkr_w64(c0, 8, pref) in
  let _2 = wkr_w64(c0, 16, blen) in let _3 = wkr_w64(c0, 24, pl) in let _4 = wkr_w64(c0, 32, 0 - 1) in
  let c1 = iterate(wpe_find_line_step, blen, c0 + ((_0 + _1 + _2 + _3 + _4) & 0)) in
  let vpos = wkr_r64(c1, 32) in
  vpos < 0 ? (0 - 1) :
  (let c = wkr_mmap_rw(56) in
   let _a = wkr_w64(c, 0, buf) in let _b = wkr_w64(c, 8, dst) in
   let _d = wkr_w64(c, 16, blen) in let _e = wkr_w64(c, 24, maxn) in
   let _f = buf_set_u64(c, 32, 0) in let _g = wkr_w64(c, 40, vpos) in let _h = buf_set_u64(c, 48, 0) in
   let c2 = iterate(wpe_line_val_step, maxn, c + ((_a + _b + _d + _e + _f + _g + _h) & 0)) in
   let len = wkr_r64(c2, 48) in
   let _z = wkr_sb(dst, len, 0) in len + (_z & 0));

/// Iterative step helper for parse ipv4.
effect(mmap) fn wpe_parse_ipv4_step(c:int, i:int) -> int =
  wkr_r64(c, 32) != 0 ? c :
  (let p = wkr_r64(c, 0) in let pos = wkr_r64(c, 8) in let oct = wkr_r64(c, 16) in
   let cur = wkr_r64(c, 24) in let dig = wkr_r64(c, 40) in let b = wkr_ub(p, pos) in
   (b >= 48 && b <= 57) ?
     (let nv = cur * 10 + (b - 48) in
      nv > 255 ? (let _ = wkr_w64(c, 32, 2) in c + (_ & 0)) :
      (let _1 = wkr_w64(c, 8, pos + 1) in let _2 = wkr_w64(c, 24, nv) in
       let _3 = wkr_w64(c, 40, dig + 1) in c + ((_1 + _2 + _3) & 0))) :
   (b == 46 ?
     ((dig == 0 || oct >= 3) ? (let _ = wkr_w64(c, 32, 2) in c + (_ & 0)) :
      (let _s = wkr_sb(wkr_r64(c, 48), oct, cur) in
       let _1 = wkr_w64(c, 8, pos + 1) in let _2 = wkr_w64(c, 16, oct + 1) in
       let _3 = wkr_w64(c, 24, 0) in let _4 = wkr_w64(c, 40, 0) in c + ((_s + _1 + _2 + _3 + _4) & 0))) :
    ((b == 0 && dig > 0 && oct == 3) ?
      (let _s = wkr_sb(wkr_r64(c, 48), 3, cur) in let _f = wkr_w64(c, 32, 1) in c + ((_s + _f) & 0)) :
      (let _f = wkr_w64(c, 32, 2) in c + (_f & 0)))));

/// Parse ipv4 from the input buffer or path.
effect(mmap) fn wpe_parse_ipv4(p:int, out4:int) -> int =
  let c = wkr_mmap_rw(56) in
  let _0 = wkr_w64(c, 0, p) in let _1 = buf_set_u64(c, 8, 0) in
  let _2 = buf_set_u64(c, 16, 0) in let _3 = buf_set_u64(c, 24, 0) in
  let _4 = buf_set_u64(c, 32, 0) in let _5 = buf_set_u64(c, 40, 0) in let _6 = wkr_w64(c, 48, out4) in
  let c1 = iterate(wpe_parse_ipv4_step, 32, c + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0)) in
  wkr_r64(c1, 32) == 1 ? 1 : 0;

/// Read file from the input buffer or path.
effect(openat, read, close, mmap) fn wpe_read_file(path:int, buf:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (0 - 1) :
  (let n = wkr_read(fd, buf, cap - 1) in
   let _c = wkr_close(fd) in
   n < 0 ? (0 - 1) : (let _z = wkr_sb(buf, n, 0) in n + (_z & 0)));

/// Predicate checking whether root holds.
effect(openat, read, close, mmap) fn wpe_is_root() -> int =
  let p = wkr_mmap_rw(32) in let _p = ws_proc_stat(p) in
  let buf = wkr_mmap_rw(4096) in
  let n = wpe_read_file(p, buf, 4096) in
  n <= 0 ? 0 :
  (let pref = wkr_mmap_rw(16) in let _ = ws_uid_pref(pref) in
   let val = wkr_mmap_rw(64) in
   let vl = wpe_kv_line(buf, n, pref, val, 64) in
   vl <= 0 ? 0 :
   (let ruid = wpe_parse_uint(val, vl) in
    ruid == 0 ? 1 : 0));

/// Iterative step helper for dirname.
effect(mmap) fn wpe_dirname_step(ctx:int, i:int) -> int =
  wkr_ub(wkr_r64(ctx, 0), i) == 47 ? (let _ = wkr_w64(ctx, 8, i) in ctx + (_ & 0)) : ctx;

/// Perform dirname (effect: mmap).
effect(mmap) fn wpe_dirname(path:int, dst:int) -> int =
  let n = wpe_strlen(path, 512) in
  let c = wkr_mmap_rw(24) in
  let _0 = wkr_w64(c, 0, path) in let _1 = wkr_w64(c, 8, 0 - 1) in
  let _c = wpe_copy(dst, path, n) in
  let r = iterate(wpe_dirname_step, n, c + ((_0 + _1 + _c) & 0)) in
  let sl = wkr_r64(r, 8) in
  sl <= 0 ? (let _a = buf_set_u64(dst, 0, 47) in 1) :
  (let _z = wkr_sb(dst, sl, 0) in sl + (_z & 0));

/// Perform tcp check (effect: net_tcp, poll, close, mmap).
effect(net_tcp, poll, close, mmap) fn wpe_tcp_check(host:int, port:int, ms:int) -> int =
  let ip4 = wkr_mmap_rw(8) in
  wpe_parse_ipv4(host, ip4) == 0 ? 0 :
  (let fd = wpe_socket_tcp_nb() in
   fd < 0 ? 0 :
   (let sa = wkr_mmap_rw(16) in
    let _f0 = buf_set_u64(sa, 0, 2) in
    let _pt = wpe_u16_be(sa, 2, port) in
    let _a0 = wkr_sb(sa, 4, wkr_ub(ip4, 0)) in let _a1 = wkr_sb(sa, 5, wkr_ub(ip4, 1)) in
    let _a2 = wkr_sb(sa, 6, wkr_ub(ip4, 2)) in let _a3 = wkr_sb(sa, 7, wkr_ub(ip4, 3)) in
    let r1 = wpe_connect(fd, sa, 16) in
    r1 == 0 ? (let _c = wkr_close(fd) in 1) :
    (r1 != (0 - 115) ? (let _c = wkr_close(fd) in 0) :
     (let pfd = wkr_mmap_rw(16) in
      let _p0 = wkr_sb(pfd, 0, fd & 255) in let _p1 = wkr_sb(pfd, 1, (fd >> 8) & 255) in
      let _p2 = wkr_sb(pfd, 2, (fd >> 16) & 255) in let _p3 = wkr_sb(pfd, 3, (fd >> 24) & 255) in
      let _p4 = buf_set_u64(pfd, 4, 4) in
      let pr = wpe_poll(pfd, 1, ms) in
      let r2 = pr > 0 ? wpe_connect(fd, sa, 16) : (0 - 1) in
      let _c = wkr_close(fd) in
      (r2 == 0 || r2 == (0 - 106)) ? 1 : 0))));

/// Perform sleep 1s (effect: nanosleep, mmap).
effect(nanosleep, mmap) fn wpe_sleep_1s() -> int =
  let ts = wkr_mmap_rw(16) in
  let _0 = buf_set_u64(ts, 0, 1) in let _1 = buf_set_u64(ts, 8, 0) in
  wpe_nanosleep(ts);

/// Build proxy url in the working buffer.
effect(mmap) fn wpe_build_proxy_url(host:int, port:int, dst:int) -> int =
  let hp = wkr_mmap_rw(16) in let _ = ws_http_pref(hp) in
  let o1 = wpe_app_cstr(dst, 0, hp, 16) in
  let o2 = wpe_app_cstr(dst, o1, host, 64) in
  let o3 = wpe_app_byte(dst, o2, 58) in
  let o4 = wpe_app_uint(dst, o3, port) in
  let _z = wkr_sb(dst, o4, 0) in o4 + (_z & 0);

/// Perform curl once (effect: proc, read, close, mmap).
effect(proc, read, close, mmap) fn wpe_curl_once(argv:int, out_buf:int, cap:int) -> int =
  let pf = wkr_mmap_rw(16) in
  let pr = wkr_pipe2(pf) in
  pr != 0 ? (1 << 32) :
  (let rfd = wkr_i32(pf, 0) in let wfd = wkr_i32(pf, 4) in
   let pid = wkr_fork() in
   pid < 0 ? (let _c1 = wkr_close(rfd) in let _c2 = wkr_close(wfd) in (1 << 32)) :
   pid == 0 ?
     (let _c1 = wkr_close(rfd) in
      let _d1 = wkr_dup2(wfd, 1) in
      let _c2 = wfd != 1 ? wkr_close(wfd) : 0 in
      let bin = wkr_mmap_rw(32) in let _b = ws_curl_bin(bin) in
      let ep = wkr_mmap_rw(16) in let _e0 = buf_set_u64(ep, 0, 0) in
      let _ex = wkr_execve(bin, argv, ep) in
      wkr_exit(127)) :
     (let _c2 = wkr_close(wfd) in
      let n = wkr_read(rfd, out_buf, cap - 1) in
      let _c1 = wkr_close(rfd) in
      let st = wkr_mmap_rw(16) in
      let _w = wkr_wait4(pid, st) in
      let rc = wkr_exit_from_status(wkr_i32(st, 0)) in
      let len = n > 0 ? n : 0 in
      let _z = wkr_sb(out_buf, len, 0) in
      (rc << 32) | (len + (_z & 0))));

/// Perform curl retry (effect: proc, read, close, mmap, nanosleep).
effect(proc, read, close, mmap, nanosleep) fn wpe_curl_retry(argv:int, out_buf:int, cap:int) -> int =
  let r1 = wpe_curl_once(argv, out_buf, cap) in
  let rc1 = r1 >> 32 in
  rc1 == 0 ? r1 :
  (let _s = wpe_sleep_1s() in
   wpe_curl_once(argv, out_buf, cap));

/// Perform say (effect: write, mmap).
effect(write, mmap) fn wpe_say(fd:int, msg:int) -> int =
  wkr_write(fd, msg, wpe_strlen(msg, 256));

/// Parse sel from the input buffer or path.
effect(mmap) fn wpe_parse_sel(buf:int, len:int, cc_d:int, ex_d:int, gn_d:int) -> int =
  let sc_k = wkr_mmap_rw(16) in let _0 = ws_schema_k(sc_k) in
  let sc_v = wkr_mmap_rw(64) in let _1 = ws_schema_v(sc_v) in
  let sc_o = wkr_mmap_rw(64) in
  let sl = wpe_json_str(buf, len, sc_k, sc_o, 64) in
  (sl <= 0 || wkr_streq(sc_o, sc_v, 48) == 0) ? (0 - 1) :
  (let ca_k = wkr_mmap_rw(16) in let _2 = ws_carrier_k(ca_k) in
   let ca_v = wkr_mmap_rw(16) in let _3 = ws_carrier_v(ca_v) in
   let ca_o = wkr_mmap_rw(32) in
   let cl = wpe_json_str(buf, len, ca_k, ca_o, 32) in
   (cl <= 0 || wkr_streq(ca_o, ca_v, 16) == 0) ? (0 - 1) :
   (let pk = wkr_mmap_rw(16) in let _4 = ws_port_k(pk) in
    let port = wpe_json_int(buf, len, pk) in
    (port < 1024 || port > 65535) ? (0 - 1) :
    (let ck = wkr_mmap_rw(16) in let _5 = ws_cc_k(ck) in
     let ek = wkr_mmap_rw(16) in let _6 = ws_exit_k(ek) in
     let gk = wkr_mmap_rw(32) in let _7 = ws_gen_k(gk) in
     let _c = wpe_json_str(buf, len, ck, cc_d, 16) in
     let _e = wpe_json_str(buf, len, ek, ex_d, 128) in
     let _g = wpe_json_str(buf, len, gk, gn_d, 64) in
     port + ((_c + _e + _g) & 0))));

/// Load sel from the input buffer or path.
effect(openat, read, close, mmap) fn wpe_load_sel(sel_p:int, cc_d:int, ex_d:int, gn_d:int) -> int =
  let buf = wkr_mmap_rw(8192) in
  let n = wpe_read_file(sel_p, buf, 8192) in
  n <= 0 ? (0 - 1) : wpe_parse_sel(buf, n, cc_d, ex_d, gn_d);

/// Probe trace and return health result.
effect(proc, read, close, mmap, nanosleep) fn wpe_probe_trace(proxy_url:int, trace_url:int, ip_d:int, wp_d:int, co_d:int) -> int =
  let a0 = wkr_mmap_rw(16) in let _0 = ws_curl_a0(a0) in
  let a1 = wkr_mmap_rw(16) in let _1 = ws_fs(a1) in
  let a2 = wkr_mmap_rw(16) in let _2 = ws_x(a2) in
  let a4 = wkr_mmap_rw(32) in let _4 = ws_ct(a4) in
  let a5 = wkr_mmap_rw(16) in let _5 = ws_8(a5) in
  let a6 = wkr_mmap_rw(16) in let _6 = ws_mt(a6) in
  let a7 = wkr_mmap_rw(16) in let _7 = ws_12(a7) in
  let av = wkr_mmap_rw(80) in
  let _v0 = wkr_w64(av, 0, a0) in let _v1 = wkr_w64(av, 8, a1) in
  let _v2 = wkr_w64(av, 16, a2) in let _v3 = wkr_w64(av, 24, proxy_url) in
  let _v4 = wkr_w64(av, 32, a4) in let _v5 = wkr_w64(av, 40, a5) in
  let _v6 = wkr_w64(av, 48, a6) in let _v7 = wkr_w64(av, 56, a7) in
  let _v8 = wkr_w64(av, 64, trace_url) in let _v9 = buf_set_u64(av, 72, 0) in
  let tb = wkr_mmap_rw(4096) in
  let res = wpe_curl_retry(av, tb, 4096) in
  let rc = res >> 32 in
  rc != 0 ? 9 :
  (let tl = res & 4294967295 in
   let pi = wkr_mmap_rw(16) in let _i = ws_ip_pref(pi) in
   let pw = wkr_mmap_rw(16) in let _w = ws_warp_pref(pw) in
   let pc = wkr_mmap_rw(16) in let _c = ws_colo_pref(pc) in
   let il = wpe_kv_line(tb, tl, pi, ip_d, 64) in
   let _wl = wpe_kv_line(tb, tl, pw, wp_d, 32) in
   let _cl = wpe_kv_line(tb, tl, pc, co_d, 32) in
   il <= 0 ? 6 : 0);

effect(openat, read, write, close, mmap, fs_rw, rename, unlinkat, clock_gettime, proc)
/// Write state into the target buffer or fd.
fn wpe_write_state(st_p:int, host:int, port:int, cc:int, ex:int, gn:int, ip:int, wp:int, co:int) -> int =
  let ts = wkr_mmap_rw(16) in let _ct = wpe_clock_rt(ts) in
  let sec = wkr_r64(ts, 0) in let nsec = wkr_r64(ts, 8) in
  let pid = wpe_getpid() in
  let tp = wkr_mmap_rw(640) in
  let t1 = wpe_app_cstr(tp, 0, st_p, 512) in
  let sx = wkr_mmap_rw(16) in let _sx = ws_next_suf(sx) in
  let t2 = wpe_app_cstr(tp, t1, sx, 16) in
  let t3 = wpe_app_uint(tp, t2, pid) in
  let _tz = wkr_sb(tp, t3, 0) in
  let jb = wkr_mmap_rw(1024) in
  let j0 = wa_j1(jb, 0) in
  let j1 = wpe_app_cstr(jb, j0, gn, 64) in
  let j2 = wa_j2(jb, j1) in
  let j3 = wpe_app_cstr(jb, j2, co, 32) in
  let j4 = wa_j3(jb, j3) in
  let j5 = wpe_app_cstr(jb, j4, wp, 32) in
  let j6 = wa_j4(jb, j5) in
  let j7 = wpe_app_cstr(jb, j6, ip, 64) in
  let j8 = wa_j5(jb, j7) in
  let j9 = wpe_app_cstr(jb, j8, ex, 128) in
  let j10 = wa_j6(jb, j9) in
  let j11 = wpe_app_cstr(jb, j10, host, 64) in
  let j12 = wpe_app_byte(jb, j11, 58) in
  let j13 = wpe_app_uint(jb, j12, port) in
  let j14 = wa_j7(jb, j13) in
  let j15 = wpe_app_uint(jb, j14, sec) in
  let j16 = wpe_app_usec6(jb, j15, nsec) in
  let j17 = wa_j8(jb, j16) in
  let j18 = wpe_app_cstr(jb, j17, cc, 16) in
  let j19 = wa_j9(jb, j18) in
  let fd = wpe_open_wr_nf(tp, 420) in
  fd < 0 ? 2 :
  (let _w = wkr_write(fd, jb, j19) in
   let _m = wpe_fchmod(fd, 420) in
   let _c = wkr_close(fd) in
   let _rn = wpe_rename(tp, st_p) in
   _rn < 0 ? (let _u = wpe_unlink(tp) in 2) : 0);

/// Emit diagnostic output for print ok.
effect(write, mmap) fn wpe_print_ok(host:int, port:int, cc:int, ip:int) -> int =
  let un = wkr_mmap_rw(16) in let _u = ws_unknown(un) in
  let ccv = wkr_ub(cc, 0) == 0 ? un : cc in
  let ob = wkr_mmap_rw(512) in
  let o0 = wa_ok1(ob, 0) in
  let o1 = wpe_app_cstr(ob, o0, host, 64) in
  let o2 = wpe_app_byte(ob, o1, 58) in
  let o3 = wpe_app_uint(ob, o2, port) in
  let o4 = wa_ok2(ob, o3) in
  let o5 = wpe_app_cstr(ob, o4, ccv, 16) in
  let o6 = wa_ok3(ob, o5) in
  let o7 = wpe_app_cstr(ob, o6, ip, 64) in
  let o8 = wa_ok4(ob, o7) in
  wkr_write(1, ob, o8);

effect(openat, read, write, close, mmap, fs_rw, proc, net_tcp, poll, nanosleep, clock_gettime, rename, unlinkat)
/// Probe openai commit and return health result.
fn wpe_probe_openai_commit(st_p:int, host:int, port:int, proxy_url:int, oai_url:int, cc:int, ex:int, gn:int, ip:int, wp:int, co:int) -> int =
  let pid = wpe_getpid() in
  let pp = wkr_mmap_rw(640) in
  let p1 = wpe_app_cstr(pp, 0, st_p, 512) in
  let sx = wkr_mmap_rw(16) in let _sx = ws_tmp_body(sx) in
  let p2 = wpe_app_cstr(pp, p1, sx, 16) in
  let p3 = wpe_app_uint(pp, p2, pid) in
  let _pz = wkr_sb(pp, p3, 0) in
  let a0 = wkr_mmap_rw(16) in let _0 = ws_curl_a0(a0) in
  let a1 = wkr_mmap_rw(16) in let _1 = ws_s(a1) in
  let a2 = wkr_mmap_rw(16) in let _2 = ws_x(a2) in
  let a4 = wkr_mmap_rw(32) in let _4 = ws_ct(a4) in
  let a5 = wkr_mmap_rw(16) in let _5 = ws_8(a5) in
  let a6 = wkr_mmap_rw(16) in let _6 = ws_mt(a6) in
  let a7 = wkr_mmap_rw(16) in let _7 = ws_12(a7) in
  let a8 = wkr_mmap_rw(8) in let _8 = ws_o(a8) in
  let a10 = wkr_mmap_rw(8) in let _10 = ws_w(a10) in
  let a11 = wkr_mmap_rw(32) in let _11 = ws_fmt_code(a11) in
  let av = wkr_mmap_rw(112) in
  let _v0 = wkr_w64(av, 0, a0) in let _v1 = wkr_w64(av, 8, a1) in
  let _v2 = wkr_w64(av, 16, a2) in let _v3 = wkr_w64(av, 24, proxy_url) in
  let _v4 = wkr_w64(av, 32, a4) in let _v5 = wkr_w64(av, 40, a5) in
  let _v6 = wkr_w64(av, 48, a6) in let _v7 = wkr_w64(av, 56, a7) in
  let _v8 = wkr_w64(av, 64, a8) in let _v9 = wkr_w64(av, 72, pp) in
  let _v10 = wkr_w64(av, 80, a10) in let _v11 = wkr_w64(av, 88, a11) in
  let _v12 = wkr_w64(av, 96, oai_url) in let _v13 = buf_set_u64(av, 104, 0) in
  let cb = wkr_mmap_rw(64) in
  let res = wpe_curl_retry(av, cb, 64) in
  let rc = res >> 32 in
  rc != 0 ? (let _u = wpe_unlink(pp) in let em = wkr_mmap_rw(64) in let _ = ws_e_retry(em) in let _s = wpe_say(2, em) in 9) :
  (let code = wpe_parse_uint(cb, res & 4294967295) in
   let body = wkr_mmap_rw(4096) in
   let bl = wpe_read_file(pp, body, 4096) in
   let _u = wpe_unlink(pp) in
   let gn_s = wkr_mmap_rw(64) in let _g = ws_geo_err(gn_s) in
   let gl = wpe_strlen(gn_s, 64) in
   (code == 403 && bl > 0 && wpe_find(body, bl, gn_s, gl) >= 0) ?
     (let em = wkr_mmap_rw(64) in let _ = ws_e_geo(em) in let _s = wpe_say(2, em) in 7) :
   (code != 401 ?
     (let em = wkr_mmap_rw(64) in let _ = ws_e_oai(em) in let _s = wpe_say(2, em) in
      let _s2 = wkr_write(2, cb, res & 4294967295) in
      let nl = wkr_mmap_rw(4) in let _n = wkr_sb(nl, 0, 10) in let _s3 = wkr_write(2, nl, 1) in
      let _b2 = bl > 0 ? wkr_write(2, body, bl > 240 ? 240 : bl) : 0 in 8) :
   (let wr = wpe_write_state(st_p, host, port, cc, ex, gn, ip, wp, co) in
    wr != 0 ? wr : (let _p = wpe_print_ok(host, port, cc, ip) in 0))));

effect(openat, fstat, fs_rw, proc, read, write, close, mmap, net_tcp, poll, nanosleep, clock_gettime, mkdirat, rename, unlinkat)
/// Return run value.
fn wpe_run() -> int =
  wpe_is_root() == 0 ? (let em = wkr_mmap_rw(64) in let _ = ws_e_root(em) in let _s = wpe_say(2, em) in 2) :
  (let curl_p = wkr_mmap_rw(32) in let _cb = ws_curl_bin(curl_p) in
   wkr_check_exec(curl_p) == 0 ? (let em = wkr_mmap_rw(32) in let _ = ws_e_curl(em) in let _s = wpe_say(2, em) in 3) :
   (let d_st = wkr_mmap_rw(64) in let _0 = ws_def_state(d_st) in
    let d_sl = wkr_mmap_rw(64) in let _1 = ws_def_sel(d_sl) in
    let d_ho = wkr_mmap_rw(32) in let _2 = ws_def_host(d_ho) in
    let d_oa = wkr_mmap_rw(64) in let _3 = ws_def_oai(d_oa) in
    let d_tr = wkr_mmap_rw(64) in let _4 = ws_def_trace(d_tr) in
    let e_st = wkr_mmap_rw(32) in let _5 = ws_env_state(e_st) in
    let e_sl = wkr_mmap_rw(48) in let _6 = ws_env_sel(e_sl) in
    let e_ho = wkr_mmap_rw(32) in let _7 = ws_env_host(e_ho) in
    let e_oa = wkr_mmap_rw(48) in let _8 = ws_env_oai(e_oa) in
    let e_tr = wkr_mmap_rw(32) in let _9 = ws_env_trace(e_tr) in
    let st_p = wpe_getenv(e_st, d_st) in
    let sl_p = wpe_getenv(e_sl, d_sl) in
    let host = wpe_getenv(e_ho, d_ho) in
    let oai_u = wpe_getenv(e_oa, d_oa) in
    let tr_u = wpe_getenv(e_tr, d_tr) in
    let dir = wkr_mmap_rw(512) in let _dn = wpe_dirname(st_p, dir) in
    let _mk = wpe_mkdir(dir, 493) in
    let cc = wkr_mmap_rw(32) in let ex = wkr_mmap_rw(128) in let gn = wkr_mmap_rw(64) in
    let port = wpe_load_sel(sl_p, cc, ex, gn) in
    port < 0 ? (let em = wkr_mmap_rw(64) in let _ = ws_e_sel(em) in let _s = wpe_say(2, em) in 4) :
    (wpe_tcp_check(host, port, 3000) == 0 ?
      (let em = wkr_mmap_rw(64) in let _ = ws_e_tcp(em) in let _s = wpe_say(2, em) in 5) :
     (let pu = wkr_mmap_rw(128) in let _pu = wpe_build_proxy_url(host, port, pu) in
      let ip = wkr_mmap_rw(64) in let wp = wkr_mmap_rw(32) in let co = wkr_mmap_rw(32) in
      let tr = wpe_probe_trace(pu, tr_u, ip, wp, co) in
      tr == 9 ? (let em = wkr_mmap_rw(64) in let _ = ws_e_retry(em) in let _s = wpe_say(2, em) in 9) :
      (tr == 6 ? (let em = wkr_mmap_rw(64) in let _ = ws_e_ip(em) in let _s = wpe_say(2, em) in 6) :
       wpe_probe_openai_commit(st_p, host, port, pu, oai_u, cc, ex, gn, ip, wp, co))))));

/// Perform selftest (effect: write, mmap).
effect(write, mmap) fn wpe_selftest() -> int =
  let j_ok = wkr_mmap_rw(256) in let jl = ws_st_json_ok(j_ok) in
  let cc = wkr_mmap_rw(32) in let ex = wkr_mmap_rw(128) in let gn = wkr_mmap_rw(64) in
  let p_ok = wpe_parse_sel(j_ok, jl, cc, ex, gn) in
  let t1 = p_ok == 28431 ? 1 : 0 in
  let j_bad = wkr_mmap_rw(128) in let jbl = ws_st_json_bad(j_bad) in
  let t2 = wpe_parse_sel(j_bad, jbl, cc, ex, gn) == (0 - 1) ? 1 : 0 in
  let tr = wkr_mmap_rw(128) in let tl = ws_st_trace(tr) in
  let ip = wkr_mmap_rw(64) in let wp = wkr_mmap_rw(32) in let co = wkr_mmap_rw(32) in
  let pi = wkr_mmap_rw(16) in let _ = ws_ip_pref(pi) in
  let il = wpe_kv_line(tr, tl, pi, ip, 64) in
  let t3 = il == 15 ? 1 : 0 in
  let ip4 = wkr_mmap_rw(8) in
  let ho = wkr_mmap_rw(32) in let _h = ws_def_host(ho) in
  let t4 = (wpe_parse_ipv4(ho, ip4) == 1 && wkr_ub(ip4, 0) == 169 && wkr_ub(ip4, 3) == 2) ? 1 : 0 in
  let u = wkr_mmap_rw(16) in let _u = ws_st_401(u) in
  let t5 = wpe_parse_uint(u, 8) == 401 ? 1 : 0 in
  let g1 = wkr_mmap_rw(64) in let gl = ws_geo_err(g1) in
  let t6 = wpe_find(g1, gl, g1, gl) == 0 ? 1 : 0 in
  let b1 = wkr_mmap_rw(32) in let b1l = wpe_app_uint(b1, 0, 28431) in
  let t7 = b1l == 5 ? 1 : 0 in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 + t7 in
  ok == 7 ? (let m = wkr_mmap_rw(64) in let _ = ws_st_pass(m) in let _w = wpe_say(1, m) in 0) :
            (let m = wkr_mmap_rw(64) in let _ = ws_st_fail(m) in let _w = wpe_say(2, m) in 1);

// --- MYVPN-ARTIFACT-RETENTION READ-ONLY AUDIT (pure-GS, zero-libc, non-recursive) ---
// Family codes: 0=other, 1=windows, 2=android-stable, 3=android-canary,
// 4=android-arm64, 5=android-other, 6=dev-apk, 7=dev-dex, 8=temp-upload,
// 9=temp-tv-link, 10=large-backup.

/// Perform s flag audit (effect: mmap).
effect(mmap) fn mvr_s_flag_audit(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 3273677633290579245) in let _w1 = buf_set_u64(p, 8, 8028075828261971314) in let _w2 = buf_set_u64(p, 16, 8462876649416043886) in let _s3 = buf_set_u64(p, 24, 110) in 25;
/// Perform s flag root (effect: mmap).
effect(mmap) fn mvr_s_flag_root(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 128021959945517) in 6;
/// Perform s flag st (effect: mmap).
effect(mmap) fn mvr_s_flag_st(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 3273677633290579245) in let _w1 = buf_set_u64(p, 8, 8028075828261971314) in let _w2 = buf_set_u64(p, 16, 7310580710873705838) in let _s3 = buf_set_u64(p, 24, 29811) in 26;
/// Perform s def root (effect: mmap).
effect(mmap) fn mvr_s_def_root(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8608480258408150575) in let _w1 = buf_set_u64(p, 8, 8103716722239105071) in let _s2 = buf_set_u64(p, 16, 110) in 17;
/// Perform s dev dir (effect: mmap).
effect(mmap) fn mvr_s_dev_dir(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7598824232980997476) in let _s1 = buf_set_u64(p, 8, 495873909094) in 13;
/// Perform s win pref (effect: mmap).
effect(mmap) fn mvr_s_win_pref(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7599592848567466349) in let _w1 = buf_set_u64(p, 8, 7310236594100724846) in let _s2 = buf_set_u64(p, 16, 507568485748) in 21;
/// Perform s exe (effect: mmap).
effect(mmap) fn mvr_s_exe(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 1702389038) in 4;
/// Perform s apk (effect: mmap).
effect(mmap) fn mvr_s_apk(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 1802527022) in 4;
/// Perform s dex (effect: mmap).
effect(mmap) fn mvr_s_dex(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 2019910702) in 4;
/// Perform s tmp (effect: mmap).
effect(mmap) fn mvr_s_tmp(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 1886221358) in 4;
/// Perform s myvpn pref (effect: mmap).
effect(mmap) fn mvr_s_myvpn_pref(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 49952356465005) in 6;
/// Perform s upload pref (effect: mmap).
effect(mmap) fn mvr_s_upload_pref(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 3270846360566396206) in let _s1 = wkr_sb(p, 8, 0) in 8;
/// Perform s tv pref (effect: mmap).
effect(mmap) fn mvr_s_tv_pref(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7741240722836583470) in let _s1 = buf_set_u64(p, 8, 45) in 9;
/// Perform s tv mid (effect: mmap).
effect(mmap) fn mvr_s_tv_mid(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8371468711654681901) in let _s1 = buf_set_u64(p, 8, 118) in 9;
/// Perform s tv latest (effect: mmap).
effect(mmap) fn mvr_s_tv_latest(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 32777976879868973) in 7;
/// Perform s canary (effect: mmap).
effect(mmap) fn mvr_s_canary(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 133532167856483) in 6;
/// Perform s arm64 (effect: mmap).
effect(mmap) fn mvr_s_arm64(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 224251441761) in 5;
/// Perform s auto upd (effect: mmap).
effect(mmap) fn mvr_s_auto_upd(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7237413439188268385) in let _s1 = buf_set_u64(p, 8, 6648929) in 11;
/// Perform s upd (effect: mmap).
effect(mmap) fn mvr_s_upd(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 111550524584053) in 6;
/// Perform s bak (effect: mmap).
effect(mmap) fn mvr_s_bak(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 1801544238) in 4;
/// Perform s fa0 (effect: mmap).
effect(mmap) fn mvr_s_fa0(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7590585511334803789) in let _w1 = buf_set_u64(p, 8, 7301229394845983854) in let _w2 = buf_set_u64(p, 16, 28561348613928308) in 23;
/// Perform s fa1 (effect: mmap).
effect(mmap) fn mvr_s_fa1(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7599592848567466349) in let _w1 = buf_set_u64(p, 8, 7310236594100724846) in let _w2 = buf_set_u64(p, 16, 28561348613928308) in 23;
/// Perform s fa2 (effect: mmap).
effect(mmap) fn mvr_s_fa2(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7590585511334803789) in let _w1 = buf_set_u64(p, 8, 8675391330659034222) in let _s2 = buf_set_u64(p, 16, 101) in 17;
/// Perform s fa3 (effect: mmap).
effect(mmap) fn mvr_s_fa3(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8097804656856955245) in let _s1 = buf_set_u64(p, 8, 107) in 9;
/// Perform s fa4 (effect: mmap).
effect(mmap) fn mvr_s_fa4(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7020035871520225645) in let _w1 = buf_set_u64(p, 8, 7741794611599992180) in let _s2 = wkr_sb(p, 16, 0) in 16;
/// Perform s fa5 (effect: mmap).
effect(mmap) fn mvr_s_fa5(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8241918745421183341) in let _w1 = buf_set_u64(p, 8, 30241385197352557) in 15;
/// Perform s fa6 (effect: mmap).
effect(mmap) fn mvr_s_fa6(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8535497146130397549) in let _s1 = buf_set_u64(p, 8, 1802527022) in 12;
/// Perform s fa7 (effect: mmap).
effect(mmap) fn mvr_s_fa7(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8535497146130397549) in let _w1 = buf_set_u64(p, 8, 3347427302624554029) in let _s2 = buf_set_u64(p, 16, 7041121) in 19;
/// Perform s fa8 (effect: mmap).
effect(mmap) fn mvr_s_fa8(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 3275092674338515319) in let _w1 = buf_set_u64(p, 8, 7651164367473635445) in let _s2 = buf_set_u64(p, 16, 7237491) in 19;
/// Perform s fa9 (effect: mmap).
effect(mmap) fn mvr_s_fa9(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 3270855156759293537) in let _w1 = buf_set_u64(p, 8, 7651164367473635445) in let _s2 = buf_set_u64(p, 16, 7237491) in 19;
/// Perform s fa10 (effect: mmap).
effect(mmap) fn mvr_s_fa10(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8388005400609582697) in let _s1 = buf_set_u64(p, 8, 27757) in 10;
/// Perform s st pass (effect: mmap).
effect(mmap) fn mvr_s_st_pass(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 5065499905268799053) in let _w1 = buf_set_u64(p, 8, 5999164549001069908) in let _s2 = buf_set_u64(p, 16, 11236426653779) in 22;
/// Perform s st fail (effect: mmap).
effect(mmap) fn mvr_s_st_fail(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 5065499905268799053) in let _w1 = buf_set_u64(p, 8, 5278577613505512788) in let _s2 = buf_set_u64(p, 16, 2636) in 18;
/// Perform s err root (effect: mmap).
effect(mmap) fn mvr_s_err_root(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7018360988809241211) in let _w1 = buf_set_u64(p, 8, 7237123119748838252) in let _w2 = buf_set_u64(p, 16, 7233174017408639589) in let _w3 = buf_set_u64(p, 24, 8458146550293360479) in let _w4 = buf_set_u64(p, 32, 8243032265923520868) in let _w5 = buf_set_u64(p, 40, 7017490277454737266) in let _w6 = buf_set_u64(p, 48, 7309464650988351086) in let _w7 = buf_set_u64(p, 56, 9016897425909112686) in let _s8 = buf_set_u64(p, 64, 10) in 65;
/// Perform s j0 (effect: mmap).
effect(mmap) fn mvr_s_j0(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8247280737127965307) in let _w1 = buf_set_u64(p, 8, 7306087010017240437) in let _w2 = buf_set_u64(p, 16, 6873726019608656418) in let _w3 = buf_set_u64(p, 24, 7238799038754877039) in let _w4 = buf_set_u64(p, 32, 8029762151719793769) in let _s5 = buf_set_u64(p, 40, 574235252) in 44;
/// Perform s j1 (effect: mmap).
effect(mmap) fn mvr_s_j1(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7453285195679149090) in let _w1 = buf_set_u64(p, 8, 8026363845708245358) in let _s2 = buf_set_u64(p, 16, 249686158965) in 21;
/// Perform s j2 (effect: mmap).
effect(mmap) fn mvr_s_j2(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8606207838306902572) in let _w1 = buf_set_u64(p, 8, 2482730745246998387) in let _s2 = buf_set_u64(p, 16, 58) in 17;
/// Perform s j3 (effect: mmap).
effect(mmap) fn mvr_s_j3(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7597416872071471660) in let _w1 = buf_set_u64(p, 8, 7308324466020540260) in let _w2 = buf_set_u64(p, 16, 4189038621173441375) in let _s3 = wkr_sb(p, 24, 0) in 24;
/// Perform s j4 (effect: mmap).
effect(mmap) fn mvr_s_j4(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7597416872071471660) in let _w1 = buf_set_u64(p, 8, 8751164152642494308) in let _w2 = buf_set_u64(p, 16, 4189038621173441375) in let _s3 = wkr_sb(p, 24, 0) in 24;
/// Perform s j5 (effect: mmap).
effect(mmap) fn mvr_s_j5(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7597416872071471660) in let _w1 = buf_set_u64(p, 8, 6860167976090427236) in let _w2 = buf_set_u64(p, 16, 16363432113958755) in 23;
/// Perform s j6 (effect: mmap).
effect(mmap) fn mvr_s_j6(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7597416872071471660) in let _w1 = buf_set_u64(p, 8, 6877671080252628836) in let _w2 = buf_set_u64(p, 16, 16363432113958755) in 23;
/// Perform s j7 (effect: mmap).
effect(mmap) fn mvr_s_j7(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8097858567100703276) in let _w1 = buf_set_u64(p, 8, 2482730745246998379) in let _s2 = buf_set_u64(p, 16, 58) in 17;
/// Perform s j8 (effect: mmap).
effect(mmap) fn mvr_s_j8(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7306069457613627948) in let _w1 = buf_set_u64(p, 8, 2482730745246998392) in let _s2 = buf_set_u64(p, 16, 58) in 17;
/// Perform s j9 (effect: mmap).
effect(mmap) fn mvr_s_j9(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8457602240380936748) in let _w1 = buf_set_u64(p, 8, 8026363845640416368) in let _s2 = buf_set_u64(p, 16, 249686158965) in 21;
/// Perform s j10 (effect: mmap).
effect(mmap) fn mvr_s_j10(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8385544646343008812) in let _w1 = buf_set_u64(p, 8, 7160560054501662582) in let _s2 = buf_set_u64(p, 16, 63919656695151) in 22;
/// Perform s j11 (effect: mmap).
effect(mmap) fn mvr_s_j11(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 6874014147209339436) in let _w1 = buf_set_u64(p, 8, 7160565582157537634) in let _s2 = buf_set_u64(p, 16, 63919656695151) in 22;
/// Perform s j12 (effect: mmap).
effect(mmap) fn mvr_s_j12(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 6875977883801887276) in let _w1 = buf_set_u64(p, 8, 8820702735711298930) in let _w2 = buf_set_u64(p, 16, 8315180351699772517) in let _s3 = buf_set_u64(p, 24, 14882) in 26;
/// Perform s j13 (effect: mmap).
effect(mmap) fn mvr_s_j13(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 6877671080252613164) in let _w1 = buf_set_u64(p, 8, 8026363910131837286) in let _s2 = buf_set_u64(p, 16, 249686158965) in 21;
/// Perform s j14 (effect: mmap).
effect(mmap) fn mvr_s_j14(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7741240723927015980) in let _w1 = buf_set_u64(p, 8, 4189037512919966559) in let _s2 = buf_set_u64(p, 16, 687408) in 19;
/// Perform st n0 (effect: mmap).
effect(mmap) fn mvr_st_n0(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7590585511334803789) in let _w1 = buf_set_u64(p, 8, 7301229394845983854) in let _w2 = buf_set_u64(p, 16, 3617570784323597684) in let _w3 = buf_set_u64(p, 24, 7311705244154886189) in let _s4 = wkr_sb(p, 32, 0) in 32;
/// Perform st n1 (effect: mmap).
effect(mmap) fn mvr_st_n1(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 3328773026936682861) in let _w1 = buf_set_u64(p, 8, 3921916612205162036) in let _s2 = buf_set_u64(p, 16, 461446917684) in 21;
/// Perform st n2 (effect: mmap).
effect(mmap) fn mvr_st_n2(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 3328773026936682861) in let _w1 = buf_set_u64(p, 8, 7020655947705036340) in let _s2 = buf_set_u64(p, 16, 118130410944882) in 22;
/// Perform st n3 (effect: mmap).
effect(mmap) fn mvr_st_n3(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 3328773026936682861) in let _w1 = buf_set_u64(p, 8, 8031173095738912308) in let _w2 = buf_set_u64(p, 16, 3343206260038202669) in let _s3 = buf_set_u64(p, 24, 7041121) in 27;
/// Perform st n4 (effect: mmap).
effect(mmap) fn mvr_st_n4(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7813513830867564909) in let _w1 = buf_set_u64(p, 8, 7002641623152733540) in let _s2 = buf_set_u64(p, 16, 27504) in 18;
/// Perform st n5 (effect: mmap).
effect(mmap) fn mvr_st_n5(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7020035871520225645) in let _w1 = buf_set_u64(p, 8, 7741794611599992180) in let _s2 = wkr_sb(p, 16, 0) in 16;
/// Perform st n6 (effect: mmap).
effect(mmap) fn mvr_st_n6(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 3978425819141910832) in let _w1 = buf_set_u64(p, 8, 7378413942531504440) in let _w2 = buf_set_u64(p, 16, 3978425819141910832) in let _w3 = buf_set_u64(p, 24, 7378413942531504440) in let _w4 = buf_set_u64(p, 32, 3978425819141910832) in let _w5 = buf_set_u64(p, 40, 7378413942531504440) in let _w6 = buf_set_u64(p, 48, 3978425819141910832) in let _w7 = buf_set_u64(p, 56, 7378413942531504440) in let _s8 = buf_set_u64(p, 64, 1802527022) in 68;
/// Perform st n7 (effect: mmap).
effect(mmap) fn mvr_st_n7(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 3270846360566396206) in let _w1 = buf_set_u64(p, 8, 8371685047998308961) in let _s2 = buf_set_u64(p, 16, 28781) in 18;
/// Perform st n8 (effect: mmap).
effect(mmap) fn mvr_st_n8(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7741240722836583470) in let _w1 = buf_set_u64(p, 8, 3472609792712782381) in let _w2 = buf_set_u64(p, 16, 3472328296227689521) in let _w3 = buf_set_u64(p, 24, 3257567299962482010) in let _w4 = buf_set_u64(p, 32, 8535497146130397549) in let _s5 = buf_set_u64(p, 40, 1802527022) in 44;

/// Convert ASCII uppercase byte to lowercase.
fn mvr_lower(b:int) -> int = (b >= 65 && b <= 90) ? (b + 32) : b;
/// Return 1 if byte is an ASCII decimal digit, else 0.
fn mvr_is_digit(b:int) -> int = (b >= 48 && b <= 57) ? 1 : 0;
/// Return 1 if byte is an ASCII hexadecimal digit, else 0.
fn mvr_is_hex(b:int) -> int =
  ((b >= 48 && b <= 57) || (b >= 65 && b <= 70) || (b >= 97 && b <= 102)) ? 1 : 0;

// ctx layout (64 B): [0]=p, [8]=max_len, [16]=out_len, [24]=done
/// Iterative step helper for strlen.
effect(mmap) fn mvr_strlen_step(c:int, i:int) -> int =
  wkr_r64(c, 24) != 0 ? c :
  (i >= wkr_r64(c, 8) ? (let _ = wkr_w64(c, 16, i) in let _2 = buf_set_u64(c, 24, 1) in c) :
   (wkr_ub(wkr_r64(c, 0), i) == 0 ? (let _ = wkr_w64(c, 16, i) in let _2 = buf_set_u64(c, 24, 1) in c) : c));

/// Perform strlen (effect: mmap).
effect(mmap) fn mvr_strlen(p:int, maxn:int) -> int =
  let c = wkr_mmap_rw(32) in
  let _0 = wkr_w64(c, 0, p) in let _1 = wkr_w64(c, 8, maxn) in
  let _2 = wkr_w64(c, 16, maxn) in let _3 = buf_set_u64(c, 24, 0) in
  let _r = iterate(mvr_strlen_step, maxn, c) in
  wkr_r64(c, 16);

// ctx layout (48 B): [0]=a, [8]=b, [16]=len, [24]=ok, [32]=off_a, [40]=ci
/// Iterative step helper for eq.
effect(mmap) fn mvr_eq_step(c:int, i:int) -> int =
  wkr_r64(c, 24) == 0 ? c :
  (i >= wkr_r64(c, 16) ? c :
   (let ba = wkr_ub(wkr_r64(c, 0), wkr_r64(c, 32) + i) in
    let bb = wkr_ub(wkr_r64(c, 8), i) in
    let ca = wkr_r64(c, 40) != 0 ? mvr_lower(ba) : ba in
    let cb = wkr_r64(c, 40) != 0 ? mvr_lower(bb) : bb in
    ca == cb ? c : (let _ = wkr_w64(c, 24, 0) in c)));

/// Return 1 if buffer range matches slice, else 0.
effect(mmap) fn mvr_eq_slice(a:int, off_a:int, b:int, n:int, ci:int) -> int =
  let c = wkr_mmap_rw(48) in
  let _0 = wkr_w64(c, 0, a) in let _1 = wkr_w64(c, 8, b) in
  let _2 = wkr_w64(c, 16, n) in let _3 = buf_set_u64(c, 24, 1) in
  let _4 = wkr_w64(c, 32, off_a) in let _5 = wkr_w64(c, 40, ci) in
  let _r = iterate(mvr_eq_step, n, c) in
  wkr_r64(c, 24);

/// Return 1 if buffer range matches ci, else 0.
effect(mmap) fn mvr_eq_ci(a:int, alen:int, b:int, blen:int) -> int =
  alen != blen ? 0 : mvr_eq_slice(a, 0, b, alen, 1);

/// Perform starts ci (effect: mmap).
effect(mmap) fn mvr_starts_ci(a:int, alen:int, p:int, plen:int) -> int =
  alen < plen ? 0 : mvr_eq_slice(a, 0, p, plen, 1);

/// Perform ends ci (effect: mmap).
effect(mmap) fn mvr_ends_ci(a:int, alen:int, s:int, slen:int) -> int =
  alen < slen ? 0 : mvr_eq_slice(a, alen - slen, s, slen, 1);

/// Perform starts cs (effect: mmap).
effect(mmap) fn mvr_starts_cs(a:int, alen:int, p:int, plen:int) -> int =
  alen < plen ? 0 : mvr_eq_slice(a, 0, p, plen, 0);

/// Perform ends cs (effect: mmap).
effect(mmap) fn mvr_ends_cs(a:int, alen:int, s:int, slen:int) -> int =
  alen < slen ? 0 : mvr_eq_slice(a, alen - slen, s, slen, 0);

// ctx layout (48 B): [0]=hay, [8]=hlen, [16]=ndl, [24]=nlen, [32]=found, [40]=ci
/// Iterative step helper for find.
effect(mmap) fn mvr_find_step(c:int, i:int) -> int =
  wkr_r64(c, 32) != 0 ? c :
  (i + wkr_r64(c, 24) > wkr_r64(c, 8) ? c :
   (mvr_eq_slice(wkr_r64(c, 0), i, wkr_r64(c, 16), wkr_r64(c, 24), wkr_r64(c, 40)) == 1 ?
     (let _ = wkr_w64(c, 32, 1) in c) : c));

/// Perform contains ci (effect: mmap).
effect(mmap) fn mvr_contains_ci(hay:int, hlen:int, ndl:int, nlen:int) -> int =
  nlen <= 0 ? 1 : (hlen < nlen ? 0 :
   (let c = wkr_mmap_rw(48) in
    let _0 = wkr_w64(c, 0, hay) in let _1 = wkr_w64(c, 8, hlen) in
    let _2 = wkr_w64(c, 16, ndl) in let _3 = wkr_w64(c, 24, nlen) in
    let _4 = buf_set_u64(c, 32, 0) in let _5 = buf_set_u64(c, 40, 1) in
    let _r = iterate(mvr_find_step, (hlen - nlen) + 1, c) in
    wkr_r64(c, 32)));

// ctx layout (32 B): [0]=p, [8]=off, [16]=n, [24]=ok
/// Iterative step helper for all hex.
effect(mmap) fn mvr_all_hex_step(c:int, i:int) -> int =
  wkr_r64(c, 24) == 0 ? c :
  (mvr_is_hex(wkr_ub(wkr_r64(c, 0), wkr_r64(c, 8) + i)) == 1 ? c :
   (let _ = wkr_w64(c, 24, 0) in c));

/// Perform all hex (effect: mmap).
effect(mmap) fn mvr_all_hex(p:int, off:int, n:int) -> int =
  let c = wkr_mmap_rw(32) in
  let _0 = wkr_w64(c, 0, p) in let _1 = wkr_w64(c, 8, off) in
  let _2 = wkr_w64(c, 16, n) in let _3 = buf_set_u64(c, 24, 1) in
  let _r = iterate(mvr_all_hex_step, n, c) in
  wkr_r64(c, 24);

/// Iterative step helper for all dig.
effect(mmap) fn mvr_all_dig_step(c:int, i:int) -> int =
  wkr_r64(c, 24) == 0 ? c :
  (mvr_is_digit(wkr_ub(wkr_r64(c, 0), wkr_r64(c, 8) + i)) == 1 ? c :
   (let _ = wkr_w64(c, 24, 0) in c));

/// Perform all dig (effect: mmap).
effect(mmap) fn mvr_all_dig(p:int, off:int, n:int) -> int =
  n <= 0 ? 0 :
  (let c = wkr_mmap_rw(32) in
   let _0 = wkr_w64(c, 0, p) in let _1 = wkr_w64(c, 8, off) in
   let _2 = wkr_w64(c, 16, n) in let _3 = buf_set_u64(c, 24, 1) in
   let _r = iterate(mvr_all_dig_step, n, c) in
   wkr_r64(c, 24));

// ctx layout (32 B): [0]=p, [8]=end, [16]=pos, [24]=done
/// Iterative step helper for skip dig.
effect(mmap) fn mvr_skip_dig_step(c:int, i:int) -> int =
  wkr_r64(c, 24) != 0 ? c :
  (let pos = wkr_r64(c, 16) in
   pos >= wkr_r64(c, 8) ? (let _ = wkr_w64(c, 24, 1) in c) :
   (mvr_is_digit(wkr_ub(wkr_r64(c, 0), pos)) == 1 ? (let _ = wkr_w64(c, 16, pos + 1) in c) :
    (let _ = wkr_w64(c, 24, 1) in c)));

/// Advance index past dig.
effect(mmap) fn mvr_skip_dig(p:int, start:int, end:int) -> int =
  let c = wkr_mmap_rw(32) in
  let _0 = wkr_w64(c, 0, p) in let _1 = wkr_w64(c, 8, end) in
  let _2 = wkr_w64(c, 16, start) in let _3 = buf_set_u64(c, 24, 0) in
  let _r = iterate(mvr_skip_dig_step, (end - start) + 1, c) in
  wkr_r64(c, 16);

/// Iterative step helper for has dot.
effect(mmap) fn mvr_has_dot_step(c:int, i:int) -> int =
  wkr_r64(c, 24) != 0 ? c :
  (let pos = wkr_r64(c, 8) + i in
   wkr_ub(wkr_r64(c, 0), pos) == 46 ? (let _ = wkr_w64(c, 24, 1) in c) : c);

/// Predicate checking whether dot holds.
effect(mmap) fn mvr_has_dot(p:int, start:int, end:int) -> int =
  start >= end ? 0 :
  (let c = wkr_mmap_rw(32) in
   let _0 = wkr_w64(c, 0, p) in let _1 = wkr_w64(c, 8, start) in
   let _2 = wkr_w64(c, 16, end - start) in let _3 = buf_set_u64(c, 24, 0) in
   let _r = iterate(mvr_has_dot_step, end - start, c) in
   wkr_r64(c, 24));

/// Predicate checking whether fixed alias holds.
effect(mmap) fn mvr_is_fixed_alias(name:int, nlen:int) -> int =
  let b = wkr_mmap_rw(64) in
  let l0 = mvr_s_fa0(b) in (mvr_eq_slice(name, 0, b, l0, 0) == 1 && nlen == l0) ? 1 :
  (let l1 = mvr_s_fa1(b) in (mvr_eq_slice(name, 0, b, l1, 0) == 1 && nlen == l1) ? 1 :
  (let l2 = mvr_s_fa2(b) in (mvr_eq_slice(name, 0, b, l2, 0) == 1 && nlen == l2) ? 1 :
  (let l3 = mvr_s_fa3(b) in (mvr_eq_slice(name, 0, b, l3, 0) == 1 && nlen == l3) ? 1 :
  (let l4 = mvr_s_fa4(b) in (mvr_eq_slice(name, 0, b, l4, 0) == 1 && nlen == l4) ? 1 :
  (let l5 = mvr_s_fa5(b) in (mvr_eq_slice(name, 0, b, l5, 0) == 1 && nlen == l5) ? 1 :
  (let l6 = mvr_s_fa6(b) in (mvr_eq_slice(name, 0, b, l6, 0) == 1 && nlen == l6) ? 1 :
  (let l7 = mvr_s_fa7(b) in (mvr_eq_slice(name, 0, b, l7, 0) == 1 && nlen == l7) ? 1 :
  (let l8 = mvr_s_fa8(b) in (mvr_eq_slice(name, 0, b, l8, 0) == 1 && nlen == l8) ? 1 :
  (let l9 = mvr_s_fa9(b) in (mvr_eq_slice(name, 0, b, l9, 0) == 1 && nlen == l9) ? 1 :
  (let l10 = mvr_s_fa10(b) in (mvr_eq_slice(name, 0, b, l10, 0) == 1 && nlen == l10) ? 1 : 0))))))))));

/// Predicate checking whether tv link holds.
effect(mmap) fn mvr_is_tv_link(name:int, nlen:int) -> int =
  let tp = wkr_mmap_rw(32) in let tpl = mvr_s_tv_pref(tp) in
  let tm = wkr_mmap_rw(32) in let tml = mvr_s_tv_mid(tm) in
  let ta = wkr_mmap_rw(16) in let tal = mvr_s_apk(ta) in
  let tl = wkr_mmap_rw(16) in let tll = mvr_s_tv_latest(tl) in
  mvr_starts_cs(name, nlen, tp, tpl) == 0 ? 0 :
  (nlen < 39 ? 0 :
   (mvr_all_dig(name, 9, 8) == 0 ? 0 :
    (wkr_ub(name, 17) != 84 ? 0 :
     (mvr_all_dig(name, 18, 6) == 0 ? 0 :
      (wkr_ub(name, 24) != 90 ? 0 :
       (wkr_ub(name, 25) != 45 ? 0 :
        (let p2 = mvr_skip_dig(name, 26, nlen) in
         p2 <= 26 ? 0 :
         (mvr_ends_cs(name, nlen, ta, tal) == 0 ? 0 :
          (let rem = (nlen - tal) - p2 in
           (rem == tml && mvr_eq_slice(name, p2, tm, tml, 0) == 1) ? 1 :
           ((rem == tml + tll && mvr_eq_slice(name, p2, tm, tml, 0) == 1 && mvr_eq_slice(name, p2 + tml, tl, tll, 0) == 1) ? 1 : 0))))))))));

// Returns family code 0..10
/// Perform classify (effect: mmap).
effect(mmap) fn mvr_classify(name:int, nlen:int, in_dev:int, fsize:int) -> int =
  in_dev != 0 ?
    (nlen == 68 && mvr_all_hex(name, 0, 64) == 1 && wkr_ub(name, 64) == 46 ?
      (let e1 = wkr_mmap_rw(16) in let e1l = mvr_s_apk(e1) in
       let e2 = wkr_mmap_rw(16) in let e2l = mvr_s_dex(e2) in
       mvr_ends_cs(name, nlen, e1, e1l) == 1 ? 6 :
       (mvr_ends_cs(name, nlen, e2, e2l) == 1 ? 7 : 0)) : 0) :
  (mvr_is_tv_link(name, nlen) == 1 ? 9 :
   (let up = wkr_mmap_rw(16) in let upl = mvr_s_upload_pref(up) in
    let tp = wkr_mmap_rw(16) in let tpl = mvr_s_tmp(tp) in
    (mvr_starts_cs(name, nlen, up, upl) == 1 && mvr_ends_cs(name, nlen, tp, tpl) == 1 && nlen >= upl + tpl) ? 8 :
    (let wp = wkr_mmap_rw(32) in let wpl = mvr_s_win_pref(wp) in
     let ex = wkr_mmap_rw(16) in let exl = mvr_s_exe(ex) in
     (mvr_starts_ci(name, nlen, wp, wpl) == 1 && mvr_ends_ci(name, nlen, ex, exl) == 1) ?
       (let vp = mvr_skip_dig(name, wpl, nlen) in
        (vp > wpl && vp < nlen - exl && wkr_ub(name, vp) == 45) ? 1 : 0) :
     (let mp = wkr_mmap_rw(16) in let mpl = mvr_s_myvpn_pref(mp) in
      let ap = wkr_mmap_rw(16) in let apl = mvr_s_apk(ap) in
      (mvr_starts_ci(name, nlen, mp, mpl) == 1 && mvr_ends_ci(name, nlen, ap, apl) == 1) ?
        (let p1 = mvr_skip_dig(name, mpl, nlen) in
         let s_ok = (p1 > mpl && p1 < nlen && wkr_ub(name, p1) == 46) ?
           (let p2 = mvr_skip_dig(name, p1 + 1, nlen) in
            (p2 > p1 + 1 && p2 < nlen && wkr_ub(name, p2) == 46) ?
              (let p3 = mvr_skip_dig(name, p2 + 1, nlen) in
               (p3 > p2 + 1 && p3 < nlen - apl && wkr_ub(name, p3) == 45) ? p3 + 1 : 0) : 0) : 0 in
         (s_ok > 0 && mvr_has_dot(name, s_ok, nlen - apl) == 0 && (nlen - apl) > s_ok) ?
           (let kl = (nlen - apl) - s_ok in
            let c1 = wkr_mmap_rw(16) in let c1l = mvr_s_canary(c1) in
            let c2 = wkr_mmap_rw(16) in let c2l = mvr_s_arm64(c2) in
            let c3 = wkr_mmap_rw(16) in let c3l = mvr_s_auto_upd(c3) in
            let c4 = wkr_mmap_rw(16) in let c4l = mvr_s_upd(c4) in
            mvr_contains_ci(name + s_ok, kl, c1, c1l) == 1 ? 3 :
            (mvr_contains_ci(name + s_ok, kl, c2, c2l) == 1 ? 4 :
             ((mvr_contains_ci(name + s_ok, kl, c3, c3l) == 1 || mvr_contains_ci(name + s_ok, kl, c4, c4l) == 1) ? 2 : 5))) :
           (mvr_is_fixed_alias(name, nlen) == 0 ? 5 : 0)) :
      (let bk = wkr_mmap_rw(16) in let bkl = mvr_s_bak(bk) in
       (fsize >= 5242880 && mvr_contains_ci(name, nlen, bk, bkl) == 1) ? 10 : 0)))));

// Counters struct (128 B):
// [0..80]=counts[0..10] (11 * 8 = 88 B), [88]=recognized_count, [96]=total_recognized_bytes, [104]=other_files_count
/// Perform add result (effect: mmap).
effect(mmap) fn mvr_add_result(ct:int, fam:int, fsize:int) -> int =
  let cur = wkr_r64(ct, fam * 8) in
  let _0 = wkr_w64(ct, fam * 8, cur + 1) in
  fam > 0 ?
    (let _1 = wkr_w64(ct, 88, wkr_r64(ct, 88) + 1) in
     let _2 = wkr_w64(ct, 96, wkr_r64(ct, 96) + fsize) in 0) :
    (let _3 = wkr_w64(ct, 104, wkr_r64(ct, 104) + 1) in 0);

// Copy directory + '/' + name into dst (max 512)
/// Perform join path (effect: mmap).
effect(mmap) fn mvr_join_path(dst:int, dir:int, dlen:int, name:int, nlen:int) -> int =
  (dlen + 1 + nlen + 1 > 512) ? 0 :
  (let p0 = wpe_app_cstr(dst, 0, dir, dlen) in
   let p1 = (dlen > 0 && wkr_ub(dst, dlen - 1) == 47) ? p0 : wpe_app_byte(dst, p0, 47) in
   let p2 = wpe_app_cstr(dst, p1, name, nlen) in
   let _z = wkr_sb(dst, p2, 0) in p2);

// O_RDONLY|O_DIRECTORY|O_NOFOLLOW = 0 | 65536 | 131072 = 196608
// Read-only stat single entry in dirfd
/// Inspect file metadata for entry.
effect(openat, fstat, close, mmap) fn mvr_stat_entry(dir_p:int, dlen:int, name_p:int, nlen:int, in_dev:int, ct:int, path_buf:int, st_buf:int) -> int =
  let pl = mvr_join_path(path_buf, dir_p, dlen, name_p, nlen) in
  pl == 0 ? 0 :
  (let fd = wkr_open_ro_nf(path_buf) in
   fd < 0 ? 0 :
   (let sr = wkr_fstat(fd, st_buf) in
    let _c = wkr_close(fd) in
    sr < 0 ? 0 :
    (let mode = wkr_u32(st_buf, 24) in
     (mode & 61440) != 32768 ? 0 :
     (let fsize = wkr_r64(st_buf, 48) in
      let fam = mvr_classify(name_p, nlen, in_dev, fsize) in
      mvr_add_result(ct, fam, fsize)))));

// Walk buffer ctx (96 B):
// [0]=buf, [8]=nread, [16]=off, [24]=done, [32]=dir_p, [40]=dlen, [48]=in_dev, [56]=ct, [64]=path_buf, [72]=st_buf
/// Iterative step helper for walk.
effect(openat, fstat, close, mmap) fn mvr_walk_step(wc:int, i:int) -> int =
  wkr_r64(wc, 24) != 0 ? wc :
  (let off = wkr_r64(wc, 16) in
   let nread = wkr_r64(wc, 8) in
   off + 20 > nread ? (let _ = wkr_w64(wc, 24, 1) in wc) :
   (let buf = wkr_r64(wc, 0) in
    let reclen = wkr_ub(buf, off + 16) | (wkr_ub(buf, off + 17) << 8) in
    (reclen < 20 || off + reclen > nread) ? (let _ = wkr_w64(wc, 24, 1) in wc) :
    (let dtype = wkr_ub(buf, off + 18) in
     let name_p = buf + off + 19 in
     let nlen = mvr_strlen(name_p, reclen - 19) in
     let _nx = wkr_w64(wc, 16, off + reclen) in
     let is_dot = (nlen == 1 && wkr_ub(name_p, 0) == 46) || (nlen == 2 && wkr_ub(name_p, 0) == 46 && wkr_ub(name_p, 1) == 46) in
     (is_dot || dtype == 4 || dtype == 10) ? wc :
     (let _se = mvr_stat_entry(wkr_r64(wc, 32), wkr_r64(wc, 40), name_p, nlen, wkr_r64(wc, 48), wkr_r64(wc, 56), wkr_r64(wc, 64), wkr_r64(wc, 72)) in wc))));

// Scan ctx (64 B): [0]=dfd, [8]=buf, [16]=done, [24]=dir_p, [32]=dlen, [40]=in_dev, [48]=ct, [56]=wc
/// Iterative step helper for scan.
effect(openat, fstat, close, mmap) fn mvr_scan_step(sc:int, i:int) -> int =
  wkr_r64(sc, 16) != 0 ? sc :
  (let nr = sys_getdents64(wkr_r64(sc, 0), wkr_r64(sc, 8), 32768) in
   nr <= 0 ? (let _ = wkr_w64(sc, 16, 1) in sc) :
   (let wc = wkr_r64(sc, 56) in
    let _0 = wkr_w64(wc, 8, nr) in
    let _1 = buf_set_u64(wc, 16, 0) in
    let _2 = buf_set_u64(wc, 24, 0) in
    let _w = iterate(mvr_walk_step, 1500, wc) in sc));

/// Perform scan dir (effect: openat, fstat, close, mmap).
effect(openat, fstat, close, mmap) fn mvr_scan_dir(dir_p:int, dlen:int, in_dev:int, ct:int) -> int =
  let dfd = sys_openat(0 - 100, dir_p, 196608, 0) in
  dfd < 0 ? (0 - 1) :
  (let buf = wkr_mmap_rw(32768) in
   let path_buf = wkr_mmap_rw(512) in
   let st_buf = wkr_mmap_rw(256) in
   let wc = wkr_mmap_rw(96) in
   let _w0 = wkr_w64(wc, 0, buf) in let _w1 = wkr_w64(wc, 32, dir_p) in
   let _w2 = wkr_w64(wc, 40, dlen) in let _w3 = wkr_w64(wc, 48, in_dev) in
   let _w4 = wkr_w64(wc, 56, ct) in let _w5 = wkr_w64(wc, 64, path_buf) in
   let _w6 = wkr_w64(wc, 72, st_buf) in
   let sc = wkr_mmap_rw(64) in
   let _s0 = wkr_w64(sc, 0, dfd) in let _s1 = wkr_w64(sc, 8, buf) in
   let _s2 = buf_set_u64(sc, 16, 0) in let _s3 = wkr_w64(sc, 56, wc) in
   let _r = iterate(mvr_scan_step, 64, sc) in
   let _cl = wkr_close(dfd) in 0);

/// Emit json into the target buffer or fd.
effect(write, mmap) fn mvr_emit_json(root_p:int, rlen:int, ct:int) -> int =
  let out = wkr_mmap_rw(1024) in
  let t = wkr_mmap_rw(128) in
  let p0 = 0 in
  let _l0 = mvr_s_j0(t) in let p1 = wpe_app_cstr(out, p0, t, _l0) in
  let p2 = wpe_app_cstr(out, p1, root_p, rlen) in
  let _l1 = mvr_s_j1(t) in let p3 = wpe_app_cstr(out, p2, t, _l1) in
  let p4 = wpe_app_uint(out, p3, wkr_r64(ct, 88)) in
  let _l2 = mvr_s_j2(t) in let p5 = wpe_app_cstr(out, p4, t, _l2) in
  let p6 = wpe_app_uint(out, p5, wkr_r64(ct, 8)) in
  let _l3 = mvr_s_j3(t) in let p7 = wpe_app_cstr(out, p6, t, _l3) in
  let p8 = wpe_app_uint(out, p7, wkr_r64(ct, 16)) in
  let _l4 = mvr_s_j4(t) in let p9 = wpe_app_cstr(out, p8, t, _l4) in
  let p10 = wpe_app_uint(out, p9, wkr_r64(ct, 24)) in
  let _l5 = mvr_s_j5(t) in let p11 = wpe_app_cstr(out, p10, t, _l5) in
  let p12 = wpe_app_uint(out, p11, wkr_r64(ct, 32)) in
  let _l6 = mvr_s_j6(t) in let p13 = wpe_app_cstr(out, p12, t, _l6) in
  let p14 = wpe_app_uint(out, p13, wkr_r64(ct, 40)) in
  let _l7 = mvr_s_j7(t) in let p15 = wpe_app_cstr(out, p14, t, _l7) in
  let p16 = wpe_app_uint(out, p15, wkr_r64(ct, 48)) in
  let _l8 = mvr_s_j8(t) in let p17 = wpe_app_cstr(out, p16, t, _l8) in
  let p18 = wpe_app_uint(out, p17, wkr_r64(ct, 56)) in
  let _l9 = mvr_s_j9(t) in let p19 = wpe_app_cstr(out, p18, t, _l9) in
  let p20 = wpe_app_uint(out, p19, wkr_r64(ct, 64)) in
  let _l10 = mvr_s_j10(t) in let p21 = wpe_app_cstr(out, p20, t, _l10) in
  let p22 = wpe_app_uint(out, p21, wkr_r64(ct, 72)) in
  let _l11 = mvr_s_j11(t) in let p23 = wpe_app_cstr(out, p22, t, _l11) in
  let p24 = wpe_app_uint(out, p23, wkr_r64(ct, 80)) in
  let _l12 = mvr_s_j12(t) in let p25 = wpe_app_cstr(out, p24, t, _l12) in
  let p26 = wpe_app_uint(out, p25, wkr_r64(ct, 96)) in
  let _l13 = mvr_s_j13(t) in let p27 = wpe_app_cstr(out, p26, t, _l13) in
  let p28 = wpe_app_uint(out, p27, wkr_r64(ct, 104)) in
  let _l14 = mvr_s_j14(t) in let p29 = wpe_app_cstr(out, p28, t, _l14) in
  let _w = wkr_write(1, out, p29) in 0;

/// Perform audit root (effect: openat, fstat, write, close, mmap).
effect(openat, fstat, write, close, mmap) fn mvr_audit_root(root_p:int) -> int =
  let rlen = mvr_strlen(root_p, 400) in
  let ct = wkr_mmap_rw(128) in
  let rc = mvr_scan_dir(root_p, rlen, 0, ct) in
  rc < 0 ? (let em = wkr_mmap_rw(128) in let el = mvr_s_err_root(em) in let _w = wkr_write(2, em, el) in 64) :
  (let dd = wkr_mmap_rw(32) in let ddl = mvr_s_dev_dir(dd) in
   let dp = wkr_mmap_rw(512) in let dpl = mvr_join_path(dp, root_p, rlen, dd, ddl) in
   let _ds = dpl > 0 ? mvr_scan_dir(dp, dpl, 1, ct) : 0 in
   mvr_emit_json(root_p, rlen, ct));

/// Perform audit default (effect: openat, fstat, write, close, mmap).
effect(openat, fstat, write, close, mmap) fn mvr_audit_default() -> int =
  let rp = wkr_mmap_rw(64) in let _ = mvr_s_def_root(rp) in
  mvr_audit_root(rp);

/// Perform selftest (effect: write, mmap).
effect(write, mmap) fn mvr_selftest() -> int =
  let b = wkr_mmap_rw(128) in
  let l0 = mvr_st_n0(b) in let t0 = mvr_classify(b, l0, 0, 100) == 1 ? 1 : 0 in
  let l1 = mvr_st_n1(b) in let t1 = mvr_classify(b, l1, 0, 100) == 4 ? 1 : 0 in
  let l2 = mvr_st_n2(b) in let t2 = mvr_classify(b, l2, 0, 100) == 3 ? 1 : 0 in
  let l3 = mvr_st_n3(b) in let t3 = mvr_classify(b, l3, 0, 100) == 2 ? 1 : 0 in
  let l4 = mvr_st_n4(b) in let t4 = mvr_classify(b, l4, 0, 100) == 5 ? 1 : 0 in
  let l5 = mvr_st_n5(b) in let t5 = mvr_classify(b, l5, 0, 100) == 0 ? 1 : 0 in
  let l6 = mvr_st_n6(b) in let t6 = mvr_classify(b, l6, 1, 100) == 6 ? 1 : 0 in
  let l7 = mvr_st_n7(b) in let t7 = mvr_classify(b, l7, 0, 100) == 8 ? 1 : 0 in
  let ok = t0 + t1 + t2 + t3 + t4 + t5 + t6 + t7 in
  ok == 8 ? (let m = wkr_mmap_rw(64) in let ml = mvr_s_st_pass(m) in let _w = wkr_write(1, m, ml) in 0) :
            (let m = wkr_mmap_rw(64) in let ml = mvr_s_st_fail(m) in let _w = wkr_write(2, m, ml) in 1);

// --- FLEET-ASSETS READ-ONLY PREFLIGHT (pure-GS, zero-libc, non-recursive) ---
// Strictly checks O_RDONLY|O_NOFOLLOW + fstat(S_ISREG && size > 0) for HA assets.
// NEVER reads privkey.pem contents (secret_bytes_read=0, writes=0).

/// Perform fap s flag (effect: mmap).
effect(mmap) fn fap_s_flag(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 3275354315289931053) in let _w1 = buf_set_u64(p, 8, 8083243849955373921) in let _w2 = buf_set_u64(p, 16, 8388068008465425778) in let _s3 = wkr_sb(p, 24, 0) in 24;
/// Perform fap s flag root (effect: mmap).
effect(mmap) fn fap_s_flag_root(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 128021959945517) in 6;
/// Perform fap s flag st (effect: mmap).
effect(mmap) fn fap_s_flag_st(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 3275354315289931053) in let _w1 = buf_set_u64(p, 8, 8083243849955373921) in let _w2 = buf_set_u64(p, 16, 8388068008465425778) in let _w3 = buf_set_u64(p, 24, 8315180270263563053) in let _s4 = buf_set_u64(p, 32, 116) in 33;
/// Perform fap s jwks (effect: mmap).
effect(mmap) fn fap_s_jwks(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8098436605241746735) in let _w1 = buf_set_u64(p, 8, 7954877984780154669) in let _w2 = buf_set_u64(p, 16, 3419194702731113332) in let _w3 = buf_set_u64(p, 24, 7017568567410188643) in let _s4 = buf_set_u64(p, 32, 121424956763756) in 38;
/// Perform fap s cjwks (effect: mmap).
effect(mmap) fn fap_s_cjwks(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8101259051840665135) in let _w1 = buf_set_u64(p, 8, 7090204225407511855) in let _w2 = buf_set_u64(p, 16, 7147058077565806433) in let _w3 = buf_set_u64(p, 24, 7002372221548392047) in let _w4 = buf_set_u64(p, 32, 8029462264273204341) in let _w5 = buf_set_u64(p, 40, 8316510704918292846) in let _s6 = buf_set_u64(p, 48, 28271) in 50;
/// Perform fap s mcp c (effect: mmap).
effect(mmap) fn fap_s_mcp_c(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8098436605241746735) in let _w1 = buf_set_u64(p, 8, 7954877984780154669) in let _w2 = buf_set_u64(p, 16, 8387221397292675956) in let _w3 = buf_set_u64(p, 24, 7867634018012193581) in let _w4 = buf_set_u64(p, 32, 7017293680774901859) in let _w5 = buf_set_u64(p, 40, 3345441649034097516) in let _w6 = buf_set_u64(p, 48, 7164220358720971619) in let _w7 = buf_set_u64(p, 56, 7882830067505127784) in let _s8 = wkr_sb(p, 64, 0) in 64;
/// Perform fap s mcp k (effect: mmap).
effect(mmap) fn fap_s_mcp_k(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8098436605241746735) in let _w1 = buf_set_u64(p, 8, 7954877984780154669) in let _w2 = buf_set_u64(p, 16, 8387221397292675956) in let _w3 = buf_set_u64(p, 24, 7867634018012193581) in let _w4 = buf_set_u64(p, 32, 7017293680774901859) in let _w5 = buf_set_u64(p, 40, 3345441649034097516) in let _w6 = buf_set_u64(p, 48, 7743492549539488611) in let _s7 = buf_set_u64(p, 56, 120282441218405) in 62;
/// Perform fap s auth c (effect: mmap).
effect(mmap) fn fap_s_auth_c(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8098436605241746735) in let _w1 = buf_set_u64(p, 8, 7954877984780154669) in let _w2 = buf_set_u64(p, 16, 8387221397292675956) in let _w3 = buf_set_u64(p, 24, 7867634018012193581) in let _w4 = buf_set_u64(p, 32, 3344050770812956771) in let _w5 = buf_set_u64(p, 40, 8751457666430102631) in let _w6 = buf_set_u64(p, 48, 3414681993531978867) in let _w7 = buf_set_u64(p, 56, 7593465222953465190) in let _s8 = buf_set_u64(p, 64, 469853285998) in 69;
/// Perform fap s auth k (effect: mmap).
effect(mmap) fn fap_s_auth_k(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8098436605241746735) in let _w1 = buf_set_u64(p, 8, 7954877984780154669) in let _w2 = buf_set_u64(p, 16, 8387221397292675956) in let _w3 = buf_set_u64(p, 24, 7867634018012193581) in let _w4 = buf_set_u64(p, 32, 3344050770812956771) in let _w5 = buf_set_u64(p, 40, 8751457666430102631) in let _w6 = buf_set_u64(p, 48, 3414681993531978867) in let _w7 = buf_set_u64(p, 56, 3348819310149202544) in let _s8 = buf_set_u64(p, 64, 7169392) in 67;
/// Perform fap s kh (effect: mmap).
effect(mmap) fn fap_s_kh(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8098436605526699823) in let _w1 = buf_set_u64(p, 8, 7954877984780154669) in let _w2 = buf_set_u64(p, 16, 7310030993676530548) in let _w3 = buf_set_u64(p, 24, 7594879246291399790) in let _w4 = buf_set_u64(p, 32, 7811035540029779815) in let _w5 = buf_set_u64(p, 40, 8606218820370326885) in let _w6 = buf_set_u64(p, 48, 32497661460897646) in 55;
/// Perform fap s r jwks (effect: mmap).
effect(mmap) fn fap_s_r_jwks(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 3274226249695982693) in let _w1 = buf_set_u64(p, 8, 8389754650527688055) in let _w2 = buf_set_u64(p, 16, 7147058039062409075) in let _w3 = buf_set_u64(p, 24, 7809632533312663137) in let _s4 = buf_set_u64(p, 32, 474316237358) in 37;
/// Perform fap s r cjwks (effect: mmap).
effect(mmap) fn fap_s_r_cjwks(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 3418352462953865590) in let _w1 = buf_set_u64(p, 8, 7017282731934507885) in let _w2 = buf_set_u64(p, 16, 8026311133825492327) in let _w3 = buf_set_u64(p, 24, 8458091518927991918) in let _w4 = buf_set_u64(p, 32, 7957700431141890164) in let _w5 = buf_set_u64(p, 40, 8030879308151087977) in let _s6 = buf_set_u64(p, 48, 110) in 49;
/// Perform fap s r mcp c (effect: mmap).
effect(mmap) fn fap_s_r_mcp_c(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 3274226249695982693) in let _w1 = buf_set_u64(p, 8, 8389754650527688055) in let _w2 = buf_set_u64(p, 16, 3275354315289931635) in let _w3 = buf_set_u64(p, 24, 7164434755137725795) in let _w4 = buf_set_u64(p, 32, 7809631459536744048) in let _w5 = buf_set_u64(p, 40, 7146769941196405107) in let _w6 = buf_set_u64(p, 48, 7521975015720759139) in let _w7 = buf_set_u64(p, 56, 30792304951191905) in 63;
/// Perform fap s r mcp k (effect: mmap).
effect(mmap) fn fap_s_r_mcp_k(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 3274226249695982693) in let _w1 = buf_set_u64(p, 8, 8389754650527688055) in let _w2 = buf_set_u64(p, 16, 3275354315289931635) in let _w3 = buf_set_u64(p, 24, 7164434755137725795) in let _w4 = buf_set_u64(p, 32, 7809631459536744048) in let _w5 = buf_set_u64(p, 40, 7146769941196405107) in let _w6 = buf_set_u64(p, 48, 7308065015602360163) in let _s7 = buf_set_u64(p, 56, 469853286009) in 61;
/// Perform fap s r auth c (effect: mmap).
effect(mmap) fn fap_s_r_auth_c(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 3274226249695982693) in let _w1 = buf_set_u64(p, 8, 8389754650527688055) in let _w2 = buf_set_u64(p, 16, 3275354315289931635) in let _w3 = buf_set_u64(p, 24, 7164434755137725795) in let _w4 = buf_set_u64(p, 32, 7434994884230065520) in let _w5 = buf_set_u64(p, 40, 8320808695871205228) in let _w6 = buf_set_u64(p, 48, 7363213193405883764) in let _w7 = buf_set_u64(p, 56, 7955997317699234933) in let _s8 = buf_set_u64(p, 64, 1835364398) in 68;
/// Perform fap s r auth k (effect: mmap).
effect(mmap) fn fap_s_r_auth_k(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 3274226249695982693) in let _w1 = buf_set_u64(p, 8, 8389754650527688055) in let _w2 = buf_set_u64(p, 16, 3275354315289931635) in let _w3 = buf_set_u64(p, 24, 7164434755137725795) in let _w4 = buf_set_u64(p, 32, 7434994884230065520) in let _w5 = buf_set_u64(p, 40, 8320808695871205228) in let _w6 = buf_set_u64(p, 48, 8083789133785163124) in let _w7 = buf_set_u64(p, 56, 8083531857678199154) in let _s8 = buf_set_u64(p, 64, 28005) in 66;
/// Perform fap s r kh (effect: mmap).
effect(mmap) fn fap_s_r_kh(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 3274226249697095791) in let _w1 = buf_set_u64(p, 8, 8389754650527688055) in let _w2 = buf_set_u64(p, 16, 7954890152741121907) in let _w3 = buf_set_u64(p, 24, 7451599682962403188) in let _w4 = buf_set_u64(p, 32, 7308328855408962863) in let _w5 = buf_set_u64(p, 40, 7959953386439144549) in let _s6 = buf_set_u64(p, 48, 126943990081631) in 54;
/// Perform fap s k keys (effect: mmap).
effect(mmap) fn fap_s_k_keys(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 37879353273122) in 6;
/// Perform fap s k kid (effect: mmap).
effect(mmap) fn fap_s_k_kid(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 147713518370) in 5;
/// Perform fap s k use (effect: mmap).
effect(mmap) fn fap_s_k_use(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 147730953506) in 5;
/// Perform fap s k sig (effect: mmap).
effect(mmap) fn fap_s_k_sig(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 147763852066) in 5;
/// Perform fap s st ok (effect: mmap).
effect(mmap) fn fap_s_st_ok(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 4189037568637739643) in let _w1 = buf_set_u64(p, 8, 4189021007339748187) in let _w2 = buf_set_u64(p, 16, 8319593459584428834) in let _w3 = buf_set_u64(p, 24, 2479066063107138149) in let _s4 = buf_set_u64(p, 32, 8215933) in 35;
/// Perform fap s st nokid (effect: mmap).
effect(mmap) fn fap_s_st_nokid(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 4189037568637739643) in let _w1 = buf_set_u64(p, 8, 4189022149968821083) in let _w2 = buf_set_u64(p, 16, 9033514014292407074) in let _s3 = wkr_sb(p, 24, 0) in 24;
/// Perform fap s st enc (effect: mmap).
effect(mmap) fn fap_s_st_enc(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 4189037568637739643) in let _w1 = buf_set_u64(p, 8, 4189021007339748187) in let _w2 = buf_set_u64(p, 16, 8319593459584428834) in let _w3 = buf_set_u64(p, 24, 2477945600628892261) in let _s4 = buf_set_u64(p, 32, 8215933) in 35;
/// Perform fap s st empty (effect: mmap).
effect(mmap) fn fap_s_st_empty(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 32123) in 2;
/// Perform fap s st pass (effect: mmap).
effect(mmap) fn fap_s_st_pass(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 5999180994178272326) in let _w1 = buf_set_u64(p, 8, 4995143307057448275) in let _w2 = buf_set_u64(p, 16, 6007613097345895494) in let _w3 = buf_set_u64(p, 24, 4419248691589041221) in let _w4 = buf_set_u64(p, 32, 3904398914418327888) in let _s5 = buf_set_u64(p, 40, 10) in 41;
/// Perform fap s st fail (effect: mmap).
effect(mmap) fn fap_s_st_fail(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 5999180994178272326) in let _w1 = buf_set_u64(p, 8, 4995143307057448275) in let _w2 = buf_set_u64(p, 16, 6007613097345895494) in let _w3 = buf_set_u64(p, 24, 4419248691589041221) in let _s4 = buf_set_u64(p, 32, 44229542214) in 37;
/// Perform fap s j0 (effect: mmap).
effect(mmap) fn fap_s_j0(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 63919505744507) in 6;
/// Perform fap s true (effect: mmap).
effect(mmap) fn fap_s_true(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 1702195828) in 4;
/// Perform fap s false (effect: mmap).
effect(mmap) fn fap_s_false(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 435728179558) in 5;
/// Perform fap s j1 (effect: mmap).
effect(mmap) fn fap_s_j1(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 4189022085448540716) in let _w1 = buf_set_u64(p, 8, 7957683951322362402) in let _w2 = buf_set_u64(p, 16, 7811042145906686316) in let _w3 = buf_set_u64(p, 24, 7647723643722033001) in let _w4 = buf_set_u64(p, 32, 4189028729494924151) in let _s5 = wkr_sb(p, 40, 0) in 40;
/// Perform fap s j2 (effect: mmap).
effect(mmap) fn fap_s_j2(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7088511243906589228) in let _s1 = buf_set_u64(p, 8, 63919639327865) in 14;
/// Perform fap s j3 (effect: mmap).
effect(mmap) fn fap_s_j3(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8030609103219008044) in let _w1 = buf_set_u64(p, 8, 8025259966399668076) in let _s2 = buf_set_u64(p, 16, 3809899) in 19;
/// Perform fap s j4 (effect: mmap).
effect(mmap) fn fap_s_j4(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8030609103219008044) in let _w1 = buf_set_u64(p, 8, 7088511243906604908) in let _s2 = buf_set_u64(p, 16, 63919639327865) in 22;
/// Perform fap s j5 (effect: mmap).
effect(mmap) fn fap_s_j5(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7305787956834148908) in let _w1 = buf_set_u64(p, 8, 16363393474589810) in 15;
/// Perform fap s j6 (effect: mmap).
effect(mmap) fn fap_s_j6(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7305787956834148908) in let _w1 = buf_set_u64(p, 8, 8315180351699776626) in let _s2 = buf_set_u64(p, 16, 14882) in 18;
/// Perform fap s j7 (effect: mmap).
effect(mmap) fn fap_s_j7(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7308039756647834156) in let _s1 = buf_set_u64(p, 8, 63919505760121) in 14;
/// Perform fap s j8 (effect: mmap).
effect(mmap) fn fap_s_j8(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8458146511487574572) in let _w1 = buf_set_u64(p, 8, 6878248310686050420) in let _s2 = buf_set_u64(p, 16, 975334255) in 20;
/// Perform fap s j9 (effect: mmap).
effect(mmap) fn fap_s_j9(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8458146511487574572) in let _w1 = buf_set_u64(p, 8, 6878248310686050420) in let _w2 = buf_set_u64(p, 16, 16363427667933538) in 23;
/// Perform fap s j10 (effect: mmap).
effect(mmap) fn fap_s_j10(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8458146511487574572) in let _w1 = buf_set_u64(p, 8, 8025266537497585780) in let _s2 = buf_set_u64(p, 16, 3809899) in 19;
/// Perform fap s j11 (effect: mmap).
effect(mmap) fn fap_s_j11(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 6876565001518916140) in let _w1 = buf_set_u64(p, 8, 7741511233952771944) in let _s2 = buf_set_u64(p, 16, 14882) in 18;
/// Perform fap s j12 (effect: mmap).
effect(mmap) fn fap_s_j12(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 6876565001518916140) in let _w1 = buf_set_u64(p, 8, 8746658375786524520) in let _s2 = buf_set_u64(p, 16, 249686091124) in 21;
/// Perform fap s j13 (effect: mmap).
effect(mmap) fn fap_s_j13(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8316850424063926828) in let _w1 = buf_set_u64(p, 8, 2478217241492025439) in let _s2 = buf_set_u64(p, 16, 58) in 17;
/// Perform fap s j14 (effect: mmap).
effect(mmap) fn fap_s_j14(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8316850424063926828) in let _w1 = buf_set_u64(p, 8, 4189029769229071455) in let _w2 = buf_set_u64(p, 16, 7310014432550202423) in let _w3 = buf_set_u64(p, 24, 6877952606851981172) in let _w4 = buf_set_u64(p, 32, 3184108855938344306) in let _w5 = buf_set_u64(p, 40, 2482439370270996258) in let _s6 = buf_set_u64(p, 48, 175976506) in 52;

/// Perform fap validate jwks buf (effect: mmap).
effect(mmap) fn fap_validate_jwks_buf(buf:int, blen:int) -> int =
  blen < 10 ? 0 :
  (let k1 = wkr_mmap_rw(16) in let l1 = fap_s_k_keys(k1) in
   let k2 = wkr_mmap_rw(16) in let l2 = fap_s_k_kid(k2) in
   let k3 = wkr_mmap_rw(16) in let l3 = fap_s_k_use(k3) in
   let k4 = wkr_mmap_rw(16) in let l4 = fap_s_k_sig(k4) in
   (mvr_contains_ci(buf, blen, k1, l1) == 1 &&
    mvr_contains_ci(buf, blen, k2, l2) == 1 &&
    mvr_contains_ci(buf, blen, k3, l3) == 1 &&
    mvr_contains_ci(buf, blen, k4, l4) == 1) ? 1 : 0);

// Returns file size > 0 if regular non-symlink file, else 0. Never reads contents.
/// Perform fap stat reg nf (effect: openat, fstat, close, mmap).
effect(openat, fstat, close, mmap) fn fap_stat_reg_nf(p:int) -> int =
  let fd = wkr_open_ro_nf(p) in
  fd < 0 ? 0 :
  (let st = wkr_mmap_rw(256) in
   let sr = wkr_fstat(fd, st) in
   let _c = wkr_close(fd) in
   sr < 0 ? 0 :
   (let mode = wkr_u32(st, 24) in
    let sz = wkr_r64(st, 48) in
    ((mode & 61440) == 32768 && sz > 0) ? sz : 0));

// Validates JWKS JSON file (non-secret public keys), returns size if valid else 0.
/// Perform fap check jwks (effect: openat, fstat, read, close, mmap).
effect(openat, fstat, read, close, mmap) fn fap_check_jwks(p:int) -> int =
  let fd = wkr_open_ro_nf(p) in
  fd < 0 ? 0 :
  (let st = wkr_mmap_rw(256) in
   let sr = wkr_fstat(fd, st) in
   sr < 0 ? (let _c = wkr_close(fd) in 0) :
   (let mode = wkr_u32(st, 24) in
    let sz = wkr_r64(st, 48) in
    ((mode & 61440) != 32768 || sz <= 0 || sz > 65536) ? (let _c = wkr_close(fd) in 0) :
    (let buf = wkr_mmap_rw(65536) in
     let nr = wkr_read(fd, buf, sz) in
     let _c = wkr_close(fd) in
     (nr > 0 && fap_validate_jwks_buf(buf, nr) == 1) ? sz : 0)));

/// Perform fap emit json (effect: write, mmap).
effect(write, mmap) fn fap_emit_json(j_sz:int, cj_sz:int, mc_sz:int, mk_sz:int, ac_sz:int, ak_sz:int, kh_sz:int) -> int =
  let j_ok = j_sz > 0 ? 1 : 0 in
  let cj_ok = cj_sz > 0 ? 1 : 0 in
  let mc_ok = mc_sz > 0 ? 1 : 0 in
  let mk_ok = mk_sz > 0 ? 1 : 0 in
  let ac_ok = ac_sz > 0 ? 1 : 0 in
  let ak_ok = ak_sz > 0 ? 1 : 0 in
  let kh_ok = kh_sz > 0 ? 1 : 0 in
  let passed = j_ok + cj_ok + mc_ok + mk_ok + ac_ok + ak_ok + kh_ok in
  let out = wkr_mmap_rw(1024) in
  let t = wkr_mmap_rw(128) in
  let _l0 = fap_s_j0(t) in let p1 = wpe_app_cstr(out, 0, t, _l0) in
  let _lt = passed == 7 ? fap_s_true(t) : fap_s_false(t) in let p2 = wpe_app_cstr(out, p1, t, _lt) in
  let _l1 = fap_s_j1(t) in let p3 = wpe_app_cstr(out, p2, t, _l1) in
  let p4 = wpe_app_uint(out, p3, j_ok) in
  let _l2 = fap_s_j2(t) in let p5 = wpe_app_cstr(out, p4, t, _l2) in
  let p6 = wpe_app_uint(out, p5, j_sz) in
  let _l3 = fap_s_j3(t) in let p7 = wpe_app_cstr(out, p6, t, _l3) in
  let p8 = wpe_app_uint(out, p7, cj_ok) in
  let _l4 = fap_s_j4(t) in let p9 = wpe_app_cstr(out, p8, t, _l4) in
  let p10 = wpe_app_uint(out, p9, cj_sz) in
  let _l5 = fap_s_j5(t) in let p11 = wpe_app_cstr(out, p10, t, _l5) in
  let p12 = wpe_app_uint(out, p11, mc_ok) in
  let _l6 = fap_s_j6(t) in let p13 = wpe_app_cstr(out, p12, t, _l6) in
  let p14 = wpe_app_uint(out, p13, mc_sz) in
  let _l7 = fap_s_j7(t) in let p15 = wpe_app_cstr(out, p14, t, _l7) in
  let p16 = wpe_app_uint(out, p15, mk_ok) in
  let _l8 = fap_s_j8(t) in let p17 = wpe_app_cstr(out, p16, t, _l8) in
  let p18 = wpe_app_uint(out, p17, ac_ok) in
  let _l9 = fap_s_j9(t) in let p19 = wpe_app_cstr(out, p18, t, _l9) in
  let p20 = wpe_app_uint(out, p19, ac_sz) in
  let _l10 = fap_s_j10(t) in let p21 = wpe_app_cstr(out, p20, t, _l10) in
  let p22 = wpe_app_uint(out, p21, ak_ok) in
  let _l11 = fap_s_j11(t) in let p23 = wpe_app_cstr(out, p22, t, _l11) in
  let p24 = wpe_app_uint(out, p23, kh_ok) in
  let _l12 = fap_s_j12(t) in let p25 = wpe_app_cstr(out, p24, t, _l12) in
  let p26 = wpe_app_uint(out, p25, kh_sz) in
  let _l13 = fap_s_j13(t) in let p27 = wpe_app_cstr(out, p26, t, _l13) in
  let p28 = wpe_app_uint(out, p27, passed) in
  let _l14 = fap_s_j14(t) in let p29 = wpe_app_cstr(out, p28, t, _l14) in
  let _w = wkr_write(1, out, p29) in
  passed == 7 ? 0 : 64;

/// Perform fap run default (effect: openat, fstat, read, write, close, mmap).
effect(openat, fstat, read, write, close, mmap) fn fap_run_default() -> int =
  let p = wkr_mmap_rw(128) in
  let _0 = fap_s_jwks(p) in let j_sz = fap_check_jwks(p) in
  let _1 = fap_s_cjwks(p) in let cj_sz = fap_stat_reg_nf(p) in
  let _2 = fap_s_mcp_c(p) in let mc_sz = fap_stat_reg_nf(p) in
  let _3 = fap_s_mcp_k(p) in let mk_sz = fap_stat_reg_nf(p) in
  let _4 = fap_s_auth_c(p) in let ac_sz = fap_stat_reg_nf(p) in
  let _5 = fap_s_auth_k(p) in let ak_sz = fap_stat_reg_nf(p) in
  let _6 = fap_s_kh(p) in let kh_sz = fap_stat_reg_nf(p) in
  fap_emit_json(j_sz, cj_sz, mc_sz, mk_sz, ac_sz, ak_sz, kh_sz);

/// Perform fap run root (effect: openat, fstat, read, write, close, mmap).
effect(openat, fstat, read, write, close, mmap) fn fap_run_root(root_p:int) -> int =
  let rlen = mvr_strlen(root_p, 300) in
  let rel = wkr_mmap_rw(128) in
  let dst = wkr_mmap_rw(512) in
  let _0 = fap_s_r_jwks(rel) in let _j0 = mvr_join_path(dst, root_p, rlen, rel, mvr_strlen(rel, 128)) in
  let j_sz = _j0 > 0 ? fap_check_jwks(dst) : 0 in
  let _1 = fap_s_r_cjwks(rel) in let _j1 = mvr_join_path(dst, root_p, rlen, rel, mvr_strlen(rel, 128)) in
  let cj_sz = _j1 > 0 ? fap_stat_reg_nf(dst) : 0 in
  let _2 = fap_s_r_mcp_c(rel) in let _j2 = mvr_join_path(dst, root_p, rlen, rel, mvr_strlen(rel, 128)) in
  let mc_sz = _j2 > 0 ? fap_stat_reg_nf(dst) : 0 in
  let _3 = fap_s_r_mcp_k(rel) in let _j3 = mvr_join_path(dst, root_p, rlen, rel, mvr_strlen(rel, 128)) in
  let mk_sz = _j3 > 0 ? fap_stat_reg_nf(dst) : 0 in
  let _4 = fap_s_r_auth_c(rel) in let _j4 = mvr_join_path(dst, root_p, rlen, rel, mvr_strlen(rel, 128)) in
  let ac_sz = _j4 > 0 ? fap_stat_reg_nf(dst) : 0 in
  let _5 = fap_s_r_auth_k(rel) in let _j5 = mvr_join_path(dst, root_p, rlen, rel, mvr_strlen(rel, 128)) in
  let ak_sz = _j5 > 0 ? fap_stat_reg_nf(dst) : 0 in
  let _6 = fap_s_r_kh(rel) in let _j6 = mvr_join_path(dst, root_p, rlen, rel, mvr_strlen(rel, 128)) in
  let kh_sz = _j6 > 0 ? fap_stat_reg_nf(dst) : 0 in
  fap_emit_json(j_sz, cj_sz, mc_sz, mk_sz, ac_sz, ak_sz, kh_sz);

/// Perform fap selftest (effect: write, mmap).
effect(write, mmap) fn fap_selftest() -> int =
  let b = wkr_mmap_rw(128) in
  let l0 = fap_s_st_ok(b) in let t0 = fap_validate_jwks_buf(b, l0) == 1 ? 1 : 0 in
  let l1 = fap_s_st_nokid(b) in let t1 = fap_validate_jwks_buf(b, l1) == 0 ? 1 : 0 in
  let l2 = fap_s_st_enc(b) in let t2 = fap_validate_jwks_buf(b, l2) == 0 ? 1 : 0 in
  let l3 = fap_s_st_empty(b) in let t3 = fap_validate_jwks_buf(b, l3) == 0 ? 1 : 0 in
  let t4 = fap_validate_jwks_buf(b, 0) == 0 ? 1 : 0 in
  let lf = fap_s_flag(b) in let t5 = lf == 24 ? 1 : 0 in
  let ok = t0 + t1 + t2 + t3 + t4 + t5 in
  ok == 6 ? (let m = wkr_mmap_rw(64) in let ml = fap_s_st_pass(m) in let _w = wkr_write(1, m, ml) in 0) :
            (let m = wkr_mmap_rw(64) in let ml = fap_s_st_fail(m) in let _w = wkr_write(2, m, ml) in 1);

// --- FLEET-SYNC READ-ONLY PREFLIGHT (pure-GS, zero-libc, non-recursive) ---
// Strictly checks O_RDONLY|O_NOFOLLOW + fstat(S_ISREG && size > 0) for
// mcp-webagents-fleet-sync local prerequisites without taking locks or writing.

/// Perform fsp s flag (effect: mmap).
effect(mmap) fn fsp_s_flag(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 3275354315289931053) in let _w1 = buf_set_u64(p, 8, 7310028485419759987) in let _s2 = buf_set_u64(p, 16, 127991760383078) in 22;
/// Perform fsp s flag st (effect: mmap).
effect(mmap) fn fsp_s_flag_st(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 3275354315289931053) in let _w1 = buf_set_u64(p, 8, 7310028485419759987) in let _w2 = buf_set_u64(p, 16, 8299417680074075238) in let _w3 = buf_set_u64(p, 24, 32777976880196709) in 31;
/// Perform fsp s rel env (effect: mmap).
effect(mmap) fn fsp_s_rel_env(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8098436605526699823) in let _w1 = buf_set_u64(p, 8, 7954877984780154669) in let _w2 = buf_set_u64(p, 16, 7310030993676530548) in let _w3 = buf_set_u64(p, 24, 7018134777289995374) in let _s4 = buf_set_u64(p, 32, 130216516019571) in 38;
/// Perform fsp s rec (effect: mmap).
effect(mmap) fn fsp_s_rec(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8098436605526699823) in let _w1 = buf_set_u64(p, 8, 7954877984780154669) in let _w2 = buf_set_u64(p, 16, 7310030993676530548) in let _w3 = buf_set_u64(p, 24, 8100131176262366318) in let _w4 = buf_set_u64(p, 32, 8387221397292675956) in let _w5 = buf_set_u64(p, 40, 7594034821364806189) in let _w6 = buf_set_u64(p, 48, 7310030993676395884) in let _s7 = buf_set_u64(p, 56, 448609023086) in 61;
/// Perform fsp s topo (effect: mmap).
effect(mmap) fn fsp_s_topo(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8098436605526699823) in let _w1 = buf_set_u64(p, 8, 7954877984780154669) in let _w2 = buf_set_u64(p, 16, 7310030993676530548) in let _w3 = buf_set_u64(p, 24, 8100131176262366318) in let _w4 = buf_set_u64(p, 32, 8387221397292675956) in let _w5 = buf_set_u64(p, 40, 7453295134204982317) in let _s6 = buf_set_u64(p, 48, 2037395065) in 52;
/// Perform fsp s pend (effect: mmap).
effect(mmap) fn fsp_s_pend(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7091318039309809199) in let _w1 = buf_set_u64(p, 8, 7090204225407511855) in let _w2 = buf_set_u64(p, 16, 7363230859679590241) in let _w3 = buf_set_u64(p, 24, 7954887665938425196) in let _w4 = buf_set_u64(p, 32, 8030604425866144100) in let _w5 = buf_set_u64(p, 40, 7651174241738714989) in let _s6 = buf_set_u64(p, 48, 7237491) in 51;
/// Perform fsp s r rel env (effect: mmap).
effect(mmap) fn fsp_s_r_rel_env(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 3274226249697095791) in let _w1 = buf_set_u64(p, 8, 8389754650527688055) in let _w2 = buf_set_u64(p, 16, 7954890152741121907) in let _w3 = buf_set_u64(p, 24, 8314037903335501684) in let _s4 = buf_set_u64(p, 32, 508658265701) in 37;
/// Perform fsp s r rec (effect: mmap).
effect(mmap) fn fsp_s_r_rec(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 3274226249697095791) in let _w1 = buf_set_u64(p, 8, 8389754650527688055) in let _w2 = buf_set_u64(p, 16, 7954890152741121907) in let _w3 = buf_set_u64(p, 24, 8390322045806915444) in let _w4 = buf_set_u64(p, 32, 3275354315289931635) in let _w5 = buf_set_u64(p, 40, 7811884354617173362) in let _w6 = buf_set_u64(p, 48, 7954890152741121381) in let _s7 = buf_set_u64(p, 56, 1752378996) in 60;
/// Perform fsp s r topo (effect: mmap).
effect(mmap) fn fsp_s_r_topo(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 3274226249697095791) in let _w1 = buf_set_u64(p, 8, 8389754650527688055) in let _w2 = buf_set_u64(p, 16, 7954890152741121907) in let _w3 = buf_set_u64(p, 24, 8390322045806915444) in let _w4 = buf_set_u64(p, 32, 3275354315289931635) in let _w5 = buf_set_u64(p, 40, 8748083312707268468) in let _s6 = buf_set_u64(p, 48, 7958574) in 51;
/// Perform fsp s r pend (effect: mmap).
effect(mmap) fn fsp_s_r_pend(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 3414407380873666934) in let _w1 = buf_set_u64(p, 8, 7017282731934507885) in let _w2 = buf_set_u64(p, 16, 7810982776641840487) in let _w3 = buf_set_u64(p, 24, 7236833183737865573) in let _w4 = buf_set_u64(p, 32, 7885647298672684649) in let _w5 = buf_set_u64(p, 40, 8316510713743504495) in let _s6 = buf_set_u64(p, 48, 28271) in 50;
/// Perform fsp s key (effect: mmap).
effect(mmap) fn fsp_s_key(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 4702397202491786061) in let _w1 = buf_set_u64(p, 8, 4995159748208641351) in let _w2 = buf_set_u64(p, 16, 5711513503790089548) in let _s3 = buf_set_u64(p, 24, 263407095117) in 29;
/// Perform fsp s st ok (effect: mmap).
effect(mmap) fn fsp_s_st_ok(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 4702397202491786061) in let _w1 = buf_set_u64(p, 8, 4995159748208641351) in let _w2 = buf_set_u64(p, 16, 5711513503790089548) in let _w3 = buf_set_u64(p, 24, 3616725015720447309) in let _w4 = buf_set_u64(p, 32, 7005692505135330355) in let _w5 = buf_set_u64(p, 40, 3616725192101094242) in let _w6 = buf_set_u64(p, 48, 7005692505135330355) in let _w7 = buf_set_u64(p, 56, 3616725192101094242) in let _s8 = buf_set_u64(p, 64, 11232248935475) in 70;
/// Perform fsp s st short (effect: mmap).
effect(mmap) fn fsp_s_st_short(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 4702397202491786061) in let _w1 = buf_set_u64(p, 8, 4995159748208641351) in let _w2 = buf_set_u64(p, 16, 5711513503790089548) in let _w3 = buf_set_u64(p, 24, 3616725015720447309) in let _w4 = buf_set_u64(p, 32, 7005692505135330355) in let _s5 = buf_set_u64(p, 40, 11434904019810) in 46;
/// Perform fsp s st badhex (effect: mmap).
effect(mmap) fn fsp_s_st_badhex(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 4702397202491786061) in let _w1 = buf_set_u64(p, 8, 4995159748208641351) in let _w2 = buf_set_u64(p, 16, 5711513503790089548) in let _w3 = buf_set_u64(p, 24, 3616725015720447309) in let _w4 = buf_set_u64(p, 32, 7005692505135330355) in let _w5 = buf_set_u64(p, 40, 3616725192101094242) in let _w6 = buf_set_u64(p, 48, 7005692505135330355) in let _w7 = buf_set_u64(p, 56, 3616725192101094242) in let _s8 = buf_set_u64(p, 64, 11520011744307) in 70;
/// Perform fsp s st nokey (effect: mmap).
effect(mmap) fn fsp_s_st_nokey(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 3544400330299561039) in let _w1 = buf_set_u64(p, 8, 4123106164818064178) in let _w2 = buf_set_u64(p, 16, 3544445492402545249) in let _w3 = buf_set_u64(p, 24, 4123106164818064178) in let _w4 = buf_set_u64(p, 32, 3544445492402545249) in let _w5 = buf_set_u64(p, 40, 2875455727481650) in 47;
/// Perform fsp s st pass (effect: mmap).
effect(mmap) fn fsp_s_st_pass(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 6436593107986631750) in let _w1 = buf_set_u64(p, 8, 5496156615090324302) in let _w2 = buf_set_u64(p, 16, 5495890589176579913) in let _w3 = buf_set_u64(p, 24, 4706329042985768006) in let _w4 = buf_set_u64(p, 32, 2874326166557523) in 39;
/// Perform fsp s st fail (effect: mmap).
effect(mmap) fn fsp_s_st_fail(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 6436593107986631750) in let _w1 = buf_set_u64(p, 8, 5496156615090324302) in let _w2 = buf_set_u64(p, 16, 5495890589176579913) in let _w3 = buf_set_u64(p, 24, 4703514293218661446) in let _s4 = buf_set_u64(p, 32, 674889) in 35;
/// Perform fsp s j0 (effect: mmap).
effect(mmap) fn fsp_s_j0(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 63919505744507) in 6;
/// Perform fsp s j1 (effect: mmap).
effect(mmap) fn fsp_s_j1(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 4189022085448540716) in let _w1 = buf_set_u64(p, 8, 7957683951322362402) in let _w2 = buf_set_u64(p, 16, 7811042145906686316) in let _w3 = buf_set_u64(p, 24, 8224184396025456489) in let _w4 = buf_set_u64(p, 32, 7304668666847915109) in let _w5 = buf_set_u64(p, 40, 16363393474590318) in 47;
/// Perform fsp s j2 (effect: mmap).
effect(mmap) fn fsp_s_j2(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8314037903335498284) in let _w1 = buf_set_u64(p, 8, 8388356097741905765) in let _w2 = buf_set_u64(p, 16, 4189021007360652895) in let _s3 = wkr_sb(p, 24, 0) in 24;
/// Perform fsp s j3 (effect: mmap).
effect(mmap) fn fsp_s_j3(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7164786529887461932) in let _w1 = buf_set_u64(p, 8, 2480198475529415785) in let _s2 = buf_set_u64(p, 16, 58) in 17;
/// Perform fsp s j4 (effect: mmap).
effect(mmap) fn fsp_s_j4(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8028914764391653932) in let _w1 = buf_set_u64(p, 8, 16363393474591079) in 15;
/// Perform fsp s j5 (effect: mmap).
effect(mmap) fn fsp_s_j5(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 7956000642037719596) in let _w1 = buf_set_u64(p, 8, 7954891196368707431) in let _s2 = buf_set_u64(p, 16, 3809908) in 19;
/// Perform fsp s j6 (effect: mmap).
effect(mmap) fn fsp_s_j6(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8316850424063926828) in let _w1 = buf_set_u64(p, 8, 2478217241492025439) in let _s2 = buf_set_u64(p, 16, 58) in 17;
/// Perform fsp s j7 (effect: mmap).
effect(mmap) fn fsp_s_j7(p:int) -> int =
  let _w0 = buf_set_u64(p, 0, 8316850424063926828) in let _w1 = buf_set_u64(p, 8, 4189029769229071455) in let _w2 = buf_set_u64(p, 16, 7310014432550202420) in let _w3 = buf_set_u64(p, 24, 6877952606851981172) in let _w4 = buf_set_u64(p, 32, 3184108855938344306) in let _w5 = buf_set_u64(p, 40, 2482439370270996258) in let _s6 = buf_set_u64(p, 48, 175976506) in 52;

// Validates that buf contains "MCP_WEBAGENTS_RELEASE_COMMIT=" followed by 40 lowercase hex chars.
// ctx layout (32 B): [0]=buf, [8]=blen, [16]=key_p, [24]=found
/// Iterative step helper for fsp find commit.
effect(mmap) fn fsp_find_commit_step(c:int, i:int) -> int =
  wkr_r64(c, 24) != 0 ? c :
  (let blen = wkr_r64(c, 8) in
   let klen = 29 in
   i + klen + 40 > blen ? c :
   (let at_line_start = (i == 0 || wkr_ub(wkr_r64(c, 0), i - 1) == 10) ? 1 : 0 in
    (at_line_start == 1 && mvr_eq_slice(wkr_r64(c, 0), i, wkr_r64(c, 16), klen, 0) == 1 && mvr_all_hex(wkr_r64(c, 0), i + klen, 40) == 1) ?
      (let next_b = i + klen + 40 < blen ? wkr_ub(wkr_r64(c, 0), i + klen + 40) : 10 in
       (next_b == 10 || next_b == 13 || next_b == 0) ? (let _ = wkr_w64(c, 24, 1) in c) : c) : c));

/// Perform fsp valid release env buf (effect: mmap).
effect(mmap) fn fsp_valid_release_env_buf(buf:int, blen:int) -> int =
  blen < 69 ? 0 :
  (let kp = wkr_mmap_rw(48) in let _k = fsp_s_key(kp) in
   let c = wkr_mmap_rw(32) in
   let _0 = wkr_w64(c, 0, buf) in let _1 = wkr_w64(c, 8, blen) in
   let _2 = wkr_w64(c, 16, kp) in let _3 = buf_set_u64(c, 24, 0) in
   let _r = iterate(fsp_find_commit_step, blen - 68, c) in
   wkr_r64(c, 24));

/// Perform fsp check release env (effect: openat, fstat, read, close, mmap).
effect(openat, fstat, read, close, mmap) fn fsp_check_release_env(p:int) -> int =
  let fd = wkr_open_ro_nf(p) in
  fd < 0 ? 0 :
  (let st = wkr_mmap_rw(256) in
   let sr = wkr_fstat(fd, st) in
   sr < 0 ? (let _c = wkr_close(fd) in 0) :
   (let mode = wkr_u32(st, 24) in
    let sz = wkr_r64(st, 48) in
    ((mode & 61440) != 32768 || sz <= 0 || sz > 4096) ? (let _c = wkr_close(fd) in 0) :
    (let buf = wkr_mmap_rw(4096) in
     let nr = wkr_read(fd, buf, sz) in
     let _c = wkr_close(fd) in
     nr <= 0 ? 0 : (fsp_valid_release_env_buf(buf, nr) == 1 ? 2 : 1))));

/// Perform fsp emit json (effect: write, mmap).
effect(write, mmap) fn fsp_emit_json(re_res:int, rec_sz:int, topo_sz:int, pend_sz:int) -> int =
  let re_ok = re_res > 0 ? 1 : 0 in
  let rc_ok = re_res == 2 ? 1 : 0 in
  let rec_ok = rec_sz > 0 ? 1 : 0 in
  let topo_ok = topo_sz > 0 ? 1 : 0 in
  let pend_p = pend_sz > 0 ? 1 : 0 in
  let passed = re_ok + rc_ok + rec_ok + topo_ok in
  let out = wkr_mmap_rw(512) in
  let t = wkr_mmap_rw(128) in
  let _l0 = fsp_s_j0(t) in let p1 = wpe_app_cstr(out, 0, t, _l0) in
  let _lt = passed == 4 ? fap_s_true(t) : fap_s_false(t) in let p2 = wpe_app_cstr(out, p1, t, _lt) in
  let _l1 = fsp_s_j1(t) in let p3 = wpe_app_cstr(out, p2, t, _l1) in
  let p4 = wpe_app_uint(out, p3, re_ok) in
  let _l2 = fsp_s_j2(t) in let p5 = wpe_app_cstr(out, p4, t, _l2) in
  let p6 = wpe_app_uint(out, p5, rc_ok) in
  let _l3 = fsp_s_j3(t) in let p7 = wpe_app_cstr(out, p6, t, _l3) in
  let p8 = wpe_app_uint(out, p7, rec_ok) in
  let _l4 = fsp_s_j4(t) in let p9 = wpe_app_cstr(out, p8, t, _l4) in
  let p10 = wpe_app_uint(out, p9, topo_ok) in
  let _l5 = fsp_s_j5(t) in let p11 = wpe_app_cstr(out, p10, t, _l5) in
  let p12 = wpe_app_uint(out, p11, pend_p) in
  let _l6 = fsp_s_j6(t) in let p13 = wpe_app_cstr(out, p12, t, _l6) in
  let p14 = wpe_app_uint(out, p13, passed) in
  let _l7 = fsp_s_j7(t) in let p15 = wpe_app_cstr(out, p14, t, _l7) in
  let _w = wkr_write(1, out, p15) in
  passed == 4 ? 0 : 64;

/// Perform fsp run default (effect: openat, fstat, read, write, close, mmap).
effect(openat, fstat, read, write, close, mmap) fn fsp_run_default() -> int =
  let p = wkr_mmap_rw(128) in
  let _0 = fsp_s_rel_env(p) in let re_res = fsp_check_release_env(p) in
  let _1 = fsp_s_rec(p) in let rec_sz = fap_stat_reg_nf(p) in
  let _2 = fsp_s_topo(p) in let topo_sz = fap_stat_reg_nf(p) in
  let _3 = fsp_s_pend(p) in let pend_sz = fap_stat_reg_nf(p) in
  fsp_emit_json(re_res, rec_sz, topo_sz, pend_sz);

/// Perform fsp run root (effect: openat, fstat, read, write, close, mmap).
effect(openat, fstat, read, write, close, mmap) fn fsp_run_root(root_p:int) -> int =
  let rlen = mvr_strlen(root_p, 300) in
  let rel = wkr_mmap_rw(128) in
  let dst = wkr_mmap_rw(512) in
  let _0 = fsp_s_r_rel_env(rel) in let _j0 = mvr_join_path(dst, root_p, rlen, rel, mvr_strlen(rel, 128)) in
  let re_res = _j0 > 0 ? fsp_check_release_env(dst) : 0 in
  let _1 = fsp_s_r_rec(rel) in let _j1 = mvr_join_path(dst, root_p, rlen, rel, mvr_strlen(rel, 128)) in
  let rec_sz = _j1 > 0 ? fap_stat_reg_nf(dst) : 0 in
  let _2 = fsp_s_r_topo(rel) in let _j2 = mvr_join_path(dst, root_p, rlen, rel, mvr_strlen(rel, 128)) in
  let topo_sz = _j2 > 0 ? fap_stat_reg_nf(dst) : 0 in
  let _3 = fsp_s_r_pend(rel) in let _j3 = mvr_join_path(dst, root_p, rlen, rel, mvr_strlen(rel, 128)) in
  let pend_sz = _j3 > 0 ? fap_stat_reg_nf(dst) : 0 in
  fsp_emit_json(re_res, rec_sz, topo_sz, pend_sz);

/// Perform fsp selftest (effect: write, mmap).
effect(write, mmap) fn fsp_selftest() -> int =
  let b = wkr_mmap_rw(128) in
  let l0 = fsp_s_st_ok(b) in let t0 = fsp_valid_release_env_buf(b, l0) == 1 ? 1 : 0 in
  let l1 = fsp_s_st_short(b) in let t1 = fsp_valid_release_env_buf(b, l1) == 0 ? 1 : 0 in
  let l2 = fsp_s_st_badhex(b) in let t2 = fsp_valid_release_env_buf(b, l2) == 0 ? 1 : 0 in
  let l3 = fsp_s_st_nokey(b) in let t3 = fsp_valid_release_env_buf(b, l3) == 0 ? 1 : 0 in
  let t4 = fsp_valid_release_env_buf(b, 0) == 0 ? 1 : 0 in
  let lf = fsp_s_flag(b) in let t5 = lf == 22 ? 1 : 0 in
  let ok = t0 + t1 + t2 + t3 + t4 + t5 in
  ok == 6 ? (let m = wkr_mmap_rw(64) in let ml = fsp_s_st_pass(m) in let _w = wkr_write(1, m, ml) in 0) :
            (let m = wkr_mmap_rw(64) in let ml = fsp_s_st_fail(m) in let _w = wkr_write(2, m, ml) in 1);


// --- REMOTE-HEALTH-CACHE-PREFLIGHT (read-only, O_NOFOLLOW, zero secrets, zero writes) ---
/// Perform rhc s flag (effect: mmap).
effect(mmap) fn rhc_s_flag(b:int) -> int =
  let _0 = wkr_sb(b, 0, 45) in let _1 = wkr_sb(b, 1, 45) in let _2 = wkr_sb(b, 2, 114) in let _3 = wkr_sb(b, 3, 101) in let _4 = wkr_sb(b, 4, 109) in let _5 = wkr_sb(b, 5, 111) in let _6 = wkr_sb(b, 6, 116) in let _7 = wkr_sb(b, 7, 101) in let _8 = wkr_sb(b, 8, 45) in let _9 = wkr_sb(b, 9, 104) in let _10 = wkr_sb(b, 10, 101) in let _11 = wkr_sb(b, 11, 97) in let _12 = wkr_sb(b, 12, 108) in let _13 = wkr_sb(b, 13, 116) in let _14 = wkr_sb(b, 14, 104) in let _15 = wkr_sb(b, 15, 45) in let _16 = wkr_sb(b, 16, 99) in let _17 = wkr_sb(b, 17, 97) in let _18 = wkr_sb(b, 18, 99) in let _19 = wkr_sb(b, 19, 104) in let _20 = wkr_sb(b, 20, 101) in let _21 = wkr_sb(b, 21, 45) in let _22 = wkr_sb(b, 22, 112) in let _23 = wkr_sb(b, 23, 114) in let _24 = wkr_sb(b, 24, 101) in let _25 = wkr_sb(b, 25, 102) in let _26 = wkr_sb(b, 26, 108) in let _27 = wkr_sb(b, 27, 105) in let _28 = wkr_sb(b, 28, 103) in let _29 = wkr_sb(b, 29, 104) in let _30 = wkr_sb(b, 30, 116) in let _z = wkr_sb(b, 31, 0) in 31 + (_z & 0);
/// Perform rhc s flag st (effect: mmap).
effect(mmap) fn rhc_s_flag_st(b:int) -> int =
  let _0 = wkr_sb(b, 0, 45) in let _1 = wkr_sb(b, 1, 45) in let _2 = wkr_sb(b, 2, 114) in let _3 = wkr_sb(b, 3, 101) in let _4 = wkr_sb(b, 4, 109) in let _5 = wkr_sb(b, 5, 111) in let _6 = wkr_sb(b, 6, 116) in let _7 = wkr_sb(b, 7, 101) in let _8 = wkr_sb(b, 8, 45) in let _9 = wkr_sb(b, 9, 104) in let _10 = wkr_sb(b, 10, 101) in let _11 = wkr_sb(b, 11, 97) in let _12 = wkr_sb(b, 12, 108) in let _13 = wkr_sb(b, 13, 116) in let _14 = wkr_sb(b, 14, 104) in let _15 = wkr_sb(b, 15, 45) in let _16 = wkr_sb(b, 16, 99) in let _17 = wkr_sb(b, 17, 97) in let _18 = wkr_sb(b, 18, 99) in let _19 = wkr_sb(b, 19, 104) in let _20 = wkr_sb(b, 20, 101) in let _21 = wkr_sb(b, 21, 45) in let _22 = wkr_sb(b, 22, 112) in let _23 = wkr_sb(b, 23, 114) in let _24 = wkr_sb(b, 24, 101) in let _25 = wkr_sb(b, 25, 102) in let _26 = wkr_sb(b, 26, 108) in let _27 = wkr_sb(b, 27, 105) in let _28 = wkr_sb(b, 28, 103) in let _29 = wkr_sb(b, 29, 104) in let _30 = wkr_sb(b, 30, 116) in let _31 = wkr_sb(b, 31, 45) in let _32 = wkr_sb(b, 32, 115) in let _33 = wkr_sb(b, 33, 101) in let _34 = wkr_sb(b, 34, 108) in let _35 = wkr_sb(b, 35, 102) in let _36 = wkr_sb(b, 36, 116) in let _37 = wkr_sb(b, 37, 101) in let _38 = wkr_sb(b, 38, 115) in let _39 = wkr_sb(b, 39, 116) in let _z = wkr_sb(b, 40, 0) in 40 + (_z & 0);
/// Perform rhc s flag dry (effect: mmap).
effect(mmap) fn rhc_s_flag_dry(b:int) -> int =
  let _0 = wkr_sb(b, 0, 45) in let _1 = wkr_sb(b, 1, 45) in let _2 = wkr_sb(b, 2, 100) in let _3 = wkr_sb(b, 3, 114) in let _4 = wkr_sb(b, 4, 121) in let _5 = wkr_sb(b, 5, 45) in let _6 = wkr_sb(b, 6, 114) in let _7 = wkr_sb(b, 7, 117) in let _8 = wkr_sb(b, 8, 110) in let _z = wkr_sb(b, 9, 0) in 9 + (_z & 0);
/// Perform rhc s script (effect: mmap).
effect(mmap) fn rhc_s_script(b:int) -> int =
  let _0 = wkr_sb(b, 0, 47) in let _1 = wkr_sb(b, 1, 117) in let _2 = wkr_sb(b, 2, 115) in let _3 = wkr_sb(b, 3, 114) in let _4 = wkr_sb(b, 4, 47) in let _5 = wkr_sb(b, 5, 108) in let _6 = wkr_sb(b, 6, 111) in let _7 = wkr_sb(b, 7, 99) in let _8 = wkr_sb(b, 8, 97) in let _9 = wkr_sb(b, 9, 108) in let _10 = wkr_sb(b, 10, 47) in let _11 = wkr_sb(b, 11, 115) in let _12 = wkr_sb(b, 12, 98) in let _13 = wkr_sb(b, 13, 105) in let _14 = wkr_sb(b, 14, 110) in let _15 = wkr_sb(b, 15, 47) in let _16 = wkr_sb(b, 16, 109) in let _17 = wkr_sb(b, 17, 99) in let _18 = wkr_sb(b, 18, 112) in let _19 = wkr_sb(b, 19, 45) in let _20 = wkr_sb(b, 20, 119) in let _21 = wkr_sb(b, 21, 101) in let _22 = wkr_sb(b, 22, 98) in let _23 = wkr_sb(b, 23, 97) in let _24 = wkr_sb(b, 24, 103) in let _25 = wkr_sb(b, 25, 101) in let _26 = wkr_sb(b, 26, 110) in let _27 = wkr_sb(b, 27, 116) in let _28 = wkr_sb(b, 28, 115) in let _29 = wkr_sb(b, 29, 45) in let _30 = wkr_sb(b, 30, 114) in let _31 = wkr_sb(b, 31, 101) in let _32 = wkr_sb(b, 32, 102) in let _33 = wkr_sb(b, 33, 114) in let _34 = wkr_sb(b, 34, 101) in let _35 = wkr_sb(b, 35, 115) in let _36 = wkr_sb(b, 36, 104) in let _37 = wkr_sb(b, 37, 45) in let _38 = wkr_sb(b, 38, 114) in let _39 = wkr_sb(b, 39, 101) in let _40 = wkr_sb(b, 40, 109) in let _41 = wkr_sb(b, 41, 111) in let _42 = wkr_sb(b, 42, 116) in let _43 = wkr_sb(b, 43, 101) in let _44 = wkr_sb(b, 44, 45) in let _45 = wkr_sb(b, 45, 99) in let _46 = wkr_sb(b, 46, 97) in let _47 = wkr_sb(b, 47, 99) in let _48 = wkr_sb(b, 48, 104) in let _49 = wkr_sb(b, 49, 101) in let _50 = wkr_sb(b, 50, 115) in let _51 = wkr_sb(b, 51, 46) in let _52 = wkr_sb(b, 52, 112) in let _53 = wkr_sb(b, 53, 121) in let _z = wkr_sb(b, 54, 0) in 54 + (_z & 0);
/// Perform rhc s rel env (effect: mmap).
effect(mmap) fn rhc_s_rel_env(b:int) -> int =
  let _0 = wkr_sb(b, 0, 47) in let _1 = wkr_sb(b, 1, 118) in let _2 = wkr_sb(b, 2, 97) in let _3 = wkr_sb(b, 3, 114) in let _4 = wkr_sb(b, 4, 47) in let _5 = wkr_sb(b, 5, 116) in let _6 = wkr_sb(b, 6, 109) in let _7 = wkr_sb(b, 7, 112) in let _8 = wkr_sb(b, 8, 47) in let _9 = wkr_sb(b, 9, 109) in let _10 = wkr_sb(b, 10, 99) in let _11 = wkr_sb(b, 11, 112) in let _12 = wkr_sb(b, 12, 45) in let _13 = wkr_sb(b, 13, 119) in let _14 = wkr_sb(b, 14, 101) in let _15 = wkr_sb(b, 15, 98) in let _16 = wkr_sb(b, 16, 97) in let _17 = wkr_sb(b, 17, 103) in let _18 = wkr_sb(b, 18, 101) in let _19 = wkr_sb(b, 19, 110) in let _20 = wkr_sb(b, 20, 116) in let _21 = wkr_sb(b, 21, 115) in let _22 = wkr_sb(b, 22, 47) in let _23 = wkr_sb(b, 23, 99) in let _24 = wkr_sb(b, 24, 111) in let _25 = wkr_sb(b, 25, 110) in let _26 = wkr_sb(b, 26, 116) in let _27 = wkr_sb(b, 27, 114) in let _28 = wkr_sb(b, 28, 111) in let _29 = wkr_sb(b, 29, 108) in let _30 = wkr_sb(b, 30, 45) in let _31 = wkr_sb(b, 31, 112) in let _32 = wkr_sb(b, 32, 108) in let _33 = wkr_sb(b, 33, 97) in let _34 = wkr_sb(b, 34, 110) in let _35 = wkr_sb(b, 35, 101) in let _36 = wkr_sb(b, 36, 47) in let _37 = wkr_sb(b, 37, 99) in let _38 = wkr_sb(b, 38, 117) in let _39 = wkr_sb(b, 39, 114) in let _40 = wkr_sb(b, 40, 114) in let _41 = wkr_sb(b, 41, 101) in let _42 = wkr_sb(b, 42, 110) in let _43 = wkr_sb(b, 43, 116) in let _44 = wkr_sb(b, 44, 47) in let _45 = wkr_sb(b, 45, 114) in let _46 = wkr_sb(b, 46, 101) in let _47 = wkr_sb(b, 47, 108) in let _48 = wkr_sb(b, 48, 101) in let _49 = wkr_sb(b, 49, 97) in let _50 = wkr_sb(b, 50, 115) in let _51 = wkr_sb(b, 51, 101) in let _52 = wkr_sb(b, 52, 47) in let _53 = wkr_sb(b, 53, 114) in let _54 = wkr_sb(b, 54, 101) in let _55 = wkr_sb(b, 55, 108) in let _56 = wkr_sb(b, 56, 101) in let _57 = wkr_sb(b, 57, 97) in let _58 = wkr_sb(b, 58, 115) in let _59 = wkr_sb(b, 59, 101) in let _60 = wkr_sb(b, 60, 46) in let _61 = wkr_sb(b, 61, 101) in let _62 = wkr_sb(b, 62, 110) in let _63 = wkr_sb(b, 63, 118) in let _z = wkr_sb(b, 64, 0) in 64 + (_z & 0);
/// Perform rhc s hdir (effect: mmap).
effect(mmap) fn rhc_s_hdir(b:int) -> int =
  let _0 = wkr_sb(b, 0, 47) in let _1 = wkr_sb(b, 1, 118) in let _2 = wkr_sb(b, 2, 97) in let _3 = wkr_sb(b, 3, 114) in let _4 = wkr_sb(b, 4, 47) in let _5 = wkr_sb(b, 5, 108) in let _6 = wkr_sb(b, 6, 105) in let _7 = wkr_sb(b, 7, 98) in let _8 = wkr_sb(b, 8, 47) in let _9 = wkr_sb(b, 9, 109) in let _10 = wkr_sb(b, 10, 99) in let _11 = wkr_sb(b, 11, 112) in let _12 = wkr_sb(b, 12, 45) in let _13 = wkr_sb(b, 13, 119) in let _14 = wkr_sb(b, 14, 101) in let _15 = wkr_sb(b, 15, 98) in let _16 = wkr_sb(b, 16, 97) in let _17 = wkr_sb(b, 17, 103) in let _18 = wkr_sb(b, 18, 101) in let _19 = wkr_sb(b, 19, 110) in let _20 = wkr_sb(b, 20, 116) in let _21 = wkr_sb(b, 21, 115) in let _22 = wkr_sb(b, 22, 47) in let _23 = wkr_sb(b, 23, 114) in let _24 = wkr_sb(b, 24, 117) in let _25 = wkr_sb(b, 25, 110) in let _26 = wkr_sb(b, 26, 116) in let _27 = wkr_sb(b, 27, 105) in let _28 = wkr_sb(b, 28, 109) in let _29 = wkr_sb(b, 29, 101) in let _30 = wkr_sb(b, 30, 47) in let _31 = wkr_sb(b, 31, 114) in let _32 = wkr_sb(b, 32, 101) in let _33 = wkr_sb(b, 33, 109) in let _34 = wkr_sb(b, 34, 111) in let _35 = wkr_sb(b, 35, 116) in let _36 = wkr_sb(b, 36, 101) in let _37 = wkr_sb(b, 37, 95) in let _38 = wkr_sb(b, 38, 104) in let _39 = wkr_sb(b, 39, 101) in let _40 = wkr_sb(b, 40, 97) in let _41 = wkr_sb(b, 41, 108) in let _42 = wkr_sb(b, 42, 116) in let _43 = wkr_sb(b, 43, 104) in let _44 = wkr_sb(b, 44, 95) in let _45 = wkr_sb(b, 45, 99) in let _46 = wkr_sb(b, 46, 97) in let _47 = wkr_sb(b, 47, 99) in let _48 = wkr_sb(b, 48, 104) in let _49 = wkr_sb(b, 49, 101) in let _z = wkr_sb(b, 50, 0) in 50 + (_z & 0);
/// Perform rhc s cdir (effect: mmap).
effect(mmap) fn rhc_s_cdir(b:int) -> int =
  let _0 = wkr_sb(b, 0, 47) in let _1 = wkr_sb(b, 1, 118) in let _2 = wkr_sb(b, 2, 97) in let _3 = wkr_sb(b, 3, 114) in let _4 = wkr_sb(b, 4, 47) in let _5 = wkr_sb(b, 5, 108) in let _6 = wkr_sb(b, 6, 105) in let _7 = wkr_sb(b, 7, 98) in let _8 = wkr_sb(b, 8, 47) in let _9 = wkr_sb(b, 9, 109) in let _10 = wkr_sb(b, 10, 99) in let _11 = wkr_sb(b, 11, 112) in let _12 = wkr_sb(b, 12, 45) in let _13 = wkr_sb(b, 13, 119) in let _14 = wkr_sb(b, 14, 101) in let _15 = wkr_sb(b, 15, 98) in let _16 = wkr_sb(b, 16, 97) in let _17 = wkr_sb(b, 17, 103) in let _18 = wkr_sb(b, 18, 101) in let _19 = wkr_sb(b, 19, 110) in let _20 = wkr_sb(b, 20, 116) in let _21 = wkr_sb(b, 21, 115) in let _22 = wkr_sb(b, 22, 47) in let _23 = wkr_sb(b, 23, 114) in let _24 = wkr_sb(b, 24, 117) in let _25 = wkr_sb(b, 25, 110) in let _26 = wkr_sb(b, 26, 116) in let _27 = wkr_sb(b, 27, 105) in let _28 = wkr_sb(b, 28, 109) in let _29 = wkr_sb(b, 29, 101) in let _30 = wkr_sb(b, 30, 47) in let _31 = wkr_sb(b, 31, 114) in let _32 = wkr_sb(b, 32, 101) in let _33 = wkr_sb(b, 33, 109) in let _34 = wkr_sb(b, 34, 111) in let _35 = wkr_sb(b, 35, 116) in let _36 = wkr_sb(b, 36, 101) in let _37 = wkr_sb(b, 37, 95) in let _38 = wkr_sb(b, 38, 99) in let _39 = wkr_sb(b, 39, 97) in let _40 = wkr_sb(b, 40, 112) in let _41 = wkr_sb(b, 41, 97) in let _42 = wkr_sb(b, 42, 98) in let _43 = wkr_sb(b, 43, 105) in let _44 = wkr_sb(b, 44, 108) in let _45 = wkr_sb(b, 45, 105) in let _46 = wkr_sb(b, 46, 116) in let _47 = wkr_sb(b, 47, 105) in let _48 = wkr_sb(b, 48, 101) in let _49 = wkr_sb(b, 49, 115) in let _z = wkr_sb(b, 50, 0) in 50 + (_z & 0);
/// Perform rhc s r script (effect: mmap).
effect(mmap) fn rhc_s_r_script(b:int) -> int =
  let _0 = wkr_sb(b, 0, 117) in let _1 = wkr_sb(b, 1, 115) in let _2 = wkr_sb(b, 2, 114) in let _3 = wkr_sb(b, 3, 47) in let _4 = wkr_sb(b, 4, 108) in let _5 = wkr_sb(b, 5, 111) in let _6 = wkr_sb(b, 6, 99) in let _7 = wkr_sb(b, 7, 97) in let _8 = wkr_sb(b, 8, 108) in let _9 = wkr_sb(b, 9, 47) in let _10 = wkr_sb(b, 10, 115) in let _11 = wkr_sb(b, 11, 98) in let _12 = wkr_sb(b, 12, 105) in let _13 = wkr_sb(b, 13, 110) in let _14 = wkr_sb(b, 14, 47) in let _15 = wkr_sb(b, 15, 109) in let _16 = wkr_sb(b, 16, 99) in let _17 = wkr_sb(b, 17, 112) in let _18 = wkr_sb(b, 18, 45) in let _19 = wkr_sb(b, 19, 119) in let _20 = wkr_sb(b, 20, 101) in let _21 = wkr_sb(b, 21, 98) in let _22 = wkr_sb(b, 22, 97) in let _23 = wkr_sb(b, 23, 103) in let _24 = wkr_sb(b, 24, 101) in let _25 = wkr_sb(b, 25, 110) in let _26 = wkr_sb(b, 26, 116) in let _27 = wkr_sb(b, 27, 115) in let _28 = wkr_sb(b, 28, 45) in let _29 = wkr_sb(b, 29, 114) in let _30 = wkr_sb(b, 30, 101) in let _31 = wkr_sb(b, 31, 102) in let _32 = wkr_sb(b, 32, 114) in let _33 = wkr_sb(b, 33, 101) in let _34 = wkr_sb(b, 34, 115) in let _35 = wkr_sb(b, 35, 104) in let _36 = wkr_sb(b, 36, 45) in let _37 = wkr_sb(b, 37, 114) in let _38 = wkr_sb(b, 38, 101) in let _39 = wkr_sb(b, 39, 109) in let _40 = wkr_sb(b, 40, 111) in let _41 = wkr_sb(b, 41, 116) in let _42 = wkr_sb(b, 42, 101) in let _43 = wkr_sb(b, 43, 45) in let _44 = wkr_sb(b, 44, 99) in let _45 = wkr_sb(b, 45, 97) in let _46 = wkr_sb(b, 46, 99) in let _47 = wkr_sb(b, 47, 104) in let _48 = wkr_sb(b, 48, 101) in let _49 = wkr_sb(b, 49, 115) in let _50 = wkr_sb(b, 50, 46) in let _51 = wkr_sb(b, 51, 112) in let _52 = wkr_sb(b, 52, 121) in let _z = wkr_sb(b, 53, 0) in 53 + (_z & 0);
/// Perform rhc s r rel env (effect: mmap).
effect(mmap) fn rhc_s_r_rel_env(b:int) -> int =
  let _0 = wkr_sb(b, 0, 118) in let _1 = wkr_sb(b, 1, 97) in let _2 = wkr_sb(b, 2, 114) in let _3 = wkr_sb(b, 3, 47) in let _4 = wkr_sb(b, 4, 116) in let _5 = wkr_sb(b, 5, 109) in let _6 = wkr_sb(b, 6, 112) in let _7 = wkr_sb(b, 7, 47) in let _8 = wkr_sb(b, 8, 109) in let _9 = wkr_sb(b, 9, 99) in let _10 = wkr_sb(b, 10, 112) in let _11 = wkr_sb(b, 11, 45) in let _12 = wkr_sb(b, 12, 119) in let _13 = wkr_sb(b, 13, 101) in let _14 = wkr_sb(b, 14, 98) in let _15 = wkr_sb(b, 15, 97) in let _16 = wkr_sb(b, 16, 103) in let _17 = wkr_sb(b, 17, 101) in let _18 = wkr_sb(b, 18, 110) in let _19 = wkr_sb(b, 19, 116) in let _20 = wkr_sb(b, 20, 115) in let _21 = wkr_sb(b, 21, 47) in let _22 = wkr_sb(b, 22, 99) in let _23 = wkr_sb(b, 23, 111) in let _24 = wkr_sb(b, 24, 110) in let _25 = wkr_sb(b, 25, 116) in let _26 = wkr_sb(b, 26, 114) in let _27 = wkr_sb(b, 27, 111) in let _28 = wkr_sb(b, 28, 108) in let _29 = wkr_sb(b, 29, 45) in let _30 = wkr_sb(b, 30, 112) in let _31 = wkr_sb(b, 31, 108) in let _32 = wkr_sb(b, 32, 97) in let _33 = wkr_sb(b, 33, 110) in let _34 = wkr_sb(b, 34, 101) in let _35 = wkr_sb(b, 35, 47) in let _36 = wkr_sb(b, 36, 99) in let _37 = wkr_sb(b, 37, 117) in let _38 = wkr_sb(b, 38, 114) in let _39 = wkr_sb(b, 39, 114) in let _40 = wkr_sb(b, 40, 101) in let _41 = wkr_sb(b, 41, 110) in let _42 = wkr_sb(b, 42, 116) in let _43 = wkr_sb(b, 43, 47) in let _44 = wkr_sb(b, 44, 114) in let _45 = wkr_sb(b, 45, 101) in let _46 = wkr_sb(b, 46, 108) in let _47 = wkr_sb(b, 47, 101) in let _48 = wkr_sb(b, 48, 97) in let _49 = wkr_sb(b, 49, 115) in let _50 = wkr_sb(b, 50, 101) in let _51 = wkr_sb(b, 51, 47) in let _52 = wkr_sb(b, 52, 114) in let _53 = wkr_sb(b, 53, 101) in let _54 = wkr_sb(b, 54, 108) in let _55 = wkr_sb(b, 55, 101) in let _56 = wkr_sb(b, 56, 97) in let _57 = wkr_sb(b, 57, 115) in let _58 = wkr_sb(b, 58, 101) in let _59 = wkr_sb(b, 59, 46) in let _60 = wkr_sb(b, 60, 101) in let _61 = wkr_sb(b, 61, 110) in let _62 = wkr_sb(b, 62, 118) in let _z = wkr_sb(b, 63, 0) in 63 + (_z & 0);
/// Perform rhc s r hdir (effect: mmap).
effect(mmap) fn rhc_s_r_hdir(b:int) -> int =
  let _0 = wkr_sb(b, 0, 118) in let _1 = wkr_sb(b, 1, 97) in let _2 = wkr_sb(b, 2, 114) in let _3 = wkr_sb(b, 3, 47) in let _4 = wkr_sb(b, 4, 108) in let _5 = wkr_sb(b, 5, 105) in let _6 = wkr_sb(b, 6, 98) in let _7 = wkr_sb(b, 7, 47) in let _8 = wkr_sb(b, 8, 109) in let _9 = wkr_sb(b, 9, 99) in let _10 = wkr_sb(b, 10, 112) in let _11 = wkr_sb(b, 11, 45) in let _12 = wkr_sb(b, 12, 119) in let _13 = wkr_sb(b, 13, 101) in let _14 = wkr_sb(b, 14, 98) in let _15 = wkr_sb(b, 15, 97) in let _16 = wkr_sb(b, 16, 103) in let _17 = wkr_sb(b, 17, 101) in let _18 = wkr_sb(b, 18, 110) in let _19 = wkr_sb(b, 19, 116) in let _20 = wkr_sb(b, 20, 115) in let _21 = wkr_sb(b, 21, 47) in let _22 = wkr_sb(b, 22, 114) in let _23 = wkr_sb(b, 23, 117) in let _24 = wkr_sb(b, 24, 110) in let _25 = wkr_sb(b, 25, 116) in let _26 = wkr_sb(b, 26, 105) in let _27 = wkr_sb(b, 27, 109) in let _28 = wkr_sb(b, 28, 101) in let _29 = wkr_sb(b, 29, 47) in let _30 = wkr_sb(b, 30, 114) in let _31 = wkr_sb(b, 31, 101) in let _32 = wkr_sb(b, 32, 109) in let _33 = wkr_sb(b, 33, 111) in let _34 = wkr_sb(b, 34, 116) in let _35 = wkr_sb(b, 35, 101) in let _36 = wkr_sb(b, 36, 95) in let _37 = wkr_sb(b, 37, 104) in let _38 = wkr_sb(b, 38, 101) in let _39 = wkr_sb(b, 39, 97) in let _40 = wkr_sb(b, 40, 108) in let _41 = wkr_sb(b, 41, 116) in let _42 = wkr_sb(b, 42, 104) in let _43 = wkr_sb(b, 43, 95) in let _44 = wkr_sb(b, 44, 99) in let _45 = wkr_sb(b, 45, 97) in let _46 = wkr_sb(b, 46, 99) in let _47 = wkr_sb(b, 47, 104) in let _48 = wkr_sb(b, 48, 101) in let _z = wkr_sb(b, 49, 0) in 49 + (_z & 0);
/// Perform rhc s r cdir (effect: mmap).
effect(mmap) fn rhc_s_r_cdir(b:int) -> int =
  let _0 = wkr_sb(b, 0, 118) in let _1 = wkr_sb(b, 1, 97) in let _2 = wkr_sb(b, 2, 114) in let _3 = wkr_sb(b, 3, 47) in let _4 = wkr_sb(b, 4, 108) in let _5 = wkr_sb(b, 5, 105) in let _6 = wkr_sb(b, 6, 98) in let _7 = wkr_sb(b, 7, 47) in let _8 = wkr_sb(b, 8, 109) in let _9 = wkr_sb(b, 9, 99) in let _10 = wkr_sb(b, 10, 112) in let _11 = wkr_sb(b, 11, 45) in let _12 = wkr_sb(b, 12, 119) in let _13 = wkr_sb(b, 13, 101) in let _14 = wkr_sb(b, 14, 98) in let _15 = wkr_sb(b, 15, 97) in let _16 = wkr_sb(b, 16, 103) in let _17 = wkr_sb(b, 17, 101) in let _18 = wkr_sb(b, 18, 110) in let _19 = wkr_sb(b, 19, 116) in let _20 = wkr_sb(b, 20, 115) in let _21 = wkr_sb(b, 21, 47) in let _22 = wkr_sb(b, 22, 114) in let _23 = wkr_sb(b, 23, 117) in let _24 = wkr_sb(b, 24, 110) in let _25 = wkr_sb(b, 25, 116) in let _26 = wkr_sb(b, 26, 105) in let _27 = wkr_sb(b, 27, 109) in let _28 = wkr_sb(b, 28, 101) in let _29 = wkr_sb(b, 29, 47) in let _30 = wkr_sb(b, 30, 114) in let _31 = wkr_sb(b, 31, 101) in let _32 = wkr_sb(b, 32, 109) in let _33 = wkr_sb(b, 33, 111) in let _34 = wkr_sb(b, 34, 116) in let _35 = wkr_sb(b, 35, 101) in let _36 = wkr_sb(b, 36, 95) in let _37 = wkr_sb(b, 37, 99) in let _38 = wkr_sb(b, 38, 97) in let _39 = wkr_sb(b, 39, 112) in let _40 = wkr_sb(b, 40, 97) in let _41 = wkr_sb(b, 41, 98) in let _42 = wkr_sb(b, 42, 105) in let _43 = wkr_sb(b, 43, 108) in let _44 = wkr_sb(b, 44, 105) in let _45 = wkr_sb(b, 45, 116) in let _46 = wkr_sb(b, 46, 105) in let _47 = wkr_sb(b, 47, 101) in let _48 = wkr_sb(b, 48, 115) in let _z = wkr_sb(b, 49, 0) in 49 + (_z & 0);
/// Perform rhc s j0 (effect: mmap).
effect(mmap) fn rhc_s_j0(b:int) -> int =
  let _0 = buf_set_u64(b, 0, 63919505744507) in 6;
/// Perform rhc s j1 (effect: mmap).
effect(mmap) fn rhc_s_j1(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 4189022085448540716) in let _w1 = buf_set_u64(b, 8, 7957683951322362402) in let _w2 = buf_set_u64(b, 16, 7811042145906686316) in let _w3 = buf_set_u64(b, 24, 8296241990063384425) in let _w4 = buf_set_u64(b, 32, 7741511238179975779) in let _s5 = buf_set_u64(b, 40, 14882) in 42;
/// Perform rhc s j2 (effect: mmap).
effect(mmap) fn rhc_s_j2(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 8314037903335498284) in let _w1 = buf_set_u64(b, 8, 7741511246736088933) in let _s2 = buf_set_u64(b, 16, 14882) in 18;
/// Perform rhc s j3 (effect: mmap).
effect(mmap) fn rhc_s_j3(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 7526760042811892268) in let _w1 = buf_set_u64(b, 8, 2480198475529675871) in let _s2 = wkr_sb(b, 16, 58) in 17;
/// Perform rhc s j4 (effect: mmap).
effect(mmap) fn rhc_s_j4(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 7594299807928361516) in let _s1 = buf_set_u64(b, 8, 63919505760114) in 14;
/// Perform rhc s j5 (effect: mmap).
effect(mmap) fn rhc_s_j5(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 8316850424063926828) in let _w1 = buf_set_u64(b, 8, 2478217241492025439) in let _s2 = wkr_sb(b, 16, 58) in 17;
/// Perform rhc s j6 (effect: mmap).
effect(mmap) fn rhc_s_j6(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 8316850424063926828) in let _w1 = buf_set_u64(b, 8, 4189029769229071455) in let _w2 = buf_set_u64(b, 16, 7310014432550202420) in let _w3 = buf_set_u64(b, 24, 6877952606851981172) in let _w4 = buf_set_u64(b, 32, 3184108855938344306) in let _w5 = buf_set_u64(b, 40, 2482439370270996258) in let _s6 = buf_set_u64(b, 48, 175976506) in 52;
/// Perform rhc s st pass (effect: mmap).
effect(mmap) fn rhc_s_st_pass(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 5214963121928357202) in let _w1 = buf_set_u64(b, 8, 4702707200161497413) in let _w2 = buf_set_u64(b, 16, 5063543861197228099) in let _w3 = buf_set_u64(b, 24, 4995441227278534988) in let _w4 = buf_set_u64(b, 32, 5781870213235754572) in let _w5 = buf_set_u64(b, 40, 735827498638725953) in 48;
/// Perform rhc s st fail (effect: mmap).
effect(mmap) fn rhc_s_st_fail(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 5214963121928357202) in let _w1 = buf_set_u64(b, 8, 4702707200161497413) in let _w2 = buf_set_u64(b, 16, 5063543861197228099) in let _w3 = buf_set_u64(b, 24, 4995441227278534988) in let _w4 = buf_set_u64(b, 32, 5061294272856475212) in let _s5 = buf_set_u64(b, 40, 172771649) in 44;

/// Perform rhc open dir nf (effect: openat).
effect(openat) fn rhc_open_dir_nf(p:int) -> int = sys_openat(0 - 100, p, 196608, 0);

/// Perform rhc stat dir nf (effect: openat, fstat, close, mmap).
effect(openat, fstat, close, mmap) fn rhc_stat_dir_nf(p:int) -> int =
  let fd = rhc_open_dir_nf(p) in
  fd < 0 ? 0 :
  (let st = wkr_mmap_rw(256) in
   let sr = wkr_fstat(fd, st) in
   let _c = wkr_close(fd) in
   sr < 0 ? 0 :
   (let mode = wkr_u32(st, 24) in
    ((mode & 61440) == 16384) ? 1 : 0));

/// Perform rhc emit json (effect: write, mmap).
effect(write, mmap) fn rhc_emit_json(scr_sz:int, re_sz:int, h_ok:int, c_ok:int) -> int =
  let s_ok = scr_sz > 0 ? 1 : 0 in
  let r_ok = re_sz > 0 ? 1 : 0 in
  let passed = s_ok + r_ok + h_ok + c_ok in
  let out = wkr_mmap_rw(512) in
  let t = wkr_mmap_rw(128) in
  let _l0 = rhc_s_j0(t) in let p1 = wpe_app_cstr(out, 0, t, _l0) in
  let _lt = passed == 4 ? fap_s_true(t) : fap_s_false(t) in let p2 = wpe_app_cstr(out, p1, t, _lt) in
  let _l1 = rhc_s_j1(t) in let p3 = wpe_app_cstr(out, p2, t, _l1) in
  let p4 = wpe_app_uint(out, p3, s_ok) in
  let _l2 = rhc_s_j2(t) in let p5 = wpe_app_cstr(out, p4, t, _l2) in
  let p6 = wpe_app_uint(out, p5, r_ok) in
  let _l3 = rhc_s_j3(t) in let p7 = wpe_app_cstr(out, p6, t, _l3) in
  let p8 = wpe_app_uint(out, p7, h_ok) in
  let _l4 = rhc_s_j4(t) in let p9 = wpe_app_cstr(out, p8, t, _l4) in
  let p10 = wpe_app_uint(out, p9, c_ok) in
  let _l5 = rhc_s_j5(t) in let p11 = wpe_app_cstr(out, p10, t, _l5) in
  let p12 = wpe_app_uint(out, p11, passed) in
  let _l6 = rhc_s_j6(t) in let p13 = wpe_app_cstr(out, p12, t, _l6) in
  let _w = wkr_write(1, out, p13) in
  passed == 4 ? 0 : 64;

/// Perform rhc run default (effect: openat, fstat, write, close, mmap).
effect(openat, fstat, write, close, mmap) fn rhc_run_default() -> int =
  let p = wkr_mmap_rw(128) in
  let _0 = rhc_s_script(p) in let scr_sz = fap_stat_reg_nf(p) in
  let _1 = rhc_s_rel_env(p) in let re_sz = fap_stat_reg_nf(p) in
  let _2 = rhc_s_hdir(p) in let h_ok = rhc_stat_dir_nf(p) in
  let _3 = rhc_s_cdir(p) in let c_ok = rhc_stat_dir_nf(p) in
  rhc_emit_json(scr_sz, re_sz, h_ok, c_ok);

/// Perform rhc run root (effect: openat, fstat, write, close, mmap).
effect(openat, fstat, write, close, mmap) fn rhc_run_root(root_p:int) -> int =
  let rlen = mvr_strlen(root_p, 300) in
  let rel = wkr_mmap_rw(128) in
  let dst = wkr_mmap_rw(512) in
  let _0 = rhc_s_r_script(rel) in let _j0 = mvr_join_path(dst, root_p, rlen, rel, mvr_strlen(rel, 128)) in
  let scr_sz = _j0 > 0 ? fap_stat_reg_nf(dst) : 0 in
  let _1 = rhc_s_r_rel_env(rel) in let _j1 = mvr_join_path(dst, root_p, rlen, rel, mvr_strlen(rel, 128)) in
  let re_sz = _j1 > 0 ? fap_stat_reg_nf(dst) : 0 in
  let _2 = rhc_s_r_hdir(rel) in let _j2 = mvr_join_path(dst, root_p, rlen, rel, mvr_strlen(rel, 128)) in
  let h_ok = _j2 > 0 ? rhc_stat_dir_nf(dst) : 0 in
  let _3 = rhc_s_r_cdir(rel) in let _j3 = mvr_join_path(dst, root_p, rlen, rel, mvr_strlen(rel, 128)) in
  let c_ok = _j3 > 0 ? rhc_stat_dir_nf(dst) : 0 in
  rhc_emit_json(scr_sz, re_sz, h_ok, c_ok);

/// Perform rhc selftest (effect: write, mmap).
effect(write, mmap) fn rhc_selftest() -> int =
  let b = wkr_mmap_rw(128) in
  let t0 = rhc_s_flag(b) == 31 ? 1 : 0 in
  let t1 = rhc_s_flag_st(b) == 40 ? 1 : 0 in
  let t2 = rhc_s_flag_dry(b) == 9 ? 1 : 0 in
  let t3 = rhc_s_script(b) == 54 ? 1 : 0 in
  let t4 = rhc_s_hdir(b) == 50 ? 1 : 0 in
  let t5 = rhc_s_cdir(b) == 50 ? 1 : 0 in
  let ok = t0 + t1 + t2 + t3 + t4 + t5 in
  ok == 6 ? (let m = wkr_mmap_rw(64) in let ml = rhc_s_st_pass(m) in let _w = wkr_write(1, m, ml) in 0) :
            (let m = wkr_mmap_rw(64) in let ml = rhc_s_st_fail(m) in let _w = wkr_write(2, m, ml) in 1);


// --- RESOURCE-CATALOG-REFRESH-PREFLIGHT (read-only, O_NOFOLLOW, zero secrets, zero writes) ---
/// Perform rcr s flag (effect: mmap).
effect(mmap) fn rcr_s_flag(b:int) -> int =
  let _0 = wkr_sb(b, 0, 45) in let _1 = wkr_sb(b, 1, 45) in let _2 = wkr_sb(b, 2, 114) in let _3 = wkr_sb(b, 3, 101) in let _4 = wkr_sb(b, 4, 115) in let _5 = wkr_sb(b, 5, 111) in let _6 = wkr_sb(b, 6, 117) in let _7 = wkr_sb(b, 7, 114) in let _8 = wkr_sb(b, 8, 99) in let _9 = wkr_sb(b, 9, 101) in let _10 = wkr_sb(b, 10, 45) in let _11 = wkr_sb(b, 11, 99) in let _12 = wkr_sb(b, 12, 97) in let _13 = wkr_sb(b, 13, 116) in let _14 = wkr_sb(b, 14, 97) in let _15 = wkr_sb(b, 15, 108) in let _16 = wkr_sb(b, 16, 111) in let _17 = wkr_sb(b, 17, 103) in let _18 = wkr_sb(b, 18, 45) in let _19 = wkr_sb(b, 19, 114) in let _20 = wkr_sb(b, 20, 101) in let _21 = wkr_sb(b, 21, 102) in let _22 = wkr_sb(b, 22, 114) in let _23 = wkr_sb(b, 23, 101) in let _24 = wkr_sb(b, 24, 115) in let _25 = wkr_sb(b, 25, 104) in let _26 = wkr_sb(b, 26, 45) in let _27 = wkr_sb(b, 27, 112) in let _28 = wkr_sb(b, 28, 114) in let _29 = wkr_sb(b, 29, 101) in let _30 = wkr_sb(b, 30, 102) in let _31 = wkr_sb(b, 31, 108) in let _32 = wkr_sb(b, 32, 105) in let _33 = wkr_sb(b, 33, 103) in let _34 = wkr_sb(b, 34, 104) in let _35 = wkr_sb(b, 35, 116) in let _z = wkr_sb(b, 36, 0) in 36 + (_z & 0);
/// Perform rcr s flag st (effect: mmap).
effect(mmap) fn rcr_s_flag_st(b:int) -> int =
  let _0 = wkr_sb(b, 0, 45) in let _1 = wkr_sb(b, 1, 45) in let _2 = wkr_sb(b, 2, 114) in let _3 = wkr_sb(b, 3, 101) in let _4 = wkr_sb(b, 4, 115) in let _5 = wkr_sb(b, 5, 111) in let _6 = wkr_sb(b, 6, 117) in let _7 = wkr_sb(b, 7, 114) in let _8 = wkr_sb(b, 8, 99) in let _9 = wkr_sb(b, 9, 101) in let _10 = wkr_sb(b, 10, 45) in let _11 = wkr_sb(b, 11, 99) in let _12 = wkr_sb(b, 12, 97) in let _13 = wkr_sb(b, 13, 116) in let _14 = wkr_sb(b, 14, 97) in let _15 = wkr_sb(b, 15, 108) in let _16 = wkr_sb(b, 16, 111) in let _17 = wkr_sb(b, 17, 103) in let _18 = wkr_sb(b, 18, 45) in let _19 = wkr_sb(b, 19, 114) in let _20 = wkr_sb(b, 20, 101) in let _21 = wkr_sb(b, 21, 102) in let _22 = wkr_sb(b, 22, 114) in let _23 = wkr_sb(b, 23, 101) in let _24 = wkr_sb(b, 24, 115) in let _25 = wkr_sb(b, 25, 104) in let _26 = wkr_sb(b, 26, 45) in let _27 = wkr_sb(b, 27, 112) in let _28 = wkr_sb(b, 28, 114) in let _29 = wkr_sb(b, 29, 101) in let _30 = wkr_sb(b, 30, 102) in let _31 = wkr_sb(b, 31, 108) in let _32 = wkr_sb(b, 32, 105) in let _33 = wkr_sb(b, 33, 103) in let _34 = wkr_sb(b, 34, 104) in let _35 = wkr_sb(b, 35, 116) in let _36 = wkr_sb(b, 36, 45) in let _37 = wkr_sb(b, 37, 115) in let _38 = wkr_sb(b, 38, 101) in let _39 = wkr_sb(b, 39, 108) in let _40 = wkr_sb(b, 40, 102) in let _41 = wkr_sb(b, 41, 116) in let _42 = wkr_sb(b, 42, 101) in let _43 = wkr_sb(b, 43, 115) in let _44 = wkr_sb(b, 44, 116) in let _z = wkr_sb(b, 45, 0) in 45 + (_z & 0);
/// Perform rcr s rel env (effect: mmap).
effect(mmap) fn rcr_s_rel_env(b:int) -> int =
  let _0 = wkr_sb(b, 0, 47) in let _1 = wkr_sb(b, 1, 118) in let _2 = wkr_sb(b, 2, 97) in let _3 = wkr_sb(b, 3, 114) in let _4 = wkr_sb(b, 4, 47) in let _5 = wkr_sb(b, 5, 116) in let _6 = wkr_sb(b, 6, 109) in let _7 = wkr_sb(b, 7, 112) in let _8 = wkr_sb(b, 8, 47) in let _9 = wkr_sb(b, 9, 109) in let _10 = wkr_sb(b, 10, 99) in let _11 = wkr_sb(b, 11, 112) in let _12 = wkr_sb(b, 12, 45) in let _13 = wkr_sb(b, 13, 119) in let _14 = wkr_sb(b, 14, 101) in let _15 = wkr_sb(b, 15, 98) in let _16 = wkr_sb(b, 16, 97) in let _17 = wkr_sb(b, 17, 103) in let _18 = wkr_sb(b, 18, 101) in let _19 = wkr_sb(b, 19, 110) in let _20 = wkr_sb(b, 20, 116) in let _21 = wkr_sb(b, 21, 115) in let _22 = wkr_sb(b, 22, 47) in let _23 = wkr_sb(b, 23, 99) in let _24 = wkr_sb(b, 24, 111) in let _25 = wkr_sb(b, 25, 110) in let _26 = wkr_sb(b, 26, 116) in let _27 = wkr_sb(b, 27, 114) in let _28 = wkr_sb(b, 28, 111) in let _29 = wkr_sb(b, 29, 108) in let _30 = wkr_sb(b, 30, 45) in let _31 = wkr_sb(b, 31, 112) in let _32 = wkr_sb(b, 32, 108) in let _33 = wkr_sb(b, 33, 97) in let _34 = wkr_sb(b, 34, 110) in let _35 = wkr_sb(b, 35, 101) in let _36 = wkr_sb(b, 36, 47) in let _37 = wkr_sb(b, 37, 99) in let _38 = wkr_sb(b, 38, 117) in let _39 = wkr_sb(b, 39, 114) in let _40 = wkr_sb(b, 40, 114) in let _41 = wkr_sb(b, 41, 101) in let _42 = wkr_sb(b, 42, 110) in let _43 = wkr_sb(b, 43, 116) in let _44 = wkr_sb(b, 44, 47) in let _45 = wkr_sb(b, 45, 114) in let _46 = wkr_sb(b, 46, 101) in let _47 = wkr_sb(b, 47, 108) in let _48 = wkr_sb(b, 48, 101) in let _49 = wkr_sb(b, 49, 97) in let _50 = wkr_sb(b, 50, 115) in let _51 = wkr_sb(b, 51, 101) in let _52 = wkr_sb(b, 52, 47) in let _53 = wkr_sb(b, 53, 114) in let _54 = wkr_sb(b, 54, 101) in let _55 = wkr_sb(b, 55, 108) in let _56 = wkr_sb(b, 56, 101) in let _57 = wkr_sb(b, 57, 97) in let _58 = wkr_sb(b, 58, 115) in let _59 = wkr_sb(b, 59, 101) in let _60 = wkr_sb(b, 60, 46) in let _61 = wkr_sb(b, 61, 101) in let _62 = wkr_sb(b, 62, 110) in let _63 = wkr_sb(b, 63, 118) in let _z = wkr_sb(b, 64, 0) in 64 + (_z & 0);
/// Perform rcr s cat mod (effect: mmap).
effect(mmap) fn rcr_s_cat_mod(b:int) -> int =
  let _0 = wkr_sb(b, 0, 47) in let _1 = wkr_sb(b, 1, 118) in let _2 = wkr_sb(b, 2, 97) in let _3 = wkr_sb(b, 3, 114) in let _4 = wkr_sb(b, 4, 47) in let _5 = wkr_sb(b, 5, 116) in let _6 = wkr_sb(b, 6, 109) in let _7 = wkr_sb(b, 7, 112) in let _8 = wkr_sb(b, 8, 47) in let _9 = wkr_sb(b, 9, 109) in let _10 = wkr_sb(b, 10, 99) in let _11 = wkr_sb(b, 11, 112) in let _12 = wkr_sb(b, 12, 45) in let _13 = wkr_sb(b, 13, 119) in let _14 = wkr_sb(b, 14, 101) in let _15 = wkr_sb(b, 15, 98) in let _16 = wkr_sb(b, 16, 97) in let _17 = wkr_sb(b, 17, 103) in let _18 = wkr_sb(b, 18, 101) in let _19 = wkr_sb(b, 19, 110) in let _20 = wkr_sb(b, 20, 116) in let _21 = wkr_sb(b, 21, 115) in let _22 = wkr_sb(b, 22, 47) in let _23 = wkr_sb(b, 23, 99) in let _24 = wkr_sb(b, 24, 111) in let _25 = wkr_sb(b, 25, 110) in let _26 = wkr_sb(b, 26, 116) in let _27 = wkr_sb(b, 27, 114) in let _28 = wkr_sb(b, 28, 111) in let _29 = wkr_sb(b, 29, 108) in let _30 = wkr_sb(b, 30, 45) in let _31 = wkr_sb(b, 31, 112) in let _32 = wkr_sb(b, 32, 108) in let _33 = wkr_sb(b, 33, 97) in let _34 = wkr_sb(b, 34, 110) in let _35 = wkr_sb(b, 35, 101) in let _36 = wkr_sb(b, 36, 47) in let _37 = wkr_sb(b, 37, 99) in let _38 = wkr_sb(b, 38, 117) in let _39 = wkr_sb(b, 39, 114) in let _40 = wkr_sb(b, 40, 114) in let _41 = wkr_sb(b, 41, 101) in let _42 = wkr_sb(b, 42, 110) in let _43 = wkr_sb(b, 43, 116) in let _44 = wkr_sb(b, 44, 47) in let _45 = wkr_sb(b, 45, 114) in let _46 = wkr_sb(b, 46, 101) in let _47 = wkr_sb(b, 47, 108) in let _48 = wkr_sb(b, 48, 101) in let _49 = wkr_sb(b, 49, 97) in let _50 = wkr_sb(b, 50, 115) in let _51 = wkr_sb(b, 51, 101) in let _52 = wkr_sb(b, 52, 47) in let _53 = wkr_sb(b, 53, 115) in let _54 = wkr_sb(b, 54, 114) in let _55 = wkr_sb(b, 55, 99) in let _56 = wkr_sb(b, 56, 47) in let _57 = wkr_sb(b, 57, 109) in let _58 = wkr_sb(b, 58, 99) in let _59 = wkr_sb(b, 59, 112) in let _60 = wkr_sb(b, 60, 95) in let _61 = wkr_sb(b, 61, 119) in let _62 = wkr_sb(b, 62, 101) in let _63 = wkr_sb(b, 63, 98) in let _64 = wkr_sb(b, 64, 97) in let _65 = wkr_sb(b, 65, 103) in let _66 = wkr_sb(b, 66, 101) in let _67 = wkr_sb(b, 67, 110) in let _68 = wkr_sb(b, 68, 116) in let _69 = wkr_sb(b, 69, 115) in let _70 = wkr_sb(b, 70, 47) in let _71 = wkr_sb(b, 71, 114) in let _72 = wkr_sb(b, 72, 101) in let _73 = wkr_sb(b, 73, 115) in let _74 = wkr_sb(b, 74, 111) in let _75 = wkr_sb(b, 75, 117) in let _76 = wkr_sb(b, 76, 114) in let _77 = wkr_sb(b, 77, 99) in let _78 = wkr_sb(b, 78, 101) in let _79 = wkr_sb(b, 79, 95) in let _80 = wkr_sb(b, 80, 99) in let _81 = wkr_sb(b, 81, 97) in let _82 = wkr_sb(b, 82, 116) in let _83 = wkr_sb(b, 83, 97) in let _84 = wkr_sb(b, 84, 108) in let _85 = wkr_sb(b, 85, 111) in let _86 = wkr_sb(b, 86, 103) in let _87 = wkr_sb(b, 87, 46) in let _88 = wkr_sb(b, 88, 112) in let _89 = wkr_sb(b, 89, 121) in let _z = wkr_sb(b, 90, 0) in 90 + (_z & 0);
/// Perform rcr s idx dir (effect: mmap).
effect(mmap) fn rcr_s_idx_dir(b:int) -> int =
  let _0 = wkr_sb(b, 0, 47) in let _1 = wkr_sb(b, 1, 118) in let _2 = wkr_sb(b, 2, 97) in let _3 = wkr_sb(b, 3, 114) in let _4 = wkr_sb(b, 4, 47) in let _5 = wkr_sb(b, 5, 108) in let _6 = wkr_sb(b, 6, 105) in let _7 = wkr_sb(b, 7, 98) in let _8 = wkr_sb(b, 8, 47) in let _9 = wkr_sb(b, 9, 109) in let _10 = wkr_sb(b, 10, 99) in let _11 = wkr_sb(b, 11, 112) in let _12 = wkr_sb(b, 12, 45) in let _13 = wkr_sb(b, 13, 119) in let _14 = wkr_sb(b, 14, 101) in let _15 = wkr_sb(b, 15, 98) in let _16 = wkr_sb(b, 16, 97) in let _17 = wkr_sb(b, 17, 103) in let _18 = wkr_sb(b, 18, 101) in let _19 = wkr_sb(b, 19, 110) in let _20 = wkr_sb(b, 20, 116) in let _21 = wkr_sb(b, 21, 115) in let _22 = wkr_sb(b, 22, 47) in let _23 = wkr_sb(b, 23, 114) in let _24 = wkr_sb(b, 24, 117) in let _25 = wkr_sb(b, 25, 110) in let _26 = wkr_sb(b, 26, 116) in let _27 = wkr_sb(b, 27, 105) in let _28 = wkr_sb(b, 28, 109) in let _29 = wkr_sb(b, 29, 101) in let _30 = wkr_sb(b, 30, 47) in let _31 = wkr_sb(b, 31, 112) in let _32 = wkr_sb(b, 32, 114) in let _33 = wkr_sb(b, 33, 111) in let _34 = wkr_sb(b, 34, 106) in let _35 = wkr_sb(b, 35, 101) in let _36 = wkr_sb(b, 36, 99) in let _37 = wkr_sb(b, 37, 116) in let _38 = wkr_sb(b, 38, 95) in let _39 = wkr_sb(b, 39, 100) in let _40 = wkr_sb(b, 40, 105) in let _41 = wkr_sb(b, 41, 115) in let _42 = wkr_sb(b, 42, 99) in let _43 = wkr_sb(b, 43, 111) in let _44 = wkr_sb(b, 44, 118) in let _45 = wkr_sb(b, 45, 101) in let _46 = wkr_sb(b, 46, 114) in let _47 = wkr_sb(b, 47, 121) in let _48 = wkr_sb(b, 48, 95) in let _49 = wkr_sb(b, 49, 105) in let _50 = wkr_sb(b, 50, 110) in let _51 = wkr_sb(b, 51, 100) in let _52 = wkr_sb(b, 52, 101) in let _53 = wkr_sb(b, 53, 120) in let _z = wkr_sb(b, 54, 0) in 54 + (_z & 0);
/// Perform rcr s db (effect: mmap).
effect(mmap) fn rcr_s_db(b:int) -> int =
  let _0 = wkr_sb(b, 0, 47) in let _1 = wkr_sb(b, 1, 118) in let _2 = wkr_sb(b, 2, 97) in let _3 = wkr_sb(b, 3, 114) in let _4 = wkr_sb(b, 4, 47) in let _5 = wkr_sb(b, 5, 108) in let _6 = wkr_sb(b, 6, 105) in let _7 = wkr_sb(b, 7, 98) in let _8 = wkr_sb(b, 8, 47) in let _9 = wkr_sb(b, 9, 109) in let _10 = wkr_sb(b, 10, 99) in let _11 = wkr_sb(b, 11, 112) in let _12 = wkr_sb(b, 12, 45) in let _13 = wkr_sb(b, 13, 119) in let _14 = wkr_sb(b, 14, 101) in let _15 = wkr_sb(b, 15, 98) in let _16 = wkr_sb(b, 16, 97) in let _17 = wkr_sb(b, 17, 103) in let _18 = wkr_sb(b, 18, 101) in let _19 = wkr_sb(b, 19, 110) in let _20 = wkr_sb(b, 20, 116) in let _21 = wkr_sb(b, 21, 115) in let _22 = wkr_sb(b, 22, 47) in let _23 = wkr_sb(b, 23, 114) in let _24 = wkr_sb(b, 24, 117) in let _25 = wkr_sb(b, 25, 110) in let _26 = wkr_sb(b, 26, 116) in let _27 = wkr_sb(b, 27, 105) in let _28 = wkr_sb(b, 28, 109) in let _29 = wkr_sb(b, 29, 101) in let _30 = wkr_sb(b, 30, 47) in let _31 = wkr_sb(b, 31, 115) in let _32 = wkr_sb(b, 32, 116) in let _33 = wkr_sb(b, 33, 97) in let _34 = wkr_sb(b, 34, 116) in let _35 = wkr_sb(b, 35, 101) in let _36 = wkr_sb(b, 36, 45) in let _37 = wkr_sb(b, 37, 105) in let _38 = wkr_sb(b, 38, 110) in let _39 = wkr_sb(b, 39, 100) in let _40 = wkr_sb(b, 40, 101) in let _41 = wkr_sb(b, 41, 120) in let _42 = wkr_sb(b, 42, 46) in let _43 = wkr_sb(b, 43, 115) in let _44 = wkr_sb(b, 44, 113) in let _45 = wkr_sb(b, 45, 108) in let _46 = wkr_sb(b, 46, 105) in let _47 = wkr_sb(b, 47, 116) in let _48 = wkr_sb(b, 48, 101) in let _49 = wkr_sb(b, 49, 51) in let _z = wkr_sb(b, 50, 0) in 50 + (_z & 0);
/// Perform rcr s r rel env (effect: mmap).
effect(mmap) fn rcr_s_r_rel_env(b:int) -> int =
  let _0 = wkr_sb(b, 0, 118) in let _1 = wkr_sb(b, 1, 97) in let _2 = wkr_sb(b, 2, 114) in let _3 = wkr_sb(b, 3, 47) in let _4 = wkr_sb(b, 4, 116) in let _5 = wkr_sb(b, 5, 109) in let _6 = wkr_sb(b, 6, 112) in let _7 = wkr_sb(b, 7, 47) in let _8 = wkr_sb(b, 8, 109) in let _9 = wkr_sb(b, 9, 99) in let _10 = wkr_sb(b, 10, 112) in let _11 = wkr_sb(b, 11, 45) in let _12 = wkr_sb(b, 12, 119) in let _13 = wkr_sb(b, 13, 101) in let _14 = wkr_sb(b, 14, 98) in let _15 = wkr_sb(b, 15, 97) in let _16 = wkr_sb(b, 16, 103) in let _17 = wkr_sb(b, 17, 101) in let _18 = wkr_sb(b, 18, 110) in let _19 = wkr_sb(b, 19, 116) in let _20 = wkr_sb(b, 20, 115) in let _21 = wkr_sb(b, 21, 47) in let _22 = wkr_sb(b, 22, 99) in let _23 = wkr_sb(b, 23, 111) in let _24 = wkr_sb(b, 24, 110) in let _25 = wkr_sb(b, 25, 116) in let _26 = wkr_sb(b, 26, 114) in let _27 = wkr_sb(b, 27, 111) in let _28 = wkr_sb(b, 28, 108) in let _29 = wkr_sb(b, 29, 45) in let _30 = wkr_sb(b, 30, 112) in let _31 = wkr_sb(b, 31, 108) in let _32 = wkr_sb(b, 32, 97) in let _33 = wkr_sb(b, 33, 110) in let _34 = wkr_sb(b, 34, 101) in let _35 = wkr_sb(b, 35, 47) in let _36 = wkr_sb(b, 36, 99) in let _37 = wkr_sb(b, 37, 117) in let _38 = wkr_sb(b, 38, 114) in let _39 = wkr_sb(b, 39, 114) in let _40 = wkr_sb(b, 40, 101) in let _41 = wkr_sb(b, 41, 110) in let _42 = wkr_sb(b, 42, 116) in let _43 = wkr_sb(b, 43, 47) in let _44 = wkr_sb(b, 44, 114) in let _45 = wkr_sb(b, 45, 101) in let _46 = wkr_sb(b, 46, 108) in let _47 = wkr_sb(b, 47, 101) in let _48 = wkr_sb(b, 48, 97) in let _49 = wkr_sb(b, 49, 115) in let _50 = wkr_sb(b, 50, 101) in let _51 = wkr_sb(b, 51, 47) in let _52 = wkr_sb(b, 52, 114) in let _53 = wkr_sb(b, 53, 101) in let _54 = wkr_sb(b, 54, 108) in let _55 = wkr_sb(b, 55, 101) in let _56 = wkr_sb(b, 56, 97) in let _57 = wkr_sb(b, 57, 115) in let _58 = wkr_sb(b, 58, 101) in let _59 = wkr_sb(b, 59, 46) in let _60 = wkr_sb(b, 60, 101) in let _61 = wkr_sb(b, 61, 110) in let _62 = wkr_sb(b, 62, 118) in let _z = wkr_sb(b, 63, 0) in 63 + (_z & 0);
/// Perform rcr s r cat mod (effect: mmap).
effect(mmap) fn rcr_s_r_cat_mod(b:int) -> int =
  let _0 = wkr_sb(b, 0, 118) in let _1 = wkr_sb(b, 1, 97) in let _2 = wkr_sb(b, 2, 114) in let _3 = wkr_sb(b, 3, 47) in let _4 = wkr_sb(b, 4, 116) in let _5 = wkr_sb(b, 5, 109) in let _6 = wkr_sb(b, 6, 112) in let _7 = wkr_sb(b, 7, 47) in let _8 = wkr_sb(b, 8, 109) in let _9 = wkr_sb(b, 9, 99) in let _10 = wkr_sb(b, 10, 112) in let _11 = wkr_sb(b, 11, 45) in let _12 = wkr_sb(b, 12, 119) in let _13 = wkr_sb(b, 13, 101) in let _14 = wkr_sb(b, 14, 98) in let _15 = wkr_sb(b, 15, 97) in let _16 = wkr_sb(b, 16, 103) in let _17 = wkr_sb(b, 17, 101) in let _18 = wkr_sb(b, 18, 110) in let _19 = wkr_sb(b, 19, 116) in let _20 = wkr_sb(b, 20, 115) in let _21 = wkr_sb(b, 21, 47) in let _22 = wkr_sb(b, 22, 99) in let _23 = wkr_sb(b, 23, 111) in let _24 = wkr_sb(b, 24, 110) in let _25 = wkr_sb(b, 25, 116) in let _26 = wkr_sb(b, 26, 114) in let _27 = wkr_sb(b, 27, 111) in let _28 = wkr_sb(b, 28, 108) in let _29 = wkr_sb(b, 29, 45) in let _30 = wkr_sb(b, 30, 112) in let _31 = wkr_sb(b, 31, 108) in let _32 = wkr_sb(b, 32, 97) in let _33 = wkr_sb(b, 33, 110) in let _34 = wkr_sb(b, 34, 101) in let _35 = wkr_sb(b, 35, 47) in let _36 = wkr_sb(b, 36, 99) in let _37 = wkr_sb(b, 37, 117) in let _38 = wkr_sb(b, 38, 114) in let _39 = wkr_sb(b, 39, 114) in let _40 = wkr_sb(b, 40, 101) in let _41 = wkr_sb(b, 41, 110) in let _42 = wkr_sb(b, 42, 116) in let _43 = wkr_sb(b, 43, 47) in let _44 = wkr_sb(b, 44, 114) in let _45 = wkr_sb(b, 45, 101) in let _46 = wkr_sb(b, 46, 108) in let _47 = wkr_sb(b, 47, 101) in let _48 = wkr_sb(b, 48, 97) in let _49 = wkr_sb(b, 49, 115) in let _50 = wkr_sb(b, 50, 101) in let _51 = wkr_sb(b, 51, 47) in let _52 = wkr_sb(b, 52, 115) in let _53 = wkr_sb(b, 53, 114) in let _54 = wkr_sb(b, 54, 99) in let _55 = wkr_sb(b, 55, 47) in let _56 = wkr_sb(b, 56, 109) in let _57 = wkr_sb(b, 57, 99) in let _58 = wkr_sb(b, 58, 112) in let _59 = wkr_sb(b, 59, 95) in let _60 = wkr_sb(b, 60, 119) in let _61 = wkr_sb(b, 61, 101) in let _62 = wkr_sb(b, 62, 98) in let _63 = wkr_sb(b, 63, 97) in let _64 = wkr_sb(b, 64, 103) in let _65 = wkr_sb(b, 65, 101) in let _66 = wkr_sb(b, 66, 110) in let _67 = wkr_sb(b, 67, 116) in let _68 = wkr_sb(b, 68, 115) in let _69 = wkr_sb(b, 69, 47) in let _70 = wkr_sb(b, 70, 114) in let _71 = wkr_sb(b, 71, 101) in let _72 = wkr_sb(b, 72, 115) in let _73 = wkr_sb(b, 73, 111) in let _74 = wkr_sb(b, 74, 117) in let _75 = wkr_sb(b, 75, 114) in let _76 = wkr_sb(b, 76, 99) in let _77 = wkr_sb(b, 77, 101) in let _78 = wkr_sb(b, 78, 95) in let _79 = wkr_sb(b, 79, 99) in let _80 = wkr_sb(b, 80, 97) in let _81 = wkr_sb(b, 81, 116) in let _82 = wkr_sb(b, 82, 97) in let _83 = wkr_sb(b, 83, 108) in let _84 = wkr_sb(b, 84, 111) in let _85 = wkr_sb(b, 85, 103) in let _86 = wkr_sb(b, 86, 46) in let _87 = wkr_sb(b, 87, 112) in let _88 = wkr_sb(b, 88, 121) in let _z = wkr_sb(b, 89, 0) in 89 + (_z & 0);
/// Perform rcr s r idx dir (effect: mmap).
effect(mmap) fn rcr_s_r_idx_dir(b:int) -> int =
  let _0 = wkr_sb(b, 0, 118) in let _1 = wkr_sb(b, 1, 97) in let _2 = wkr_sb(b, 2, 114) in let _3 = wkr_sb(b, 3, 47) in let _4 = wkr_sb(b, 4, 108) in let _5 = wkr_sb(b, 5, 105) in let _6 = wkr_sb(b, 6, 98) in let _7 = wkr_sb(b, 7, 47) in let _8 = wkr_sb(b, 8, 109) in let _9 = wkr_sb(b, 9, 99) in let _10 = wkr_sb(b, 10, 112) in let _11 = wkr_sb(b, 11, 45) in let _12 = wkr_sb(b, 12, 119) in let _13 = wkr_sb(b, 13, 101) in let _14 = wkr_sb(b, 14, 98) in let _15 = wkr_sb(b, 15, 97) in let _16 = wkr_sb(b, 16, 103) in let _17 = wkr_sb(b, 17, 101) in let _18 = wkr_sb(b, 18, 110) in let _19 = wkr_sb(b, 19, 116) in let _20 = wkr_sb(b, 20, 115) in let _21 = wkr_sb(b, 21, 47) in let _22 = wkr_sb(b, 22, 114) in let _23 = wkr_sb(b, 23, 117) in let _24 = wkr_sb(b, 24, 110) in let _25 = wkr_sb(b, 25, 116) in let _26 = wkr_sb(b, 26, 105) in let _27 = wkr_sb(b, 27, 109) in let _28 = wkr_sb(b, 28, 101) in let _29 = wkr_sb(b, 29, 47) in let _30 = wkr_sb(b, 30, 112) in let _31 = wkr_sb(b, 31, 114) in let _32 = wkr_sb(b, 32, 111) in let _33 = wkr_sb(b, 33, 106) in let _34 = wkr_sb(b, 34, 101) in let _35 = wkr_sb(b, 35, 99) in let _36 = wkr_sb(b, 36, 116) in let _37 = wkr_sb(b, 37, 95) in let _38 = wkr_sb(b, 38, 100) in let _39 = wkr_sb(b, 39, 105) in let _40 = wkr_sb(b, 40, 115) in let _41 = wkr_sb(b, 41, 99) in let _42 = wkr_sb(b, 42, 111) in let _43 = wkr_sb(b, 43, 118) in let _44 = wkr_sb(b, 44, 101) in let _45 = wkr_sb(b, 45, 114) in let _46 = wkr_sb(b, 46, 121) in let _47 = wkr_sb(b, 47, 95) in let _48 = wkr_sb(b, 48, 105) in let _49 = wkr_sb(b, 49, 110) in let _50 = wkr_sb(b, 50, 100) in let _51 = wkr_sb(b, 51, 101) in let _52 = wkr_sb(b, 52, 120) in let _z = wkr_sb(b, 53, 0) in 53 + (_z & 0);
/// Perform rcr s r db (effect: mmap).
effect(mmap) fn rcr_s_r_db(b:int) -> int =
  let _0 = wkr_sb(b, 0, 118) in let _1 = wkr_sb(b, 1, 97) in let _2 = wkr_sb(b, 2, 114) in let _3 = wkr_sb(b, 3, 47) in let _4 = wkr_sb(b, 4, 108) in let _5 = wkr_sb(b, 5, 105) in let _6 = wkr_sb(b, 6, 98) in let _7 = wkr_sb(b, 7, 47) in let _8 = wkr_sb(b, 8, 109) in let _9 = wkr_sb(b, 9, 99) in let _10 = wkr_sb(b, 10, 112) in let _11 = wkr_sb(b, 11, 45) in let _12 = wkr_sb(b, 12, 119) in let _13 = wkr_sb(b, 13, 101) in let _14 = wkr_sb(b, 14, 98) in let _15 = wkr_sb(b, 15, 97) in let _16 = wkr_sb(b, 16, 103) in let _17 = wkr_sb(b, 17, 101) in let _18 = wkr_sb(b, 18, 110) in let _19 = wkr_sb(b, 19, 116) in let _20 = wkr_sb(b, 20, 115) in let _21 = wkr_sb(b, 21, 47) in let _22 = wkr_sb(b, 22, 114) in let _23 = wkr_sb(b, 23, 117) in let _24 = wkr_sb(b, 24, 110) in let _25 = wkr_sb(b, 25, 116) in let _26 = wkr_sb(b, 26, 105) in let _27 = wkr_sb(b, 27, 109) in let _28 = wkr_sb(b, 28, 101) in let _29 = wkr_sb(b, 29, 47) in let _30 = wkr_sb(b, 30, 115) in let _31 = wkr_sb(b, 31, 116) in let _32 = wkr_sb(b, 32, 97) in let _33 = wkr_sb(b, 33, 116) in let _34 = wkr_sb(b, 34, 101) in let _35 = wkr_sb(b, 35, 45) in let _36 = wkr_sb(b, 36, 105) in let _37 = wkr_sb(b, 37, 110) in let _38 = wkr_sb(b, 38, 100) in let _39 = wkr_sb(b, 39, 101) in let _40 = wkr_sb(b, 40, 120) in let _41 = wkr_sb(b, 41, 46) in let _42 = wkr_sb(b, 42, 115) in let _43 = wkr_sb(b, 43, 113) in let _44 = wkr_sb(b, 44, 108) in let _45 = wkr_sb(b, 45, 105) in let _46 = wkr_sb(b, 46, 116) in let _47 = wkr_sb(b, 47, 101) in let _48 = wkr_sb(b, 48, 51) in let _z = wkr_sb(b, 49, 0) in 49 + (_z & 0);
/// Perform rcr s j0 (effect: mmap).
effect(mmap) fn rcr_s_j0(b:int) -> int =
  let _0 = buf_set_u64(b, 0, 63919505744507) in 6;
/// Perform rcr s j1 (effect: mmap).
effect(mmap) fn rcr_s_j1(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 4189022085448540716) in let _w1 = buf_set_u64(b, 8, 7957683951322362402) in let _w2 = buf_set_u64(b, 16, 7811042145906686316) in let _w3 = buf_set_u64(b, 24, 8224184396025456489) in let _w4 = buf_set_u64(b, 32, 7304668666847915109) in let _s5 = buf_set_u64(b, 40, 16363393474590318) in 47;
/// Perform rcr s j2 (effect: mmap).
effect(mmap) fn rcr_s_j2(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 8028899388172739116) in let _w1 = buf_set_u64(b, 8, 7741511169443979111) in let _s2 = buf_set_u64(b, 16, 14882) in 18;
/// Perform rcr s j3 (effect: mmap).
effect(mmap) fn rcr_s_j3(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 6879359912831951404) in let _w1 = buf_set_u64(b, 8, 4189028729494858084) in 16;
/// Perform rcr s j4 (effect: mmap).
effect(mmap) fn rcr_s_j4(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 6874028368165282348) in let _s1 = buf_set_u64(b, 8, 16363393474585188) in 15;
/// Perform rcr s j5 (effect: mmap).
effect(mmap) fn rcr_s_j5(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 8316850424063926828) in let _w1 = buf_set_u64(b, 8, 2478217241492025439) in let _s2 = wkr_sb(b, 16, 58) in 17;
/// Perform rcr s j6 (effect: mmap).
effect(mmap) fn rcr_s_j6(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 8316850424063926828) in let _w1 = buf_set_u64(b, 8, 4189029769229071455) in let _w2 = buf_set_u64(b, 16, 7310014432550202420) in let _w3 = buf_set_u64(b, 24, 6877952606851981172) in let _w4 = buf_set_u64(b, 32, 3184108855938344306) in let _w5 = buf_set_u64(b, 40, 2482439370270996258) in let _s6 = buf_set_u64(b, 48, 175976506) in 52;
/// Perform rcr s st pass (effect: mmap).
effect(mmap) fn rcr_s_st_pass(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 4990923338413196626) in let _w1 = buf_set_u64(b, 8, 5138409543323173727) in let _w2 = buf_set_u64(b, 16, 5211585413466378847) in let _w3 = buf_set_u64(b, 24, 5136720714687205471) in let _w4 = buf_set_u64(b, 32, 6072625008190903368) in let _w5 = buf_set_u64(b, 40, 6004214541097128773) in let _s6 = buf_set_u64(b, 48, 43858736672) in 53;
/// Perform rcr s st fail (effect: mmap).
effect(mmap) fn rcr_s_st_fail(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 4990923338413196626) in let _w1 = buf_set_u64(b, 8, 5138409543323173727) in let _w2 = buf_set_u64(b, 16, 5211585413466378847) in let _w3 = buf_set_u64(b, 24, 5136720714687205471) in let _w4 = buf_set_u64(b, 32, 6072625008190903368) in let _w5 = buf_set_u64(b, 40, 5496996590114853701) in let _s6 = wkr_sb(b, 48, 10) in 49;

/// Perform rcr emit json (effect: write, mmap).
effect(write, mmap) fn rcr_emit_json(re_sz:int, cm_sz:int, id_ok:int, db_sz:int) -> int =
  let re_ok = re_sz > 0 ? 1 : 0 in
  let cm_ok = cm_sz > 0 ? 1 : 0 in
  let db_ok = db_sz > 0 ? 1 : 0 in
  let passed = re_ok + cm_ok + id_ok + db_ok in
  let out = wkr_mmap_rw(512) in
  let t = wkr_mmap_rw(128) in
  let _l0 = rcr_s_j0(t) in let p1 = wpe_app_cstr(out, 0, t, _l0) in
  let _lt = passed == 4 ? fap_s_true(t) : fap_s_false(t) in let p2 = wpe_app_cstr(out, p1, t, _lt) in
  let _l1 = rcr_s_j1(t) in let p3 = wpe_app_cstr(out, p2, t, _l1) in
  let p4 = wpe_app_uint(out, p3, re_ok) in
  let _l2 = rcr_s_j2(t) in let p5 = wpe_app_cstr(out, p4, t, _l2) in
  let p6 = wpe_app_uint(out, p5, cm_ok) in
  let _l3 = rcr_s_j3(t) in let p7 = wpe_app_cstr(out, p6, t, _l3) in
  let p8 = wpe_app_uint(out, p7, id_ok) in
  let _l4 = rcr_s_j4(t) in let p9 = wpe_app_cstr(out, p8, t, _l4) in
  let p10 = wpe_app_uint(out, p9, db_ok) in
  let _l5 = rcr_s_j5(t) in let p11 = wpe_app_cstr(out, p10, t, _l5) in
  let p12 = wpe_app_uint(out, p11, passed) in
  let _l6 = rcr_s_j6(t) in let p13 = wpe_app_cstr(out, p12, t, _l6) in
  let _w = wkr_write(1, out, p13) in
  passed == 4 ? 0 : 64;

/// Perform rcr run default (effect: openat, fstat, write, close, mmap).
effect(openat, fstat, write, close, mmap) fn rcr_run_default() -> int =
  let p = wkr_mmap_rw(128) in
  let _0 = rcr_s_rel_env(p) in let re_sz = fap_stat_reg_nf(p) in
  let _1 = rcr_s_cat_mod(p) in let cm_sz = fap_stat_reg_nf(p) in
  let _2 = rcr_s_idx_dir(p) in let id_ok = rhc_stat_dir_nf(p) in
  let _3 = rcr_s_db(p) in let db_sz = fap_stat_reg_nf(p) in
  rcr_emit_json(re_sz, cm_sz, id_ok, db_sz);

/// Perform rcr run root (effect: openat, fstat, write, close, mmap).
effect(openat, fstat, write, close, mmap) fn rcr_run_root(root_p:int) -> int =
  let rlen = mvr_strlen(root_p, 300) in
  let rel = wkr_mmap_rw(128) in
  let dst = wkr_mmap_rw(512) in
  let _0 = rcr_s_r_rel_env(rel) in let _j0 = mvr_join_path(dst, root_p, rlen, rel, mvr_strlen(rel, 128)) in
  let re_sz = _j0 > 0 ? fap_stat_reg_nf(dst) : 0 in
  let _1 = rcr_s_r_cat_mod(rel) in let _j1 = mvr_join_path(dst, root_p, rlen, rel, mvr_strlen(rel, 128)) in
  let cm_sz = _j1 > 0 ? fap_stat_reg_nf(dst) : 0 in
  let _2 = rcr_s_r_idx_dir(rel) in let _j2 = mvr_join_path(dst, root_p, rlen, rel, mvr_strlen(rel, 128)) in
  let id_ok = _j2 > 0 ? rhc_stat_dir_nf(dst) : 0 in
  let _3 = rcr_s_r_db(rel) in let _j3 = mvr_join_path(dst, root_p, rlen, rel, mvr_strlen(rel, 128)) in
  let db_sz = _j3 > 0 ? fap_stat_reg_nf(dst) : 0 in
  rcr_emit_json(re_sz, cm_sz, id_ok, db_sz);

/// Perform rcr selftest (effect: write, mmap).
effect(write, mmap) fn rcr_selftest() -> int =
  let b = wkr_mmap_rw(128) in
  let t0 = rcr_s_flag(b) == 36 ? 1 : 0 in
  let t1 = rcr_s_flag_st(b) == 45 ? 1 : 0 in
  let t2 = rcr_s_rel_env(b) == 64 ? 1 : 0 in
  let t3 = rcr_s_cat_mod(b) == 90 ? 1 : 0 in
  let t4 = rcr_s_idx_dir(b) == 54 ? 1 : 0 in
  let t5 = rcr_s_db(b) == 50 ? 1 : 0 in
  let ok = t0 + t1 + t2 + t3 + t4 + t5 in
  ok == 6 ? (let m = wkr_mmap_rw(64) in let ml = rcr_s_st_pass(m) in let _w = wkr_write(1, m, ml) in 0) :
            (let m = wkr_mmap_rw(64) in let ml = rcr_s_st_fail(m) in let _w = wkr_write(2, m, ml) in 1);


// --- --background-gc-preflight (read-only non-recursive) ---
/// Perform bgc s flag (effect: mmap).
effect(mmap) fn bgc_s_flag(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 8243675717504740653) in let _w1 = buf_set_u64(b, 8, 3270571199057261935) in let _w2 = buf_set_u64(b, 16, 7523097616841011824) in let _s3 = buf_set_u64(b, 24, 116) in 25;
/// Perform bgc s flag st (effect: mmap).
effect(mmap) fn bgc_s_flag_st(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 8243675717504740653) in let _w1 = buf_set_u64(b, 8, 3270571199057261935) in let _w2 = buf_set_u64(b, 16, 7523097616841011824) in let _w3 = buf_set_u64(b, 24, 7310580710873705844) in let _s4 = buf_set_u64(b, 32, 29811) in 34;
/// Perform bgc s rel env (effect: mmap).
effect(mmap) fn bgc_s_rel_env(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 8101259051840665135) in let _w1 = buf_set_u64(b, 8, 7090204225407511855) in let _w2 = buf_set_u64(b, 16, 7147058077565806433) in let _w3 = buf_set_u64(b, 24, 8083236132117311087) in let _w4 = buf_set_u64(b, 32, 8247607347815276908) in let _w5 = buf_set_u64(b, 40, 7810774676886414706) in let _w6 = buf_set_u64(b, 48, 7810774676635083109) in let _w7 = buf_set_u64(b, 56, 8533869593858629989) in let _s8 = wkr_sb(b, 64, 0) in 64;
/// Perform bgc s gc mod (effect: mmap).
effect(mmap) fn bgc_s_gc_mod(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 8101259051840665135) in let _w1 = buf_set_u64(b, 8, 7090204225407511855) in let _w2 = buf_set_u64(b, 16, 7147058077565806433) in let _w3 = buf_set_u64(b, 24, 8083236132117311087) in let _w4 = buf_set_u64(b, 32, 8247607347815276908) in let _w5 = buf_set_u64(b, 40, 7810774676886414706) in let _w6 = buf_set_u64(b, 48, 7165916604502597989) in let _w7 = buf_set_u64(b, 56, 7090204440155876655) in let _w8 = buf_set_u64(b, 64, 7075000483527878497) in let _w9 = buf_set_u64(b, 72, 7959390453599265633) in let _w10 = buf_set_u64(b, 80, 7448781596156845924) in let _s11 = buf_set_u64(b, 88, 2037395043) in 92;
/// Perform bgc s jobs dir (effect: mmap).
effect(mmap) fn bgc_s_jobs_dir(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 7091318039309809199) in let _w1 = buf_set_u64(b, 8, 7090204225407511855) in let _w2 = buf_set_u64(b, 16, 8227921988134725473) in let _w3 = buf_set_u64(b, 24, 7074985060217417333) in let _w4 = buf_set_u64(b, 32, 7959390453599265633) in let _w5 = buf_set_u64(b, 40, 7664954378270629732) in let _s6 = buf_set_u64(b, 48, 7561839) in 51;
/// Perform bgc s specs dir (effect: mmap).
effect(mmap) fn bgc_s_specs_dir(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 7091318039309809199) in let _w1 = buf_set_u64(b, 8, 7090204225407511855) in let _w2 = buf_set_u64(b, 16, 8227921988134725473) in let _w3 = buf_set_u64(b, 24, 7074985060217417333) in let _w4 = buf_set_u64(b, 32, 7959390453599265633) in let _w5 = buf_set_u64(b, 40, 8313472724611981156) in let _s6 = buf_set_u64(b, 48, 1935893872) in 52;
/// Perform bgc s r rel env (effect: mmap).
effect(mmap) fn bgc_s_r_rel_env(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 3418352462953865590) in let _w1 = buf_set_u64(b, 8, 7017282731934507885) in let _w2 = buf_set_u64(b, 16, 8026311133825492327) in let _w3 = buf_set_u64(b, 24, 7813795297237300334) in let _w4 = buf_set_u64(b, 32, 8246782936526188129) in let _w5 = buf_set_u64(b, 40, 7308327836412309093) in let _w6 = buf_set_u64(b, 48, 7308327836411327329) in let _w7 = buf_set_u64(b, 56, 33335428101010273) in 63;
/// Perform bgc s r gc mod (effect: mmap).
effect(mmap) fn bgc_s_r_gc_mod(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 3418352462953865590) in let _w1 = buf_set_u64(b, 8, 7017282731934507885) in let _w2 = buf_set_u64(b, 16, 8026311133825492327) in let _w3 = buf_set_u64(b, 24, 7813795297237300334) in let _w4 = buf_set_u64(b, 32, 8246782936526188129) in let _w5 = buf_set_u64(b, 40, 7308327836412309093) in let _w6 = buf_set_u64(b, 48, 3414698781518951265) in let _w7 = buf_set_u64(b, 56, 7017282732773368685) in let _w8 = buf_set_u64(b, 64, 7017223342317790567) in let _w9 = buf_set_u64(b, 72, 7236850772752165731) in let _w10 = buf_set_u64(b, 80, 7162798612864853343) in let _s11 = buf_set_u64(b, 88, 7958574) in 91;
/// Perform bgc s r jobs dir (effect: mmap).
effect(mmap) fn bgc_s_r_jobs_dir(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 3414407380873666934) in let _w1 = buf_set_u64(b, 8, 7017282731934507885) in let _w2 = buf_set_u64(b, 16, 8462878822703719783) in let _w3 = buf_set_u64(b, 24, 7017223282070484078) in let _w4 = buf_set_u64(b, 32, 7236850772752165731) in let _w5 = buf_set_u64(b, 40, 8028334166250120543) in let _s6 = buf_set_u64(b, 48, 29538) in 50;
/// Perform bgc s r specs dir (effect: mmap).
effect(mmap) fn bgc_s_r_specs_dir(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 3414407380873666934) in let _w1 = buf_set_u64(b, 8, 7017282731934507885) in let _w2 = buf_set_u64(b, 16, 8462878822703719783) in let _w3 = buf_set_u64(b, 24, 7017223282070484078) in let _w4 = buf_set_u64(b, 32, 7236850772752165731) in let _w5 = buf_set_u64(b, 40, 8102925035078444383) in let _s6 = buf_set_u64(b, 48, 7562085) in 51;
/// Perform bgc s j0 (effect: mmap).
effect(mmap) fn bgc_s_j0(b:int) -> int =
  let _0 = buf_set_u64(b, 0, 63919505744507) in 6;
/// Perform bgc s j1 (effect: mmap).
effect(mmap) fn bgc_s_j1(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 4189022085448540716) in let _w1 = buf_set_u64(b, 8, 7957683951322362402) in let _w2 = buf_set_u64(b, 16, 7811042145906686316) in let _w3 = buf_set_u64(b, 24, 8224184396025456489) in let _w4 = buf_set_u64(b, 32, 7304668666847915109) in let _w5 = buf_set_u64(b, 40, 16363393474590318) in 47;
/// Perform bgc s j2 (effect: mmap).
effect(mmap) fn bgc_s_j2(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 7237123382664700460) in let _s1 = buf_set_u64(b, 8, 249685569375) in 13;
/// Perform bgc s j3 (effect: mmap).
effect(mmap) fn bgc_s_j3(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 7232626393193521708) in let _w1 = buf_set_u64(b, 8, 16363393474589289) in 15;
/// Perform bgc s j4 (effect: mmap).
effect(mmap) fn bgc_s_j4(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 6877950343254319660) in let _w1 = buf_set_u64(b, 8, 4189028729494858084) in let _s2 = wkr_sb(b, 16, 0) in 16;
/// Perform bgc s j5 (effect: mmap).
effect(mmap) fn bgc_s_j5(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 8316850424063926828) in let _w1 = buf_set_u64(b, 8, 2478217241492025439) in let _s2 = buf_set_u64(b, 16, 58) in 17;
/// Perform bgc s j6 (effect: mmap).
effect(mmap) fn bgc_s_j6(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 8316850424063926828) in let _w1 = buf_set_u64(b, 8, 4189029769229071455) in let _w2 = buf_set_u64(b, 16, 7310014432550202420) in let _w3 = buf_set_u64(b, 24, 6877952606851981172) in let _w4 = buf_set_u64(b, 32, 3184108855938344306) in let _w5 = buf_set_u64(b, 40, 2482439370270996258) in let _s6 = buf_set_u64(b, 48, 175976506) in 52;
/// Perform bgc s st pass (effect: mmap).
effect(mmap) fn bgc_s_st_pass(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 6147222482542870850) in let _w1 = buf_set_u64(b, 8, 5931345451811816526) in let _w2 = buf_set_u64(b, 16, 6869194802656462405) in let _w3 = buf_set_u64(b, 24, 6076276550511904083) in let _w4 = buf_set_u64(b, 32, 3401942110776152125) in let _s5 = buf_set_u64(b, 40, 2614) in 42;
/// Perform bgc s st fail (effect: mmap).
effect(mmap) fn bgc_s_st_fail(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 6147222482542870850) in let _w1 = buf_set_u64(b, 8, 5931345451811816526) in let _w2 = buf_set_u64(b, 16, 6869194802656462405) in let _w3 = buf_set_u64(b, 24, 6076276550511904083) in let _s4 = buf_set_u64(b, 32, 11322762806845) in 38;

/// Perform bgc emit json (effect: write, mmap).
effect(write, mmap) fn bgc_emit_json(re_sz:int, gm_sz:int, jd_ok:int, sd_ok:int) -> int =
  let re_ok = re_sz > 0 ? 1 : 0 in
  let gm_ok = gm_sz > 0 ? 1 : 0 in
  let passed = re_ok + gm_ok + jd_ok + sd_ok in
  let out = wkr_mmap_rw(512) in
  let t = wkr_mmap_rw(128) in
  let _l0 = bgc_s_j0(t) in let p1 = wpe_app_cstr(out, 0, t, _l0) in
  let _lt = passed == 4 ? fap_s_true(t) : fap_s_false(t) in let p2 = wpe_app_cstr(out, p1, t, _lt) in
  let _l1 = bgc_s_j1(t) in let p3 = wpe_app_cstr(out, p2, t, _l1) in
  let p4 = wpe_app_uint(out, p3, re_ok) in
  let _l2 = bgc_s_j2(t) in let p5 = wpe_app_cstr(out, p4, t, _l2) in
  let p6 = wpe_app_uint(out, p5, gm_ok) in
  let _l3 = bgc_s_j3(t) in let p7 = wpe_app_cstr(out, p6, t, _l3) in
  let p8 = wpe_app_uint(out, p7, jd_ok) in
  let _l4 = bgc_s_j4(t) in let p9 = wpe_app_cstr(out, p8, t, _l4) in
  let p10 = wpe_app_uint(out, p9, sd_ok) in
  let _l5 = bgc_s_j5(t) in let p11 = wpe_app_cstr(out, p10, t, _l5) in
  let p12 = wpe_app_uint(out, p11, passed) in
  let _l6 = bgc_s_j6(t) in let p13 = wpe_app_cstr(out, p12, t, _l6) in
  let _w = wkr_write(1, out, p13) in
  passed == 4 ? 0 : 64;

/// Perform bgc run default (effect: openat, fstat, write, close, mmap).
effect(openat, fstat, write, close, mmap) fn bgc_run_default() -> int =
  let p = wkr_mmap_rw(128) in
  let _0 = bgc_s_rel_env(p) in let re_sz = fap_stat_reg_nf(p) in
  let _1 = bgc_s_gc_mod(p) in let gm_sz = fap_stat_reg_nf(p) in
  let _2 = bgc_s_jobs_dir(p) in let jd_ok = rhc_stat_dir_nf(p) in
  let _3 = bgc_s_specs_dir(p) in let sd_ok = rhc_stat_dir_nf(p) in
  bgc_emit_json(re_sz, gm_sz, jd_ok, sd_ok);

/// Perform bgc run root (effect: openat, fstat, write, close, mmap).
effect(openat, fstat, write, close, mmap) fn bgc_run_root(root_p:int) -> int =
  let rlen = mvr_strlen(root_p, 300) in
  let rel = wkr_mmap_rw(128) in
  let dst = wkr_mmap_rw(512) in
  let _0 = bgc_s_r_rel_env(rel) in let _j0 = mvr_join_path(dst, root_p, rlen, rel, mvr_strlen(rel, 128)) in
  let re_sz = _j0 > 0 ? fap_stat_reg_nf(dst) : 0 in
  let _1 = bgc_s_r_gc_mod(rel) in let _j1 = mvr_join_path(dst, root_p, rlen, rel, mvr_strlen(rel, 128)) in
  let gm_sz = _j1 > 0 ? fap_stat_reg_nf(dst) : 0 in
  let _2 = bgc_s_r_jobs_dir(rel) in let _j2 = mvr_join_path(dst, root_p, rlen, rel, mvr_strlen(rel, 128)) in
  let jd_ok = _j2 > 0 ? rhc_stat_dir_nf(dst) : 0 in
  let _3 = bgc_s_r_specs_dir(rel) in let _j3 = mvr_join_path(dst, root_p, rlen, rel, mvr_strlen(rel, 128)) in
  let sd_ok = _j3 > 0 ? rhc_stat_dir_nf(dst) : 0 in
  bgc_emit_json(re_sz, gm_sz, jd_ok, sd_ok);

/// Perform bgc selftest (effect: write, mmap).
effect(write, mmap) fn bgc_selftest() -> int =
  let b = wkr_mmap_rw(128) in
  let t0 = bgc_s_flag(b) == 25 ? 1 : 0 in
  let t1 = bgc_s_flag_st(b) == 34 ? 1 : 0 in
  let t2 = bgc_s_rel_env(b) == 64 ? 1 : 0 in
  let t3 = bgc_s_gc_mod(b) == 92 ? 1 : 0 in
  let t4 = bgc_s_jobs_dir(b) == 51 ? 1 : 0 in
  let t5 = bgc_s_specs_dir(b) == 52 ? 1 : 0 in
  let ok = t0 + t1 + t2 + t3 + t4 + t5 in
  ok == 6 ? (let m = wkr_mmap_rw(64) in let ml = bgc_s_st_pass(m) in let _w = wkr_write(1, m, ml) in 0) :
            (let m = wkr_mmap_rw(64) in let ml = bgc_s_st_fail(m) in let _w = wkr_write(2, m, ml) in 1);

// --- --outbound-health-preflight (read-only non-recursive) ---

/// CLI flag for outbound-health read-only preflight.
effect(write, mmap) fn obh_s_flag(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 8462090477178400045) in let _w1 = buf_set_u64(b, 8, 8389187294051787886) in let _w2 = buf_set_u64(b, 16, 7596559257364868456) in let _s3 = buf_set_u64(b, 24, 7628903) in 27;

/// CLI flag for outbound-health preflight selftest.
effect(write, mmap) fn obh_s_flag_st(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 8462090477178400045) in let _w1 = buf_set_u64(b, 8, 8389187294051787886) in let _w2 = buf_set_u64(b, 16, 7596559257364868456) in let _w3 = buf_set_u64(b, 24, 7380385434711648359) in let _s4 = buf_set_u64(b, 32, 1953719668) in 36;

/// Absolute path to outbound_health.py.
effect(write, mmap) fn obh_s_script(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 8028905689209401135) in let _w1 = buf_set_u64(b, 8, 7310595060593877346) in let _w2 = buf_set_u64(b, 16, 8083236106061819245) in let _w3 = buf_set_u64(b, 24, 3417513515029913964) in let _w4 = buf_set_u64(b, 32, 7236850772484584815) in let _w5 = buf_set_u64(b, 40, 8389754698058785583) in let _w6 = buf_set_u64(b, 48, 7959390385098551087) in let _w7 = buf_set_u64(b, 56, 7526760042811907940) in let _s8 = buf_set_u64(b, 64, 7958574) in 67;

/// Absolute path to outbound current directory.
effect(write, mmap) fn obh_s_base_dir(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 8028905689209401135) in let _w1 = buf_set_u64(b, 8, 7310595060593877346) in let _w2 = buf_set_u64(b, 16, 8083236106061819245) in let _w3 = buf_set_u64(b, 24, 3417513515029913964) in let _w4 = buf_set_u64(b, 32, 7236850772484584815) in let _w5 = buf_set_u64(b, 40, 8389754698058785583) in let _s6 = wkr_sb(b, 48, 0) in 48;

/// Absolute path to outbound state directory.
effect(write, mmap) fn obh_s_out_dir(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 7091318039309809199) in let _w1 = buf_set_u64(b, 8, 8317129687250528047) in let _w2 = buf_set_u64(b, 16, 7020317342017287033) in let _w3 = buf_set_u64(b, 24, 7382632807533472873) in let _w4 = buf_set_u64(b, 32, 7094424433412895343) in let _s5 = buf_set_u64(b, 40, 1684960623) in 44;

/// Absolute path to outbound latest.json.
effect(write, mmap) fn obh_s_latest(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 7091318039309809199) in let _w1 = buf_set_u64(b, 8, 8317129687250528047) in let _w2 = buf_set_u64(b, 16, 7020317342017287033) in let _w3 = buf_set_u64(b, 24, 7382632807533472873) in let _w4 = buf_set_u64(b, 32, 7094424433412895343) in let _w5 = buf_set_u64(b, 40, 8386102931944797551) in let _w6 = buf_set_u64(b, 48, 7957705966470067045) in let _s7 = wkr_sb(b, 56, 0) in 56;

/// Perform obh s r script (effect: write, mmap).
effect(write, mmap) fn obh_s_r_script(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 7093007128565411951) in let _w1 = buf_set_u64(b, 8, 7882834762089589857) in let _w2 = buf_set_u64(b, 16, 7813795297135521069) in let _w3 = buf_set_u64(b, 24, 8011742600378086497) in let _w4 = buf_set_u64(b, 32, 3414975868112630901) in let _w5 = buf_set_u64(b, 40, 3419479399071905123) in let _w6 = buf_set_u64(b, 48, 7236850772484584815) in let _w7 = buf_set_u64(b, 56, 3344050732161919071) in let _s8 = buf_set_u64(b, 64, 31088) in 66;

/// Perform obh s r base dir (effect: write, mmap).
effect(write, mmap) fn obh_s_r_base_dir(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 7093007128565411951) in let _w1 = buf_set_u64(b, 8, 7882834762089589857) in let _w2 = buf_set_u64(b, 16, 7813795297135521069) in let _w3 = buf_set_u64(b, 24, 8011742600378086497) in let _w4 = buf_set_u64(b, 32, 3414975868112630901) in let _w5 = buf_set_u64(b, 40, 32772479289292131) in 47;

/// Perform obh s r out dir (effect: write, mmap).
effect(write, mmap) fn obh_s_r_out_dir(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 3414407380873666934) in let _w1 = buf_set_u64(b, 8, 8751457666430102631) in let _w2 = buf_set_u64(b, 16, 7593470488599688307) in let _w3 = buf_set_u64(b, 24, 8027231347614428524) in let _w4 = buf_set_u64(b, 32, 8026105533653020018) in let _s5 = buf_set_u64(b, 40, 6581877) in 43;

/// Perform obh s r latest (effect: write, mmap).
effect(write, mmap) fn obh_s_r_latest(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 3414407380873666934) in let _w1 = buf_set_u64(b, 8, 8751457666430102631) in let _w2 = buf_set_u64(b, 16, 7593470488599688307) in let _w3 = buf_set_u64(b, 24, 8027231347614428524) in let _w4 = buf_set_u64(b, 32, 8026105533653020018) in let _w5 = buf_set_u64(b, 40, 7310575212408630901) in let _w6 = buf_set_u64(b, 48, 31084788931523699) in 55;

/// Perform obh s j0 (effect: write, mmap).
effect(write, mmap) fn obh_s_j0(b:int) -> int =
  let _0 = buf_set_u64(b, 0, 63919505744507) in 6;

/// Perform obh s j1 (effect: write, mmap).
effect(write, mmap) fn obh_s_j1(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 4189022085448540716) in let _w1 = buf_set_u64(b, 8, 7957683951322362402) in let _w2 = buf_set_u64(b, 16, 7811042145906686316) in let _w3 = buf_set_u64(b, 24, 8296241990063384425) in let _w4 = buf_set_u64(b, 32, 7741511238179975779) in let _s5 = buf_set_u64(b, 40, 14882) in 42;

/// Perform obh s j2 (effect: write, mmap).
effect(write, mmap) fn obh_s_j2(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 7232611072809771564) in let _w1 = buf_set_u64(b, 8, 16363393474589289) in 15;

/// Perform obh s j3 (effect: write, mmap).
effect(write, mmap) fn obh_s_j3(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 7594299825444561452) in let _s1 = buf_set_u64(b, 8, 63919505760114) in 14;

/// Perform obh s j4 (effect: write, mmap).
effect(write, mmap) fn obh_s_j4(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 8391162081246454316) in let _s1 = buf_set_u64(b, 8, 249685569375) in 13;

/// Perform obh s j5 (effect: write, mmap).
effect(write, mmap) fn obh_s_j5(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 8316850424063926828) in let _w1 = buf_set_u64(b, 8, 2478217241492025439) in let _s2 = buf_set_u64(b, 16, 58) in 17;

/// Perform obh s j6 (effect: write, mmap).
effect(write, mmap) fn obh_s_j6(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 8316850424063926828) in let _w1 = buf_set_u64(b, 8, 4189029769229071455) in let _w2 = buf_set_u64(b, 16, 7310014432550202420) in let _w3 = buf_set_u64(b, 24, 6877952606851981172) in let _w4 = buf_set_u64(b, 32, 3184108855938344306) in let _w5 = buf_set_u64(b, 40, 2482439370270996258) in let _s6 = buf_set_u64(b, 48, 175976506) in 52;

/// Perform obh s st pass (effect: write, mmap).
effect(write, mmap) fn obh_s_st_pass(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 4921965241666131279) in let _w1 = buf_set_u64(b, 8, 6865830318415628383) in let _w2 = buf_set_u64(b, 16, 5208212086022558288) in let _w3 = buf_set_u64(b, 24, 4995695180055273300) in let _w4 = buf_set_u64(b, 32, 2329296972264854611) in let _s5 = buf_set_u64(b, 40, 171323190) in 44;

/// Perform obh s st fail (effect: write, mmap).
effect(write, mmap) fn obh_s_st_fail(b:int) -> int =
  let _w0 = buf_set_u64(b, 0, 4921965241666131279) in let _w1 = buf_set_u64(b, 8, 6865830318415628383) in let _w2 = buf_set_u64(b, 16, 5208212086022558288) in let _w3 = buf_set_u64(b, 24, 4995695180055273300) in let _w4 = buf_set_u64(b, 32, 742048583309415507) in let _s5 = wkr_sb(b, 40, 0) in 40;

/// Emit JSON summary for outbound-health read-only preflight; return 0 when 4/4 else 64.
effect(write, mmap) fn obh_emit_json(sc_sz:int, bd_ok:int, od_ok:int, lt_sz:int) -> int =
  let sc_ok = sc_sz > 0 ? 1 : 0 in
  let lt_ok = lt_sz > 0 ? 1 : 0 in
  let passed = sc_ok + bd_ok + od_ok + lt_ok in
  let out = wkr_mmap_rw(512) in
  let t = wkr_mmap_rw(128) in
  let _l0 = obh_s_j0(t) in let p1 = wpe_app_cstr(out, 0, t, _l0) in
  let _lt = passed == 4 ? fap_s_true(t) : fap_s_false(t) in let p2 = wpe_app_cstr(out, p1, t, _lt) in
  let _l1 = obh_s_j1(t) in let p3 = wpe_app_cstr(out, p2, t, _l1) in
  let p4 = wpe_app_uint(out, p3, sc_ok) in
  let _l2 = obh_s_j2(t) in let p5 = wpe_app_cstr(out, p4, t, _l2) in
  let p6 = wpe_app_uint(out, p5, bd_ok) in
  let _l3 = obh_s_j3(t) in let p7 = wpe_app_cstr(out, p6, t, _l3) in
  let p8 = wpe_app_uint(out, p7, od_ok) in
  let _l4 = obh_s_j4(t) in let p9 = wpe_app_cstr(out, p8, t, _l4) in
  let p10 = wpe_app_uint(out, p9, lt_ok) in
  let _l5 = obh_s_j5(t) in let p11 = wpe_app_cstr(out, p10, t, _l5) in
  let p12 = wpe_app_uint(out, p11, passed) in
  let _l6 = obh_s_j6(t) in let p13 = wpe_app_cstr(out, p12, t, _l6) in
  let _w = wkr_write(1, out, p13) in
  passed == 4 ? 0 : 64;

/// Run default read-only O_NOFOLLOW preflight for globalsystem-outbound-health.service.
effect(openat, fstat, write, close, mmap) fn obh_run_default() -> int =
  let p = wkr_mmap_rw(128) in
  let _0 = obh_s_script(p) in let sc_sz = fap_stat_reg_nf(p) in
  let _1 = obh_s_base_dir(p) in let bd_ok = rhc_stat_dir_nf(p) in
  let _2 = obh_s_out_dir(p) in let od_ok = rhc_stat_dir_nf(p) in
  let _3 = obh_s_latest(p) in let lt_sz = fap_stat_reg_nf(p) in
  obh_emit_json(sc_sz, bd_ok, od_ok, lt_sz);

/// Run read-only O_NOFOLLOW preflight under custom --root prefix.
effect(openat, fstat, write, close, mmap) fn obh_run_root(root_p:int) -> int =
  let rlen = mvr_strlen(root_p, 300) in
  let rel = wkr_mmap_rw(128) in
  let dst = wkr_mmap_rw(512) in
  let _0 = obh_s_r_script(rel) in let _j0 = mvr_join_path(dst, root_p, rlen, rel, mvr_strlen(rel, 128)) in
  let sc_sz = _j0 > 0 ? fap_stat_reg_nf(dst) : 0 in
  let _1 = obh_s_r_base_dir(rel) in let _j1 = mvr_join_path(dst, root_p, rlen, rel, mvr_strlen(rel, 128)) in
  let bd_ok = _j1 > 0 ? rhc_stat_dir_nf(dst) : 0 in
  let _2 = obh_s_r_out_dir(rel) in let _j2 = mvr_join_path(dst, root_p, rlen, rel, mvr_strlen(rel, 128)) in
  let od_ok = _j2 > 0 ? rhc_stat_dir_nf(dst) : 0 in
  let _3 = obh_s_r_latest(rel) in let _j3 = mvr_join_path(dst, root_p, rlen, rel, mvr_strlen(rel, 128)) in
  let lt_sz = _j3 > 0 ? fap_stat_reg_nf(dst) : 0 in
  obh_emit_json(sc_sz, bd_ok, od_ok, lt_sz);

/// Self-test verifying exact byte lengths of outbound-health preflight flags and paths.
effect(write, mmap) fn obh_selftest() -> int =
  let b = wkr_mmap_rw(128) in
  let t0 = obh_s_flag(b) == 27 ? 1 : 0 in
  let t1 = obh_s_flag_st(b) == 36 ? 1 : 0 in
  let t2 = obh_s_script(b) == 67 ? 1 : 0 in
  let t3 = obh_s_base_dir(b) == 48 ? 1 : 0 in
  let t4 = obh_s_out_dir(b) == 44 ? 1 : 0 in
  let t5 = obh_s_latest(b) == 56 ? 1 : 0 in
  let ok = t0 + t1 + t2 + t3 + t4 + t5 in
  ok == 6 ? (let m = wkr_mmap_rw(64) in let ml = obh_s_st_pass(m) in let _w = wkr_write(1, m, ml) in 0) :
            (let m = wkr_mmap_rw(64) in let ml = obh_s_st_fail(m) in let _w = wkr_write(2, m, ml) in 1);

effect(openat, fstat, fs_rw, proc, read, write, close, mmap, net_tcp, poll, nanosleep, clock_gettime, mkdirat, rename, unlinkat)
/// Entry point dispatching CLI flags and executing the module workflow.
fn main() -> int =
  let ac = cli_argc() in
  ac == 1 ? wkr_run_pipeline() :
  (ac == 2 ?
     (let sp = wkr_mmap_rw(32) in let _s = s_selftest(sp) in
      wkr_streq(cli_argv_ptr(1), sp, 16) == 1 ? wkr_selftest() :
      (let rp = wkr_mmap_rw(32) in let _r = ws_flag_run(rp) in
       wkr_streq(cli_argv_ptr(1), rp, 24) == 1 ? wpe_run() :
       (let tp = wkr_mmap_rw(48) in let _t = ws_flag_st(tp) in
        wkr_streq(cli_argv_ptr(1), tp, 32) == 1 ? wpe_selftest() :
        (let ap = wkr_mmap_rw(48) in let _a = mvr_s_flag_audit(ap) in
         wkr_streq(cli_argv_ptr(1), ap, 32) == 1 ? mvr_audit_default() :
         (let ms = wkr_mmap_rw(48) in let _m = mvr_s_flag_st(ms) in
          wkr_streq(cli_argv_ptr(1), ms, 32) == 1 ? mvr_selftest() :
          (let fp = wkr_mmap_rw(48) in let _f = fap_s_flag(fp) in
           wkr_streq(cli_argv_ptr(1), fp, 32) == 1 ? fap_run_default() :
           (let fs = wkr_mmap_rw(48) in let _fs = fap_s_flag_st(fs) in
            wkr_streq(cli_argv_ptr(1), fs, 40) == 1 ? fap_selftest() :
            (let sy = wkr_mmap_rw(48) in let _sy = fsp_s_flag(sy) in
             wkr_streq(cli_argv_ptr(1), sy, 32) == 1 ? fsp_run_default() :
             (let ss = wkr_mmap_rw(48) in let _ss = fsp_s_flag_st(ss) in
              wkr_streq(cli_argv_ptr(1), ss, 40) == 1 ? fsp_selftest() :
              (let rh = wkr_mmap_rw(48) in let _rh = rhc_s_flag(rh) in
               wkr_streq(cli_argv_ptr(1), rh, 40) == 1 ? rhc_run_default() :
               (let rs = wkr_mmap_rw(48) in let _rs = rhc_s_flag_st(rs) in
                wkr_streq(cli_argv_ptr(1), rs, 48) == 1 ? rhc_selftest() :
                (let rc = wkr_mmap_rw(48) in let _rc = rcr_s_flag(rc) in
                 wkr_streq(cli_argv_ptr(1), rc, 48) == 1 ? rcr_run_default() :
                 (let rt = wkr_mmap_rw(64) in let _rt = rcr_s_flag_st(rt) in
                  wkr_streq(cli_argv_ptr(1), rt, 56) == 1 ? rcr_selftest() :
                  (let bg = wkr_mmap_rw(48) in let _bg = bgc_s_flag(bg) in
                   wkr_streq(cli_argv_ptr(1), bg, 40) == 1 ? bgc_run_default() :
                   (let bt = wkr_mmap_rw(48) in let _bt = bgc_s_flag_st(bt) in
                    wkr_streq(cli_argv_ptr(1), bt, 40) == 1 ? bgc_selftest() :
                    (let ob = wkr_mmap_rw(48) in let _ob = obh_s_flag(ob) in
                     wkr_streq(cli_argv_ptr(1), ob, 40) == 1 ? obh_run_default() :
                     (let ot = wkr_mmap_rw(48) in let _ot = obh_s_flag_st(ot) in
                      wkr_streq(cli_argv_ptr(1), ot, 48) == 1 ? obh_selftest() :
                      (let _ = say_usage(2) in 2)))))))))))))))))) :
   (ac == 4 ?
      (let fp = wkr_mmap_rw(16) in let _f = mvr_s_flag_root(fp) in
       wkr_streq(cli_argv_ptr(2), fp, 16) == 1 ?
         (let ap = wkr_mmap_rw(48) in let _a = mvr_s_flag_audit(ap) in
          wkr_streq(cli_argv_ptr(1), ap, 32) == 1 ? mvr_audit_root(cli_argv_ptr(3)) :
          (let fa = wkr_mmap_rw(48) in let _fa = fap_s_flag(fa) in
           wkr_streq(cli_argv_ptr(1), fa, 32) == 1 ? fap_run_root(cli_argv_ptr(3)) :
           (let sy = wkr_mmap_rw(48) in let _sy = fsp_s_flag(sy) in
            wkr_streq(cli_argv_ptr(1), sy, 32) == 1 ? fsp_run_root(cli_argv_ptr(3)) :
            (let rh = wkr_mmap_rw(48) in let _rh = rhc_s_flag(rh) in
             wkr_streq(cli_argv_ptr(1), rh, 40) == 1 ? rhc_run_root(cli_argv_ptr(3)) :
             (let rc = wkr_mmap_rw(48) in let _rc = rcr_s_flag(rc) in
              wkr_streq(cli_argv_ptr(1), rc, 48) == 1 ? rcr_run_root(cli_argv_ptr(3)) :
              (let bg = wkr_mmap_rw(48) in let _bg = bgc_s_flag(bg) in
               wkr_streq(cli_argv_ptr(1), bg, 40) == 1 ? bgc_run_root(cli_argv_ptr(3)) :
               (let ob = wkr_mmap_rw(48) in let _ob = obh_s_flag(ob) in
                wkr_streq(cli_argv_ptr(1), ob, 40) == 1 ? obh_run_root(cli_argv_ptr(3)) :
                (let _ = say_usage(2) in 2)))))))) :
         (let _ = say_usage(2) in 2)) :
    (ac == 3 ?
       (let rh = wkr_mmap_rw(48) in let _rh = rhc_s_flag(rh) in
        let dr = wkr_mmap_rw(32) in let _dr = rhc_s_flag_dry(dr) in
        (wkr_streq(cli_argv_ptr(1), rh, 40) == 1 && wkr_streq(cli_argv_ptr(2), dr, 16) == 1) ?
          rhc_run_default() :
          (let rc = wkr_mmap_rw(48) in let _rc = rcr_s_flag(rc) in
           (wkr_streq(cli_argv_ptr(1), rc, 48) == 1 && wkr_streq(cli_argv_ptr(2), dr, 16) == 1) ?
             rcr_run_default() :
             (let bg = wkr_mmap_rw(48) in let _bg = bgc_s_flag(bg) in
              (wkr_streq(cli_argv_ptr(1), bg, 40) == 1 && wkr_streq(cli_argv_ptr(2), dr, 16) == 1) ?
                bgc_run_default() :
                (let ob = wkr_mmap_rw(48) in let _ob = obh_s_flag(ob) in
                 (wkr_streq(cli_argv_ptr(1), ob, 40) == 1 && wkr_streq(cli_argv_ptr(2), dr, 16) == 1) ?
                   obh_run_default() : (let _ = say_usage(2) in 2))))) :
       (let _ = say_usage(2) in 2))));
