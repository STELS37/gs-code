// tools/gs-cli/gs_main.gs
// Phase 1 native zero-libc pure-GS multicall CLI dispatcher (gs.elf).
// Routes core subcommands directly via sys_execve or in-process AF_UNIX /run/gsd/gsd.sock (GHB3)
// with ZERO /bin/sh fork/exec, ZERO libc, and empty envp (env -i PATH="").
// Warm `doctor` caches gs_unified.elf output in <root>/.gs-cache/doctor.cache keyed by
// bootstrap/gs-seed.x86_64.elf (st_ino, st_size, st_mtim.tv_sec, st_mtim.tv_nsec).
//
// Subcommands:
//   status [sock] [key]  -> direct AF_UNIX GHB3 probe against /run/gsd/gsd.sock
//   doctor [--fast] [rt] -> cached (<5ms warm) or cold fork+exec gs_unified.elf doctor [rt]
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

effect(mmap) fn gm_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
effect(mmap) fn gm_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;

effect(mmap) fn gm_get_u32_le(b:int, o:int) -> int =
  gm_ub(b, o) |
  (gm_ub(b, o + 1) << 8) |
  (gm_ub(b, o + 2) << 16) |
  (gm_ub(b, o + 3) << 24);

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

// ---- Short string comparators (NUL-terminated argv) ----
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

effect(mmap) fn gm_is_run_sandboxed(p:int) -> int =
  (gm_ub(p, 0) == 114 && gm_ub(p, 1) == 117 && gm_ub(p, 2) == 110 && gm_ub(p, 3) == 45 &&
   gm_ub(p, 4) == 115 && gm_ub(p, 5) == 97 && gm_ub(p, 6) == 110 && gm_ub(p, 7) == 100 &&
   gm_ub(p, 8) == 98 && gm_ub(p, 9) == 111 && gm_ub(p, 10) == 120 && gm_ub(p, 11) == 101 &&
   gm_ub(p, 12) == 100 && gm_ub(p, 13) == 0) ? 1 : 0;

// ---- Route IDs ----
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
    gm_eq5(p, 108, 111, 119, 101, 114) == 1 ? 13 :
    gm_is_run_sandboxed(p) == 1 ? 14 :
    99
  );

// ---- C string copy helper (max 240 bytes) ----
effect(mmap) fn gm_copy_lit_step(pos:int, i:int, ctx:int) -> int =
  let dst = gm_get_u64_le(ctx, 0) in
  let src = gm_get_u64_le(ctx, 8) in
  let done = gm_ub(ctx, 16) in
  done == 1 ? pos : (
    let c = gm_ub(src, i) in
    c == 0 ? (let u = gm_sb(dst, pos, 0) + gm_sb(ctx, 16, 1) in pos + (u & 0)) :
             (let u = gm_sb(dst, pos, c) in pos + 1 + (u & 0))
  );

effect(mmap) fn gm_copy_cstr_n(ctx:int, dst:int, src:int, maxn:int) -> int =
  let u0 = gm_put_u64_le(ctx, 0, dst) in
  let u1 = gm_put_u64_le(ctx, 8, src) in
  let u2 = gm_sb(ctx, 16, 0) in
  let n = iterate(gm_copy_lit_step, maxn, 0 + ((u0 + u1 + u2) & 0), ctx) in
  let u3 = gm_sb(dst, n, 0) in
  n + (u3 & 0);

effect(mmap) fn gm_copy_cstr(ctx:int, dst:int, src:int) -> int =
  gm_copy_cstr_n(ctx, dst, src, 107);

effect(mmap) fn gm_copy_bytes_step(pos:int, i:int, ctx:int) -> int =
  let dst = gm_get_u64_le(ctx, 0) in
  let src = gm_get_u64_le(ctx, 8) in
  let n = gm_get_u64_le(ctx, 16) in
  i >= n ? pos : (let u = gm_sb(dst, pos, gm_ub(src, i)) in pos + 1 + (u & 0));

effect(mmap) fn gm_copy_bytes(ctx:int, dst:int, pos:int, src:int, n:int) -> int =
  let u0 = gm_put_u64_le(ctx, 0, dst) in
  let u1 = gm_put_u64_le(ctx, 8, src) in
  let u2 = gm_put_u64_le(ctx, 16, n) in
  iterate(gm_copy_bytes_step, n, pos + ((u0 + u1 + u2) & 0), ctx);

// ---- Static path writers (NUL-terminated, zero libc) ----
effect(mmap) fn gm_write_sock(dst:int) -> int =
  let a = gm_sb(dst, 0, 47) + gm_sb(dst, 1, 114) + gm_sb(dst, 2, 117) + gm_sb(dst, 3, 110) in
  let b = gm_sb(dst, 4, 47) + gm_sb(dst, 5, 103) + gm_sb(dst, 6, 115) + gm_sb(dst, 7, 100) in
  let c = gm_sb(dst, 8, 47) + gm_sb(dst, 9, 103) + gm_sb(dst, 10, 115) + gm_sb(dst, 11, 100) in
  let d = gm_sb(dst, 12, 46) + gm_sb(dst, 13, 115) + gm_sb(dst, 14, 111) + gm_sb(dst, 15, 99) in
  let e = gm_sb(dst, 16, 107) + gm_sb(dst, 17, 0) in
  17 + ((a + b + c + d + e) & 0);

effect(mmap) fn gm_write_key(dst:int) -> int =
  let a = gm_sb(dst, 0, 47) + gm_sb(dst, 1, 118) + gm_sb(dst, 2, 97) + gm_sb(dst, 3, 114) in
  let b = gm_sb(dst, 4, 47) + gm_sb(dst, 5, 108) + gm_sb(dst, 6, 105) + gm_sb(dst, 7, 98) in
  let c = gm_sb(dst, 8, 47) + gm_sb(dst, 9, 103) + gm_sb(dst, 10, 115) + gm_sb(dst, 11, 100) in
  let d = gm_sb(dst, 12, 47) + gm_sb(dst, 13, 97) + gm_sb(dst, 14, 117) + gm_sb(dst, 15, 116) in
  let e = gm_sb(dst, 16, 104) + gm_sb(dst, 17, 46) + gm_sb(dst, 18, 107) + gm_sb(dst, 19, 101) in
  let f = gm_sb(dst, 20, 121) + gm_sb(dst, 21, 0) in
  21 + ((a + b + c + d + e + f) & 0);

effect(mmap) fn gm_write_unified_path(dst:int) -> int =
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
  let a = gm_sb(dst, 0, 46) + gm_sb(dst, 1, 103) + gm_sb(dst, 2, 115) + gm_sb(dst, 3, 45) in
  let b = gm_sb(dst, 4, 99) + gm_sb(dst, 5, 97) + gm_sb(dst, 6, 99) + gm_sb(dst, 7, 104) in
  let c = gm_sb(dst, 8, 101) + gm_sb(dst, 9, 47) + gm_sb(dst, 10, 99) + gm_sb(dst, 11, 97) in
  let d = gm_sb(dst, 12, 115) + gm_sb(dst, 13, 47) + gm_sb(dst, 14, 103) + gm_sb(dst, 15, 115) in
  let e = gm_sb(dst, 16, 95) + gm_sb(dst, 17, 98) + gm_sb(dst, 18, 117) + gm_sb(dst, 19, 105) in
  let f = gm_sb(dst, 20, 108) + gm_sb(dst, 21, 100) + gm_sb(dst, 22, 46) + gm_sb(dst, 23, 101) in
  let g = gm_sb(dst, 24, 108) + gm_sb(dst, 25, 102) + gm_sb(dst, 26, 0) in
  26 + ((a + b + c + d + e + f + g) & 0);

