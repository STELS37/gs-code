// tools/gs-cli/gs_main.gs
// Phase 1 native zero-libc pure-GS multicall CLI dispatcher (gs.elf).
// Routes core subcommands directly via sys_execve or in-process AF_UNIX /run/gsd/gsd.sock (GHB3)
// with ZERO /bin/sh fork/exec, ZERO libc, and empty envp (env -i PATH="").
//
// Subcommands:
//   status [sock] [key]  -> direct AF_UNIX GHB3 probe against /run/gsd/gsd.sock
//   doctor [args...]     -> sys_execve /usr/local/libexec/gs/gs_unified.elf doctor [args...]
//   build  [args...]     -> sys_execve .gs-cache/cas/gs_build.elf (fallback: gs_unified.elf)
//   query  [args...]     -> sys_execve /opt/gs-code-runtime/bin/gs_symstore_dag.elf query [args...]
//   patch  [args...]     -> sys_execve /opt/gs-code-runtime/bin/gs_symstore_dag.elf patch [args...]
//   graph  [args...]     -> sys_execve /opt/gs-code-runtime/bin/gs_symstore_dag.elf graph [args...]
//   replay [args...]     -> sys_execve /opt/gs-code-runtime/bin/gs_symstore_dag.elf replay [args...]
//   run    [args...]     -> sys_execve /usr/local/libexec/gs/gs_unified.elf run [args...]
//   test   [args...]     -> sys_execve .gs-cache/cas/gs_test_all.elf (fallback: gs_unified.elf)
//   check  [args...]     -> sys_execve /usr/local/libexec/gs/gs_unified.elf check [args...]
//   verify [args...]     -> sys_execve /usr/local/libexec/gs/gs_unified.elf verify [args...]
//   land   [args...]     -> sys_execve /usr/local/libexec/gs/gs_unified.elf land [args...]
//   help | -h | --help   -> native usage summary (exit 0)
//
// Exit codes:
//   0   = success
//   2   = unknown subcommand / missing key file
//   3   = socket/connect/io error on gsd.sock
//   4   = short/EOF reply from gsd.sock
//   5   = invalid GHB3 magic or reply MAC mismatch
//   127 = target ELF missing or execve failed

effect(mmap) fn gm_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
effect(mmap) fn gm_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;

effect(mmap) fn gm_get_u64_le(b:int, o:int) -> int =
  gm_ub(b, o) |
  (gm_ub(b, o + 1) << 8) |
  (gm_ub(b, o + 2) << 16) |
  (gm_ub(b, o + 3) << 24) |
  (gm_ub(b, o + 4) << 32) |
  (gm_ub(b, o + 5) << 40) |
  (gm_ub(b, o + 6) << 48) |
  (gm_ub(b, o + 7) << 56);

effect(mmap) fn gm_put_u64_le(b:int, o:int, v:int) -> int =
  let a = gm_sb(b, o, v & 255) + gm_sb(b, o + 1, (v >> 8) & 255) + gm_sb(b, o + 2, (v >> 16) & 255) + gm_sb(b, o + 3, (v >> 24) & 255) in
  let c = gm_sb(b, o + 4, (v >> 32) & 255) + gm_sb(b, o + 5, (v >> 40) & 255) + gm_sb(b, o + 6, (v >> 48) & 255) + gm_sb(b, o + 7, (v >> 56) & 255) in
  (a + c) & 0;

// ---- Short string comparators (NUL-terminated argv[1]) ----
effect(mmap) fn gm_eq2(p:int, a:int, b:int) -> int =
  (gm_ub(p, 0) == a && gm_ub(p, 1) == b && gm_ub(p, 2) == 0) ? 1 : 0;

effect(mmap) fn gm_eq3(p:int, a:int, b:int, c:int) -> int =
  (gm_ub(p, 0) == a && gm_ub(p, 1) == b && gm_ub(p, 2) == c && gm_ub(p, 3) == 0) ? 1 : 0;

effect(mmap) fn gm_eq4(p:int, a:int, b:int, c:int, d:int) -> int =
  (gm_ub(p, 0) == a && gm_ub(p, 1) == b && gm_ub(p, 2) == c && gm_ub(p, 3) == d && gm_ub(p, 4) == 0) ? 1 : 0;

