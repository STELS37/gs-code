// tools/gs-cli/gs_devcheck.gs - Pure-GS zero-libc devcheck runner
// Invokes preflight, atlas (with cwd=<repo_root>), and manifest checks.
// Uses direct fork/execve/wait4 with /usr/bin/env -C <root> so both gs-seed
// and O32 backends compile byte-identically with zero shell wrapper.
// Exit codes: 0=PASS, 1..7=bitmask (0x01 preflight | 0x02 atlas | 0x04 manifest),
//             10=CLI usage, 11=missing validator, 12=syscall error.

/// Write 4-byte ASCII literal word into buf at offset off.
effect(mmap) fn dc_put4(buf:int, off:int, b0:int, b1:int, b2:int, b3:int) -> int =
  let _w0 = buf_set_byte(buf, off, b0) in
  let _w1 = buf_set_byte(buf, off + 1, b1) in
  let _w2 = buf_set_byte(buf, off + 2, b2) in
  let _w3 = buf_set_byte(buf, off + 3, b3) in
  (_w0 + _w1 + _w2 + _w3) & 0;

/// Initialize NUL-terminated constant path strings in arena mem[6144..7168].
effect(mmap) fn dc_init_strs(mem:int) -> int =
  // mem+6144: "/usr/bin/env\0"
  let e = mem + 6144 in
  let _e1 = dc_put4(e, 0, 47, 117, 115, 114) in
  let _e2 = dc_put4(e, 4, 47, 98, 105, 110) in
  let _e3 = dc_put4(e, 8, 47, 101, 110, 118) in
  let _ez = buf_set_byte(e, 12, 0) in
  // mem+6208: "-C\0"
  let c = mem + 6208 in
  let _c0 = buf_set_byte(c, 0, 45) in
  let _c1 = buf_set_byte(c, 1, 67) in
  let _cz = buf_set_byte(c, 2, 0) in
  // mem+6272: "<root>/local/libexec/gs/gs_atlas.elf\0"
  let a = mem + 6272 in
  let _a0 = dc_put4(a, 0, 47, 117, 115, 114) in
  let _a1 = dc_put4(a, 4, 47, 108, 111, 99) in
  let _a2 = dc_put4(a, 8, 97, 108, 47, 108) in
  let _a3 = dc_put4(a, 12, 105, 98, 101, 120) in
  let _a4 = dc_put4(a, 16, 101, 99, 47, 103) in
  let _a5 = dc_put4(a, 20, 115, 47, 103, 115) in
  let _a6 = dc_put4(a, 24, 95, 97, 116, 108) in
  let _a7 = dc_put4(a, 28, 97, 115, 46, 101) in
  let _a8 = dc_put4(a, 32, 108, 102, 0, 0) in
  // mem+6336: "check\0"
  let k = mem + 6336 in
  let _k0 = dc_put4(k, 0, 99, 104, 101, 99) in
  let _k1 = buf_set_byte(k, 4, 107) in
  let _kz = buf_set_byte(k, 5, 0) in
  // mem+6400: "sync\0"
  let s = mem + 6400 in
  let _s0 = dc_put4(s, 0, 115, 121, 110, 99) in
  let _sz = buf_set_byte(s, 4, 0) in
  // mem+6464: ".git\0"
  let g = mem + 6464 in
  let _g0 = dc_put4(g, 0, 46, 103, 105, 116) in
  let _gz = buf_set_byte(g, 4, 0) in
  // mem+6528: "ci/checks.tsv\0"
  let m = mem + 6528 in
  let _m0 = dc_put4(m, 0, 99, 105, 47, 99) in
  let _m1 = dc_put4(m, 4, 104, 101, 99, 107) in
  let _m2 = dc_put4(m, 8, 115, 46, 116, 115) in
  let _m3 = buf_set_byte(m, 12, 118) in
  let _mz = buf_set_byte(m, 13, 0) in
  (_e1 + _e2 + _e3 + _ez + _c0 + _c1 + _cz + _a0 + _a1 + _a2 + _a3 + _a4 + _a5 + _a6 + _a7 + _a8 + _k0 + _k1 + _kz + _s0 + _sz + _g0 + _gz + _m0 + _m1 + _m2 + _m3 + _mz) & 0;