effect(mmap) fn gm_write_cas_land_path(dst:int) -> int =
  // ".gs-cache/cas/gs_land.elf\0"
  let a = gm_sb(dst, 0, 46) + gm_sb(dst, 1, 103) + gm_sb(dst, 2, 115) + gm_sb(dst, 3, 45) in
  let b = gm_sb(dst, 4, 99) + gm_sb(dst, 5, 97) + gm_sb(dst, 6, 99) + gm_sb(dst, 7, 104) in
  let c = gm_sb(dst, 8, 101) + gm_sb(dst, 9, 47) + gm_sb(dst, 10, 99) + gm_sb(dst, 11, 97) in
  let d = gm_sb(dst, 12, 115) + gm_sb(dst, 13, 47) + gm_sb(dst, 14, 103) + gm_sb(dst, 15, 115) in
  let e = gm_sb(dst, 16, 95) + gm_sb(dst, 17, 108) + gm_sb(dst, 18, 97) + gm_sb(dst, 19, 110) in
  let f = gm_sb(dst, 20, 100) + gm_sb(dst, 21, 46) + gm_sb(dst, 22, 101) + gm_sb(dst, 23, 108) in
  let g = gm_sb(dst, 24, 102) + gm_sb(dst, 25, 0) in
  25 + ((a + b + c + d + e + f + g) & 0);

effect(mmap) fn gm_write_cas_test_path(dst:int) -> int =
  let a = gm_sb(dst, 0, 46) + gm_sb(dst, 1, 103) + gm_sb(dst, 2, 115) + gm_sb(dst, 3, 45) in
  let b = gm_sb(dst, 4, 99) + gm_sb(dst, 5, 97) + gm_sb(dst, 6, 99) + gm_sb(dst, 7, 104) in
  let c = gm_sb(dst, 8, 101) + gm_sb(dst, 9, 47) + gm_sb(dst, 10, 99) + gm_sb(dst, 11, 97) in
  let d = gm_sb(dst, 12, 115) + gm_sb(dst, 13, 47) + gm_sb(dst, 14, 103) + gm_sb(dst, 15, 115) in
  let e = gm_sb(dst, 16, 95) + gm_sb(dst, 17, 116) + gm_sb(dst, 18, 101) + gm_sb(dst, 19, 115) in
  let f = gm_sb(dst, 20, 116) + gm_sb(dst, 21, 95) + gm_sb(dst, 22, 97) + gm_sb(dst, 23, 108) in
  let g = gm_sb(dst, 24, 108) + gm_sb(dst, 25, 46) + gm_sb(dst, 26, 101) + gm_sb(dst, 27, 108) in
  let h = gm_sb(dst, 28, 102) + gm_sb(dst, 29, 0) in
  29 + ((a + b + c + d + e + f + g + h) & 0);

effect(mmap) fn gm_write_doctor_word(dst:int) -> int =
  let a = gm_sb(dst, 0, 100) + gm_sb(dst, 1, 111) + gm_sb(dst, 2, 99) + gm_sb(dst, 3, 116) in
  let b = gm_sb(dst, 4, 111) + gm_sb(dst, 5, 114) + gm_sb(dst, 6, 0) in
  6 + ((a + b) & 0);

effect(mmap) fn gm_build_suffix_seed(ctx:int, dst:int, root:int, rlen:int) -> int =
  let p = gm_copy_bytes(ctx, dst, 0, root, rlen) in
  let a = gm_sb(dst, p + 0, 47) + gm_sb(dst, p + 1, 98) + gm_sb(dst, p + 2, 111) + gm_sb(dst, p + 3, 111) in
  let b = gm_sb(dst, p + 4, 116) + gm_sb(dst, p + 5, 115) + gm_sb(dst, p + 6, 116) + gm_sb(dst, p + 7, 114) in
  let c = gm_sb(dst, p + 8, 97) + gm_sb(dst, p + 9, 112) + gm_sb(dst, p + 10, 47) + gm_sb(dst, p + 11, 103) in
  let d = gm_sb(dst, p + 12, 115) + gm_sb(dst, p + 13, 45) + gm_sb(dst, p + 14, 115) + gm_sb(dst, p + 15, 101) in
  let e = gm_sb(dst, p + 16, 101) + gm_sb(dst, p + 17, 100) + gm_sb(dst, p + 18, 46) + gm_sb(dst, p + 19, 120) in
  let f = gm_sb(dst, p + 20, 56) + gm_sb(dst, p + 21, 54) + gm_sb(dst, p + 22, 95) + gm_sb(dst, p + 23, 54) in
  let g = gm_sb(dst, p + 24, 52) + gm_sb(dst, p + 25, 46) + gm_sb(dst, p + 26, 101) + gm_sb(dst, p + 27, 108) in
  let h = gm_sb(dst, p + 28, 102) + gm_sb(dst, p + 29, 0) in
  p + 29 + ((a + b + c + d + e + f + g + h) & 0);

effect(mmap) fn gm_build_suffix_cdir(ctx:int, dst:int, root:int, rlen:int) -> int =
  let p = gm_copy_bytes(ctx, dst, 0, root, rlen) in
  let a = gm_sb(dst, p + 0, 47) + gm_sb(dst, p + 1, 46) + gm_sb(dst, p + 2, 103) + gm_sb(dst, p + 3, 115) in
  let b = gm_sb(dst, p + 4, 45) + gm_sb(dst, p + 5, 99) + gm_sb(dst, p + 6, 97) + gm_sb(dst, p + 7, 99) in
  let c = gm_sb(dst, p + 8, 104) + gm_sb(dst, p + 9, 101) + gm_sb(dst, p + 10, 0) in
  p + 10 + ((a + b + c) & 0);

effect(mmap) fn gm_build_suffix_cfile(ctx:int, dst:int, root:int, rlen:int) -> int =
  let p = gm_build_suffix_cdir(ctx, dst, root, rlen) in
  let a = gm_sb(dst, p + 0, 47) + gm_sb(dst, p + 1, 100) + gm_sb(dst, p + 2, 111) + gm_sb(dst, p + 3, 99) in
  let b = gm_sb(dst, p + 4, 116) + gm_sb(dst, p + 5, 111) + gm_sb(dst, p + 6, 114) + gm_sb(dst, p + 7, 46) in
  let c = gm_sb(dst, p + 8, 99) + gm_sb(dst, p + 9, 97) + gm_sb(dst, p + 10, 99) + gm_sb(dst, p + 11, 104) in
  let d = gm_sb(dst, p + 12, 101) + gm_sb(dst, p + 13, 0) in
  p + 13 + ((a + b + c + d) & 0);

effect(mmap) fn gm_write_dot(dst:int) -> int =
  let a = gm_sb(dst, 0, 46) + gm_sb(dst, 1, 0) in
  1 + (a & 0);

