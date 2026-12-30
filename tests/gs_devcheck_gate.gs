// tests/gs_devcheck_gate.gs - Standalone zero-libc gate for gs_devcheck.elf
// Invokes target binary via sys_fork/sys_execve/sys_wait4; checks exit codes.

/// Write 4-byte ASCII literal word into buf at offset off.
effect(mmap) fn dg_put4(buf:int, off:int, b0:int, b1:int, b2:int, b3:int) -> int =
  let _w0 = buf_set_byte(buf, off, b0) in
  let _w1 = buf_set_byte(buf, off + 1, b1) in
  let _w2 = buf_set_byte(buf, off + 2, b2) in
  let _w3 = buf_set_byte(buf, off + 3, b3) in
  (_w0 + _w1 + _w2 + _w3) & 0;

/// Initialize NUL-terminated test argument strings in mem[512..1024].
effect(mmap) fn dg_init_args(mem:int) -> int =
  // 512: "--help\0"
  let _h0 = dg_put4(mem, 512, 45, 45, 104, 101) in
  let _h1 = dg_put4(mem, 516, 108, 112, 0, 0) in
  // 544: "-h\0"
  let _s0 = dg_put4(mem, 544, 45, 104, 0, 0) in
  // 576: "--bogus\0"
  let _b0 = dg_put4(mem, 576, 45, 45, 98, 111) in
  let _b1 = dg_put4(mem, 580, 103, 117, 115, 0) in
  // 608: "--root\0"
  let _r0 = dg_put4(mem, 608, 45, 45, 114, 111) in
  let _r1 = dg_put4(mem, 612, 111, 116, 0, 0) in
  // 640: "--mode\0"
  let _m0 = dg_put4(mem, 640, 45, 45, 109, 111) in
  let _m1 = dg_put4(mem, 644, 100, 101, 0, 0) in
  // 672: "bogus\0"
  let _v0 = dg_put4(mem, 672, 98, 111, 103, 117) in
  let _v1 = buf_set_byte(mem, 676, 115) in
  let _vz = buf_set_byte(mem, 677, 0) in
  // 704: "--quiet\0"
  let _q0 = dg_put4(mem, 704, 45, 45, 113, 117) in
  let _q1 = dg_put4(mem, 708, 105, 101, 116, 0) in
  // 736: "/no_repo_273430\0"
  let _n0 = dg_put4(mem, 736, 47, 110, 111, 95) in
  let _n1 = dg_put4(mem, 740, 114, 101, 112, 111) in
  let _n2 = dg_put4(mem, 744, 95, 50, 55, 51) in
  let _n3 = dg_put4(mem, 748, 52, 51, 48, 0) in
  (_h0 + _h1 + _s0 + _b0 + _b1 + _r0 + _r1 + _m0 + _m1 + _v0 + _v1 + _vz + _q0 + _q1 + _n0 + _n1 + _n2 + _n3) & 0;

/// Spawn target binary with up to 3 argv pointers (0 = omitted); return exit code.
effect(mmap, fork, execve, wait4, exit_group) fn dg_run(mem:int, bin:int, a1:int, a2:int, a3:int) -> int =
  let av = mem in
  let ev = mem + 64 in
  let wst = mem + 128 in
  let _p0 = buf_set_u64(av, 0, bin) in
  let _p1 = buf_set_u64(av, 8, a1) in
  let _p2 = buf_set_u64(av, 16, a2) in
  let _p3 = buf_set_u64(av, 24, a3) in
  let _p4 = buf_set_u64(av, 32, 0) in
  let _e0 = buf_set_u64(ev, 0, 0) in
  let pid = sys_fork() in
  pid < 0 ? 255 : (
    pid == 0 ? (
      let _ex = sys_execve(bin, av, ev) in
      sys_exit(127 + (_ex & 0))
    ) : (
      let _zw = buf_set_u64(wst, 0, 0) in
      let _wp = sys_wait4(pid + (_zw & 0), wst, 0, 0) in
      _wp < 0 ? 254 : (((buf_u64(wst, 0) & 4294967295) >> 8) & 255)
    )
  );

/// Return standard stderr file descriptor (2) for diagnostic writes.
effect(pure) fn dg_stderr_fd() -> int = 2;

/// Return 0 if got == want else print test number and return 1.
effect(write) fn dg_check(got:int, want:int, code:int) -> int =
  got == want ? 0 : (
    let _w = sys_write(dg_stderr_fd(), "FAIL\n", 5) in
    1 + ((_w + code) & 0)
  );

/// Entry point: argv[1] = path to gs_devcheck.elf, argv[2] = valid repo root.
effect(mmap, write, fork, execve, wait4, exit_group) fn main() -> int =
  let argc = cli_argc() in
  argc < 3 ? (let _w = sys_write(dg_stderr_fd(), "USAGE: gs_devcheck_gate.elf <bin> <repo>\n", 41) in 2 + (_w & 0)) : (
    let mem = sys_mmap_rw(4096) in
    let _ia = dg_init_args(mem) in
    let bin = cli_argv_ptr(1) in
    let repo = cli_argv_ptr(2) in
    let f1 = dg_check(dg_run(mem, bin, mem + 512, 0, 0), 0, 1) in
    let f2 = dg_check(dg_run(mem, bin, mem + 544, 0, 0), 0, 2) in
    let f3 = dg_check(dg_run(mem, bin, mem + 576, 0, 0), 10, 3) in
    let f4 = dg_check(dg_run(mem, bin, mem + 608, 0, 0), 10, 4) in
    let f5 = dg_check(dg_run(mem, bin, mem + 640, mem + 672, 0), 10, 5) in
    let rc_miss = dg_run(mem, bin, mem + 608, mem + 736, mem + 704) in
    let f6 = dg_check((rc_miss & 1), 1, 6) in
    let rc_ok = dg_run(mem, bin, mem + 608, repo, mem + 704) in
    let f7 = dg_check((rc_ok >= 10 ? 1 : 0), 0, 7) in
    let fails = f1 + f2 + f3 + f4 + f5 + f6 + f7 + (_ia & 0) in
    fails == 0 ? (let _o = sys_write(1, "GS_DEVCHECK_GATE=PASS tests=7\n", 30) in 0 + (_o & 0)) :
                 (let _o = sys_write(dg_stderr_fd(), "GS_DEVCHECK_GATE=FAIL\n", 22) in 1 + (_o & 0))
  );