/// Copy one byte during NUL-terminated string copy loop.
effect(mmap) fn dc_cstr_copy_step(len:int, i:int, dst:int, src:int) -> int =
  len >= 0 ? len : (
    let b = buf_byte(src, i) in
    let _w = buf_set_byte(dst, i, b) in
    b == 0 ? i : (0 - 1)
  );

/// Copy one byte from src to dst at index i.
effect(mmap) fn dc_copy_n_step(acc:int, i:int, dst:int, src:int) -> int =
  let _w = buf_set_byte(dst, i, buf_byte(src, i)) in
  acc + (_w & 0);

/// Return length step for NUL-terminated string scan.
effect(mmap) fn dc_strlen_step(len:int, i:int, p:int) -> int =
  len >= 0 ? len : (buf_byte(p, i) == 0 ? i : (0 - 1));

/// Measure NUL-terminated string length up to cap bytes.
effect(mmap) fn dc_strlen(p:int, cap:int) -> int =
  p == 0 ? 0 : (
    let r = iterate(dc_strlen_step, cap, 0 - 1, p) in
    r < 0 ? cap : r
  );

/// Copy NUL-terminated string from src to dst up to cap bytes; return length.
effect(mmap) fn dc_copy_cstr(dst:int, src:int, cap:int) -> int =
  let r = iterate(dc_cstr_copy_step, cap, 0 - 1, dst, src) in
  r < 0 ? (let _z = buf_set_byte(dst, cap - 1, 0) in cap - 1) : r;

/// Build path "<root>/<suffix>" into dst (max 512 bytes); return 1 on ok.
effect(mmap) fn dc_join_path(dst:int, root:int, suffix:int, slen:int) -> int =
  let rlen = dc_strlen(root, 400) in
  (rlen + 1 + slen + 1) >= 512 ? 0 : (
    let _c1 = rlen > 0 ? iterate(dc_copy_n_step, rlen, 0, dst, root) : 0 in
    let _sl = buf_set_byte(dst, rlen, 47) in
    let _c2 = slen > 0 ? iterate(dc_copy_n_step, slen, 0, dst + rlen + 1, suffix) : 0 in
    let _zr = buf_set_byte(dst, rlen + 1 + slen, 0) in
    ((_c1 + _sl + _c2 + _zr) & 0) + 1
  );

/// Write NUL-terminated string at p to fd.
effect(mmap, write) fn dc_write_cstr(fd:int, p:int) -> int =
  let n = dc_strlen(p, 512) in
  n > 0 ? sys_write(fd, p, n) : 0;

/// Write single decimal digit (0..9) to fd using scratch byte buffer.
effect(mmap, write) fn dc_write_digit(fd:int, buf:int, v:int) -> int =
  let _w = buf_set_byte(buf, 0, 48 + (v & 15)) in
  sys_write(fd, buf + (_w & 0), 1);

/// Return 1 when NUL-terminated string equals "-h".
effect(mmap) fn dc_is_h(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 104 && buf_byte(p, 2) == 0) ? 1 : 0;

/// Return 1 when NUL-terminated string equals "--help".
effect(mmap) fn dc_is_help(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 104 &&
   buf_byte(p, 3) == 101 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 112 && buf_byte(p, 6) == 0) ? 1 : 0;

/// Return 1 when NUL-terminated string equals "--json".
effect(mmap) fn dc_is_json(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 106 &&
   buf_byte(p, 3) == 115 && buf_byte(p, 4) == 111 && buf_byte(p, 5) == 110 && buf_byte(p, 6) == 0) ? 1 : 0;