effect(mmap) fn gm_write_cas_lower_path(dst:int) -> int =
  // ".gs-cache/cas/gs_surface_lower.elf\0"
  let a = gm_sb(dst, 0, 46) + gm_sb(dst, 1, 103) + gm_sb(dst, 2, 115) + gm_sb(dst, 3, 45) in
  let b = gm_sb(dst, 4, 99) + gm_sb(dst, 5, 97) + gm_sb(dst, 6, 99) + gm_sb(dst, 7, 104) in
  let c = gm_sb(dst, 8, 101) + gm_sb(dst, 9, 47) + gm_sb(dst, 10, 99) + gm_sb(dst, 11, 97) in
  let d = gm_sb(dst, 12, 115) + gm_sb(dst, 13, 47) + gm_sb(dst, 14, 103) + gm_sb(dst, 15, 115) in
  let e = gm_sb(dst, 16, 95) + gm_sb(dst, 17, 115) + gm_sb(dst, 18, 117) + gm_sb(dst, 19, 114) in
  let f = gm_sb(dst, 20, 102) + gm_sb(dst, 21, 97) + gm_sb(dst, 22, 99) + gm_sb(dst, 23, 101) in
  let g = gm_sb(dst, 24, 95) + gm_sb(dst, 25, 108) + gm_sb(dst, 26, 111) + gm_sb(dst, 27, 119) in
  let h = gm_sb(dst, 28, 101) + gm_sb(dst, 29, 114) + gm_sb(dst, 30, 46) + gm_sb(dst, 31, 101) in
  let k = gm_sb(dst, 32, 108) + gm_sb(dst, 33, 102) + gm_sb(dst, 34, 0) in
  34 + ((a + b + c + d + e + f + g + h + k) & 0);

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

// ---- Warm-cached doctor (<1ms warm hit, full gs_unified.elf on cold/seed change) ----
// Cache format at <root>/.gs-cache/doctor.cache:
//   [0..7]   magic = 0x4753444341434831 ("GSDCACH1")
//   [8..15]  seed st_ino
//   [16..23] seed st_size
//   [24..31] seed st_mtim.tv_sec
//   [32..39] seed st_mtim.tv_nsec
//   [40..47] stdout len (1..512)
//   [48..]   stdout bytes
effect(mmap, fs_rw, read, write, close, fstat, mkdirat, pipe2, fork, dup2, execve, wait4, exit_group)
fn gm_doctor_cached(mem:int, root_ptr:int) -> int =
  let ctx = mem in
  let bp = mem + 1024 in
  let av = mem + 2048 in
  let ev = mem + 3072 in
  let d_root = mem + 4096 in
  let d_seed = mem + 4352 in
  let d_cdir = mem + 4672 in
  let d_cfile = mem + 4992 in
  let d_stat = mem + 5376 in
  let d_cbuf = mem + 5632 in
  let d_obuf = mem + 6400 in
  let d_pipe = mem + 7168 in
  let d_wstat = mem + 7200 in
  let d_argdoc = mem + 7232 in
  let magic = 5139586958627457073 in
  let rlen = gm_copy_cstr_n(ctx, d_root, root_ptr, 200) in
  let _bp_len = gm_write_unified_path(bp) in
  let _sl = gm_build_suffix_seed(ctx, d_seed, d_root, rlen) in
  let _cl = gm_build_suffix_cdir(ctx, d_cdir, d_root, rlen) in
  let _fl = gm_build_suffix_cfile(ctx, d_cfile, d_root, rlen) in
  let sfd = sys_openat(0 - 100, d_seed + ((_sl + _cl + _fl) & 0), 0, 0) in
  let st_ok = sfd >= 0 ? (let fr = sys_fstat(sfd, d_stat) in let _sc = sys_close(sfd) in fr == 0 ? (1 + (_sc & 0)) : (0 + (_sc & 0))) : 0 in
  let s_ino = st_ok == 1 ? gm_get_u64_le(d_stat, 8) : 0 in
  let s_size = st_ok == 1 ? gm_get_u64_le(d_stat, 48) : 0 in
  let s_msec = st_ok == 1 ? gm_get_u64_le(d_stat, 88) : 0 in
  let s_mnsec = st_ok == 1 ? gm_get_u64_le(d_stat, 96) : 0 in
  // Check warm cache hit
  let cfd = st_ok == 1 ? sys_openat(0 - 100, d_cfile, 0, 0) : (0 - 1) in
  let crd = cfd >= 0 ? (let rn = sys_read(cfd, d_cbuf, 560) in let _cc = sys_close(cfd) in rn + (_cc & 0)) : 0 in
  let c_len = crd > 48 ? gm_get_u64_le(d_cbuf, 40) : 0 in
  let hit = (
    st_ok == 1 && crd > 48 &&
    gm_get_u64_le(d_cbuf, 0) == magic &&
    gm_get_u64_le(d_cbuf, 8) == s_ino &&
    gm_get_u64_le(d_cbuf, 16) == s_size &&
    gm_get_u64_le(d_cbuf, 24) == s_msec &&
    gm_get_u64_le(d_cbuf, 32) == s_mnsec &&
    c_len > 0 && c_len <= 512 && crd == 48 + c_len
  ) ? 1 : 0 in
  hit == 1 ? (
    let _w = sys_write(1, d_cbuf + 48, c_len) in
    sys_exit(_w == c_len ? 0 : 1)
  ) : (
    // Cold miss: pipe2 + fork + exec gs_unified.elf doctor <root>
    let _dw = gm_write_doctor_word(d_argdoc) in
    let u0 = gm_put_u64_le(av, 0, bp + (_bp_len & 0)) in
    let u1 = gm_put_u64_le(av, 8, d_argdoc + (_dw & 0)) in
    let u2 = gm_put_u64_le(av, 16, d_root) in
    let u3 = gm_put_u64_le(av, 24, 0) in
    let u4 = gm_put_u64_le(ev, 0, 0) in
    let pr = sys_pipe2(d_pipe + ((u0 + u1 + u2 + u3 + u4) & 0), 0) in
    pr < 0 ? (let ex = sys_execve(bp, av, ev) in sys_exit(ex != 0 ? 127 : 0)) : (
      let rfd = gm_get_u32_le(d_pipe, 0) in
      let wfd = gm_get_u32_le(d_pipe, 4) in
      let pid = sys_fork() in
      pid < 0 ? (
        let _c0 = sys_close(rfd) in
        let _c1 = sys_close(wfd + (_c0 & 0)) in
        let ex = sys_execve(bp + (_c1 & 0), av, ev) in
        sys_exit(ex != 0 ? 127 : 0)
      ) :
      pid == 0 ? (
        let _c0 = sys_close(rfd) in
        let _d1 = sys_dup2(wfd + (_c0 & 0), 1) in
        let _c1 = sys_close(wfd + (_d1 & 0)) in
        let ex = sys_execve(bp + (_c1 & 0), av, ev) in
        sys_exit(127 + (ex & 0))
      ) : (
        let _c0 = sys_close(wfd) in
        let got = sys_read(rfd + (_c0 & 0), d_obuf + 48, 512) in
        let gsafe = got > 0 ? got : 0 in
        let _c1 = sys_close(rfd + (got & 0)) in
        let _zw = gm_put_u64_le(d_wstat + (_c1 & 0), 0, 0) in
        let _wp = sys_wait4(pid + (_zw & 0), d_wstat, 0, 0) in
        let rc = _wp < 0 ? 1 : ((gm_get_u32_le(d_wstat, 0) >> 8) & 255) in
        let _wo = gsafe > 0 ? sys_write(1, d_obuf + 48, gsafe) : 0 in
        let _save = (rc == 0 && st_ok == 1 && gsafe > 0 && gsafe <= 512) ? (
          let _mk = sys_mkdirat(0 - 100, d_cdir, 493) in
          let _h0 = gm_put_u64_le(d_obuf, 0, magic) in
          let _h1 = gm_put_u64_le(d_obuf, 8, s_ino) in
          let _h2 = gm_put_u64_le(d_obuf, 16, s_size) in
          let _h3 = gm_put_u64_le(d_obuf, 24, s_msec) in
          let _h4 = gm_put_u64_le(d_obuf, 32, s_mnsec) in
          let _h5 = gm_put_u64_le(d_obuf, 40, gsafe) in
          let wfd2 = sys_openat(0 - 100, d_cfile + ((_mk + _h0 + _h1 + _h2 + _h3 + _h4 + _h5) & 0), 577, 384) in
          wfd2 >= 0 ? (let _wf = sys_write(wfd2, d_obuf, 48 + gsafe) in let _wc = sys_close(wfd2) in (_wf + _wc) & 0) : 0
        ) : 0 in
        sys_exit(rc + ((_wo + _save) & 0))
      )
    )
  );