effect(mmap) fn gm_eq5(p:int, a:int, b:int, c:int, d:int, e:int) -> int =
  (gm_ub(p, 0) == a && gm_ub(p, 1) == b && gm_ub(p, 2) == c && gm_ub(p, 3) == d && gm_ub(p, 4) == e && gm_ub(p, 5) == 0) ? 1 : 0;

effect(mmap) fn gm_eq6(p:int, a:int, b:int, c:int, d:int, e:int, f:int) -> int =
  (gm_ub(p, 0) == a && gm_ub(p, 1) == b && gm_ub(p, 2) == c && gm_ub(p, 3) == d && gm_ub(p, 4) == e && gm_ub(p, 5) == f && gm_ub(p, 6) == 0) ? 1 : 0;

// ---- Route IDs ----
// 0 = help, 1 = status (in-process GHB3 /run/gsd/gsd.sock),
// 2 = doctor, 3 = build, 4 = query, 5 = patch, 6 = graph, 7 = replay,
// 8 = run, 9 = test, 10 = check, 11 = verify, 12 = land, 99 = unknown
effect(mmap) fn gm_route(argc:int) -> int =
  argc < 2 ? 0 : (
    let p = cli_argv_ptr(1) in
    (gm_eq4(p, 104, 101, 108, 112) == 1 || gm_eq2(p, 45, 104) == 1 || gm_eq6(p, 45, 45, 104, 101, 108, 112) == 1) ? 0 :
    gm_eq6(p, 115, 116, 97, 116, 117, 115) == 1 ? 1 :
    gm_eq6(p, 100, 111, 99, 116, 111, 114) == 1 ? 2 :
    gm_eq5(p, 98, 117, 105, 108, 100) == 1 ? 3 :
    gm_eq5(p, 113, 117, 101, 114, 121) == 1 ? 4 :
    gm_eq5(p, 112, 97, 116, 99, 104) == 1 ? 5 :
    gm_eq5(p, 103, 114, 97, 112, 104) == 1 ? 6 :
    gm_eq6(p, 114, 101, 112, 108, 97, 121) == 1 ? 7 :
    gm_eq3(p, 114, 117, 110) == 1 ? 8 :
    gm_eq4(p, 116, 101, 115, 116) == 1 ? 9 :
    gm_eq5(p, 99, 104, 101, 99, 107) == 1 ? 10 :
    gm_eq6(p, 118, 101, 114, 105, 102, 121) == 1 ? 11 :
    gm_eq4(p, 108, 97, 110, 100) == 1 ? 12 :
    99
  );

// ---- C string writer helper ----
effect(mmap) fn gm_copy_lit_step(pos:int, i:int, ctx:int) -> int =
  let dst = gm_get_u64_le(ctx, 0) in
  let src = gm_get_u64_le(ctx, 8) in
  let done = gm_ub(ctx, 16) in
  done == 1 ? pos : (
    let c = gm_ub(src, i) in
    c == 0 ? (let u = gm_sb(dst, pos, 0) + gm_sb(ctx, 16, 1) in pos + (u & 0)) :
             (let u = gm_sb(dst, pos, c) in pos + 1 + (u & 0))
  );

effect(mmap) fn gm_copy_cstr(ctx:int, dst:int, src:int) -> int =
  let u0 = gm_put_u64_le(ctx, 0, dst) in
  let u1 = gm_put_u64_le(ctx, 8, src) in
  let u2 = gm_sb(ctx, 16, 0) in
  iterate(gm_copy_lit_step, 107, 0 + ((u0 + u1 + u2) & 0), ctx);

// ---- Static path writers (NUL-terminated, zero libc) ----
effect(mmap) fn gm_write_sock(dst:int) -> int =
  // "/run/gsd/gsd.sock\0"
  let a = gm_sb(dst, 0, 47) + gm_sb(dst, 1, 114) + gm_sb(dst, 2, 117) + gm_sb(dst, 3, 110) in
  let b = gm_sb(dst, 4, 47) + gm_sb(dst, 5, 103) + gm_sb(dst, 6, 115) + gm_sb(dst, 7, 100) in
  let c = gm_sb(dst, 8, 47) + gm_sb(dst, 9, 103) + gm_sb(dst, 10, 115) + gm_sb(dst, 11, 100) in
  let d = gm_sb(dst, 12, 46) + gm_sb(dst, 13, 115) + gm_sb(dst, 14, 111) + gm_sb(dst, 15, 99) in
  let e = gm_sb(dst, 16, 107) + gm_sb(dst, 17, 0) in
  17 + ((a + b + c + d + e) & 0);