/// Return 1 when NUL-terminated string equals "--quiet".
effect(mmap) fn dc_is_quiet(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 113 &&
   buf_byte(p, 3) == 117 && buf_byte(p, 4) == 105 && buf_byte(p, 5) == 101 &&
   buf_byte(p, 6) == 116 && buf_byte(p, 7) == 0) ? 1 : 0;

/// Return 1 when NUL-terminated string equals "--root".
effect(mmap) fn dc_is_root(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 114 &&
   buf_byte(p, 3) == 111 && buf_byte(p, 4) == 111 && buf_byte(p, 5) == 116 && buf_byte(p, 6) == 0) ? 1 : 0;

/// Return 1 when NUL-terminated string equals "--mode".
effect(mmap) fn dc_is_mode(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 109 &&
   buf_byte(p, 3) == 111 && buf_byte(p, 4) == 100 && buf_byte(p, 5) == 101 && buf_byte(p, 6) == 0) ? 1 : 0;

/// Return 1 when NUL-terminated string equals "fast".
effect(mmap) fn dc_is_fast(p:int) -> int =
  (buf_byte(p, 0) == 102 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 115 &&
   buf_byte(p, 3) == 116 && buf_byte(p, 4) == 0) ? 1 : 0;

/// Return 1 when NUL-terminated string equals "full".
effect(mmap) fn dc_is_full(p:int) -> int =
  (buf_byte(p, 0) == 102 && buf_byte(p, 1) == 117 && buf_byte(p, 2) == 108 &&
   buf_byte(p, 3) == 108 && buf_byte(p, 4) == 0) ? 1 : 0;

/// Print CLI usage message to fd.
effect(write) fn dc_print_usage(fd:int) -> int =
  sys_write(fd, "Usage: gs_devcheck.elf [--root <dir>] [--mode fast|full] [--json] [--quiet] [--help]\n", 85);

/// Return 1 when path exists via sys_openat O_RDONLY|O_CLOEXEC (524288).
effect(fs_ro, read, close) fn dc_path_exists(p:int) -> int =
  let fd = sys_openat(0 - 100, p, 655360, 0) in
  fd < 0 ? 0 : (let _c = sys_close(fd) in 1 + (_c & 0));

/// Check that path is an accessible directory via O_RDONLY|O_DIRECTORY|O_CLOEXEC.
effect(fs_ro, read, close) fn dc_dir_exists(p:int) -> int =
  let fd = sys_openat(0 - 100, p, 720896, 0) in
  fd < 0 ? 0 : (let _c = sys_close(fd) in 1 + (_c & 0));

/// Stage 1 (preflight): verify repo root and .git directory exist.
effect(mmap, fs_ro, read, close) fn dc_stage_preflight(mem:int, root:int) -> int =
  dc_dir_exists(root) == 0 ? 1 : (
    let pbuf = mem + 2048 in
    let _j = dc_join_path(pbuf, root, mem + 6464, 4) in
    _j == 0 ? 1 : (dc_path_exists(pbuf) == 1 ? 0 : 1)
  );