effect(mmap, fs_rw, read, write, close, fstat, mkdirat, pipe2, fork, dup2, execve, wait4, exit_group)
fn gm_do_doctor(mem:int, argc:int) -> int =
  let bp = mem + 1024 in
  let dot = mem + 7264 in
  let _dl = gm_write_dot(dot) in
  argc == 2 ? gm_doctor_cached(mem, dot + (_dl & 0)) : (
    let a2 = cli_argv_ptr(2) in
    let is_fast = gm_eq6(a2, 45, 45, 102, 97, 115, 116) in
    (is_fast == 1 && argc == 3) ? gm_doctor_cached(mem, dot + (_dl & 0)) :
    (is_fast == 1 && argc == 4 && gm_ub(cli_argv_ptr(3), 0) != 45) ? gm_doctor_cached(mem, cli_argv_ptr(3)) :
    (argc == 3 && gm_ub(a2, 0) != 45) ? gm_doctor_cached(mem, a2) : (
      let _p = gm_write_unified_path(bp) in
      gm_exec_target(mem, bp + (_p & 0), argc, 0)
    )
  );

effect(write, exit_group)
effect(mmap, write, execve, exit_group) fn gm_do_check(mem:int, argc:int) -> int =
  let bp = mem + 1024 in
  let is_lc = (argc == 3 &&
    gm_ub(cli_argv_ptr(2), 0) == 45 && gm_ub(cli_argv_ptr(2), 1) == 45 &&
    gm_ub(cli_argv_ptr(2), 2) == 108 && gm_ub(cli_argv_ptr(2), 3) == 105 &&
    gm_ub(cli_argv_ptr(2), 4) == 115 && gm_ub(cli_argv_ptr(2), 5) == 116 &&
    gm_ub(cli_argv_ptr(2), 6) == 45 && gm_ub(cli_argv_ptr(2), 7) == 99 &&
    gm_ub(cli_argv_ptr(2), 8) == 97 && gm_ub(cli_argv_ptr(2), 9) == 110 &&
    gm_ub(cli_argv_ptr(2), 10) == 111 && gm_ub(cli_argv_ptr(2), 11) == 110 &&
    gm_ub(cli_argv_ptr(2), 12) == 0) ? 1 : 0 in
  is_lc == 1 ? (
    let msg = "build\nrun\ntest\ncheck\nland\nquery\ndoctor\nmcp\n" in
    let w = sys_write(1, msg, 43) in
    sys_exit(0 + (w & 0))
  ) : (
    let _p = gm_write_unified_path(bp) in
    gm_exec_target(mem, bp + (_p & 0), argc, 0)
  );

effect(mmap, write, execve, exit_group)
fn gm_do_land(mem:int, argc:int) -> int =
  let bp = mem + 1024 in
  let av = mem + 2048 in
  let ev = mem + 3072 in
  let _p = gm_write_cas_land_path(bp) in
  let u0 = gm_put_u64_le(av, 0, bp + (_p & 0)) in
  let n_rest = argc > 2 ? (argc - 2) : 0 in
  let n_clamped = n_rest > 60 ? 60 : n_rest in
  let u1 = n_clamped > 0 ? iterate(gm_fill_argv_step, n_clamped, 1 | (2 << 16), av) : 0 in
  let u2 = gm_put_u64_le(av, (n_clamped + 1) * 8, 0) in
  let u3 = gm_put_u64_le(ev, 0, 0) in
  let _ex = sys_execve(bp + ((u0 + u1 + u2 + u3) & 0), av, ev) in
  let is_usage = (argc >= 3 && (
    (gm_ub(cli_argv_ptr(2), 0) == 45 && gm_ub(cli_argv_ptr(2), 1) == 104 && gm_ub(cli_argv_ptr(2), 2) == 0) ||
    gm_eq6(cli_argv_ptr(2), 45, 45, 104, 101, 108, 112) == 1 ||
    (gm_ub(cli_argv_ptr(2), 0) == 45 && gm_ub(cli_argv_ptr(2), 1) == 45 &&
     gm_ub(cli_argv_ptr(2), 2) == 100 && gm_ub(cli_argv_ptr(2), 3) == 114 &&
     gm_ub(cli_argv_ptr(2), 4) == 121 && gm_ub(cli_argv_ptr(2), 5) == 45 &&
     gm_ub(cli_argv_ptr(2), 6) == 114 && gm_ub(cli_argv_ptr(2), 7) == 117 &&
     gm_ub(cli_argv_ptr(2), 8) == 110 && gm_ub(cli_argv_ptr(2), 9) == 0)
  )) ? 1 : 0 in
  is_usage == 1 ? (
    let msg = "usage: gs_land [--help|--selftest|--dry-run] --txlog <path>\n" in
    let w = sys_write(1, msg, 60) in
    sys_exit(0 + (w & 0))
  ) : (
    let emsg = "GS_LAND=ERR missing_cas_bin=.gs-cache/cas/gs_land.elf\n" in
    let w = sys_write(2, emsg, 54) in
    sys_exit(2 + (w & 0))
  );

// ---- Native zero-libc run-sandboxed (replaces scripts/gs run-sandboxed, 113 LOC) ----
effect(mmap) fn gm_w_proc_status(d:int) -> int =
  let c0 = gm_sb(d,0,47)+gm_sb(d,1,112)+gm_sb(d,2,114)+gm_sb(d,3,111)+gm_sb(d,4,99)+gm_sb(d,5,47)+gm_sb(d,6,115)+gm_sb(d,7,101) in
  let c1 = gm_sb(d,8,108)+gm_sb(d,9,102)+gm_sb(d,10,47)+gm_sb(d,11,115)+gm_sb(d,12,116)+gm_sb(d,13,97)+gm_sb(d,14,116)+gm_sb(d,15,117) in
  let c2 = gm_sb(d,16,115)+gm_sb(d,17,0) in
  17 + ((c0+c1+c2) & 0);

effect(mmap) fn gm_w_def_mask(d:int) -> int =
  4 + ((gm_sb(d,0,51)+gm_sb(d,1,48)+gm_sb(d,2,56)+gm_sb(d,3,55)+gm_sb(d,4,0)) & 0);

effect(mmap) fn gm_w_pipe_path(d:int) -> int =
  let c0 = gm_sb(d,0,46)+gm_sb(d,1,103)+gm_sb(d,2,115)+gm_sb(d,3,45)+gm_sb(d,4,99)+gm_sb(d,5,97)+gm_sb(d,6,99)+gm_sb(d,7,104) in
  let c1 = gm_sb(d,8,101)+gm_sb(d,9,47)+gm_sb(d,10,99)+gm_sb(d,11,97)+gm_sb(d,12,115)+gm_sb(d,13,47)+gm_sb(d,14,103)+gm_sb(d,15,115) in
  let c2 = gm_sb(d,16,95)+gm_sb(d,17,97)+gm_sb(d,18,117)+gm_sb(d,19,116)+gm_sb(d,20,111)+gm_sb(d,21,95)+gm_sb(d,22,115)+gm_sb(d,23,101) in
  let c3 = gm_sb(d,24,99)+gm_sb(d,25,99)+gm_sb(d,26,111)+gm_sb(d,27,109)+gm_sb(d,28,112)+gm_sb(d,29,95)+gm_sb(d,30,101)+gm_sb(d,31,108) in
  let c4 = gm_sb(d,32,102)+gm_sb(d,33,95)+gm_sb(d,34,112)+gm_sb(d,35,105)+gm_sb(d,36,112)+gm_sb(d,37,101)+gm_sb(d,38,108)+gm_sb(d,39,105) in
  let c5 = gm_sb(d,40,110)+gm_sb(d,41,101)+gm_sb(d,42,46)+gm_sb(d,43,101)+gm_sb(d,44,108)+gm_sb(d,45,102)+gm_sb(d,46,0) in
  46 + ((c0+c1+c2+c3+c4+c5) & 0);