effect(mmap) fn gm_write_key(dst:int) -> int =
  // "/var/lib/gsd/auth.key\0"
  let a = gm_sb(dst, 0, 47) + gm_sb(dst, 1, 118) + gm_sb(dst, 2, 97) + gm_sb(dst, 3, 114) in
  let b = gm_sb(dst, 4, 47) + gm_sb(dst, 5, 108) + gm_sb(dst, 6, 105) + gm_sb(dst, 7, 98) in
  let c = gm_sb(dst, 8, 47) + gm_sb(dst, 9, 103) + gm_sb(dst, 10, 115) + gm_sb(dst, 11, 100) in
  let d = gm_sb(dst, 12, 47) + gm_sb(dst, 13, 97) + gm_sb(dst, 14, 117) + gm_sb(dst, 15, 116) in
  let e = gm_sb(dst, 16, 104) + gm_sb(dst, 17, 46) + gm_sb(dst, 18, 107) + gm_sb(dst, 19, 101) in
  let f = gm_sb(dst, 20, 121) + gm_sb(dst, 21, 0) in
  21 + ((a + b + c + d + e + f) & 0);

effect(mmap) fn gm_write_unified_path(dst:int) -> int =
  // "/usr/local/libexec/gs/gs_unified.elf\0"
  let a = gm_sb(dst, 0, 47) + gm_sb(dst, 1, 117) + gm_sb(dst, 2, 115) + gm_sb(dst, 3, 114) in
  let b = gm_sb(dst, 4, 47) + gm_sb(dst, 5, 108) + gm_sb(dst, 6, 111) + gm_sb(dst, 7, 99) in
  let c = gm_sb(dst, 8, 97) + gm_sb(dst, 9, 108) + gm_sb(dst, 10, 47) + gm_sb(dst, 11, 108) in
  let d = gm_sb(dst, 12, 105) + gm_sb(dst, 13, 98) + gm_sb(dst, 14, 101) + gm_sb(dst, 15, 120) in
  let e = gm_sb(dst, 16, 101) + gm_sb(dst, 17, 99) + gm_sb(dst, 18, 47) + gm_sb(dst, 19, 103) in
  let f = gm_sb(dst, 20, 115) + gm_sb(dst, 21, 47) + gm_sb(dst, 22, 103) + gm_sb(dst, 23, 115) in
  let g = gm_sb(dst, 24, 95) + gm_sb(dst, 25, 117) + gm_sb(dst, 26, 110) + gm_sb(dst, 27, 105) in
  let h = gm_sb(dst, 28, 102) + gm_sb(dst, 29, 105) + gm_sb(dst, 30, 101) + gm_sb(dst, 31, 100) in
  let k = gm_sb(dst, 32, 46) + gm_sb(dst, 33, 101) + gm_sb(dst, 34, 108) + gm_sb(dst, 35, 102) in
  let m = gm_sb(dst, 36, 0) in
  36 + ((a + b + c + d + e + f + g + h + k + m) & 0);

effect(mmap) fn gm_write_symstore_path(dst:int) -> int =
  // "/opt/gs-code-runtime/bin/gs_symstore_dag.elf\0"
  let a = gm_sb(dst, 0, 47) + gm_sb(dst, 1, 111) + gm_sb(dst, 2, 112) + gm_sb(dst, 3, 116) in
  let b = gm_sb(dst, 4, 47) + gm_sb(dst, 5, 103) + gm_sb(dst, 6, 115) + gm_sb(dst, 7, 45) in
  let c = gm_sb(dst, 8, 99) + gm_sb(dst, 9, 111) + gm_sb(dst, 10, 100) + gm_sb(dst, 11, 101) in
  let d = gm_sb(dst, 12, 45) + gm_sb(dst, 13, 114) + gm_sb(dst, 14, 117) + gm_sb(dst, 15, 110) in
  let e = gm_sb(dst, 16, 116) + gm_sb(dst, 17, 105) + gm_sb(dst, 18, 109) + gm_sb(dst, 19, 101) in
  let f = gm_sb(dst, 20, 47) + gm_sb(dst, 21, 98) + gm_sb(dst, 22, 105) + gm_sb(dst, 23, 110) in
  let g = gm_sb(dst, 24, 47) + gm_sb(dst, 25, 103) + gm_sb(dst, 26, 115) + gm_sb(dst, 27, 95) in
  let h = gm_sb(dst, 28, 115) + gm_sb(dst, 29, 121) + gm_sb(dst, 30, 109) + gm_sb(dst, 31, 115) in
  let k = gm_sb(dst, 32, 116) + gm_sb(dst, 33, 111) + gm_sb(dst, 34, 114) + gm_sb(dst, 35, 101) in
  let m = gm_sb(dst, 36, 95) + gm_sb(dst, 37, 100) + gm_sb(dst, 38, 97) + gm_sb(dst, 39, 103) in
  let n = gm_sb(dst, 40, 46) + gm_sb(dst, 41, 101) + gm_sb(dst, 42, 108) + gm_sb(dst, 43, 102) in
  let z = gm_sb(dst, 44, 0) in
  44 + ((a + b + c + d + e + f + g + h + k + m + n + z) & 0);