/// Stage 2 (atlas): run gs_atlas.elf check|sync with cwd=<root> via fork/execve/wait4.
/// Returns 0 on PASS, 1 on child FAIL, 11 if binary missing, 12 on syscall error.
effect(mmap, fs_ro, read, close, fork, execve, wait4, exit_group) fn dc_stage_atlas(mem:int, root:int, mode_full:int) -> int =
  let envbin = mem + 6144 in
  let cflag = mem + 6208 in
  let bin = mem + 6272 in
  (dc_path_exists(bin) == 0 || dc_path_exists(envbin) == 0) ? 11 : (
    let av = mem + 4096 in
    let ev = mem + 4160 in
    let wstat = mem + 4224 in
    let cmd = mode_full == 1 ? (mem + 6400) : (mem + 6336) in
    let _a0 = buf_set_u64(av, 0, envbin) in
    let _a1 = buf_set_u64(av, 8, cflag) in
    let _a2 = buf_set_u64(av, 16, root) in
    let _a3 = buf_set_u64(av, 24, bin) in
    let _a4 = buf_set_u64(av, 32, cmd) in
    let _a5 = buf_set_u64(av, 40, 0) in
    let _e0 = buf_set_u64(ev, 0, 0) in
    let pid = sys_fork() in
    pid < 0 ? 12 : (
      pid == 0 ? (
        let _ex = sys_execve(envbin, av, ev) in
        sys_exit(11 + (_ex & 0))
      ) : (
        let _zw = buf_set_u64(wstat, 0, 0) in
        let _wp = sys_wait4(pid + (_zw & 0), wstat, 0, 0) in
        _wp < 0 ? 12 : (
          let st = buf_u64(wstat, 0) & 4294967295 in
          let ec = (st >> 8) & 255 in
          ec == 0 ? 0 : (ec == 11 ? 11 : (ec == 12 ? 12 : 1))
        )
      )
    )
  );

/// Scan chunk bytes counting newlines; returns non-negative count.
effect(mmap) fn dc_count_nl_step(cnt:int, i:int, buf:int) -> int =
  buf_byte(buf, i) == 10 ? (cnt + 1) : cnt;

/// Stage 3 (manifest): verify ci/checks.tsv exists and has >=1 line (streaming read).
effect(mmap, fs_ro, read, close) fn dc_stage_manifest(mem:int, root:int) -> int =
  let pbuf = mem + 2048 in
  let rbuf = mem + 8192 in
  let _j = dc_join_path(pbuf, root, mem + 6528, 13) in
  _j == 0 ? 1 : (
    let fd = sys_openat(0 - 100, pbuf, 655360, 0) in
    fd < 0 ? 1 : (
      let n = sys_read(fd, rbuf, 4096) in
      let _c = sys_close(fd) in
      n <= 0 ? 1 : (
        let nl = iterate(dc_count_nl_step, n, 0, rbuf) in
        nl >= 1 ? (0 + (_c & 0)) : (1 + (_c & 0))
      )
    )
  );

/// Emit TSV summary line.
effect(mmap, write) fn dc_emit_tsv(mem:int, root:int, mode_full:int, mask:int) -> int =
  let _w = sys_write(1, "DEVCHECK|root=", 14) +
           dc_write_cstr(1, root) +
           sys_write(1, "|mode=", 6) +
           (mode_full == 1 ? sys_write(1, "full", 4) : sys_write(1, "fast", 4)) +
           sys_write(1, "|preflight=", 11) + ((mask & 1) == 0 ? sys_write(1, "PASS", 4) : sys_write(1, "FAIL", 4)) +
           sys_write(1, "|atlas=", 7) + ((mask & 2) == 0 ? sys_write(1, "PASS", 4) : sys_write(1, "FAIL", 4)) +
           sys_write(1, "|manifest=", 10) + ((mask & 4) == 0 ? sys_write(1, "PASS", 4) : sys_write(1, "FAIL", 4)) +
           sys_write(1, "|rc=", 4) + dc_write_digit(1, mem + 3072, mask) +
           sys_write(1, "\n", 1) in
  _w & 0;

/// Emit JSON summary line.
effect(mmap, write) fn dc_emit_json(mem:int, root:int, mode_full:int, mask:int) -> int =
  let _w = sys_write(1, "{\"tool\":\"gs_devcheck\",\"root\":\"", 30) +
           dc_write_cstr(1, root) +
           sys_write(1, "\",\"mode\":\"", 10) +
           (mode_full == 1 ? sys_write(1, "full", 4) : sys_write(1, "fast", 4)) +
           sys_write(1, "\",\"preflight\":\"", 15) + ((mask & 1) == 0 ? sys_write(1, "PASS", 4) : sys_write(1, "FAIL", 4)) +
           sys_write(1, "\",\"atlas\":\"", 11) + ((mask & 2) == 0 ? sys_write(1, "PASS", 4) : sys_write(1, "FAIL", 4)) +
           sys_write(1, "\",\"manifest\":\"", 14) + ((mask & 4) == 0 ? sys_write(1, "PASS", 4) : sys_write(1, "FAIL", 4)) +
           sys_write(1, "\",\"rc\":", 7) + dc_write_digit(1, mem + 3072, mask) +
           sys_write(1, "}\n", 2) in
  _w & 0;