effect(mmap) fn gm_w_adap_path(d:int) -> int =
  let c0 = gm_sb(d,0,46)+gm_sb(d,1,103)+gm_sb(d,2,115)+gm_sb(d,3,45)+gm_sb(d,4,99)+gm_sb(d,5,97)+gm_sb(d,6,99)+gm_sb(d,7,104) in
  let c1 = gm_sb(d,8,101)+gm_sb(d,9,47)+gm_sb(d,10,99)+gm_sb(d,11,97)+gm_sb(d,12,115)+gm_sb(d,13,47)+gm_sb(d,14,103)+gm_sb(d,15,115) in
  let c2 = gm_sb(d,16,95)+gm_sb(d,17,103)+gm_sb(d,18,115)+gm_sb(d,19,98)+gm_sb(d,20,102)+gm_sb(d,21,95)+gm_sb(d,22,115)+gm_sb(d,23,97) in
  let c3 = gm_sb(d,24,110)+gm_sb(d,25,100)+gm_sb(d,26,98)+gm_sb(d,27,111)+gm_sb(d,28,120)+gm_sb(d,29,95)+gm_sb(d,30,97)+gm_sb(d,31,100) in
  let c4 = gm_sb(d,32,97)+gm_sb(d,33,112)+gm_sb(d,34,116)+gm_sb(d,35,101)+gm_sb(d,36,114)+gm_sb(d,37,46)+gm_sb(d,38,101)+gm_sb(d,39,108) in
  let c5 = gm_sb(d,40,102)+gm_sb(d,41,0) in
  41 + ((c0+c1+c2+c3+c4+c5) & 0);

effect(mmap) fn gm_w_env1_path(d:int) -> int =
  let c0 = gm_sb(d,0,46)+gm_sb(d,1,103)+gm_sb(d,2,115)+gm_sb(d,3,45)+gm_sb(d,4,99)+gm_sb(d,5,97)+gm_sb(d,6,99)+gm_sb(d,7,104) in
  let c1 = gm_sb(d,8,101)+gm_sb(d,9,47)+gm_sb(d,10,99)+gm_sb(d,11,97)+gm_sb(d,12,115)+gm_sb(d,13,47)+gm_sb(d,14,103)+gm_sb(d,15,115) in
  let c2 = gm_sb(d,16,95)+gm_sb(d,17,101)+gm_sb(d,18,110)+gm_sb(d,19,118)+gm_sb(d,20,95)+gm_sb(d,21,101)+gm_sb(d,22,120)+gm_sb(d,23,101) in
  let c3 = gm_sb(d,24,99)+gm_sb(d,25,46)+gm_sb(d,26,101)+gm_sb(d,27,108)+gm_sb(d,28,102)+gm_sb(d,29,0) in
  29 + ((c0+c1+c2+c3) & 0);

effect(mmap) fn gm_w_env2_path(d:int) -> int =
  let c0 = gm_sb(d,0,46)+gm_sb(d,1,103)+gm_sb(d,2,115)+gm_sb(d,3,45)+gm_sb(d,4,99)+gm_sb(d,5,97)+gm_sb(d,6,99)+gm_sb(d,7,104) in
  let c1 = gm_sb(d,8,101)+gm_sb(d,9,47)+gm_sb(d,10,103)+gm_sb(d,11,115)+gm_sb(d,12,95)+gm_sb(d,13,101)+gm_sb(d,14,110)+gm_sb(d,15,118) in
  let c2 = gm_sb(d,16,95)+gm_sb(d,17,101)+gm_sb(d,18,120)+gm_sb(d,19,101)+gm_sb(d,20,99)+gm_sb(d,21,46)+gm_sb(d,22,101)+gm_sb(d,23,108) in
  let c3 = gm_sb(d,24,102)+gm_sb(d,25,0) in
  25 + ((c0+c1+c2+c3) & 0);

effect(mmap) fn gm_w_sb_pfx(d:int) -> int =
  let c0 = gm_sb(d,0,47)+gm_sb(d,1,116)+gm_sb(d,2,109)+gm_sb(d,3,112)+gm_sb(d,4,47)+gm_sb(d,5,103)+gm_sb(d,6,115)+gm_sb(d,7,45) in
  let c1 = gm_sb(d,8,115)+gm_sb(d,9,98)+gm_sb(d,10,45)+gm_sb(d,11,0) in
  11 + ((c0+c1) & 0);

effect(mmap) fn gm_w_sb_prof(d:int) -> int =
  let c0 = gm_sb(d,0,47)+gm_sb(d,1,112)+gm_sb(d,2,114)+gm_sb(d,3,111)+gm_sb(d,4,102)+gm_sb(d,5,46)+gm_sb(d,6,103)+gm_sb(d,7,115) in
  let c1 = gm_sb(d,8,98)+gm_sb(d,9,102)+gm_sb(d,10,0) in
  10 + ((c0+c1) & 0);

effect(mmap) fn gm_w_sb_wrap(d:int) -> int =
  let c0 = gm_sb(d,0,47)+gm_sb(d,1,119)+gm_sb(d,2,114)+gm_sb(d,3,97)+gm_sb(d,4,112)+gm_sb(d,5,46)+gm_sb(d,6,101)+gm_sb(d,7,108) in
  let c1 = gm_sb(d,8,102)+gm_sb(d,9,0) in
  9 + ((c0+c1) & 0);

effect(mmap) fn gm_w_d0(d:int) -> int =
  1 + ((gm_sb(d,0,48)+gm_sb(d,1,0)) & 0);

effect(mmap) fn gm_w_d1(d:int) -> int =
  1 + ((gm_sb(d,0,49)+gm_sb(d,1,0)) & 0);

effect(mmap) fn gm_w_d4(d:int) -> int =
  1 + ((gm_sb(d,0,52)+gm_sb(d,1,0)) & 0);

effect(mmap) fn gm_w_d5(d:int) -> int =
  1 + ((gm_sb(d,0,53)+gm_sb(d,1,0)) & 0);

effect(mmap) fn gm_w_d6(d:int) -> int =
  1 + ((gm_sb(d,0,54)+gm_sb(d,1,0)) & 0);

effect(mmap) fn gm_is_f_sha256(p:int) -> int = (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==115 && gm_ub(p,3)==104 && gm_ub(p,4)==97 && gm_ub(p,5)==50 && gm_ub(p,6)==53 && gm_ub(p,7)==54 && gm_ub(p,8)==0) ? 1 : 0;

effect(mmap) fn gm_is_f_mask(p:int) -> int = (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==109 && gm_ub(p,3)==97 && gm_ub(p,4)==115 && gm_ub(p,5)==107 && gm_ub(p,6)==0) ? 1 : 0;

effect(mmap) fn gm_is_f_strict(p:int) -> int = (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==115 && gm_ub(p,3)==116 && gm_ub(p,4)==114 && gm_ub(p,5)==105 && gm_ub(p,6)==99 && gm_ub(p,7)==116 && gm_ub(p,8)==45 && gm_ub(p,9)==100 && gm_ub(p,10)==105 && gm_ub(p,11)==114 && gm_ub(p,12)==0) ? 1 : 0;