effect(mmap) fn gm_write_cas_build_path(dst:int) -> int =
  // ".gs-cache/cas/gs_build.elf\0"
  let a = gm_sb(dst, 0, 46) + gm_sb(dst, 1, 103) + gm_sb(dst, 2, 115) + gm_sb(dst, 3, 45) in
  let b = gm_sb(dst, 4, 99) + gm_sb(dst, 5, 97) + gm_sb(dst, 6, 99) + gm_sb(dst, 7, 104) in
  let c = gm_sb(dst, 8, 101) + gm_sb(dst, 9, 47) + gm_sb(dst, 10, 99) + gm_sb(dst, 11, 97) in
  let d = gm_sb(dst, 12, 115) + gm_sb(dst, 13, 47) + gm_sb(dst, 14, 103) + gm_sb(dst, 15, 115) in
  let e = gm_sb(dst, 16, 95) + gm_sb(dst, 17, 98) + gm_sb(dst, 18, 117) + gm_sb(dst, 19, 105) in
  let f = gm_sb(dst, 20, 108) + gm_sb(dst, 21, 100) + gm_sb(dst, 22, 46) + gm_sb(dst, 23, 101) in
  let g = gm_sb(dst, 24, 108) + gm_sb(dst, 25, 102) + gm_sb(dst, 26, 0) in
  26 + ((a + b + c + d + e + f + g) & 0);

effect(mmap) fn gm_write_cas_test_path(dst:int) -> int =
  // ".gs-cache/cas/gs_test_all.elf\0"
  let a = gm_sb(dst, 0, 46) + gm_sb(dst, 1, 103) + gm_sb(dst, 2, 115) + gm_sb(dst, 3, 45) in
  let b = gm_sb(dst, 4, 99) + gm_sb(dst, 5, 97) + gm_sb(dst, 6, 99) + gm_sb(dst, 7, 104) in
  let c = gm_sb(dst, 8, 101) + gm_sb(dst, 9, 47) + gm_sb(dst, 10, 99) + gm_sb(dst, 11, 97) in
  let d = gm_sb(dst, 12, 115) + gm_sb(dst, 13, 47) + gm_sb(dst, 14, 103) + gm_sb(dst, 15, 115) in
  let e = gm_sb(dst, 16, 95) + gm_sb(dst, 17, 116) + gm_sb(dst, 18, 101) + gm_sb(dst, 19, 115) in
  let f = gm_sb(dst, 20, 116) + gm_sb(dst, 21, 95) + gm_sb(dst, 22, 97) + gm_sb(dst, 23, 108) in
  let g = gm_sb(dst, 24, 108) + gm_sb(dst, 25, 46) + gm_sb(dst, 26, 101) + gm_sb(dst, 27, 108) in
  let h = gm_sb(dst, 28, 102) + gm_sb(dst, 29, 0) in
  29 + ((a + b + c + d + e + f + g + h) & 0);

// ---- GHB3 auth + formatting (matching tools/gs-swarm-daemon/gsd_sock_status.gs) ----
effect(mmap) fn gm_mix64(x:int) -> int =
  let a = (x ^ ((x >> 30) & 17179869183)) in
  let b = a * 2654435761 in
  let c = (b ^ ((b >> 27) & 137438953471)) in
  let d = c * 2246822519 in
  (d ^ ((d >> 31) & 8589934591));