/// CLI parser step: state packs idx (low 8 bits) and flags (bits 8..).
effect(mmap) fn dc_parse_step(state:int, _i:int, mem:int, argc:int) -> int =
  let idx = state & 255 in
  let flags = state >> 8 in
  (idx >= argc || (flags & 16) != 0 || (flags & 8) != 0) ? state : (
    let a = cli_argv_ptr(idx) in
    (dc_is_help(a) == 1 || dc_is_h(a) == 1) ? (((flags | 8) << 8) | (idx + 1)) :
    dc_is_json(a) == 1 ? (((flags | 2) << 8) | (idx + 1)) :
    dc_is_quiet(a) == 1 ? (((flags | 4) << 8) | (idx + 1)) :
    dc_is_root(a) == 1 ? (
      (idx + 1) >= argc ? (((flags | 16) << 8) | (idx + 1)) : (
        let _c = dc_copy_cstr(mem + 512, cli_argv_ptr(idx + 1), 400) in
        ((flags << 8) | (idx + 2)) + (_c & 0)
      )
    ) :
    dc_is_mode(a) == 1 ? (
      (idx + 1) >= argc ? (((flags | 16) << 8) | (idx + 1)) : (
        let m = cli_argv_ptr(idx + 1) in
        dc_is_fast(m) == 1 ? (((flags & (0 - 2)) << 8) | (idx + 2)) :
        dc_is_full(m) == 1 ? (((flags | 1) << 8) | (idx + 2)) :
        (((flags | 16) << 8) | (idx + 2))
      )
    ) :
    (((flags | 16) << 8) | (idx + 1))
  );

/// Entry point: parse CLI, run preflight/atlas/manifest stages, emit summary, exit mask.
effect(mmap, fs_ro, read, write, close, fork, execve, wait4, exit_group) fn main() -> int =
  let mem = sys_mmap_rw(16384) in
  let _init = dc_init_strs(mem) in
  let _def_r = buf_set_byte(mem + 512, 0, 46) in
  let _def_z = buf_set_byte(mem + 512, 1, 0) in
  let argc = cli_argc() in
  let steps = argc > 1 ? (argc - 1) : 0 in
  let st = steps > 0 ? iterate(dc_parse_step, steps, 1, mem, argc) : 1 in
  let flags = (st >> 8) + ((_init + _def_r + _def_z) & 0) in
  (flags & 8) != 0 ? (let _u = dc_print_usage(1) in 0 + (_u & 0)) :
  (flags & 16) != 0 ? (let _u = dc_print_usage(2) in 10 + (_u & 0)) : (
    let root = mem + 512 in
    let mode_full = flags & 1 in
    let json = (flags & 2) != 0 ? 1 : 0 in
    let quiet = (flags & 4) != 0 ? 1 : 0 in
    let r_pf = dc_stage_preflight(mem, root) in
    let r_at = r_pf == 0 ? dc_stage_atlas(mem, root, mode_full) : 1 in
    (r_at == 11 || r_at == 12) ? r_at : (
      let r_mn = dc_stage_manifest(mem, root) in
      let mask = (r_pf != 0 ? 1 : 0) | (r_at != 0 ? 2 : 0) | (r_mn != 0 ? 4 : 0) in
      let _em = quiet == 1 ? 0 : (json == 1 ? dc_emit_json(mem, root, mode_full, mask) : dc_emit_tsv(mem, root, mode_full, mask)) in
      mask + (_em & 0)
    )
  );