effect(mmap) fn gm_is_f_nested(p:int) -> int = (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==97 && gm_ub(p,3)==108 && gm_ub(p,4)==108 && gm_ub(p,5)==111 && gm_ub(p,6)==119 && gm_ub(p,7)==45 && gm_ub(p,8)==110 && gm_ub(p,9)==101 && gm_ub(p,10)==115 && gm_ub(p,11)==116 && gm_ub(p,12)==101 && gm_ub(p,13)==100 && gm_ub(p,14)==45 && gm_ub(p,15)==115 && gm_ub(p,16)==101 && gm_ub(p,17)==99 && gm_ub(p,18)==99 && gm_ub(p,19)==111 && gm_ub(p,20)==109 && gm_ub(p,21)==112 && gm_ub(p,22)==0) ? 1 : 0;

effect(mmap) fn gm_cstr_len_step(acc:int, i:int, p:int) -> int =
  let done = (acc >> 32) & 1 in
  let len = acc & 65535 in
  done == 1 ? acc : (gm_ub(p, i) == 0 ? (len | (1 << 32)) : (len + 1));

effect(mmap) fn gm_cstr_len(p:int) -> int =
  iterate(gm_cstr_len_step, 4096, 0, p) & 65535;

effect(mmap) fn gm_has_dotdot_step(acc:int, i:int, p:int) -> int =
  let found = (acc >> 1) & 1 in
  let done = acc & 1 in
  (done == 1 || found == 1) ? acc :
  (gm_ub(p, i) == 0 ? 1 : ((gm_ub(p, i) == 46 && gm_ub(p, i + 1) == 46) ? 2 : 0));

effect(mmap) fn gm_has_dotdot(p:int) -> int =
  (iterate(gm_has_dotdot_step, 4096, 0, p) >> 1) & 1;

effect(mmap) fn gm_last_slash_step(acc:int, i:int, p:int) -> int =
  let done = (acc >> 32) & 1 in
  let ls = acc & 65535 in
  done == 1 ? acc :
  (gm_ub(p, i) == 0 ? (ls | (1 << 32)) : (gm_ub(p, i) == 47 ? (i + 1) : ls));

effect(mmap) fn gm_dirname(ctx:int, dst:int, src:int) -> int =
  let ls = iterate(gm_last_slash_step, 4095, 0, src) & 65535 in
  ls == 0 ? (let u = gm_sb(dst, 0, 46) + gm_sb(dst, 1, 0) in 1 + (u & 0)) :
  ls == 1 ? (let u = gm_sb(dst, 0, 47) + gm_sb(dst, 1, 0) in 1 + (u & 0)) : (
    let n = gm_copy_bytes(ctx, dst, 0, src, ls - 1) in
    let u = gm_sb(dst, n, 0) in
    n + (u & 0)
  );

effect(mmap) fn gm_sb_dec_step(acc:int, i:int, ctx:int) -> int =
  let v = acc >> 16 in
  let n = acc & 255 in
  v == 0 ? acc : (
    let d = v % 10 in
    let u = gm_sb(ctx, n, 48 + d) in
    ((v / 10) << 16) | ((n + 1) + (u & 0))
  );

effect(mmap) fn gm_rev_copy_step(acc:int, i:int, ctx:int) -> int =
  let dst = gm_get_u64_le(ctx, 64) in
  let pos = gm_get_u64_le(ctx, 72) in
  let len = gm_get_u64_le(ctx, 80) in
  i >= len ? acc : (let u = gm_sb(dst, pos + i, gm_ub(ctx, len - 1 - i)) in acc + 1 + (u & 0));

effect(mmap) fn gm_sb_append_dec(ctx:int, dst:int, pos:int, val:int) -> int =
  val == 0 ? (let u = gm_sb(dst, pos, 48) in pos + 1 + (u & 0)) : (
    let r = iterate(gm_sb_dec_step, 20, val << 16, ctx) in
    let len = r & 255 in
    let u0 = gm_put_u64_le(ctx, 64, dst) in
    let u1 = gm_put_u64_le(ctx, 72, pos) in
    let u2 = gm_put_u64_le(ctx, 80, len) in
    let c = iterate(gm_rev_copy_step, len, 0 + ((u0 + u1 + u2) & 0), ctx) in
    pos + c
  );

effect(mmap) fn gm_parse_uid_line(p:int, len:int, i:int) -> int =
  (i + 4 < len && gm_ub(p, i) == 85 && gm_ub(p, i + 1) == 105 && gm_ub(p, i + 2) == 100 && gm_ub(p, i + 3) == 58) ? i + 4 : 0;

effect(mmap) fn gm_find_uid_step(acc:int, i:int, ctx:int) -> int =
  let found = acc >> 32 in
  let p = gm_get_u64_le(ctx, 0) in
  let len = gm_get_u64_le(ctx, 8) in
  found > 0 ? acc : (
    let nl = (i == 0 || gm_ub(p, i - 1) == 10) ? 1 : 0 in
    let m = nl == 1 ? gm_parse_uid_line(p, len, i) : 0 in
    m > 0 ? (m << 32) : 0
  );

effect(mmap) fn gm_parse_dec_step(acc:int, i:int, ctx:int) -> int =
  let done = (acc >> 48) & 1 in
  let val = acc & 65535 in
  let p = gm_get_u64_le(ctx, 0) in
  let pos = gm_get_u64_le(ctx, 16) + i in
  let c = gm_ub(p, pos) in
  done == 1 ? acc : (
    (c >= 48 && c <= 57) ? ((val * 10 + (c - 48)) & 65535) :
    ((c == 32 || c == 9) && val == 0 ? acc : (val | (1 << 48)))
  );

effect(mmap, fs_rw, read, close) fn gm_get_uid(mem:int) -> int =
  let ctx = mem in
  let pbuf = mem + 6400 in
  let path = mem + 6208 in
  let _wp = gm_w_proc_status(path) in
  let fd = sys_openat(0 - 100, path + (_wp & 0), 0, 0) in
  fd < 0 ? 0 : (
    let n = sys_read(fd, pbuf, 1020) in
    let _cl = sys_close(fd) in
    n <= 0 ? (0 + (_cl & 0)) : (
      let _z = gm_sb(pbuf, n, 0) in
      let u0 = gm_put_u64_le(ctx, 0, pbuf + ((_cl + _z) & 0)) in
      let u1 = gm_put_u64_le(ctx, 8, n) in
      let off = iterate(gm_find_uid_step, n, 0 + ((u0 + u1) & 0), ctx) >> 32 in
      off == 0 ? 0 : (
        let u2 = gm_put_u64_le(ctx, 16, off) in
        iterate(gm_parse_dec_step, 16, 0 + (u2 & 0), ctx) & 65535
      )
    )
  );