effect(mmap) fn gm_auth_tag(key:int, chal:int, val:int) -> int =
  gm_mix64(gm_mix64(key ^ chal) ^ (val + 9973));

effect(mmap) fn gm_put_dec_step(pos:int, i:int, ctx:int) -> int =
  let v = gm_get_u64_le(ctx, 0) in
  let buf = gm_get_u64_le(ctx, 8) in
  let done = gm_ub(ctx, 16) in
  done == 1 ? pos : (
    let d = v % 10 in
    let nv = v / 10 in
    let u0 = gm_sb(buf, pos, 48 + d) in
    let u1 = gm_put_u64_le(ctx, 0, nv) in
    let u2 = nv == 0 ? gm_sb(ctx, 16, 1) : 0 in
    pos + 1 + ((u0 + u1 + u2) & 0)
  );

effect(mmap) fn gm_rev_step(k:int, i:int, ctx:int) -> int =
  let dst = gm_get_u64_le(ctx, 0) in
  let src = gm_get_u64_le(ctx, 8) in
  let n = gm_get_u64_le(ctx, 16) in
  let pos = gm_get_u64_le(ctx, 24) in
  i >= n ? k : (
    let u = gm_sb(dst, pos + i, gm_ub(src, n - 1 - i)) in
    k + 1 + (u & 0)
  );

effect(mmap) fn gm_append_dec(ctx:int, tmp:int, dst:int, pos:int, v:int) -> int =
  let u0 = gm_put_u64_le(ctx, 0, v) in
  let u1 = gm_put_u64_le(ctx, 8, tmp) in
  let u2 = gm_sb(ctx, 16, 0) in
  let n = iterate(gm_put_dec_step, 20, 0 + ((u0 + u1 + u2) & 0), ctx) in
  let r0 = gm_put_u64_le(ctx, 0, dst) in
  let r1 = gm_put_u64_le(ctx, 8, tmp) in
  let r2 = gm_put_u64_le(ctx, 16, n) in
  let r3 = gm_put_u64_le(ctx, 24, pos) in
  pos + iterate(gm_rev_step, 20, 0 + ((r0 + r1 + r2 + r3) & 0), ctx);

effect(mmap) fn gm_hex_nibble(n:int) -> int =
  let d = n & 15 in
  d < 10 ? (48 + d) : (87 + d);

effect(mmap) fn gm_append_hex16_step(pos:int, i:int, ctx:int) -> int =
  let dst = gm_get_u64_le(ctx, 0) in
  let v = gm_get_u64_le(ctx, 8) in
  let shift = (15 - i) * 4 in
  let u = gm_sb(dst, pos, gm_hex_nibble(v >> shift)) in
  pos + 1 + (u & 0);

effect(mmap) fn gm_append_hex16(ctx:int, dst:int, pos:int, v:int) -> int =
  let u0 = gm_put_u64_le(ctx, 0, dst) in
  let u1 = gm_put_u64_le(ctx, 8, v) in
  iterate(gm_append_hex16_step, 16, pos + ((u0 + u1) & 0), ctx);

effect(mmap) fn gm_emit_status_hdr(dst:int) -> int =
  // "GSD_STATUS_OK seq="
  let a = gm_sb(dst, 0, 71) + gm_sb(dst, 1, 83) + gm_sb(dst, 2, 68) + gm_sb(dst, 3, 95) in
  let b = gm_sb(dst, 4, 83) + gm_sb(dst, 5, 84) + gm_sb(dst, 6, 65) + gm_sb(dst, 7, 84) in
  let c = gm_sb(dst, 8, 85) + gm_sb(dst, 9, 83) + gm_sb(dst, 10, 95) + gm_sb(dst, 11, 79) in
  let d = gm_sb(dst, 12, 75) + gm_sb(dst, 13, 32) + gm_sb(dst, 14, 115) + gm_sb(dst, 15, 101) in
  let e = gm_sb(dst, 16, 113) + gm_sb(dst, 17, 61) in
  18 + ((a + b + c + d + e) & 0);

effect(mmap, read) fn gm_read_exact_step(got:int, i:int, ctx:int) -> int =
  let fd = gm_get_u64_le(ctx, 0) in
  let buf = gm_get_u64_le(ctx, 8) in
  let want = gm_get_u64_le(ctx, 16) in
  let done = gm_ub(ctx, 24) in
  (done == 1 || got >= want) ? got : (
    let n = sys_read(fd, buf + got, want - got) in
    n <= 0 ? (let u = gm_sb(ctx, 24, 1) in got + (u & 0)) : (got + n)
  );

effect(mmap, net_tcp, fs_rw, read, write, close, exit_group)
fn gm_do_status(mem:int, ac:int) -> int =
  let ctx = mem in
  let sa = mem + 128 in
  let key_path = mem + 320 in
  let kbuf = mem + 480 in
  let req_f = mem + 512 in
  let ack_f = mem + 560 in
  let tmp = mem + 640 in
  let out = mem + 768 in
  let slen = ac >= 3 ? gm_copy_cstr(ctx, sa + 2, cli_argv_ptr(2)) : gm_write_sock(sa + 2) in
  let _klen = ac >= 4 ? gm_copy_cstr(ctx, key_path, cli_argv_ptr(3)) : gm_write_key(key_path) in
  let kfd = sys_openat(0 - 100, key_path + (_klen & 0), 655360, 0) in
  kfd < 0 ? sys_exit(2) : (
    let kn = sys_read(kfd, kbuf, 8) in
    let _kc = sys_close(kfd) in
    kn != 8 ? sys_exit(2 + (_kc & 0)) : (
      let key = gm_get_u64_le(kbuf, 0) in
      let u0 = gm_sb(sa, 0, 1) + gm_sb(sa, 1, 0) in
      let fd = sys_socket(1, 1, 0) in
      fd < 0 ? sys_exit(3 + (u0 & 0)) : (
        let cr = sys_connect(fd, sa + (u0 & 0), 2 + slen + 1) in
        cr != 0 ? (let _cl = sys_close(fd) in sys_exit(3 + (_cl & 0))) : (
          let term = 1 in
          let kep = 1 in
          let meta = 1 | (kep << 16) in
          let tag = gm_auth_tag(key, term ^ kep, meta) in
          let _r0 = gm_put_u64_le(req_f, 0, 1212697417) in
          let _r1 = gm_put_u64_le(req_f, 8, meta) in
          let _r2 = gm_put_u64_le(req_f, 16, term) in
          let _r3 = gm_put_u64_le(req_f, 24, tag) in
          let wn = sys_write(fd, req_f + ((_r0 + _r1 + _r2 + _r3) & 0), 32) in
          wn != 32 ? (let _cl = sys_close(fd) in sys_exit(3 + (_cl & 0))) : (
            let c0 = gm_put_u64_le(ctx, 0, fd) in
            let c1 = gm_put_u64_le(ctx, 8, ack_f) in
            let c2 = gm_put_u64_le(ctx, 16, 32) in
            let c3 = gm_sb(ctx, 24, 0) in
            let rn = iterate(gm_read_exact_step, 32, 0 + ((c0 + c1 + c2 + c3) & 0), ctx) in
            let _cl = sys_close(fd) in
            rn != 32 ? sys_exit(4 + (_cl & 0)) : (
              let amagic = gm_get_u64_le(ack_f, 0) in
              let aseq = gm_get_u64_le(ack_f, 8) in
              let ath = gm_get_u64_le(ack_f, 16) in
              let atag = gm_get_u64_le(ack_f, 24) in
              let exp_tag = gm_auth_tag(key, term ^ kep, aseq ^ ath) in
              (amagic != 1212697417 || atag != exp_tag) ? sys_exit(5 + (_cl & 0)) : (
                let p0 = gm_emit_status_hdr(out) in
                let p1 = gm_append_dec(ctx, tmp, out, p0, aseq) in
                let u1 = gm_sb(out, p1, 32) + gm_sb(out, p1 + 1, 116) + gm_sb(out, p1 + 2, 104) + gm_sb(out, p1 + 3, 61) in
                let p2 = gm_append_hex16(ctx, out, p1 + 4 + (u1 & 0), ath) in
                let u2 = gm_sb(out, p2, 10) in
                let _wo = sys_write(1, out, p2 + 1 + (u2 & 0)) in
                sys_exit(0 + ((_wo + _cl) & 0))
              )
            )
          )
        )
      )
    )
  );

// ---- Direct sys_execve forwarder (zero /bin/sh, empty envp) ----
effect(mmap) fn gm_fill_argv_step(acc:int, i:int, av:int) -> int =
  let base_off = acc & 65535 in
  let shift = (acc >> 16) & 65535 in
  let u = gm_put_u64_le(av, (base_off + i) * 8, cli_argv_ptr(shift + i)) in
  acc + (u & 0);