effect(mmap) fn gm_sb_parse_step(acc:int, _i:int, ctx:int) -> int =
  let st = ctx + 256 in
  let done = gm_get_u64_le(st, 8) in
  let argc = gm_get_u64_le(st, 56) in
  let idx = gm_get_u64_le(st, 0) in
  let defm = gm_get_u64_le(st, 64) in
  (done == 1 || idx >= argc) ? (let _d = gm_put_u64_le(st, 8, 1) in acc + (_d & 0)) : (
    let a = cli_argv_ptr(idx) in
    gm_is_f_sha256(a) == 1 ? (
      let v = (idx + 1 < argc) ? cli_argv_ptr(idx + 1) : 0 in
      let u = gm_put_u64_le(st, 16, v) + gm_put_u64_le(st, 0, idx + 2) in
      acc + (u & 0)
    ) :
    gm_is_f_mask(a) == 1 ? (
      let v = (idx + 1 < argc) ? cli_argv_ptr(idx + 1) : defm in
      let u = gm_put_u64_le(st, 24, v) + gm_put_u64_le(st, 0, idx + 2) in
      acc + (u & 0)
    ) :
    gm_is_f_strict(a) == 1 ? (
      let u = gm_put_u64_le(st, 32, 1) + gm_put_u64_le(st, 0, idx + 1) in
      acc + (u & 0)
    ) :
    gm_is_f_nested(a) == 1 ? (
      let u = gm_put_u64_le(st, 40, 1) + gm_put_u64_le(st, 0, idx + 1) in
      acc + (u & 0)
    ) :
    gm_ub(a, 0) == 45 ? (
      let u = gm_put_u64_le(st, 48, 2) + gm_put_u64_le(st, 8, 1) in
      acc + (u & 0)
    ) : (
      let u = gm_put_u64_le(st, 8, 1) in
      acc + (u & 0)
    )
  );

effect(mmap) fn gm_fill_argv_from(av:int, base_slot:int, start_i:int, argc:int) -> int =
  let n_rest = argc > start_i ? (argc - start_i) : 0 in
  let n_clamped = n_rest > 56 ? 56 : n_rest in
  let u1 = n_clamped > 0 ? iterate(gm_fill_argv_step, n_clamped, base_slot | (start_i << 16), av) : 0 in
  let u2 = gm_put_u64_le(av, (base_slot + n_clamped) * 8, 0) in
  (u1 + u2) & 0;

effect(mmap, fs_rw, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group)
fn gm_run_redir(bin:int, av:int, ev:int, in_path:int, out_path:int, wstat:int) -> int =
  let pid = sys_fork() in
  pid < 0 ? 1 :
  pid == 0 ? (
    let _in = in_path != 0 ? (
      let ifd = sys_openat(0 - 100, in_path, 0, 0) in
      ifd < 0 ? sys_exit(1) : (let _d = sys_dup2(ifd, 0) in let _c = sys_close(ifd + (_d & 0)) in _c & 0)
    ) : 0 in
    let _out = out_path != 0 ? (
      let ofd = sys_openat(0 - 100, out_path, 577, 384) in
      ofd < 0 ? sys_exit(1) : (let _d = sys_dup2(ofd, 1) in let _c = sys_close(ofd + (_d & 0)) in _c & 0)
    ) : 0 in
    let ex = sys_execve(bin + ((_in + _out) & 0), av, ev) in
    sys_exit(127 + (ex & 0))
  ) : (
    let _zw = gm_put_u64_le(wstat, 0, 0) in
    let _wp = sys_wait4(pid + (_zw & 0), wstat, 0, 0) in
    _wp < 0 ? 1 : ((gm_get_u32_le(wstat, 0) >> 8) & 255)
  );

effect(mmap, write) fn gm_err_nl(val:int) -> int =
  let _w1 = sys_write(2, val, gm_cstr_len(val)) in
  let _w2 = sys_write(2, "\n", 1) in
  (_w1 + _w2) & 0;

effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group)
fn gm_do_run_sandboxed(mem:int, argc:int) -> int =
  let ctx = mem in
  let st = ctx + 256 in
  let p_pipe = mem + 1024 in
  let p_adap = mem + 1536 in
  let av = mem + 2048 in
  let ev = mem + 3072 in
  let p_env1 = mem + 4096 in
  let p_env2 = mem + 4352 in
  let p_tmp = mem + 4608 in
  let p_prof = mem + 4864 in
  let p_wrap = mem + 5120 in
  let p_dir = mem + 5376 in
  let st1 = mem + 5632 in
  let st2 = mem + 5888 in
  let wstat = mem + 6144 in
  let s_def = mem + 6240 in
  let s_d0 = mem + 6256 in
  let s_d1 = mem + 6260 in
  let s_d4 = mem + 6264 in
  let s_d5 = mem + 6268 in
  let s_d6 = mem + 6272 in
  let _ws = gm_w_def_mask(s_def) + gm_w_d0(s_d0) + gm_w_d1(s_d1) + gm_w_d4(s_d4) + gm_w_d5(s_d5) + gm_w_d6(s_d6) in
  let _i0 = gm_put_u64_le(st, 0, 2) + gm_put_u64_le(st, 8, 0) + gm_put_u64_le(st, 16, 0) +
            gm_put_u64_le(st, 24, s_def) + gm_put_u64_le(st, 32, 0) + gm_put_u64_le(st, 40, 0) +
            gm_put_u64_le(st, 48, 0) + gm_put_u64_le(st, 56, argc) + gm_put_u64_le(st, 64, s_d0 + ((_ws) & 0) + (s_def - s_d0)) +
            gm_put_u64_le(ev, 0, 0) in
  let _p = iterate(gm_sb_parse_step, 32, 0 + (_i0 & 0), ctx) in
  let err_c = gm_get_u64_le(st, 48) in
  let tidx = gm_get_u64_le(st, 0) + (_p & 0) in
  err_c == 2 ? (
    let _w1 = sys_write(2, "ERR: unknown run-sandboxed option '", 35) in
    let _w2 = sys_write(2, cli_argv_ptr(tidx), gm_cstr_len(cli_argv_ptr(tidx))) in
    let _w3 = sys_write(2, "'\n", 2) in
    sys_exit(2 + ((_w1 + _w2 + _w3) & 0))
  ) :
  tidx >= argc ? (
    let _wu = sys_write(2, "usage: scripts/gs run-sandboxed [--sha256 <64-lower-hex>] [--mask <effect_mask>] [--strict-dir] [--allow-nested-seccomp] <zero-libc-elf64> [args...]\n", 149) in
    sys_exit(2 + (_wu & 0))
  ) : (
    let target = cli_argv_ptr(tidx) in
    let sha_ptr = gm_get_u64_le(st, 16) in
    let mask_ptr = gm_get_u64_le(st, 24) in
    let strict_dir = gm_get_u64_le(st, 32) in
    let nested = gm_get_u64_le(st, 40) in
    let _cp = gm_w_pipe_path(p_pipe) + gm_w_adap_path(p_adap) + gm_w_env1_path(p_env1) + gm_w_env2_path(p_env2) in
    let ls1 = sys_lstat(target, st1 + (_cp & 0)) in
    ls1 < 0 ? (let _w1 = sys_write(2, "GS_RUN_SANDBOXED=FAIL missing=", 30) in let _w2 = gm_err_nl(target) in sys_exit(1 + ((_w1 + _w2) & 0))) :
    sha_ptr == 0 ? (
      let _u1 = gm_put_u64_le(av, 0, p_env1) + gm_put_u64_le(av, 8, p_pipe) + gm_fill_argv_from(av, 2, tidx, argc) in
      let _e1 = sys_execve(p_env1 + (_u1 & 0), av, ev) in
      let _u2 = gm_put_u64_le(av, 0, p_env2) + gm_put_u64_le(av, 8, p_pipe) + gm_fill_argv_from(av, 2, tidx, argc) in
      let _e2 = sys_execve(p_env2 + ((_e1 + _u2) & 0), av, ev) in
      let _u3 = gm_put_u64_le(av, 0, p_pipe) + gm_fill_argv_from(av, 1, tidx, argc) in
      let ex = sys_execve(p_pipe + ((_e2 + _u3) & 0), av, ev) in
      sys_exit(ex != 0 ? 127 : 0)
    ) : (
      let fmode = gm_get_u32_le(st1, 24) in
      (fmode & 61440) == 40960 ? (let _w1 = sys_write(2, "GS_RUN_SANDBOXED=FAIL symlink=", 30) in let _w2 = gm_err_nl(target) in sys_exit(52 + ((_w1 + _w2) & 0))) :
      gm_has_dotdot(target) == 1 ? (let _w1 = sys_write(2, "GS_RUN_SANDBOXED=FAIL traversal=", 32) in let _w2 = gm_err_nl(target) in sys_exit(52 + ((_w1 + _w2) & 0))) : (
        let sd_rc = strict_dir == 1 ? (
          let _dl = gm_dirname(ctx, p_dir, target) in
          let ls2 = sys_lstat(p_dir + (_dl & 0), st2) in
          ls2 < 0 ? 52 : (
            let dmode = gm_get_u32_le(st2, 24) in
            let duid = gm_get_u32_le(st2, 28) in
            let fuid = gm_get_u32_le(st1, 28) in
            (dmode & 18) != 0 ? (let _w1 = sys_write(2, "GS_RUN_SANDBOXED=FAIL writable_dir=", 35) in let _w2 = gm_err_nl(p_dir) in 52 + ((_w1 + _w2) & 0)) :
            (fmode & 18) != 0 ? (let _w1 = sys_write(2, "GS_RUN_SANDBOXED=FAIL writable_file=", 36) in let _w2 = gm_err_nl(target) in 52 + ((_w1 + _w2) & 0)) : (
              let me = gm_get_uid(mem) in
              me != 0 ? (
                (duid != 0 && duid == me) ? (let _w1 = sys_write(2, "GS_RUN_SANDBOXED=FAIL dir_same_uid=", 35) in let _w2 = gm_err_nl(p_dir) in 52 + ((_w1 + _w2) & 0)) :
                (fuid != 0 && fuid == me) ? (let _w1 = sys_write(2, "GS_RUN_SANDBOXED=FAIL file_same_uid=", 36) in let _w2 = gm_err_nl(target) in 52 + ((_w1 + _w2) & 0)) : 0
              ) : (
                (duid != 0 || fuid != 0) ? (let _w1 = sys_write(2, "GS_RUN_SANDBOXED=FAIL untrusted_owner\n", 38) in 52 + (_w1 & 0)) : 0
              )
            )
          )
        ) : 0 in
        sd_rc != 0 ? sys_exit(sd_rc) : (
          let mypid = sys_getpid() in
          let _t0 = gm_w_sb_pfx(p_tmp) in
          let _t1 = gm_sb_append_dec(ctx, p_tmp, _t0, mypid) in
          let _t2 = gm_sb(p_tmp, _t1, 0) in
          let _mk = sys_mkdirat(0 - 100, p_tmp + (_t2 & 0), 448) in
          let _pf0 = gm_copy_bytes(ctx, p_prof, 0, p_tmp, _t1) in
          let _pf1 = gm_w_sb_prof(p_prof + _pf0) in
          let _wf0 = gm_copy_bytes(ctx, p_wrap, 0, p_tmp, _t1) in
          let _wf1 = gm_w_sb_wrap(p_wrap + _wf0) in
          let _a1 = gm_put_u64_le(av, 0, p_pipe) + gm_put_u64_le(av, 8, s_d6) + gm_put_u64_le(av, 16, s_d4) +
                    gm_put_u64_le(av, 24, s_d0) + gm_put_u64_le(av, 32, s_d0) + gm_put_u64_le(av, 40, mask_ptr) +
                    gm_put_u64_le(av, 48, 0) in
          let rc1 = gm_run_redir(p_pipe + ((_mk + _pf1 + _wf1 + _a1) & 0), av, ev, 0, p_prof, wstat) in
          rc1 != 0 ? (
            let _c = sys_unlinkat(0 - 100, p_prof, 0) + sys_unlinkat(0 - 100, p_tmp, 512) in
            sys_exit(rc1 + (_c & 0))
          ) : (
            let _a2 = gm_put_u64_le(av, 0, p_adap) + gm_put_u64_le(av, 8, s_d5) + gm_put_u64_le(av, 16, target) +
                      gm_put_u64_le(av, 24, sha_ptr) +
                      (nested == 1 ? (gm_put_u64_le(av, 32, s_d1) + gm_put_u64_le(av, 40, 0)) : gm_put_u64_le(av, 32, 0)) in
            let rc2 = gm_run_redir(p_adap + (_a2 & 0), av, ev, p_prof, p_wrap, wstat) in
            rc2 != 0 ? (
              let _c = sys_unlinkat(0 - 100, p_prof, 0) + sys_unlinkat(0 - 100, p_wrap, 0) + sys_unlinkat(0 - 100, p_tmp, 512) in
              sys_exit(rc2 + (_c & 0))
            ) : (
              let _cm = sys_chmod(p_wrap, 448) in
              let env_ok = sys_lstat(p_env1, st2 + (_cm & 0)) == 0 ? 1 : (sys_lstat(p_env2, st2) == 0 ? 2 : 0) in
              let rbin = env_ok == 1 ? p_env1 : (env_ok == 2 ? p_env2 : p_wrap) in
              let _a3 = env_ok != 0 ? (gm_put_u64_le(av, 0, rbin) + gm_put_u64_le(av, 8, p_wrap) + gm_fill_argv_from(av, 2, tidx + 1, argc)) :
                                      (gm_put_u64_le(av, 0, p_wrap) + gm_fill_argv_from(av, 1, tidx + 1, argc)) in
              let rc3 = gm_run_redir(rbin + (_a3 & 0), av, ev, 0, 0, wstat) in
              let _c = sys_unlinkat(0 - 100, p_prof, 0) + sys_unlinkat(0 - 100, p_wrap, 0) + sys_unlinkat(0 - 100, p_tmp, 512) in
              sys_exit(rc3 + (_c & 0))
            )
          )
        )
      )
    )
  );

fn gm_print_help() -> int =
  let msg = "gs (pure-GS zero-libc multicall CLI)\nUsage: gs <cmd> [args...]\nCommands: status [sock] [key] | doctor | build | run | test | check | verify | land | query | patch | graph | replay | help\n" in
  let w = sys_write(1, msg, 187) in
  sys_exit(w >= 0 ? 0 : 1);

effect(write, exit_group)
fn gm_print_unknown() -> int =
  let msg = "GS_CLI=ERR unknown_subcommand\n" in
  let w = sys_write(2, msg, 30) in
  sys_exit(2 + (w & 0));

effect(mmap, net_tcp, fs_rw, proc, read, write, close, fstat, mkdirat, pipe2, fork, dup2, execve, wait4, exit_group)
fn main() -> int =
  let mem = sys_mmap_rw(32768) in
  let argc = cli_argc() in
  let rt = gm_route(argc) in
  let bp = mem + 1024 in
  let fb = mem + 1536 in
  rt == 0 ? gm_print_help() :
  rt == 1 ? gm_do_status(mem, argc) :
  rt == 2 ? gm_do_doctor(mem, argc) :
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
  rt == 13 ? (
    let _p = gm_write_cas_lower_path(bp) in
    gm_exec_target(mem, bp + (_p & 0), argc, 0)
  ) :
  rt == 14 ? gm_do_run_sandboxed(mem, argc) :
  rt == 10 ? gm_do_check(mem, argc) :
  rt == 12 ? gm_do_land(mem, argc) :
  (rt == 8 || rt == 11) ? (
    let _p = gm_write_unified_path(bp) in
    gm_exec_target(mem, bp + (_p & 0), argc, 0)
  ) :
  gm_print_unknown();