// mode: 0 = pass argv[1..] (for gs_unified.elf / gs_symstore_dag.elf),
//       1 = pass argv[2..] (for direct gs_build.elf / gs_test_all.elf)
effect(mmap, execve, exit_group)
fn gm_exec_target(mem:int, bp:int, argc:int, mode:int) -> int =
  let av = mem + 2048 in
  let ev = mem + 3072 in
  let u0 = gm_put_u64_le(av, 0, bp) in
  let shift = mode == 1 ? 2 : 1 in
  let n_rest = argc > shift ? (argc - shift) : 0 in
  let n_clamped = n_rest > 60 ? 60 : n_rest in
  let u1 = n_clamped > 0 ? iterate(gm_fill_argv_step, n_clamped, 1 | (shift << 16), av) : 0 in
  let u2 = gm_put_u64_le(av, (n_clamped + 1) * 8, 0) in
  let u3 = gm_put_u64_le(ev, 0, 0) in
  let ex = sys_execve(bp + ((u0 + u1 + u2 + u3) & 0), av, ev) in
  sys_exit(ex != 0 ? 127 : 0);

// Try primary target path, if ENOENT/error fall back to secondary gs_unified.elf
effect(mmap, execve, exit_group)
fn gm_exec_with_fallback(mem:int, bp_primary:int, bp_fallback:int, argc:int) -> int =
  let av = mem + 2048 in
  let ev = mem + 3072 in
  let u0 = gm_put_u64_le(av, 0, bp_primary) in
  let n_rest = argc > 2 ? (argc - 2) : 0 in
  let n_clamped = n_rest > 60 ? 60 : n_rest in
  let u1 = n_clamped > 0 ? iterate(gm_fill_argv_step, n_clamped, 1 | (2 << 16), av) : 0 in
  let u2 = gm_put_u64_le(av, (n_clamped + 1) * 8, 0) in
  let u3 = gm_put_u64_le(ev, 0, 0) in
  let _e1 = sys_execve(bp_primary + ((u0 + u1 + u2 + u3) & 0), av, ev) in
  gm_exec_target(mem, bp_fallback, argc, 0);

effect(write, exit_group)
fn gm_print_help() -> int =
  let msg = "gs (pure-GS zero-libc multicall CLI)\nUsage: gs <cmd> [args...]\nCommands: status [sock] [key] | doctor | build | run | test | check | verify | land | query | patch | graph | replay | help\n" in
  let w = sys_write(1, msg, 187) in
  sys_exit(w >= 0 ? 0 : 1);

effect(write, exit_group)
fn gm_print_unknown() -> int =
  let msg = "GS_CLI=ERR unknown_subcommand\n" in
  let w = sys_write(2, msg, 30) in
  sys_exit(2 + (w & 0));

effect(mmap, net_tcp, fs_rw, read, write, close, execve, exit_group)
fn main() -> int =
  let mem = sys_mmap_rw(8192) in
  let argc = cli_argc() in
  let rt = gm_route(argc) in
  let bp = mem + 1024 in
  let fb = mem + 1536 in
  rt == 0 ? gm_print_help() :
  rt == 1 ? gm_do_status(mem, argc) :
  rt == 3 ? (
    let _p1 = gm_write_cas_build_path(bp) in
    let _p2 = gm_write_unified_path(fb) in
    gm_exec_with_fallback(mem, bp + (_p1 & 0), fb + (_p2 & 0), argc)
  ) :
  rt == 9 ? (
    let _p1 = gm_write_cas_test_path(bp) in
    let _p2 = gm_write_unified_path(fb) in
    gm_exec_with_fallback(mem, bp + (_p1 & 0), fb + (_p2 & 0), argc)
  ) :
  (rt >= 4 && rt <= 7) ? (
    let _p = gm_write_symstore_path(bp) in
    gm_exec_target(mem, bp + (_p & 0), argc, 0)
  ) :
  (rt == 2 || rt == 8 || (rt >= 10 && rt <= 12)) ? (
    let _p = gm_write_unified_path(bp) in
    gm_exec_target(mem, bp + (_p & 0), argc, 0)
  ) :
  gm_print_unknown();
