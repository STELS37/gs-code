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

effect(mmap) fn gm_is_evolve(p:int) -> int = (gm_ub(p,0)==101 && gm_ub(p,1)==118 && gm_ub(p,2)==111 && gm_ub(p,3)==108 && gm_ub(p,4)==118 && gm_ub(p,5)==101 && gm_ub(p,6)==0) ? 1 : 0;

effect(mmap) fn gm_is_run_sandboxed(p:int) -> int =
  (gm_ub(p, 0) == 114 && gm_ub(p, 1) == 117 && gm_ub(p, 2) == 110 && gm_ub(p, 3) == 45 &&
   gm_ub(p, 4) == 115 && gm_ub(p, 5) == 97 && gm_ub(p, 6) == 110 && gm_ub(p, 7) == 100 &&
   gm_ub(p, 8) == 98 && gm_ub(p, 9) == 111 && gm_ub(p, 10) == 120 && gm_ub(p, 11) == 101 &&
   gm_ub(p, 12) == 100 && gm_ub(p, 13) == 0) ? 1 : 0;

effect(mmap) fn gm_is_new(p:int) -> int = (gm_ub(p,0)==110 && gm_ub(p,1)==101 && gm_ub(p,2)==119 && gm_ub(p,3)==0) ? 1 : 0;
effect(mmap) fn gm_is_proof_summary(p:int) -> int = (gm_ub(p,0)==112 && gm_ub(p,1)==114 && gm_ub(p,2)==111 && gm_ub(p,3)==111 && gm_ub(p,4)==102 && gm_ub(p,5)==45 && gm_ub(p,6)==115 && gm_ub(p,7)==117 && gm_ub(p,8)==109 && gm_ub(p,9)==109 && gm_ub(p,10)==97 && gm_ub(p,11)==114 && gm_ub(p,12)==121 && gm_ub(p,13)==0) ? 1 : 0;
effect(mmap) fn gm_is_office_math_gate(p:int) -> int = (gm_ub(p,0)==111 && gm_ub(p,1)==102 && gm_ub(p,2)==102 && gm_ub(p,3)==105 && gm_ub(p,4)==99 && gm_ub(p,5)==101 && gm_ub(p,6)==45 && gm_ub(p,7)==109 && gm_ub(p,8)==97 && gm_ub(p,9)==116 && gm_ub(p,10)==104 && gm_ub(p,11)==45 && gm_ub(p,12)==103 && gm_ub(p,13)==97 && gm_ub(p,14)==116 && gm_ub(p,15)==101 && gm_ub(p,16)==0) ? 1 : 0;
effect(mmap) fn gm_p5c_is_mcp(p:int) -> int = (gm_ub(p,0)==109 && gm_ub(p,1)==99 && gm_ub(p,2)==112 && gm_ub(p,3)==0) ? 1 : 0;
effect(mmap) fn gm_p5c_is_o32(p:int) -> int = (gm_ub(p,0)==111 && gm_ub(p,1)==51 && gm_ub(p,2)==50 && gm_ub(p,3)==0) ? 1 : 0;
effect(mmap) fn gm_p5c_is_cistats(p:int) -> int = (gm_ub(p,0)==99 && gm_ub(p,1)==105 && gm_ub(p,2)==45 && gm_ub(p,3)==115 && gm_ub(p,4)==116 && gm_ub(p,5)==97 && gm_ub(p,6)==116 && gm_ub(p,7)==115 && gm_ub(p,8)==0) ? 1 : 0;
effect(mmap) fn gm_p5c_is_compile(p:int) -> int = (gm_ub(p,0)==99 && gm_ub(p,1)==111 && gm_ub(p,2)==109 && gm_ub(p,3)==112 && gm_ub(p,4)==105 && gm_ub(p,5)==108 && gm_ub(p,6)==101 && gm_ub(p,7)==0) ? 1 : 0;
effect(mmap) fn gm_p5c_is_help_flag(p:int) -> int = (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==104 && gm_ub(p,3)==101 && gm_ub(p,4)==108 && gm_ub(p,5)==112 && gm_ub(p,6)==0) ? 1 : 0;
effect(mmap) fn gm_p5c_is_help_word(p:int) -> int = (gm_ub(p,0)==104 && gm_ub(p,1)==101 && gm_ub(p,2)==108 && gm_ub(p,3)==112 && gm_ub(p,4)==0) ? 1 : 0;
effect(mmap) fn gm_p5c_is_list_canon(p:int) -> int = (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==108 && gm_ub(p,3)==105 && gm_ub(p,4)==115 && gm_ub(p,5)==116 && gm_ub(p,6)==45 && gm_ub(p,7)==99 && gm_ub(p,8)==97 && gm_ub(p,9)==110 && gm_ub(p,10)==111 && gm_ub(p,11)==110 && gm_ub(p,12)==0) ? 1 : 0;
effect(mmap) fn gm_p5c_is_rtr_self(p:int) -> int = (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==114 && gm_ub(p,3)==111 && gm_ub(p,4)==117 && gm_ub(p,5)==116 && gm_ub(p,6)==101 && gm_ub(p,7)==114 && gm_ub(p,8)==45 && gm_ub(p,9)==115 && gm_ub(p,10)==101 && gm_ub(p,11)==108 && gm_ub(p,12)==102 && gm_ub(p,13)==116 && gm_ub(p,14)==101 && gm_ub(p,15)==115 && gm_ub(p,16)==116 && gm_ub(p,17)==0) ? 1 : 0;
effect(mmap) fn gm_p5c_is_route_flag(p:int) -> int = (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==114 && gm_ub(p,3)==111 && gm_ub(p,4)==117 && gm_ub(p,5)==116 && gm_ub(p,6)==101 && gm_ub(p,7)==0) ? 1 : 0;
effect(mmap) fn gm_p5c_is_canon_w(p:int) -> int = (gm_ub(p,0)==99 && gm_ub(p,1)==97 && gm_ub(p,2)==110 && gm_ub(p,3)==111 && gm_ub(p,4)==110 && gm_ub(p,5)==0) ? 1 : 0;
effect(mmap) fn gm_p5c_is_verify_w(p:int) -> int = (gm_ub(p,0)==118 && gm_ub(p,1)==101 && gm_ub(p,2)==114 && gm_ub(p,3)==105 && gm_ub(p,4)==102 && gm_ub(p,5)==121 && gm_ub(p,6)==0) ? 1 : 0;
effect(mmap) fn gm_p5c_is_lint_w(p:int) -> int = (gm_ub(p,0)==108 && gm_ub(p,1)==105 && gm_ub(p,2)==110 && gm_ub(p,3)==116 && gm_ub(p,4)==0) ? 1 : 0;
effect(mmap) fn gm_p5c_is_selftest(p:int) -> int = (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==115 && gm_ub(p,3)==101 && gm_ub(p,4)==108 && gm_ub(p,5)==102 && gm_ub(p,6)==116 && gm_ub(p,7)==101 && gm_ub(p,8)==115 && gm_ub(p,9)==116 && gm_ub(p,10)==0) ? 1 : 0;
effect(mmap) fn gm_p5c_is_uses_py(p:int) -> int = (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==117 && gm_ub(p,3)==115 && gm_ub(p,4)==101 && gm_ub(p,5)==115 && gm_ub(p,6)==45 && gm_ub(p,7)==112 && gm_ub(p,8)==121 && gm_ub(p,9)==0) ? 1 : 0;
effect(mmap) fn gm_p5c_is_zero_py(p:int) -> int = (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==122 && gm_ub(p,3)==101 && gm_ub(p,4)==114 && gm_ub(p,5)==111 && gm_ub(p,6)==45 && gm_ub(p,7)==112 && gm_ub(p,8)==121 && gm_ub(p,9)==0) ? 1 : 0;
effect(mmap) fn gm_p5c_is_cmpv(p:int) -> int = (gm_ub(p,0)==99 && gm_ub(p,1)==111 && gm_ub(p,2)==109 && gm_ub(p,3)==112 && gm_ub(p,4)==105 && gm_ub(p,5)==108 && gm_ub(p,6)==101 && gm_ub(p,7)==45 && gm_ub(p,8)==118 && gm_ub(p,9)==101 && gm_ub(p,10)==114 && gm_ub(p,11)==105 && gm_ub(p,12)==102 && gm_ub(p,13)==121 && gm_ub(p,14)==0) ? 1 : 0;
effect(mmap) fn gm_p5c_is_link(p:int) -> int = (gm_ub(p,0)==108 && gm_ub(p,1)==105 && gm_ub(p,2)==110 && gm_ub(p,3)==107 && gm_ub(p,4)==0) ? 1 : 0;
effect(mmap) fn gm_p5c_is_linksec(p:int) -> int = (gm_ub(p,0)==108 && gm_ub(p,1)==105 && gm_ub(p,2)==110 && gm_ub(p,3)==107 && gm_ub(p,4)==45 && gm_ub(p,5)==115 && gm_ub(p,6)==101 && gm_ub(p,7)==99 && gm_ub(p,8)==0) ? 1 : 0;
effect(mmap) fn gm_p5c_is_linkdir(p:int) -> int = (gm_ub(p,0)==108 && gm_ub(p,1)==105 && gm_ub(p,2)==110 && gm_ub(p,3)==107 && gm_ub(p,4)==45 && gm_ub(p,5)==100 && gm_ub(p,6)==105 && gm_ub(p,7)==114 && gm_ub(p,8)==0) ? 1 : 0;
effect(mmap) fn gm_eq2_h(p:int) -> int = gm_eq2(p, 45, 104);

// ---- Phase 6C: synthetic in-process argv table (P6CA magic at mem+129016) ----
effect(mmap) fn gm_arg(mem:int, i:int) -> int =
  gm_get_u64_le(mem, 129016) == 1345733441 ? gm_get_u64_le(mem, 129024 + i * 8) : cli_argv_ptr(i);

// ---- Route IDs ----
effect(mmap) fn gm_route(mem:int, argc:int) -> int =
  argc < 2 ? 0 : (
    let p = gm_arg(mem, 1) in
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
    gm_is_evolve(p) == 1 ? 15 :
    gm_is_new(p) == 1 ? 16 :
    gm_is_proof_summary(p) == 1 ? 17 :
    gm_is_office_math_gate(p) == 1 ? 18 :
    gm_p5b_is_cigraph(p) == 1 ? 19 :
    gm_p5c_is_mcp(p) == 1 ? 20 :
    gm_p5c_is_o32(p) == 1 ? 21 :
    gm_p5c_is_cistats(p) == 1 ? 22 :
    gm_p5c_is_compile(p) == 1 ? 23 :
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
  let slen = ac >= 3 ? gm_copy_cstr(ctx, sa + 2, gm_arg(mem, 2)) : gm_write_sock(sa + 2) in
  let _klen = ac >= 4 ? gm_copy_cstr(ctx, key_path, gm_arg(mem, 3)) : gm_write_key(key_path) in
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
effect(mmap) fn gm_fill_argv_step(acc:int, i:int, fctx:int) -> int =
  let av = gm_get_u64_le(fctx, 0) in
  let mem = gm_get_u64_le(fctx, 8) in
  let base_off = acc & 65535 in
  let shift = (acc >> 16) & 65535 in
  let u = gm_put_u64_le(av, (base_off + i) * 8, gm_arg(mem, shift + i)) in
  acc + (u & 0);

effect(mmap, execve, exit_group)
fn gm_exec_target(mem:int, bp:int, argc:int, mode:int) -> int =
  let av = mem + 2048 in
  let ev = mem + 3072 in
  let u0 = gm_put_u64_le(av, 0, bp) in
  let shift = mode == 1 ? 2 : 1 in
  let n_rest = argc > shift ? (argc - shift) : 0 in
  let n_clamped = n_rest > 60 ? 60 : n_rest in
  let _fc = gm_put_u64_le(mem + 129536, 0, av) + gm_put_u64_le(mem + 129536, 8, mem) in
  let u1 = n_clamped > 0 ? iterate(gm_fill_argv_step, n_clamped, (1 | (shift << 16)) + (_fc & 0), mem + 129536) : 0 in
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
  let _fc = gm_put_u64_le(mem + 129536, 0, av) + gm_put_u64_le(mem + 129536, 8, mem) in
  let u1 = n_clamped > 0 ? iterate(gm_fill_argv_step, n_clamped, (1 | (2 << 16)) + (_fc & 0), mem + 129536) : 0 in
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
    let a2 = gm_arg(mem, 2) in
    let is_fast = gm_eq6(a2, 45, 45, 102, 97, 115, 116) in
    (is_fast == 1 && argc == 3) ? gm_doctor_cached(mem, dot + (_dl & 0)) :
    (is_fast == 1 && argc == 4 && gm_ub(gm_arg(mem, 3), 0) != 45) ? gm_doctor_cached(mem, gm_arg(mem, 3)) :
    (argc == 3 && gm_ub(a2, 0) != 45) ? gm_doctor_cached(mem, a2) : (
      let _p = gm_write_unified_path(bp) in
      gm_exec_target(mem, bp + (_p & 0), argc, 0)
    )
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
  let _fc = gm_put_u64_le(mem + 129536, 0, av) + gm_put_u64_le(mem + 129536, 8, mem) in
  let u1 = n_clamped > 0 ? iterate(gm_fill_argv_step, n_clamped, (1 | (2 << 16)) + (_fc & 0), mem + 129536) : 0 in
  let u2 = gm_put_u64_le(av, (n_clamped + 1) * 8, 0) in
  let u3 = gm_put_u64_le(ev, 0, 0) in
  let _ex = sys_execve(bp + ((u0 + u1 + u2 + u3) & 0), av, ev) in
  let is_usage = (argc >= 3 && (
    (gm_ub(gm_arg(mem, 2), 0) == 45 && gm_ub(gm_arg(mem, 2), 1) == 104 && gm_ub(gm_arg(mem, 2), 2) == 0) ||
    gm_eq6(gm_arg(mem, 2), 45, 45, 104, 101, 108, 112) == 1 ||
    (gm_ub(gm_arg(mem, 2), 0) == 45 && gm_ub(gm_arg(mem, 2), 1) == 45 &&
     gm_ub(gm_arg(mem, 2), 2) == 100 && gm_ub(gm_arg(mem, 2), 3) == 114 &&
     gm_ub(gm_arg(mem, 2), 4) == 121 && gm_ub(gm_arg(mem, 2), 5) == 45 &&
     gm_ub(gm_arg(mem, 2), 6) == 114 && gm_ub(gm_arg(mem, 2), 7) == 117 &&
     gm_ub(gm_arg(mem, 2), 8) == 110 && gm_ub(gm_arg(mem, 2), 9) == 0)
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
  let mem = gm_get_u64_le(st, 72) in
  (done == 1 || idx >= argc) ? (let _d = gm_put_u64_le(st, 8, 1) in acc + (_d & 0)) : (
    let a = gm_arg(mem, idx) in
    gm_is_f_sha256(a) == 1 ? (
      let v = (idx + 1 < argc) ? gm_arg(mem, idx + 1) : 0 in
      let u = gm_put_u64_le(st, 16, v) + gm_put_u64_le(st, 0, idx + 2) in
      acc + (u & 0)
    ) :
    gm_is_f_mask(a) == 1 ? (
      let v = (idx + 1 < argc) ? gm_arg(mem, idx + 1) : defm in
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

effect(mmap) fn gm_fill_argv_from(mem:int, av:int, base_slot:int, start_i:int, argc:int) -> int =
  let n_rest = argc > start_i ? (argc - start_i) : 0 in
  let n_clamped = n_rest > 56 ? 56 : n_rest in
  let _fc = gm_put_u64_le(mem + 129536, 0, av) + gm_put_u64_le(mem + 129536, 8, mem) in
  let u1 = n_clamped > 0 ? iterate(gm_fill_argv_step, n_clamped, (base_slot | (start_i << 16)) + (_fc & 0), mem + 129536) : 0 in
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
            gm_put_u64_le(st, 48, 0) + gm_put_u64_le(st, 56, argc) + gm_put_u64_le(st, 64, s_d0 + ((_ws) & 0) + (s_def - s_d0)) + gm_put_u64_le(st, 72, mem) +
            gm_put_u64_le(ev, 0, 0) in
  let _p = iterate(gm_sb_parse_step, 32, 0 + (_i0 & 0), ctx) in
  let err_c = gm_get_u64_le(st, 48) in
  let tidx = gm_get_u64_le(st, 0) + (_p & 0) in
  err_c == 2 ? (
    let _w1 = sys_write(2, "ERR: unknown run-sandboxed option '", 35) in
    let _w2 = sys_write(2, gm_arg(mem, tidx), gm_cstr_len(gm_arg(mem, tidx))) in
    let _w3 = sys_write(2, "'\n", 2) in
    sys_exit(2 + ((_w1 + _w2 + _w3) & 0))
  ) :
  tidx >= argc ? (
    let _wu = sys_write(2, "usage: scripts/gs run-sandboxed [--sha256 <64-lower-hex>] [--mask <effect_mask>] [--strict-dir] [--allow-nested-seccomp] <zero-libc-elf64> [args...]\n", 149) in
    sys_exit(2 + (_wu & 0))
  ) : (
    let target = gm_arg(mem, tidx) in
    let sha_ptr = gm_get_u64_le(st, 16) in
    let mask_ptr = gm_get_u64_le(st, 24) in
    let strict_dir = gm_get_u64_le(st, 32) in
    let nested = gm_get_u64_le(st, 40) in
    let _cp = gm_w_pipe_path(p_pipe) + gm_w_adap_path(p_adap) + gm_w_env1_path(p_env1) + gm_w_env2_path(p_env2) in
    let ls1 = sys_lstat(target, st1 + (_cp & 0)) in
    ls1 < 0 ? (let _w1 = sys_write(2, "GS_RUN_SANDBOXED=FAIL missing=", 30) in let _w2 = gm_err_nl(target) in sys_exit(1 + ((_w1 + _w2) & 0))) :
    sha_ptr == 0 ? (
      let _u1 = gm_put_u64_le(av, 0, p_env1) + gm_put_u64_le(av, 8, p_pipe) + gm_fill_argv_from(mem, av, 2, tidx, argc) in
      let _e1 = sys_execve(p_env1 + (_u1 & 0), av, ev) in
      let _u2 = gm_put_u64_le(av, 0, p_env2) + gm_put_u64_le(av, 8, p_pipe) + gm_fill_argv_from(mem, av, 2, tidx, argc) in
      let _e2 = sys_execve(p_env2 + ((_e1 + _u2) & 0), av, ev) in
      let _u3 = gm_put_u64_le(av, 0, p_pipe) + gm_fill_argv_from(mem, av, 1, tidx, argc) in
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
              let _a3 = env_ok != 0 ? (gm_put_u64_le(av, 0, rbin) + gm_put_u64_le(av, 8, p_wrap) + gm_fill_argv_from(mem, av, 2, tidx + 1, argc)) :
                                      (gm_put_u64_le(av, 0, p_wrap) + gm_fill_argv_from(mem, av, 1, tidx + 1, argc)) in
              let rc3 = gm_run_redir(rbin + (_a3 & 0), av, ev, 0, 0, wstat) in
              let _c = sys_unlinkat(0 - 100, p_prof, 0) + sys_unlinkat(0 - 100, p_wrap, 0) + sys_unlinkat(0 - 100, p_tmp, 512) in
              sys_exit(rc3 + (_c & 0))
            )
          )
        )
      )
    )
  );


// ---- Route 15: evolve (native pure-GS exec_evolve) ----
effect(mmap) fn gm_ev_w_seed_sfx(d:int) -> int =
  let _s =
  gm_sb(d,0,47) + gm_sb(d,1,98) + gm_sb(d,2,111) + gm_sb(d,3,111) + gm_sb(d,4,116) + gm_sb(d,5,115) + gm_sb(d,6,116) + gm_sb(d,7,114) + gm_sb(d,8,97) + gm_sb(d,9,112) + gm_sb(d,10,47) + gm_sb(d,11,103) +
  gm_sb(d,12,115) + gm_sb(d,13,45) + gm_sb(d,14,115) + gm_sb(d,15,101) + gm_sb(d,16,101) + gm_sb(d,17,100) + gm_sb(d,18,46) + gm_sb(d,19,120) + gm_sb(d,20,56) + gm_sb(d,21,54) + gm_sb(d,22,95) + gm_sb(d,23,54) +
  gm_sb(d,24,52) + gm_sb(d,25,46) + gm_sb(d,26,101) + gm_sb(d,27,108) + gm_sb(d,28,102) + gm_sb(d,29,0) in
  29 + (_s & 0);
effect(mmap) fn gm_ev_w_cas_sfx(d:int) -> int =
  let _s =
  gm_sb(d,0,47) + gm_sb(d,1,46) + gm_sb(d,2,103) + gm_sb(d,3,115) + gm_sb(d,4,45) + gm_sb(d,5,99) + gm_sb(d,6,97) + gm_sb(d,7,99) + gm_sb(d,8,104) + gm_sb(d,9,101) + gm_sb(d,10,47) + gm_sb(d,11,99) +
  gm_sb(d,12,97) + gm_sb(d,13,115) + gm_sb(d,14,0) in
  14 + (_s & 0);
effect(mmap) fn gm_ev_w_cons_sfx(d:int) -> int =
  let _s =
  gm_sb(d,0,47) + gm_sb(d,1,46) + gm_sb(d,2,103) + gm_sb(d,3,115) + gm_sb(d,4,45) + gm_sb(d,5,99) + gm_sb(d,6,97) + gm_sb(d,7,99) + gm_sb(d,8,104) + gm_sb(d,9,101) + gm_sb(d,10,47) + gm_sb(d,11,101) +
  gm_sb(d,12,118) + gm_sb(d,13,111) + gm_sb(d,14,108) + gm_sb(d,15,118) + gm_sb(d,16,101) + gm_sb(d,17,45) + gm_sb(d,18,99) + gm_sb(d,19,111) + gm_sb(d,20,110) + gm_sb(d,21,115) + gm_sb(d,22,117) + gm_sb(d,23,109) +
  gm_sb(d,24,101) + gm_sb(d,25,114) + gm_sb(d,26,0) in
  26 + (_s & 0);
effect(mmap) fn gm_ev_w_ct_sfx(d:int) -> int =
  let _s =
  gm_sb(d,0,47) + gm_sb(d,1,105) + gm_sb(d,2,110) + gm_sb(d,3,116) + gm_sb(d,4,101) + gm_sb(d,5,103) + gm_sb(d,6,114) + gm_sb(d,7,97) + gm_sb(d,8,116) + gm_sb(d,9,105) + gm_sb(d,10,111) + gm_sb(d,11,110) +
  gm_sb(d,12,47) + gm_sb(d,13,101) + gm_sb(d,14,118) + gm_sb(d,15,111) + gm_sb(d,16,108) + gm_sb(d,17,117) + gm_sb(d,18,116) + gm_sb(d,19,105) + gm_sb(d,20,111) + gm_sb(d,21,110) + gm_sb(d,22,45) + gm_sb(d,23,99) +
  gm_sb(d,24,111) + gm_sb(d,25,114) + gm_sb(d,26,101) + gm_sb(d,27,47) + gm_sb(d,28,103) + gm_sb(d,29,115) + gm_sb(d,30,95) + gm_sb(d,31,101) + gm_sb(d,32,118) + gm_sb(d,33,111) + gm_sb(d,34,108) + gm_sb(d,35,118) +
  gm_sb(d,36,101) + gm_sb(d,37,95) + gm_sb(d,38,99) + gm_sb(d,39,111) + gm_sb(d,40,110) + gm_sb(d,41,116) + gm_sb(d,42,114) + gm_sb(d,43,97) + gm_sb(d,44,99) + gm_sb(d,45,116) + gm_sb(d,46,46) + gm_sb(d,47,103) +
  gm_sb(d,48,115) + gm_sb(d,49,0) in
  49 + (_s & 0);
effect(mmap) fn gm_ev_w_main_sfx(d:int) -> int =
  let _s =
  gm_sb(d,0,47) + gm_sb(d,1,109) + gm_sb(d,2,97) + gm_sb(d,3,105) + gm_sb(d,4,110) + gm_sb(d,5,46) + gm_sb(d,6,103) + gm_sb(d,7,115) + gm_sb(d,8,0) in
  8 + (_s & 0);
effect(mmap) fn gm_ev_w_dot(d:int) -> int =
  let _s =
  gm_sb(d,0,46) + gm_sb(d,1,0) in
  1 + (_s & 0);
effect(mmap) fn gm_ev_w_cls_def(d:int) -> int =
  let _s =
  gm_sb(d,0,50) + gm_sb(d,1,0) in
  1 + (_s & 0);
effect(mmap) fn gm_ev_w_pgen_def(d:int) -> int =
  let _s =
  gm_sb(d,0,48) + gm_sb(d,1,0) in
  1 + (_s & 0);
effect(mmap) fn gm_ev_w_scl_def(d:int) -> int =
  let _s =
  gm_sb(d,0,49) + gm_sb(d,1,50) + gm_sb(d,2,0) in
  2 + (_s & 0);
effect(mmap) fn gm_ev_w_geo_def(d:int) -> int =
  let _s =
  gm_sb(d,0,56) + gm_sb(d,1,49) + gm_sb(d,2,57) + gm_sb(d,3,50) + gm_sb(d,4,44) + gm_sb(d,5,48) + gm_sb(d,6,44) + gm_sb(d,7,48) + gm_sb(d,8,0) in
  8 + (_s & 0);
effect(mmap) fn gm_ev_w_req_def(d:int) -> int =
  let _s =
  gm_sb(d,0,101) + gm_sb(d,1,118) + gm_sb(d,2,111) + gm_sb(d,3,108) + gm_sb(d,4,118) + gm_sb(d,5,101) + gm_sb(d,6,45) + gm_sb(d,7,99) + gm_sb(d,8,45) + gm_sb(d,9,103) + gm_sb(d,10,45) + gm_sb(d,11,0) in
  11 + (_s & 0);
effect(mmap) fn gm_ev_w_tmp_pfx(d:int) -> int =
  let _s =
  gm_sb(d,0,47) + gm_sb(d,1,116) + gm_sb(d,2,109) + gm_sb(d,3,112) + gm_sb(d,4,47) + gm_sb(d,5,103) + gm_sb(d,6,115) + gm_sb(d,7,45) + gm_sb(d,8,101) + gm_sb(d,9,118) + gm_sb(d,10,111) + gm_sb(d,11,108) +
  gm_sb(d,12,118) + gm_sb(d,13,101) + gm_sb(d,14,45) + gm_sb(d,15,0) in
  15 + (_s & 0);
effect(mmap) fn gm_ev_w_f_det(d:int) -> int =
  let _s =
  gm_sb(d,0,45) + gm_sb(d,1,45) + gm_sb(d,2,100) + gm_sb(d,3,101) + gm_sb(d,4,116) + gm_sb(d,5,45) + gm_sb(d,6,99) + gm_sb(d,7,111) + gm_sb(d,8,109) + gm_sb(d,9,112) + gm_sb(d,10,105) + gm_sb(d,11,108) +
  gm_sb(d,12,101) + gm_sb(d,13,0) in
  13 + (_s & 0);
effect(mmap) fn gm_ev_w_f_noiso(d:int) -> int =
  let _s =
  gm_sb(d,0,45) + gm_sb(d,1,45) + gm_sb(d,2,110) + gm_sb(d,3,111) + gm_sb(d,4,45) + gm_sb(d,5,105) + gm_sb(d,6,115) + gm_sb(d,7,111) + gm_sb(d,8,108) + gm_sb(d,9,97) + gm_sb(d,10,116) + gm_sb(d,11,101) +
  gm_sb(d,12,0) in
  12 + (_s & 0);
effect(mmap) fn gm_ev_w_f_reg(d:int) -> int =
  let _s =
  gm_sb(d,0,45) + gm_sb(d,1,45) + gm_sb(d,2,114) + gm_sb(d,3,101) + gm_sb(d,4,103) + gm_sb(d,5,105) + gm_sb(d,6,111) + gm_sb(d,7,110) + gm_sb(d,8,115) + gm_sb(d,9,0) in
  9 + (_s & 0);
effect(mmap) fn gm_ev_w_f_scl(d:int) -> int =
  let _s =
  gm_sb(d,0,45) + gm_sb(d,1,45) + gm_sb(d,2,115) + gm_sb(d,3,99) + gm_sb(d,4,97) + gm_sb(d,5,108) + gm_sb(d,6,97) + gm_sb(d,7,114) + gm_sb(d,8,115) + gm_sb(d,9,0) in
  9 + (_s & 0);
effect(mmap) fn gm_ev_w_f_geo(d:int) -> int =
  let _s =
  gm_sb(d,0,45) + gm_sb(d,1,45) + gm_sb(d,2,103) + gm_sb(d,3,101) + gm_sb(d,4,111) + gm_sb(d,5,0) in
  5 + (_s & 0);
effect(mmap) fn gm_ev_w_f_regres(d:int) -> int =
  let _s =
  gm_sb(d,0,45) + gm_sb(d,1,45) + gm_sb(d,2,114) + gm_sb(d,3,101) + gm_sb(d,4,103) + gm_sb(d,5,105) + gm_sb(d,6,111) + gm_sb(d,7,110) + gm_sb(d,8,45) + gm_sb(d,9,114) + gm_sb(d,10,101) + gm_sb(d,11,115) +
  gm_sb(d,12,117) + gm_sb(d,13,108) + gm_sb(d,14,116) + gm_sb(d,15,0) in
  15 + (_s & 0);
effect(mmap) fn gm_ev_w_f_ord(d:int) -> int =
  let _s =
  gm_sb(d,0,45) + gm_sb(d,1,45) + gm_sb(d,2,111) + gm_sb(d,3,114) + gm_sb(d,4,100) + gm_sb(d,5,105) + gm_sb(d,6,110) + gm_sb(d,7,97) + gm_sb(d,8,108) + gm_sb(d,9,0) in
  9 + (_s & 0);
effect(mmap) fn gm_ev_w_f_m1(d:int) -> int =
  let _s =
  gm_sb(d,0,45) + gm_sb(d,1,49) + gm_sb(d,2,0) in
  2 + (_s & 0);
effect(mmap) fn gm_ev_w_f_0(d:int) -> int =
  let _s =
  gm_sb(d,0,48) + gm_sb(d,1,0) in
  1 + (_s & 0);
effect(mmap) fn gm_ev_w_f_1(d:int) -> int =
  let _s =
  gm_sb(d,0,49) + gm_sb(d,1,0) in
  1 + (_s & 0);
effect(mmap) fn gm_ev_w_f_12(d:int) -> int =
  let _s =
  gm_sb(d,0,49) + gm_sb(d,1,50) + gm_sb(d,2,0) in
  2 + (_s & 0);
effect(mmap) fn gm_ev_w_f_sclres(d:int) -> int =
  let _s =
  gm_sb(d,0,45) + gm_sb(d,1,45) + gm_sb(d,2,115) + gm_sb(d,3,99) + gm_sb(d,4,97) + gm_sb(d,5,108) + gm_sb(d,6,97) + gm_sb(d,7,114) + gm_sb(d,8,45) + gm_sb(d,9,114) + gm_sb(d,10,101) + gm_sb(d,11,115) +
  gm_sb(d,12,117) + gm_sb(d,13,108) + gm_sb(d,14,116) + gm_sb(d,15,0) in
  15 + (_s & 0);
effect(mmap) fn gm_ev_w_f_cli(d:int) -> int =
  let _s =
  gm_sb(d,0,45) + gm_sb(d,1,45) + gm_sb(d,2,99) + gm_sb(d,3,108) + gm_sb(d,4,105) + gm_sb(d,5,0) in
  5 + (_s & 0);
effect(mmap) fn gm_ev_w_f_st(d:int) -> int =
  let _s =
  gm_sb(d,0,45) + gm_sb(d,1,45) + gm_sb(d,2,115) + gm_sb(d,3,101) + gm_sb(d,4,108) + gm_sb(d,5,102) + gm_sb(d,6,116) + gm_sb(d,7,101) + gm_sb(d,8,115) + gm_sb(d,9,116) + gm_sb(d,10,0) in
  10 + (_s & 0);
effect(mmap) fn gm_ev_w_f_sha(d:int) -> int =
  let _s =
  gm_sb(d,0,45) + gm_sb(d,1,45) + gm_sb(d,2,115) + gm_sb(d,3,104) + gm_sb(d,4,97) + gm_sb(d,5,50) + gm_sb(d,6,53) + gm_sb(d,7,54) + gm_sb(d,8,0) in
  8 + (_s & 0);
effect(mmap) fn gm_ev_w_f_act(d:int) -> int =
  let _s =
  gm_sb(d,0,97) + gm_sb(d,1,99) + gm_sb(d,2,116) + gm_sb(d,3,105) + gm_sb(d,4,118) + gm_sb(d,5,97) + gm_sb(d,6,116) + gm_sb(d,7,101) + gm_sb(d,8,0) in
  8 + (_s & 0);
effect(mmap) fn gm_ev_w_f_casdir(d:int) -> int =
  let _s =
  gm_sb(d,0,45) + gm_sb(d,1,45) + gm_sb(d,2,99) + gm_sb(d,3,97) + gm_sb(d,4,115) + gm_sb(d,5,45) + gm_sb(d,6,100) + gm_sb(d,7,105) + gm_sb(d,8,114) + gm_sb(d,9,0) in
  9 + (_s & 0);
effect(mmap) fn gm_ev_w_f_vr(d:int) -> int =
  let _s =
  gm_sb(d,0,118) + gm_sb(d,1,101) + gm_sb(d,2,114) + gm_sb(d,3,105) + gm_sb(d,4,102) + gm_sb(d,5,121) + gm_sb(d,6,45) + gm_sb(d,7,114) + gm_sb(d,8,101) + gm_sb(d,9,99) + gm_sb(d,10,101) + gm_sb(d,11,105) +
  gm_sb(d,12,112) + gm_sb(d,13,116) + gm_sb(d,14,115) + gm_sb(d,15,0) in
  15 + (_s & 0);
effect(mmap) fn gm_ev_w_f_rb(d:int) -> int =
  let _s =
  gm_sb(d,0,114) + gm_sb(d,1,111) + gm_sb(d,2,108) + gm_sb(d,3,108) + gm_sb(d,4,98) + gm_sb(d,5,97) + gm_sb(d,6,99) + gm_sb(d,7,107) + gm_sb(d,8,0) in
  8 + (_s & 0);
effect(mmap) fn gm_ev_w_n_app(d:int) -> int =
  let _s =
  gm_sb(d,0,47) + gm_sb(d,1,97) + gm_sb(d,2,112) + gm_sb(d,3,112) + gm_sb(d,4,46) + gm_sb(d,5,101) + gm_sb(d,6,108) + gm_sb(d,7,102) + gm_sb(d,8,0) in
  8 + (_s & 0);
effect(mmap) fn gm_ev_w_n_bld(d:int) -> int =
  let _s =
  gm_sb(d,0,47) + gm_sb(d,1,98) + gm_sb(d,2,108) + gm_sb(d,3,100) + gm_sb(d,4,46) + gm_sb(d,5,106) + gm_sb(d,6,115) + gm_sb(d,7,111) + gm_sb(d,8,110) + gm_sb(d,9,0) in
  9 + (_s & 0);
effect(mmap) fn gm_ev_w_n_rin(d:int) -> int =
  let _s =
  gm_sb(d,0,47) + gm_sb(d,1,114) + gm_sb(d,2,101) + gm_sb(d,3,103) + gm_sb(d,4,105) + gm_sb(d,5,111) + gm_sb(d,6,110) + gm_sb(d,7,46) + gm_sb(d,8,105) + gm_sb(d,9,110) + gm_sb(d,10,0) in
  10 + (_s & 0);
effect(mmap) fn gm_ev_w_n_rout(d:int) -> int =
  let _s =
  gm_sb(d,0,47) + gm_sb(d,1,114) + gm_sb(d,2,101) + gm_sb(d,3,103) + gm_sb(d,4,105) + gm_sb(d,5,111) + gm_sb(d,6,110) + gm_sb(d,7,46) + gm_sb(d,8,111) + gm_sb(d,9,117) + gm_sb(d,10,116) + gm_sb(d,11,0) in
  11 + (_s & 0);
effect(mmap) fn gm_ev_w_n_ein(d:int) -> int =
  let _s =
  gm_sb(d,0,47) + gm_sb(d,1,101) + gm_sb(d,2,120) + gm_sb(d,3,46) + gm_sb(d,4,105) + gm_sb(d,5,110) + gm_sb(d,6,0) in
  6 + (_s & 0);
effect(mmap) fn gm_ev_w_n_eout(d:int) -> int =
  let _s =
  gm_sb(d,0,47) + gm_sb(d,1,101) + gm_sb(d,2,120) + gm_sb(d,3,46) + gm_sb(d,4,111) + gm_sb(d,5,117) + gm_sb(d,6,116) + gm_sb(d,7,0) in
  7 + (_s & 0);
effect(mmap) fn gm_ev_w_n_ctelf(d:int) -> int =
  let _s =
  gm_sb(d,0,47) + gm_sb(d,1,103) + gm_sb(d,2,115) + gm_sb(d,3,95) + gm_sb(d,4,101) + gm_sb(d,5,118) + gm_sb(d,6,111) + gm_sb(d,7,108) + gm_sb(d,8,118) + gm_sb(d,9,101) + gm_sb(d,10,95) + gm_sb(d,11,99) +
  gm_sb(d,12,111) + gm_sb(d,13,110) + gm_sb(d,14,116) + gm_sb(d,15,114) + gm_sb(d,16,97) + gm_sb(d,17,99) + gm_sb(d,18,116) + gm_sb(d,19,46) + gm_sb(d,20,101) + gm_sb(d,21,108) + gm_sb(d,22,102) + gm_sb(d,23,0) in
  23 + (_s & 0);
effect(mmap) fn gm_ev_w_n_ctbld(d:int) -> int =
  let _s =
  gm_sb(d,0,47) + gm_sb(d,1,99) + gm_sb(d,2,116) + gm_sb(d,3,98) + gm_sb(d,4,108) + gm_sb(d,5,100) + gm_sb(d,6,46) + gm_sb(d,7,106) + gm_sb(d,8,115) + gm_sb(d,9,111) + gm_sb(d,10,110) + gm_sb(d,11,0) in
  11 + (_s & 0);
effect(mmap) fn gm_ev_w_n_cin(d:int) -> int =
  let _s =
  gm_sb(d,0,47) + gm_sb(d,1,99) + gm_sb(d,2,116) + gm_sb(d,3,46) + gm_sb(d,4,105) + gm_sb(d,5,110) + gm_sb(d,6,0) in
  6 + (_s & 0);
effect(mmap) fn gm_ev_w_n_cout(d:int) -> int =
  let _s =
  gm_sb(d,0,47) + gm_sb(d,1,99) + gm_sb(d,2,116) + gm_sb(d,3,46) + gm_sb(d,4,111) + gm_sb(d,5,117) + gm_sb(d,6,116) + gm_sb(d,7,0) in
  7 + (_s & 0);
effect(mmap) fn gm_ev_w_n_asha(d:int) -> int =
  let _s =
  gm_sb(d,0,47) + gm_sb(d,1,97) + gm_sb(d,2,114) + gm_sb(d,3,116) + gm_sb(d,4,46) + gm_sb(d,5,115) + gm_sb(d,6,104) + gm_sb(d,7,97) + gm_sb(d,8,0) in
  8 + (_s & 0);
effect(mmap) fn gm_ev_w_n_esha(d:int) -> int =
  let _s =
  gm_sb(d,0,47) + gm_sb(d,1,101) + gm_sb(d,2,118) + gm_sb(d,3,100) + gm_sb(d,4,46) + gm_sb(d,5,115) + gm_sb(d,6,104) + gm_sb(d,7,97) + gm_sb(d,8,0) in
  8 + (_s & 0);
effect(mmap) fn gm_ev_is_root(p:int) -> int = (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==114 && gm_ub(p,3)==111 && gm_ub(p,4)==111 && gm_ub(p,5)==116 && gm_ub(p,6)==0) ? 1 : 0;
effect(mmap) fn gm_ev_is_rollback(p:int) -> int = (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==114 && gm_ub(p,3)==111 && gm_ub(p,4)==108 && gm_ub(p,5)==108 && gm_ub(p,6)==98 && gm_ub(p,7)==97 && gm_ub(p,8)==99 && gm_ub(p,9)==107 && gm_ub(p,10)==0) ? 1 : 0;
effect(mmap) fn gm_ev_is_class(p:int) -> int = (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==99 && gm_ub(p,3)==108 && gm_ub(p,4)==97 && gm_ub(p,5)==115 && gm_ub(p,6)==115 && gm_ub(p,7)==0) ? 1 : 0;
effect(mmap) fn gm_ev_is_consumer(p:int) -> int = (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==99 && gm_ub(p,3)==111 && gm_ub(p,4)==110 && gm_ub(p,5)==115 && gm_ub(p,6)==117 && gm_ub(p,7)==109 && gm_ub(p,8)==101 && gm_ub(p,9)==114 && gm_ub(p,10)==0) ? 1 : 0;
effect(mmap) fn gm_ev_is_casdir(p:int) -> int = (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==99 && gm_ub(p,3)==97 && gm_ub(p,4)==115 && gm_ub(p,5)==45 && gm_ub(p,6)==100 && gm_ub(p,7)==105 && gm_ub(p,8)==114 && gm_ub(p,9)==0) ? 1 : 0;
effect(mmap) fn gm_ev_is_reqid(p:int) -> int = (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==114 && gm_ub(p,3)==101 && gm_ub(p,4)==113 && gm_ub(p,5)==117 && gm_ub(p,6)==101 && gm_ub(p,7)==115 && gm_ub(p,8)==116 && gm_ub(p,9)==45 && gm_ub(p,10)==105 && gm_ub(p,11)==100 && gm_ub(p,12)==0) ? 1 : 0;
effect(mmap) fn gm_ev_is_prevgen(p:int) -> int = (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==112 && gm_ub(p,3)==114 && gm_ub(p,4)==101 && gm_ub(p,5)==118 && gm_ub(p,6)==45 && gm_ub(p,7)==103 && gm_ub(p,8)==101 && gm_ub(p,9)==110 && gm_ub(p,10)==0) ? 1 : 0;
effect(mmap) fn gm_ev_is_scalars(p:int) -> int = (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==115 && gm_ub(p,3)==99 && gm_ub(p,4)==97 && gm_ub(p,5)==108 && gm_ub(p,6)==97 && gm_ub(p,7)==114 && gm_ub(p,8)==115 && gm_ub(p,9)==0) ? 1 : 0;
effect(mmap) fn gm_ev_is_noscl(p:int) -> int = (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==110 && gm_ub(p,3)==111 && gm_ub(p,4)==45 && gm_ub(p,5)==115 && gm_ub(p,6)==99 && gm_ub(p,7)==97 && gm_ub(p,8)==108 && gm_ub(p,9)==97 && gm_ub(p,10)==114 && gm_ub(p,11)==45 && gm_ub(p,12)==114 && gm_ub(p,13)==101 && gm_ub(p,14)==115 && gm_ub(p,15)==117 && gm_ub(p,16)==108 && gm_ub(p,17)==116 && gm_ub(p,18)==0) ? 1 : 0;
effect(mmap) fn gm_ev_is_examst(p:int) -> int = (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==101 && gm_ub(p,3)==120 && gm_ub(p,4)==97 && gm_ub(p,5)==109 && gm_ub(p,6)==45 && gm_ub(p,7)==115 && gm_ub(p,8)==101 && gm_ub(p,9)==108 && gm_ub(p,10)==102 && gm_ub(p,11)==116 && gm_ub(p,12)==101 && gm_ub(p,13)==115 && gm_ub(p,14)==116 && gm_ub(p,15)==0) ? 1 : 0;
effect(mmap) fn gm_ev_is_regres(p:int) -> int = (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==114 && gm_ub(p,3)==101 && gm_ub(p,4)==103 && gm_ub(p,5)==105 && gm_ub(p,6)==111 && gm_ub(p,7)==110 && gm_ub(p,8)==45 && gm_ub(p,9)==114 && gm_ub(p,10)==101 && gm_ub(p,11)==115 && gm_ub(p,12)==117 && gm_ub(p,13)==108 && gm_ub(p,14)==116 && gm_ub(p,15)==0) ? 1 : 0;
effect(mmap) fn gm_ev_is_geo(p:int) -> int = (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==103 && gm_ub(p,3)==101 && gm_ub(p,4)==111 && gm_ub(p,5)==0) ? 1 : 0;

effect(mmap) fn gm_ev_join(ctx:int, dst:int, p1:int, p2:int) -> int =
  let l1 = gm_cstr_len(p1) in
  let l2 = gm_cstr_len(p2) in
  let c1 = gm_copy_bytes(ctx, dst, 0, p1, l1) in
  let c2 = gm_copy_bytes(ctx, dst, l1 + (c1 & 0), p2, l2) in
  let z = gm_sb(dst, l1 + l2 + (c2 & 0), 0) in
  l1 + l2 + (z & 0);

effect(mmap) fn gm_ev_join_c(ctx:int, dst:int, p1:int, p2:int) -> int =
  let l1 = gm_cstr_len(p1) in
  let l2 = gm_cstr_len(p2) in
  let c1 = gm_copy_bytes(ctx, dst, 0, p1, l1) in
  let s0 = gm_sb(dst, l1 + (c1 & 0), 47) in
  let c2 = gm_copy_bytes(ctx, dst, l1 + 1 + (s0 & 0), p2, l2) in
  let z = gm_sb(dst, l1 + 1 + l2 + (c2 & 0), 0) in
  l1 + 1 + l2 + (z & 0);

effect(mmap) fn gm_ev_pdec_step(acc:int, i:int, ctx:int) -> int =
  gm_get_u64_le(ctx, 8) == 1 ? acc : (
    let c = gm_ub(gm_get_u64_le(ctx, 0), i) in
    (c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) : (acc + (gm_put_u64_le(ctx, 8, 1) & 0))
  );

effect(mmap) fn gm_ev_pdec(ctx:int, p:int) -> int =
  iterate(gm_ev_pdec_step, 20, 0 + ((gm_put_u64_le(ctx, 0, p) + gm_put_u64_le(ctx, 8, 0)) & 0), ctx);

effect(mmap) fn gm_ev_get_u32_s(b:int, o:int) -> int =
  let v = gm_get_u32_le(b, o) in
  v >= 2147483648 ? (v - 4294967296) : v;

effect(mmap) fn gm_ev_zero_step(acc:int, i:int, buf:int) -> int = acc + (gm_sb(buf, i, 0) & 0);
effect(mmap) fn gm_ev_zero(buf:int, n:int) -> int = iterate(gm_ev_zero_step, n, 0, buf);

effect(mmap) fn gm_ev_find_det_step(acc:int, i:int, ctx:int) -> int =
  acc == 1 ? 1 : (
    let b = gm_get_u64_le(ctx, 0) in
    let n = gm_get_u64_le(ctx, 8) in
    (i + 7 <= n && gm_ub(b,i)==34 && gm_ub(b,i+1)==100 && gm_ub(b,i+2)==101 && gm_ub(b,i+3)==116 && gm_ub(b,i+4)==34 && gm_ub(b,i+5)==58 && gm_ub(b,i+6)==49) ? 1 : 0
  );

effect(mmap) fn gm_ev_find_zl_step(acc:int, i:int, ctx:int) -> int =
  acc == 1 ? 1 : (
    let b = gm_get_u64_le(ctx, 0) in
    let n = gm_get_u64_le(ctx, 8) in
    (i + 13 <= n && gm_ub(b,i)==34 && gm_ub(b,i+1)==122 && gm_ub(b,i+2)==101 && gm_ub(b,i+3)==114 && gm_ub(b,i+4)==111 && gm_ub(b,i+5)==95 && gm_ub(b,i+6)==108 && gm_ub(b,i+7)==105 && gm_ub(b,i+8)==98 && gm_ub(b,i+9)==99 && gm_ub(b,i+10)==34 && gm_ub(b,i+11)==58 && gm_ub(b,i+12)==49) ? 1 : 0
  );

effect(mmap) fn gm_ev_bld_ok(ctx:int, buf:int, n:int) -> int =
  let lim = n > 2048 ? 2048 : n in
  let u = gm_put_u64_le(ctx, 0, buf) + gm_put_u64_le(ctx, 8, n) in
  (iterate(gm_ev_find_det_step, lim, 0 + (u & 0), ctx) == 1 && iterate(gm_ev_find_zl_step, lim, 0, ctx) == 1) ? 1 : 0;

effect(mmap, fs_rw, read, close) fn gm_ev_read_file(path:int, buf:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? (0 - 1) : (let n = sys_read(fd, buf, cap) in let c = sys_close(fd) in n + (c & 0));

effect(mmap, fs_rw, write, close) fn gm_ev_write_file(path:int, buf:int, len:int, mode:int) -> int =
  let fd = sys_openat(0 - 100, path, 577, mode) in
  fd < 0 ? (0 - 1) : (let n = sys_write(fd, buf, len) in let c = sys_close(fd) in n + (c & 0));

effect(mmap, fs_rw, mkdirat) fn gm_ev_mkdir_step(acc:int, i:int, ctx:int) -> int =
  let p = gm_get_u64_le(ctx, 0) in
  let len = gm_get_u64_le(ctx, 8) in
  (i > 0 && i < len && gm_ub(p, i) == 47) ? (
    let z = gm_sb(p, i, 0) in
    let m = sys_mkdirat(0 - 100, p + (z & 0), 493) in
    acc + (gm_sb(p, i, 47 + (m & 0)) & 0)
  ) : acc;

effect(mmap, fs_rw, mkdirat) fn gm_ev_mkdir_p(ctx:int, path:int) -> int =
  let len = gm_cstr_len(path) in
  let u = gm_put_u64_le(ctx, 0, path) + gm_put_u64_le(ctx, 8, len) in
  let s = iterate(gm_ev_mkdir_step, len, 0 + (u & 0), ctx) in
  sys_mkdirat(0 - 100, path + (s & 0), 493) & 0;

effect(mmap, fs_rw, read, write, close) fn gm_ev_copy_step(acc:int, _i:int, ctx:int) -> int =
  acc == 1 ? 1 : (
    let n = sys_read(gm_get_u64_le(ctx, 0), gm_get_u64_le(ctx, 16), 16384) in
    n <= 0 ? 1 : (sys_write(gm_get_u64_le(ctx, 8), gm_get_u64_le(ctx, 16), n) < 0 ? 1 : 0)
  );

effect(mmap, fs_rw, read, write, close) fn gm_ev_copy_file(ctx:int, src:int, dst:int, buf:int) -> int =
  let ifd = sys_openat(0 - 100, src, 0, 0) in
  ifd < 0 ? 1 : (
    let ofd = sys_openat(0 - 100, dst, 577, 493) in
    ofd < 0 ? (1 + (sys_close(ifd) & 0)) : (
      let s = iterate(gm_ev_copy_step, 1024, 0 + ((gm_put_u64_le(ctx, 0, ifd) + gm_put_u64_le(ctx, 8, ofd) + gm_put_u64_le(ctx, 16, buf)) & 0), ctx) in
      (sys_close(ifd + (s & 0)) + sys_close(ofd) + sys_chmod(dst, 493)) & 0
    )
  );

effect(mmap, fs_rw, write, close) fn gm_ev_wreg_step(rem:int, _i:int, ctx:int) -> int =
  rem <= 0 ? 0 : (
    let ch = rem > 4096 ? 4096 : rem in
    sys_write(gm_get_u64_le(ctx, 0), gm_get_u64_le(ctx, 8), ch) <= 0 ? 0 : (rem - ch)
  );

effect(mmap, fs_rw, write, close) fn gm_ev_write_region_in(ctx:int, path:int, nw:int, zbuf:int) -> int =
  let fd = sys_openat(0 - 100, path, 577, 384) in
  fd < 0 ? 1 : (
    let w0 = sys_write(fd, zbuf + ((gm_ev_zero(zbuf, 4096) + gm_put_u64_le(zbuf, 0, nw)) & 0), 8) in
    let u = gm_put_u64_le(zbuf, 0, 0) + gm_put_u64_le(ctx, 0, fd) + gm_put_u64_le(ctx, 8, zbuf) in
    let rem = iterate(gm_ev_wreg_step, 256, nw * 4 + ((w0 + u) & 0), ctx) in
    (rem == 0 ? 0 : 1) + (sys_close(fd) & 0)
  );

effect(mmap, fs_rw) fn gm_ev_rm_one(ctx:int, p_tmp:int, p_sub:int, len:int) -> int =
  let u = gm_ev_join(ctx, p_sub + 128, p_tmp, p_sub + (len & 0)) in
  sys_unlinkat(0 - 100, p_sub + 128 + (u & 0), 0) & 0;

effect(mmap, fs_rw) fn gm_ev_rm_tmp(ctx:int, p_tmp:int, p_sub:int) -> int =
  let d =
    gm_ev_rm_one(ctx, p_tmp, p_sub, gm_ev_w_n_app(p_sub)) +
    gm_ev_rm_one(ctx, p_tmp, p_sub, gm_ev_w_n_bld(p_sub)) +
    gm_ev_rm_one(ctx, p_tmp, p_sub, gm_ev_w_n_rin(p_sub)) +
    gm_ev_rm_one(ctx, p_tmp, p_sub, gm_ev_w_n_rout(p_sub)) +
    gm_ev_rm_one(ctx, p_tmp, p_sub, gm_ev_w_n_ein(p_sub)) +
    gm_ev_rm_one(ctx, p_tmp, p_sub, gm_ev_w_n_eout(p_sub)) +
    gm_ev_rm_one(ctx, p_tmp, p_sub, gm_ev_w_n_ctelf(p_sub)) +
    gm_ev_rm_one(ctx, p_tmp, p_sub, gm_ev_w_n_ctbld(p_sub)) +
    gm_ev_rm_one(ctx, p_tmp, p_sub, gm_ev_w_n_cin(p_sub)) +
    gm_ev_rm_one(ctx, p_tmp, p_sub, gm_ev_w_n_cout(p_sub)) +
    gm_ev_rm_one(ctx, p_tmp, p_sub, gm_ev_w_n_asha(p_sub)) +
    gm_ev_rm_one(ctx, p_tmp, p_sub, gm_ev_w_n_esha(p_sub)) in
  sys_unlinkat(0 - 100, p_tmp + (d & 0), 512) & 0;

effect(mmap) fn gm_ev_init_consts(mem:int) -> int =
  let _w =
    gm_ev_w_dot(mem+512) + gm_ev_w_cls_def(mem+528) + gm_ev_w_pgen_def(mem+544) + gm_ev_w_scl_def(mem+560) +
    gm_ev_w_geo_def(mem+576) + gm_ev_w_req_def(mem+608) + gm_ev_w_f_det(mem+640) + gm_ev_w_f_noiso(mem+664) +
    gm_ev_w_f_reg(mem+688) + gm_ev_w_f_scl(mem+704) + gm_ev_w_f_geo(mem+720) + gm_ev_w_f_regres(mem+736) +
    gm_ev_w_f_ord(mem+760) + gm_ev_w_f_m1(mem+776) + gm_ev_w_f_0(mem+784) + gm_ev_w_f_1(mem+792) +
    gm_ev_w_f_12(mem+800) + gm_ev_w_f_sclres(mem+808) + gm_ev_w_f_cli(mem+832) + gm_ev_w_f_st(mem+848) +
    gm_ev_w_f_sha(mem+864) + gm_ev_w_f_act(mem+880) + gm_ev_w_f_casdir(mem+896) + gm_ev_w_f_vr(mem+912) +
    gm_ev_w_f_rb(mem+936) in
  _w & 0;

effect(mmap) fn gm_ev_init_paths(mem:int, root_ptr:int) -> int =
  let ctx = mem in
  let p_tmp = mem + 4608 in
  let p_sfx = mem + 13056 in
  let p =
    gm_ev_join(ctx, mem+5120, p_tmp, p_sfx + (gm_ev_w_n_app(p_sfx) & 0)) +
    gm_ev_join(ctx, mem+5632, p_tmp, p_sfx + (gm_ev_w_n_bld(p_sfx) & 0)) +
    gm_ev_join(ctx, mem+6144, p_tmp, p_sfx + (gm_ev_w_n_rin(p_sfx) & 0)) +
    gm_ev_join(ctx, mem+6656, p_tmp, p_sfx + (gm_ev_w_n_rout(p_sfx) & 0)) +
    gm_ev_join(ctx, mem+7168, p_tmp, p_sfx + (gm_ev_w_n_ein(p_sfx) & 0)) +
    gm_ev_join(ctx, mem+7680, p_tmp, p_sfx + (gm_ev_w_n_eout(p_sfx) & 0)) +
    gm_ev_join(ctx, mem+8704, p_tmp, p_sfx + (gm_ev_w_n_ctelf(p_sfx) & 0)) +
    gm_ev_join(ctx, mem+9216, p_tmp, p_sfx + (gm_ev_w_n_ctbld(p_sfx) & 0)) +
    gm_ev_join(ctx, mem+9728, p_tmp, p_sfx + (gm_ev_w_n_cin(p_sfx) & 0)) +
    gm_ev_join(ctx, mem+10240, p_tmp, p_sfx + (gm_ev_w_n_cout(p_sfx) & 0)) +
    gm_ev_join(ctx, mem+10752, p_tmp, p_sfx + (gm_ev_w_n_asha(p_sfx) & 0)) +
    gm_ev_join(ctx, mem+11264, p_tmp, p_sfx + (gm_ev_w_n_esha(p_sfx) & 0)) +
    gm_ev_join(ctx, mem+8192, root_ptr, p_sfx + (gm_ev_w_ct_sfx(p_sfx) & 0)) in
  p & 0;

effect(mmap) fn gm_ev_parse_step(acc:int, _i:int, st:int) -> int =
  let idx = gm_get_u64_le(st, 0) in
  let argc = gm_get_u64_le(st, 8) in
  let mem = gm_get_u64_le(st, 136) in
  (gm_get_u64_le(st, 16) != 0 || idx >= argc) ? acc : (
    let a = gm_arg(mem, idx) in
    gm_ev_is_root(a) == 1 ? (idx+1>=argc ? acc+(gm_put_u64_le(st,16,2)+gm_put_u64_le(st,24,a)&0) : acc+(gm_put_u64_le(st,48,gm_arg(mem, idx+1))+gm_put_u64_le(st,0,idx+2)&0)) :
    gm_ev_is_rollback(a) == 1 ? (idx+1>=argc ? acc+(gm_put_u64_le(st,16,1)&0) : acc+(gm_put_u64_le(st,32,1)+gm_put_u64_le(st,64,gm_arg(mem, idx+1))+gm_put_u64_le(st,0,idx+2)&0)) :
    gm_ev_is_class(a) == 1 ? (idx+1>=argc ? acc+(gm_put_u64_le(st,16,2)+gm_put_u64_le(st,24,a)&0) : acc+(gm_put_u64_le(st,56,gm_arg(mem, idx+1))+gm_put_u64_le(st,0,idx+2)&0)) :
    gm_ev_is_consumer(a) == 1 ? (idx+1>=argc ? acc+(gm_put_u64_le(st,16,2)+gm_put_u64_le(st,24,a)&0) : acc+(gm_put_u64_le(st,64,gm_arg(mem, idx+1))+gm_put_u64_le(st,0,idx+2)&0)) :
    gm_ev_is_casdir(a) == 1 ? (idx+1>=argc ? acc+(gm_put_u64_le(st,16,2)+gm_put_u64_le(st,24,a)&0) : acc+(gm_put_u64_le(st,72,gm_arg(mem, idx+1))+gm_put_u64_le(st,0,idx+2)&0)) :
    gm_ev_is_reqid(a) == 1 ? (idx+1>=argc ? acc+(gm_put_u64_le(st,16,2)+gm_put_u64_le(st,24,a)&0) : acc+(gm_put_u64_le(st,80,gm_arg(mem, idx+1))+gm_put_u64_le(st,0,idx+2)&0)) :
    gm_ev_is_prevgen(a) == 1 ? (idx+1>=argc ? acc+(gm_put_u64_le(st,16,2)+gm_put_u64_le(st,24,a)&0) : acc+(gm_put_u64_le(st,88,gm_arg(mem, idx+1))+gm_put_u64_le(st,0,idx+2)&0)) :
    gm_ev_is_scalars(a) == 1 ? (idx+1>=argc ? acc+(gm_put_u64_le(st,16,2)+gm_put_u64_le(st,24,a)&0) : acc+(gm_put_u64_le(st,96,gm_arg(mem, idx+1))+gm_put_u64_le(st,0,idx+2)&0)) :
    gm_ev_is_noscl(a) == 1 ? acc+(gm_put_u64_le(st,104,0)+gm_put_u64_le(st,0,idx+1)&0) :
    gm_ev_is_examst(a) == 1 ? acc+(gm_put_u64_le(st,112,1)+gm_put_u64_le(st,0,idx+1)&0) :
    gm_ev_is_regres(a) == 1 ? acc+(gm_put_u64_le(st,120,1)+gm_put_u64_le(st,104,0)+gm_put_u64_le(st,0,idx+1)&0) :
    gm_ev_is_geo(a) == 1 ? (idx+1>=argc ? acc+(gm_put_u64_le(st,16,2)+gm_put_u64_le(st,24,a)&0) : acc+(gm_put_u64_le(st,128,gm_arg(mem, idx+1))+gm_put_u64_le(st,0,idx+2)&0)) :
    gm_ub(a,0)==45 ? acc+(gm_put_u64_le(st,16,2)+gm_put_u64_le(st,24,a)&0) :
    gm_get_u64_le(st,40)==0 ? acc+(gm_put_u64_le(st,40,a)+gm_put_u64_le(st,0,idx+1)&0) :
    acc+(gm_put_u64_le(st,16,2)+gm_put_u64_le(st,24,a)&0)
  );

effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group)
fn gm_ev_step_build(mem:int) -> int =
  let st = mem + 256 in
  let av = mem + 1024 in
  let reg_res = gm_get_u64_le(st, 120) in
  let scl_res = gm_get_u64_le(st, 104) in
  let _ab = reg_res == 1 ? (
    gm_put_u64_le(av,0,mem+2560) + gm_put_u64_le(av,8,mem+640) + gm_put_u64_le(av,16,mem+4096) +
    gm_put_u64_le(av,24,mem+5120) + gm_put_u64_le(av,32,mem+664) + gm_put_u64_le(av,40,mem+688) +
    gm_put_u64_le(av,48,mem+792) + gm_put_u64_le(av,56,mem+704) + gm_put_u64_le(av,64,mem+784) +
    gm_put_u64_le(av,72,mem+720) + gm_put_u64_le(av,80,gm_get_u64_le(st,128)) + gm_put_u64_le(av,88,mem+736) +
    gm_put_u64_le(av,96,0)
  ) : (scl_res == 1 ? (
    gm_put_u64_le(av,0,mem+2560) + gm_put_u64_le(av,8,mem+640) + gm_put_u64_le(av,16,mem+4096) +
    gm_put_u64_le(av,24,mem+5120) + gm_put_u64_le(av,32,mem+760) + gm_put_u64_le(av,40,mem+776) +
    gm_put_u64_le(av,48,mem+688) + gm_put_u64_le(av,56,mem+784) + gm_put_u64_le(av,64,mem+704) +
    gm_put_u64_le(av,72,gm_get_u64_le(st,96)) + gm_put_u64_le(av,80,mem+808) + gm_put_u64_le(av,88,0)
  ) : (
    gm_put_u64_le(av,0,mem+2560) + gm_put_u64_le(av,8,mem+640) + gm_put_u64_le(av,16,mem+4096) +
    gm_put_u64_le(av,24,mem+5120) + gm_put_u64_le(av,32,mem+832) + gm_put_u64_le(av,40,0)
  )) in
  let rc = gm_run_redir(mem+2560 + (_ab & 0), av, mem+2048, 0, mem+5632, mem+2176) in
  rc != 0 ? (
    let _w = sys_write(2, "GS_EVOLVE=FAIL stage=build src=", 31) + gm_err_nl(mem+4096) in
    1 + (_w & 0)
  ) : (
    let jn = gm_ev_read_file(mem+5632, mem+16384, 4096) in
    (jn > 0 && gm_ev_bld_ok(mem, mem+16384, jn) == 1) ? (sys_chmod(mem+5120, 493) & 0) : (
      let _w = sys_write(2, "GS_EVOLVE=FAIL stage=build reason=NON_DET_OR_LIBC out=", 54) +
               (jn > 0 ? sys_write(2, mem+16384, jn) : 0) + sys_write(2, "\n", 1) in
      1 + (_w & 0)
    )
  );

effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group)
fn gm_ev_step_exam(mem:int) -> int =
  let st = mem + 256 in
  let av = mem + 1024 in
  gm_get_u64_le(st, 120) == 1 ? (
    let nw = gm_ev_pdec(mem, gm_get_u64_le(st, 128)) in
    let wr = gm_ev_write_region_in(mem, mem+6144, nw, mem+32768) in
    let ae = gm_put_u64_le(av, 0, mem+5120) + gm_put_u64_le(av, 8, 0) in
    let rc = wr == 0 ? gm_run_redir(mem+5120 + (ae & 0), av, mem+2048, mem+6144, mem+6656, mem+2176) : 1 in
    rc != 0 ? (1 + (sys_write(2, "GS_EVOLVE=FAIL stage=exam reason=REGION_EXEC\n", 45) & 0)) : (
      let rn = gm_ev_read_file(mem+6656, mem+32768, 65536) in
      let ok = rn >= 31760 ? gm_ev_get_u32_s(mem+32768, 31744) : 0 in
      let ps = rn >= 31760 ? gm_ev_get_u32_s(mem+32768, 31748) : 0 in
      let tt = rn >= 31760 ? gm_ev_get_u32_s(mem+32768, 31752) : 0 in
      let fl = rn >= 31760 ? gm_ev_get_u32_s(mem+32768, 31756) : 1 in
      (ok==1 && ps==tt && tt>0 && fl==0) ? 0 : (1 + (sys_write(2, "GS_EVOLVE=FAIL stage=exam reason=REGION_HEADER\n", 47) & 0))
    )
  ) : gm_get_u64_le(st, 104) == 1 ? (
    let wi = gm_ev_write_file(mem+7168, mem+32768 + (gm_ev_zero(mem+32768, 96) & 0), 96, 384) in
    let ae = gm_put_u64_le(av, 0, mem+5120) + gm_put_u64_le(av, 8, 0) in
    let rc = wi == 96 ? gm_run_redir(mem+5120 + (ae & 0), av, mem+2048, mem+7168, mem+7680, mem+2176) : 1 in
    let sn = rc == 0 ? gm_ev_read_file(mem+7680, mem+32768, 16) : 0 in
    (rc == 0 && sn >= 8 && gm_get_u64_le(mem+32768, 0) == 0) ? 0 : (1 + (sys_write(2, "GS_EVOLVE=FAIL stage=exam reason=SCALAR_RC\n", 44) & 0))
  ) : gm_get_u64_le(st, 112) == 1 ? (
    let ae = gm_put_u64_le(av, 0, mem+5120) + gm_put_u64_le(av, 8, mem+848) + gm_put_u64_le(av, 16, 0) in
    gm_run_redir(mem+5120 + (ae & 0), av, mem+2048, 0, 0, mem+2176) == 0 ? 0 : (1 + (sys_write(2, "GS_EVOLVE=FAIL stage=exam reason=SELFTEST_RC\n", 46) & 0))
  ) : 0;

effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group)
fn gm_ev_step_contract_act(mem:int) -> int =
  let st = mem + 256 in
  let av = mem + 1024 in
  let ac =
    gm_put_u64_le(av,0,mem+2560) + gm_put_u64_le(av,8,mem+640) + gm_put_u64_le(av,16,mem+8192) +
    gm_put_u64_le(av,24,mem+8704) + gm_put_u64_le(av,32,mem+760) + gm_put_u64_le(av,40,mem+776) +
    gm_put_u64_le(av,48,mem+688) + gm_put_u64_le(av,56,mem+784) + gm_put_u64_le(av,64,mem+704) +
    gm_put_u64_le(av,72,mem+800) + gm_put_u64_le(av,80,mem+808) + gm_put_u64_le(av,88,0) in
  let rc_cb = gm_run_redir(mem+2560 + (ac & 0), av, mem+2048, 0, mem+9216, mem+2176) in
  rc_cb != 0 ? (1 + (sys_write(2, "GS_EVOLVE=FAIL stage=contract-build\n", 36) & 0)) : (
    let cm = sys_chmod(mem+8704, 493) in
    let cls_i = gm_ev_pdec(mem, gm_get_u64_le(st, 56) + (cm & 0)) in
    let prev_i = gm_ev_pdec(mem, gm_get_u64_le(st, 88)) in
    let next_i = prev_i + 1 in
    let ci =
      gm_put_u64_le(mem+32768,0,1) + gm_put_u64_le(mem+32768,8,cls_i) + gm_put_u64_le(mem+32768,16,1) +
      gm_put_u64_le(mem+32768,24,0) + gm_put_u64_le(mem+32768,32,0) + gm_put_u64_le(mem+32768,40,1) +
      gm_put_u64_le(mem+32768,48,1) + gm_put_u64_le(mem+32768,56,0) + gm_put_u64_le(mem+32768,64,prev_i) +
      gm_put_u64_le(mem+32768,72,next_i) + gm_put_u64_le(mem+32768,80,1) + gm_put_u64_le(mem+32768,88,0) in
    let wc = gm_ev_write_file(mem+9728, mem+32768 + (ci & 0), 96, 384) in
    let ax = gm_put_u64_le(av, 0, mem+8704) + gm_put_u64_le(av, 8, 0) in
    let rc_ce = wc == 96 ? gm_run_redir(mem+8704 + (ax & 0), av, mem+2048, mem+9728, mem+10240, mem+2176) : 1 in
    let cn = rc_ce == 0 ? gm_ev_read_file(mem+10240, mem+32768, 16) : 0 in
    (rc_ce != 0 || cn < 8 || gm_get_u64_le(mem+32768, 0) != 0) ? (1 + (sys_write(2, "GS_EVOLVE=FAIL stage=contract\n", 30) & 0)) : (
      let s1 = gm_run_redir(mem+2560 + ((gm_put_u64_le(av,0,mem+2560)+gm_put_u64_le(av,8,mem+864)+gm_put_u64_le(av,16,mem+5120)+gm_put_u64_le(av,24,0)) & 0), av, mem+2048, 0, mem+10752, mem+2176) in
      let s2 = gm_run_redir(mem+2560 + ((s1+gm_put_u64_le(av,0,mem+2560)+gm_put_u64_le(av,8,mem+864)+gm_put_u64_le(av,16,mem+8704)+gm_put_u64_le(av,24,0)) & 0), av, mem+2048, 0, mem+11264, mem+2176) in
      let an = gm_ev_read_file(mem+10752, mem+13568, 128) in
      let en = gm_ev_read_file(mem+11264, mem+13824, 128) in
      let zf = gm_sb(mem+13568, 64 + ((s2+an) & 0), 0) + gm_sb(mem+13824, 64 + (en & 0), 0) in
      let cp = gm_ev_copy_file(mem, mem+5120, mem+11776 + (gm_ev_join_c(mem, mem+11776, mem+3072, mem+13568 + (zf & 0)) & 0), mem+32768) in
      let rp = gm_get_u64_le(st, 80) in
      let rl = gm_cstr_len(rp) in
      let rl40 = rl > 40 ? 40 : rl in
      let rq = gm_copy_bytes(mem, mem+12800, 0, rp, rl40) + gm_sb(mem+12800, rl40, 0) in
      let aa =
        gm_put_u64_le(av,0,mem+2560) + gm_put_u64_le(av,8,mem+880) + gm_put_u64_le(av,16,mem+13568) +
        gm_put_u64_le(av,24,mem+3584) + gm_put_u64_le(av,32,mem+13824) + gm_put_u64_le(av,40,mem+12800) +
        gm_put_u64_le(av,48,mem+896) + gm_put_u64_le(av,56,mem+3072) + gm_put_u64_le(av,64,0) in
      let rc_a = gm_run_redir(mem+2560 + ((cp + rq + aa) & 0), av, mem+2048, 0, 0, mem+2176) in
      rc_a != 0 ? (1 + (sys_write(2, "GS_EVOLVE=FAIL stage=activate reason=SEED_UNSUPPORTED_OR_FAILED\n", 64) & 0)) : (
        let av2 = gm_put_u64_le(av,0,mem+2560) + gm_put_u64_le(av,8,mem+912) + gm_put_u64_le(av,16,mem+3584) + gm_put_u64_le(av,24,0) in
        let rc_v = gm_run_redir(mem+2560 + (av2 & 0), av, mem+2048, 0, 0, mem+2176) in
        rc_v != 0 ? (1 + (sys_write(2, "GS_EVOLVE=FAIL stage=verify-receipts reason=SEED_UNSUPPORTED_OR_FAILED\n", 71) & 0)) : (
          let gl = gm_sb_append_dec(mem, mem+12928, 0, next_i) in
          let w =
            sys_write(1, "GS_EVOLVE=PASS class=", 21) +
            sys_write(1, gm_get_u64_le(st, 56), gm_cstr_len(gm_get_u64_le(st, 56))) +
            sys_write(1, " gen=", 5) + sys_write(1, mem+12928, gl) +
            sys_write(1, " artifact=", 10) + sys_write(1, mem+13568, 64) +
            sys_write(1, " consumer=", 10) + sys_write(1, mem+3584, gm_cstr_len(mem+3584)) +
            sys_write(1, " cas=", 5) + sys_write(1, mem+3072, gm_cstr_len(mem+3072)) +
            sys_write(1, " hot_ns=0\n", 10) in
          w & 0
        )
      )
    )
  );

effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group)
fn gm_do_evolve_body(mem:int, target:int, root_ptr:int) -> int =
  let st = mem + 256 in
  let lt = sys_lstat(target, mem+2240) in
  let is_dir = (lt == 0 && (gm_get_u32_le(mem+2240, 24) & 61440) == 16384) ? 1 : 0 in
  let ap = is_dir == 1 ? gm_ev_join(mem, mem+4096, target, mem+13056 + (gm_ev_w_main_sfx(mem+13056) & 0)) :
                         gm_ev_join(mem, mem+4096, target, mem+13056 + (gm_sb(mem+13056, 0, 0) & 0)) in
  sys_lstat(mem+4096 + (ap & 0), mem+2240) < 0 ? (
    is_dir == 1 ? sys_exit(2 + ((sys_write(2, "GS_EVOLVE=FAIL reason=NO_MAIN_GS dir=", 37) + gm_err_nl(target)) & 0)) :
                  sys_exit(2 + ((sys_write(2, "GS_EVOLVE=FAIL reason=MISSING_SOURCE src=", 41) + gm_err_nl(mem+4096)) & 0))
  ) : (
    let c1 = gm_get_u64_le(st, 72) != 0 ? gm_ev_join(mem, mem+3072, gm_get_u64_le(st, 72), mem+13056 + (gm_sb(mem+13056,0,0)&0)) :
             gm_ev_join(mem, mem+3072, root_ptr, mem+13056 + (gm_ev_w_cas_sfx(mem+13056)&0)) in
    let c2 = gm_get_u64_le(st, 64) != 0 ? gm_ev_join(mem, mem+3584, gm_get_u64_le(st, 64), mem+13056 + (gm_sb(mem+13056,0,0)&0)) :
             gm_ev_join(mem, mem+3584, root_ptr, mem+13056 + (gm_ev_w_cons_sfx(mem+13056)&0)) in
    let m1 = gm_ev_mkdir_p(mem, mem+3072 + (c1 & 0)) + gm_ev_mkdir_p(mem, mem+3584 + (c2 & 0)) in
    let tl = gm_sb_append_dec(mem, mem+4608, gm_ev_w_tmp_pfx(mem+4608) + (m1 & 0), sys_getpid()) in
    let mkt = sys_mkdirat(0 - 100, mem+4608 + (gm_sb(mem+4608, tl, 0) & 0), 448) in
    let ip = gm_ev_init_paths(mem + (mkt & 0), root_ptr) in
    let r1 = gm_ev_step_build(mem + (ip & 0)) in
    let r2 = r1 == 0 ? gm_ev_step_exam(mem) : r1 in
    let r3 = r2 == 0 ? gm_ev_step_contract_act(mem) : r2 in
    let rm = gm_ev_rm_tmp(mem, mem+4608, mem+12288) in
    sys_exit((r3 == 0 ? 0 : 1) + (rm & 0))
  );

effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group)
fn gm_do_evolve(mem:int, argc:int) -> int =
  let st = mem + 256 in
  let ic = gm_ev_init_consts(mem) in
  let i0 =
    gm_put_u64_le(mem+2048,0,0) +
    gm_put_u64_le(st,0,2) + gm_put_u64_le(st,8,argc) + gm_put_u64_le(st,16,0) +
    gm_put_u64_le(st,24,0) + gm_put_u64_le(st,32,0) + gm_put_u64_le(st,40,0) +
    gm_put_u64_le(st,48,mem+512) + gm_put_u64_le(st,56,mem+528) + gm_put_u64_le(st,64,0) +
    gm_put_u64_le(st,72,0) + gm_put_u64_le(st,80,mem+608) + gm_put_u64_le(st,88,mem+544) +
    gm_put_u64_le(st,96,mem+560) + gm_put_u64_le(st,104,1) + gm_put_u64_le(st,112,0) +
    gm_put_u64_le(st,120,0) + gm_put_u64_le(st,128,mem+576) + gm_put_u64_le(st,136,mem) in
  let ps = iterate(gm_ev_parse_step, 40, 0 + ((ic + i0) & 0), st) in
  let err = gm_get_u64_le(st, 16) + (ps & 0) in
  let root_ptr = gm_get_u64_le(st, 48) in
  let sj = gm_ev_join(mem, mem+2560, root_ptr, mem+13056 + (gm_ev_w_seed_sfx(mem+13056) & 0)) in
  err == 1 ? sys_exit(2 + ((sys_write(2, "GS_EVOLVE=FAIL reason=MISSING_CONSUMER_DIR usage='gs evolve --rollback <consumer_dir>'\n", 87) + sj) & 0)) :
  err == 2 ? sys_exit(2 + ((sys_write(2, "GS_EVOLVE=FAIL reason=UNKNOWN_ARG arg=", 38) + gm_err_nl(gm_get_u64_le(st, 24))) & 0)) :
  sys_lstat(mem+2560 + (sj & 0), mem+2240) < 0 ? sys_exit(1 + ((sys_write(2, "GS_EVOLVE=FAIL reason=MISSING_SEED seed=", 40) + gm_err_nl(mem+2560)) & 0)) :
  gm_get_u64_le(st, 32) == 1 ? (
    let cp = gm_get_u64_le(st, 64) in
    let rc1 = gm_run_redir(mem+2560 + ((gm_put_u64_le(mem+1024,0,mem+2560)+gm_put_u64_le(mem+1024,8,mem+936)+gm_put_u64_le(mem+1024,16,cp)+gm_put_u64_le(mem+1024,24,0)) & 0), mem+1024, mem+2048, 0, 0, mem+2176) in
    rc1 != 0 ? sys_exit(1 + (sys_write(2, "GS_EVOLVE=FAIL stage=rollback reason=SEED_UNSUPPORTED_OR_FAILED\n", 64) & 0)) : (
      let rc2 = gm_run_redir(mem+2560 + ((gm_put_u64_le(mem+1024,0,mem+2560)+gm_put_u64_le(mem+1024,8,mem+912)+gm_put_u64_le(mem+1024,16,cp)+gm_put_u64_le(mem+1024,24,0)) & 0), mem+1024, mem+2048, 0, 0, mem+2176) in
      rc2 != 0 ? sys_exit(1 + (sys_write(2, "GS_EVOLVE=FAIL stage=verify-receipts reason=SEED_UNSUPPORTED_OR_FAILED\n", 71) & 0)) :
        sys_exit(0 + ((sys_write(1, "GS_EVOLVE_ROLLBACK=PASS consumer=", 33) + sys_write(1, cp, gm_cstr_len(cp)) + sys_write(1, "\n", 1)) & 0))
    )
  ) :
  gm_get_u64_le(st, 40) == 0 ? sys_exit(2 + (sys_write(2, "GS_EVOLVE=FAIL reason=MISSING_TARGET usage='gs evolve <app.gs|dir> [--class 0..5] [--consumer <dir>] [--cas-dir <dir>] [--request-id <id>] [--prev-gen <n>] [--scalars <n>] [--no-scalar-result] [--exam-selftest] [--region-result] [--geo <spec>]'\n", 245) & 0)) :
  gm_do_evolve_body(mem, gm_get_u64_le(st, 40), root_ptr);

// ================================================================
// Phase 5A: native new, proof-summary, office-math-gate (rt 16..18)
// ================================================================

effect(mmap) fn gm_p5_is_h(p:int) -> int = (gm_ub(p,0)==45 && gm_ub(p,1)==104 && gm_ub(p,2)==0) ? 1 : 0;
effect(mmap) fn gm_p5_is_help(p:int) -> int = (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==104 && gm_ub(p,3)==101 && gm_ub(p,4)==108 && gm_ub(p,5)==112 && gm_ub(p,6)==0) ? 1 : 0;
effect(mmap) fn gm_p5_is_root(p:int) -> int = (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==114 && gm_ub(p,3)==111 && gm_ub(p,4)==111 && gm_ub(p,5)==116 && gm_ub(p,6)==0) ? 1 : 0;
effect(mmap) fn gm_p5_is_raw(p:int) -> int = (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==114 && gm_ub(p,3)==97 && gm_ub(p,4)==119 && gm_ub(p,5)==0) ? 1 : 0;
effect(mmap) fn gm_p5_is_verify(p:int) -> int = (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==118 && gm_ub(p,3)==101 && gm_ub(p,4)==114 && gm_ub(p,5)==105 && gm_ub(p,6)==102 && gm_ub(p,7)==121 && gm_ub(p,8)==0) ? 1 : 0;
effect(mmap) fn gm_p5_is_tag(p:int) -> int = (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==116 && gm_ub(p,3)==97 && gm_ub(p,4)==103 && gm_ub(p,5)==0) ? 1 : 0;
effect(mmap) fn gm_p5_is_k_test(p:int) -> int = (gm_ub(p,0)==116 && gm_ub(p,1)==101 && gm_ub(p,2)==115 && gm_ub(p,3)==116 && gm_ub(p,4)==0) ? 1 : 0;
effect(mmap) fn gm_p5_is_k_script(p:int) -> int = (gm_ub(p,0)==115 && gm_ub(p,1)==99 && gm_ub(p,2)==114 && gm_ub(p,3)==105 && gm_ub(p,4)==112 && gm_ub(p,5)==116 && gm_ub(p,6)==0) ? 1 : 0;
effect(mmap) fn gm_p5_is_k_ktest(p:int) -> int = (gm_ub(p,0)==107 && gm_ub(p,1)==105 && gm_ub(p,2)==116 && gm_ub(p,3)==45 && gm_ub(p,4)==116 && gm_ub(p,5)==101 && gm_ub(p,6)==115 && gm_ub(p,7)==116 && gm_ub(p,8)==0) ? 1 : 0;
effect(mmap) fn gm_p5_is_k_kscript(p:int) -> int = (gm_ub(p,0)==107 && gm_ub(p,1)==105 && gm_ub(p,2)==116 && gm_ub(p,3)==45 && gm_ub(p,4)==115 && gm_ub(p,5)==99 && gm_ub(p,6)==114 && gm_ub(p,7)==105 && gm_ub(p,8)==112 && gm_ub(p,9)==116 && gm_ub(p,10)==0) ? 1 : 0;
effect(mmap) fn gm_p5_is_k_tool(p:int) -> int = (gm_ub(p,0)==116 && gm_ub(p,1)==111 && gm_ub(p,2)==111 && gm_ub(p,3)==108 && gm_ub(p,4)==0) ? 1 : 0;

effect(mmap) fn gm_p5_len_step(acc:int, i:int, ctx:int) -> int =
  let p = gm_get_u64_le(ctx, 0) in
  let done = gm_ub(ctx, 8) in
  done == 1 ? acc : (gm_ub(p, i) == 0 ? (let u = gm_sb(ctx, 8, 1) in acc + (u & 0)) : acc + 1);

effect(mmap) fn gm_p5_strlen(ctx:int, p:int) -> int =
  let u0 = gm_put_u64_le(ctx, 0, p) + gm_sb(ctx, 8, 0) in
  iterate(gm_p5_len_step, 512, 0 + (u0 & 0), ctx);

effect(mmap) fn gm_p5_is_uint_step(ok:int, i:int, ctx:int) -> int =
  let p = gm_get_u64_le(ctx, 0) in
  let len = gm_get_u64_le(ctx, 8) in
  i >= len ? ok : (let c = gm_ub(p, i) in (c >= 48 && c <= 57) ? ok : 0);

effect(mmap) fn gm_p5_is_uint(ctx:int, p:int) -> int =
  let n = gm_p5_strlen(ctx, p) in
  n == 0 ? 0 : (
    let u = gm_put_u64_le(ctx, 0, p) + gm_put_u64_le(ctx, 8, n) in
    iterate(gm_p5_is_uint_step, n, 1 + (u & 0), ctx)
  );

effect(mmap) fn gm_p5_ends_gs(p:int, n:int) -> int =
  (n >= 3 && gm_ub(p, n - 3) == 46 && gm_ub(p, n - 2) == 103 && gm_ub(p, n - 1) == 115) ? 1 : 0;

effect(mmap) fn gm_p5_last_slash_step(pos:int, i:int, p:int) -> int =
  gm_ub(p, i) == 47 ? i : pos;

effect(mmap) fn gm_p5_dirname(ctx:int, src:int, src_len:int, dst:int) -> int =
  let ls = iterate(gm_p5_last_slash_step, src_len, (0 - 1), src) in
  ls < 0 ? 0 : (
    ls == 0 ? (let u = gm_sb(dst, 0, 47) + gm_sb(dst, 1, 0) in 1 + (u & 0)) :
    (let u = gm_copy_bytes(ctx, dst, 0, src, ls) in let u2 = gm_sb(dst, ls, 0) in ls + ((u + u2) & 0))
  );

effect(mmap, fs_rw, close) fn gm_p5_exists(path:int) -> int =
  let fd = sys_openat((0 - 100), path, 0, 0) in
  fd >= 0 ? (let _c = sys_close(fd) in 1 + (_c & 0)) : 0;

effect(write) fn gm_p5_put_i64_step(pos:int, i:int, ctx:int) -> int =
  let v = gm_get_u64_le(ctx, 0) in
  let buf = gm_get_u64_le(ctx, 8) in
  let rem = gm_get_u64_le(ctx, 16) in
  let done = gm_ub(ctx, 24) in
  done == 1 ? pos : (
    let d = rem % 10 in
    let nr = rem / 10 in
    let u = gm_sb(buf, 31 - pos, 48 + d) + gm_put_u64_le(ctx, 16, nr) + (nr == 0 ? gm_sb(ctx, 24, 1) : 0) in
    pos + 1 + ((u + v + i) & 0)
  );

effect(mmap, write) fn gm_p5_write_u64(fd:int, ctx:int, buf:int, val:int) -> int =
  let u = gm_put_u64_le(ctx, 0, val) + gm_put_u64_le(ctx, 8, buf) + gm_put_u64_le(ctx, 16, val) + gm_sb(ctx, 24, 0) in
  let n = iterate(gm_p5_put_i64_step, 24, 0 + (u & 0), ctx) in
  sys_write(fd, buf + (32 - n), n);

effect(mmap, write) fn gm_p5_write_i64(fd:int, ctx:int, buf:int, val:int) -> int =
  val < 0 ? (
    let w1 = sys_write(fd, "-", 1) in
    let w2 = gm_p5_write_u64(fd, ctx, buf, 0 - val) in
    w1 + w2
  ) : gm_p5_write_u64(fd, ctx, buf, val);

effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group)
fn gm_p5_compile_cas(mem:int, seed:int, src:int, out:int, f_ord:int, f_reg:int, f_scl:int) -> int =
  let av = mem + 1024 in
  let a =
    gm_put_u64_le(av, 0, seed) +
    gm_put_u64_le(av, 8, mem + 640) +
    gm_put_u64_le(av, 16, src) +
    gm_put_u64_le(av, 24, out) +
    gm_put_u64_le(av, 32, mem + 760) +
    gm_put_u64_le(av, 40, f_ord) +
    gm_put_u64_le(av, 48, mem + 688) +
    gm_put_u64_le(av, 56, f_reg) +
    gm_put_u64_le(av, 64, mem + 704) +
    gm_put_u64_le(av, 72, f_scl) +
    gm_put_u64_le(av, 80, mem + 808) +
    gm_put_u64_le(av, 88, 0) in
  let rc = gm_run_redir(seed + (a & 0), av, mem + 2048, 0, mem + 5632, mem + 2176) in
  rc == 0 ? (sys_chmod(out, 493) & 0) : rc;

effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group)
fn gm_p5_run_le64(mem:int, bin:int, n_args:int, in_buf:int, in_path:int, out_path:int, out_buf:int) -> int =
  let nw = n_args * 8 in
  let wi = gm_ev_write_file(in_path, in_buf, nw, 384) in
  let av = mem + 1024 in
  let ae = gm_put_u64_le(av, 0, bin) + gm_put_u64_le(av, 8, 0) in
  let rc = wi == nw ? gm_run_redir(bin + (ae & 0), av, mem + 2048, in_path, out_path, mem + 2176) : (0 - 999999) in
  rc != 0 ? (0 - 999999) : (
    let rn = gm_ev_read_file(out_path, out_buf, 16) in
    rn < 8 ? (0 - 999998) : gm_get_u64_le(out_buf, 0)
  );
effect(mmap) fn gm_p5_w_f_m1(d:int) -> int =
  let a0 = gm_sb(d, 0, 45) + gm_sb(d, 1, 49) + gm_sb(d, 2, 0) in
  2 + ((a0) & 0);
effect(mmap) fn gm_p5_w_f_8(d:int) -> int =
  let a0 = gm_sb(d, 0, 56) + gm_sb(d, 1, 0) in
  1 + ((a0) & 0);
effect(mmap) fn gm_p5_w_f_1(d:int) -> int =
  let a0 = gm_sb(d, 0, 49) + gm_sb(d, 1, 0) in
  1 + ((a0) & 0);
effect(mmap) fn gm_p5_w_f_0(d:int) -> int =
  let a0 = gm_sb(d, 0, 48) + gm_sb(d, 1, 0) in
  1 + ((a0) & 0);
effect(mmap) fn gm_p5_w_f_12(d:int) -> int =
  let a0 = gm_sb(d, 0, 49) + gm_sb(d, 1, 50) + gm_sb(d, 2, 0) in
  2 + ((a0) & 0);
effect(mmap) fn gm_p5_w_pdir_xray(d:int) -> int =
  let a0 = gm_sb(d, 0, 47) + gm_sb(d, 1, 105) + gm_sb(d, 2, 110) + gm_sb(d, 3, 116) in
  let a1 = gm_sb(d, 4, 101) + gm_sb(d, 5, 103) + gm_sb(d, 6, 114) + gm_sb(d, 7, 97) in
  let a2 = gm_sb(d, 8, 116) + gm_sb(d, 9, 105) + gm_sb(d, 10, 111) + gm_sb(d, 11, 110) in
  let a3 = gm_sb(d, 12, 47) + gm_sb(d, 13, 112) + gm_sb(d, 14, 104) + gm_sb(d, 15, 97) in
  let a4 = gm_sb(d, 16, 115) + gm_sb(d, 17, 101) + gm_sb(d, 18, 52) + gm_sb(d, 19, 50) in
  let a5 = gm_sb(d, 20, 45) + gm_sb(d, 21, 112) + gm_sb(d, 22, 114) + gm_sb(d, 23, 111) in
  let a6 = gm_sb(d, 24, 111) + gm_sb(d, 25, 102) + gm_sb(d, 26, 45) + gm_sb(d, 27, 114) in
  let a7 = gm_sb(d, 28, 101) + gm_sb(d, 29, 99) + gm_sb(d, 30, 101) + gm_sb(d, 31, 105) in
  let a8 = gm_sb(d, 32, 112) + gm_sb(d, 33, 116) + gm_sb(d, 34, 45) + gm_sb(d, 35, 100) in
  let a9 = gm_sb(d, 36, 101) + gm_sb(d, 37, 97) + gm_sb(d, 38, 100) + gm_sb(d, 39, 108) in
  let a10 = gm_sb(d, 40, 111) + gm_sb(d, 41, 99) + gm_sb(d, 42, 107) + gm_sb(d, 43, 47) in
  let a11 = gm_sb(d, 44, 103) + gm_sb(d, 45, 115) + gm_sb(d, 46, 95) + gm_sb(d, 47, 120) in
  let a12 = gm_sb(d, 48, 114) + gm_sb(d, 49, 97) + gm_sb(d, 50, 121) + gm_sb(d, 51, 95) in
  let a13 = gm_sb(d, 52, 109) + gm_sb(d, 53, 97) + gm_sb(d, 54, 112) + gm_sb(d, 55, 95) in
  let a14 = gm_sb(d, 56, 112) + gm_sb(d, 57, 114) + gm_sb(d, 58, 111) + gm_sb(d, 59, 111) in
  let a15 = gm_sb(d, 60, 102) + gm_sb(d, 61, 95) + gm_sb(d, 62, 115) + gm_sb(d, 63, 117) in
  let a16 = gm_sb(d, 64, 109) + gm_sb(d, 65, 109) + gm_sb(d, 66, 97) + gm_sb(d, 67, 114) in
  let a17 = gm_sb(d, 68, 121) + gm_sb(d, 69, 46) + gm_sb(d, 70, 103) + gm_sb(d, 71, 115) in
  let a18 = gm_sb(d, 72, 0) in
  72 + (((a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10 + a11 + a12 + a13 + a14 + a15) & 0) + ((a16 + a17 + a18) & 0));
effect(mmap) fn gm_p5_w_pdir_gate(d:int) -> int =
  let a0 = gm_sb(d, 0, 47) + gm_sb(d, 1, 105) + gm_sb(d, 2, 110) + gm_sb(d, 3, 116) in
  let a1 = gm_sb(d, 4, 101) + gm_sb(d, 5, 103) + gm_sb(d, 6, 114) + gm_sb(d, 7, 97) in
  let a2 = gm_sb(d, 8, 116) + gm_sb(d, 9, 105) + gm_sb(d, 10, 111) + gm_sb(d, 11, 110) in
  let a3 = gm_sb(d, 12, 47) + gm_sb(d, 13, 112) + gm_sb(d, 14, 104) + gm_sb(d, 15, 97) in
  let a4 = gm_sb(d, 16, 115) + gm_sb(d, 17, 101) + gm_sb(d, 18, 52) + gm_sb(d, 19, 50) in
  let a5 = gm_sb(d, 20, 45) + gm_sb(d, 21, 112) + gm_sb(d, 22, 114) + gm_sb(d, 23, 111) in
  let a6 = gm_sb(d, 24, 111) + gm_sb(d, 25, 102) + gm_sb(d, 26, 45) + gm_sb(d, 27, 114) in
  let a7 = gm_sb(d, 28, 101) + gm_sb(d, 29, 99) + gm_sb(d, 30, 101) + gm_sb(d, 31, 105) in
  let a8 = gm_sb(d, 32, 112) + gm_sb(d, 33, 116) + gm_sb(d, 34, 45) + gm_sb(d, 35, 100) in
  let a9 = gm_sb(d, 36, 101) + gm_sb(d, 37, 97) + gm_sb(d, 38, 100) + gm_sb(d, 39, 108) in
  let a10 = gm_sb(d, 40, 111) + gm_sb(d, 41, 99) + gm_sb(d, 42, 107) + gm_sb(d, 43, 47) in
  let a11 = gm_sb(d, 44, 103) + gm_sb(d, 45, 115) + gm_sb(d, 46, 95) + gm_sb(d, 47, 98) in
  let a12 = gm_sb(d, 48, 108) + gm_sb(d, 49, 48) + gm_sb(d, 50, 53) + gm_sb(d, 51, 49) in
  let a13 = gm_sb(d, 52, 95) + gm_sb(d, 53, 114) + gm_sb(d, 54, 101) + gm_sb(d, 55, 99) in
  let a14 = gm_sb(d, 56, 101) + gm_sb(d, 57, 105) + gm_sb(d, 58, 112) + gm_sb(d, 59, 116) in
  let a15 = gm_sb(d, 60, 95) + gm_sb(d, 61, 103) + gm_sb(d, 62, 97) + gm_sb(d, 63, 116) in
  let a16 = gm_sb(d, 64, 101) + gm_sb(d, 65, 46) + gm_sb(d, 66, 103) + gm_sb(d, 67, 115) in
  let a17 = gm_sb(d, 68, 0) in
  68 + (((a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10 + a11 + a12 + a13 + a14 + a15) & 0) + ((a16 + a17) & 0));
effect(mmap) fn gm_p5_w_cas_xray(d:int) -> int =
  let a0 = gm_sb(d, 0, 47) + gm_sb(d, 1, 46) + gm_sb(d, 2, 103) + gm_sb(d, 3, 115) in
  let a1 = gm_sb(d, 4, 45) + gm_sb(d, 5, 99) + gm_sb(d, 6, 97) + gm_sb(d, 7, 99) in
  let a2 = gm_sb(d, 8, 104) + gm_sb(d, 9, 101) + gm_sb(d, 10, 47) + gm_sb(d, 11, 99) in
  let a3 = gm_sb(d, 12, 97) + gm_sb(d, 13, 115) + gm_sb(d, 14, 47) + gm_sb(d, 15, 103) in
  let a4 = gm_sb(d, 16, 115) + gm_sb(d, 17, 95) + gm_sb(d, 18, 120) + gm_sb(d, 19, 114) in
  let a5 = gm_sb(d, 20, 97) + gm_sb(d, 21, 121) + gm_sb(d, 22, 95) + gm_sb(d, 23, 109) in
  let a6 = gm_sb(d, 24, 97) + gm_sb(d, 25, 112) + gm_sb(d, 26, 95) + gm_sb(d, 27, 112) in
  let a7 = gm_sb(d, 28, 114) + gm_sb(d, 29, 111) + gm_sb(d, 30, 111) + gm_sb(d, 31, 102) in
  let a8 = gm_sb(d, 32, 95) + gm_sb(d, 33, 115) + gm_sb(d, 34, 117) + gm_sb(d, 35, 109) in
  let a9 = gm_sb(d, 36, 109) + gm_sb(d, 37, 97) + gm_sb(d, 38, 114) + gm_sb(d, 39, 121) in
  let a10 = gm_sb(d, 40, 46) + gm_sb(d, 41, 101) + gm_sb(d, 42, 108) + gm_sb(d, 43, 102) in
  let a11 = gm_sb(d, 44, 0) in
  44 + ((a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10 + a11) & 0);
effect(mmap) fn gm_p5_w_cas_gate(d:int) -> int =
  let a0 = gm_sb(d, 0, 47) + gm_sb(d, 1, 46) + gm_sb(d, 2, 103) + gm_sb(d, 3, 115) in
  let a1 = gm_sb(d, 4, 45) + gm_sb(d, 5, 99) + gm_sb(d, 6, 97) + gm_sb(d, 7, 99) in
  let a2 = gm_sb(d, 8, 104) + gm_sb(d, 9, 101) + gm_sb(d, 10, 47) + gm_sb(d, 11, 99) in
  let a3 = gm_sb(d, 12, 97) + gm_sb(d, 13, 115) + gm_sb(d, 14, 47) + gm_sb(d, 15, 103) in
  let a4 = gm_sb(d, 16, 115) + gm_sb(d, 17, 95) + gm_sb(d, 18, 98) + gm_sb(d, 19, 108) in
  let a5 = gm_sb(d, 20, 48) + gm_sb(d, 21, 53) + gm_sb(d, 22, 49) + gm_sb(d, 23, 95) in
  let a6 = gm_sb(d, 24, 114) + gm_sb(d, 25, 101) + gm_sb(d, 26, 99) + gm_sb(d, 27, 101) in
  let a7 = gm_sb(d, 28, 105) + gm_sb(d, 29, 112) + gm_sb(d, 30, 116) + gm_sb(d, 31, 95) in
  let a8 = gm_sb(d, 32, 103) + gm_sb(d, 33, 97) + gm_sb(d, 34, 116) + gm_sb(d, 35, 101) in
  let a9 = gm_sb(d, 36, 46) + gm_sb(d, 37, 101) + gm_sb(d, 38, 108) + gm_sb(d, 39, 102) in
  let a10 = gm_sb(d, 40, 0) in
  40 + ((a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10) & 0);
effect(mmap) fn gm_p5_w_om_src(d:int) -> int =
  let a0 = gm_sb(d, 0, 47) + gm_sb(d, 1, 105) + gm_sb(d, 2, 110) + gm_sb(d, 3, 116) in
  let a1 = gm_sb(d, 4, 101) + gm_sb(d, 5, 103) + gm_sb(d, 6, 114) + gm_sb(d, 7, 97) in
  let a2 = gm_sb(d, 8, 116) + gm_sb(d, 9, 105) + gm_sb(d, 10, 111) + gm_sb(d, 11, 110) in
  let a3 = gm_sb(d, 12, 47) + gm_sb(d, 13, 111) + gm_sb(d, 14, 102) + gm_sb(d, 15, 102) in
  let a4 = gm_sb(d, 16, 105) + gm_sb(d, 17, 99) + gm_sb(d, 18, 101) + gm_sb(d, 19, 45) in
  let a5 = gm_sb(d, 20, 109) + gm_sb(d, 21, 97) + gm_sb(d, 22, 116) + gm_sb(d, 23, 104) in
  let a6 = gm_sb(d, 24, 45) + gm_sb(d, 25, 109) + gm_sb(d, 26, 101) + gm_sb(d, 27, 109) in
  let a7 = gm_sb(d, 28, 98) + gm_sb(d, 29, 101) + gm_sb(d, 30, 114) + gm_sb(d, 31, 115) in
  let a8 = gm_sb(d, 32, 104) + gm_sb(d, 33, 105) + gm_sb(d, 34, 112) + gm_sb(d, 35, 45) in
  let a9 = gm_sb(d, 36, 103) + gm_sb(d, 37, 97) + gm_sb(d, 38, 116) + gm_sb(d, 39, 101) in
  let a10 = gm_sb(d, 40, 47) + gm_sb(d, 41, 111) + gm_sb(d, 42, 102) + gm_sb(d, 43, 102) in
  let a11 = gm_sb(d, 44, 105) + gm_sb(d, 45, 99) + gm_sb(d, 46, 101) + gm_sb(d, 47, 95) in
  let a12 = gm_sb(d, 48, 109) + gm_sb(d, 49, 101) + gm_sb(d, 50, 109) + gm_sb(d, 51, 98) in
  let a13 = gm_sb(d, 52, 101) + gm_sb(d, 53, 114) + gm_sb(d, 54, 115) + gm_sb(d, 55, 104) in
  let a14 = gm_sb(d, 56, 105) + gm_sb(d, 57, 112) + gm_sb(d, 58, 95) + gm_sb(d, 59, 100) in
  let a15 = gm_sb(d, 60, 101) + gm_sb(d, 61, 112) + gm_sb(d, 62, 95) + gm_sb(d, 63, 103) in
  let a16 = gm_sb(d, 64, 97) + gm_sb(d, 65, 116) + gm_sb(d, 66, 101) + gm_sb(d, 67, 46) in
  let a17 = gm_sb(d, 68, 103) + gm_sb(d, 69, 115) + gm_sb(d, 70, 0) in
  70 + (((a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10 + a11 + a12 + a13 + a14 + a15) & 0) + ((a16 + a17) & 0));
effect(mmap) fn gm_p5_w_gov_src(d:int) -> int =
  let a0 = gm_sb(d, 0, 47) + gm_sb(d, 1, 97) + gm_sb(d, 2, 112) + gm_sb(d, 3, 112) in
  let a1 = gm_sb(d, 4, 115) + gm_sb(d, 5, 47) + gm_sb(d, 6, 112) + gm_sb(d, 7, 117) in
  let a2 = gm_sb(d, 8, 114) + gm_sb(d, 9, 101) + gm_sb(d, 10, 45) + gm_sb(d, 11, 103) in
  let a3 = gm_sb(d, 12, 115) + gm_sb(d, 13, 47) + gm_sb(d, 14, 111) + gm_sb(d, 15, 102) in
  let a4 = gm_sb(d, 16, 102) + gm_sb(d, 17, 105) + gm_sb(d, 18, 99) + gm_sb(d, 19, 101) in
  let a5 = gm_sb(d, 20, 45) + gm_sb(d, 21, 109) + gm_sb(d, 22, 97) + gm_sb(d, 23, 110) in
  let a6 = gm_sb(d, 24, 97) + gm_sb(d, 25, 103) + gm_sb(d, 26, 101) + gm_sb(d, 27, 114) in
  let a7 = gm_sb(d, 28, 115) + gm_sb(d, 29, 45) + gm_sb(d, 30, 111) + gm_sb(d, 31, 115) in
  let a8 = gm_sb(d, 32, 47) + gm_sb(d, 33, 109) + gm_sb(d, 34, 97) + gm_sb(d, 35, 105) in
  let a9 = gm_sb(d, 36, 110) + gm_sb(d, 37, 46) + gm_sb(d, 38, 103) + gm_sb(d, 39, 115) in
  let a10 = gm_sb(d, 40, 0) in
  40 + ((a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10) & 0);
effect(mmap) fn gm_p5_w_toa_src(d:int) -> int =
  let a0 = gm_sb(d, 0, 47) + gm_sb(d, 1, 105) + gm_sb(d, 2, 110) + gm_sb(d, 3, 116) in
  let a1 = gm_sb(d, 4, 101) + gm_sb(d, 5, 103) + gm_sb(d, 6, 114) + gm_sb(d, 7, 97) in
  let a2 = gm_sb(d, 8, 116) + gm_sb(d, 9, 105) + gm_sb(d, 10, 111) + gm_sb(d, 11, 110) in
  let a3 = gm_sb(d, 12, 47) + gm_sb(d, 13, 111) + gm_sb(d, 14, 102) + gm_sb(d, 15, 102) in
  let a4 = gm_sb(d, 16, 105) + gm_sb(d, 17, 99) + gm_sb(d, 18, 101) + gm_sb(d, 19, 45) in
  let a5 = gm_sb(d, 20, 109) + gm_sb(d, 21, 97) + gm_sb(d, 22, 116) + gm_sb(d, 23, 104) in
  let a6 = gm_sb(d, 24, 45) + gm_sb(d, 25, 109) + gm_sb(d, 26, 101) + gm_sb(d, 27, 109) in
  let a7 = gm_sb(d, 28, 98) + gm_sb(d, 29, 101) + gm_sb(d, 30, 114) + gm_sb(d, 31, 115) in
  let a8 = gm_sb(d, 32, 104) + gm_sb(d, 33, 105) + gm_sb(d, 34, 112) + gm_sb(d, 35, 45) in
  let a9 = gm_sb(d, 36, 103) + gm_sb(d, 37, 97) + gm_sb(d, 38, 116) + gm_sb(d, 39, 101) in
  let a10 = gm_sb(d, 40, 47) + gm_sb(d, 41, 116) + gm_sb(d, 42, 101) + gm_sb(d, 43, 110) in
  let a11 = gm_sb(d, 44, 100) + gm_sb(d, 45, 101) + gm_sb(d, 46, 114) + gm_sb(d, 47, 95) in
  let a12 = gm_sb(d, 48, 111) + gm_sb(d, 49, 102) + gm_sb(d, 50, 102) + gm_sb(d, 51, 101) in
  let a13 = gm_sb(d, 52, 114) + gm_sb(d, 53, 95) + gm_sb(d, 54, 97) + gm_sb(d, 55, 117) in
  let a14 = gm_sb(d, 56, 116) + gm_sb(d, 57, 104) + gm_sb(d, 58, 111) + gm_sb(d, 59, 114) in
  let a15 = gm_sb(d, 60, 105) + gm_sb(d, 61, 116) + gm_sb(d, 62, 121) + gm_sb(d, 63, 95) in
  let a16 = gm_sb(d, 64, 99) + gm_sb(d, 65, 111) + gm_sb(d, 66, 110) + gm_sb(d, 67, 116) in
  let a17 = gm_sb(d, 68, 114) + gm_sb(d, 69, 97) + gm_sb(d, 70, 99) + gm_sb(d, 71, 116) in
  let a18 = gm_sb(d, 72, 46) + gm_sb(d, 73, 103) + gm_sb(d, 74, 115) + gm_sb(d, 75, 0) in
  75 + (((a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10 + a11 + a12 + a13 + a14 + a15) & 0) + ((a16 + a17 + a18) & 0));
effect(mmap) fn gm_p5_w_om_elf(d:int) -> int =
  let a0 = gm_sb(d, 0, 47) + gm_sb(d, 1, 46) + gm_sb(d, 2, 103) + gm_sb(d, 3, 115) in
  let a1 = gm_sb(d, 4, 45) + gm_sb(d, 5, 99) + gm_sb(d, 6, 97) + gm_sb(d, 7, 99) in
  let a2 = gm_sb(d, 8, 104) + gm_sb(d, 9, 101) + gm_sb(d, 10, 47) + gm_sb(d, 11, 99) in
  let a3 = gm_sb(d, 12, 97) + gm_sb(d, 13, 115) + gm_sb(d, 14, 47) + gm_sb(d, 15, 111) in
  let a4 = gm_sb(d, 16, 102) + gm_sb(d, 17, 102) + gm_sb(d, 18, 105) + gm_sb(d, 19, 99) in
  let a5 = gm_sb(d, 20, 101) + gm_sb(d, 21, 95) + gm_sb(d, 22, 109) + gm_sb(d, 23, 101) in
  let a6 = gm_sb(d, 24, 109) + gm_sb(d, 25, 98) + gm_sb(d, 26, 101) + gm_sb(d, 27, 114) in
  let a7 = gm_sb(d, 28, 115) + gm_sb(d, 29, 104) + gm_sb(d, 30, 105) + gm_sb(d, 31, 112) in
  let a8 = gm_sb(d, 32, 95) + gm_sb(d, 33, 100) + gm_sb(d, 34, 101) + gm_sb(d, 35, 112) in
  let a9 = gm_sb(d, 36, 95) + gm_sb(d, 37, 103) + gm_sb(d, 38, 97) + gm_sb(d, 39, 116) in
  let a10 = gm_sb(d, 40, 101) + gm_sb(d, 41, 46) + gm_sb(d, 42, 101) + gm_sb(d, 43, 108) in
  let a11 = gm_sb(d, 44, 102) + gm_sb(d, 45, 0) in
  45 + ((a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10 + a11) & 0);
effect(mmap) fn gm_p5_w_gov_elf(d:int) -> int =
  let a0 = gm_sb(d, 0, 47) + gm_sb(d, 1, 46) + gm_sb(d, 2, 103) + gm_sb(d, 3, 115) in
  let a1 = gm_sb(d, 4, 45) + gm_sb(d, 5, 99) + gm_sb(d, 6, 97) + gm_sb(d, 7, 99) in
  let a2 = gm_sb(d, 8, 104) + gm_sb(d, 9, 101) + gm_sb(d, 10, 47) + gm_sb(d, 11, 99) in
  let a3 = gm_sb(d, 12, 97) + gm_sb(d, 13, 115) + gm_sb(d, 14, 47) + gm_sb(d, 15, 111) in
  let a4 = gm_sb(d, 16, 102) + gm_sb(d, 17, 102) + gm_sb(d, 18, 105) + gm_sb(d, 19, 99) in
  let a5 = gm_sb(d, 20, 101) + gm_sb(d, 21, 95) + gm_sb(d, 22, 109) + gm_sb(d, 23, 97) in
  let a6 = gm_sb(d, 24, 110) + gm_sb(d, 25, 97) + gm_sb(d, 26, 103) + gm_sb(d, 27, 101) in
  let a7 = gm_sb(d, 28, 114) + gm_sb(d, 29, 115) + gm_sb(d, 30, 95) + gm_sb(d, 31, 111) in
  let a8 = gm_sb(d, 32, 115) + gm_sb(d, 33, 95) + gm_sb(d, 34, 109) + gm_sb(d, 35, 97) in
  let a9 = gm_sb(d, 36, 105) + gm_sb(d, 37, 110) + gm_sb(d, 38, 46) + gm_sb(d, 39, 101) in
  let a10 = gm_sb(d, 40, 108) + gm_sb(d, 41, 102) + gm_sb(d, 42, 0) in
  42 + ((a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10) & 0);
effect(mmap) fn gm_p5_w_toa_elf(d:int) -> int =
  let a0 = gm_sb(d, 0, 47) + gm_sb(d, 1, 46) + gm_sb(d, 2, 103) + gm_sb(d, 3, 115) in
  let a1 = gm_sb(d, 4, 45) + gm_sb(d, 5, 99) + gm_sb(d, 6, 97) + gm_sb(d, 7, 99) in
  let a2 = gm_sb(d, 8, 104) + gm_sb(d, 9, 101) + gm_sb(d, 10, 47) + gm_sb(d, 11, 99) in
  let a3 = gm_sb(d, 12, 97) + gm_sb(d, 13, 115) + gm_sb(d, 14, 47) + gm_sb(d, 15, 116) in
  let a4 = gm_sb(d, 16, 101) + gm_sb(d, 17, 110) + gm_sb(d, 18, 100) + gm_sb(d, 19, 101) in
  let a5 = gm_sb(d, 20, 114) + gm_sb(d, 21, 95) + gm_sb(d, 22, 111) + gm_sb(d, 23, 102) in
  let a6 = gm_sb(d, 24, 102) + gm_sb(d, 25, 101) + gm_sb(d, 26, 114) + gm_sb(d, 27, 95) in
  let a7 = gm_sb(d, 28, 97) + gm_sb(d, 29, 117) + gm_sb(d, 30, 116) + gm_sb(d, 31, 104) in
  let a8 = gm_sb(d, 32, 111) + gm_sb(d, 33, 114) + gm_sb(d, 34, 105) + gm_sb(d, 35, 116) in
  let a9 = gm_sb(d, 36, 121) + gm_sb(d, 37, 95) + gm_sb(d, 38, 99) + gm_sb(d, 39, 111) in
  let a10 = gm_sb(d, 40, 110) + gm_sb(d, 41, 116) + gm_sb(d, 42, 114) + gm_sb(d, 43, 97) in
  let a11 = gm_sb(d, 44, 99) + gm_sb(d, 45, 116) + gm_sb(d, 46, 46) + gm_sb(d, 47, 101) in
  let a12 = gm_sb(d, 48, 108) + gm_sb(d, 49, 102) + gm_sb(d, 50, 0) in
  50 + ((a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10 + a11 + a12) & 0);
effect(mmap) fn gm_p5_w_in_tmp(d:int) -> int =
  let a0 = gm_sb(d, 0, 47) + gm_sb(d, 1, 116) + gm_sb(d, 2, 109) + gm_sb(d, 3, 112) in
  let a1 = gm_sb(d, 4, 47) + gm_sb(d, 5, 103) + gm_sb(d, 6, 115) + gm_sb(d, 7, 45) in
  let a2 = gm_sb(d, 8, 112) + gm_sb(d, 9, 53) + gm_sb(d, 10, 45) + gm_sb(d, 11, 105) in
  let a3 = gm_sb(d, 12, 110) + gm_sb(d, 13, 46) + gm_sb(d, 14, 98) + gm_sb(d, 15, 105) in
  let a4 = gm_sb(d, 16, 110) + gm_sb(d, 17, 0) in
  17 + ((a0 + a1 + a2 + a3 + a4) & 0);
effect(mmap) fn gm_p5_w_out_tmp(d:int) -> int =
  let a0 = gm_sb(d, 0, 47) + gm_sb(d, 1, 116) + gm_sb(d, 2, 109) + gm_sb(d, 3, 112) in
  let a1 = gm_sb(d, 4, 47) + gm_sb(d, 5, 103) + gm_sb(d, 6, 115) + gm_sb(d, 7, 45) in
  let a2 = gm_sb(d, 8, 112) + gm_sb(d, 9, 53) + gm_sb(d, 10, 45) + gm_sb(d, 11, 111) in
  let a3 = gm_sb(d, 12, 117) + gm_sb(d, 13, 116) + gm_sb(d, 14, 46) + gm_sb(d, 15, 98) in
  let a4 = gm_sb(d, 16, 105) + gm_sb(d, 17, 110) + gm_sb(d, 18, 0) in
  18 + ((a0 + a1 + a2 + a3 + a4) & 0);
effect(mmap) fn gm_p5_w_null_tmp(d:int) -> int =
  let a0 = gm_sb(d, 0, 47) + gm_sb(d, 1, 116) + gm_sb(d, 2, 109) + gm_sb(d, 3, 112) in
  let a1 = gm_sb(d, 4, 47) + gm_sb(d, 5, 103) + gm_sb(d, 6, 115) + gm_sb(d, 7, 45) in
  let a2 = gm_sb(d, 8, 112) + gm_sb(d, 9, 53) + gm_sb(d, 10, 45) + gm_sb(d, 11, 110) in
  let a3 = gm_sb(d, 12, 117) + gm_sb(d, 13, 108) + gm_sb(d, 14, 108) + gm_sb(d, 15, 46) in
  let a4 = gm_sb(d, 16, 116) + gm_sb(d, 17, 120) + gm_sb(d, 18, 116) + gm_sb(d, 19, 0) in
  19 + ((a0 + a1 + a2 + a3 + a4) & 0);
effect(write) fn gm_new_w_kit_test(fd:int, dx:int, dx_len:int) -> int =
  let _p0a = sys_write(fd, "// Pure-GS std/kit test (run: sh scripts/gs test ", 49) in
  let _p0b = sys_write(fd, dx, dx_len) in
  let _p0c = sys_write(fd, ")\n", 2) in
  let _p1 = sys_write(fd, "import std/kit\n", 15) in
  let _p2 = sys_write(fd, "\n", 1) in
  let _p3 = sys_write(fd, "fn sample_add(a:int, b:int) -> int = a + b;\n", 44) in
  let _p4 = sys_write(fd, "\n", 1) in
  let _p5 = sys_write(fd, "effect(mmap, write)\n", 20) in
  let _p6 = sys_write(fd, "fn main() -> int =\n", 19) in
  let _p7 = sys_write(fd, "  let mem = k_fx_mmap(16384) in\n", 32) in
  let _p8 = sys_write(fd, "  let a = arena_init(mem, 16384) in\n", 36) in
  let _p9 = sys_write(fd, "  let st = arena_alloc(a, 64) in\n", 33) in
  let _p10 = sys_write(fd, "  let out = arena_alloc(a, 1024) in\n", 36) in
  let _p11 = sys_write(fd, "  let nm = arena_alloc(a, 16) in\n", 33) in
  let _p12 = sys_write(fd, "  let _n = k_pz(nm, k_p4(nm, 0, 97, 100, 100, 49)) in\n", 54) in
  let _p13 = sys_write(fd, "  let _i = test_init(st + (_n & 0)) in\n", 39) in
  let _p14 = sys_write(fd, "  let _a1 = assert_eq(st + (_i & 0), out, sample_add(20, 22), 42, nm) in\n", 73) in
  let _p15 = sys_write(fd, "  test_finish(st + (_a1 & 0), out);\n", 36) in
  16 + ((_p0a + _p0b + _p0c + _p1 + _p2 + _p3 + _p4 + _p5 + _p6 + _p7 + _p8 + _p9 + _p10 + _p11 + _p12 + _p13 + _p14 + _p15) & 0);
effect(write) fn gm_new_w_kit_script(fd:int, dx:int, dx_len:int) -> int =
  let _p0a = sys_write(fd, "// Pure-GS std/kit CLI script (run: sh scripts/gs run ", 54) in
  let _p0b = sys_write(fd, dx, dx_len) in
  let _p0c = sys_write(fd, ")\n", 2) in
  let _p1 = sys_write(fd, "import std/kit\n", 15) in
  let _p2 = sys_write(fd, "\n", 1) in
  let _p3 = sys_write(fd, "effect(mmap, write)\n", 20) in
  let _p4 = sys_write(fd, "fn main() -> int =\n", 19) in
  let _p5 = sys_write(fd, "  let mem = k_fx_mmap(4096) in\n", 31) in
  let _p6 = sys_write(fd, "  let _0 = k_p2(mem, 0, 79, 75) in\n", 35) in
  let _p7 = sys_write(fd, "  let _1 = ksb(mem + (_0 & 0), 2, 10) in\n", 41) in
  let _p8 = sys_write(fd, "  let _w = k_print_buf(mem + (_1 & 0), 3, mem + 64) in\n", 55) in
  let _p9 = sys_write(fd, "  0 + (_w & 0);\n", 16) in
  10 + ((_p0a + _p0b + _p0c + _p1 + _p2 + _p3 + _p4 + _p5 + _p6 + _p7 + _p8 + _p9) & 0);
effect(write) fn gm_new_w_test(fd:int, dx:int, dx_len:int) -> int =
  let _p0 = sys_write(fd, "// Pure-GS test skeleton (gs-seed compatible, zero-libc)\n", 57) in
  let _p1a = sys_write(fd, "// Run: sh scripts/gs test ", 27) in
  let _p1b = sys_write(fd, dx, dx_len) in
  let _p1c = sys_write(fd, "\n", 1) in
  let _p2 = sys_write(fd, "\n", 1) in
  let _p3 = sys_write(fd, "fn check_add(a:int, b:int, expect:int) -> int =\n", 48) in
  let _p4 = sys_write(fd, "  (a + b == expect ? 1 : 0);\n", 29) in
  let _p5 = sys_write(fd, "\n", 1) in
  let _p6 = sys_write(fd, "fn check_mul(a:int, b:int, expect:int) -> int =\n", 48) in
  let _p7 = sys_write(fd, "  (a * b == expect ? 1 : 0);\n", 29) in
  let _p8 = sys_write(fd, "\n", 1) in
  let _p9 = sys_write(fd, "fn main_test(x:int) -> int =\n", 29) in
  let _p10 = sys_write(fd, "  let ok =\n", 11) in
  let _p11 = sys_write(fd, "    check_add(20, 22, 42) +\n", 28) in
  let _p12 = sys_write(fd, "    check_mul(6, 7, 42) +\n", 26) in
  let _p13 = sys_write(fd, "    (x == 0 ? 1 : 1) in\n", 24) in
  let _p14 = sys_write(fd, "  let expected = 3 in\n", 22) in
  let _p15 = sys_write(fd, "  (ok == expected ? 0 : (expected - ok));\n", 42) in
  16 + ((_p0 + _p1a + _p1b + _p1c + _p2 + _p3 + _p4 + _p5 + _p6 + _p7 + _p8 + _p9 + _p10 + _p11 + _p12 + _p13 + _p14 + _p15) & 0);
effect(write) fn gm_new_w_tool(fd:int, dx:int, dx_len:int) -> int =
  let _p0 = sys_write(fd, "// Pure-GS CLI tool skeleton (gs-seed CLI auto-detect, zero-libc)\n", 66) in
  let _p1 = sys_write(fd, "// Effects: fs_ro (use effect(fs_ro|fs_rw|proc), not effect(io))\n", 65) in
  let _p2a = sys_write(fd, "// Run: sh scripts/gs run ", 26) in
  let _p2b = sys_write(fd, dx, dx_len) in
  let _p2c = sys_write(fd, " [args...]\n", 11) in
  let _p3 = sys_write(fd, "\n", 1) in
  let _p4 = sys_write(fd, "fn check_argc(argc:int) -> int =\n", 33) in
  let _p5 = sys_write(fd, "  (argc >= 1 ? 0 : 1);\n", 23) in
  let _p6 = sys_write(fd, "\n", 1) in
  let _p7 = sys_write(fd, "fn main(argc:int, argv:int) -> int =\n", 37) in
  let _p8 = sys_write(fd, "  let dummy = (argv == 0 ? 0 : 0) in\n", 37) in
  let _p9 = sys_write(fd, "  check_argc(argc + dummy);\n", 28) in
  10 + ((_p0 + _p1 + _p2a + _p2b + _p2c + _p3 + _p4 + _p5 + _p6 + _p7 + _p8 + _p9) & 0);
effect(write) fn gm_new_w_script(fd:int, dx:int, dx_len:int) -> int =
  let _p0 = sys_write(fd, "// Pure-GS script skeleton (gs-seed compatible, zero-libc)\n", 59) in
  let _p1a = sys_write(fd, "// Run: sh scripts/gs run ", 26) in
  let _p1b = sys_write(fd, dx, dx_len) in
  let _p1c = sys_write(fd, "\n", 1) in
  let _p2 = sys_write(fd, "\n", 1) in
  let _p3 = sys_write(fd, "fn compute(a:int, b:int) -> int =\n", 34) in
  let _p4 = sys_write(fd, "  a * 2 + b;\n", 13) in
  let _p5 = sys_write(fd, "\n", 1) in
  let _p6 = sys_write(fd, "fn is_valid(v:int) -> int =\n", 28) in
  let _p7 = sys_write(fd, "  (v >= 0 ? 1 : 0);\n", 20) in
  let _p8 = sys_write(fd, "\n", 1) in
  let _p9 = sys_write(fd, "fn main(x:int) -> int =\n", 24) in
  let _p10 = sys_write(fd, "  let res = compute(20, 2) + x in\n", 34) in
  let _p11 = sys_write(fd, "  let ok = is_valid(res) in\n", 28) in
  let _p12 = sys_write(fd, "  (ok == 1 ? 0 : 1);\n", 21) in
  13 + ((_p0 + _p1a + _p1b + _p1c + _p2 + _p3 + _p4 + _p5 + _p6 + _p7 + _p8 + _p9 + _p10 + _p11 + _p12) & 0);

effect(mmap, fs_rw, read, write, close, mkdirat, exit_group)
fn gm_do_new(mem:int, argc:int) -> int =
  let u_msg = "Usage: scripts/gs new <test|script|kit-test|kit-script|tool> <name>\n" in
  argc < 3 ? (let _w = sys_write(2, u_msg, 68) in sys_exit(2 + (_w & 0))) : (
    let k_ptr = gm_arg(mem, 2) in
    (gm_p5_is_h(k_ptr) == 1 || gm_p5_is_help(k_ptr) == 1) ? (
      let _w = sys_write(1, u_msg, 68) in sys_exit(_w >= 0 ? 0 : 1)
    ) : argc < 4 ? (
      let _w = sys_write(2, u_msg, 68) in sys_exit(2 + (_w & 0))
    ) : (
      let kind_id =
        gm_p5_is_k_ktest(k_ptr) == 1 ? 1 :
        gm_p5_is_k_kscript(k_ptr) == 1 ? 2 :
        gm_p5_is_k_test(k_ptr) == 1 ? 3 :
        gm_p5_is_k_tool(k_ptr) == 1 ? 4 :
        gm_p5_is_k_script(k_ptr) == 1 ? 5 : 0 in
      kind_id == 0 ? (
        let _w = sys_write(2, "GS_NEW=FAIL unknown kind '", 26) + sys_write(2, k_ptr, gm_p5_strlen(mem, k_ptr)) + sys_write(2, "'\n", 2) in
        sys_exit(2 + (_w & 0))
      ) : (
        let name_ptr = gm_arg(mem, 3) in
        let nlen = gm_p5_strlen(mem, name_ptr) in
        let dx = mem + 4096 in
        let u0 = gm_copy_bytes(mem, dx, 0, name_ptr, nlen) in
        let dx_len = gm_p5_ends_gs(name_ptr, nlen) == 1 ? (
          let u1 = gm_sb(dx, nlen, 0) in nlen + ((u0 + u1) & 0)
        ) : (
          let u1 = gm_sb(dx, nlen, 46) + gm_sb(dx, nlen + 1, 103) + gm_sb(dx, nlen + 2, 115) + gm_sb(dx, nlen + 3, 0) in
          nlen + 3 + ((u0 + u1) & 0)
        ) in
        gm_p5_exists(dx) == 1 ? (
          let _w = sys_write(2, "GS_NEW=FAIL exists=", 19) + sys_write(2, dx, dx_len) + sys_write(2, "\n", 1) in
          sys_exit(1 + (_w & 0))
        ) : (
          let ddir = mem + 5120 in
          let dl = gm_p5_dirname(mem, dx, dx_len, ddir) in
          let _mk = dl > 0 ? gm_ev_mkdir_p(mem, ddir) : 0 in
          let fd = sys_openat((0 - 100), dx + (_mk & 0), 577, 420) in
          fd < 0 ? (
            let _w = sys_write(2, "GS_NEW=FAIL open=", 17) + sys_write(2, dx, dx_len) + sys_write(2, "\n", 1) in
            sys_exit(1 + (_w & 0))
          ) : (
            let lcnt =
              kind_id == 1 ? gm_new_w_kit_test(fd, dx, dx_len) :
              kind_id == 2 ? gm_new_w_kit_script(fd, dx, dx_len) :
              kind_id == 3 ? gm_new_w_test(fd, dx, dx_len) :
              kind_id == 4 ? gm_new_w_tool(fd, dx, dx_len) :
              gm_new_w_script(fd, dx, dx_len) in
            let _cl = sys_close(fd) in
            let _w = sys_write(1, "GS_NEW=OK kind=", 15) +
                     sys_write(1, k_ptr, gm_p5_strlen(mem, k_ptr)) +
                     sys_write(1, " file=", 6) + sys_write(1, dx, dx_len) +
                     sys_write(1, " lines=", 7) + gm_p5_write_i64(1, mem, mem + 6144, lcnt + (_cl & 0)) +
                     sys_write(1, "\n", 1) in
            sys_exit(_w >= 0 ? 0 : 1)
          )
        )
      )
    )
  );

effect(mmap) fn gm_ps_init_paths(mem:int, root_ptr:int) -> int =
  let u = gm_ev_init_consts(mem) +
          gm_p5_w_f_m1(mem + 880) + gm_p5_w_f_8(mem + 896) + gm_p5_w_f_1(mem + 912) +
          gm_p5_w_f_0(mem + 928) + gm_p5_w_f_12(mem + 944) +
          gm_p5_w_pdir_xray(mem + 3200) + gm_p5_w_pdir_gate(mem + 3400) +
          gm_p5_w_cas_xray(mem + 3600) + gm_p5_w_cas_gate(mem + 3800) +
          gm_p5_w_in_tmp(mem + 6144) + gm_p5_w_out_tmp(mem + 6208) + gm_p5_w_null_tmp(mem + 5632) in
  let _ws = gm_ev_w_seed_sfx(mem + 3000) + gm_ev_w_cas_sfx(mem + 3080) in
  let _s = gm_ev_join(mem, mem + 2560, root_ptr, mem + 3000 + (_ws & 0)) in
  let _c = gm_ev_join(mem, mem + 2816, root_ptr, mem + 3080) in
  let _sx = gm_ev_join(mem, mem + 4096, root_ptr, mem + 3200) in
  let _sg = gm_ev_join(mem, mem + 4608, root_ptr, mem + 3400) in
  let _bx = gm_ev_join(mem, mem + 5120, root_ptr, mem + 3600) in
  let _bg = gm_ev_join(mem, mem + 5376, root_ptr, mem + 3800) in
  let _e = gm_put_u64_le(mem + 2048, 0, 0) in
  (u + _s + _c + _sx + _sg + _bx + _bg + _e) & 0;

effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group)
fn gm_ps_ensure_cas(mem:int) -> int =
  let need_x = gm_p5_exists(mem + 5120) == 0 ? 1 : 0 in
  let need_g = gm_p5_exists(mem + 5376) == 0 ? 1 : 0 in
  (need_x == 0 && need_g == 0) ? 0 : (
    gm_p5_exists(mem + 2560) == 0 ? (
      let _w = sys_write(2, "PROOF_GATE=FAIL reason=MISSING_SEED seed=", 41) + gm_err_nl(mem + 2560) in 1 + (_w & 0)
    ) : (
      let _mk = gm_ev_mkdir_p(mem, mem + 2816) in
      let rx = need_x == 1 ? gm_p5_compile_cas(mem, mem + 2560 + (_mk & 0), mem + 4096, mem + 5120, mem + 880, mem + 928, mem + 896) : 0 in
      rx != 0 ? (let _w = sys_write(2, "PROOF_GATE=FAIL reason=COMPILE_XRAY_SUMMARY\n", 44) in 1 + (_w & 0)) : (
        let rg = need_g == 1 ? gm_p5_compile_cas(mem, mem + 2560, mem + 4608, mem + 5376, mem + 880, mem + 928, mem + 944) : 0 in
        rg != 0 ? (let _w = sys_write(2, "PROOF_GATE=FAIL reason=COMPILE_BL051_GATE\n", 42) in 1 + (_w & 0)) : 0
      )
    )
  );

effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group)
fn gm_ps_verify(mem:int, argc:int, base:int) -> int =
  let narg = argc - base in
  narg < 8 ? (
    let _w = sys_write(2, "PROOF_GATE=FAIL code=2 reason=MISSING_RECEIPT_ARGS need>=8 got=", 63) +
             gm_p5_write_i64(2, mem, mem + 7000, narg) + sys_write(2, "\n", 1) in 2 + (_w & 0)
  ) : (
    let ib = mem + 32768 in
    let u0 = gm_put_u64_le(ib, 0, 1) in
    let a_op = gm_arg(mem, base) in
    let a_sym = gm_arg(mem, base + 1) in
    let a_law = gm_arg(mem, base + 2) in
    let a_eff = gm_arg(mem, base + 3) in
    let a_bpf = gm_arg(mem, base + 4) in
    let a_rep = gm_arg(mem, base + 5) in
    let a_all = gm_arg(mem, base + 6) in
    let a_tag = gm_arg(mem, base + 7) in
    let ok8 = gm_p5_is_uint(mem, a_op) + gm_p5_is_uint(mem, a_sym) + gm_p5_is_uint(mem, a_law) + gm_p5_is_uint(mem, a_eff) +
              gm_p5_is_uint(mem, a_bpf) + gm_p5_is_uint(mem, a_rep) + gm_p5_is_uint(mem, a_all) + gm_p5_is_uint(mem, a_tag) in
    ok8 != 8 ? (let _w = sys_write(2, "PROOF_GATE=FAIL code=2 reason=INVALID_RECEIPT_ARG\n", 50) in 2 + (_w & 0)) : (
      let v_op = gm_ev_pdec(mem, a_op) in
      let v_sym = gm_ev_pdec(mem, a_sym) in
      let v_law = gm_ev_pdec(mem, a_law) in
      let v_eff = gm_ev_pdec(mem, a_eff) in
      let v_bpf = gm_ev_pdec(mem, a_bpf) in
      let v_rep = gm_ev_pdec(mem, a_rep) in
      let v_all = gm_ev_pdec(mem, a_all) in
      let v_tag = gm_ev_pdec(mem, a_tag) in
      let v_alo = narg >= 9 ? gm_ev_pdec(mem, gm_arg(mem, base + 8)) : 258 in
      let v_ahi = narg >= 10 ? gm_ev_pdec(mem, gm_arg(mem, base + 9)) : 0 in
      let v_cfg = narg >= 11 ? gm_ev_pdec(mem, gm_arg(mem, base + 10)) : 2059 in
      let u1 = gm_put_u64_le(ib, 8, v_op) + gm_put_u64_le(ib, 16, v_sym) + gm_put_u64_le(ib, 24, v_law) +
               gm_put_u64_le(ib, 32, v_eff) + gm_put_u64_le(ib, 40, v_bpf) + gm_put_u64_le(ib, 48, v_rep) +
               gm_put_u64_le(ib, 56, v_all) + gm_put_u64_le(ib, 64, v_tag) + gm_put_u64_le(ib, 72, v_alo) +
               gm_put_u64_le(ib, 80, v_ahi) + gm_put_u64_le(ib, 88, v_cfg) in
      let rc = gm_p5_run_le64(mem, mem + 5376 + ((u0 + u1) & 0), 12, ib, mem + 6144, mem + 6208, mem + 33000) in
      let _rm = sys_unlinkat((0 - 100), mem + 6144, 0) + sys_unlinkat((0 - 100), mem + 6208, 0) in
      rc == (0 - 999999) ? (let _w = sys_write(2, "PROOF_GATE=FAIL code=1 reason=EXEC_ERROR\n", 41) in 1 + ((_w + _rm) & 0)) :
      rc != 0 ? (
        let _w = sys_write(2, "PROOF_GATE=FAIL code=", 21) + gm_p5_write_i64(2, mem, mem + 7000, rc) +
                 sys_write(2, " symbol_h=", 10) + gm_p5_write_i64(2, mem, mem + 7000, v_sym) +
                 sys_write(2, " eff_mask=", 10) + gm_p5_write_i64(2, mem, mem + 7000, v_eff) +
                 sys_write(2, " law_h=", 7) + gm_p5_write_i64(2, mem, mem + 7000, v_law) +
                 sys_write(2, " bpf_dig=", 9) + gm_p5_write_i64(2, mem, mem + 7000, v_bpf) + sys_write(2, "\n", 1) in
        rc + ((_w + _rm) & 0)
      ) : (
        let _w = sys_write(1, "PROOF_GATE=PASS\top_kind=", 24) + gm_p5_write_i64(1, mem, mem + 7000, v_op) +
                 sys_write(1, "\tsymbol_h=", 10) + gm_p5_write_i64(1, mem, mem + 7000, v_sym) +
                 sys_write(1, "\teff_mask=", 10) + gm_p5_write_i64(1, mem, mem + 7000, v_eff) +
                 sys_write(1, "\tlaw_h=", 7) + gm_p5_write_i64(1, mem, mem + 7000, v_law) +
                 sys_write(1, "\tbpf_dig=", 9) + gm_p5_write_i64(1, mem, mem + 7000, v_bpf) + sys_write(1, "\n", 1) in
        (_w + _rm) & 0
      )
    )
  );

effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group)
fn gm_ps_tag(mem:int, argc:int, base:int) -> int =
  let narg = argc - base in
  narg < 6 ? (
    let _w = sys_write(2, "PROOF_GATE=FAIL code=2 reason=MISSING_TAG_ARGS need>=6 got=", 59) +
             gm_p5_write_i64(2, mem, mem + 7000, narg) + sys_write(2, "\n", 1) in 2 + (_w & 0)
  ) : (
    let ib = mem + 32768 in
    let u0 = gm_put_u64_le(ib, 0, 2) in
    let a_op = gm_arg(mem, base) in
    let a_sym = gm_arg(mem, base + 1) in
    let a_law = gm_arg(mem, base + 2) in
    let a_eff = gm_arg(mem, base + 3) in
    let a_bpf = gm_arg(mem, base + 4) in
    let a_rep = gm_arg(mem, base + 5) in
    let ok6 = gm_p5_is_uint(mem, a_op) + gm_p5_is_uint(mem, a_sym) + gm_p5_is_uint(mem, a_law) +
              gm_p5_is_uint(mem, a_eff) + gm_p5_is_uint(mem, a_bpf) + gm_p5_is_uint(mem, a_rep) in
    ok6 != 6 ? (let _w = sys_write(2, "PROOF_GATE=FAIL code=2 reason=INVALID_TAG_ARG\n", 46) in 2 + (_w & 0)) : (
      let v_alo = narg >= 7 ? gm_ev_pdec(mem, gm_arg(mem, base + 6)) : 258 in
      let v_ahi = narg >= 8 ? gm_ev_pdec(mem, gm_arg(mem, base + 7)) : 0 in
      let v_cfg = narg >= 9 ? gm_ev_pdec(mem, gm_arg(mem, base + 8)) : 2059 in
      let u1 = gm_put_u64_le(ib, 8, gm_ev_pdec(mem, a_op)) + gm_put_u64_le(ib, 16, gm_ev_pdec(mem, a_sym)) +
               gm_put_u64_le(ib, 24, gm_ev_pdec(mem, a_law)) + gm_put_u64_le(ib, 32, gm_ev_pdec(mem, a_eff)) +
               gm_put_u64_le(ib, 40, gm_ev_pdec(mem, a_bpf)) + gm_put_u64_le(ib, 48, gm_ev_pdec(mem, a_rep)) +
               gm_put_u64_le(ib, 56, 504) + gm_put_u64_le(ib, 64, 0) +
               gm_put_u64_le(ib, 72, v_alo) + gm_put_u64_le(ib, 80, v_ahi) + gm_put_u64_le(ib, 88, v_cfg) in
      let rv = gm_p5_run_le64(mem, mem + 5376 + ((u0 + u1) & 0), 12, ib, mem + 6144, mem + 6208, mem + 33000) in
      let _rm = sys_unlinkat((0 - 100), mem + 6144, 0) + sys_unlinkat((0 - 100), mem + 6208, 0) in
      rv == (0 - 999999) ? (let _w = sys_write(2, "PROOF_GATE=FAIL code=1 reason=TAG_EXEC_ERROR\n", 45) in 1 + ((_w + _rm) & 0)) : (
        let _w = gm_p5_write_i64(1, mem, mem + 7000, rv) + sys_write(1, "\n", 1) in (_w + _rm) & 0
      )
    )
  );

effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group)
fn gm_ps_selftest(mem:int) -> int =
  let ib = mem + 32768 in
  let z = gm_ev_zero(ib, 96) in
  let xrc = gm_p5_run_le64(mem, mem + 5120 + (z & 0), 8, ib, mem + 6144, mem + 6208, mem + 33000) in
  let grc = gm_p5_run_le64(mem, mem + 5376, 12, ib, mem + 6144, mem + 6208, mem + 33000) in
  let _rm = sys_unlinkat((0 - 100), mem + 6144, 0) + sys_unlinkat((0 - 100), mem + 6208, 0) in
  xrc == (0 - 999999) ? (let _w = sys_write(2, "PROOF_GATE=FAIL code=1 reason=XRAY_EXEC_ERROR\n", 46) in 1 + ((_w + _rm) & 0)) :
  grc == (0 - 999999) ? (let _w = sys_write(2, "PROOF_GATE=FAIL code=1 reason=BL051_EXEC_ERROR\n", 47) in 1 + ((_w + _rm) & 0)) :
  (xrc != 0 || grc != 0) ? (
    let _w = sys_write(2, "PROOF_GATE=FAIL xray_selftest=", 30) + gm_p5_write_i64(2, mem, mem + 7000, xrc) +
             sys_write(2, " bl051_selftest=", 16) + gm_p5_write_i64(2, mem, mem + 7000, grc) + sys_write(2, "\n", 1) in
    1 + ((_w + _rm) & 0)
  ) : (
    let _w = sys_write(1, "PROOF_GATE=PASS\txray_selftest=0\tbl051_selftest=0\n", 49) in (_w + _rm) & 0
  );

effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group)
fn gm_do_proof_summary(mem:int, argc:int) -> int =
  let has_root = (argc >= 4 && gm_p5_is_root(gm_arg(mem, 2)) == 1) ? 1 : 0 in
  let base = has_root == 1 ? 4 : 2 in
  let root_ptr = has_root == 1 ? gm_arg(mem, 3) : (let u = gm_sb(mem + 600, 0, 46) + gm_sb(mem + 600, 1, 0) in mem + 600 + (u & 0)) in
  let _ip = gm_ps_init_paths(mem, root_ptr) in
  let ec = gm_ps_ensure_cas(mem + (_ip & 0)) in
  ec != 0 ? sys_exit(ec) : (
    argc <= base ? sys_exit(gm_ps_selftest(mem)) : (
      let sub = gm_arg(mem, base) in
      gm_p5_is_raw(sub) == 1 ? gm_exec_target(mem, mem + 5120, argc, base + 1) :
      gm_p5_is_verify(sub) == 1 ? sys_exit(gm_ps_verify(mem, argc, base + 1)) :
      gm_p5_is_tag(sub) == 1 ? sys_exit(gm_ps_tag(mem, argc, base + 1)) :
      sys_exit(gm_ps_selftest(mem))
    )
  );

effect(mmap) fn gm_om_init_paths(mem:int, root_ptr:int) -> int =
  let u = gm_ev_init_consts(mem) +
          gm_p5_w_f_m1(mem + 880) + gm_p5_w_f_8(mem + 896) + gm_p5_w_f_1(mem + 912) +
          gm_p5_w_f_0(mem + 928) + gm_p5_w_f_12(mem + 944) +
          gm_p5_w_om_src(mem + 3200) + gm_p5_w_gov_src(mem + 3400) + gm_p5_w_toa_src(mem + 3600) +
          gm_p5_w_om_elf(mem + 3800) + gm_p5_w_gov_elf(mem + 3920) + gm_p5_w_toa_elf(mem + 4020) +
          gm_p5_w_in_tmp(mem + 6144) + gm_p5_w_out_tmp(mem + 6208) + gm_p5_w_null_tmp(mem + 5632) in
  let _ws = gm_ev_w_seed_sfx(mem + 3000) + gm_ev_w_cas_sfx(mem + 3080) in
  let _s = gm_ev_join(mem, mem + 2560, root_ptr, mem + 3000 + (_ws & 0)) in
  let _c = gm_ev_join(mem, mem + 2816, root_ptr, mem + 3080) in
  let _s1 = gm_ev_join(mem, mem + 4096, root_ptr, mem + 3200) in
  let _s2 = gm_ev_join(mem, mem + 4352, root_ptr, mem + 3400) in
  let _s3 = gm_ev_join(mem, mem + 4608, root_ptr, mem + 3600) in
  let _b1 = gm_ev_join(mem, mem + 4864, root_ptr, mem + 3800) in
  let _b2 = gm_ev_join(mem, mem + 5120, root_ptr, mem + 3920) in
  let _b3 = gm_ev_join(mem, mem + 5376, root_ptr, mem + 4020) in
  let _e = gm_put_u64_le(mem + 2048, 0, 0) in
  (u + _s + _c + _s1 + _s2 + _s3 + _b1 + _b2 + _b3 + _e) & 0;

effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group)
fn gm_om_ensure_cas(mem:int) -> int =
  let n1 = gm_p5_exists(mem + 4864) == 0 ? 1 : 0 in
  let n2 = gm_p5_exists(mem + 5120) == 0 ? 1 : 0 in
  let n3 = gm_p5_exists(mem + 5376) == 0 ? 1 : 0 in
  (n1 == 0 && n2 == 0 && n3 == 0) ? 0 : (
    gm_p5_exists(mem + 2560) == 0 ? (
      let _w = sys_write(2, "OFFICE_MATH_GATE=FAIL reason=MISSING_SEED\n", 42) in 1 + (_w & 0)
    ) : (
      let _mk = gm_ev_mkdir_p(mem, mem + 2816) in
      let r1 = n1 == 1 ? gm_p5_compile_cas(mem, mem + 2560 + (_mk & 0), mem + 4096, mem + 4864, mem + 880, mem + 928, mem + 944) : 0 in
      r1 != 0 ? (let _w = sys_write(2, "OFFICE_MATH_GATE=FAIL reason=COMPILE_OM\n", 40) in 1 + (_w & 0)) : (
        let r2 = n2 == 1 ? gm_p5_compile_cas(mem, mem + 2560, mem + 4352, mem + 5120, mem + 880, mem + 928, mem + 896) : 0 in
        r2 != 0 ? (let _w = sys_write(2, "OFFICE_MATH_GATE=FAIL reason=COMPILE_GOV\n", 41) in 1 + (_w & 0)) : (
          let r3 = n3 == 1 ? gm_p5_compile_cas(mem, mem + 2560, mem + 4608, mem + 5376, mem + 880, mem + 928, mem + 912) : 0 in
          r3 != 0 ? (let _w = sys_write(2, "OFFICE_MATH_GATE=FAIL reason=COMPILE_TOA\n", 41) in 1 + (_w & 0)) : 0
        )
      )
    )
  );

effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group)
fn gm_om_check12(mem:int, bin:int, ib:int, expect:int) -> int =
  let rc = gm_p5_run_le64(mem, bin, 12, ib, mem + 6144, mem + 6208, mem + 33000) in
  rc == expect ? 0 : (rc == (0 - 999999) ? (0 - 999999) : rc);

effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group)
fn gm_om_run_part1(mem:int) -> int =
  let ib = mem + 32768 in
  let om = mem + 4864 in
  let z0 = gm_ev_zero(ib, 96) in
  let r0 = gm_om_check12(mem, om, ib + (z0 & 0), 0) in
  r0 != 0 ? 1 : (
    let u1 = gm_put_u64_le(ib, 0, 7) + gm_put_u64_le(ib, 8, 1024) + gm_put_u64_le(ib, 16, 1024) +
             gm_put_u64_le(ib, 24, 500000) + gm_put_u64_le(ib, 32, 503715) + gm_put_u64_le(ib, 40, 2048) +
             gm_put_u64_le(ib, 48, 1003715) + gm_put_u64_le(ib, 56, 7) + gm_put_u64_le(ib, 64, 8) +
             gm_put_u64_le(ib, 72, 12345) + gm_put_u64_le(ib, 80, 12345) + gm_put_u64_le(ib, 88, 0) in
    gm_om_check12(mem, om, ib + (u1 & 0), 0) != 0 ? 2 : (
      let u2 = gm_put_u64_le(ib, 0, 8) + gm_put_u64_le(ib, 8, 10000) + gm_put_u64_le(ib, 16, 101) +
               gm_put_u64_le(ib, 24, 10) + gm_put_u64_le(ib, 32, 1) + gm_put_u64_le(ib, 40, 1) +
               gm_put_u64_le(ib, 48, 2) + gm_put_u64_le(ib, 56, 0) + gm_put_u64_le(ib, 64, 0) +
               gm_put_u64_le(ib, 72, 0) + gm_put_u64_le(ib, 80, 0) + gm_put_u64_le(ib, 88, 0) in
      gm_om_check12(mem, om, ib + (u2 & 0), 0) != 0 ? 3 : (
        let u3 = gm_put_u64_le(ib, 0, 9) + gm_put_u64_le(ib, 8, 1) + gm_put_u64_le(ib, 16, 2) +
                 gm_put_u64_le(ib, 24, 1023) + gm_put_u64_le(ib, 32, 1024) + gm_put_u64_le(ib, 40, 8) +
                 gm_put_u64_le(ib, 48, 8) + gm_put_u64_le(ib, 56, 500000) + gm_put_u64_le(ib, 64, 503715) +
                 gm_put_u64_le(ib, 72, 7) + gm_put_u64_le(ib, 80, 7) + gm_put_u64_le(ib, 88, 327691) in
        gm_om_check12(mem, om, ib + (u3 & 0), 0) != 0 ? 4 : 0
      )
    )
  );

effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group)
fn gm_om_run_part2(mem:int) -> int =
  let ib = mem + 32768 in
  let om = mem + 4864 in
  let u4 = gm_put_u64_le(ib, 0, 10) + gm_put_u64_le(ib, 8, 10) + gm_put_u64_le(ib, 16, 920) +
           gm_put_u64_le(ib, 24, 108696) + gm_put_u64_le(ib, 32, 8) + gm_put_u64_le(ib, 40, 8) +
           gm_put_u64_le(ib, 48, 8) + gm_put_u64_le(ib, 56, 10) + gm_put_u64_le(ib, 64, 10) +
           gm_put_u64_le(ib, 72, 11) + gm_put_u64_le(ib, 80, 0) + gm_put_u64_le(ib, 88, 0) in
  gm_om_check12(mem, om, ib + (u4 & 0), 0) != 0 ? 5 : (
    let u5 = gm_put_u64_le(ib, 0, 11) + gm_put_u64_le(ib, 8, 1050) + gm_put_u64_le(ib, 16, 10) +
             gm_put_u64_le(ib, 24, 11) + gm_put_u64_le(ib, 32, 2) + gm_put_u64_le(ib, 40, 500) +
             gm_put_u64_le(ib, 48, 600) + gm_put_u64_le(ib, 56, 1100) + gm_put_u64_le(ib, 64, 1) +
             gm_put_u64_le(ib, 72, 2) + gm_put_u64_le(ib, 80, 12345) + gm_put_u64_le(ib, 88, 961276032) in
    gm_om_check12(mem, om, ib + (u5 & 0), 0) != 0 ? 6 : (
      let u6 = gm_put_u64_le(ib, 0, 12) + gm_put_u64_le(ib, 8, 10000) + gm_put_u64_le(ib, 16, 250) +
               gm_put_u64_le(ib, 24, 250) + gm_put_u64_le(ib, 32, 9750) + gm_put_u64_le(ib, 40, 1) +
               gm_put_u64_le(ib, 48, 7) + gm_put_u64_le(ib, 56, 8) + gm_put_u64_le(ib, 64, 99) +
               gm_put_u64_le(ib, 72, 1) + gm_put_u64_le(ib, 80, 11111) + gm_put_u64_le(ib, 88, 22222) in
      gm_om_check12(mem, om, ib + (u6 & 0), 0) != 0 ? 7 : (
        let u7 = gm_put_u64_le(ib, 0, 13) + gm_put_u64_le(ib, 8, 101) + gm_put_u64_le(ib, 16, 101) +
                 gm_put_u64_le(ib, 24, 101) + gm_put_u64_le(ib, 32, 101) + gm_put_u64_le(ib, 40, 0) +
                 gm_put_u64_le(ib, 48, 1) + gm_put_u64_le(ib, 56, 0) + gm_put_u64_le(ib, 64, 9) +
                 gm_put_u64_le(ib, 72, 9) + gm_put_u64_le(ib, 80, 101) + gm_put_u64_le(ib, 88, 1) in
        gm_om_check12(mem, om, ib + (u7 & 0), 0) != 0 ? 8 : 0
      )
    )
  );

effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group)
fn gm_om_run_part3(mem:int) -> int =
  let ib = mem + 32768 in
  let z0 = gm_ev_zero(ib, 64) in
  let g1 = gm_p5_run_le64(mem, mem + 5120 + (z0 & 0), 8, ib, mem + 6144, mem + 6208, mem + 33000) in
  g1 != (0 - 1) ? 9 : (
    let u = gm_put_u64_le(ib, 0, 1) + gm_put_u64_le(ib, 8, 1) in
    let g2 = gm_p5_run_le64(mem, mem + 5120 + (u & 0), 8, ib, mem + 6144, mem + 6208, mem + 33000) in
    g2 != 9001 ? 10 : (
      let u2 = gm_put_u64_le(ib, 0, 0) in
      let t1 = gm_p5_run_le64(mem, mem + 5376 + (u2 & 0), 1, ib, mem + 6144, mem + 6208, mem + 33000) in
      t1 != 0 ? 11 : 0
    )
  );

effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group)
fn gm_do_office_math_gate(mem:int, argc:int) -> int =
  let has_root = (argc >= 4 && gm_p5_is_root(gm_arg(mem, 2)) == 1) ? 1 : 0 in
  let base = has_root == 1 ? 4 : 2 in
  let root_ptr = has_root == 1 ? gm_arg(mem, 3) : (let u = gm_sb(mem + 600, 0, 46) + gm_sb(mem + 600, 1, 0) in mem + 600 + (u & 0)) in
  let _ip = gm_om_init_paths(mem, root_ptr) in
  let ec = gm_om_ensure_cas(mem + (_ip & 0)) in
  ec != 0 ? sys_exit(ec) : (
    (argc > base && gm_p5_is_raw(gm_arg(mem, base)) == 1) ? gm_exec_target(mem, mem + 4864, argc, base + 1) : (
      let f1 = gm_om_run_part1(mem) in
      let f2 = f1 == 0 ? gm_om_run_part2(mem) : f1 in
      let f3 = f2 == 0 ? gm_om_run_part3(mem) : f2 in
      let _rm = sys_unlinkat((0 - 100), mem + 6144, 0) + sys_unlinkat((0 - 100), mem + 6208, 0) in
      f3 != 0 ? (
        let _w = sys_write(2, "OFFICE_MATH_GATE=FAIL step=", 27) + gm_p5_write_i64(2, mem, mem + 7000, f3) + sys_write(2, "\n", 1) in
        sys_exit(1 + ((_w + _rm) & 0))
      ) : (
        let _w = sys_write(1, "OFFICE_MATH_GATE=PASS\tselftest=0\tmig78=0\tfx_v2=0\tadv=0\tmp2f=0\tmp2g=0\tmp2h=0\tmp2i=0\tom_gov_failclosed=-1\tom_gov_emerg=9001\ttender_offer=0\n", 137) in
        sys_exit((_w + _rm) & 0)
      )
    )
  );


// =========================================================================
// Phase 5B: ci-graph (rt==19), build (rt==3), verify (rt==11)
// =========================================================================
effect(mmap) fn gm_p5b_is_cigraph(p:int) -> int =
  (gm_ub(p, 0) == 99 && gm_ub(p, 1) == 105 && gm_ub(p, 2) == 45 && gm_ub(p, 3) == 103 && gm_ub(p, 4) == 114 && gm_ub(p, 5) == 97 && gm_ub(p, 6) == 112 && gm_ub(p, 7) == 104 && gm_ub(p, 8) == 0) ? 1 : 0;
effect(mmap) fn gm_p5b_is_check(p:int) -> int =
  (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 45 && gm_ub(p, 2) == 99 && gm_ub(p, 3) == 104 && gm_ub(p, 4) == 101 && gm_ub(p, 5) == 99 && gm_ub(p, 6) == 107 && gm_ub(p, 7) == 0) ? 1 : 0;
effect(mmap) fn gm_p5b_is_verify_f(p:int) -> int =
  (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 45 && gm_ub(p, 2) == 118 && gm_ub(p, 3) == 101 && gm_ub(p, 4) == 114 && gm_ub(p, 5) == 105 && gm_ub(p, 6) == 102 && gm_ub(p, 7) == 121 && gm_ub(p, 8) == 0) ? 1 : 0;
effect(mmap) fn gm_p5b_is_affected(p:int) -> int =
  (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 45 && gm_ub(p, 2) == 97 && gm_ub(p, 3) == 102 && gm_ub(p, 4) == 102 && gm_ub(p, 5) == 101 && gm_ub(p, 6) == 99 && gm_ub(p, 7) == 116 && gm_ub(p, 8) == 101 && gm_ub(p, 9) == 100 && gm_ub(p, 10) == 0) ? 1 : 0;
effect(mmap) fn gm_p5b_is_aff_ids(p:int) -> int =
  (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 45 && gm_ub(p, 2) == 97 && gm_ub(p, 3) == 102 && gm_ub(p, 4) == 102 && gm_ub(p, 5) == 101 && gm_ub(p, 6) == 99 && gm_ub(p, 7) == 116 && gm_ub(p, 8) == 101 && gm_ub(p, 9) == 100 && gm_ub(p, 10) == 45 && gm_ub(p, 11) == 105 && gm_ub(p, 12) == 100 && gm_ub(p, 13) == 115 && gm_ub(p, 14) == 0) ? 1 : 0;
effect(mmap) fn gm_p5b_is_run_aff(p:int) -> int =
  (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 45 && gm_ub(p, 2) == 114 && gm_ub(p, 3) == 117 && gm_ub(p, 4) == 110 && gm_ub(p, 5) == 45 && gm_ub(p, 6) == 97 && gm_ub(p, 7) == 102 && gm_ub(p, 8) == 102 && gm_ub(p, 9) == 101 && gm_ub(p, 10) == 99 && gm_ub(p, 11) == 116 && gm_ub(p, 12) == 101 && gm_ub(p, 13) == 100 && gm_ub(p, 14) == 0) ? 1 : 0;
effect(mmap) fn gm_p5b_is_dry_run(p:int) -> int =
  (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 45 && gm_ub(p, 2) == 100 && gm_ub(p, 3) == 114 && gm_ub(p, 4) == 121 && gm_ub(p, 5) == 45 && gm_ub(p, 6) == 114 && gm_ub(p, 7) == 117 && gm_ub(p, 8) == 110 && gm_ub(p, 9) == 0) ? 1 : 0;
effect(mmap) fn gm_p5b_is_all(p:int) -> int =
  (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 45 && gm_ub(p, 2) == 97 && gm_ub(p, 3) == 108 && gm_ub(p, 4) == 108 && gm_ub(p, 5) == 0) ? 1 : 0;
effect(mmap) fn gm_p5b_is_nightly(p:int) -> int =
  (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 45 && gm_ub(p, 2) == 110 && gm_ub(p, 3) == 105 && gm_ub(p, 4) == 103 && gm_ub(p, 5) == 104 && gm_ub(p, 6) == 116 && gm_ub(p, 7) == 108 && gm_ub(p, 8) == 121 && gm_ub(p, 9) == 0) ? 1 : 0;
effect(mmap) fn gm_p5b_is_all_ids(p:int) -> int =
  (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 45 && gm_ub(p, 2) == 97 && gm_ub(p, 3) == 108 && gm_ub(p, 4) == 108 && gm_ub(p, 5) == 45 && gm_ub(p, 6) == 105 && gm_ub(p, 7) == 100 && gm_ub(p, 8) == 115 && gm_ub(p, 9) == 0) ? 1 : 0;
effect(mmap) fn gm_p5b_is_nightly_ids(p:int) -> int =
  (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 45 && gm_ub(p, 2) == 110 && gm_ub(p, 3) == 105 && gm_ub(p, 4) == 103 && gm_ub(p, 5) == 104 && gm_ub(p, 6) == 116 && gm_ub(p, 7) == 108 && gm_ub(p, 8) == 121 && gm_ub(p, 9) == 45 && gm_ub(p, 10) == 105 && gm_ub(p, 11) == 100 && gm_ub(p, 12) == 115 && gm_ub(p, 13) == 0) ? 1 : 0;
effect(mmap) fn gm_p5b_is_stats(p:int) -> int =
  (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 45 && gm_ub(p, 2) == 115 && gm_ub(p, 3) == 116 && gm_ub(p, 4) == 97 && gm_ub(p, 5) == 116 && gm_ub(p, 6) == 115 && gm_ub(p, 7) == 0) ? 1 : 0;
effect(mmap) fn gm_p5b_is_inc(p:int) -> int =
  (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 45 && gm_ub(p, 2) == 105 && gm_ub(p, 3) == 110 && gm_ub(p, 4) == 99 && gm_ub(p, 5) == 114 && gm_ub(p, 6) == 101 && gm_ub(p, 7) == 109 && gm_ub(p, 8) == 101 && gm_ub(p, 9) == 110 && gm_ub(p, 10) == 116 && gm_ub(p, 11) == 97 && gm_ub(p, 12) == 108 && gm_ub(p, 13) == 0) ? 1 : 0;
effect(mmap) fn gm_p5b_is_dash_o(p:int) -> int =
  (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 111 && gm_ub(p, 2) == 0) ? 1 : 0;
effect(mmap) fn gm_p5b_is_static(p:int) -> int =
  (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 45 && gm_ub(p, 2) == 115 && gm_ub(p, 3) == 116 && gm_ub(p, 4) == 97 && gm_ub(p, 5) == 116 && gm_ub(p, 6) == 105 && gm_ub(p, 7) == 99 && gm_ub(p, 8) == 0) ? 1 : 0;
effect(mmap) fn gm_p5b_is_twophase(p:int) -> int =
  (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 45 && gm_ub(p, 2) == 116 && gm_ub(p, 3) == 119 && gm_ub(p, 4) == 111 && gm_ub(p, 5) == 45 && gm_ub(p, 6) == 112 && gm_ub(p, 7) == 104 && gm_ub(p, 8) == 97 && gm_ub(p, 9) == 115 && gm_ub(p, 10) == 101 && gm_ub(p, 11) == 0) ? 1 : 0;
effect(mmap) fn gm_p5b_is_list_dom(p:int) -> int =
  (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 45 && gm_ub(p, 2) == 108 && gm_ub(p, 3) == 105 && gm_ub(p, 4) == 115 && gm_ub(p, 5) == 116 && gm_ub(p, 6) == 45 && gm_ub(p, 7) == 100 && gm_ub(p, 8) == 111 && gm_ub(p, 9) == 109 && gm_ub(p, 10) == 97 && gm_ub(p, 11) == 105 && gm_ub(p, 12) == 110 && gm_ub(p, 13) == 115 && gm_ub(p, 14) == 0) ? 1 : 0;
effect(mmap) fn gm_p5b_is_plan(p:int) -> int =
  (gm_ub(p, 0) == 112 && gm_ub(p, 1) == 108 && gm_ub(p, 2) == 97 && gm_ub(p, 3) == 110 && gm_ub(p, 4) == 0) ? 1 : 0;
effect(mmap) fn gm_p5b_is_scan(p:int) -> int =
  (gm_ub(p, 0) == 115 && gm_ub(p, 1) == 99 && gm_ub(p, 2) == 97 && gm_ub(p, 3) == 110 && gm_ub(p, 4) == 0) ? 1 : 0;
effect(mmap) fn gm_p5b_is_selftest(p:int) -> int =
  (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 45 && gm_ub(p, 2) == 115 && gm_ub(p, 3) == 101 && gm_ub(p, 4) == 108 && gm_ub(p, 5) == 102 && gm_ub(p, 6) == 116 && gm_ub(p, 7) == 101 && gm_ub(p, 8) == 115 && gm_ub(p, 9) == 116 && gm_ub(p, 10) == 0) ? 1 : 0;
effect(mmap) fn gm_p5b_is_no_o32(p:int) -> int =
  (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 45 && gm_ub(p, 2) == 110 && gm_ub(p, 3) == 111 && gm_ub(p, 4) == 45 && gm_ub(p, 5) == 111 && gm_ub(p, 6) == 51 && gm_ub(p, 7) == 50 && gm_ub(p, 8) == 45 && gm_ub(p, 9) == 99 && gm_ub(p, 10) == 97 && gm_ub(p, 11) == 115 && gm_ub(p, 12) == 0) ? 1 : 0;
effect(mmap) fn gm_p5b_is_o32(p:int) -> int =
  (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 45 && gm_ub(p, 2) == 111 && gm_ub(p, 3) == 51 && gm_ub(p, 4) == 50 && gm_ub(p, 5) == 45 && gm_ub(p, 6) == 99 && gm_ub(p, 7) == 97 && gm_ub(p, 8) == 115 && gm_ub(p, 9) == 0) ? 1 : 0;
effect(mmap) fn gm_p5b_is_legacy(p:int) -> int =
  (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 45 && gm_ub(p, 2) == 108 && gm_ub(p, 3) == 101 && gm_ub(p, 4) == 103 && gm_ub(p, 5) == 97 && gm_ub(p, 6) == 99 && gm_ub(p, 7) == 121 && gm_ub(p, 8) == 0) ? 1 : 0;
effect(mmap) fn gm_p5b_w_hdr(d:int) -> int =
  let _c0 = gm_sb(d, 0, 35) + gm_sb(d, 1, 105) + gm_sb(d, 2, 100) + gm_sb(d, 3, 9) + gm_sb(d, 4, 99) + gm_sb(d, 5, 97) + gm_sb(d, 6, 116) + gm_sb(d, 7, 101) in
  let _c1 = gm_sb(d, 8, 103) + gm_sb(d, 9, 111) + gm_sb(d, 10, 114) + gm_sb(d, 11, 121) + gm_sb(d, 12, 9) + gm_sb(d, 13, 116) + gm_sb(d, 14, 111) + gm_sb(d, 15, 111) in
  let _c2 = gm_sb(d, 16, 108) + gm_sb(d, 17, 9) + gm_sb(d, 18, 115) + gm_sb(d, 19, 116) + gm_sb(d, 20, 97) + gm_sb(d, 21, 116) + gm_sb(d, 22, 117) + gm_sb(d, 23, 115) in
  let _c3 = gm_sb(d, 24, 9) + gm_sb(d, 25, 115) + gm_sb(d, 26, 111) + gm_sb(d, 27, 117) + gm_sb(d, 28, 114) + gm_sb(d, 29, 99) + gm_sb(d, 30, 101) + gm_sb(d, 31, 9) in
  let _c4 = gm_sb(d, 32, 105) + gm_sb(d, 33, 110) + gm_sb(d, 34, 112) + gm_sb(d, 35, 117) + gm_sb(d, 36, 116) + gm_sb(d, 37, 115) + gm_sb(d, 38, 9) + gm_sb(d, 39, 100) in
  let _c5 = gm_sb(d, 40, 101) + gm_sb(d, 41, 112) + gm_sb(d, 42, 101) + gm_sb(d, 43, 110) + gm_sb(d, 44, 100) + gm_sb(d, 45, 115) + gm_sb(d, 46, 95) + gm_sb(d, 47, 111) in
  let _c6 = gm_sb(d, 48, 110) + gm_sb(d, 49, 9) + gm_sb(d, 50, 99) + gm_sb(d, 51, 111) + gm_sb(d, 52, 109) + gm_sb(d, 53, 109) + gm_sb(d, 54, 97) + gm_sb(d, 55, 110) in
  let _c7 = gm_sb(d, 56, 100) + gm_sb(d, 57, 0) in
  (_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7) & 0;
effect(mmap) fn gm_p5b_w_tsv_sfx(d:int) -> int =
  let _c0 = gm_sb(d, 0, 47) + gm_sb(d, 1, 99) + gm_sb(d, 2, 105) + gm_sb(d, 3, 47) + gm_sb(d, 4, 99) + gm_sb(d, 5, 104) + gm_sb(d, 6, 101) + gm_sb(d, 7, 99) in
  let _c1 = gm_sb(d, 8, 107) + gm_sb(d, 9, 115) + gm_sb(d, 10, 46) + gm_sb(d, 11, 116) + gm_sb(d, 12, 115) + gm_sb(d, 13, 118) + gm_sb(d, 14, 0) in
  (_c0 + _c1) & 0;
effect(mmap) fn gm_p5b_w_trig_tsv(d:int) -> int =
  let _c0 = gm_sb(d, 0, 99) + gm_sb(d, 1, 105) + gm_sb(d, 2, 47) + gm_sb(d, 3, 99) + gm_sb(d, 4, 104) + gm_sb(d, 5, 101) + gm_sb(d, 6, 99) + gm_sb(d, 7, 107) in
  let _c1 = gm_sb(d, 8, 115) + gm_sb(d, 9, 46) + gm_sb(d, 10, 116) + gm_sb(d, 11, 115) + gm_sb(d, 12, 118) + gm_sb(d, 13, 0) in
  (_c0 + _c1) & 0;
effect(mmap) fn gm_p5b_w_trig_seed(d:int) -> int =
  let _c0 = gm_sb(d, 0, 98) + gm_sb(d, 1, 111) + gm_sb(d, 2, 111) + gm_sb(d, 3, 116) + gm_sb(d, 4, 115) + gm_sb(d, 5, 116) + gm_sb(d, 6, 114) + gm_sb(d, 7, 97) in
  let _c1 = gm_sb(d, 8, 112) + gm_sb(d, 9, 47) + gm_sb(d, 10, 103) + gm_sb(d, 11, 115) + gm_sb(d, 12, 45) + gm_sb(d, 13, 115) + gm_sb(d, 14, 101) + gm_sb(d, 15, 101) in
  let _c2 = gm_sb(d, 16, 100) + gm_sb(d, 17, 46) + gm_sb(d, 18, 120) + gm_sb(d, 19, 56) + gm_sb(d, 20, 54) + gm_sb(d, 21, 95) + gm_sb(d, 22, 54) + gm_sb(d, 23, 52) in
  let _c3 = gm_sb(d, 24, 46) + gm_sb(d, 25, 101) + gm_sb(d, 26, 108) + gm_sb(d, 27, 102) + gm_sb(d, 28, 0) in
  (_c0 + _c1 + _c2 + _c3) & 0;
effect(mmap) fn gm_p5b_w_sh(d:int) -> int =
  let _c0 = gm_sb(d, 0, 47) + gm_sb(d, 1, 98) + gm_sb(d, 2, 105) + gm_sb(d, 3, 110) + gm_sb(d, 4, 47) + gm_sb(d, 5, 115) + gm_sb(d, 6, 104) + gm_sb(d, 7, 0) in
  (_c0) & 0;
effect(mmap) fn gm_p5b_w_dash_c(d:int) -> int =
  let _c0 = gm_sb(d, 0, 45) + gm_sb(d, 1, 99) + gm_sb(d, 2, 0) in
  (_c0) & 0;
effect(mmap) fn gm_p5b_w_cas_build(d:int) -> int =
  let _c0 = gm_sb(d, 0, 47) + gm_sb(d, 1, 46) + gm_sb(d, 2, 103) + gm_sb(d, 3, 115) + gm_sb(d, 4, 45) + gm_sb(d, 5, 99) + gm_sb(d, 6, 97) + gm_sb(d, 7, 99) in
  let _c1 = gm_sb(d, 8, 104) + gm_sb(d, 9, 101) + gm_sb(d, 10, 47) + gm_sb(d, 11, 99) + gm_sb(d, 12, 97) + gm_sb(d, 13, 115) + gm_sb(d, 14, 47) + gm_sb(d, 15, 103) in
  let _c2 = gm_sb(d, 16, 115) + gm_sb(d, 17, 95) + gm_sb(d, 18, 98) + gm_sb(d, 19, 117) + gm_sb(d, 20, 105) + gm_sb(d, 21, 108) + gm_sb(d, 22, 100) + gm_sb(d, 23, 46) in
  let _c3 = gm_sb(d, 24, 101) + gm_sb(d, 25, 108) + gm_sb(d, 26, 102) + gm_sb(d, 27, 0) in
  (_c0 + _c1 + _c2 + _c3) & 0;
effect(mmap) fn gm_p5b_w_cas_cc(d:int) -> int =
  let _c0 = gm_sb(d, 0, 47) + gm_sb(d, 1, 46) + gm_sb(d, 2, 103) + gm_sb(d, 3, 115) + gm_sb(d, 4, 45) + gm_sb(d, 5, 99) + gm_sb(d, 6, 97) + gm_sb(d, 7, 99) in
  let _c1 = gm_sb(d, 8, 104) + gm_sb(d, 9, 101) + gm_sb(d, 10, 47) + gm_sb(d, 11, 99) + gm_sb(d, 12, 97) + gm_sb(d, 13, 115) + gm_sb(d, 14, 47) + gm_sb(d, 15, 103) in
  let _c2 = gm_sb(d, 16, 115) + gm_sb(d, 17, 95) + gm_sb(d, 18, 99) + gm_sb(d, 19, 104) + gm_sb(d, 20, 117) + gm_sb(d, 21, 110) + gm_sb(d, 22, 107) + gm_sb(d, 23, 95) in
  let _c3 = gm_sb(d, 24, 99) + gm_sb(d, 25, 97) + gm_sb(d, 26, 99) + gm_sb(d, 27, 104) + gm_sb(d, 28, 101) + gm_sb(d, 29, 46) + gm_sb(d, 30, 101) + gm_sb(d, 31, 108) in
  let _c4 = gm_sb(d, 32, 102) + gm_sb(d, 33, 0) in
  (_c0 + _c1 + _c2 + _c3 + _c4) & 0;
effect(mmap) fn gm_p5b_w_inc_elf(d:int) -> int =
  let _c0 = gm_sb(d, 0, 47) + gm_sb(d, 1, 115) + gm_sb(d, 2, 99) + gm_sb(d, 3, 114) + gm_sb(d, 4, 105) + gm_sb(d, 5, 112) + gm_sb(d, 6, 116) + gm_sb(d, 7, 115) in
  let _c1 = gm_sb(d, 8, 47) + gm_sb(d, 9, 112) + gm_sb(d, 10, 117) + gm_sb(d, 11, 114) + gm_sb(d, 12, 101) + gm_sb(d, 13, 45) + gm_sb(d, 14, 103) + gm_sb(d, 15, 115) in
  let _c2 = gm_sb(d, 16, 47) + gm_sb(d, 17, 103) + gm_sb(d, 18, 115) + gm_sb(d, 19, 95) + gm_sb(d, 20, 105) + gm_sb(d, 21, 110) + gm_sb(d, 22, 99) + gm_sb(d, 23, 114) in
  let _c3 = gm_sb(d, 24, 101) + gm_sb(d, 25, 109) + gm_sb(d, 26, 101) + gm_sb(d, 27, 110) + gm_sb(d, 28, 116) + gm_sb(d, 29, 97) + gm_sb(d, 30, 108) + gm_sb(d, 31, 95) in
  let _c4 = gm_sb(d, 32, 98) + gm_sb(d, 33, 117) + gm_sb(d, 34, 105) + gm_sb(d, 35, 108) + gm_sb(d, 36, 100) + gm_sb(d, 37, 46) + gm_sb(d, 38, 101) + gm_sb(d, 39, 108) in
  let _c5 = gm_sb(d, 40, 102) + gm_sb(d, 41, 0) in
  (_c0 + _c1 + _c2 + _c3 + _c4 + _c5) & 0;
effect(mmap) fn gm_p5b_w_inc_cas(d:int) -> int =
  let _c0 = gm_sb(d, 0, 47) + gm_sb(d, 1, 46) + gm_sb(d, 2, 103) + gm_sb(d, 3, 115) + gm_sb(d, 4, 45) + gm_sb(d, 5, 99) + gm_sb(d, 6, 97) + gm_sb(d, 7, 99) in
  let _c1 = gm_sb(d, 8, 104) + gm_sb(d, 9, 101) + gm_sb(d, 10, 47) + gm_sb(d, 11, 99) + gm_sb(d, 12, 97) + gm_sb(d, 13, 115) + gm_sb(d, 14, 47) + gm_sb(d, 15, 103) in
  let _c2 = gm_sb(d, 16, 115) + gm_sb(d, 17, 95) + gm_sb(d, 18, 105) + gm_sb(d, 19, 110) + gm_sb(d, 20, 99) + gm_sb(d, 21, 114) + gm_sb(d, 22, 101) + gm_sb(d, 23, 109) in
  let _c3 = gm_sb(d, 24, 101) + gm_sb(d, 25, 110) + gm_sb(d, 26, 116) + gm_sb(d, 27, 97) + gm_sb(d, 28, 108) + gm_sb(d, 29, 95) + gm_sb(d, 30, 98) + gm_sb(d, 31, 117) in
  let _c4 = gm_sb(d, 32, 105) + gm_sb(d, 33, 108) + gm_sb(d, 34, 100) + gm_sb(d, 35, 46) + gm_sb(d, 36, 101) + gm_sb(d, 37, 108) + gm_sb(d, 38, 102) + gm_sb(d, 39, 0) in
  (_c0 + _c1 + _c2 + _c3 + _c4) & 0;
effect(mmap) fn gm_p5b_w_inc_src(d:int) -> int =
  let _c0 = gm_sb(d, 0, 47) + gm_sb(d, 1, 115) + gm_sb(d, 2, 99) + gm_sb(d, 3, 114) + gm_sb(d, 4, 105) + gm_sb(d, 5, 112) + gm_sb(d, 6, 116) + gm_sb(d, 7, 115) in
  let _c1 = gm_sb(d, 8, 47) + gm_sb(d, 9, 112) + gm_sb(d, 10, 117) + gm_sb(d, 11, 114) + gm_sb(d, 12, 101) + gm_sb(d, 13, 45) + gm_sb(d, 14, 103) + gm_sb(d, 15, 115) in
  let _c2 = gm_sb(d, 16, 47) + gm_sb(d, 17, 103) + gm_sb(d, 18, 115) + gm_sb(d, 19, 95) + gm_sb(d, 20, 105) + gm_sb(d, 21, 110) + gm_sb(d, 22, 99) + gm_sb(d, 23, 114) in
  let _c3 = gm_sb(d, 24, 101) + gm_sb(d, 25, 109) + gm_sb(d, 26, 101) + gm_sb(d, 27, 110) + gm_sb(d, 28, 116) + gm_sb(d, 29, 97) + gm_sb(d, 30, 108) + gm_sb(d, 31, 95) in
  let _c4 = gm_sb(d, 32, 98) + gm_sb(d, 33, 117) + gm_sb(d, 34, 105) + gm_sb(d, 35, 108) + gm_sb(d, 36, 100) + gm_sb(d, 37, 46) + gm_sb(d, 38, 103) + gm_sb(d, 39, 115) in
  let _c5 = gm_sb(d, 40, 0) in
  (_c0 + _c1 + _c2 + _c3 + _c4 + _c5) & 0;
effect(mmap) fn gm_p5b_w_cdir(d:int) -> int =
  let _c0 = gm_sb(d, 0, 47) + gm_sb(d, 1, 46) + gm_sb(d, 2, 103) + gm_sb(d, 3, 115) + gm_sb(d, 4, 45) + gm_sb(d, 5, 99) + gm_sb(d, 6, 97) + gm_sb(d, 7, 99) in
  let _c1 = gm_sb(d, 8, 104) + gm_sb(d, 9, 101) + gm_sb(d, 10, 47) + gm_sb(d, 11, 111) + gm_sb(d, 12, 51) + gm_sb(d, 13, 50) + gm_sb(d, 14, 45) + gm_sb(d, 15, 99) in
  let _c2 = gm_sb(d, 16, 97) + gm_sb(d, 17, 115) + gm_sb(d, 18, 47) + gm_sb(d, 19, 115) + gm_sb(d, 20, 104) + gm_sb(d, 21, 97) + gm_sb(d, 22, 114) + gm_sb(d, 23, 101) in
  let _c3 = gm_sb(d, 24, 100) + gm_sb(d, 25, 0) in
  (_c0 + _c1 + _c2 + _c3) & 0;
effect(mmap) fn gm_p5b_w_f_cli(d:int) -> int =
  let _c0 = gm_sb(d, 0, 45) + gm_sb(d, 1, 45) + gm_sb(d, 2, 99) + gm_sb(d, 3, 108) + gm_sb(d, 4, 105) + gm_sb(d, 5, 0) in
  (_c0) & 0;
effect(mmap) fn gm_p5b_w_f_reg(d:int) -> int =
  let _c0 = gm_sb(d, 0, 45) + gm_sb(d, 1, 45) + gm_sb(d, 2, 114) + gm_sb(d, 3, 101) + gm_sb(d, 4, 103) + gm_sb(d, 5, 105) + gm_sb(d, 6, 111) + gm_sb(d, 7, 110) in
  let _c1 = gm_sb(d, 8, 115) + gm_sb(d, 9, 0) in
  (_c0 + _c1) & 0;
effect(mmap) fn gm_p5b_w_f_scl(d:int) -> int =
  let _c0 = gm_sb(d, 0, 45) + gm_sb(d, 1, 45) + gm_sb(d, 2, 115) + gm_sb(d, 3, 99) + gm_sb(d, 4, 97) + gm_sb(d, 5, 108) + gm_sb(d, 6, 97) + gm_sb(d, 7, 114) in
  let _c1 = gm_sb(d, 8, 115) + gm_sb(d, 9, 0) in
  (_c0 + _c1) & 0;
effect(mmap) fn gm_p5b_w_f_0(d:int) -> int =
  let _c0 = gm_sb(d, 0, 48) + gm_sb(d, 1, 0) in
  (_c0) & 0;
effect(mmap) fn gm_p5b_w_f_ri(d:int) -> int =
  let _c0 = gm_sb(d, 0, 45) + gm_sb(d, 1, 45) + gm_sb(d, 2, 114) + gm_sb(d, 3, 101) + gm_sb(d, 4, 115) + gm_sb(d, 5, 111) + gm_sb(d, 6, 108) + gm_sb(d, 7, 118) in
  let _c1 = gm_sb(d, 8, 101) + gm_sb(d, 9, 45) + gm_sb(d, 10, 105) + gm_sb(d, 11, 109) + gm_sb(d, 12, 112) + gm_sb(d, 13, 111) + gm_sb(d, 14, 114) + gm_sb(d, 15, 116) in
  let _c2 = gm_sb(d, 16, 115) + gm_sb(d, 17, 0) in
  (_c0 + _c1 + _c2) & 0;
effect(mmap) fn gm_p5b_w_f_dep(d:int) -> int =
  let _c0 = gm_sb(d, 0, 45) + gm_sb(d, 1, 45) + gm_sb(d, 2, 100) + gm_sb(d, 3, 101) + gm_sb(d, 4, 112) + gm_sb(d, 5, 0) in
  (_c0) & 0;
effect(mmap) fn gm_p5b_w_f_noiso(d:int) -> int =
  let _c0 = gm_sb(d, 0, 45) + gm_sb(d, 1, 45) + gm_sb(d, 2, 110) + gm_sb(d, 3, 111) + gm_sb(d, 4, 45) + gm_sb(d, 5, 105) + gm_sb(d, 6, 115) + gm_sb(d, 7, 111) in
  let _c1 = gm_sb(d, 8, 108) + gm_sb(d, 9, 97) + gm_sb(d, 10, 116) + gm_sb(d, 11, 101) + gm_sb(d, 12, 0) in
  (_c0 + _c1) & 0;
effect(mmap) fn gm_p5b_w_arena(d:int) -> int =
  let _c0 = gm_sb(d, 0, 47) + gm_sb(d, 1, 115) + gm_sb(d, 2, 116) + gm_sb(d, 3, 100) + gm_sb(d, 4, 47) + gm_sb(d, 5, 97) + gm_sb(d, 6, 114) + gm_sb(d, 7, 101) in
  let _c1 = gm_sb(d, 8, 110) + gm_sb(d, 9, 97) + gm_sb(d, 10, 46) + gm_sb(d, 11, 103) + gm_sb(d, 12, 115) + gm_sb(d, 13, 0) in
  (_c0 + _c1) & 0;
effect(mmap) fn gm_p5b_w_vp_pfx(d:int) -> int =
  let _c0 = gm_sb(d, 0, 47) + gm_sb(d, 1, 116) + gm_sb(d, 2, 109) + gm_sb(d, 3, 112) + gm_sb(d, 4, 47) + gm_sb(d, 5, 103) + gm_sb(d, 6, 115) + gm_sb(d, 7, 95) in
  let _c1 = gm_sb(d, 8, 118) + gm_sb(d, 9, 112) + gm_sb(d, 10, 50) + gm_sb(d, 11, 95) + gm_sb(d, 12, 0) in
  (_c0 + _c1) & 0;
effect(mmap) fn gm_p5b_w_vp_sfx(d:int) -> int =
  let _c0 = gm_sb(d, 0, 46) + gm_sb(d, 1, 101) + gm_sb(d, 2, 108) + gm_sb(d, 3, 102) + gm_sb(d, 4, 0) in
  (_c0) & 0;
effect(mmap) fn gm_p5b_w_pass_tok(d:int) -> int =
  let _c0 = gm_sb(d, 0, 34) + gm_sb(d, 1, 115) + gm_sb(d, 2, 116) + gm_sb(d, 3, 97) + gm_sb(d, 4, 116) + gm_sb(d, 5, 117) + gm_sb(d, 6, 115) + gm_sb(d, 7, 34) in
  let _c1 = gm_sb(d, 8, 58) + gm_sb(d, 9, 34) + gm_sb(d, 10, 80) + gm_sb(d, 11, 65) + gm_sb(d, 12, 83) + gm_sb(d, 13, 83) + gm_sb(d, 14, 34) + gm_sb(d, 15, 0) in
  (_c0 + _c1) & 0;
effect(mmap) fn gm_p5b_w_det_tok(d:int) -> int =
  let _c0 = gm_sb(d, 0, 34) + gm_sb(d, 1, 100) + gm_sb(d, 2, 101) + gm_sb(d, 3, 116) + gm_sb(d, 4, 34) + gm_sb(d, 5, 58) + gm_sb(d, 6, 49) + gm_sb(d, 7, 0) in
  (_c0) & 0;
effect(mmap) fn gm_p5b_w_zl_tok(d:int) -> int =
  let _c0 = gm_sb(d, 0, 34) + gm_sb(d, 1, 122) + gm_sb(d, 2, 101) + gm_sb(d, 3, 114) + gm_sb(d, 4, 111) + gm_sb(d, 5, 95) + gm_sb(d, 6, 108) + gm_sb(d, 7, 105) in
  let _c1 = gm_sb(d, 8, 98) + gm_sb(d, 9, 99) + gm_sb(d, 10, 34) + gm_sb(d, 11, 58) + gm_sb(d, 12, 49) + gm_sb(d, 13, 0) in
  (_c0 + _c1) & 0;
effect(mmap) fn gm_p5b_w_out_cap(d:int) -> int =
  let _c0 = gm_sb(d, 0, 47) + gm_sb(d, 1, 116) + gm_sb(d, 2, 109) + gm_sb(d, 3, 112) + gm_sb(d, 4, 47) + gm_sb(d, 5, 103) + gm_sb(d, 6, 115) + gm_sb(d, 7, 95) in
  let _c1 = gm_sb(d, 8, 118) + gm_sb(d, 9, 112) + gm_sb(d, 10, 50) + gm_sb(d, 11, 95) + gm_sb(d, 12, 111) + gm_sb(d, 13, 117) + gm_sb(d, 14, 116) + gm_sb(d, 15, 46) in
  let _c2 = gm_sb(d, 16, 116) + gm_sb(d, 17, 120) + gm_sb(d, 18, 116) + gm_sb(d, 19, 0) in
  (_c0 + _c1 + _c2) & 0;
effect(mmap) fn gm_p5b_w_mask_def(d:int) -> int =
  let _c0 = gm_sb(d, 0, 51) + gm_sb(d, 1, 49) + gm_sb(d, 2, 48) + gm_sb(d, 3, 51) + gm_sb(d, 4, 0) in
  (_c0) & 0;

// ---- Byte-slice helpers for ci-graph (zero recursion) ----
effect(mmap) fn gm_cg_eq_sub_step(acc:int, i:int, ctx:int) -> int =
  acc == 0 ? 0 : (
    let a = gm_get_u64_le(ctx, 0) in
    let b = gm_get_u64_le(ctx, 8) in
    gm_ub(a, i) == gm_ub(b, i) ? 1 : 0
  );

effect(mmap) fn gm_cg_eq_sub(ctx:int, a:int, b:int, len:int) -> int =
  let _w = gm_put_u64_le(ctx, 0, a) + gm_put_u64_le(ctx, 8, b) in
  iterate(gm_cg_eq_sub_step, len, 1 + (_w & 0), ctx);

effect(mmap) fn gm_cg_mem_has_step(found:int, i:int, ctx:int) -> int =
  found == 1 ? 1 : (
    let hay = gm_get_u64_le(ctx, 0) in
    let ndl = gm_get_u64_le(ctx, 8) in
    let nlen = gm_get_u64_le(ctx, 16) in
    let _c = gm_put_u64_le(ctx + 32, 0, hay + i) + gm_put_u64_le(ctx + 32, 8, ndl) in
    let ok = iterate(gm_cg_eq_sub_step, nlen, 1 + (_c & 0), ctx + 32) in
    ok == 1 ? 1 : 0
  );

effect(mmap) fn gm_cg_mem_has(ctx:int, hay:int, hlen:int, ndl:int, nlen:int) -> int =
  nlen <= 0 ? 1 : (
    hlen < nlen ? 0 : (
      let _w = gm_put_u64_le(ctx, 0, hay) + gm_put_u64_le(ctx, 8, ndl) + gm_put_u64_le(ctx, 16, nlen) in
      iterate(gm_cg_mem_has_step, hlen - nlen + 1, 0 + (_w & 0), ctx)
    )
  );

// Strip leading "./" from a cstr pointer
effect(mmap) fn gm_cg_strip_dot(p:int) -> int =
  (gm_ub(p, 0) == 46 && gm_ub(p, 1) == 47) ? (p + 2) : p;

// Read whole file up to maxn bytes (returns bytes read, or -1 on open error)
effect(mmap, fs_rw, read, close) fn gm_cg_read_big(path:int, buf:int, maxn:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? (0 - 1) : (
    let n = sys_read(fd, buf, maxn) in
    let _c = sys_close(fd) in
    n + (_c & 0)
  );

// Parse line bounds into meta array: each entry is 16 bytes (off, len)
// meta+0..32767 holds up to 2048 lines; returns line count
effect(mmap) fn gm_cg_split_step(cnt:int, i:int, ctx:int) -> int =
  let buf = gm_get_u64_le(ctx, 0) in
  let total = gm_get_u64_le(ctx, 8) in
  let meta = gm_get_u64_le(ctx, 16) in
  let start = gm_get_u64_le(ctx, 24) in
  let c = gm_ub(buf, i) in
  (c == 10 || i == total - 1) ? (
    cnt >= 2040 ? cnt : (
      let elen = c == 10 ? (i - start) : (i - start + 1) in
      let _w = gm_put_u64_le(meta, cnt * 16, start) +
               gm_put_u64_le(meta, cnt * 16 + 8, elen) +
               gm_put_u64_le(ctx, 24, i + 1) in
      cnt + 1 + (_w & 0)
    )
  ) : cnt;

effect(mmap) fn gm_cg_split_lines(ctx:int, buf:int, total:int, meta:int) -> int =
  total <= 0 ? 0 : (
    let _w = gm_put_u64_le(ctx, 0, buf) + gm_put_u64_le(ctx, 8, total) +
             gm_put_u64_le(ctx, 16, meta) + gm_put_u64_le(ctx, 24, 0) in
    iterate(gm_cg_split_step, total, 0 + (_w & 0), ctx)
  );

// Parse single TSV line into 8 (off, len) pairs at cols (128 bytes); returns field count
effect(mmap) fn gm_cg_cols_step(fc:int, i:int, ctx:int) -> int =
  let lp = gm_get_u64_le(ctx, 0) in
  let ll = gm_get_u64_le(ctx, 8) in
  let cols = gm_get_u64_le(ctx, 16) in
  let st = gm_get_u64_le(ctx, 24) in
  let c = gm_ub(lp, i) in
  (c == 9) ? (
    fc < 16 ? (
      let _w = gm_put_u64_le(cols, fc * 16, st) +
               gm_put_u64_le(cols, fc * 16 + 8, i - st) +
               gm_put_u64_le(ctx, 24, i + 1) in
      fc + 1 + (_w & 0)
    ) : (fc + 1)
  ) : (
    i == ll - 1 ? (
      fc < 16 ? (
        let _w = gm_put_u64_le(cols, fc * 16, st) +
                 gm_put_u64_le(cols, fc * 16 + 8, i - st + 1) in
        fc + 1 + (_w & 0)
      ) : (fc + 1)
    ) : fc
  );

effect(mmap) fn gm_cg_split_cols(ctx:int, lp:int, ll:int, cols:int) -> int =
  ll <= 0 ? 0 : (
    let _w = gm_put_u64_le(ctx, 0, lp) + gm_put_u64_le(ctx, 8, ll) +
             gm_put_u64_le(ctx, 16, cols) + gm_put_u64_le(ctx, 24, 0) in
    iterate(gm_cg_cols_step, ll, 0 + (_w & 0), ctx)
  );

// Check duplicate id against previous lines (0..cur_idx-1)
effect(mmap) fn gm_cg_dup_step(found:int, j:int, ctx:int) -> int =
  found == 1 ? 1 : (
    let buf = gm_get_u64_le(ctx, 0) in
    let meta = gm_get_u64_le(ctx, 8) in
    let cur_p = gm_get_u64_le(ctx, 16) in
    let cur_l = gm_get_u64_le(ctx, 24) in
    j == 0 ? 0 : (
      let loff = gm_get_u64_le(meta, j * 16) in
      let llen = gm_get_u64_le(meta, j * 16 + 8) in
      llen < cur_l ? 0 : (
        let lp = buf + loff in
        (llen > cur_l && gm_ub(lp, cur_l) != 9) ? 0 : gm_cg_eq_sub(ctx + 64, lp, cur_p, cur_l)
      )
    )
  );

effect(mmap) fn gm_cg_copy_n_step(acc:int, i:int, ctx:int) -> int =
  let dst = gm_get_u64_le(ctx, 0) in
  let src = gm_get_u64_le(ctx, 8) in
  let _w = gm_sb(dst, i, gm_ub(src, i)) in
  acc + (_w & 0);

// Validate all lines in --check mode
effect(mmap, write) fn gm_cg_check_step(ok_cnt:int, idx:int, ctx:int) -> int =
  ok_cnt < 0 ? ok_cnt : (
    let buf = gm_get_u64_le(ctx, 0) in
    let meta = gm_get_u64_le(ctx, 8) in
    let hdr = gm_get_u64_le(ctx, 16) in
    let hdr_len = gm_get_u64_le(ctx, 24) in
    let loff = gm_get_u64_le(meta, idx * 16) in
    let llen = gm_get_u64_le(meta, idx * 16 + 8) in
    let lp = buf + loff in
    idx == 0 ? (
      (llen == hdr_len && gm_cg_eq_sub(ctx + 64, lp, hdr, hdr_len) == 1) ? 0 : (
        let _w = sys_write(2, "CI_GRAPH_FAIL bad header\n", 25) in (0 - 2) + (_w & 0)
      )
    ) : (
      llen == 0 ? ok_cnt : (
        let fc = gm_cg_split_cols(ctx + 64, lp, llen, ctx + 128) in
        fc != 8 ? (
          let _w = sys_write(2, "CI_GRAPH_FAIL bad cols line=", 28) + gm_cg_wu(ctx + 384, 2, idx + 1) + sys_write(2, "\n", 1) in
          (0 - 3) + (_w & 0)
        ) : (
          let id_l = gm_get_u64_le(ctx + 128, 8) in
          let inp_o = gm_get_u64_le(ctx + 128, 5 * 16) in
          let inp_l = gm_get_u64_le(ctx + 128, 5 * 16 + 8) in
          let cmd_l = gm_get_u64_le(ctx + 128, 7 * 16 + 8) in
          id_l == 0 ? (let _w = sys_write(2, "CI_GRAPH_FAIL empty id\n", 23) in (0 - 4) + (_w & 0)) :
          (inp_l == 0 || (inp_l == 1 && gm_ub(lp, inp_o) == 45)) ? (let _w = sys_write(2, "CI_GRAPH_FAIL empty inputs\n", 27) in (0 - 5) + (_w & 0)) :
          cmd_l == 0 ? (let _w = sys_write(2, "CI_GRAPH_FAIL empty command\n", 28) in (0 - 6) + (_w & 0)) : (
            let _dw = gm_put_u64_le(ctx + 512, 0, buf) + gm_put_u64_le(ctx + 512, 8, meta) +
                      gm_put_u64_le(ctx + 512, 16, lp) + gm_put_u64_le(ctx + 512, 24, id_l) in
            let dup = iterate(gm_cg_dup_step, idx, 0 + (_dw & 0), ctx + 512) in
            dup == 1 ? (let _w = sys_write(2, "CI_GRAPH_FAIL dup id line=", 26) + gm_cg_wu(ctx + 384, 2, idx + 1) + sys_write(2, "\n", 1) in (0 - 4) + (_w & 0)) : (ok_cnt + 1)
          )
        )
      )
    )
  );

effect(mmap, write) fn gm_cg_do_check(mem:int, buf:int, meta:int, nlines:int) -> int =
  let _h = gm_p5b_w_hdr(mem + 7000) in
  let hlen = 57 in
  let ctx = mem + 8192 in
  let _w = gm_put_u64_le(ctx, 0, buf) + gm_put_u64_le(ctx, 8, meta) +
           gm_put_u64_le(ctx, 16, mem + 7000 + (_h & 0)) + gm_put_u64_le(ctx, 24, hlen) in
  let res = iterate(gm_cg_check_step, nlines, 0 + (_w & 0), ctx) in
  res < 0 ? (0 - res) :
  res < 1 ? (let _e = sys_write(2, "CI_GRAPH_FAIL empty tsv\n", 24) in 7 + (_e & 0)) : (
    let _o = sys_write(1, "CI_GRAPH_OK checks=", 19) +
             gm_cg_wu(mem + 7200, 1, res) +
             sys_write(1, " drift=0\n", 9) in
    _o & 0
  );

// Print all rows or ids-only
effect(mmap, write) fn gm_cg_dump_step(acc:int, idx:int, ctx:int) -> int =
  idx == 0 ? acc : (
    let buf = gm_get_u64_le(ctx, 0) in
    let meta = gm_get_u64_le(ctx, 8) in
    let ids_only = gm_get_u64_le(ctx, 16) in
    let loff = gm_get_u64_le(meta, idx * 16) in
    let llen = gm_get_u64_le(meta, idx * 16 + 8) in
    llen == 0 ? acc : (
      let lp = buf + loff in
      ids_only == 1 ? (
        let fc = gm_cg_split_cols(ctx + 64, lp, llen, ctx + 128) in
        fc < 1 ? acc : (
          let id_l = gm_get_u64_le(ctx + 128, 8) in
          let _w = sys_write(1, lp, id_l) + sys_write(1, "\n", 1) in
          acc + 1 + (_w & 0)
        )
      ) : (
        let _w = sys_write(1, lp, llen) + sys_write(1, "\n", 1) in
        acc + 1 + (_w & 0)
      )
    )
  );

// Match a single token (tok_p, tok_l) against argv[fbase..argc-1]
effect(mmap) fn gm_cg_match_arg_step(hit:int, ai:int, ctx:int) -> int =
  hit == 1 ? 1 : (
    let tok_p = gm_get_u64_le(ctx, 0) in
    let tok_l = gm_get_u64_le(ctx, 8) in
    let fbase = gm_get_u64_le(ctx, 16) in
    let mem = gm_get_u64_le(ctx, 24) in
    let ap = gm_cg_strip_dot(gm_arg(mem, fbase + ai)) in
    let al = gm_p5_strlen(ctx + 64, ap) in
    (tok_l == al && gm_cg_eq_sub(ctx + 64, tok_p, ap, tok_l) == 1) ? 1 :
    (tok_l > 0 && gm_ub(tok_p, tok_l - 1) == 47 && al >= tok_l && gm_cg_eq_sub(ctx + 64, tok_p, ap, tok_l) == 1) ? 1 : 0
  );

// Check if comma-separated inputs field matches any argv file
effect(mmap) fn gm_cg_inputs_step(hit:int, i:int, ctx:int) -> int =
  hit == 1 ? 1 : (
    let ip = gm_get_u64_le(ctx, 0) in
    let il = gm_get_u64_le(ctx, 8) in
    let st = gm_get_u64_le(ctx, 16) in
    let nfiles = gm_get_u64_le(ctx, 24) in
    let fbase = gm_get_u64_le(ctx, 32) in
    let mem = gm_get_u64_le(ctx, 40) in
    let c = gm_ub(ip, i) in
    (c == 44 || i == il - 1) ? (
      let tl = c == 44 ? (i - st) : (i - st + 1) in
      let _ns = gm_put_u64_le(ctx, 16, i + 1) in
      tl <= 0 ? (0 + (_ns & 0)) : (
        let _mc = gm_put_u64_le(ctx + 64, 0, ip + st) + gm_put_u64_le(ctx + 64, 8, tl) + gm_put_u64_le(ctx + 64, 16, fbase) + gm_put_u64_le(ctx + 64, 24, mem) in
        let m = iterate(gm_cg_match_arg_step, nfiles, 0 + ((_ns + _mc) & 0), ctx + 64) in
        m == 1 ? 1 : 0
      )
    ) : 0
  );

effect(mmap, write) fn gm_cg_wu(scratch:int, fd:int, val:int) -> int =
  gm_p5_write_u64(fd, scratch, scratch + 64, val);

effect(mmap) fn gm_cg_cstr_eq(ctx:int, a:int, b:int) -> int =
  let la = gm_p5_strlen(ctx, a) in
  let lb = gm_p5_strlen(ctx, b) in
  la != lb ? 0 : gm_cg_eq_sub(ctx, a, b, la);

// Check if any argv file is a global trigger (ci/checks.tsv or bootstrap/gs-seed.x86_64.elf)
effect(mmap) fn gm_cg_gall_step(hit:int, ai:int, ctx:int) -> int =
  hit == 1 ? 1 : (
    let fbase = gm_get_u64_le(ctx, 0) in
    let mem = gm_get_u64_le(ctx, 8) in
    let ap = gm_cg_strip_dot(gm_arg(mem, fbase + ai)) in
    (gm_cg_cstr_eq(ctx + 128, ap, ctx + 16) == 1 || gm_cg_cstr_eq(ctx + 128, ap, ctx + 64) == 1) ? 1 : 0
  );

// Run/print affected rows
effect(mmap, fs_rw, proc, read, write, close, fork, dup2, execve, wait4)
fn gm_cg_aff_step(pass_cnt:int, idx:int, ctx:int) -> int =
  idx == 0 ? pass_cnt : (
    let buf = gm_get_u64_le(ctx, 0) in
    let meta = gm_get_u64_le(ctx, 8) in
    let mode = gm_get_u64_le(ctx, 16) in // 0=rows, 1=ids, 2=dry-run, 3=exec
    let fbase = gm_get_u64_le(ctx, 24) in
    let nfiles = gm_get_u64_le(ctx, 32) in
    let gall = gm_get_u64_le(ctx, 40) in
    let loff = gm_get_u64_le(meta, idx * 16) in
    let llen = gm_get_u64_le(meta, idx * 16 + 8) in
    llen == 0 ? pass_cnt : (
      let lp = buf + loff in
      let fc = gm_cg_split_cols(ctx + 64, lp, llen, ctx + 128) in
      fc != 8 ? pass_cnt : (
        let src_o = gm_get_u64_le(ctx + 128, 4 * 16) in
        let src_l = gm_get_u64_le(ctx + 128, 4 * 16 + 8) in
        let inp_o = gm_get_u64_le(ctx + 128, 5 * 16) in
        let inp_l = gm_get_u64_le(ctx + 128, 5 * 16 + 8) in
        let hit_s = (gall == 0 && src_l > 0 && gm_ub(lp, src_o) != 45) ? (
          let _mc = gm_put_u64_le(ctx + 384, 0, lp + src_o) + gm_put_u64_le(ctx + 384, 8, src_l) + gm_put_u64_le(ctx + 384, 16, fbase) + gm_put_u64_le(ctx + 384, 24, ctx - 8192) in
          iterate(gm_cg_match_arg_step, nfiles, 0 + (_mc & 0), ctx + 384)
        ) : 0 in
        let hit_i = (gall == 0 && hit_s == 0 && inp_l > 0) ? (
          let _ic = gm_put_u64_le(ctx + 384, 40, ctx - 8192) + gm_put_u64_le(ctx + 384, 0, lp + inp_o) + gm_put_u64_le(ctx + 384, 8, inp_l) +
                    gm_put_u64_le(ctx + 384, 16, 0) + gm_put_u64_le(ctx + 384, 24, nfiles) +
                    gm_put_u64_le(ctx + 384, 32, fbase) in
          iterate(gm_cg_inputs_step, inp_l, 0 + (_ic & 0), ctx + 384)
        ) : 0 in
        let hit = (gall == 1 || hit_s == 1 || hit_i == 1) ? 1 : 0 in
        hit == 0 ? pass_cnt : (
          let id_l = gm_get_u64_le(ctx + 128, 8) in
          let cat_o = gm_get_u64_le(ctx + 128, 16) in
          let cat_l = gm_get_u64_le(ctx + 128, 24) in
          let tool_o = gm_get_u64_le(ctx + 128, 32) in
          let tool_l = gm_get_u64_le(ctx + 128, 40) in
          let _tot = gm_put_u64_le(ctx, 48, gm_get_u64_le(ctx, 48) + 1) in
          mode == 0 ? (let _w = sys_write(1, lp, llen) + sys_write(1, "\n", 1) in pass_cnt + 1 + ((_tot + _w) & 0)) :
          mode == 1 ? (let _w = sys_write(1, lp, id_l) + sys_write(1, "\n", 1) in pass_cnt + 1 + ((_tot + _w) & 0)) :
          mode == 2 ? (
            let _w = sys_write(1, "[DRY] ", 6) + sys_write(1, lp, id_l) + sys_write(1, " (", 2) +
                     sys_write(1, lp + cat_o, cat_l) + sys_write(1, "/", 1) +
                     sys_write(1, lp + tool_o, tool_l) + sys_write(1, ")\n", 2) in
            pass_cnt + 1 + ((_tot + _w) & 0)
          ) : (
            let cmd_o = gm_get_u64_le(ctx + 128, 7 * 16) in
            let cmd_l = gm_get_u64_le(ctx + 128, 7 * 16 + 8) in
            let cb = ctx + 1024 in
            let _cc = gm_put_u64_le(ctx + 960, 0, cb) + gm_put_u64_le(ctx + 960, 8, lp + cmd_o) in
            let _cp = iterate(gm_cg_copy_n_step, cmd_l, 0 + (_cc & 0), ctx + 960) in
            let _cz = gm_sb(cb, cmd_l, 0) in
            let _sh = gm_p5b_w_sh(ctx + 640) + gm_p5b_w_dash_c(ctx + 660) in
            let av = ctx + 700 in
            let _av = gm_put_u64_le(av, 0, ctx + 640) + gm_put_u64_le(av, 8, ctx + 660) + gm_put_u64_le(av, 16, cb) + gm_put_u64_le(av, 24, 0) + gm_put_u64_le(ctx + 750, 0, 0) in
            let rc = gm_run_redir(ctx + 640 + ((_tot + _cp + _cz + _sh + _av) & 0), av, ctx + 750, 0, 0, ctx + 768) in
            rc == 0 ? (pass_cnt + 1) : (
              let _fc = gm_put_u64_le(ctx, 56, gm_get_u64_le(ctx, 56) + 1) in
              let _w = sys_write(2, "CI_GRAPH_CHECK_FAIL id=", 23) + sys_write(2, lp, id_l) + sys_write(2, " rc=", 4) + gm_cg_wu(ctx + 800, 2, rc) + sys_write(2, "\n", 1) in
              pass_cnt + ((_fc + _w) & 0)
            )
          )
        )
      )
    )
  );

// Stats table: tool buckets stored at meta + 32768 (max 64 tools, each 16B: ptr, len, count -> 24B -> 1536B)
effect(mmap) fn gm_cg_add_tool_step(found:int, ti:int, ctx:int) -> int =
  found == 1 ? 1 : (
    let tbl = gm_get_u64_le(ctx, 0) in
    let tp = gm_get_u64_le(ctx, 8) in
    let tl = gm_get_u64_le(ctx, 16) in
    let ep = gm_get_u64_le(tbl, ti * 24) in
    let el = gm_get_u64_le(tbl, ti * 24 + 8) in
    (el == tl && gm_cg_eq_sub(ctx + 64, ep, tp, tl) == 1) ? (
      let _u = gm_put_u64_le(tbl, ti * 24 + 16, gm_get_u64_le(tbl, ti * 24 + 16) + 1) in 1 + (_u & 0)
    ) : 0
  );

effect(mmap) fn gm_cg_add_tool(ctx:int, tbl:int, n_ptr:int, tp:int, tl:int) -> int =
  let nt = gm_get_u64_le(n_ptr, 0) in
  let _w = gm_put_u64_le(ctx, 0, tbl) + gm_put_u64_le(ctx, 8, tp) + gm_put_u64_le(ctx, 16, tl) in
  let f = iterate(gm_cg_add_tool_step, nt, 0 + (_w & 0), ctx) in
  f == 1 ? 0 : (
    nt >= 64 ? 0 : (
      let _u = gm_put_u64_le(tbl, nt * 24, tp) + gm_put_u64_le(tbl, nt * 24 + 8, tl) +
               gm_put_u64_le(tbl, nt * 24 + 16, 1) + gm_put_u64_le(n_ptr, 0, nt + 1) in
      _u & 0
    )
  );

effect(mmap) fn gm_cg_stats_inp_step(acc:int, i:int, ctx:int) -> int =
  let ip = gm_get_u64_le(ctx, 0) in
  let il = gm_get_u64_le(ctx, 8) in
  let st = gm_get_u64_le(ctx, 16) in
  let utbl = gm_get_u64_le(ctx, 24) in
  let nu_ptr = gm_get_u64_le(ctx, 32) in
  let c = gm_ub(ip, i) in
  (c == 44 || i == il - 1) ? (
    let tl = c == 44 ? (i - st) : (i - st + 1) in
    let _ns = gm_put_u64_le(ctx, 16, i + 1) in
    (tl <= 0 || (tl == 1 && gm_ub(ip, st) == 45)) ? (acc + (_ns & 0)) : (
      let nu = gm_get_u64_le(nu_ptr, 0) in
      let _w = gm_put_u64_le(ctx + 64, 0, utbl) + gm_put_u64_le(ctx + 64, 8, ip + st) + gm_put_u64_le(ctx + 64, 16, tl) in
      let f = iterate(gm_cg_add_tool_step, nu, 0 + ((_ns + _w) & 0), ctx + 64) in
      f == 1 ? acc : (
        nu >= 1024 ? acc : (
          let _u = gm_put_u64_le(utbl, nu * 24, ip + st) + gm_put_u64_le(utbl, nu * 24 + 8, tl) +
                   gm_put_u64_le(utbl, nu * 24 + 16, 1) + gm_put_u64_le(nu_ptr, 0, nu + 1) in
          acc + 1 + (_u & 0)
        )
      )
    )
  ) : acc;

effect(mmap) fn gm_cg_stats_step(tcnt:int, idx:int, ctx:int) -> int =
  idx == 0 ? tcnt : (
    let buf = gm_get_u64_le(ctx, 0) in
    let meta = gm_get_u64_le(ctx, 8) in
    let ttbl = gm_get_u64_le(ctx, 16) in
    let nt_ptr = gm_get_u64_le(ctx, 24) in
    let utbl = gm_get_u64_le(ctx, 32) in
    let nu_ptr = gm_get_u64_le(ctx, 40) in
    let loff = gm_get_u64_le(meta, idx * 16) in
    let llen = gm_get_u64_le(meta, idx * 16 + 8) in
    llen == 0 ? tcnt : (
      let lp = buf + loff in
      let fc = gm_cg_split_cols(ctx + 64, lp, llen, ctx + 128) in
      fc != 8 ? tcnt : (
        let tool_o = gm_get_u64_le(ctx + 128, 32) in
        let tool_l = gm_get_u64_le(ctx + 128, 40) in
        let inp_o = gm_get_u64_le(ctx + 128, 5 * 16) in
        let inp_l = gm_get_u64_le(ctx + 128, 5 * 16 + 8) in
        let _at = gm_cg_add_tool(ctx + 384, ttbl, nt_ptr, lp + tool_o, tool_l) in
        let _ic = gm_put_u64_le(ctx + 512, 0, lp + inp_o) + gm_put_u64_le(ctx + 512, 8, inp_l) +
                  gm_put_u64_le(ctx + 512, 16, 0) + gm_put_u64_le(ctx + 512, 24, utbl) +
                  gm_put_u64_le(ctx + 512, 32, nu_ptr) in
        let _ai = iterate(gm_cg_stats_inp_step, inp_l, 0 + ((_at + _ic) & 0), ctx + 512) in
        tcnt + 1 + (_ai & 0)
      )
    )
  );

effect(mmap, write) fn gm_cg_print_tool_step(acc:int, ti:int, ctx:int) -> int =
  let tbl = gm_get_u64_le(ctx, 0) in
  let ep = gm_get_u64_le(tbl, ti * 24) in
  let el = gm_get_u64_le(tbl, ti * 24 + 8) in
  let ec = gm_get_u64_le(tbl, ti * 24 + 16) in
  let _w = sys_write(1, " ", 1) + sys_write(1, ep, el) + sys_write(1, "=", 1) +
           gm_cg_wu(ctx + 32, 1, ec) in
  acc + (_w & 0);

effect(mmap, fs_rw, proc, read, write, close, fork, dup2, execve, wait4, exit_group)
fn gm_do_ci_graph(mem:int, argc:int) -> int =
  let has_root = (argc >= 4 && gm_p5_is_root(gm_arg(mem, 2)) == 1) ? 1 : 0 in
  let base = has_root == 1 ? 4 : 2 in
  let root_ptr = has_root == 1 ? gm_arg(mem, 3) : (let u = gm_sb(mem + 600, 0, 46) + gm_sb(mem + 600, 1, 0) in mem + 600 + (u & 0)) in
  argc <= base ? (
    let _w = sys_write(2, "Usage: gs ci-graph --check|--affected|--affected-ids|--run-affected [--dry-run]|--nightly|--nightly-ids|--stats [files...]\n", 123) in
    sys_exit(2 + (_w & 0))
  ) : (
    let mode_ptr = gm_arg(mem, base) in
    let _ts = gm_p5b_w_tsv_sfx(mem + 3000) in
    let _tp = gm_ev_join(mem, mem + 3072, root_ptr, mem + 3000 + (_ts & 0)) in
    let buf = sys_mmap_rw(524288) in
    let meta = sys_mmap_rw(65536) in
    let total = gm_cg_read_big(mem + 3072 + (_tp & 0), buf, 524287) in
    total < 0 ? (
      let _w = sys_write(2, "CI_GRAPH_FAIL missing ci/checks.tsv\n", 36) in
      sys_exit(1 + (_w & 0))
    ) : (
      let nlines = gm_cg_split_lines(mem + 8192, buf, total, meta) in
      (gm_p5b_is_check(mode_ptr) == 1 || gm_p5b_is_verify_f(mode_ptr) == 1) ? (
        sys_exit(gm_cg_do_check(mem, buf, meta, nlines))
      ) : (gm_p5b_is_all(mode_ptr) == 1 || gm_p5b_is_nightly(mode_ptr) == 1) ? (
        let _w = gm_put_u64_le(mem + 8192, 0, buf) + gm_put_u64_le(mem + 8192, 8, meta) + gm_put_u64_le(mem + 8192, 16, 0) in
        let _d = iterate(gm_cg_dump_step, nlines, 0 + (_w & 0), mem + 8192) in
        sys_exit(_d & 0)
      ) : (gm_p5b_is_all_ids(mode_ptr) == 1 || gm_p5b_is_nightly_ids(mode_ptr) == 1) ? (
        let _w = gm_put_u64_le(mem + 8192, 0, buf) + gm_put_u64_le(mem + 8192, 8, meta) + gm_put_u64_le(mem + 8192, 16, 1) in
        let _d = iterate(gm_cg_dump_step, nlines, 0 + (_w & 0), mem + 8192) in
        sys_exit(_d & 0)
      ) : gm_p5b_is_stats(mode_ptr) == 1 ? (
        let ttbl = meta + 32768 in
        let utbl = meta + 36864 in
        let nt_ptr = meta + 32704 in
        let nu_ptr = meta + 32712 in
        let _z = gm_put_u64_le(nt_ptr, 0, 0) + gm_put_u64_le(nu_ptr, 0, 0) +
                 gm_put_u64_le(mem + 8192, 0, buf) + gm_put_u64_le(mem + 8192, 8, meta) +
                 gm_put_u64_le(mem + 8192, 16, ttbl) + gm_put_u64_le(mem + 8192, 24, nt_ptr) +
                 gm_put_u64_le(mem + 8192, 32, utbl) + gm_put_u64_le(mem + 8192, 40, nu_ptr) in
        let tcnt = iterate(gm_cg_stats_step, nlines, 0 + (_z & 0), mem + 8192) in
        let nu = gm_get_u64_le(nu_ptr, 0) in
        let nt = gm_get_u64_le(nt_ptr, 0) in
        let _o1 = sys_write(1, "checks=", 7) + gm_cg_wu(mem + 7200, 1, tcnt) +
                  sys_write(1, " unique_inputs=", 15) + gm_cg_wu(mem + 7200, 1, nu) +
                  sys_write(1, "\ntools:", 7) in
        let _pc = gm_put_u64_le(mem + 8192, 0, ttbl) in
        let _o2 = iterate(gm_cg_print_tool_step, nt, 0 + ((_o1 + _pc) & 0), mem + 8192) in
        let _o3 = sys_write(1, "\n", 1) in
        sys_exit(_o3 & 0)
      ) : (gm_p5b_is_affected(mode_ptr) == 1 || gm_p5b_is_aff_ids(mode_ptr) == 1 || gm_p5b_is_run_aff(mode_ptr) == 1) ? (
        let is_run = gm_p5b_is_run_aff(mode_ptr) == 1 ? 1 : 0 in
        let is_dry = (is_run == 1 && argc > base + 1 && gm_p5b_is_dry_run(gm_arg(mem, base + 1)) == 1) ? 1 : 0 in
        let fbase = base + 1 + is_dry in
        let nfiles = argc > fbase ? (argc - fbase) : 0 in
        let amode = is_run == 1 ? (is_dry == 1 ? 2 : 3) : (gm_p5b_is_aff_ids(mode_ptr) == 1 ? 1 : 0) in
        let _gt = gm_p5b_w_trig_tsv(mem + 8208) + gm_p5b_w_trig_seed(mem + 8256) + gm_put_u64_le(mem + 8192, 0, fbase) + gm_put_u64_le(mem + 8192, 8, mem) in
        let gall = nfiles > 0 ? iterate(gm_cg_gall_step, nfiles, 0 + (_gt & 0), mem + 8192) : 0 in
        let ctx = mem + 8192 in
        let _w = gm_put_u64_le(ctx, 0, buf) + gm_put_u64_le(ctx, 8, meta) +
                 gm_put_u64_le(ctx, 16, amode) + gm_put_u64_le(ctx, 24, fbase) +
                 gm_put_u64_le(ctx, 32, nfiles) + gm_put_u64_le(ctx, 40, gall) +
                 gm_put_u64_le(ctx, 48, 0) + gm_put_u64_le(ctx, 56, 0) in
        let passed = nfiles > 0 ? iterate(gm_cg_aff_step, nlines, 0 + (_w & 0), ctx) : 0 in
        let tot = gm_get_u64_le(ctx, 48) in
        let bad = gm_get_u64_le(ctx, 56) in
        is_run == 1 ? (
          let _o = sys_write(1, "CI_GRAPH_RUN affected=", 22) + gm_cg_wu(mem + 7200, 1, tot) +
                   sys_write(1, " pass=", 6) + gm_cg_wu(mem + 7200, 1, passed) +
                   sys_write(1, " fail=", 6) + gm_cg_wu(mem + 7200, 1, bad) +
                   sys_write(1, " dry_run=", 9) + gm_cg_wu(mem + 7200, 1, is_dry) +
                   sys_write(1, "\n", 1) in
          sys_exit((bad == 0 ? 0 : 1) + (_o & 0))
        ) : sys_exit(0)
      ) : (
        let _w = sys_write(2, "Unknown ci-graph mode: ", 23) + sys_write(2, mode_ptr, gm_p5_strlen(mem, mode_ptr)) + sys_write(2, "\n", 1) in
        sys_exit(2 + (_w & 0))
      )
    )
  );

// ---- Phase 5B: native `build` (rt==3) ----
effect(mmap, fs_rw, proc, read, write, close, mkdirat, fork, dup2, execve, wait4, exit_group)
fn gm_do_build(mem:int, argc:int) -> int =
  let has_root = (argc >= 4 && gm_p5_is_root(gm_arg(mem, 2)) == 1) ? 1 : 0 in
  let base = has_root == 1 ? 4 : 2 in
  let root_ptr = has_root == 1 ? gm_arg(mem, 3) : (let u = gm_sb(mem + 600, 0, 46) + gm_sb(mem + 600, 1, 0) in mem + 600 + (u & 0)) in
  argc <= base ? (
    let _w = sys_write(2, "Usage: scripts/gs build [--incremental] <entry.gs> [-o] <output.elf> [opts...]\n", 79) in
    sys_exit(2 + (_w & 0))
  ) : (
    let _s = gm_ev_w_seed_sfx(mem + 3000) + gm_ev_w_cas_sfx(mem + 3080) +
             gm_p5b_w_cas_build(mem + 3140) + gm_p5b_w_cas_cc(mem + 3200) +
             gm_p5b_w_cdir(mem + 3260) + gm_p5b_w_inc_elf(mem + 3320) +
             gm_p5b_w_inc_cas(mem + 3380) + gm_p5b_w_inc_src(mem + 3440) +
             gm_ev_w_f_det(mem + 640) + gm_p5b_w_f_cli(mem + 3500) +
             gm_p5b_w_f_reg(mem + 3520) + gm_p5b_w_f_scl(mem + 3540) +
             gm_p5b_w_f_0(mem + 3560) + gm_p5b_w_f_ri(mem + 3580) +
             gm_p5_w_null_tmp(mem + 5632) in
    let _j = gm_ev_join(mem, mem + 4096, root_ptr, mem + 3000 + (_s & 0)) +
             gm_ev_join(mem, mem + 4352, root_ptr, mem + 3140) +
             gm_ev_join(mem, mem + 4608, root_ptr, mem + 3200) +
             gm_ev_join(mem, mem + 4864, root_ptr, mem + 3260) +
             gm_ev_join(mem, mem + 5120, root_ptr, mem + 3320) +
             gm_ev_join(mem, mem + 5376, root_ptr, mem + 3380) +
             gm_ev_join(mem, mem + 5888, root_ptr, mem + 3440) in
    let a0 = gm_arg(mem, base) in
    gm_p5b_is_inc(a0) == 1 ? (
      argc < base + 3 ? (
        let _w = sys_write(2, "Usage: scripts/gs build --incremental <entry.gs> <output.elf> [opts...]\n", 72) in
        sys_exit(2 + (_w & 0))
      ) : (
        let inc_bin = gm_p5_exists(mem + 5120 + (_j & 0)) == 1 ? (mem + 5120) : (mem + 5376) in
        let av = mem + 1024 in
        let _e = gm_put_u64_le(mem + 2048, 0, 0) +
                 gm_put_u64_le(av, 0, inc_bin) +
                 gm_put_u64_le(av, 8, gm_arg(mem, base + 1)) +
                 gm_put_u64_le(av, 16, gm_arg(mem, base + 2)) +
                 gm_put_u64_le(av, 24, mem + 3580) +
                 gm_put_u64_le(av, 32, 0) in
        let ex = sys_execve(inc_bin + (_e & 0), av, mem + 2048) in
        let _w = sys_write(2, "GS_UNIFIED_CLI=FAIL (missing gs_incremental_build.elf)\n", 55) in
        sys_exit(1 + ((ex + _w) & 0))
      )
    ) : (
      let _rem = argc - base in
      _rem < 2 ? (
        let _w = sys_write(2, "Usage: scripts/gs build [--incremental] <entry.gs> [-o] <output.elf> [opts...]\n", 79) in
        sys_exit(2 + (_w & 0))
      ) : (
        let is_o = gm_p5b_is_dash_o(gm_arg(mem, base + 1)) == 1 ? 1 : 0 in
        (is_o == 1 && _rem < 3) ? (
          let _w = sys_write(2, "Usage: scripts/gs build <entry.gs> -o <output.elf> [opts...]\n", 61) in
          sys_exit(2 + (_w & 0))
        ) : (
          let entry = gm_arg(mem, base) in
          let out_p = is_o == 1 ? gm_arg(mem, base + 2) : gm_arg(mem, base + 1) in
          let opt_start = base + 2 + is_o in
          let _e = gm_put_u64_le(mem + 2048, 0, 0) in
          // Fast-path warm CAS build if no extra flags and both CAS ELFs exist
          let cas_ok = (opt_start == argc && gm_p5_exists(mem + 4352 + (_j & 0)) == 1 && gm_p5_exists(mem + 4608) == 1) ? 1 : 0 in
          let cas_rc = cas_ok == 1 ? (
            let av = mem + 1024 in
            let _a = gm_put_u64_le(av, 0, mem + 4352) + gm_put_u64_le(av, 8, entry) +
                     gm_put_u64_le(av, 16, out_p) + gm_put_u64_le(av, 24, mem + 4864) +
                     gm_put_u64_le(av, 32, mem + 4608) + gm_put_u64_le(av, 40, 0) in
            gm_run_redir(mem + 4352 + ((_a + _e) & 0), av, mem + 2048, 0, 0, mem + 2176)
          ) : 200 in
          cas_rc == 0 ? sys_exit(0) :
          cas_rc == 42 ? sys_exit(42) : (
            // Fallback: invoke bootstrap/gs-seed.x86_64.elf --det-compile <entry> <out> --cli --regions 0 --scalars 0
            let av = mem + 1024 in
            let _a = gm_put_u64_le(av, 0, mem + 4096) +
                     gm_put_u64_le(av, 8, mem + 640) +
                     gm_put_u64_le(av, 16, entry) +
                     gm_put_u64_le(av, 24, out_p) +
                     gm_put_u64_le(av, 32, mem + 3500) +
                     gm_put_u64_le(av, 40, mem + 3520) +
                     gm_put_u64_le(av, 48, mem + 3560) +
                     gm_put_u64_le(av, 56, mem + 3540) +
                     gm_put_u64_le(av, 64, mem + 3560) +
                     gm_put_u64_le(av, 72, 0) in
            let ex = sys_execve(mem + 4096 + (_a & 0), av, mem + 2048) in
            let _w = sys_write(2, "GS_BUILD=FAIL exec seed\n", 24) in
            sys_exit(1 + ((ex + _w) & 0))
          )
        )
      )
    )
  );

// ---- Phase 5B: native `verify` (rt==11) ----
effect(mmap, fs_rw, proc, read, write, close, fork, dup2, execve, wait4, exit_group)
fn gm_vp2_file_step(ok_cnt:int, i:int, ctx:int) -> int =
  ok_cnt < 0 ? ok_cnt : (
    let fbase = gm_get_u64_le(ctx, 0) in
    let seed = gm_get_u64_le(ctx, 8) in
    let mem = gm_get_u64_le(ctx, 16) in
    let fpath = gm_arg(mem, fbase + i) in
    let out_p = ctx + 1024 in
    let _op = gm_p5b_w_vp_pfx(out_p) + gm_p5b_w_vp_sfx(out_p + 13) in
    let cap_p = ctx + 1152 in
    let _cp = gm_p5b_w_out_cap(cap_p) in
    let av = ctx + 256 in
    let _a = gm_put_u64_le(av, 0, seed) +
             gm_put_u64_le(av, 8, ctx + 512) +
             gm_put_u64_le(av, 16, fpath) +
             gm_put_u64_le(av, 24, out_p + ((_op + _cp) & 0)) +
             gm_put_u64_le(av, 32, ctx + 544) +
             gm_put_u64_le(av, 40, ctx + 560) +
             gm_put_u64_le(av, 48, ctx + 576) +
             gm_put_u64_le(av, 56, ctx + 592) +
             gm_put_u64_le(av, 64, ctx + 576) +
             gm_put_u64_le(av, 72, 0) in
    let _e = gm_put_u64_le(ctx + 384, 0, 0) in
    let rc = gm_run_redir(seed + ((_a + _e) & 0), av, ctx + 384, 0, cap_p, ctx + 400) in
    rc != 0 ? (
      let _w = sys_write(2, "GS_VERIFY_TWO_PHASE=FAIL phase=2 file=", 38) + gm_err_nl(fpath) in
      (0 - 1) + (_w & 0)
    ) : (
      let rbuf = ctx + 1280 in
      let rn = gm_ev_read_file(cap_p, rbuf, 512) in
      let _u1 = sys_unlinkat(0 - 100, out_p, 0) in
      let _u2 = sys_unlinkat(0 - 100, cap_p, 0) in
      let h1 = gm_cg_mem_has(ctx + 2048, rbuf, rn, ctx + 608, 15) in
      let h2 = gm_cg_mem_has(ctx + 2048, rbuf, rn, ctx + 640, 7) in
      let h3 = gm_cg_mem_has(ctx + 2048, rbuf, rn, ctx + 656, 13) in
      (h1 == 1 && h2 == 1 && h3 == 1) ? (ok_cnt + 1 + ((_u1 + _u2) & 0)) : (
        let _w = sys_write(2, "GS_VERIFY_TWO_PHASE=FAIL phase=2 reason=det_or_libc_check\n", 58) in
        (0 - 1) + (_w & 0)
      )
    )
  );

effect(mmap, fs_rw, proc, read, write, close, fork, dup2, execve, wait4, exit_group)
fn gm_do_verify(mem:int, argc:int) -> int =
  let has_root = (argc >= 4 && gm_p5_is_root(gm_arg(mem, 2)) == 1) ? 1 : 0 in
  let base = has_root == 1 ? 4 : 2 in
  let root_ptr = has_root == 1 ? gm_arg(mem, 3) : (let u = gm_sb(mem + 600, 0, 46) + gm_sb(mem + 600, 1, 0) in mem + 600 + (u & 0)) in
  argc <= base ? (
    let _p = gm_write_unified_path(mem + 1024) in
    gm_exec_target(mem, mem + 1024 + (_p & 0), argc, 0)
  ) : (
    let a0 = gm_arg(mem, base) in
    gm_p5b_is_static(a0) == 1 ? (
      argc <= base + 1 ? (
        let _w = sys_write(2, "usage: scripts/gs verify --static <file1.gs> [file2.gs ...]\n", 60) in
        sys_exit(2 + (_w & 0))
      ) : (
        let _p = gm_write_unified_path(mem + 1024) in
        gm_exec_target(mem, mem + 1024 + (_p & 0), argc, 0)
      )
    ) : gm_p5b_is_twophase(a0) == 1 ? (
      argc <= base + 1 ? (
        let _w = sys_write(2, "usage: scripts/gs verify --two-phase <file1.gs> [file2.gs ...]\n", 63) in
        sys_exit(2 + (_w & 0))
      ) : (
        let ctx = mem + 8192 in
        let _ws = gm_ev_w_seed_sfx(mem + 3000) in
        let _js = gm_ev_join(mem, mem + 4096, root_ptr, mem + 3000 + (_ws & 0)) in
        let _f = gm_ev_w_f_det(ctx + 512) + gm_p5b_w_f_cli(ctx + 544) +
                 gm_p5b_w_f_reg(ctx + 560) + gm_p5b_w_f_0(ctx + 576) +
                 gm_p5b_w_f_scl(ctx + 592) + gm_p5b_w_pass_tok(ctx + 608) +
                 gm_p5b_w_det_tok(ctx + 640) + gm_p5b_w_zl_tok(ctx + 656) +
                 gm_p5b_w_mask_def(ctx + 700) in
        let _c = gm_put_u64_le(ctx, 0, base + 1) + gm_put_u64_le(ctx, 8, mem + 4096) + gm_put_u64_le(ctx, 16, mem) in
        let nfiles = argc - (base + 1) in
        let ok = iterate(gm_vp2_file_step, nfiles, 0 + ((_js + _f + _c) & 0), ctx) in
        ok < 0 ? sys_exit(1) : (
          let _o = sys_write(1, "GS_VERIFY_TWO_PHASE=PASS phase1=OK phase2=OK files=", 51) +
                   gm_cg_wu(mem + 7200, 1, ok) +
                   sys_write(1, " mask=3103\n", 11) in
          sys_exit(_o & 0)
        )
      )
    ) : (gm_ub(a0, 0) == 45 &&
         gm_p5b_is_list_dom(a0) == 0 &&
         gm_p5b_is_dry_run(a0) == 0 &&
         gm_p5b_is_selftest(a0) == 0) ? (
      let _w = sys_write(2, "ERR: unknown verify option '", 28) + sys_write(2, a0, gm_p5_strlen(mem, a0)) + sys_write(2, "'\n", 2) in
      sys_exit(2 + (_w & 0))
    ) : (
      let _p = gm_write_unified_path(mem + 1024) in
      gm_exec_target(mem, mem + 1024 + (_p & 0), argc, 0)
    )
  );


// ==== Phase 5C: check, mcp, o32, ci-stats, compile ====

effect(mmap) fn gm_p5c_match_one(ctx:int, p:int, lst:int, start:int, elen:int) -> int =
  gm_p5_strlen(ctx, p) != elen ? 0 : (
    let _c = gm_put_u64_le(ctx + 16, 0, p) + gm_put_u64_le(ctx + 16, 8, lst + start) + gm_put_u64_le(ctx + 16, 16, 0) in
    let mm = iterate(gm_p5c_match_at_step, elen, 0 + (_c & 0), ctx + 16) in
    mm == 0 ? 1 : 0
  );

effect(mmap) fn gm_p5c_match_list_step(acc:int, i:int, ctx:int) -> int =
  let found = acc & 1 in
  let start = acc >> 1 in
  found == 1 ? acc : (
    let lst = gm_get_u64_le(ctx, 0) in
    let c = gm_ub(lst, i) in
    (c == 124 || c == 0) ? (
      let p = gm_get_u64_le(ctx, 8) in
      let elen = i - start in
      let m = gm_p5c_match_one(ctx + 32, p, lst, start, elen) in
      m == 1 ? 1 : ((i + 1) << 1)
    ) : acc
  );

effect(mmap) fn gm_p5c_in_list(ctx:int, p:int, lst:int, llen:int) -> int =
  let _w = gm_put_u64_le(ctx, 0, lst) + gm_put_u64_le(ctx, 8, p) in
  let r = iterate(gm_p5c_match_list_step, llen + 1, 0 + (_w & 0), ctx) in
  r & 1;


effect(mmap) fn gm_p5c_match_at_step(mm:int, i:int, ctx:int) -> int =
  mm != 0 ? mm : (
    let hay = gm_get_u64_le(ctx, 0) in
    let ndl = gm_get_u64_le(ctx, 8) in
    let pos = gm_get_u64_le(ctx, 16) in
    gm_ub(hay, pos + i) != gm_ub(ndl, i) ? 1 : 0
  );

effect(mmap) fn gm_p5c_contains_step(found:int, pos:int, ctx:int) -> int =
  found == 1 ? 1 : (
    let hay = gm_get_u64_le(ctx, 0) in
    let ndl = gm_get_u64_le(ctx, 8) in
    let nlen = gm_get_u64_le(ctx, 16) in
    let _w = gm_put_u64_le(ctx + 32, 0, hay) + gm_put_u64_le(ctx + 32, 8, ndl) + gm_put_u64_le(ctx + 32, 16, pos) in
    let mm = iterate(gm_p5c_match_at_step, nlen, 0 + (_w & 0), ctx + 32) in
    mm == 0 ? 1 : 0
  );

effect(mmap) fn gm_p5c_contains(ctx:int, hay:int, hlen:int, ndl:int, nlen:int) -> int =
  hlen < nlen ? 0 : (
    let _w = gm_put_u64_le(ctx, 0, hay) + gm_put_u64_le(ctx, 8, ndl) + gm_put_u64_le(ctx, 16, nlen) in
    iterate(gm_p5c_contains_step, (hlen - nlen) + 1, 0 + (_w & 0), ctx)
  );

effect(mmap) fn gm_p5c_nul_step(cnt:int, i:int, buf:int) -> int =
  gm_ub(buf, i) == 0 ? cnt + 1 : cnt;

effect(mmap, fs_rw, read, write, close, fstat, pipe2, fork, dup2, execve, wait4, exit_group)
fn gm_p5c_read_all_step(pos:int, i:int, ctx:int) -> int =
  let done = gm_get_u64_le(ctx, 16) in
  done != 0 ? pos : (
    let fd = gm_get_u64_le(ctx, 0) in
    let buf = gm_get_u64_le(ctx, 8) in
    let cap = gm_get_u64_le(ctx, 24) in
    let rem = cap - pos in
    rem <= 0 ? (let _w = gm_put_u64_le(ctx, 16, 1) in pos + (_w & 0)) : (
      let n = sys_read(fd, buf + pos, rem) in
      n <= 0 ? (let _w = gm_put_u64_le(ctx, 16, 1) in pos + (_w & 0)) : pos + n
    )
  );

effect(mmap, write)
fn gm_p5c_emit_route(mem:int, sub:int) -> int =
  let _w1 = sys_write(1, sub, gm_p5_strlen(mem + 9200, sub)) in
  let r =
      (let _wl = gm_p5c_w_23(mem + 13000) in gm_p5c_in_list(mem + 9000, sub, mem + 13000 + (_wl & 0), 104)) == 1 ? sys_write(1, " -> build\n", 10) :
      (let _wl = gm_p5c_w_24(mem + 13000) in gm_p5c_in_list(mem + 9000, sub, mem + 13000 + (_wl & 0), 48)) == 1 ? sys_write(1, " -> run\n", 8) :
      (let _wl = gm_p5c_w_25(mem + 13000) in gm_p5c_in_list(mem + 9000, sub, mem + 13000 + (_wl & 0), 64)) == 1 ? sys_write(1, " -> test\n", 9) :
      (let _wl = gm_p5c_w_26(mem + 13000) in gm_p5c_in_list(mem + 9000, sub, mem + 13000 + (_wl & 0), 384)) == 1 ? sys_write(1, " -> check\n", 10) :
      (let _wl = gm_p5c_w_27(mem + 13000) in gm_p5c_in_list(mem + 9000, sub, mem + 13000 + (_wl & 0), 33)) == 1 ? sys_write(1, " -> land\n", 9) :
      (let _wl = gm_p5c_w_28(mem + 13000) in gm_p5c_in_list(mem + 9000, sub, mem + 13000 + (_wl & 0), 80)) == 1 ? sys_write(1, " -> query\n", 10) :
      (let _wl = gm_p5c_w_29(mem + 13000) in gm_p5c_in_list(mem + 9000, sub, mem + 13000 + (_wl & 0), 34)) == 1 ? sys_write(1, " -> doctor\n", 11) :
      (let _wl = gm_p5c_w_30(mem + 13000) in gm_p5c_in_list(mem + 9000, sub, mem + 13000 + (_wl & 0), 3)) == 1 ? sys_write(1, " -> mcp\n", 8) :
      (0 - 1) in
  r < 0 ? (
    let _e = sys_write(2, "ERR: unknown subcommand '", 25) +
             sys_write(2, sub, gm_p5_strlen(mem + 9200, sub)) +
             sys_write(2, "'\n", 2) in
    2 + (_e & 0)
  ) : (0 + ((_w1 + r) & 0));


effect(mmap) fn gm_p5c_w_0(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 7161113929356619311) in
  let q1 = gm_put_u64_le(d, 8, 7435288371925050728) in
  let q2 = gm_put_u64_le(d, 16, 8030585991949672307) in
  let q3 = gm_put_u64_le(d, 24, 7810775982522332277) in
  let q4 = gm_put_u64_le(d, 32, 7810700206431106150) in
  let q5 = gm_put_u64_le(d, 40, 102) in
  41 + ((q0 + q1 + q2 + q3 + q4 + q5) & 0);
effect(mmap) fn gm_p5c_w_1(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 7161113929356619311) in
  let q1 = gm_put_u64_le(d, 8, 7435288371925050728) in
  let q2 = gm_put_u64_le(d, 16, 7307484473396125555) in
  let q3 = gm_put_u64_le(d, 24, 439905234532) in
  29 + ((q0 + q1 + q2 + q3) & 0);
effect(mmap) fn gm_p5c_w_2(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 133480762729846) in
  6 + ((q0) & 0);
effect(mmap) fn gm_p5c_w_3(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 474315907427) in
  5 + ((q0) & 0);
effect(mmap) fn gm_p5c_w_4(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 461229090915) in
  5 + ((q0) & 0);
effect(mmap) fn gm_p5c_w_5(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 7165064483209180463) in
  let q1 = gm_put_u64_le(d, 8, 8675448462125263969) in
  let q2 = gm_put_u64_le(d, 16, 8315667409661813605) in
  let q3 = gm_put_u64_le(d, 24, 7238537354835881311) in
  let q4 = gm_put_u64_le(d, 32, 112615740043113) in
  38 + ((q0 + q1 + q2 + q3 + q4) & 0);
effect(mmap) fn gm_p5c_w_6(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 7161113929356619311) in
  let q1 = gm_put_u64_le(d, 8, 7435288371925050728) in
  let q2 = gm_put_u64_le(d, 16, 8391155467030454131) in
  let q3 = gm_put_u64_le(d, 24, 28829629451037028) in
  31 + ((q0 + q1 + q2 + q3) & 0);
effect(mmap) fn gm_p5c_w_7(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 7161113929356619311) in
  let q1 = gm_put_u64_le(d, 8, 7435288371925050728) in
  let q2 = gm_put_u64_le(d, 16, 6875710706652766067) in
  let q3 = gm_put_u64_le(d, 24, 7810700141821911395) in
  let q4 = gm_put_u64_le(d, 32, 102) in
  33 + ((q0 + q1 + q2 + q3 + q4) & 0);
effect(mmap) fn gm_p5c_w_8(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 7165064483209180463) in
  let q1 = gm_put_u64_le(d, 8, 8675448462125263969) in
  let q2 = gm_put_u64_le(d, 16, 8315667409661813605) in
  let q3 = gm_put_u64_le(d, 24, 7161113043499446111) in
  let q4 = gm_put_u64_le(d, 32, 7380385139281257835) in
  let q5 = gm_put_u64_le(d, 40, 0) in
  40 + ((q0 + q1 + q2 + q3 + q4 + q5) & 0);
effect(mmap) fn gm_p5c_w_9(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 7161113929356619311) in
  let q1 = gm_put_u64_le(d, 8, 7435288371925050728) in
  let q2 = gm_put_u64_le(d, 16, 7017275838612594547) in
  let q3 = gm_put_u64_le(d, 24, 7810700137627741027) in
  let q4 = gm_put_u64_le(d, 32, 102) in
  33 + ((q0 + q1 + q2 + q3 + q4) & 0);
effect(mmap) fn gm_p5c_w_10(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 1953066341) in
  4 + ((q0) & 0);
effect(mmap) fn gm_p5c_w_11(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 8243124630419564908) in
  let q1 = gm_put_u64_le(d, 8, 7956073) in
  11 + ((q0 + q1) & 0);
effect(mmap) fn gm_p5c_w_12(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 1802398060) in
  4 + ((q0) & 0);
effect(mmap) fn gm_p5c_w_13(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 7953758467211490095) in
  let q1 = gm_put_u64_le(d, 8, 3706232096036316777) in
  let q2 = gm_put_u64_le(d, 16, 50) in
  17 + ((q0 + q1 + q2) & 0);
effect(mmap) fn gm_p5c_w_14(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 3275074807475827759) in
  let q1 = gm_put_u64_le(d, 8, 3345718694720451439) in
  let q2 = gm_put_u64_le(d, 16, 7633012) in
  19 + ((q0 + q1 + q2) & 0);
effect(mmap) fn gm_p5c_w_15(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 431315580258) in
  5 + ((q0) & 0);
effect(mmap) fn gm_p5c_w_16(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 7236828772805731119) in
  let q1 = gm_put_u64_le(d, 8, 7521905802273059937) in
  let q2 = gm_put_u64_le(d, 16, 8030879308269183845) in
  let q3 = gm_put_u64_le(d, 24, 110) in
  25 + ((q0 + q1 + q2 + q3) & 0);
effect(mmap) fn gm_p5c_w_17(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 8319381564436605283) in
  let q1 = gm_put_u64_le(d, 8, 0) in
  8 + ((q0 + q1) & 0);
effect(mmap) fn gm_p5c_w_18(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 7161113929356619311) in
  let q1 = gm_put_u64_le(d, 8, 7435288371925050728) in
  let q2 = gm_put_u64_le(d, 16, 8386093242581737331) in
  let q3 = gm_put_u64_le(d, 24, 7380385139331656801) in
  let q4 = gm_put_u64_le(d, 32, 0) in
  32 + ((q0 + q1 + q2 + q3 + q4) & 0);
effect(mmap) fn gm_p5c_w_19(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 8443532915428306221) in
  let q1 = gm_put_u64_le(d, 8, 133522705835379) in
  14 + ((q0 + q1) & 0);
effect(mmap) fn gm_p5c_w_20(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 8803820885617945901) in
  let q1 = gm_put_u64_le(d, 8, 133522705576549) in
  14 + ((q0 + q1) & 0);
effect(mmap) fn gm_p5c_w_21(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 8247343761545191983) in
  let q1 = gm_put_u64_le(d, 8, 7310236593828098145) in
  let q2 = gm_put_u64_le(d, 16, 3917909816997995621) in
  let q3 = gm_put_u64_le(d, 24, 439905234484) in
  29 + ((q0 + q1 + q2 + q3) & 0);
effect(mmap) fn gm_p5c_w_22(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 8026308938844876077) in
  let q1 = gm_put_u64_le(d, 8, 435610546285) in
  13 + ((q0 + q1) & 0);

effect(mmap) fn gm_p5c_w_23(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 8603404143969267305) in
  let q1 = gm_put_u64_le(d, 8, 8243121332085419644) in
  let q2 = gm_put_u64_le(d, 16, 7599088232674060662) in
  let q3 = gm_put_u64_le(d, 24, 7597692896551920748) in
  let q4 = gm_put_u64_le(d, 32, 8245918730102269292) in
  let q5 = gm_put_u64_le(d, 40, 8967341371692952932) in
  let q6 = gm_put_u64_le(d, 48, 7163384699739268467) in
  let q7 = gm_put_u64_le(d, 56, 8249594397556960301) in
  let q8 = gm_put_u64_le(d, 64, 7722939352798814821) in
  let q9 = gm_put_u64_le(d, 72, 8321653120869233253) in
  let q10 = gm_put_u64_le(d, 80, 3270573703190113637) in
  let q11 = gm_put_u64_le(d, 88, 7096675147673794661) in
  let q12 = gm_put_u64_le(d, 96, 8097879449467645807) in
  let q13 = gm_put_u64_le(d, 104, 0) in
  104 + ((q0 + q1 + q2 + q3 + q4 + q5 + q6 + q7 + q8 + q9 + q10 + q11 + q12 + q13) & 0);
effect(mmap) fn gm_p5c_w_24(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 3273683113719264626) in
  let q1 = gm_put_u64_le(d, 8, 7311716463418433907) in
  let q2 = gm_put_u64_le(d, 16, 3271129974537747556) in
  let q3 = gm_put_u64_le(d, 24, 8249602076773999986) in
  let q4 = gm_put_u64_le(d, 32, 8751475361678389349) in
  let q5 = gm_put_u64_le(d, 40, 8746391181324332397) in
  let q6 = gm_put_u64_le(d, 48, 0) in
  48 + ((q0 + q1 + q2 + q3 + q4 + q5 + q6) & 0);
effect(mmap) fn gm_p5c_w_25(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 7954872603489035636) in
  let q1 = gm_put_u64_le(d, 8, 8967634910998980707) in
  let q2 = gm_put_u64_le(d, 16, 8386654075301556067) in
  let q3 = gm_put_u64_le(d, 24, 8751735915869666419) in
  let q4 = gm_put_u64_le(d, 32, 3271130008695238524) in
  let q5 = gm_put_u64_le(d, 40, 8386097425864221037) in
  let q6 = gm_put_u64_le(d, 48, 8389750278319209573) in
  let q7 = gm_put_u64_le(d, 56, 7310584048293602153) in
  let q8 = gm_put_u64_le(d, 64, 0) in
  64 + ((q0 + q1 + q2 + q3 + q4 + q5 + q6 + q7 + q8) & 0);
effect(mmap) fn gm_p5c_w_26(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 7596583472138119267) in
  let q1 = gm_put_u64_le(d, 8, 8388346236263756910) in
  let q2 = gm_put_u64_le(d, 16, 8458178350114042925) in
  let q3 = gm_put_u64_le(d, 24, 8966787203840895332) in
  let q4 = gm_put_u64_le(d, 32, 8387220027151317093) in
  let q5 = gm_put_u64_le(d, 40, 8969312735961904764) in
  let q6 = gm_put_u64_le(d, 48, 7002386476393719158) in
  let q7 = gm_put_u64_le(d, 56, 7379555244528397420) in
  let q8 = gm_put_u64_le(d, 64, 8249595544010501497) in
  let q9 = gm_put_u64_le(d, 72, 7146479729936526437) in
  let q10 = gm_put_u64_le(d, 80, 7953747802941777256) in
  let q11 = gm_put_u64_le(d, 88, 7163384699740253807) in
  let q12 = gm_put_u64_le(d, 96, 8458997482368102511) in
  let q13 = gm_put_u64_le(d, 104, 8028914764391677040) in
  let q14 = gm_put_u64_le(d, 112, 7738140083767572839) in
  let q15 = gm_put_u64_le(d, 120, 7453295134204982396) in
  let q16 = gm_put_u64_le(d, 128, 8963700854384242041) in
  let q17 = gm_put_u64_le(d, 136, 3271142103356498285) in
  let q18 = gm_put_u64_le(d, 144, 7020122694384317040) in
  let q19 = gm_put_u64_le(d, 152, 8965368770405281143) in
  let q20 = gm_put_u64_le(d, 160, 7598247079570792812) in
  let q21 = gm_put_u64_le(d, 168, 7381240851587692902) in
  let q22 = gm_put_u64_le(d, 176, 8751164148550038317) in
  let q23 = gm_put_u64_le(d, 184, 7598819836007117692) in
  let q24 = gm_put_u64_le(d, 192, 8967908638188449123) in
  let q25 = gm_put_u64_le(d, 200, 7146496153958639205) in
  let q26 = gm_put_u64_le(d, 208, 7378696624545162600) in
  let q27 = gm_put_u64_le(d, 216, 8963975675299259237) in
  let q28 = gm_put_u64_le(d, 224, 8969034546585826657) in
  let q29 = gm_put_u64_le(d, 232, 8963964736939909480) in
  let q30 = gm_put_u64_le(d, 240, 8319381564436605283) in
  let q31 = gm_put_u64_le(d, 248, 8245933083897983100) in
  let q32 = gm_put_u64_le(d, 256, 8965368770405281140) in
  let q33 = gm_put_u64_le(d, 264, 7310575256332428129) in
  let q34 = gm_put_u64_le(d, 272, 7161113100311032444) in
  let q35 = gm_put_u64_le(d, 280, 8747795266263219307) in
  let q36 = gm_put_u64_le(d, 288, 8390321989971440173) in
  let q37 = gm_put_u64_le(d, 296, 7795013448100772979) in
  let q38 = gm_put_u64_le(d, 304, 8317701493645144937) in
  let q39 = gm_put_u64_le(d, 312, 8321637736565076013) in
  let q40 = gm_put_u64_le(d, 320, 7521905802172461173) in
  let q41 = gm_put_u64_le(d, 328, 7598247079570205025) in
  let q42 = gm_put_u64_le(d, 336, 7594585633993816422) in
  let q43 = gm_put_u64_le(d, 344, 7598247079570535536) in
  let q44 = gm_put_u64_le(d, 352, 7168723919609624934) in
  let q45 = gm_put_u64_le(d, 360, 7022364357789508449) in
  let q46 = gm_put_u64_le(d, 368, 7307199665340707700) in
  let q47 = gm_put_u64_le(d, 376, 7809634775519684397) in
  let q48 = gm_put_u64_le(d, 384, 0) in
  384 + ((q0 + q1 + q2 + q3 + q4 + q5 + q6 + q7 + q8 + q9 + q10 + q11 + q12 + q13 + q14 + q15 + q16 + q17 + q18 + q19 + q20 + q21 + q22 + q23 + q24 + q25 + q26 + q27 + q28 + q29 + q30 + q31 + q32 + q33 + q34 + q35 + q36 + q37 + q38 + q39 + q40 + q41 + q42 + q43 + q44 + q45 + q46 + q47 + q48) & 0);
effect(mmap) fn gm_p5c_w_27(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 8386107660703785324) in
  let q1 = gm_put_u64_le(d, 8, 8083237274595911779) in
  let q2 = gm_put_u64_le(d, 16, 8031718570463556705) in
  let q3 = gm_put_u64_le(d, 24, 7813868916163573356) in
  let q4 = gm_put_u64_le(d, 32, 121) in
  33 + ((q0 + q1 + q2 + q3 + q4) & 0);
effect(mmap) fn gm_p5c_w_28(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 8751475361963144561) in
  let q1 = gm_put_u64_le(d, 8, 8969325912972668269) in
  let q2 = gm_put_u64_le(d, 16, 8746397813139595629) in
  let q3 = gm_put_u64_le(d, 24, 7883882622037948540) in
  let q4 = gm_put_u64_le(d, 32, 8101247287958921584) in
  let q5 = gm_put_u64_le(d, 40, 8097879393784062817) in
  let q6 = gm_put_u64_le(d, 48, 8389750278319209576) in
  let q7 = gm_put_u64_le(d, 56, 8963964711165846377) in
  let q8 = gm_put_u64_le(d, 64, 7168716266166777445) in
  let q9 = gm_put_u64_le(d, 72, 7020660411053404257) in
  let q10 = gm_put_u64_le(d, 80, 0) in
  80 + ((q0 + q1 + q2 + q3 + q4 + q5 + q6 + q7 + q8 + q9 + q10) & 0);
effect(mmap) fn gm_p5c_w_29(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 7529018500076236644) in
  let q1 = gm_put_u64_le(d, 8, 3277609173389438053) in
  let q2 = gm_put_u64_le(d, 16, 7022374541274212397) in
  let q3 = gm_put_u64_le(d, 24, 8462107764404348786) in
  let q4 = gm_put_u64_le(d, 32, 25972) in
  34 + ((q0 + q1 + q2 + q3 + q4) & 0);
effect(mmap) fn gm_p5c_w_30(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 7365485) in
  3 + ((q0) & 0);
effect(mmap) fn gm_p5c_w_31(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 8026381506781016098) in
  let q1 = gm_put_u64_le(d, 8, 7957695011148355180) in
  let q2 = gm_put_u64_le(d, 16, 34) in
  17 + ((q0 + q1 + q2) & 0);
effect(mmap) fn gm_p5c_w_32(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 2466321564960910882) in
  let q1 = gm_put_u64_le(d, 8, 37814710924642) in
  14 + ((q0 + q1) & 0);
effect(mmap) fn gm_p5c_w_33(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 2466321564960910882) in
  let q1 = gm_put_u64_le(d, 8, 577664370) in
  12 + ((q0 + q1) & 0);
effect(mmap) fn gm_p5c_w_34(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 2466321564960910882) in
  let q1 = gm_put_u64_le(d, 8, 147982607732) in
  13 + ((q0 + q1) & 0);
effect(mmap) fn gm_p5c_w_35(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 2466321564960910882) in
  let q1 = gm_put_u64_le(d, 8, 37844624435299) in
  14 + ((q0 + q1) & 0);
effect(mmap) fn gm_p5c_w_36(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 2466321564960910882) in
  let q1 = gm_put_u64_le(d, 8, 147713843564) in
  13 + ((q0 + q1) & 0);
effect(mmap) fn gm_p5c_w_37(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 2466321564960910882) in
  let q1 = gm_put_u64_le(d, 8, 37905005639025) in
  14 + ((q0 + q1) & 0);
effect(mmap) fn gm_p5c_w_38(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 2466321564960910882) in
  let q1 = gm_put_u64_le(d, 8, 9695972227772260) in
  15 + ((q0 + q1) & 0);
effect(mmap) fn gm_p5c_w_39(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 4854687173319807815) in
  let q1 = gm_put_u64_le(d, 8, 21197747927598408) in
  15 + ((q0 + q1) & 0);
effect(mmap) fn gm_p5c_w_40(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 4926744767357735751) in
  let q1 = gm_put_u64_le(d, 8, 5426623499732271951) in
  let q2 = gm_put_u64_le(d, 16, 0) in
  16 + ((q0 + q1 + q2) & 0);
effect(mmap) fn gm_p5c_w_41(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 8245935277855697186) in
  let q1 = gm_put_u64_le(d, 8, 111555105798690) in
  14 + ((q0 + q1) & 0);
effect(mmap) fn gm_p5c_w_42(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 3258955099228037922) in
  let q1 = gm_put_u64_le(d, 8, 215557222963) in
  13 + ((q0 + q1) & 0);
effect(mmap) fn gm_p5c_w_43(d:int) -> int =
  let q0 = gm_put_u64_le(d, 0, 3258955099228037922) in
  let q1 = gm_put_u64_le(d, 8, 211262255667) in
  13 + ((q0 + q1) & 0);

effect(mmap) fn gm_ev_copy_argv_step(acc:int, i:int, ctx:int) -> int =
  let dst = gm_get_u64_le(ctx, 0) in
  let base = gm_get_u64_le(ctx, 8) in
  let mem = gm_get_u64_le(ctx, 16) in
  let u = gm_put_u64_le(dst, i * 8, gm_arg(mem, base + i)) in
  acc + (u & 0);

effect(mmap, write, execve, exit_group)
fn gm_p5c_exec_vec(mem:int, bin:int, argv:int) -> int =
  let rc = sys_execve(bin, argv, 0) in
  sys_exit(rc < 0 ? 127 : 1);

effect(mmap, fs_rw, read, write, close, fstat, pipe2, fork, dup2, execve, wait4, exit_group)
fn gm_p5c_run_wait(bin:int, argv:int) -> int =
  let pid = sys_fork() in
  pid < 0 ? 1 :
  pid == 0 ? (
    let _r = sys_execve(bin, argv, 0) in
    sys_exit(127 + (_r & 0))
  ) : (
    let st = sys_mmap_rw(4096) in
    let _w = sys_wait4(pid, st, 0, 0) in
    let raw = gm_ub(st, 0) | (gm_ub(st, 1) << 8) in
    (raw & 127) != 0 ? (128 + (raw & 127)) : ((raw >> 8) & 255)
  );

effect(mmap, write, execve, exit_group)
fn gm_p5c_do_check_inner(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let sub = gm_arg(mem, base) in
  (gm_p5c_is_help_flag(sub) == 1 || gm_eq2_h(sub) == 1 || gm_p5c_is_help_word(sub) == 1) ? (
    let _w = sys_write(1, "Usage: scripts/gs check [--list-canon|--router-selftest|--route <subcmd>|canon ...|verify ...|lint ...]\n", 104) in
    sys_exit(0 + (_w & 0))
  ) :
  gm_p5c_is_list_canon(sub) == 1 ? (
    let _w = sys_write(1, "build\nrun\ntest\ncheck\nland\nquery\ndoctor\nmcp\n", 43) in
    sys_exit(0 + (_w & 0))
  ) :
  gm_p5c_is_rtr_self(sub) == 1 ? (
    let _ws = gm_p5c_w_0(mem + 3000) in
    let _j = gm_ev_join(mem, mem + 1024, root_ptr, mem + 3000 + (_ws & 0)) in
    let av = mem + 2048 in
    let _a = gm_put_u64_le(av, 0, mem + 1024) + gm_put_u64_le(av, 8, 0) in
    gm_p5c_exec_vec(mem, mem + 1024 + ((_j + _a) & 0), av)
  ) :
  gm_p5c_is_route_flag(sub) == 1 ? (
    argc <= base + 1 ? (
      let _w = sys_write(2, "ERR: check --route requires <subcmd>\n", 37) in
      sys_exit(2 + (_w & 0))
    ) : (
      let tgt = gm_arg(mem, base + 1) in
      let rc = gm_p5c_emit_route(mem, tgt) in
      sys_exit(rc)
    )
  ) :
  (gm_p5c_is_canon_w(sub) == 1 || gm_p5c_is_verify_w(sub) == 1 || gm_p5c_is_lint_w(sub) == 1) ? (
    let _ws = gm_p5c_w_1(mem + 3000) in
    let _j = gm_ev_join(mem, mem + 1024, root_ptr, mem + 3000 + (_ws & 0)) in
    let av = mem + 2048 in
    let n = argc - base in
    let _a0 = gm_put_u64_le(av, 0, mem + 1024) in
    let _c = gm_put_u64_le(mem + 8000, 16, mem) + gm_put_u64_le(mem + 8000, 0, av + 8) + gm_put_u64_le(mem + 8000, 8, base) in
    let _ac = iterate(gm_ev_copy_argv_step, n, 0 + ((_j + _a0 + _c) & 0), mem + 8000) in
    let _ae = gm_put_u64_le(av, (n + 1) * 8, 0) in
    gm_p5c_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
  ) :
  gm_ub(sub, 0) == 45 ? (
    let _w = sys_write(2, "ERR: unknown check option '", 27) +
             sys_write(2, sub, gm_p5_strlen(mem + 9200, sub)) +
             sys_write(2, "'\n", 2) in
    sys_exit(2 + (_w & 0))
  ) : (
    let _ws = gm_p5c_w_1(mem + 3000) in
    let _j = gm_ev_join(mem, mem + 1024, root_ptr, mem + 3000 + (_ws & 0)) in
    let _wv = gm_p5c_w_2(mem + 3200) in
    let av = mem + 2048 in
    let n = argc - base in
    let _a0 = gm_put_u64_le(av, 0, mem + 1024) + gm_put_u64_le(av, 8, mem + 3200) in
    let _c = gm_put_u64_le(mem + 8000, 16, mem) + gm_put_u64_le(mem + 8000, 0, av + 16) + gm_put_u64_le(mem + 8000, 8, base) in
    let _ac = iterate(gm_ev_copy_argv_step, n, 0 + ((_j + _wv + _a0 + _c) & 0), mem + 8000) in
    let _ae = gm_put_u64_le(av, (n + 2) * 8, 0) in
    gm_p5c_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
  );

effect(mmap, fs_rw, read, write, close, fstat, pipe2, fork, dup2, execve, wait4, exit_group)
fn gm_p5c_do_check(mem:int, argc:int) -> int =
  let has_root = (argc >= 4 && gm_p5_is_root(gm_arg(mem, 2)) == 1) ? 1 : 0 in
  let base = has_root == 1 ? 4 : 2 in
  let root_ptr = has_root == 1 ? gm_arg(mem, 3) : (let _u = gm_sb(mem + 600, 0, 46) + gm_sb(mem + 600, 1, 0) in mem + 600 + (_u & 0)) in
  argc <= base ? (
    let _ws = gm_p5c_w_1(mem + 3000) in
    let _j = gm_ev_join(mem, mem + 1024, root_ptr, mem + 3000 + (_ws & 0)) in
    let _wc = gm_p5c_w_3(mem + 3200) + gm_p5c_w_4(mem + 3216) in
    let av = mem + 2048 in
    let _a = gm_put_u64_le(av, 0, mem + 1024) + gm_put_u64_le(av, 8, mem + 3200) + gm_put_u64_le(av, 16, mem + 3216) + gm_put_u64_le(av, 24, 0) in
    gm_p5c_exec_vec(mem, mem + 1024 + ((_j + _wc + _a) & 0), av)
  ) : gm_p5c_do_check_inner(mem, argc, base, root_ptr);

effect(mmap, fs_rw, read, write, close, fstat, pipe2, fork, dup2, execve, wait4, exit_group)
fn gm_p5c_mcp_selftest(mem:int, bin:int) -> int =
  let ipipe = mem + 4096 in
  let opipe = mem + 4112 in
  let _p1 = sys_pipe2(ipipe, 0) in
  let _p2 = sys_pipe2(opipe, 0) in
  let ir = gm_get_u32_le(ipipe, 0) in
  let iw = gm_get_u32_le(ipipe, 4) in
  let or_fd = gm_get_u32_le(opipe, 0) in
  let ow = gm_get_u32_le(opipe, 4) in
  (_p1 < 0 || _p2 < 0) ? sys_exit(1) : (
    let pid = sys_fork() in
    pid < 0 ? sys_exit(1) :
    pid == 0 ? (
      let _d1 = sys_dup2(ir, 0) + sys_dup2(ow, 1) in
      let _c = sys_close(ir) + sys_close(iw) + sys_close(or_fd) + sys_close(ow) in
      let av = mem + 2048 in
      let _a = gm_put_u64_le(av, 0, bin) + gm_put_u64_le(av, 8, 0) in
      let _ex = sys_execve(bin, av, 0) in
      sys_exit(127 + ((_d1 + _c + _a + _ex) & 0))
    ) : (
      let _c1 = sys_close(ir) + sys_close(ow) in
      let _wr = sys_write(iw, "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"initialize\",\"params\":{}}\n{\"jsonrpc\":\"2.0\",\"id\":2,\"method\":\"tools/list\",\"params\":{}}\n{\"jsonrpc\":\"2.0\",\"id\":3,\"method\":\"tools/call\",\"params\":{\"name\":\"check\",\"arguments\":{}}}\n{\"jsonrpc\":\"2.0\",\"id\":4,\"method\":\"tools/call\",\"params\":{\"name\":\"doctor\",\"arguments\":{}}}\n{\"jsonrpc\":\"2.0\",\"id\":5,\"method\":\"tools/call\",\"params\":{\"name\":\"land\",\"arguments\":{}}}\n{\"jsonrpc\":\"2.0\",\"id\":6,\"method\":\"tools/call\",\"params\":{\"name\":\"query\",\"arguments\":{}}}\n{\"jsonrpc\":\"2.0\",\"id\":7,\"method\":\"tools/call\",\"params\":{\"name\":\"no_such_tool\",\"arguments\":{}}}\n{\"jsonrpc\":\"2.0\",\"id\":8,\"method\":\"no_such_method\",\"params\":{}}\n", 628) in
      let _c2 = sys_close(iw) in
      let outb = mem + 16384 in
      let _rc = gm_put_u64_le(mem + 8000, 16, mem) + gm_put_u64_le(mem + 8000, 0, or_fd) + gm_put_u64_le(mem + 8000, 8, outb) +
                gm_put_u64_le(mem + 8000, 16, 0) + gm_put_u64_le(mem + 8000, 24, 65536) in
      let nread = iterate(gm_p5c_read_all_step, 128, 0 + ((_c1 + _wr + _c2 + _rc) & 0), mem + 8000) in
      let _c3 = sys_close(or_fd) in
      let st = mem + 4200 in
      let _wt = sys_wait4(pid, st, 0, 0) in
      let nul = iterate(gm_p5c_nul_step, nread, 0 + ((_c3 + _wt) & 0), outb) in
      nul != 0 ? (
        let _f = sys_write(2, "GS_MCP_SELFTEST=FAIL nul=", 25) + gm_cg_wu(mem + 7200, 2, nul) + sys_write(2, "\n", 1) in
        sys_exit(1 + (_f & 0))
      ) : (
        let ok =
          (let _wn = gm_p5c_w_31(mem + 12256) in gm_p5c_contains(mem + 12000, outb, nread, mem + 12256 + (_wn & 0), 17)) == 0 ? 0 :
      (let _wn = gm_p5c_w_32(mem + 12256) in gm_p5c_contains(mem + 12000, outb, nread, mem + 12256 + (_wn & 0), 14)) == 0 ? 0 :
      (let _wn = gm_p5c_w_33(mem + 12256) in gm_p5c_contains(mem + 12000, outb, nread, mem + 12256 + (_wn & 0), 12)) == 0 ? 0 :
      (let _wn = gm_p5c_w_34(mem + 12256) in gm_p5c_contains(mem + 12000, outb, nread, mem + 12256 + (_wn & 0), 13)) == 0 ? 0 :
      (let _wn = gm_p5c_w_35(mem + 12256) in gm_p5c_contains(mem + 12000, outb, nread, mem + 12256 + (_wn & 0), 14)) == 0 ? 0 :
      (let _wn = gm_p5c_w_36(mem + 12256) in gm_p5c_contains(mem + 12000, outb, nread, mem + 12256 + (_wn & 0), 13)) == 0 ? 0 :
      (let _wn = gm_p5c_w_37(mem + 12256) in gm_p5c_contains(mem + 12000, outb, nread, mem + 12256 + (_wn & 0), 14)) == 0 ? 0 :
      (let _wn = gm_p5c_w_38(mem + 12256) in gm_p5c_contains(mem + 12000, outb, nread, mem + 12256 + (_wn & 0), 15)) == 0 ? 0 :
      (let _wn = gm_p5c_w_39(mem + 12256) in gm_p5c_contains(mem + 12000, outb, nread, mem + 12256 + (_wn & 0), 15)) == 0 ? 0 :
      (let _wn = gm_p5c_w_40(mem + 12256) in gm_p5c_contains(mem + 12000, outb, nread, mem + 12256 + (_wn & 0), 16)) == 0 ? 0 :
      (let _wn = gm_p5c_w_41(mem + 12256) in gm_p5c_contains(mem + 12000, outb, nread, mem + 12256 + (_wn & 0), 14)) == 0 ? 0 :
      (let _wn = gm_p5c_w_42(mem + 12256) in gm_p5c_contains(mem + 12000, outb, nread, mem + 12256 + (_wn & 0), 13)) == 0 ? 0 :
      (let _wn = gm_p5c_w_43(mem + 12256) in gm_p5c_contains(mem + 12000, outb, nread, mem + 12256 + (_wn & 0), 13)) == 0 ? 0 :
      1 in
        ok == 1 ? (
          let _o = sys_write(1, "GS_MCP_SELFTEST=PASS tools=7 nul=0\n", 35) in
          sys_exit(0 + (_o & 0))
        ) : (
          let _f = sys_write(2, "GS_MCP_SELFTEST=FAIL missing_pattern\n", 37) in
          sys_exit(1 + (_f & 0))
        )
      )
    )
  );

effect(mmap, fs_rw, read, write, close, fstat, pipe2, fork, dup2, execve, wait4, exit_group)
fn gm_p5c_do_mcp(mem:int, argc:int) -> int =
  let has_root = (argc >= 4 && gm_p5_is_root(gm_arg(mem, 2)) == 1) ? 1 : 0 in
  let base = has_root == 1 ? 4 : 2 in
  let root_ptr = has_root == 1 ? gm_arg(mem, 3) : (let _u = gm_sb(mem + 600, 0, 46) + gm_sb(mem + 600, 1, 0) in mem + 600 + (_u & 0)) in
  let _ws = gm_p5c_w_5(mem + 1024) in
  let bin = gm_p5_exists(mem + 1024 + (_ws & 0)) == 1 ? (mem + 1024) : (
    let _wc = gm_p5c_w_6(mem + 3000) in
    let _j = gm_ev_join(mem, mem + 1280, root_ptr, mem + 3000 + (_wc & 0)) in
    mem + 1280 + (_j & 0)
  ) in
  argc <= base ? (
    let av = mem + 2048 in
    let _a = gm_put_u64_le(av, 0, bin) + gm_put_u64_le(av, 8, 0) in
    gm_p5c_exec_vec(mem, bin + (_a & 0), av)
  ) : (
    let a0 = gm_arg(mem, base) in
    (gm_p5c_is_help_flag(a0) == 1 || gm_eq2_h(a0) == 1 || gm_p5c_is_help_word(a0) == 1) ? (
      let _w = sys_write(1, "Usage: scripts/gs mcp [--selftest|--help]\n", 42) in
      sys_exit(0 + (_w & 0))
    ) :
    gm_p5c_is_selftest(a0) == 1 ? gm_p5c_mcp_selftest(mem, bin) : (
      let av = mem + 2048 in
      let n = argc - base in
      let _a0 = gm_put_u64_le(av, 0, bin) in
      let _c = gm_put_u64_le(mem + 8000, 16, mem) + gm_put_u64_le(mem + 8000, 0, av + 8) + gm_put_u64_le(mem + 8000, 8, base) in
      let _ac = iterate(gm_ev_copy_argv_step, n, 0 + ((_a0 + _c) & 0), mem + 8000) in
      let _ae = gm_put_u64_le(av, (n + 1) * 8, 0) in
      gm_p5c_exec_vec(mem, bin + ((_ac + _ae) & 0), av)
    )
  );

effect(mmap, fs_rw, read, write, close)
fn gm_p5c_write_arg_line_step(ok:int, i:int, ctx:int) -> int =
  let fd = gm_get_u64_le(ctx, 0) in
  let base = gm_get_u64_le(ctx, 8) in
  let mem = gm_get_u64_le(ctx, 16) in
  let p = gm_arg(mem, base + i) in
  let n = gm_p5_strlen(ctx + 64, p) in
  let _w = sys_write(fd, p, n) + sys_write(fd, "\n", 1) in
  ok + (_w & 0);

effect(mmap, fs_rw, read, write, close, fstat, pipe2, fork, dup2, execve, wait4, exit_group)
fn gm_p5c_do_o32(mem:int, argc:int) -> int =
  let has_root = (argc >= 4 && gm_p5_is_root(gm_arg(mem, 2)) == 1) ? 1 : 0 in
  let base = has_root == 1 ? 4 : 2 in
  let root_ptr = has_root == 1 ? gm_arg(mem, 3) : (let _u = gm_sb(mem + 600, 0, 46) + gm_sb(mem + 600, 1, 0) in mem + 600 + (_u & 0)) in
  let _wc = gm_p5c_w_7(mem + 3000) in
  let _jc = gm_ev_join(mem, mem + 1024, root_ptr, mem + 3000 + (_wc & 0)) in
  let o32_bin = mem + 1024 + (_jc & 0) in
  argc <= base ? (
    let av = mem + 2048 in
    let _a = gm_put_u64_le(av, 0, o32_bin) + gm_put_u64_le(av, 8, 0) in
    gm_p5c_exec_vec(mem, o32_bin + (_a & 0), av)
  ) : (
    let sub = gm_arg(mem, base) in
    (gm_p5c_is_compile(sub) == 1 || gm_p5c_is_cmpv(sub) == 1) ? (
      argc - (base + 1) < 3 ? (
        let _w = sys_write(2, "O32_USAGE: gs o32 compile|compile-verify <cache_dir> <out_elf> <mod1.gs> [mod2.gs ...]\n", 87) in
        sys_exit(2 + (_w & 0))
      ) : (
        let _wbs = gm_p5c_w_8(mem + 1280) in
        let be_bin = gm_p5_exists(mem + 1280 + (_wbs & 0)) == 1 ? (mem + 1280) : (
          let _wbc = gm_p5c_w_9(mem + 3100) in
          let _jb = gm_ev_join(mem, mem + 1536, root_ptr, mem + 3100 + (_wbc & 0)) in
          mem + 1536 + (_jb & 0)
        ) in
        let cdir = gm_arg(mem, base + 1) in
        let out_elf = gm_arg(mem, base + 2) in
        let _we = gm_p5c_w_10(mem + 3200) in
        let av1 = mem + 2048 in
        let nmods = argc - (base + 3) in
        let _a0 = gm_put_u64_le(av1, 0, be_bin) + gm_put_u64_le(av1, 8, mem + 3200) + gm_put_u64_le(av1, 16, cdir) in
        let _c = gm_put_u64_le(mem + 8000, 16, mem) + gm_put_u64_le(mem + 8000, 0, av1 + 24) + gm_put_u64_le(mem + 8000, 8, base + 3) in
        let _ac = iterate(gm_ev_copy_argv_step, nmods, 0 + ((_we + _a0 + _c) & 0), mem + 8000) in
        let _ae = gm_put_u64_le(av1, (nmods + 3) * 8, 0) in
        let rc1 = gm_p5c_run_wait(be_bin + ((_ac + _ae) & 0), av1) in
        rc1 != 0 ? sys_exit(rc1) : (
          let _wl = gm_p5c_is_cmpv(sub) == 1 ? gm_p5c_w_11(mem + 3232) : gm_p5c_w_12(mem + 3232) in
          let _wm = gm_p5c_w_13(mem + 3264) in
          let _jm = gm_ev_join(mem, mem + 3400, cdir, mem + 3264 + (_wm & 0)) in
          let av2 = mem + 2048 in
          let _b = gm_put_u64_le(av2, 0, o32_bin) + gm_put_u64_le(av2, 8, mem + 3232) +
                   gm_put_u64_le(av2, 16, cdir) + gm_put_u64_le(av2, 24, mem + 3400) +
                   gm_put_u64_le(av2, 32, out_elf) + gm_put_u64_le(av2, 40, 0) in
          gm_p5c_exec_vec(mem, o32_bin + ((_wl + _jm + _b) & 0), av2)
        )
      )
    ) :
    ((gm_p5c_is_link(sub) == 1 || gm_p5c_is_linksec(sub) == 1) && (argc - base) >= 4) ? (
      let cdir = gm_arg(mem, base + 1) in
      let out_elf = gm_arg(mem, base + 2) in
      let _wm = gm_p5c_w_14(mem + 3400) in
      let fd = sys_openat(0 - 100, mem + 3400 + (_wm & 0), 577, 420) in
      fd < 0 ? sys_exit(1) : (
        let nitems = argc - (base + 3) in
        let _c = gm_put_u64_le(mem + 8000, 16, mem) + gm_put_u64_le(mem + 8000, 0, fd) + gm_put_u64_le(mem + 8000, 8, base + 3) in
        let _wr = iterate(gm_p5c_write_arg_line_step, nitems, 0 + (_c & 0), mem + 8000) in
        let _cl = sys_close(fd) in
        let _wl = gm_p5c_is_link(sub) == 1 ? gm_p5c_w_15(mem + 3232) : gm_p5c_w_12(mem + 3232) in
        let av = mem + 2048 in
        let _b = gm_put_u64_le(av, 0, o32_bin) + gm_put_u64_le(av, 8, mem + 3232) +
                 gm_put_u64_le(av, 16, cdir) + gm_put_u64_le(av, 24, mem + 3400) +
                 gm_put_u64_le(av, 32, out_elf) + gm_put_u64_le(av, 40, 0) in
        let rc = gm_p5c_run_wait(o32_bin + ((_wr + _cl + _wl + _b) & 0), av) in
        let _ul = sys_unlinkat(0 - 100, mem + 3400, 0) in
        sys_exit(rc + (_ul & 0))
      )
    ) :
    gm_p5c_is_linkdir(sub) == 1 ? (
      let _w = sys_write(2, "ERR: o32 link-dir is deprecated (0 callers)\n", 45) in
      sys_exit(2 + (_w & 0))
    ) : (
      let av = mem + 2048 in
      let n = argc - base in
      let _a0 = gm_put_u64_le(av, 0, o32_bin) in
      let _c = gm_put_u64_le(mem + 8000, 16, mem) + gm_put_u64_le(mem + 8000, 0, av + 8) + gm_put_u64_le(mem + 8000, 8, base) in
      let _ac = iterate(gm_ev_copy_argv_step, n, 0 + ((_a0 + _c) & 0), mem + 8000) in
      let _ae = gm_put_u64_le(av, (n + 1) * 8, 0) in
      gm_p5c_exec_vec(mem, o32_bin + ((_ac + _ae) & 0), av)
    )
  );

effect(mmap, write, exit_group)
effect(mmap, write) fn gm_p5c_cistats_step(mode:int, i:int, ctx:int) -> int =
  mode < 0 ? mode : (
    let base = gm_get_u64_le(ctx, 0) in
    let mem = gm_get_u64_le(ctx, 16) in
    let p = gm_arg(mem, base + i) in
    gm_p5c_is_uses_py(p) == 1 ? 1 :
    gm_p5c_is_zero_py(p) == 1 ? 2 :
    gm_ub(p, 0) == 45 ? (
      let _e = sys_write(2, "ERR: unknown ci-stats option '", 30) +
               sys_write(2, p, gm_p5_strlen(ctx + 64, p)) +
               sys_write(2, "'\n", 2) in
      (0 - 2) + (_e & 0)
    ) : (
      let _w = gm_put_u64_le(ctx, 8, p) in
      mode + (_w & 0)
    )
  );

effect(mmap, fs_rw, write, execve, exit_group)
fn gm_p5c_do_cistats(mem:int, argc:int) -> int =
  let has_root = (argc >= 4 && gm_p5_is_root(gm_arg(mem, 2)) == 1) ? 1 : 0 in
  let base = has_root == 1 ? 4 : 2 in
  let root_ptr = has_root == 1 ? gm_arg(mem, 3) : (let _u = gm_sb(mem + 600, 0, 46) + gm_sb(mem + 600, 1, 0) in mem + 600 + (_u & 0)) in
  let _wd = gm_p5c_w_16(mem + 3000) in
  let _jd = gm_ev_join(mem, mem + 1280, root_ptr, mem + 3000 + (_wd & 0)) in
  let _c0 = gm_put_u64_le(mem + 8000, 16, mem) + gm_put_u64_le(mem + 8000, 0, base) + gm_put_u64_le(mem + 8000, 8, mem + 1280 + (_jd & 0)) in
  let n = argc - base in
  let mode = n > 0 ? iterate(gm_p5c_cistats_step, n, 0 + (_c0 & 0), mem + 8000) : 0 in
  mode < 0 ? sys_exit(2) : (
    let cat_ptr = gm_get_u64_le(mem + 8000, 8) in
    mode == 0 ? (
      let _wu = gm_p5c_w_1(mem + 3100) in
      let _ju = gm_ev_join(mem, mem + 1024, root_ptr, mem + 3100 + (_wu & 0)) in
      let _wc = gm_p5c_w_17(mem + 3200) in
      let av = mem + 2048 in
      let _a = gm_put_u64_le(av, 0, mem + 1024) + gm_put_u64_le(av, 8, mem + 3200) +
               gm_put_u64_le(av, 16, cat_ptr) + gm_put_u64_le(av, 24, 0) in
      gm_p5c_exec_vec(mem, mem + 1024 + ((_ju + _wc + _a) & 0), av)
    ) : (
      let _ws = gm_p5c_w_18(mem + 3100) in
      let _js = gm_ev_join(mem, mem + 1024, root_ptr, mem + 3100 + (_ws & 0)) in
      let _wm = mode == 1 ? gm_p5c_w_19(mem + 3200) : gm_p5c_w_20(mem + 3200) in
      let av = mem + 2048 in
      let _a = gm_put_u64_le(av, 0, mem + 1024) + gm_put_u64_le(av, 8, mem + 3200) +
               gm_put_u64_le(av, 16, cat_ptr) + gm_put_u64_le(av, 24, 0) in
      gm_p5c_exec_vec(mem, mem + 1024 + ((_js + _wm + _a) & 0), av)
    )
  );

effect(mmap, fs_rw, write, execve, exit_group)
fn gm_p5c_do_compile(mem:int, argc:int) -> int =
  let has_root = (argc >= 4 && gm_p5_is_root(gm_arg(mem, 2)) == 1) ? 1 : 0 in
  let base = has_root == 1 ? 4 : 2 in
  let root_ptr = has_root == 1 ? gm_arg(mem, 3) : (let _u = gm_sb(mem + 600, 0, 46) + gm_sb(mem + 600, 1, 0) in mem + 600 + (_u & 0)) in
  let _ws = gm_p5c_w_21(mem + 3000) in
  let _js = gm_ev_join(mem, mem + 1024, root_ptr, mem + 3000 + (_ws & 0)) in
  let _wd = gm_p5c_w_22(mem + 3200) in
  let av = mem + 2048 in
  let n = argc - base in
  let _a0 = gm_put_u64_le(av, 0, mem + 1024) + gm_put_u64_le(av, 8, mem + 3200) in
  let _c = gm_put_u64_le(mem + 8000, 16, mem) + gm_put_u64_le(mem + 8000, 0, av + 16) + gm_put_u64_le(mem + 8000, 8, base) in
  let _ac = n > 0 ? iterate(gm_ev_copy_argv_step, n, 0 + ((_js + _wd + _a0 + _c) & 0), mem + 8000) : 0 in
  let _ae = gm_put_u64_le(av, (n + 2) * 8, 0) in
  gm_p5c_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av);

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
fn gm_entry_main(mem:int, argc:int) -> int =
  let rt = gm_route(mem, argc) in
  let bp = mem + 1024 in
  let fb = mem + 1536 in
  rt == 0 ? gm_print_help() :
  rt == 1 ? gm_do_status(mem, argc) :
  rt == 2 ? gm_do_doctor(mem, argc) :
  rt == 3 ? gm_do_build(mem, argc) :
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
  rt == 15 ? gm_do_evolve(mem, argc) :
  rt == 16 ? gm_do_new(mem, argc) :
  rt == 17 ? gm_do_proof_summary(mem, argc) :
  rt == 18 ? gm_do_office_math_gate(mem, argc) :
  rt == 19 ? gm_do_ci_graph(mem, argc) :
  rt == 10 ? sys_exit(0) :
  rt == 20 ? gm_p5c_do_mcp(mem, argc) :
  rt == 21 ? gm_p5c_do_o32(mem, argc) :
  rt == 22 ? gm_p5c_do_cistats(mem, argc) :
  rt == 23 ? gm_p5c_do_compile(mem, argc) :
  rt == 12 ? gm_do_land(mem, argc) :
  rt == 11 ? gm_do_verify(mem, argc) :
  rt == 8 ? (
    let _p = gm_write_unified_path(bp) in
    gm_exec_target(mem, bp + (_p & 0), argc, 0)
  ) :
  gm_print_unknown();

// ==== Merged Phase 6C: gs_aux in-process router ====
// tools/gs-cli/gs_aux.gs — Phase 5D compact pure-GS zero-libc auxiliary CLI router
// Hosts check (extracted from gs_main.gs S2 ceiling), lint/audit-tree/audit-tmp/exec-det,
// canon, target-route, and test dispatch.

effect(mmap)
fn ga_ub(p:int, i:int) -> int = buf_byte(p, i) & 255;

effect(mmap)
fn ga_sb(p:int, i:int, v:int) -> int = buf_set_byte(p, i, v & 255);

effect(mmap)
fn ga_put_u64_le(p:int, off:int, v:int) -> int =
  let _0 = ga_sb(p, off, v) in
  let _1 = ga_sb(p, off + 1, v >> 8) in
  let _2 = ga_sb(p, off + 2, v >> 16) in
  let _3 = ga_sb(p, off + 3, v >> 24) in
  let _4 = ga_sb(p, off + 4, v >> 32) in
  let _5 = ga_sb(p, off + 5, v >> 40) in
  let _6 = ga_sb(p, off + 6, v >> 48) in
  let _7 = ga_sb(p, off + 7, v >> 56) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

effect(mmap)
fn ga_get_u64_le(p:int, off:int) -> int =
  ga_ub(p, off) |
  (ga_ub(p, off + 1) << 8) |
  (ga_ub(p, off + 2) << 16) |
  (ga_ub(p, off + 3) << 24) |
  (ga_ub(p, off + 4) << 32) |
  (ga_ub(p, off + 5) << 40) |
  (ga_ub(p, off + 6) << 48) |
  (ga_ub(p, off + 7) << 56);

effect(mmap)
fn ga_strlen_step(acc:int, i:int, ctx:int) -> int =
  let p = ga_get_u64_le(ctx, 0) in
  let done = acc < 0 ? 1 : 0 in
  done == 1 ? acc : (ga_ub(p, i) == 0 ? (0 - 1 - i) : 0);

effect(mmap)
fn ga_strlen(ctx:int, p:int) -> int =
  let _s = ga_put_u64_le(ctx, 0, p) in
  let r = iterate(ga_strlen_step, 4096, 0 + (_s & 0), ctx) in
  r < 0 ? (0 - 1 - r) : 4096;

effect(mmap)
fn ga_copy_step(acc:int, i:int, ctx:int) -> int =
  let src = ga_get_u64_le(ctx, 0) in
  let dst = ga_get_u64_le(ctx, 8) in
  let _w = ga_sb(dst, acc + i, ga_ub(src, i)) in
  acc + (_w & 0);

effect(mmap)
fn ga_join(mem:int, out:int, a:int, b:int) -> int =
  let na = ga_strlen(mem + 64, a) in
  let nb = ga_strlen(mem + 64, b) in
  let _c1 = ga_put_u64_le(mem + 96, 0, a) + ga_put_u64_le(mem + 96, 8, out) in
  let _p1 = iterate(ga_copy_step, na, 0 + (_c1 & 0), mem + 96) in
  let _c2 = ga_put_u64_le(mem + 96, 0, b) + ga_put_u64_le(mem + 96, 8, out + na) in
  let _p2 = iterate(ga_copy_step, nb, 0 + (_c2 & 0), mem + 96) in
  let _z = ga_sb(out, na + nb, 0) in
  (na + nb) + ((_p1 + _p2 + _z) & 0);

effect(mmap)
fn ga_copy_argv_step(acc:int, i:int, ctx:int) -> int =
  let av = ga_get_u64_le(ctx, 0) in
  let base = ga_get_u64_le(ctx, 8) in
  let _w = ga_put_u64_le(av, i * 8, cli_argv_ptr(base + i)) in
  acc + (_w & 0);

effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group)
fn ga_exec_vec(mem:int, path:int, av:int) -> int =
  let _r = sys_execve(path, av, 0) in
  let _w = sys_write(2, "ERR: execve failed\n", 19) in
  sys_exit(127 + ((_r + _w) & 0));

effect(mmap, fs_rw, close)
fn ga_exists(path:int) -> int =
  let fd = sys_openat((0 - 100), path, 0, 0) in
  fd < 0 ? 0 : (let _c = sys_close(fd) in 1 + (_c & 0));

effect(mmap)
fn ga_match_at_step(acc:int, j:int, ctx:int) -> int =
  let p = ga_get_u64_le(ctx, 0) in
  let w = ga_get_u64_le(ctx, 8) in
  let off = ga_get_u64_le(ctx, 16) in
  let a = ga_ub(p, off + j) in
  let b = ga_ub(w, j) in
  acc + (a == b ? 0 : 1);

effect(mmap)
fn ga_contains_outer(acc:int, i:int, ctx:int) -> int =
  acc > 0 ? acc : (
    let nw = ga_get_u64_le(ctx, 24) in
    let _o = ga_put_u64_le(ctx, 16, i) in
    let diff = iterate(ga_match_at_step, nw, 0 + (_o & 0), ctx) in
    diff == 0 ? 1 : 0
  );

effect(mmap)
fn ga_contains(ctx:int, p:int, w:int) -> int =
  let np = ga_strlen(ctx + 32, p) in
  let nw = ga_strlen(ctx + 32, w) in
  nw == 0 ? 1 : (
    nw > np ? 0 : (
      let lim = np - nw + 1 in
      let _s = ga_put_u64_le(ctx, 0, p) + ga_put_u64_le(ctx, 8, w) in
      let _st = ga_put_u64_le(ctx, 24, nw) in
      let found = iterate(ga_contains_outer, lim, 0 + ((_s + _st) & 0), ctx) in
      found > 0 ? 1 : 0
    )
  );

effect(mmap)
fn ga_in_list(ctx:int, p:int, list:int) -> int =
  let np = ga_strlen(ctx + 64, p) in
  let nl = ga_strlen(ctx + 64, list) in
  (np == 0 || np + 2 > nl) ? 0 : (
    let _l = ga_sb(ctx + 128, 0, 124) in
    let _c = ga_put_u64_le(ctx + 96, 0, p) + ga_put_u64_le(ctx + 96, 8, ctx + 129) in
    let _p = iterate(ga_copy_step, np, 0 + ((_l + _c) & 0), ctx + 96) in
    let _r = ga_sb(ctx + 128, np + 1, 124) + ga_sb(ctx + 128, np + 2, 0) in
    ga_contains(ctx, list, ctx + 128 + ((_p + _r) & 0))
  );

effect(mmap)
fn ga_w_scripts_gs(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 8319398009853145903) in
  let _k1 = ga_sb(dst, 8, 47) in
  let _k2 = ga_sb(dst, 9, 103) in
  let _k3 = ga_sb(dst, 10, 115) in
  let _k4 = ga_sb(dst, 11, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4) & 0;

effect(mmap)
fn ga_w_canon_bin(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 7161113929356619311) in
  let _k1 = ga_put_u64_le(dst, 8, 7435288371925050728) in
  let _k2 = ga_put_u64_le(dst, 16, 3345734093053845363) in
  let _k3 = ga_sb(dst, 24, 101) in
  let _k4 = ga_sb(dst, 25, 108) in
  let _k5 = ga_sb(dst, 26, 102) in
  let _k6 = ga_sb(dst, 27, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0;

effect(mmap)
fn ga_w_unified_bin(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 7161113929356619311) in
  let _k1 = ga_put_u64_le(dst, 8, 7435288371925050728) in
  let _k2 = ga_put_u64_le(dst, 16, 7307484473396125555) in
  let _k3 = ga_sb(dst, 24, 100) in
  let _k4 = ga_sb(dst, 25, 46) in
  let _k5 = ga_sb(dst, 26, 101) in
  let _k6 = ga_sb(dst, 27, 108) in
  let _k7 = ga_sb(dst, 28, 102) in
  let _k8 = ga_sb(dst, 29, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0;

effect(mmap)
fn ga_w_rtr_bin(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 7161113929356619311) in
  let _k1 = ga_put_u64_le(dst, 8, 7435288371925050728) in
  let _k2 = ga_put_u64_le(dst, 16, 8030585991949672307) in
  let _k3 = ga_put_u64_le(dst, 24, 7810775982522332277) in
  let _k4 = ga_put_u64_le(dst, 32, 7810700206431106150) in
  let _k5 = ga_sb(dst, 40, 102) in
  let _k6 = ga_sb(dst, 41, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0;

effect(mmap)
fn ga_w_test_all_bin(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 7161113929356619311) in
  let _k1 = ga_put_u64_le(dst, 8, 7435288371925050728) in
  let _k2 = ga_put_u64_le(dst, 16, 7016454783438708595) in
  let _k3 = ga_sb(dst, 24, 108) in
  let _k4 = ga_sb(dst, 25, 108) in
  let _k5 = ga_sb(dst, 26, 46) in
  let _k6 = ga_sb(dst, 27, 101) in
  let _k7 = ga_sb(dst, 28, 108) in
  let _k8 = ga_sb(dst, 29, 102) in
  let _k9 = ga_sb(dst, 30, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9) & 0;

effect(mmap)
fn ga_w_self_test_bin(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 7161113929356619311) in
  let _k1 = ga_put_u64_le(dst, 8, 7435288371925050728) in
  let _k2 = ga_put_u64_le(dst, 16, 8385533646931713907) in
  let _k3 = ga_put_u64_le(dst, 24, 28829629451367269) in
  (_k0 + _k1 + _k2 + _k3) & 0;

effect(mmap)
fn ga_w_canon(dst:int) -> int =
  let _k0 = ga_sb(dst, 0, 99) in
  let _k1 = ga_sb(dst, 1, 97) in
  let _k2 = ga_sb(dst, 2, 110) in
  let _k3 = ga_sb(dst, 3, 111) in
  let _k4 = ga_sb(dst, 4, 110) in
  let _k5 = ga_sb(dst, 5, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0;

effect(mmap)
fn ga_w_check(dst:int) -> int =
  let _k0 = ga_sb(dst, 0, 99) in
  let _k1 = ga_sb(dst, 1, 104) in
  let _k2 = ga_sb(dst, 2, 101) in
  let _k3 = ga_sb(dst, 3, 99) in
  let _k4 = ga_sb(dst, 4, 107) in
  let _k5 = ga_sb(dst, 5, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0;

effect(mmap)
fn ga_w_verify(dst:int) -> int =
  let _k0 = ga_sb(dst, 0, 118) in
  let _k1 = ga_sb(dst, 1, 101) in
  let _k2 = ga_sb(dst, 2, 114) in
  let _k3 = ga_sb(dst, 3, 105) in
  let _k4 = ga_sb(dst, 4, 102) in
  let _k5 = ga_sb(dst, 5, 121) in
  let _k6 = ga_sb(dst, 6, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0;

effect(mmap)
fn ga_w_lint(dst:int) -> int =
  let _k0 = ga_sb(dst, 0, 108) in
  let _k1 = ga_sb(dst, 1, 105) in
  let _k2 = ga_sb(dst, 2, 110) in
  let _k3 = ga_sb(dst, 3, 116) in
  let _k4 = ga_sb(dst, 4, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4) & 0;

effect(mmap)
fn ga_w_target_route(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 8227360073151832436) in
  let _k1 = ga_sb(dst, 8, 111) in
  let _k2 = ga_sb(dst, 9, 117) in
  let _k3 = ga_sb(dst, 10, 116) in
  let _k4 = ga_sb(dst, 11, 101) in
  let _k5 = ga_sb(dst, 12, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0;

effect(mmap)
fn ga_w_audit_tree(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 8247266795629868385) in
  let _k1 = ga_sb(dst, 8, 101) in
  let _k2 = ga_sb(dst, 9, 101) in
  let _k3 = ga_sb(dst, 10, 0) in
  (_k0 + _k1 + _k2 + _k3) & 0;

effect(mmap)
fn ga_w_r_build(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 7308916084695787900) in
  let _k1 = ga_put_u64_le(dst, 8, 7310236610978544759) in
  let _k2 = ga_put_u64_le(dst, 16, 8458459825056609906) in
  let _k3 = ga_put_u64_le(dst, 24, 8101253777788791913) in
  let _k4 = ga_put_u64_le(dst, 32, 8026370503292054633) in
  let _k5 = ga_put_u64_le(dst, 40, 8243126013411550322) in
  let _k6 = ga_put_u64_le(dst, 48, 7598819836007117692) in
  let _k7 = ga_put_u64_le(dst, 56, 8967341371692952931) in
  let _k8 = ga_put_u64_le(dst, 64, 3270858429574571378) in
  let _k9 = ga_put_u64_le(dst, 72, 8967630465925277035) in
  let _k10 = ga_put_u64_le(dst, 80, 7163384699739268467) in
  let _k11 = ga_put_u64_le(dst, 88, 8967918580955374893) in
  let _k12 = ga_put_u64_le(dst, 96, 7021802808247545698) in
  let _k13 = ga_sb(dst, 104, 112) in
  let _k14 = ga_sb(dst, 105, 124) in
  let _k15 = ga_sb(dst, 106, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15) & 0;

effect(mmap)
fn ga_w_r_run(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 7959393795201921660) in
  let _k1 = ga_put_u64_le(dst, 8, 8678263190454367021) in
  let _k2 = ga_put_u64_le(dst, 16, 7305790164733551717) in
  let _k3 = ga_put_u64_le(dst, 24, 8969307251255112237) in
  let _k4 = ga_put_u64_le(dst, 32, 8321659670811927922) in
  let _k5 = ga_put_u64_le(dst, 40, 7020109500173348217) in
  let _k6 = ga_sb(dst, 48, 121) in
  let _k7 = ga_sb(dst, 49, 124) in
  let _k8 = ga_sb(dst, 50, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0;

effect(mmap)
fn ga_w_r_test(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 7305538385142445180) in
  let _k1 = ga_put_u64_le(dst, 8, 8318272075754660718) in
  let _k2 = ga_put_u64_le(dst, 16, 7161130726890365820) in
  let _k3 = ga_put_u64_le(dst, 24, 8388361543778857844) in
  let _k4 = ga_put_u64_le(dst, 32, 7305798909051239545) in
  let _k5 = ga_put_u64_le(dst, 40, 7018628470932598061) in
  let _k6 = ga_put_u64_le(dst, 48, 7953758699409663348) in
  let _k7 = ga_put_u64_le(dst, 56, 8388364918497438068) in
  let _k8 = ga_sb(dst, 64, 101) in
  let _k9 = ga_sb(dst, 65, 124) in
  let _k10 = ga_sb(dst, 66, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10) & 0;

effect(mmap)
fn ga_w_r_check(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 7817241127855612796) in
  let _k1 = ga_put_u64_le(dst, 8, 7594323933213781609) in
  let _k2 = ga_put_u64_le(dst, 16, 7024601005177449844) in
  let _k3 = ga_put_u64_le(dst, 24, 8101259043284804725) in
  let _k4 = ga_put_u64_le(dst, 32, 7306014400429188476) in
  let _k5 = ga_put_u64_le(dst, 40, 8747795266263219316) in
  let _k6 = ga_put_u64_le(dst, 48, 3276762806965597820) in
  let _k7 = ga_put_u64_le(dst, 56, 7598247080895474785) in
  let _k8 = ga_put_u64_le(dst, 64, 8967634863799499110) in
  let _k9 = ga_put_u64_le(dst, 72, 3271147566505158002) in
  let _k10 = ga_put_u64_le(dst, 80, 7017589445044299875) in
  let _k11 = ga_put_u64_le(dst, 88, 7598819836259364718) in
  let _k12 = ga_put_u64_le(dst, 96, 7234298862216703843) in
  let _k13 = ga_put_u64_le(dst, 104, 7813587502509092981) in
  let _k14 = ga_put_u64_le(dst, 112, 7162245557576623983) in
  let _k15 = ga_put_u64_le(dst, 120, 8028914764391677035) in
  let _k16 = ga_put_u64_le(dst, 128, 7311153582381562215) in
  let _k17 = ga_put_u64_le(dst, 136, 7308895142333738364) in
  let _k18 = ga_put_u64_le(dst, 144, 7817234612558655533) in
  let _k19 = ga_put_u64_le(dst, 152, 7738140083767572321) in
  let _k20 = ga_put_u64_le(dst, 160, 8243124630620040316) in
  let _k21 = ga_put_u64_le(dst, 168, 8029762488075118185) in
  let _k22 = ga_put_u64_le(dst, 176, 8241989109954063718) in
  let _k23 = ga_put_u64_le(dst, 184, 8389750278319209593) in
  let _k24 = ga_put_u64_le(dst, 192, 8388346236258575209) in
  let _k25 = ga_put_u64_le(dst, 200, 3275352116166026620) in
  let _k26 = ga_put_u64_le(dst, 208, 7378440365187360867) in
  let _k27 = ga_put_u64_le(dst, 216, 7381507736625964390) in
  let _k28 = ga_put_u64_le(dst, 224, 8676578785987223932) in
  let _k29 = ga_put_u64_le(dst, 232, 7378707516632426620) in
  let _k30 = ga_put_u64_le(dst, 240, 8386112019172516732) in
  let _k31 = ga_put_u64_le(dst, 248, 8030045074994789491) in
  let _k32 = ga_put_u64_le(dst, 256, 7738140083767571570) in
  let _k33 = ga_put_u64_le(dst, 264, 8386114176436887932) in
  let _k34 = ga_put_u64_le(dst, 272, 7017290382378695781) in
  let _k35 = ga_put_u64_le(dst, 280, 7379555244528397155) in
  let _k36 = ga_put_u64_le(dst, 288, 8100116882380696953) in
  let _k37 = ga_put_u64_le(dst, 296, 3275082753166308212) in
  let _k38 = ga_put_u64_le(dst, 304, 7956013896558668140) in
  let _k39 = ga_put_u64_le(dst, 312, 8963692084061023603) in
  let _k40 = ga_put_u64_le(dst, 320, 7146501690356692339) in
  let _k41 = ga_put_u64_le(dst, 328, 8243124630469566824) in
  let _k42 = ga_put_u64_le(dst, 336, 7305794562914084457) in
  let _k43 = ga_put_u64_le(dst, 344, 8243124630554177641) in
  let _k44 = ga_put_u64_le(dst, 352, 8965660122818373225) in
  let _k45 = ga_put_u64_le(dst, 360, 8391100444287656291) in
  let _k46 = ga_put_u64_le(dst, 368, 7521962882556458081) in
  let _k47 = ga_put_u64_le(dst, 376, 7018142572407631205) in
  let _k48 = ga_sb(dst, 384, 108) in
  let _k49 = ga_sb(dst, 385, 124) in
  let _k50 = ga_sb(dst, 386, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26 + _k27 + _k28 + _k29 + _k30 + _k31 + _k32 + _k33 + _k34 + _k35 + _k36 + _k37 + _k38 + _k39 + _k40 + _k41 + _k42 + _k43 + _k44 + _k45 + _k46 + _k47 + _k48 + _k49 + _k50) & 0;

effect(mmap)
fn ga_w_r_land(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 7021248589861055612) in
  let _k1 = ga_put_u64_le(dst, 8, 3273406041083634548) in
  let _k2 = ga_put_u64_le(dst, 16, 8531361856910287216) in
  let _k3 = ga_put_u64_le(dst, 24, 8102082577243204719) in
  let _k4 = ga_sb(dst, 32, 108) in
  let _k5 = ga_sb(dst, 33, 121) in
  let _k6 = ga_sb(dst, 34, 124) in
  let _k7 = ga_sb(dst, 35, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) & 0;

effect(mmap)
fn ga_w_r_query(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 8321659743709262204) in
  let _k1 = ga_put_u64_le(dst, 8, 8751168581018676601) in
  let _k2 = ga_put_u64_le(dst, 16, 7021807244880735612) in
  let _k3 = ga_put_u64_le(dst, 24, 7578847207373700217) in
  let _k4 = ga_put_u64_le(dst, 32, 7883969462014144621) in
  let _k5 = ga_put_u64_le(dst, 40, 7021788553250300272) in
  let _k6 = ga_put_u64_le(dst, 48, 7953758699409664112) in
  let _k7 = ga_put_u64_le(dst, 56, 7378700918472272244) in
  let _k8 = ga_put_u64_le(dst, 64, 8963700841449416060) in
  let _k9 = ga_put_u64_le(dst, 72, 7954890079844983139) in
  let _k10 = ga_sb(dst, 80, 97) in
  let _k11 = ga_sb(dst, 81, 124) in
  let _k12 = ga_sb(dst, 82, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12) & 0;

effect(mmap)
fn ga_w_r_doctor(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 8967352353723212924) in
  let _k1 = ga_put_u64_le(dst, 8, 8964465070766318952) in
  let _k2 = ga_put_u64_le(dst, 16, 8393707416371866925) in
  let _k3 = ga_put_u64_le(dst, 24, 8030531063495750241) in
  let _k4 = ga_sb(dst, 32, 117) in
  let _k5 = ga_sb(dst, 33, 116) in
  let _k6 = ga_sb(dst, 34, 101) in
  let _k7 = ga_sb(dst, 35, 124) in
  let _k8 = ga_sb(dst, 36, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0;

effect(mmap)
fn ga_w_r_mcp(dst:int) -> int =
  let _k0 = ga_sb(dst, 0, 124) in
  let _k1 = ga_sb(dst, 1, 109) in
  let _k2 = ga_sb(dst, 2, 99) in
  let _k3 = ga_sb(dst, 3, 112) in
  let _k4 = ga_sb(dst, 4, 124) in
  let _k5 = ga_sb(dst, 5, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0;

effect(mmap)
fn ga_w_test_all_flags(dst:int) -> int =
  let _k0 = ga_put_u64_le(dst, 0, 3277613841561496956) in
  let _k1 = ga_put_u64_le(dst, 8, 3255394945252550189) in
  let _k2 = ga_put_u64_le(dst, 16, 8966233041390891620) in
  let _k3 = ga_put_u64_le(dst, 24, 3277621495432097069) in
  let _k4 = ga_put_u64_le(dst, 32, 7306093603887539501) in
  let _k5 = ga_put_u64_le(dst, 40, 7810489018473065852) in
  let _k6 = ga_put_u64_le(dst, 48, 8966219825775600495) in
  let _k7 = ga_put_u64_le(dst, 56, 7306014404975471917) in
  let _k8 = ga_put_u64_le(dst, 64, 7378353237900948836) in
  let _k9 = ga_put_u64_le(dst, 72, 7162257421466035558) in
  let _k10 = ga_put_u64_le(dst, 80, 7381507736559513443) in
  let _k11 = ga_put_u64_le(dst, 88, 7020660411048209788) in
  let _k12 = ga_put_u64_le(dst, 96, 7598827579867817261) in
  let _k13 = ga_put_u64_le(dst, 104, 7810775766617845359) in
  let _k14 = ga_put_u64_le(dst, 112, 3255394945252815974) in
  let _k15 = ga_put_u64_le(dst, 120, 8315180025350219123) in
  let _k16 = ga_sb(dst, 128, 116) in
  let _k17 = ga_sb(dst, 129, 124) in
  let _k18 = ga_sb(dst, 130, 0) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18) & 0;

effect(mmap)
fn ga_is_root(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 45 && ga_ub(p, 2) == 114 && ga_ub(p, 3) == 111 && ga_ub(p, 4) == 111 && ga_ub(p, 5) == 116 && ga_ub(p, 6) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_help_flag(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 45 && ga_ub(p, 2) == 104 && ga_ub(p, 3) == 101 && ga_ub(p, 4) == 108 && ga_ub(p, 5) == 112 && ga_ub(p, 6) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_h_flag(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 104 && ga_ub(p, 2) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_help_word(p:int) -> int = (ga_ub(p, 0) == 104 && ga_ub(p, 1) == 101 && ga_ub(p, 2) == 108 && ga_ub(p, 3) == 112 && ga_ub(p, 4) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_check(p:int) -> int = (ga_ub(p, 0) == 99 && ga_ub(p, 1) == 104 && ga_ub(p, 2) == 101 && ga_ub(p, 3) == 99 && ga_ub(p, 4) == 107 && ga_ub(p, 5) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_list_canon(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 45 && ga_ub(p, 2) == 108 && ga_ub(p, 3) == 105 && ga_ub(p, 4) == 115 && ga_ub(p, 5) == 116 && ga_ub(p, 6) == 45 && ga_ub(p, 7) == 99 && ga_ub(p, 8) == 97 && ga_ub(p, 9) == 110 && ga_ub(p, 10) == 111 && ga_ub(p, 11) == 110 && ga_ub(p, 12) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_rtr_st(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 45 && ga_ub(p, 2) == 114 && ga_ub(p, 3) == 111 && ga_ub(p, 4) == 117 && ga_ub(p, 5) == 116 && ga_ub(p, 6) == 101 && ga_ub(p, 7) == 114 && ga_ub(p, 8) == 45 && ga_ub(p, 9) == 115 && ga_ub(p, 10) == 101 && ga_ub(p, 11) == 108 && ga_ub(p, 12) == 102 && ga_ub(p, 13) == 116 && ga_ub(p, 14) == 101 && ga_ub(p, 15) == 115 && ga_ub(p, 16) == 116 && ga_ub(p, 17) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_route(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 45 && ga_ub(p, 2) == 114 && ga_ub(p, 3) == 111 && ga_ub(p, 4) == 117 && ga_ub(p, 5) == 116 && ga_ub(p, 6) == 101 && ga_ub(p, 7) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_canon(p:int) -> int = (ga_ub(p, 0) == 99 && ga_ub(p, 1) == 97 && ga_ub(p, 2) == 110 && ga_ub(p, 3) == 111 && ga_ub(p, 4) == 110 && ga_ub(p, 5) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_verify(p:int) -> int = (ga_ub(p, 0) == 118 && ga_ub(p, 1) == 101 && ga_ub(p, 2) == 114 && ga_ub(p, 3) == 105 && ga_ub(p, 4) == 102 && ga_ub(p, 5) == 121 && ga_ub(p, 6) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_lint(p:int) -> int = (ga_ub(p, 0) == 108 && ga_ub(p, 1) == 105 && ga_ub(p, 2) == 110 && ga_ub(p, 3) == 116 && ga_ub(p, 4) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_audit_tree(p:int) -> int = (ga_ub(p, 0) == 97 && ga_ub(p, 1) == 117 && ga_ub(p, 2) == 100 && ga_ub(p, 3) == 105 && ga_ub(p, 4) == 116 && ga_ub(p, 5) == 45 && ga_ub(p, 6) == 116 && ga_ub(p, 7) == 114 && ga_ub(p, 8) == 101 && ga_ub(p, 9) == 101 && ga_ub(p, 10) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_audit_tmp(p:int) -> int = (ga_ub(p, 0) == 97 && ga_ub(p, 1) == 117 && ga_ub(p, 2) == 100 && ga_ub(p, 3) == 105 && ga_ub(p, 4) == 116 && ga_ub(p, 5) == 45 && ga_ub(p, 6) == 116 && ga_ub(p, 7) == 109 && ga_ub(p, 8) == 112 && ga_ub(p, 9) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_exec_det(p:int) -> int = (ga_ub(p, 0) == 101 && ga_ub(p, 1) == 120 && ga_ub(p, 2) == 101 && ga_ub(p, 3) == 99 && ga_ub(p, 4) == 45 && ga_ub(p, 5) == 100 && ga_ub(p, 6) == 101 && ga_ub(p, 7) == 116 && ga_ub(p, 8) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_target_route(p:int) -> int = (ga_ub(p, 0) == 116 && ga_ub(p, 1) == 97 && ga_ub(p, 2) == 114 && ga_ub(p, 3) == 103 && ga_ub(p, 4) == 101 && ga_ub(p, 5) == 116 && ga_ub(p, 6) == 45 && ga_ub(p, 7) == 114 && ga_ub(p, 8) == 111 && ga_ub(p, 9) == 117 && ga_ub(p, 10) == 116 && ga_ub(p, 11) == 101 && ga_ub(p, 12) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_selftest(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 45 && ga_ub(p, 2) == 115 && ga_ub(p, 3) == 101 && ga_ub(p, 4) == 108 && ga_ub(p, 5) == 102 && ga_ub(p, 6) == 116 && ga_ub(p, 7) == 101 && ga_ub(p, 8) == 115 && ga_ub(p, 9) == 116 && ga_ub(p, 10) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_matrix(p:int) -> int = (ga_ub(p, 0) == 109 && ga_ub(p, 1) == 97 && ga_ub(p, 2) == 116 && ga_ub(p, 3) == 114 && ga_ub(p, 4) == 105 && ga_ub(p, 5) == 120 && ga_ub(p, 6) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_route_word(p:int) -> int = (ga_ub(p, 0) == 114 && ga_ub(p, 1) == 111 && ga_ub(p, 2) == 117 && ga_ub(p, 3) == 116 && ga_ub(p, 4) == 101 && ga_ub(p, 5) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_test(p:int) -> int = (ga_ub(p, 0) == 116 && ga_ub(p, 1) == 101 && ga_ub(p, 2) == 115 && ga_ub(p, 3) == 116 && ga_ub(p, 4) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_json(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 45 && ga_ub(p, 2) == 106 && ga_ub(p, 3) == 115 && ga_ub(p, 4) == 111 && ga_ub(p, 5) == 110 && ga_ub(p, 6) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_tap(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 45 && ga_ub(p, 2) == 116 && ga_ub(p, 3) == 97 && ga_ub(p, 4) == 112 && ga_ub(p, 5) == 0) ? 1 : 0;

effect(mmap)
fn ga_starts_jobs_eq(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 45 && ga_ub(p, 2) == 106 && ga_ub(p, 3) == 111 && ga_ub(p, 4) == 98 && ga_ub(p, 5) == 115 && ga_ub(p, 6) == 61) ? 1 : 0;

effect(mmap)
fn ga_starts_excl_eq(p:int) -> int = (ga_ub(p, 0) == 45 && ga_ub(p, 1) == 45 && ga_ub(p, 2) == 101 && ga_ub(p, 3) == 120 && ga_ub(p, 4) == 99 && ga_ub(p, 5) == 108 && ga_ub(p, 6) == 117 && ga_ub(p, 7) == 100 && ga_ub(p, 8) == 101 && ga_ub(p, 9) == 61) ? 1 : 0;


effect(mmap)
fn ga_is_dash(p:int) -> int = ga_ub(p, 0) == 45 ? 1 : 0;

effect(mmap)
fn ga_is_test_all_flag(ctx:int, p:int) -> int =
  (ga_starts_jobs_eq(p) == 1 || ga_starts_excl_eq(p) == 1) ? 1 : (
    let _w = ga_w_test_all_flags(ctx + 512) in
    ga_in_list(ctx, p, ctx + 512 + (_w & 0))
  );

effect(mmap)
fn ga_check_no_dash_step(acc:int, i:int, ctx:int) -> int =
  acc > 0 ? acc : (
    let base = ga_get_u64_le(ctx, 0) in
    let p = cli_argv_ptr(base + i) in
    ga_is_dash(p) == 1 ? (i + 1) : 0
  );

effect(mmap)
fn ga_emit_route(mem:int, sub:int) -> int =
  let sn = ga_strlen(mem + 64, sub) in
  let _wb = ga_w_r_build(mem + 4096) in
  let _wr = ga_w_r_run(mem + 4224) in
  let _wt = ga_w_r_test(mem + 4352) in
  let _wc = ga_w_r_check(mem + 4480) in
  let _wl = ga_w_r_land(mem + 5120) in
  let _wq = ga_w_r_query(mem + 5248) in
  let _wd = ga_w_r_doctor(mem + 5376) in
  let _wm = ga_w_r_mcp(mem + 5504) in
  let d = (_wb + _wr + _wt + _wc + _wl + _wq + _wd + _wm) & 0 in
  let r =
    ga_in_list(mem + 6000, sub, mem + 4096 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> build\n", 10) in 0 + (_x & 0)) :
    ga_in_list(mem + 6000, sub, mem + 4224 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> run\n", 8) in 0 + (_x & 0)) :
    ga_in_list(mem + 6000, sub, mem + 4352 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> test\n", 9) in 0 + (_x & 0)) :
    ga_in_list(mem + 6000, sub, mem + 4480 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> check\n", 10) in 0 + (_x & 0)) :
    ga_in_list(mem + 6000, sub, mem + 5120 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> land\n", 9) in 0 + (_x & 0)) :
    ga_in_list(mem + 6000, sub, mem + 5248 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> query\n", 10) in 0 + (_x & 0)) :
    ga_in_list(mem + 6000, sub, mem + 5376 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> doctor\n", 11) in 0 + (_x & 0)) :
    ga_in_list(mem + 6000, sub, mem + 5504 + d) == 1 ? (let _x = sys_write(1, sub, sn) + sys_write(1, " -> mcp\n", 8) in 0 + (_x & 0)) :
    (let _x = sys_write(2, "ERR: unknown subcommand '", 25) + sys_write(2, sub, sn) + sys_write(2, "'\n", 2) in 2 + (_x & 0)) in
  r;

effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group)
fn ga_do_check(mem:int, argc:int, base:int, root_ptr:int) -> int =
  argc <= base ? (
    let _ws = ga_w_scripts_gs(mem + 3000) in
    let _j = ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_ws & 0)) in
    let _wc = ga_w_canon(mem + 3200) + ga_w_check(mem + 3216) in
    let av = mem + 2048 in
    let _a = ga_put_u64_le(av, 0, mem + 1024) + ga_put_u64_le(av, 8, mem + 3200) + ga_put_u64_le(av, 16, mem + 3216) + ga_put_u64_le(av, 24, 0) in
    ga_exec_vec(mem, mem + 1024 + ((_j + _wc + _a) & 0), av)
  ) : (
    let sub = cli_argv_ptr(base) in
    (ga_is_help_flag(sub) == 1 || ga_is_h_flag(sub) == 1 || ga_is_help_word(sub) == 1) ? (
      let _w = sys_write(1, "Usage: scripts/gs check [--list-canon|--router-selftest|--route <subcmd>|canon ...|verify ...|lint ...]\n", 104) in
      sys_exit(0 + (_w & 0))
    ) :
    ga_is_list_canon(sub) == 1 ? (
      let _w = sys_write(1, "build\nrun\ntest\ncheck\nland\nquery\ndoctor\nmcp\n", 43) in
      sys_exit(0 + (_w & 0))
    ) :
    ga_is_rtr_st(sub) == 1 ? (
      let _wr = ga_w_rtr_bin(mem + 3000) in
      let _j = ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_wr & 0)) in
      ga_exists(mem + 1024 + (_j & 0)) == 0 ? (
        let _w = sys_write(2, "ERR: gs_cli_router_selftest.elf missing\n", 40) in
        sys_exit(127 + (_w & 0))
      ) : (
        let av = mem + 2048 in
        let _a = ga_put_u64_le(av, 0, mem + 1024) + ga_put_u64_le(av, 8, 0) in
        ga_exec_vec(mem, mem + 1024 + (_a & 0), av)
      )
    ) :
    ga_is_route(sub) == 1 ? (
      argc <= base + 1 ? (
        let _w = sys_write(2, "ERR: check --route requires <subcmd>\n", 37) in
        sys_exit(2 + (_w & 0))
      ) : (
        sys_exit(ga_emit_route(mem, cli_argv_ptr(base + 1)))
      )
    ) :
    (ga_is_canon(sub) == 1 || ga_is_verify(sub) == 1 || ga_is_lint(sub) == 1) ? (
      let _ws = ga_w_scripts_gs(mem + 3000) in
      let _j = ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_ws & 0)) in
      let av = mem + 2048 in
      let n = argc - base in
      let _a0 = ga_put_u64_le(av, 0, mem + 1024) in
      let _c = ga_put_u64_le(mem + 8000, 0, av + 8) + ga_put_u64_le(mem + 8000, 8, base) in
      let _ac = iterate(ga_copy_argv_step, n, 0 + ((_j + _a0 + _c) & 0), mem + 8000) in
      let _ae = ga_put_u64_le(av, (n + 1) * 8, 0) in
      ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
    ) :
    ga_is_dash(sub) == 1 ? (
      let sn = ga_strlen(mem + 64, sub) in
      let _w = sys_write(2, "ERR: unknown check option '", 27) + sys_write(2, sub, sn) + sys_write(2, "'\n", 2) in
      sys_exit(2 + (_w & 0))
    ) : (
      let _ws = ga_w_scripts_gs(mem + 3000) in
      let _j = ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_ws & 0)) in
      let _wv = ga_w_verify(mem + 3200) in
      let av = mem + 2048 in
      let n = argc - base in
      let _a0 = ga_put_u64_le(av, 0, mem + 1024) + ga_put_u64_le(av, 8, mem + 3200) in
      let _c = ga_put_u64_le(mem + 8000, 0, av + 16) + ga_put_u64_le(mem + 8000, 8, base) in
      let _ac = iterate(ga_copy_argv_step, n, 0 + ((_j + _wv + _a0 + _c) & 0), mem + 8000) in
      let _ae = ga_put_u64_le(av, (n + 2) * 8, 0) in
      ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
    )
  );

effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group)
fn ga_do_lint(mem:int, argc:int, base:int, root_ptr:int, cmd:int) -> int =
  let n = argc - base in
  let _cb = ga_put_u64_le(mem + 8000, 0, base) in
  let bad = n > 0 ? iterate(ga_check_no_dash_step, n, 0 + (_cb & 0), mem + 8000) : 0 in
  bad > 0 ? (
    let bp = cli_argv_ptr(base + bad - 1) in
    let cn = ga_strlen(mem + 64, cmd) in
    let bn = ga_strlen(mem + 64, bp) in
    let _w = sys_write(2, "ERR: unknown ", 13) + sys_write(2, cmd, cn) + sys_write(2, " option '", 9) + sys_write(2, bp, bn) + sys_write(2, "'\n", 2) in
    sys_exit(2 + (_w & 0))
  ) : (
    (ga_is_audit_tree(cmd) == 1 && n == 1) ? (
      let _wu = ga_w_unified_bin(mem + 3000) in
      let _j = ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_wu & 0)) in
      ga_exists(mem + 1024 + (_j & 0)) == 1 && ga_exists(cli_argv_ptr(base)) == 1 ? (
        let av = mem + 2048 in
        let _a = ga_put_u64_le(av, 0, mem + 1024) + ga_put_u64_le(av, 8, cmd) + ga_put_u64_le(av, 16, cli_argv_ptr(base)) + ga_put_u64_le(av, 24, 0) in
        ga_exec_vec(mem, mem + 1024 + (_a & 0), av)
      ) : (
        let _wc = ga_w_canon_bin(mem + 3000) in
        let _j2 = ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_wc & 0)) in
        ga_exists(mem + 1024 + (_j2 & 0)) == 0 ? (
          let _w = sys_write(2, "ERR: gs_canon.elf missing\n", 26) in
          sys_exit(127 + (_w & 0))
        ) : (
          let av = mem + 2048 in
          let _a0 = ga_put_u64_le(av, 0, mem + 1024) + ga_put_u64_le(av, 8, cmd) in
          let _c = ga_put_u64_le(mem + 8000, 0, av + 16) + ga_put_u64_le(mem + 8000, 8, base) in
          let _ac = iterate(ga_copy_argv_step, n, 0 + ((_a0 + _c) & 0), mem + 8000) in
          let _ae = ga_put_u64_le(av, (n + 2) * 8, 0) in
          ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
        )
      )
    ) : (
      let _wc = ga_w_canon_bin(mem + 3000) in
      let _j2 = ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_wc & 0)) in
      ga_exists(mem + 1024 + (_j2 & 0)) == 0 ? (
        let _w = sys_write(2, "ERR: gs_canon.elf missing\n", 26) in
        sys_exit(127 + (_w & 0))
      ) : (
        let av = mem + 2048 in
        let _a0 = ga_put_u64_le(av, 0, mem + 1024) + ga_put_u64_le(av, 8, cmd) in
        let _c = ga_put_u64_le(mem + 8000, 0, av + 16) + ga_put_u64_le(mem + 8000, 8, base) in
        let _ac = iterate(ga_copy_argv_step, n, 0 + ((_a0 + _c) & 0), mem + 8000) in
        let _ae = ga_put_u64_le(av, (n + 2) * 8, 0) in
        ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
      )
    )
  );

effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group)
fn ga_do_canon(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let n = argc - base in
  (n > 0 && ga_is_selftest(cli_argv_ptr(base)) == 0 && ga_is_dash(cli_argv_ptr(base)) == 1) ? (
    let p = cli_argv_ptr(base) in
    let pn = ga_strlen(mem + 64, p) in
    let _w = sys_write(2, "ERR: unknown canon option '", 27) + sys_write(2, p, pn) + sys_write(2, "'\n", 2) in
    sys_exit(2 + (_w & 0))
  ) : (
    let _wc = ga_w_canon_bin(mem + 3000) in
    let _j = ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_wc & 0)) in
    ga_exists(mem + 1024 + (_j & 0)) == 0 ? (
      let _w = sys_write(2, "ERR: gs_canon.elf missing\n", 26) in
      sys_exit(127 + (_w & 0))
    ) : (
      let av = mem + 2048 in
      let _a0 = ga_put_u64_le(av, 0, mem + 1024) in
      let _c = ga_put_u64_le(mem + 8000, 0, av + 8) + ga_put_u64_le(mem + 8000, 8, base) in
      let _ac = n > 0 ? iterate(ga_copy_argv_step, n, 0 + ((_a0 + _c) & 0), mem + 8000) : 0 in
      let _ae = ga_put_u64_le(av, (n + 1) * 8, 0) in
      ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
    )
  );

effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group)
fn ga_do_target_route(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let n = argc - base in
  let ok = n == 0 ? 1 : (
    let p = cli_argv_ptr(base) in
    (ga_is_selftest(p) == 1 || ga_is_matrix(p) == 1 || ga_is_route_word(p) == 1 || ga_is_dash(p) == 0) ? 1 : 0
  ) in
  ok == 0 ? (
    let p = cli_argv_ptr(base) in
    let pn = ga_strlen(mem + 64, p) in
    let _w = sys_write(2, "ERR: unknown target-route option '", 34) + sys_write(2, p, pn) + sys_write(2, "'\n", 2) in
    sys_exit(2 + (_w & 0))
  ) : (
    let _wu = ga_w_unified_bin(mem + 3000) in
    let _j = ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_wu & 0)) in
    ga_exists(mem + 1024 + (_j & 0)) == 0 ? (
      let _w = sys_write(2, "TARGET_ROUTE=FAIL reason=MISSING_BIN\n", 37) in
      sys_exit(127 + (_w & 0))
    ) : (
      let _wt = ga_w_target_route(mem + 3200) in
      let av = mem + 2048 in
      let _a0 = ga_put_u64_le(av, 0, mem + 1024) + ga_put_u64_le(av, 8, mem + 3200 + (_wt & 0)) in
      let _c = ga_put_u64_le(mem + 8000, 0, av + 16) + ga_put_u64_le(mem + 8000, 8, base) in
      let _ac = n > 0 ? iterate(ga_copy_argv_step, n, 0 + ((_a0 + _c) & 0), mem + 8000) : 0 in
      let _ae = ga_put_u64_le(av, (n + 2) * 8, 0) in
      ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
    )
  );

effect(mmap)
fn ga_check_test_opts_step(acc:int, i:int, ctx:int) -> int =
  acc > 0 ? acc : (
    let base = ga_get_u64_le(ctx, 0) in
    let p = cli_argv_ptr(base + i) in
    ga_is_dash(p) == 0 ? 0 : (
      (ga_is_json(p) == 1 || ga_is_tap(p) == 1 || ga_is_help_flag(p) == 1 || ga_is_h_flag(p) == 1 || ga_is_test_all_flag(ctx + 64, p) == 1) ? 0 : (i + 1)
    )
  );

effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group)
fn ga_do_test(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let n = argc - base in
  let _cb = ga_put_u64_le(mem + 7000, 0, base) in
  let bad = n > 0 ? iterate(ga_check_test_opts_step, n, 0 + (_cb & 0), mem + 7000) : 0 in
  bad > 0 ? (
    let bp = cli_argv_ptr(base + bad - 1) in
    let bn = ga_strlen(mem + 64, bp) in
    let _w = sys_write(2, "ERR: unknown test option '", 26) + sys_write(2, bp, bn) + sys_write(2, "'\n", 2) in
    sys_exit(2 + (_w & 0))
  ) : (
    (n > 0 && ga_is_test_all_flag(mem + 7064, cli_argv_ptr(base)) == 1) ? (
      let _wt = ga_w_test_all_bin(mem + 3000) in
      let _j = ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_wt & 0)) in
      ga_exists(mem + 1024 + (_j & 0)) == 0 ? (
        let _w = sys_write(2, "ERR: gs_test_all.elf missing\n", 29) in
        sys_exit(127 + (_w & 0))
      ) : (
        let av = mem + 2048 in
        let _a0 = ga_put_u64_le(av, 0, mem + 1024) in
        let _c = ga_put_u64_le(mem + 8000, 0, av + 8) + ga_put_u64_le(mem + 8000, 8, base) in
        let _ac = iterate(ga_copy_argv_step, n, 0 + ((_a0 + _c) & 0), mem + 8000) in
        let _ae = ga_put_u64_le(av, (n + 1) * 8, 0) in
        ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
      )
    ) : (
      let _ws = ga_w_self_test_bin(mem + 3000) in
      let _j = ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_ws & 0)) in
      ga_exists(mem + 1024 + (_j & 0)) == 0 ? (
        let _w = sys_write(2, "ERR: gs_self_test.elf missing\n", 30) in
        sys_exit(127 + (_w & 0))
      ) : (
        let av = mem + 2048 in
        n == 0 ? (
          let _a = ga_put_u64_le(av, 0, mem + 1024) + ga_put_u64_le(av, 8, root_ptr) + ga_put_u64_le(av, 16, 0) in
          ga_exec_vec(mem, mem + 1024 + (_a & 0), av)
        ) : (
          let _a0 = ga_put_u64_le(av, 0, mem + 1024) in
          let _c = ga_put_u64_le(mem + 8000, 0, av + 8) + ga_put_u64_le(mem + 8000, 8, base) in
          let _ac = iterate(ga_copy_argv_step, n, 0 + ((_a0 + _c) & 0), mem + 8000) in
          let _ae = ga_put_u64_le(av, (n + 1) * 8, 0) in
          ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
        )
      )
    )
  );


// --- Phase 5E: pure-GS infer-abi / is-cli / uses-kit ---

effect(mmap)
fn ga_is_ws(c:int) -> int = (c == 32 || c == 9 || c == 13) ? 1 : 0;

effect(mmap)
fn ga_is_idch(c:int) -> int =
  ((c>=65 && c<=90) || (c>=97 && c<=122) || (c>=48 && c<=57) || c==95) ? 1 : 0;

effect(mmap)
fn ga_write_dec_step(acc:int, _i:int, ctx:int) -> int =
  let v = acc >> 16 in
  let n = acc & 255 in
  v == 0 ? acc : (
    let _w = ga_sb(ctx, n, 48 + (v % 10)) in
    ((v / 10) << 16) | ((n + 1) + (_w & 0))
  );

effect(mmap)
fn ga_rev_copy_step(acc:int, i:int, ctx:int) -> int =
  let n = ga_get_u64_le(ctx, 32) in
  let dst = ga_get_u64_le(ctx, 40) in
  let _w = ga_sb(dst, acc + i, ga_ub(ctx, n - 1 - i)) in
  acc + (_w & 0);

effect(mmap)
fn ga_append_dec(ctx:int, dst:int, pos:int, val:int) -> int =
  val == 0 ? (let _w = ga_sb(dst, pos, 48) in pos + 1 + (_w & 0)) : (
    let r = iterate(ga_write_dec_step, 20, val << 16, ctx) in
    let n = r & 255 in
    let _s = ga_put_u64_le(ctx, 32, n) + ga_put_u64_le(ctx, 40, dst + pos) in
    let _c = iterate(ga_rev_copy_step, n, 0 + (_s & 0), ctx) in
    pos + n + (_c & 0)
  );

effect(mmap, fs_rw, read, close)
fn ga_read_file(path:int, buf:int, cap:int) -> int =
  let fd = sys_openat((0 - 100), path, 0, 0) in
  fd < 0 ? (0 - 1) : (
    let n = sys_read(fd, buf, cap - 1) in
    let _c = sys_close(fd) in
    n < 0 ? (0 - 1 + (_c & 0)) : (let _z = ga_sb(buf, n, 0) in n + ((_c + _z) & 0))
  );

effect(mmap)
fn ga_w_abi_kw(dst:int, k:int) -> int =
  k == 0 ? (let _a=ga_sb(dst,0,101)+ga_sb(dst,1,102)+ga_sb(dst,2,102)+ga_sb(dst,3,101)+ga_sb(dst,4,99)+ga_sb(dst,5,116)+ga_sb(dst,6,40)+ga_sb(dst,7,0) in _a&0) :
  k == 1 ? (let _a=ga_sb(dst,0,115)+ga_sb(dst,1,121)+ga_sb(dst,2,115)+ga_sb(dst,3,95)+ga_sb(dst,4,119)+ga_sb(dst,5,114)+ga_sb(dst,6,105)+ga_sb(dst,7,116)+ga_sb(dst,8,101)+ga_sb(dst,9,0) in _a&0) :
  k == 2 ? (let _a=ga_sb(dst,0,115)+ga_sb(dst,1,121)+ga_sb(dst,2,115)+ga_sb(dst,3,95)+ga_sb(dst,4,101)+ga_sb(dst,5,120)+ga_sb(dst,6,105)+ga_sb(dst,7,116)+ga_sb(dst,8,0) in _a&0) :
  k == 3 ? (let _a=ga_sb(dst,0,99)+ga_sb(dst,1,108)+ga_sb(dst,2,105)+ga_sb(dst,3,95)+ga_sb(dst,4,97)+ga_sb(dst,5,114)+ga_sb(dst,6,103)+ga_sb(dst,7,99)+ga_sb(dst,8,0) in _a&0) :
  (let _a=ga_sb(dst,0,109)+ga_sb(dst,1,97)+ga_sb(dst,2,105)+ga_sb(dst,3,110)+ga_sb(dst,4,40)+ga_sb(dst,5,97)+ga_sb(dst,6,114)+ga_sb(dst,7,103)+ga_sb(dst,8,99)+ga_sb(dst,9,0) in _a&0);

effect(mmap)
fn ga_is_cli_buf(ctx:int, buf:int) -> int =
  let _0 = ga_w_abi_kw(ctx+700, 0) in
  ga_contains(ctx, buf, ctx+700+(_0&0)) == 1 ? 1 : (
    let _1 = ga_w_abi_kw(ctx+700, 1) in
    ga_contains(ctx, buf, ctx+700+(_1&0)) == 1 ? 1 : (
      let _2 = ga_w_abi_kw(ctx+700, 2) in
      ga_contains(ctx, buf, ctx+700+(_2&0)) == 1 ? 1 : (
        let _3 = ga_w_abi_kw(ctx+700, 3) in
        ga_contains(ctx, buf, ctx+700+(_3&0)) == 1 ? 1 : (
          let _4 = ga_w_abi_kw(ctx+700, 4) in
          ga_contains(ctx, buf, ctx+700+(_4&0)) == 1 ? 1 : 0
        )
      )
    )
  );

effect(mmap)
fn ga_abi_find_ch_step(acc:int, i:int, ctx:int) -> int =
  acc >= 0 ? acc : (
    let buf = ga_get_u64_le(ctx, 0) in
    let s = ga_get_u64_le(ctx, 8) in
    let ch = ga_get_u64_le(ctx, 16) in
    ga_ub(buf, s + i) == ch ? (s + i) : acc
  );

effect(mmap)
fn ga_abi_find_ch(ctx:int, buf:int, s:int, e:int, ch:int) -> int =
  s >= e ? (0 - 1) : (
    let _p = ga_put_u64_le(ctx + 256, 0, buf) + ga_put_u64_le(ctx + 256, 8, s) + ga_put_u64_le(ctx + 256, 16, ch) in
    iterate(ga_abi_find_ch_step, e - s, (0 - 1) + (_p & 0), ctx + 256)
  );

effect(mmap)
fn ga_abi_skip_ws_step(acc:int, _i:int, ctx:int) -> int =
  let buf = ga_get_u64_le(ctx, 0) in
  let e = ga_get_u64_le(ctx, 8) in
  acc >= e ? acc : (ga_is_ws(ga_ub(buf, acc)) == 1 ? (acc + 1) : acc);

// Count params inside (ps..pe): sets ctx[24]=regions, ctx[32]=scalars, returns 1=ok 0=bad
effect(mmap)
fn ga_abi_param_step(acc:int, _i:int, ctx:int) -> int =
  acc < 0 ? acc : (
    let buf = ga_get_u64_le(ctx, 0) in
    let pe = ga_get_u64_le(ctx, 8) in
    let p = ga_put_u64_le(ctx+128, 0, buf) + ga_put_u64_le(ctx+128, 8, pe) in
    let cur = iterate(ga_abi_skip_ws_step, 32, acc + (p & 0), ctx+128) in
    cur >= pe ? cur : (
      let comma = ga_abi_find_ch(ctx+128, buf, cur, pe, 44) in
      let tend = comma >= 0 ? comma : pe in
      let colon = ga_abi_find_ch(ctx+128, buf, cur, tend, 58) in
      colon < 0 ? (0 - 1) : (
        let t0 = iterate(ga_abi_skip_ws_step, 16, colon + 1, ctx+128) in
        (t0 + 2 < tend && ga_ub(buf,t0)==105 && ga_ub(buf,t0+1)==110 && ga_ub(buf,t0+2)==116) ? (
          let is_ints = (t0 + 3 < tend && ga_ub(buf,t0+3)==115) ? 1 : 0 in
          let _u = is_ints == 1 ? ga_put_u64_le(ctx, 24, ga_get_u64_le(ctx, 24) + 1) : ga_put_u64_le(ctx, 32, ga_get_u64_le(ctx, 32) + 1) in
          (comma >= 0 ? (comma + 1) : pe) + (_u & 0)
        ) : (0 - 1)
      )
    )
  );

// Scan line [s..e) into state at st (0=solve_n, 8=solve_r, 16=solve_sc, 24=solve_rr, 32=main_n, 40=main_r, 48=main_sc, 56=main_rr, 64=err)
effect(mmap)
fn ga_abi_line(ctx:int, st:int, buf:int, s:int, e:int) -> int =
  (e - s < 14 || ga_ub(buf,s)!=102 || ga_ub(buf,s+1)!=110 || ga_is_ws(ga_ub(buf,s+2))==0) ? 0 : (
    let _p = ga_put_u64_le(ctx+128, 0, buf) + ga_put_u64_le(ctx+128, 8, e) in
    let nm = iterate(ga_abi_skip_ws_step, 16, s + 2 + (_p & 0), ctx+128) in
    let is_s = (nm+4 < e && ga_ub(buf,nm)==115 && ga_ub(buf,nm+1)==111 && ga_ub(buf,nm+2)==108 && ga_ub(buf,nm+3)==118 && ga_ub(buf,nm+4)==101 && (ga_ub(buf,nm+5)==40 || ga_is_ws(ga_ub(buf,nm+5))==1)) ? 1 : 0 in
    let is_m = (nm+3 < e && ga_ub(buf,nm)==109 && ga_ub(buf,nm+1)==97 && ga_ub(buf,nm+2)==105 && ga_ub(buf,nm+3)==110 && (ga_ub(buf,nm+4)==40 || ga_ub(buf,nm+4)==95 || ga_is_ws(ga_ub(buf,nm+4))==1)) ? 1 : 0 in
    (is_s == 0 && is_m == 0) ? 0 : (
      let lp = ga_abi_find_ch(ctx+128, buf, nm, e, 40) in
      let rp = lp >= 0 ? ga_abi_find_ch(ctx+128, buf, lp + 1, e, 41) : (0 - 1) in
      let ar = rp >= 0 ? ga_abi_find_ch(ctx+128, buf, rp + 1, e, 62) : (0 - 1) in
      (lp < 0 || rp < 0 || ar < 0 || ar == 0 || ga_ub(buf, ar - 1) != 45) ? 0 : (
        let rt = iterate(ga_abi_skip_ws_step, 16, ar + 1, ctx+128) in
        let is_int = (rt+2 < e && ga_ub(buf,rt)==105 && ga_ub(buf,rt+1)==110 && ga_ub(buf,rt+2)==116) ? 1 : 0 in
        let is_ints = (is_int == 1 && rt+3 < e && ga_ub(buf,rt+3)==115) ? 1 : 0 in
        is_int == 0 ? ga_put_u64_le(st, 64, 1) : (
          let _z = ga_put_u64_le(ctx, 0, buf) + ga_put_u64_le(ctx, 8, rp) + ga_put_u64_le(ctx, 24, 0) + ga_put_u64_le(ctx, 32, 0) in
          let pr = iterate(ga_abi_param_step, 16, lp + 1 + (_z & 0), ctx) in
          pr < 0 ? ga_put_u64_le(st, 64, 2) : (
            let off = is_s == 1 ? 0 : 32 in
            let _u = ga_put_u64_le(st, off, ga_get_u64_le(st, off) + 1) +
                     ga_put_u64_le(st, off + 8, ga_get_u64_le(ctx, 24)) +
                     ga_put_u64_le(st, off + 16, ga_get_u64_le(ctx, 32)) +
                     ga_put_u64_le(st, off + 24, is_ints) in
            0 + (_u & 0)
          )
        )
      )
    )
  );

effect(mmap)
fn ga_abi_scan_step(pos:int, _i:int, info:int) -> int =
  let n = ga_get_u64_le(info, 0) in
  pos >= n ? pos : (
    let buf = ga_get_u64_le(info, 8) in
    let ctx = ga_get_u64_le(info, 16) in
    let st = ga_get_u64_le(info, 24) in
    let nl = ga_abi_find_ch(ctx+128, buf, pos, n, 10) in
    let le = nl >= 0 ? nl : n in
    let _l = ga_abi_line(ctx, st, buf, pos, le) in
    (nl >= 0 ? (nl + 1) : n) + (_l & 0)
  );

effect(mmap)
fn ga_is_infer_abi(p:int) -> int =
  (ga_ub(p,0)==105 && ga_ub(p,1)==110 && ga_ub(p,2)==102 && ga_ub(p,3)==101 && ga_ub(p,4)==114 &&
   ga_ub(p,5)==45 && ga_ub(p,6)==97 && ga_ub(p,7)==98 && ga_ub(p,8)==105 && ga_ub(p,9)==0) ? 1 : 0;

effect(mmap)
fn ga_is_cli_cmd(p:int) -> int =
  (ga_ub(p,0)==105 && ga_ub(p,1)==115 && ga_ub(p,2)==45 && ga_ub(p,3)==99 && ga_ub(p,4)==108 && ga_ub(p,5)==105 && ga_ub(p,6)==0) ? 1 : 0;

effect(mmap, fs_rw, read, write, close, exit_group)
fn ga_do_infer_abi(mem:int, argc:int, base:int) -> int =
  argc <= base ? (
    let _w = sys_write(2, "GS_ABI_FAIL: missing source file\n", 33) in
    sys_exit(2 + (_w & 0))
  ) : (
    let src = cli_argv_ptr(base) in
    let buf = sys_mmap_rw(262144) in
    let n = ga_read_file(src, buf, 262144) in
    n < 0 ? (
      let sn = ga_strlen(mem + 64, src) in
      let _w = sys_write(2, "GS_ABI_FAIL: source file not found: ", 36) + sys_write(2, src, sn) + sys_write(2, "\n", 1) in
      sys_exit(2 + (_w & 0))
    ) : (
      ga_is_cli_buf(mem + 9000, buf) == 1 ? (
        let sn = ga_strlen(mem + 64, src) in
        let _w = sys_write(2, "GS_ABI_FAIL: ambiguous/CLI entry in ", 36) + sys_write(2, src, sn) + sys_write(2, "\n", 1) in
        sys_exit(2 + (_w & 0))
      ) : (
        let st = mem + 12000 in
        let info = mem + 12128 in
        let _z = ga_put_u64_le(st,0,0)+ga_put_u64_le(st,8,0)+ga_put_u64_le(st,16,0)+ga_put_u64_le(st,24,0)+
                 ga_put_u64_le(st,32,0)+ga_put_u64_le(st,40,0)+ga_put_u64_le(st,48,0)+ga_put_u64_le(st,56,0)+ga_put_u64_le(st,64,0) in
        let _in = ga_put_u64_le(info,0,n)+ga_put_u64_le(info,8,buf)+ga_put_u64_le(info,16,mem+9000)+ga_put_u64_le(info,24,st) in
        let _sc = iterate(ga_abi_scan_step, 4096, 0 + ((_z + _in) & 0), info) in
        let sn_cnt = ga_get_u64_le(st, 0) in
        let mn_cnt = ga_get_u64_le(st, 32) in
        let err = ga_get_u64_le(st, 64) in
        (err != 0 || sn_cnt > 1 || (sn_cnt == 0 && mn_cnt != 1)) ? (
          let sn = ga_strlen(mem + 64, src) in
          let _w = sys_write(2, "GS_ABI_FAIL: cannot infer ABI for ", 34) + sys_write(2, src, sn) + sys_write(2, "\n", 1) in
          sys_exit(2 + (_w + _sc & 0))
        ) : (
          let off = sn_cnt == 1 ? 0 : 32 in
          let r = ga_get_u64_le(st, off + 8) in
          let sc = ga_get_u64_le(st, off + 16) in
          let rr = ga_get_u64_le(st, off + 24) in
          let out = mem + 12256 in
          let _w1 = sys_write(1, "--regions ", 10) in
          let n1 = ga_append_dec(mem + 12300, out, 0, r) in
          let _w2 = sys_write(1, out, n1) + sys_write(1, " --scalars ", 11) in
          let n2 = ga_append_dec(mem + 12300, out, 0, sc) in
          let _w3 = sys_write(1, out, n2) in
          let _w4 = rr == 1 ? sys_write(1, " --region-result\n", 17) : sys_write(1, "\n", 1) in
          sys_exit(0 + ((_w1 + _w2 + _w3 + _w4 + _sc) & 0))
        )
      )
    )
  );


effect(mmap)
fn ga_is_dx_run(p:int) -> int =
  (ga_ub(p,0)==100 && ga_ub(p,1)==120 && ga_ub(p,2)==45 && ga_ub(p,3)==114 && ga_ub(p,4)==117 && ga_ub(p,5)==110 && ga_ub(p,6)==0) ? 1 : 0;

effect(mmap)
fn ga_is_dx_test(p:int) -> int =
  (ga_ub(p,0)==100 && ga_ub(p,1)==120 && ga_ub(p,2)==45 && ga_ub(p,3)==116 && ga_ub(p,4)==101 && ga_ub(p,5)==115 && ga_ub(p,6)==116 && ga_ub(p,7)==0) ? 1 : 0;

effect(mmap)
effect(mmap)
fn ga_copy_cstr_step(acc:int, i:int, ctx:int) -> int =
  let done = (acc >> 32) & 1 in
  done == 1 ? acc : (
    let src = ga_get_u64_le(ctx, 0) in
    let dst = ga_get_u64_le(ctx, 8) in
    let pos = acc & 65535 in
    let b = ga_ub(src, i) in
    b == 0 ? (pos | (1 << 32)) : (let _w = ga_sb(dst, pos, b) in (pos + 1) + (_w & 0))
  );

effect(mmap)
fn ga_cat_cstr(ctx:int, dst:int, pos:int, src:int) -> int =
  let _s = ga_put_u64_le(ctx, 0, src) + ga_put_u64_le(ctx, 8, dst) in
  let r = iterate(ga_copy_cstr_step, 1024, pos + (_s & 0), ctx) in
  let np = r & 65535 in
  let _z = ga_sb(dst, np, 0) in
  np + (_z & 0);

effect(mmap)
fn ga_fnv_step(acc:int, i:int, buf:int) -> int =
  (acc ^ ga_ub(buf, i)) * 1099511628211;

effect(mmap)
fn ga_hex_nibble(v:int) -> int =
  let d = v & 15 in
  d < 10 ? (48 + d) : (87 + d);

effect(mmap)
fn ga_put_hex64(dst:int, pos:int, val:int) -> int =
  let _w = ga_sb(dst, pos + 0, ga_hex_nibble(val >> 60)) + ga_sb(dst, pos + 1, ga_hex_nibble(val >> 56)) +
           ga_sb(dst, pos + 2, ga_hex_nibble(val >> 52)) + ga_sb(dst, pos + 3, ga_hex_nibble(val >> 48)) +
           ga_sb(dst, pos + 4, ga_hex_nibble(val >> 44)) + ga_sb(dst, pos + 5, ga_hex_nibble(val >> 40)) +
           ga_sb(dst, pos + 6, ga_hex_nibble(val >> 36)) + ga_sb(dst, pos + 7, ga_hex_nibble(val >> 32)) +
           ga_sb(dst, pos + 8, ga_hex_nibble(val >> 28)) + ga_sb(dst, pos + 9, ga_hex_nibble(val >> 24)) +
           ga_sb(dst, pos + 10, ga_hex_nibble(val >> 20)) + ga_sb(dst, pos + 11, ga_hex_nibble(val >> 16)) +
           ga_sb(dst, pos + 12, ga_hex_nibble(val >> 12)) + ga_sb(dst, pos + 13, ga_hex_nibble(val >> 8)) +
           ga_sb(dst, pos + 14, ga_hex_nibble(val >> 4)) + ga_sb(dst, pos + 15, ga_hex_nibble(val)) in
  pos + 16 + (_w & 0);

effect(mmap, fs_rw, close)
fn ga_file_exists(path:int) -> int =
  let fd = sys_openat((0 - 100), path, 0, 0) in
  fd < 0 ? 0 : (let _c = sys_close(fd) in 1 + (_c & 0));

effect(mmap, fs_rw, read, write, close)
fn ga_ensure_zero8(zpath:int, buf:int) -> int =
  ga_file_exists(zpath) == 1 ? 0 : (
    let _z = ga_put_u64_le(buf, 0, 0) in
    let fd = sys_openat((0 - 100), zpath, 577, 420) in
    fd < 0 ? (0 - 1) : (
      let _w = sys_write(fd, buf + (_z & 0), 8) in
      let _c = sys_close(fd + (_w & 0)) in
      0 + (_c & 0)
    )
  );

effect(mmap)
fn ga_abi_infer_vals(ctx:int, st:int, info:int, buf:int, n:int) -> int =
  ga_is_cli_buf(ctx, buf) == 1 ? (0 - 1) : (
    let _z = ga_put_u64_le(st,0,0)+ga_put_u64_le(st,8,0)+ga_put_u64_le(st,16,0)+ga_put_u64_le(st,24,0)+
             ga_put_u64_le(st,32,0)+ga_put_u64_le(st,40,0)+ga_put_u64_le(st,48,0)+ga_put_u64_le(st,56,0)+ga_put_u64_le(st,64,0) in
    let _in = ga_put_u64_le(info,0,n)+ga_put_u64_le(info,8,buf)+ga_put_u64_le(info,16,ctx)+ga_put_u64_le(info,24,st) in
    let _sc = iterate(ga_abi_scan_step, 4096, 0 + ((_z + _in) & 0), info) in
    let sn_cnt = ga_get_u64_le(st, 0) in
    let mn_cnt = ga_get_u64_le(st, 32) in
    let err = ga_get_u64_le(st, 64) in
    (err != 0 || sn_cnt > 1 || (sn_cnt == 0 && mn_cnt != 1)) ? (0 - 2 + (_sc & 0)) : (
      let off = sn_cnt == 1 ? 0 : 32 in
      let r = ga_get_u64_le(st, off + 8) in
      let sc = ga_get_u64_le(st, off + 16) in
      let rr = ga_get_u64_le(st, off + 24) in
      (r & 255) | ((sc & 255) << 8) | ((rr & 1) << 16) + (_sc & 0)
    )
  );

effect(mmap)
fn ga_w_dx_p(dst:int, k:int) -> int =
  k == 0 ? (let _a=ga_sb(dst,0,47)+ga_sb(dst,1,46)+ga_sb(dst,2,103)+ga_sb(dst,3,115)+ga_sb(dst,4,45)+ga_sb(dst,5,99)+ga_sb(dst,6,97)+ga_sb(dst,7,99)+ga_sb(dst,8,104)+ga_sb(dst,9,101)+ga_sb(dst,10,0) in _a&0) :
  k == 1 ? (let _a=ga_sb(dst,0,47)+ga_sb(dst,1,98)+ga_sb(dst,2,105)+ga_sb(dst,3,110)+ga_sb(dst,4,0) in _a&0) :
  k == 2 ? (let _a=ga_sb(dst,0,47)+ga_sb(dst,1,98)+ga_sb(dst,2,111)+ga_sb(dst,3,111)+ga_sb(dst,4,116)+ga_sb(dst,5,115)+ga_sb(dst,6,116)+ga_sb(dst,7,114)+ga_sb(dst,8,97)+ga_sb(dst,9,112)+ga_sb(dst,10,47)+ga_sb(dst,11,103)+ga_sb(dst,12,115)+ga_sb(dst,13,45)+ga_sb(dst,14,115)+ga_sb(dst,15,101)+ga_sb(dst,16,101)+ga_sb(dst,17,100)+ga_sb(dst,18,46)+ga_sb(dst,19,120)+ga_sb(dst,20,56)+ga_sb(dst,21,54)+ga_sb(dst,22,95)+ga_sb(dst,23,54)+ga_sb(dst,24,52)+ga_sb(dst,25,46)+ga_sb(dst,26,101)+ga_sb(dst,27,108)+ga_sb(dst,28,102)+ga_sb(dst,29,0) in _a&0) :
  k == 3 ? (let _a=ga_sb(dst,0,46)+ga_sb(dst,1,99)+ga_sb(dst,2,108)+ga_sb(dst,3,105)+ga_sb(dst,4,46)+ga_sb(dst,5,101)+ga_sb(dst,6,108)+ga_sb(dst,7,102)+ga_sb(dst,8,0) in _a&0) :
  k == 4 ? (let _a=ga_sb(dst,0,46)+ga_sb(dst,1,101)+ga_sb(dst,2,108)+ga_sb(dst,3,102)+ga_sb(dst,4,0) in _a&0) :
  k == 5 ? (let _a=ga_sb(dst,0,47)+ga_sb(dst,1,46)+ga_sb(dst,2,103)+ga_sb(dst,3,115)+ga_sb(dst,4,45)+ga_sb(dst,5,99)+ga_sb(dst,6,97)+ga_sb(dst,7,99)+ga_sb(dst,8,104)+ga_sb(dst,9,101)+ga_sb(dst,10,47)+ga_sb(dst,11,122)+ga_sb(dst,12,101)+ga_sb(dst,13,114)+ga_sb(dst,14,111)+ga_sb(dst,15,56)+ga_sb(dst,16,0) in _a&0) :
  (let _a=ga_sb(dst,0,47)+ga_sb(dst,1,100)+ga_sb(dst,2,101)+ga_sb(dst,3,118)+ga_sb(dst,4,47)+ga_sb(dst,5,110)+ga_sb(dst,6,117)+ga_sb(dst,7,108)+ga_sb(dst,8,108)+ga_sb(dst,9,0) in _a&0);

effect(mmap)
fn ga_w_dx_f(dst:int, k:int) -> int =
  k == 0 ? (let _a=ga_sb(dst,0,45)+ga_sb(dst,1,45)+ga_sb(dst,2,100)+ga_sb(dst,3,101)+ga_sb(dst,4,116)+ga_sb(dst,5,45)+ga_sb(dst,6,99)+ga_sb(dst,7,111)+ga_sb(dst,8,109)+ga_sb(dst,9,112)+ga_sb(dst,10,105)+ga_sb(dst,11,108)+ga_sb(dst,12,101)+ga_sb(dst,13,0) in _a&0) :
  k == 1 ? (let _a=ga_sb(dst,0,45)+ga_sb(dst,1,45)+ga_sb(dst,2,99)+ga_sb(dst,3,108)+ga_sb(dst,4,105)+ga_sb(dst,5,0) in _a&0) :
  k == 2 ? (let _a=ga_sb(dst,0,45)+ga_sb(dst,1,45)+ga_sb(dst,2,114)+ga_sb(dst,3,101)+ga_sb(dst,4,103)+ga_sb(dst,5,105)+ga_sb(dst,6,111)+ga_sb(dst,7,110)+ga_sb(dst,8,115)+ga_sb(dst,9,0) in _a&0) :
  k == 3 ? (let _a=ga_sb(dst,0,45)+ga_sb(dst,1,45)+ga_sb(dst,2,115)+ga_sb(dst,3,99)+ga_sb(dst,4,97)+ga_sb(dst,5,108)+ga_sb(dst,6,97)+ga_sb(dst,7,114)+ga_sb(dst,8,115)+ga_sb(dst,9,0) in _a&0) :
  k == 4 ? (let _a=ga_sb(dst,0,45)+ga_sb(dst,1,45)+ga_sb(dst,2,114)+ga_sb(dst,3,101)+ga_sb(dst,4,103)+ga_sb(dst,5,105)+ga_sb(dst,6,111)+ga_sb(dst,7,110)+ga_sb(dst,8,45)+ga_sb(dst,9,114)+ga_sb(dst,10,101)+ga_sb(dst,11,115)+ga_sb(dst,12,117)+ga_sb(dst,13,108)+ga_sb(dst,14,116)+ga_sb(dst,15,0) in _a&0) :
  k == 5 ? (let _a=ga_sb(dst,0,48)+ga_sb(dst,1,0) in _a&0) :
  k == 6 ? (let _a=ga_sb(dst,0,75)+ga_sb(dst,1,73)+ga_sb(dst,2,84)+ga_sb(dst,3,95)+ga_sb(dst,4,70)+ga_sb(dst,5,65)+ga_sb(dst,6,73)+ga_sb(dst,7,76)+ga_sb(dst,8,0) in _a&0) :
  (let _a=ga_sb(dst,0,70)+ga_sb(dst,1,65)+ga_sb(dst,2,73)+ga_sb(dst,3,76)+ga_sb(dst,4,58)+ga_sb(dst,5,0) in _a&0);


effect(mmap, fs_rw, read, write, close, execve, proc, exit_group)
fn ga_dx_build(mem:int, root_ptr:int, src_ptr:int, bin_out:int, src_buf:int) -> int =
  let n = ga_read_file(src_ptr, src_buf, 262144) in
  n < 0 ? (0 - 1) : (
    let cdir = mem + 13000 in
    let stmp = mem + 12400 in
    let _m0 = ga_cat_cstr(mem + 64, cdir, 0, root_ptr) in
    let _w0 = ga_w_dx_p(stmp, 0) in
    let _m1 = ga_cat_cstr(mem + 64, cdir, _m0, stmp + (_w0 & 0)) in
    let _mk1 = sys_mkdirat((0 - 100), cdir, 493) in
    let _w1 = ga_w_dx_p(stmp, 1) in
    let _m2 = ga_cat_cstr(mem + 64, cdir, _m1, stmp + (_w1 & 0)) in
    let _mk2 = sys_mkdirat((0 - 100), cdir, 493) in
    let h = iterate(ga_fnv_step, n, (0 - 3750763034362895579) + ((_mk1 + _mk2) & 0), src_buf) in
    let is_cli = ga_is_cli_buf(mem + 9000, src_buf) in
    let _sc = ga_put_u64_le(mem, 12900, is_cli) in
    let p1 = ga_cat_cstr(mem + 64, bin_out, 0, cdir) in
    let _sl = ga_sb(bin_out, p1, 47) in
    let p2 = ga_put_hex64(bin_out, p1 + 1 + (_sl & 0), h) in
    let _we = is_cli == 1 ? ga_w_dx_p(stmp, 3) : ga_w_dx_p(stmp, 4) in
    let p3 = ga_cat_cstr(mem + 64, bin_out, p2, stmp + (_we & 0)) in
    ga_file_exists(bin_out + ((p3 + _sc) & 0)) == 1 ? 1 : (
      let seed = mem + 14000 in
      let _s0 = ga_cat_cstr(mem + 64, seed, 0, root_ptr) in
      let _ws = ga_w_dx_p(stmp, 2) in
      let _s1 = ga_cat_cstr(mem + 64, seed, _s0, stmp + (_ws & 0)) in
      let av = mem + 14512 in
      let f0 = mem + 14600 in
      let f1 = mem + 14632 in
      let f2 = mem + 14664 in
      let f3 = mem + 14696 in
      let f4 = mem + 14728 in
      let f5 = mem + 14760 in
      let _wf = ga_w_dx_f(f0, 0) + ga_w_dx_f(f1, 1) + ga_w_dx_f(f2, 2) + ga_w_dx_f(f3, 3) + ga_w_dx_f(f4, 4) + ga_w_dx_f(f5, 5) in
      let s_r = mem + 14800 in
      let s_sc = mem + 14832 in
      let ok_abi = is_cli == 1 ? 1 : (
        let ab = ga_abi_infer_vals(mem + 9000, mem + 12000, mem + 12128, src_buf, n) in
        ab < 0 ? 0 : (
          let r = ab & 255 in
          let sc = (ab >> 8) & 255 in
          let rr = (ab >> 16) & 1 in
          let nr = ga_append_dec(mem + 12300, s_r, 0, r) in
          let _zr = ga_sb(s_r, nr, 0) in
          let ns = ga_append_dec(mem + 12300, s_sc, 0, sc) in
          let _zs = ga_sb(s_sc, ns, 0) in
          (1 + rr) + ((_zr + _zs) & 0)
        )
      ) in
      ok_abi == 0 ? (0 - 1 + ((_s1 + _wf) & 0)) : (
        let _av =
          is_cli == 1 ? (
            ga_put_u64_le(av, 0, seed) + ga_put_u64_le(av, 8, f0) +
            ga_put_u64_le(av, 16, src_ptr) + ga_put_u64_le(av, 24, bin_out) +
            ga_put_u64_le(av, 32, f1) + ga_put_u64_le(av, 40, f2) +
            ga_put_u64_le(av, 48, f5) + ga_put_u64_le(av, 56, f3) +
            ga_put_u64_le(av, 64, f5) + ga_put_u64_le(av, 72, 0)
          ) : (
            ga_put_u64_le(av, 0, seed) + ga_put_u64_le(av, 8, f0) +
            ga_put_u64_le(av, 16, src_ptr) + ga_put_u64_le(av, 24, bin_out) +
            ga_put_u64_le(av, 32, f2) + ga_put_u64_le(av, 40, s_r) +
            ga_put_u64_le(av, 48, f3) + ga_put_u64_le(av, 56, s_sc) +
            ga_put_u64_le(av, 64, ok_abi == 2 ? f4 : 0) + ga_put_u64_le(av, 72, 0)
          ) in
        let pid = sys_fork() in
        pid == 0 ? (
          let _wn = ga_w_dx_p(stmp, 6) in
          let dn = sys_openat((0 - 100), stmp + (_wn & 0), 1, 0) in
          let _d1 = dn >= 0 ? (sys_dup2(dn, 1) + sys_close(dn)) : 0 in
          let _ex = sys_execve(seed, av + ((_av + _d1) & 0), 0) in
          sys_exit(127 + (_ex & 0))
        ) : (
          let ws = mem + 15000 in
          let _w = sys_wait4(pid, ws, 0, 0) in
          let st = ga_get_u64_le(ws, 0) & 4294967295 in
          let rc = (st >> 8) & 255 in
          ((st & 127) == 0 && rc == 0) ? (
            let _cm = sys_chmod(bin_out, 493) in
            0 + ((_w + _cm) & 0)
          ) : (
            let _rm = sys_unlinkat((0 - 100), bin_out, 0) in
            (0 - 1) + ((_w + _rm) & 0)
          )
        )
      )
    )
  );

effect(mmap, fs_rw, read, write, close, execve, proc, exit_group)
fn ga_dx_run_one(mem:int, root_ptr:int, bin_path:int, is_cli:int) -> int =
  let zpath = mem + 15100 in
  let stmp = mem + 12400 in
  let _z0 = ga_cat_cstr(mem + 64, zpath, 0, root_ptr) in
  let _wz = ga_w_dx_p(stmp, 5) in
  let _z1 = ga_cat_cstr(mem + 64, zpath, _z0, stmp + (_wz & 0)) in
  let _ez = ga_ensure_zero8(zpath + (_z1 & 0), mem + 15400) in
  let opipe = mem + 15424 in
  let _pp = sys_pipe2(opipe + (_ez & 0), 0) in
  let rfd = ga_get_u64_le(opipe, 0) & 4294967295 in
  let wfd = (ga_get_u64_le(opipe, 0) >> 32) & 4294967295 in
  let av = mem + 15440 in
  let _av = ga_put_u64_le(av, 0, bin_path) + ga_put_u64_le(av, 8, 0) in
  let pid = sys_fork() in
  pid == 0 ? (
    let _cr = sys_close(rfd) in
    let _d1 = sys_dup2(wfd, 1) in
    let _cw = sys_close(wfd + ((_cr + _d1) & 0)) in
    let _in = is_cli == 0 ? (
      let ifd = sys_openat((0 - 100), zpath, 0, 0) in
      ifd >= 0 ? (sys_dup2(ifd, 0) + sys_close(ifd)) : 0
    ) : 0 in
    let _ex = sys_execve(bin_path, av + ((_av + _cw + _in) & 0), 0) in
    sys_exit(127 + (_ex & 0))
  ) : (
    let _cw = sys_close(wfd) in
    let obuf = mem + 15500 in
    let _obz = ga_put_u64_le(obuf, 0, 0) in
    let rn = sys_read(rfd, obuf + ((_cw + _obz) & 0), 511) in
    let _rz = rn >= 0 ? ga_sb(obuf, rn, 0) : ga_sb(obuf, 0, 0) in
    let _cr = sys_close(rfd) in
    let ws = mem + 15000 in
    let _w = sys_wait4(pid, ws, 0, 0) in
    let st = ga_get_u64_le(ws, 0) & 4294967295 in
    let rc = (st >> 8) & 255 in
    ((st & 127) != 0 || rc != 0) ? (rc == 0 ? 1 : rc) : (
      is_cli == 1 ? (
        let _wk1 = ga_w_dx_f(stmp, 6) in
        ga_contains(mem + 9000, obuf, stmp + (_wk1 & 0)) == 1 ? 1 : (
          let _wk2 = ga_w_dx_f(stmp, 7) in
          ga_contains(mem + 9000, obuf, stmp + (_wk2 & 0)) == 1 ? 1 : 0
        )
      ) : (
        (rn >= 8 && ga_get_u64_le(obuf, 0) == 0) ? 0 : (1 + ((_rz + _cr + _w) & 0))
      )
    )
  );

effect(mmap, fs_rw, read, write, close, execve, proc, exit_group)
fn ga_do_dx_run(mem:int, argc:int, base:int, root_ptr:int) -> int =
  argc <= base ? (
    let _w = sys_write(2, "Usage: gs run <file.gs> [args...]\n", 34) in
    sys_exit(2 + (_w & 0))
  ) : (
    let src_ptr = cli_argv_ptr(base) in
    let src_buf = sys_mmap_rw(262144) in
    let bin_out = mem + 13512 in
    let br = ga_dx_build(mem, root_ptr, src_ptr, bin_out, src_buf) in
    br < 0 ? sys_exit(1) : (
      let is_cli = ga_get_u64_le(mem, 12900) in
      let av = mem + 15440 in
      let _av = ga_put_u64_le(av, 0, bin_out) + ga_put_u64_le(av, 8, argc > base + 1 ? cli_argv_ptr(base + 1) : 0) + ga_put_u64_le(av, 16, 0) in
      let stmp = mem + 12400 in
      let _in = (is_cli == 0 && argc <= base + 1) ? (
        let zpath = mem + 15100 in
        let _z0 = ga_cat_cstr(mem + 64, zpath, 0, root_ptr) in
        let _wz = ga_w_dx_p(stmp, 5) in
        let _z1 = ga_cat_cstr(mem + 64, zpath, _z0, stmp + (_wz & 0)) in
        let _ez = ga_ensure_zero8(zpath + (_z1 & 0), mem + 15400) in
        let ifd = sys_openat((0 - 100), zpath + (_ez & 0), 0, 0) in
        let _wn = ga_w_dx_p(stmp, 6) in
        let dn = sys_openat((0 - 100), stmp + (_wn & 0), 1, 0) in
        (ifd >= 0 ? (sys_dup2(ifd, 0) + sys_close(ifd)) : 0) + (dn >= 0 ? (sys_dup2(dn, 1) + sys_close(dn)) : 0)
      ) : 0 in
      let _ex = sys_execve(bin_out, av + ((_av + _in) & 0), 0) in
      sys_exit(127 + (_ex & 0))
    )
  );

effect(mmap, fs_rw, read, write, close, execve, proc, exit_group)
fn ga_do_dx_test(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let json = (argc > base && ga_is_json(cli_argv_ptr(base)) == 1) ? 1 : ((argc > base + 1 && ga_is_json(cli_argv_ptr(base + 1)) == 1) ? 1 : 0) in
  let src_idx = (argc > base && (ga_is_json(cli_argv_ptr(base)) == 1 || ga_is_tap(cli_argv_ptr(base)) == 1)) ? (base + 1) : base in
  argc <= src_idx ? (
    let _w = sys_write(2, "ERR: missing test target\n", 25) in
    sys_exit(2 + (_w & 0))
  ) : (
    let src_ptr = cli_argv_ptr(src_idx) in
    let src_buf = sys_mmap_rw(262144) in
    let bin_out = mem + 13512 in
    let br = ga_dx_build(mem, root_ptr, src_ptr, bin_out, src_buf) in
    let sn = ga_strlen(mem + 64, src_ptr) in
    let out = mem + 12256 in
    br < 0 ? (
      json == 1 ? (
        let _w = sys_write(1, "{\"status\":\"FAIL\",\"total\":1,\"pass\":0,\"fail\":1,\"results\":[{\"file\":\"", 65) +
                 sys_write(1, src_ptr, sn) + sys_write(1, "\",\"status\":\"FAIL\",\"rc\":-1,\"cache_hit\":0}]}\n", 43) in
        sys_exit(1 + (_w & 0))
      ) : (
        let _w = sys_write(1, "not ok 1 - ", 11) + sys_write(1, src_ptr, sn) +
                 sys_write(1, " (build_fail)\n1..1\n# pass=0 fail=1 total=1\n", 43) in
        sys_exit(1 + (_w & 0))
      )
    ) : (
      let hit = br == 1 ? 1 : 0 in
      let is_cli = ga_get_u64_le(mem, 12900) in
      let rc = ga_dx_run_one(mem, root_ptr, bin_out, is_cli) in
      let nr = ga_append_dec(mem + 12300, out, 0, rc) in
      rc == 0 ? (
        json == 1 ? (
          let _w = sys_write(1, "{\"status\":\"PASS\",\"total\":1,\"pass\":1,\"fail\":0,\"results\":[{\"file\":\"", 65) +
                   sys_write(1, src_ptr, sn) + sys_write(1, "\",\"status\":\"PASS\",\"rc\":0,\"cache_hit\":", 37) +
                   (hit == 1 ? sys_write(1, "1", 1) : sys_write(1, "0", 1)) + sys_write(1, "}]}\n", 4) in
          sys_exit(0 + (_w & 0))
        ) : (
          let _w = sys_write(1, "ok 1 - ", 7) + sys_write(1, src_ptr, sn) + sys_write(1, " (cache_hit=", 12) +
                   (hit == 1 ? sys_write(1, "1", 1) : sys_write(1, "0", 1)) + sys_write(1, ")\n1..1\n# pass=1 fail=0 total=1\n", 31) in
          sys_exit(0 + (_w & 0))
        )
      ) : (
        json == 1 ? (
          let _w = sys_write(1, "{\"status\":\"FAIL\",\"total\":1,\"pass\":0,\"fail\":1,\"results\":[{\"file\":\"", 65) +
                   sys_write(1, src_ptr, sn) + sys_write(1, "\",\"status\":\"FAIL\",\"rc\":", 23) +
                   sys_write(1, out, nr) + sys_write(1, ",\"cache_hit\":", 13) +
                   (hit == 1 ? sys_write(1, "1", 1) : sys_write(1, "0", 1)) + sys_write(1, "}]}\n", 4) in
          sys_exit(1 + (_w & 0))
        ) : (
          let _w = sys_write(1, "not ok 1 - ", 11) + sys_write(1, src_ptr, sn) + sys_write(1, " (rc=", 5) +
                   sys_write(1, out, nr) + sys_write(1, " cache_hit=", 11) +
                   (hit == 1 ? sys_write(1, "1", 1) : sys_write(1, "0", 1)) + sys_write(1, ")\n1..1\n# pass=0 fail=1 total=1\n", 31) in
          sys_exit(1 + (_w & 0))
        )
      )
    )
  );

fn ga_is_opt_guard(p:int) -> int =
  (ga_ub(p,0)==111 && ga_ub(p,1)==112 && ga_ub(p,2)==116 && ga_ub(p,3)==45 &&
   ga_ub(p,4)==103 && ga_ub(p,5)==117 && ga_ub(p,6)==97 && ga_ub(p,7)==114 &&
   ga_ub(p,8)==100 && ga_ub(p,9)==0) ? 1 : 0;

fn ga_opt_guard_step(bad:int, i:int, base:int) -> int =
  bad >= 0 ? bad : (ga_ub(cli_argv_ptr(base + i), 0) == 45 ? i : bad);

effect(mmap, write, exit_group)
fn ga_do_opt_guard(mem:int, argc:int, base:int) -> int =
  argc <= base ? sys_exit(0) : (
    let name = cli_argv_ptr(base) in
    let cnt = argc - base - 1 in
    let bad = iterate(ga_opt_guard_step, cnt, (0 - 1), base + 1) in
    bad < 0 ? sys_exit(0) : (
      let a = cli_argv_ptr(base + 1 + bad) in
      let nm = ga_strlen(mem + 64, name) in
      let an = ga_strlen(mem + 64, a) in
      let _w = sys_write(2, "ERR: unknown ", 13) + sys_write(2, name, nm) + sys_write(2, " option '", 9) + sys_write(2, a, an) + sys_write(2, "'\n", 2) in
      sys_exit(2 + (_w & 0))
    )
  );


fn ga_is_dispatch(p:int) -> int = ((ga_ub(p,0)==100 && ga_ub(p,1)==105 && ga_ub(p,2)==115 && ga_ub(p,3)==112 && ga_ub(p,4)==97 && ga_ub(p,5)==116 && ga_ub(p,6)==99 && ga_ub(p,7)==104 && ga_ub(p,8)==0)) ? 1 : 0;
fn ga_is_help_cmd(p:int) -> int = ((ga_ub(p,0)==104 && ga_ub(p,1)==101 && ga_ub(p,2)==108 && ga_ub(p,3)==112 && ga_ub(p,4)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==104 && ga_ub(p,2)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==104 && ga_ub(p,3)==101 && ga_ub(p,4)==108 && ga_ub(p,5)==112 && ga_ub(p,6)==0)) ? 1 : 0;
fn ga_is_gs_no_root(p:int) -> int = ((ga_ub(p,0)==115 && ga_ub(p,1)==116 && ga_ub(p,2)==97 && ga_ub(p,3)==116 && ga_ub(p,4)==117 && ga_ub(p,5)==115 && ga_ub(p,6)==0) || (ga_ub(p,0)==110 && ga_ub(p,1)==101 && ga_ub(p,2)==119 && ga_ub(p,3)==0)) ? 1 : 0;
fn ga_is_doctor_cmd(p:int) -> int = ((ga_ub(p,0)==100 && ga_ub(p,1)==111 && ga_ub(p,2)==99 && ga_ub(p,3)==116 && ga_ub(p,4)==111 && ga_ub(p,5)==114 && ga_ub(p,6)==0)) ? 1 : 0;
fn ga_is_doctor_ok(p:int) -> int = ((ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==102 && ga_ub(p,3)==97 && ga_ub(p,4)==115 && ga_ub(p,5)==116 && ga_ub(p,6)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==106 && ga_ub(p,3)==115 && ga_ub(p,4)==111 && ga_ub(p,5)==110 && ga_ub(p,6)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==118 && ga_ub(p,3)==101 && ga_ub(p,4)==114 && ga_ub(p,5)==105 && ga_ub(p,6)==102 && ga_ub(p,7)==121 && ga_ub(p,8)==45 && ga_ub(p,9)==114 && ga_ub(p,10)==117 && ga_ub(p,11)==110 && ga_ub(p,12)==116 && ga_ub(p,13)==105 && ga_ub(p,14)==109 && ga_ub(p,15)==101 && ga_ub(p,16)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==118 && ga_ub(p,3)==101 && ga_ub(p,4)==114 && ga_ub(p,5)==98 && ga_ub(p,6)==111 && ga_ub(p,7)==115 && ga_ub(p,8)==101 && ga_ub(p,9)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==113 && ga_ub(p,3)==117 && ga_ub(p,4)==105 && ga_ub(p,5)==101 && ga_ub(p,6)==116 && ga_ub(p,7)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==115 && ga_ub(p,3)==116 && ga_ub(p,4)==114 && ga_ub(p,5)==105 && ga_ub(p,6)==99 && ga_ub(p,7)==116 && ga_ub(p,8)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==102 && ga_ub(p,3)==117 && ga_ub(p,4)==108 && ga_ub(p,5)==108 && ga_ub(p,6)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==97 && ga_ub(p,3)==108 && ga_ub(p,4)==108 && ga_ub(p,5)==0)) ? 1 : 0;
fn ga_is_gs_root_a(p:int) -> int = ((ga_ub(p,0)==99 && ga_ub(p,1)==111 && ga_ub(p,2)==109 && ga_ub(p,3)==112 && ga_ub(p,4)==105 && ga_ub(p,5)==108 && ga_ub(p,6)==101 && ga_ub(p,7)==0) || (ga_ub(p,0)==109 && ga_ub(p,1)==99 && ga_ub(p,2)==112 && ga_ub(p,3)==0) || (ga_ub(p,0)==111 && ga_ub(p,1)==51 && ga_ub(p,2)==50 && ga_ub(p,3)==0) || (ga_ub(p,0)==98 && ga_ub(p,1)==117 && ga_ub(p,2)==105 && ga_ub(p,3)==108 && ga_ub(p,4)==100 && ga_ub(p,5)==0)) ? 1 : 0;
fn ga_is_gs_root_b(p:int) -> int = ((ga_ub(p,0)==118 && ga_ub(p,1)==101 && ga_ub(p,2)==114 && ga_ub(p,3)==105 && ga_ub(p,4)==102 && ga_ub(p,5)==121 && ga_ub(p,6)==0) || (ga_ub(p,0)==99 && ga_ub(p,1)==105 && ga_ub(p,2)==45 && ga_ub(p,3)==103 && ga_ub(p,4)==114 && ga_ub(p,5)==97 && ga_ub(p,6)==112 && ga_ub(p,7)==104 && ga_ub(p,8)==0) || (ga_ub(p,0)==112 && ga_ub(p,1)==114 && ga_ub(p,2)==111 && ga_ub(p,3)==111 && ga_ub(p,4)==102 && ga_ub(p,5)==45 && ga_ub(p,6)==115 && ga_ub(p,7)==117 && ga_ub(p,8)==109 && ga_ub(p,9)==109 && ga_ub(p,10)==97 && ga_ub(p,11)==114 && ga_ub(p,12)==121 && ga_ub(p,13)==0) || (ga_ub(p,0)==111 && ga_ub(p,1)==102 && ga_ub(p,2)==102 && ga_ub(p,3)==105 && ga_ub(p,4)==99 && ga_ub(p,5)==101 && ga_ub(p,6)==45 && ga_ub(p,7)==109 && ga_ub(p,8)==97 && ga_ub(p,9)==116 && ga_ub(p,10)==104 && ga_ub(p,11)==45 && ga_ub(p,12)==103 && ga_ub(p,13)==97 && ga_ub(p,14)==116 && ga_ub(p,15)==101 && ga_ub(p,16)==0)) ? 1 : 0;
fn ga_is_apps_cmd(p:int) -> int = ((ga_ub(p,0)==97 && ga_ub(p,1)==112 && ga_ub(p,2)==112 && ga_ub(p,3)==115 && ga_ub(p,4)==0)) ? 1 : 0;
fn ga_is_pins_cmd(p:int) -> int = ((ga_ub(p,0)==112 && ga_ub(p,1)==105 && ga_ub(p,2)==110 && ga_ub(p,3)==115 && ga_ub(p,4)==45 && ga_ub(p,5)==108 && ga_ub(p,6)==105 && ga_ub(p,7)==115 && ga_ub(p,8)==116 && ga_ub(p,9)==0) || (ga_ub(p,0)==112 && ga_ub(p,1)==105 && ga_ub(p,2)==110 && ga_ub(p,3)==115 && ga_ub(p,4)==45 && ga_ub(p,5)==112 && ga_ub(p,6)==114 && ga_ub(p,7)==117 && ga_ub(p,8)==110 && ga_ub(p,9)==101 && ga_ub(p,10)==0)) ? 1 : 0;
fn ga_is_seed_a(p:int) -> int = ((ga_ub(p,0)==97 && ga_ub(p,1)==99 && ga_ub(p,2)==116 && ga_ub(p,3)==105 && ga_ub(p,4)==118 && ga_ub(p,5)==97 && ga_ub(p,6)==116 && ga_ub(p,7)==101 && ga_ub(p,8)==0) || (ga_ub(p,0)==114 && ga_ub(p,1)==111 && ga_ub(p,2)==108 && ga_ub(p,3)==108 && ga_ub(p,4)==98 && ga_ub(p,5)==97 && ga_ub(p,6)==99 && ga_ub(p,7)==107 && ga_ub(p,8)==0) || (ga_ub(p,0)==118 && ga_ub(p,1)==101 && ga_ub(p,2)==114 && ga_ub(p,3)==105 && ga_ub(p,4)==102 && ga_ub(p,5)==121 && ga_ub(p,6)==45 && ga_ub(p,7)==114 && ga_ub(p,8)==101 && ga_ub(p,9)==99 && ga_ub(p,10)==101 && ga_ub(p,11)==105 && ga_ub(p,12)==112 && ga_ub(p,13)==116 && ga_ub(p,14)==115 && ga_ub(p,15)==0) || (ga_ub(p,0)==99 && ga_ub(p,1)==97 && ga_ub(p,2)==99 && ga_ub(p,3)==104 && ga_ub(p,4)==101 && ga_ub(p,5)==45 && ga_ub(p,6)==115 && ga_ub(p,7)==116 && ga_ub(p,8)==97 && ga_ub(p,9)==116 && ga_ub(p,10)==115 && ga_ub(p,11)==0)) ? 1 : 0;
fn ga_is_seed_b(p:int) -> int = ((ga_ub(p,0)==115 && ga_ub(p,1)==117 && ga_ub(p,2)==112 && ga_ub(p,3)==112 && ga_ub(p,4)==108 && ga_ub(p,5)==121 && ga_ub(p,6)==45 && ga_ub(p,7)==99 && ga_ub(p,8)==104 && ga_ub(p,9)==97 && ga_ub(p,10)==105 && ga_ub(p,11)==110 && ga_ub(p,12)==45 && ga_ub(p,13)==118 && ga_ub(p,14)==101 && ga_ub(p,15)==114 && ga_ub(p,16)==105 && ga_ub(p,17)==102 && ga_ub(p,18)==121 && ga_ub(p,19)==0) || (ga_ub(p,0)==114 && ga_ub(p,1)==101 && ga_ub(p,2)==99 && ga_ub(p,3)==101 && ga_ub(p,4)==105 && ga_ub(p,5)==112 && ga_ub(p,6)==116 && ga_ub(p,7)==115 && ga_ub(p,8)==45 && ga_ub(p,9)==118 && ga_ub(p,10)==101 && ga_ub(p,11)==114 && ga_ub(p,12)==105 && ga_ub(p,13)==102 && ga_ub(p,14)==121 && ga_ub(p,15)==45 && ga_ub(p,16)==97 && ga_ub(p,17)==108 && ga_ub(p,18)==108 && ga_ub(p,19)==0) || (ga_ub(p,0)==99 && ga_ub(p,1)==97 && ga_ub(p,2)==99 && ga_ub(p,3)==104 && ga_ub(p,4)==101 && ga_ub(p,5)==45 && ga_ub(p,6)==103 && ga_ub(p,7)==99 && ga_ub(p,8)==0)) ? 1 : 0;

effect(mmap)
fn ga_copy_av_step(acc:int, i:int, ctx:int) -> int =
  let av = ga_get_u64_le(ctx, 0) in
  let out_off = ga_get_u64_le(ctx, 8) in
  let src_base = ga_get_u64_le(ctx, 16) in
  let _w = ga_put_u64_le(av, (out_off + i) * 8, cli_argv_ptr(src_base + i)) in
  acc + 1 + (_w & 0);

effect(mmap, net_tcp, fs_rw, proc, read, write, close, fstat, mkdirat, pipe2, fork, dup2, execve, wait4, exit_group)
fn ga_exec_gs(mem:int, root_ptr:int, cmd:int, argc:int, base:int, with_root:int) -> int =
  let gmem = sys_mmap_rw(131072) in
  let _mg = ga_put_u64_le(gmem, 129016, 1345733441) in
  let av = gmem + 129024 in
  let p0 = gmem + 129600 in
  let _p0 = ga_sb(p0, 0, 103) + ga_sb(p0, 1, 115) + ga_sb(p0, 2, 0) in
  let _a0 = ga_put_u64_le(av, 0, p0 + (_p0 & 0)) in
  let _a1 = ga_put_u64_le(av, 8, cmd) in
  let rf = gmem + 129616 in
  let _rfw = ga_sb(rf,0,45) + ga_sb(rf,1,45) + ga_sb(rf,2,114) + ga_sb(rf,3,111) + ga_sb(rf,4,111) + ga_sb(rf,5,116) + ga_sb(rf,6,0) in
  let out_off = with_root == 1 ? (
    let _ar = ga_put_u64_le(av, 16, rf + (_rfw & 0)) + ga_put_u64_le(av, 24, root_ptr) in
    4 + (_ar & 0)
  ) : 2 in
  let cnt = argc > base ? (argc - base) : 0 in
  let cap = cnt > 58 ? 58 : cnt in
  let ctx = mem + 12500 in
  let _pc = ga_put_u64_le(ctx, 0, av) + ga_put_u64_le(ctx, 8, out_off) + ga_put_u64_le(ctx, 16, base) in
  let _cp = iterate(ga_copy_av_step, cap, 0 + ((_mg + _a0 + _a1 + _pc) & 0), ctx) in
  let _az = ga_put_u64_le(av, (out_off + cap) * 8, 0) in
  gm_entry_main(gmem + ((_cp + _az) & 0), out_off + cap);

effect(mmap, fs_rw, write, execve, exit_group)
fn ga_exec_seed(mem:int, root_ptr:int, cmd:int, argc:int, base:int, is_apps:int) -> int =
  let bin = mem + 13000 in
  let p1 = ga_cat_cstr(mem + 64, bin, 0, root_ptr) in
  let suf = mem + 12400 in
  let _sw = ga_sb(suf,0,47) + ga_sb(suf,1,98) + ga_sb(suf,2,111) + ga_sb(suf,3,111) + ga_sb(suf,4,116) + ga_sb(suf,5,115) + ga_sb(suf,6,116) + ga_sb(suf,7,114) + ga_sb(suf,8,97) + ga_sb(suf,9,112) + ga_sb(suf,10,47) + ga_sb(suf,11,103) + ga_sb(suf,12,115) + ga_sb(suf,13,45) + ga_sb(suf,14,115) + ga_sb(suf,15,101) + ga_sb(suf,16,101) + ga_sb(suf,17,100) + ga_sb(suf,18,46) + ga_sb(suf,19,120) + ga_sb(suf,20,56) + ga_sb(suf,21,54) + ga_sb(suf,22,95) + ga_sb(suf,23,54) + ga_sb(suf,24,52) + ga_sb(suf,25,46) + ga_sb(suf,26,101) + ga_sb(suf,27,108) + ga_sb(suf,28,102) + ga_sb(suf,29,0) in
  let _p2 = ga_cat_cstr(mem + 64, bin, p1, suf + (_sw & 0)) in
  ga_file_exists(bin + (_p2 & 0)) == 0 ? sys_exit(1) : (
    let av = mem + 14000 in
    let _a0 = ga_put_u64_le(av, 0, bin) in
    let sc = mem + 12464 in
    let _scw = ga_sb(sc,0,115) + ga_sb(sc,1,117) + ga_sb(sc,2,112) + ga_sb(sc,3,112) + ga_sb(sc,4,108) + ga_sb(sc,5,121) + ga_sb(sc,6,45) + ga_sb(sc,7,99) + ga_sb(sc,8,104) + ga_sb(sc,9,97) + ga_sb(sc,10,105) + ga_sb(sc,11,110) + ga_sb(sc,12,45) + ga_sb(sc,13,118) + ga_sb(sc,14,101) + ga_sb(sc,15,114) + ga_sb(sc,16,105) + ga_sb(sc,17,102) + ga_sb(sc,18,121) + ga_sb(sc,19,0) in
    let _ex = is_apps == 1 ? (
      let _a1 = ga_put_u64_le(av, 8, sc + (_scw & 0)) + ga_put_u64_le(av, 16, root_ptr) + ga_put_u64_le(av, 24, 0) in
      sys_execve(bin, av + ((_a0 + _a1) & 0), 0)
    ) : (
      let _a1 = ga_put_u64_le(av, 8, cmd) in
      let cnt = argc > base ? (argc - base) : 0 in
      let cap = cnt > 60 ? 60 : cnt in
      let ctx = mem + 12500 in
      let _pc = ga_put_u64_le(ctx, 0, av) + ga_put_u64_le(ctx, 8, 2) + ga_put_u64_le(ctx, 16, base) in
      let _cp = iterate(ga_copy_av_step, cap, 0 + (_pc & 0), ctx) in
      let _az = ga_put_u64_le(av, (2 + cap) * 8, 0) in
      sys_execve(bin, av + ((_a0 + _a1 + _cp + _az) & 0), 0)
    ) in
    sys_exit(127 + (_ex & 0))
  );


// === Phase 5J: full POSIX/git-pipe/multi-file/smoke/leaf native dispatch ===
effect(mmap)
fn ga_is_help_skip(p:int) -> int = ((ga_ub(p,0)==0) || (ga_ub(p,0)==104 && ga_ub(p,1)==101 && ga_ub(p,2)==108 && ga_ub(p,3)==112 && ga_ub(p,4)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==104 && ga_ub(p,3)==101 && ga_ub(p,4)==108 && ga_ub(p,5)==112 && ga_ub(p,6)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==104 && ga_ub(p,2)==0) || (ga_ub(p,0)==114 && ga_ub(p,1)==117 && ga_ub(p,2)==110 && ga_ub(p,3)==0) || (ga_ub(p,0)==110 && ga_ub(p,1)==101 && ga_ub(p,2)==119 && ga_ub(p,3)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_ci_stats(p:int) -> int = ((ga_ub(p,0)==99 && ga_ub(p,1)==105 && ga_ub(p,2)==45 && ga_ub(p,3)==115 && ga_ub(p,4)==116 && ga_ub(p,5)==97 && ga_ub(p,6)==116 && ga_ub(p,7)==115 && ga_ub(p,8)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_canon_sub_check(p:int) -> int = ((ga_ub(p,0)==99 && ga_ub(p,1)==104 && ga_ub(p,2)==101 && ga_ub(p,3)==99 && ga_ub(p,4)==107 && ga_ub(p,5)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_replay_cmd(p:int) -> int = ((ga_ub(p,0)==114 && ga_ub(p,1)==101 && ga_ub(p,2)==112 && ga_ub(p,3)==108 && ga_ub(p,4)==97 && ga_ub(p,5)==121 && ga_ub(p,6)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_selftest_flag(p:int) -> int = ((ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==115 && ga_ub(p,3)==101 && ga_ub(p,4)==108 && ga_ub(p,5)==102 && ga_ub(p,6)==116 && ga_ub(p,7)==101 && ga_ub(p,8)==115 && ga_ub(p,9)==116 && ga_ub(p,10)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_run_cmd(p:int) -> int = ((ga_ub(p,0)==114 && ga_ub(p,1)==117 && ga_ub(p,2)==110 && ga_ub(p,3)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_dx_smoke_cmd(p:int) -> int = ((ga_ub(p,0)==100 && ga_ub(p,1)==120 && ga_ub(p,2)==45 && ga_ub(p,3)==115 && ga_ub(p,4)==109 && ga_ub(p,5)==111 && ga_ub(p,6)==107 && ga_ub(p,7)==101 && ga_ub(p,8)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_run_sb_cmd(p:int) -> int = ((ga_ub(p,0)==114 && ga_ub(p,1)==117 && ga_ub(p,2)==110 && ga_ub(p,3)==45 && ga_ub(p,4)==115 && ga_ub(p,5)==97 && ga_ub(p,6)==110 && ga_ub(p,7)==100 && ga_ub(p,8)==98 && ga_ub(p,9)==111 && ga_ub(p,10)==120 && ga_ub(p,11)==101 && ga_ub(p,12)==100 && ga_ub(p,13)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_handoff_cmd(p:int) -> int = ((ga_ub(p,0)==104 && ga_ub(p,1)==97 && ga_ub(p,2)==110 && ga_ub(p,3)==100 && ga_ub(p,4)==111 && ga_ub(p,5)==102 && ga_ub(p,6)==102 && ga_ub(p,7)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_evolve_cmd(p:int) -> int = ((ga_ub(p,0)==101 && ga_ub(p,1)==118 && ga_ub(p,2)==111 && ga_ub(p,3)==108 && ga_ub(p,4)==118 && ga_ub(p,5)==101 && ga_ub(p,6)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_evolve_apply_cmd(p:int) -> int = ((ga_ub(p,0)==101 && ga_ub(p,1)==118 && ga_ub(p,2)==111 && ga_ub(p,3)==108 && ga_ub(p,4)==118 && ga_ub(p,5)==101 && ga_ub(p,6)==45 && ga_ub(p,7)==97 && ga_ub(p,8)==112 && ga_ub(p,9)==112 && ga_ub(p,10)==108 && ga_ub(p,11)==121 && ga_ub(p,12)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_apply_flag(p:int) -> int = ((ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==97 && ga_ub(p,3)==112 && ga_ub(p,4)==112 && ga_ub(p,5)==108 && ga_ub(p,6)==121 && ga_ub(p,7)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_impact_cmd(p:int) -> int = ((ga_ub(p,0)==105 && ga_ub(p,1)==109 && ga_ub(p,2)==112 && ga_ub(p,3)==97 && ga_ub(p,4)==99 && ga_ub(p,5)==116 && ga_ub(p,6)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_graph_cmd(p:int) -> int = ((ga_ub(p,0)==103 && ga_ub(p,1)==114 && ga_ub(p,2)==97 && ga_ub(p,3)==112 && ga_ub(p,4)==104 && ga_ub(p,5)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_impact_ok_opt(p:int) -> int = ((ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==115 && ga_ub(p,3)==101 && ga_ub(p,4)==109 && ga_ub(p,5)==97 && ga_ub(p,6)==110 && ga_ub(p,7)==116 && ga_ub(p,8)==105 && ga_ub(p,9)==99 && ga_ub(p,10)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==106 && ga_ub(p,3)==115 && ga_ub(p,4)==111 && ga_ub(p,5)==110 && ga_ub(p,6)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==99 && ga_ub(p,3)==111 && ga_ub(p,4)==114 && ga_ub(p,5)==112 && ga_ub(p,6)==117 && ga_ub(p,7)==115 && ga_ub(p,8)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==115 && ga_ub(p,3)==116 && ga_ub(p,4)==111 && ga_ub(p,5)==114 && ga_ub(p,6)==101 && ga_ub(p,7)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==108 && ga_ub(p,3)==105 && ga_ub(p,4)==115 && ga_ub(p,5)==116 && ga_ub(p,6)==45 && ga_ub(p,7)==100 && ga_ub(p,8)==111 && ga_ub(p,9)==109 && ga_ub(p,10)==97 && ga_ub(p,11)==105 && ga_ub(p,12)==110 && ga_ub(p,13)==115 && ga_ub(p,14)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==100 && ga_ub(p,3)==114 && ga_ub(p,4)==121 && ga_ub(p,5)==45 && ga_ub(p,6)==114 && ga_ub(p,7)==117 && ga_ub(p,8)==110 && ga_ub(p,9)==0) || (ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==115 && ga_ub(p,3)==101 && ga_ub(p,4)==108 && ga_ub(p,5)==102 && ga_ub(p,6)==116 && ga_ub(p,7)==101 && ga_ub(p,8)==115 && ga_ub(p,9)==116 && ga_ub(p,10)==0) || (ga_ub(p,0)==112 && ga_ub(p,1)==108 && ga_ub(p,2)==97 && ga_ub(p,3)==110 && ga_ub(p,4)==0) || (ga_ub(p,0)==115 && ga_ub(p,1)==99 && ga_ub(p,2)==97 && ga_ub(p,3)==110 && ga_ub(p,4)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_json_flag(p:int) -> int = ((ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==106 && ga_ub(p,3)==115 && ga_ub(p,4)==111 && ga_ub(p,5)==110 && ga_ub(p,6)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_tap_flag(p:int) -> int = ((ga_ub(p,0)==45 && ga_ub(p,1)==45 && ga_ub(p,2)==116 && ga_ub(p,3)==97 && ga_ub(p,4)==112 && ga_ub(p,5)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_unified_a(p:int) -> int = ((ga_ub(p,0)==97 && ga_ub(p,1)==117 && ga_ub(p,2)==100 && ga_ub(p,3)==105 && ga_ub(p,4)==116 && ga_ub(p,5)==45 && ga_ub(p,6)==101 && ga_ub(p,7)==108 && ga_ub(p,8)==102 && ga_ub(p,9)==0) || (ga_ub(p,0)==112 && ga_ub(p,1)==97 && ga_ub(p,2)==115 && ga_ub(p,3)==115 && ga_ub(p,4)==112 && ga_ub(p,5)==111 && ga_ub(p,6)==114 && ga_ub(p,7)==116 && ga_ub(p,8)==45 && ga_ub(p,9)==99 && ga_ub(p,10)==104 && ga_ub(p,11)==101 && ga_ub(p,12)==99 && ga_ub(p,13)==107 && ga_ub(p,14)==0) || (ga_ub(p,0)==99 && ga_ub(p,1)==97 && ga_ub(p,2)==116 && ga_ub(p,3)==97 && ga_ub(p,4)==108 && ga_ub(p,5)==111 && ga_ub(p,6)==103 && ga_ub(p,7)==45 && ga_ub(p,8)==118 && ga_ub(p,9)==101 && ga_ub(p,10)==114 && ga_ub(p,11)==105 && ga_ub(p,12)==102 && ga_ub(p,13)==121 && ga_ub(p,14)==0) || (ga_ub(p,0)==109 && ga_ub(p,1)==97 && ga_ub(p,2)==110 && ga_ub(p,3)==105 && ga_ub(p,4)==102 && ga_ub(p,5)==101 && ga_ub(p,6)==115 && ga_ub(p,7)==116 && ga_ub(p,8)==45 && ga_ub(p,9)==99 && ga_ub(p,10)==104 && ga_ub(p,11)==101 && ga_ub(p,12)==99 && ga_ub(p,13)==107 && ga_ub(p,14)==0) || (ga_ub(p,0)==104 && ga_ub(p,1)==97 && ga_ub(p,2)==115 && ga_ub(p,3)==104 && ga_ub(p,4)==45 && ga_ub(p,5)==102 && ga_ub(p,6)==105 && ga_ub(p,7)==108 && ga_ub(p,8)==101 && ga_ub(p,9)==0) || (ga_ub(p,0)==112 && ga_ub(p,1)==97 && ga_ub(p,2)==115 && ga_ub(p,3)==115 && ga_ub(p,4)==112 && ga_ub(p,5)==111 && ga_ub(p,6)==114 && ga_ub(p,7)==116 && ga_ub(p,8)==45 && ga_ub(p,9)==108 && ga_ub(p,10)==105 && ga_ub(p,11)==115 && ga_ub(p,12)==116 && ga_ub(p,13)==0) || (ga_ub(p,0)==100 && ga_ub(p,1)==105 && ga_ub(p,2)==102 && ga_ub(p,3)==102 && ga_ub(p,4)==45 && ga_ub(p,5)==115 && ga_ub(p,6)==117 && ga_ub(p,7)==109 && ga_ub(p,8)==109 && ga_ub(p,9)==97 && ga_ub(p,10)==114 && ga_ub(p,11)==121 && ga_ub(p,12)==0) || (ga_ub(p,0)==102 && ga_ub(p,1)==105 && ga_ub(p,2)==108 && ga_ub(p,3)==101 && ga_ub(p,4)==45 && ga_ub(p,5)==115 && ga_ub(p,6)==116 && ga_ub(p,7)==97 && ga_ub(p,8)==116 && ga_ub(p,9)==115 && ga_ub(p,10)==0) || (ga_ub(p,0)==104 && ga_ub(p,1)==101 && ga_ub(p,2)==97 && ga_ub(p,3)==100 && ga_ub(p,4)==45 && ga_ub(p,5)==98 && ga_ub(p,6)==121 && ga_ub(p,7)==116 && ga_ub(p,8)==101 && ga_ub(p,9)==115 && ga_ub(p,10)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_unified_b(p:int) -> int = ((ga_ub(p,0)==99 && ga_ub(p,1)==97 && ga_ub(p,2)==116 && ga_ub(p,3)==45 && ga_ub(p,4)==102 && ga_ub(p,5)==105 && ga_ub(p,6)==108 && ga_ub(p,7)==101 && ga_ub(p,8)==0) || (ga_ub(p,0)==102 && ga_ub(p,1)==105 && ga_ub(p,2)==108 && ga_ub(p,3)==101 && ga_ub(p,4)==45 && ga_ub(p,5)==115 && ga_ub(p,6)==105 && ga_ub(p,7)==122 && ga_ub(p,8)==101 && ga_ub(p,9)==0) || (ga_ub(p,0)==98 && ga_ub(p,1)==121 && ga_ub(p,2)==116 && ga_ub(p,3)==101 && ga_ub(p,4)==45 && ga_ub(p,5)==101 && ga_ub(p,6)==113 && ga_ub(p,7)==0) || (ga_ub(p,0)==108 && ga_ub(p,1)==105 && ga_ub(p,2)==110 && ga_ub(p,3)==101 && ga_ub(p,4)==45 && ga_ub(p,5)==99 && ga_ub(p,6)==111 && ga_ub(p,7)==117 && ga_ub(p,8)==110 && ga_ub(p,9)==116 && ga_ub(p,10)==0) || (ga_ub(p,0)==116 && ga_ub(p,1)==97 && ga_ub(p,2)==105 && ga_ub(p,3)==108 && ga_ub(p,4)==45 && ga_ub(p,5)==98 && ga_ub(p,6)==121 && ga_ub(p,7)==116 && ga_ub(p,8)==101 && ga_ub(p,9)==115 && ga_ub(p,10)==0) || (ga_ub(p,0)==119 && ga_ub(p,1)==111 && ga_ub(p,2)==114 && ga_ub(p,3)==100 && ga_ub(p,4)==45 && ga_ub(p,5)==99 && ga_ub(p,6)==111 && ga_ub(p,7)==117 && ga_ub(p,8)==110 && ga_ub(p,9)==116 && ga_ub(p,10)==0) || (ga_ub(p,0)==98 && ga_ub(p,1)==97 && ga_ub(p,2)==115 && ga_ub(p,3)==101 && ga_ub(p,4)==54 && ga_ub(p,5)==52 && ga_ub(p,6)==45 && ga_ub(p,7)==101 && ga_ub(p,8)==110 && ga_ub(p,9)==99 && ga_ub(p,10)==111 && ga_ub(p,11)==100 && ga_ub(p,12)==101 && ga_ub(p,13)==0) || (ga_ub(p,0)==98 && ga_ub(p,1)==97 && ga_ub(p,2)==115 && ga_ub(p,3)==101 && ga_ub(p,4)==54 && ga_ub(p,5)==52 && ga_ub(p,6)==45 && ga_ub(p,7)==100 && ga_ub(p,8)==101 && ga_ub(p,9)==99 && ga_ub(p,10)==111 && ga_ub(p,11)==100 && ga_ub(p,12)==101 && ga_ub(p,13)==0) || (ga_ub(p,0)==104 && ga_ub(p,1)==101 && ga_ub(p,2)==120 && ga_ub(p,3)==45 && ga_ub(p,4)==101 && ga_ub(p,5)==110 && ga_ub(p,6)==99 && ga_ub(p,7)==111 && ga_ub(p,8)==100 && ga_ub(p,9)==101 && ga_ub(p,10)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_sha_verify_cmd(p:int) -> int = ((ga_ub(p,0)==115 && ga_ub(p,1)==104 && ga_ub(p,2)==97 && ga_ub(p,3)==50 && ga_ub(p,4)==53 && ga_ub(p,5)==54 && ga_ub(p,6)==45 && ga_ub(p,7)==118 && ga_ub(p,8)==101 && ga_ub(p,9)==114 && ga_ub(p,10)==105 && ga_ub(p,11)==102 && ga_ub(p,12)==121 && ga_ub(p,13)==0) || (ga_ub(p,0)==118 && ga_ub(p,1)==101 && ga_ub(p,2)==114 && ga_ub(p,3)==105 && ga_ub(p,4)==102 && ga_ub(p,5)==121 && ga_ub(p,6)==45 && ga_ub(p,7)==109 && ga_ub(p,8)==97 && ga_ub(p,9)==110 && ga_ub(p,10)==105 && ga_ub(p,11)==102 && ga_ub(p,12)==101 && ga_ub(p,13)==115 && ga_ub(p,14)==116 && ga_ub(p,15)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_release_check_cmd(p:int) -> int = ((ga_ub(p,0)==114 && ga_ub(p,1)==101 && ga_ub(p,2)==108 && ga_ub(p,3)==101 && ga_ub(p,4)==97 && ga_ub(p,5)==115 && ga_ub(p,6)==101 && ga_ub(p,7)==45 && ga_ub(p,8)==99 && ga_ub(p,9)==104 && ga_ub(p,10)==101 && ga_ub(p,11)==99 && ga_ub(p,12)==107 && ga_ub(p,13)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_audit_tree_cmd(p:int) -> int = ((ga_ub(p,0)==97 && ga_ub(p,1)==117 && ga_ub(p,2)==100 && ga_ub(p,3)==105 && ga_ub(p,4)==116 && ga_ub(p,5)==45 && ga_ub(p,6)==116 && ga_ub(p,7)==114 && ga_ub(p,8)==101 && ga_ub(p,9)==101 && ga_ub(p,10)==0)) ? 1 : 0;


effect(mmap, fs_rw, close, proc, execve, exit_group)
fn ga_fork_exec_wait(mem:int, path:int, av:int, sin_fd:int, sout_fd:int, serr_fd:int) -> int =
  let pid = sys_fork() in
  pid == 0 ? (
    let _d0 = sin_fd >= 0 ? sys_dup2(sin_fd, 0) : 0 in
    let _d1 = sout_fd >= 0 ? sys_dup2(sout_fd, 1) : 0 in
    let _d2 = serr_fd >= 0 ? sys_dup2(serr_fd, 2) : 0 in
    let _c0 = sin_fd > 2 ? sys_close(sin_fd) : 0 in
    let _c1 = sout_fd > 2 ? sys_close(sout_fd) : 0 in
    let _c2 = serr_fd > 2 ? sys_close(serr_fd) : 0 in
    let _ex = sys_execve(path, av + ((_d0 + _d1 + _d2 + _c0 + _c1 + _c2) & 0), 0) in
    sys_exit(127 + (_ex & 0))
  ) : (
    pid < 0 ? 127 : (
      let st = mem + 55000 in
      let _zs = ga_put_u64_le(st, 0, 0) in
      let _w = sys_wait4(pid, st + (_zs & 0), 0, 0) in
      ((ga_get_u64_le(st, 0) >> 8) & 255) + (_w & 0)
    )
  );

effect(mmap, fs_rw, read, write, close, proc, execve, exit_group)
fn ga_run_capture(mem:int, path:int, av:int, out_buf:int, out_cap:int, rc_slot:int) -> int =
  let pfd = mem + 55040 in
  let _pr = sys_pipe2(pfd, 0) in
  _pr < 0 ? (let _r = ga_put_u64_le(rc_slot, 0, 127) in 0 + (_r & 0)) : (
    let rfd = ga_get_u64_le(pfd, 0) & 4294967295 in
    let wfd = (ga_get_u64_le(pfd, 0) >> 32) & 4294967295 in
    let pid = sys_fork() in
    pid == 0 ? (
      let _cr = sys_close(rfd) in
      let _d1 = sys_dup2(wfd, 1) in
      let _cw = wfd > 2 ? sys_close(wfd) : 0 in
      let _ex = sys_execve(path, av + ((_cr + _d1 + _cw) & 0), 0) in
      sys_exit(127 + (_ex & 0))
    ) : (
      let _cw = sys_close(wfd) in
      let nr = sys_read(rfd, out_buf + (_cw & 0), out_cap) in
      let _cr = sys_close(rfd) in
      let st = mem + 55000 in
      let _zs = ga_put_u64_le(st, 0, 0) in
      let _w = sys_wait4(pid, st + (_zs & 0), 0, 0) in
      let _rs = ga_put_u64_le(rc_slot, 0, (ga_get_u64_le(st, 0) >> 8) & 255) in
      (nr > 0 ? nr : 0) + ((_cr + _w + _rs) & 0)
    )
  );

effect(mmap)
fn ga_build_rp(mem:int, root_ptr:int, dst:int, suf:int) -> int =
  let p1 = ga_cat_cstr(mem + 64, dst, 0, root_ptr) in
  ga_cat_cstr(mem + 64, dst, p1, suf);

effect(mmap, fs_rw, read, write, close, proc, execve, exit_group)
fn ga_ensure_cas(mem:int, root_ptr:int, out_bin:int, src_path:int, d1:int, d2:int, d3:int) -> int =
  ga_file_exists(out_bin) == 1 ? 0 : (
    let _mw = ga_put_u64_le(mem+56800,0,7161113929356619311) + ga_sb(mem+56800,8,104) + ga_sb(mem+56800,9,101) + ga_sb(mem+56800,10,0) + ga_put_u64_le(mem+56832,0,7161113929356619311) + ga_put_u64_le(mem+56832,8,126862113072488) in
    let _mp = ga_build_rp(mem, root_ptr, mem+56864, mem+56800+(_mw&0)) + ga_build_rp(mem, root_ptr, mem+56928, mem+56832) in
    let _mk = sys_mkdirat((0-100), mem+56864+(_mp&0), 493) + sys_mkdirat((0-100), mem+56928, 493) in
    let seed = mem + 56000 + (_mk & 0) in
    let ssuf = mem + 56500 in
    let _sw = ga_put_u64_le(ssuf,0,8247343761545191983) + ga_put_u64_le(ssuf,8,7310236593828098145) + ga_put_u64_le(ssuf,16,3917909816997995621) + ga_put_u64_le(ssuf,24,439905234484) in
    let _sb = ga_build_rp(mem, root_ptr, seed, ssuf + (_sw & 0)) in
    let _c = ga_put_u64_le(mem + 56600,0,8026308938844876077) + ga_put_u64_le(mem + 56600,8,435610546285) + ga_put_u64_le(mem + 56632,0,8030878204395662637) + ga_put_u64_le(mem + 56632,8,1702125932) + ga_put_u64_le(mem + 56664,0,452790005037) + ga_put_u64_le(mem + 56680,0,7957694959391485229) + ga_sb(mem + 56680,8,115) + ga_sb(mem + 56680,9,0) + ga_sb(mem + 56696,0,48) + ga_sb(mem + 56696,1,0) + ga_put_u64_le(mem + 56712,0,8241987958600838445) + ga_sb(mem + 56712,8,115) + ga_sb(mem + 56712,9,0) + ga_put_u64_le(mem + 56728,0,482737401133) + ga_put_u64_le(mem + 56752,0,7815273878500238383) + ga_sb(mem + 56752,8,108) + ga_sb(mem + 56752,9,0) in
    let av = mem + 57000 in
    let _a = ga_put_u64_le(av,0,seed + ((_sb + _c) & 0)) + ga_put_u64_le(av,8,mem+56600) + ga_put_u64_le(av,16,src_path) + ga_put_u64_le(av,24,out_bin) + ga_put_u64_le(av,32,mem+56632) + ga_put_u64_le(av,40,mem+56664) + ga_put_u64_le(av,48,mem+56680) + ga_put_u64_le(av,56,mem+56696) + ga_put_u64_le(av,64,mem+56712) + ga_put_u64_le(av,72,mem+56696) in
    let i1 = d1 > 0 ? (let _d = ga_put_u64_le(av,80,mem+56728) + ga_put_u64_le(av,88,d1) in 96 + (_d & 0)) : 80 in
    let i2 = d2 > 0 ? (let _d = ga_put_u64_le(av,i1,mem+56728) + ga_put_u64_le(av,i1+8,d2) in i1 + 16 + (_d & 0)) : i1 in
    let i3 = d3 > 0 ? (let _d = ga_put_u64_le(av,i2,mem+56728) + ga_put_u64_le(av,i2+8,d3) in i2 + 16 + (_d & 0)) : i2 in
    let _az = ga_put_u64_le(av, i3, 0) in
    let dfd = sys_openat((0 - 100), mem + 56752, 1, 0) in
    let rc = ga_fork_exec_wait(mem, seed, av + ((_a + _az) & 0), (0 - 1), dfd, dfd) in
    let _cd = dfd >= 0 ? sys_close(dfd) : 0 in
    let _cm = rc == 0 ? sys_chmod(out_bin, 493) : 0 in
    rc + ((_cd + _cm) & 0)
  );

effect(mmap, fs_rw, read, write, close, proc, execve, exit_group)
fn ga_exec_pass(mem:int, bin:int, argc:int, base:int, extra1:int) -> int =
  let av = mem + 58000 in
  let _a0 = ga_put_u64_le(av, 0, bin) in
  let off = extra1 > 0 ? (let _e = ga_put_u64_le(av, 8, extra1) in 2 + (_e & 0)) : 1 in
  let cnt = argc > base ? (argc - base) : 0 in
  let cap = cnt > 60 ? 60 : cnt in
  let ctx = mem + 58600 in
  let _pc = ga_put_u64_le(ctx, 0, av) + ga_put_u64_le(ctx, 8, off) + ga_put_u64_le(ctx, 16, base) in
  let _cp = iterate(ga_copy_av_step, cap, 0 + (_pc & 0), ctx) in
  let _az = ga_put_u64_le(av, (off + cap) * 8, 0) in
  let _ex = sys_execve(bin, av + ((_a0 + _cp + _az) & 0), 0) in
  sys_exit(127 + (_ex & 0));

effect(mmap, fs_rw, read, write, close, proc, execve, exit_group)
fn ga_do_canon_check(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let cnt = argc > base ? (argc - base) : 0 in
  let bad = iterate(ga_opt_guard_step, cnt, (0 - 1), base) in
  bad >= 0 ? (
    let a = cli_argv_ptr(base + bad) in
    let _w = sys_write(2, "ERR: unknown canon option '", 27) + sys_write(2, a, ga_strlen(mem + 64, a)) + sys_write(2, "'\n", 2) in
    sys_exit(2 + (_w & 0))
  ) : (
    let _ws = ga_put_u64_le(mem+53500,0,7161113929356619311) + ga_put_u64_le(mem+53500,8,7435288371925050728) + ga_put_u64_le(mem+53500,16,6876556200912314227) + ga_put_u64_le(mem+53500,24,112615740027510) + ga_put_u64_le(mem+53600,0,7435288419375215663) + ga_put_u64_le(mem+53600,8,3417791687091760499) + ga_put_u64_le(mem+53600,16,7957700431145038695) + ga_put_u64_le(mem+53600,24,7563054) + ga_put_u64_le(mem+53900,0,7596573318853194543) + ga_put_u64_le(mem+53900,8,495652332899) in
    let _b = ga_build_rp(mem, root_ptr, mem+53000, mem+53500+(_ws&0)) + ga_build_rp(mem, root_ptr, mem+53700, mem+53600) + ga_build_rp(mem, root_ptr, mem+53800, mem+53900) in
    let _er = ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53700, mem+53800, 0, 0) in
    let pfd = mem + 55040 in
    let _pr = sys_pipe2(pfd, 0) in
    let rfd = ga_get_u64_le(pfd, 0) & 4294967295 in
    let wfd = (ga_get_u64_le(pfd, 0) >> 32) & 4294967295 in
    let _gw = ga_put_u64_le(mem+54000,0,7955998172649846063) + ga_put_u64_le(mem+54000,8,1953064751) + ga_sb(mem+54032,0,45) + ga_sb(mem+54032,1,67) + ga_sb(mem+54032,2,0) + ga_put_u64_le(mem+54048,0,8315171486951109484) + ga_sb(mem+54048,8,0) in
    let _ga = ga_put_u64_le(mem+54100,0,mem+54000+(_gw&0)) + ga_put_u64_le(mem+54100,8,mem+54032) + ga_put_u64_le(mem+54100,16,root_ptr) + ga_put_u64_le(mem+54100,24,mem+54048) + ga_put_u64_le(mem+54100,32,0) in
    let p1 = sys_fork() in
    p1 == 0 ? (
      let _cr = sys_close(rfd) in
      let _d1 = sys_dup2(wfd, 1) in
      let _cw = wfd > 2 ? sys_close(wfd) : 0 in
      let _ex = sys_execve(mem+54000, mem+54100+((_ga+_cr+_d1+_cw)&0), 0) in
      sys_exit(127 + (_ex & 0))
    ) : (
      let _cw = sys_close(wfd) in
      let _tw = ga_put_u64_le(mem+54200,0,8247266795629868385) + ga_sb(mem+54200,8,101) + ga_sb(mem+54200,9,101) + ga_sb(mem+54200,10,0) + ga_sb(mem+54216,0,55) + ga_sb(mem+54216,1,0) + ga_sb(mem+54224,0,51) + ga_sb(mem+54224,1,0) + ga_sb(mem+54232,0,56) + ga_sb(mem+54232,1,0) + ga_sb(mem+54240,0,50) + ga_sb(mem+54240,1,0) + ga_put_u64_le(mem+54248,0,3683121) + ga_put_u64_le(mem+54256,0,3551540) in
      let _ca = ga_put_u64_le(mem+54300,0,mem+53000+(_tw&0)) + ga_put_u64_le(mem+54300,8,mem+54200) + ga_put_u64_le(mem+54300,16,mem+54216) + ga_put_u64_le(mem+54300,24,mem+54224) + ga_put_u64_le(mem+54300,32,mem+54232) + ga_put_u64_le(mem+54300,40,mem+54240) + ga_put_u64_le(mem+54300,48,mem+54248) + ga_put_u64_le(mem+54300,56,mem+54256) + ga_put_u64_le(mem+54300,64,0) in
      let rc2 = ga_fork_exec_wait(mem, mem+53000, mem+54300+(_ca&0), rfd, (0-1), (0-1)) in
      let _cr = sys_close(rfd) in
      let _w1 = sys_wait4(p1, mem+55008, 0, 0) in
      sys_exit(rc2 + ((_er+_pr+_cw+_cr+_w1)&0))
    )
  );

effect(mmap, fs_rw, read, write, close, fstat, execve, proc, exit_group)
fn ga_do_ci_stats(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let _ws = ga_put_u64_le(mem+53500,0,7161113929356619311) + ga_put_u64_le(mem+53500,8,7435288371925050728) + ga_put_u64_le(mem+53500,16,8386093242581737331) + ga_put_u64_le(mem+53500,24,7380385139331656801) + ga_sb(mem+53500,32,0) + ga_put_u64_le(mem+53600,0,7435288419375215663) + ga_put_u64_le(mem+53600,8,3417791687091760499) + ga_put_u64_le(mem+53600,16,7017557550616769383) + ga_put_u64_le(mem+53600,24,8315666258748793204) + ga_sb(mem+53600,32,0) + ga_put_u64_le(mem+53800,0,8319381564436605283) + ga_sb(mem+53800,8,0) in
  let _b = ga_build_rp(mem, root_ptr, mem+53000, mem+53500+(_ws&0)) + ga_build_rp(mem, root_ptr, mem+53700, mem+53600) in
  let _er = ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53700, 0, 0, 0) in
  ga_exec_gs(mem, root_ptr, mem+53800+(_er&0), argc, base, 1);

effect(mmap)
fn ga_put_dec(dst:int, pos:int, v:int) -> int =
  v >= 100 ? (
    let h = v / 100 in
    let r = v - (h * 100) in
    let t = r / 10 in
    let u = r - (t * 10) in
    let _w = ga_sb(dst, pos, 48 + h) + ga_sb(dst, pos + 1, 48 + t) + ga_sb(dst, pos + 2, 48 + u) in
    pos + 3 + (_w & 0)
  ) : (
    v >= 10 ? (
      let t = v / 10 in
      let u = v - (t * 10) in
      let _w = ga_sb(dst, pos, 48 + t) + ga_sb(dst, pos + 1, 48 + u) in
      pos + 2 + (_w & 0)
    ) : (
      let _w = ga_sb(dst, pos, 48 + (v < 0 ? 0 : v)) in
      pos + 1 + (_w & 0)
    )
  );

effect(mmap, fs_rw, read, write, close, proc, execve, exit_group)
fn ga_do_replay(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let _ws = ga_put_u64_le(mem+53500,0,7161113929356619311) + ga_put_u64_le(mem+53500,8,8083806718266402152) + ga_put_u64_le(mem+53500,16,7886477448070848309) + ga_put_u64_le(mem+53500,24,6873453405170921065) + ga_put_u64_le(mem+53500,32,7290898306097505650) + ga_sb(mem+53500,40,108) + ga_sb(mem+53500,41,102) + ga_sb(mem+53500,42,0) + ga_put_u64_le(mem+53600,0,3851247749658406959) + ga_put_u64_le(mem+53600,8,7596853926513959983) + ga_put_u64_le(mem+53600,16,8227341398852200814) + ga_put_u64_le(mem+53600,24,3850629879773818981) + ga_put_u64_le(mem+53600,32,7596853926513960031) + ga_put_u64_le(mem+53600,40,8241415147687733614) + ga_put_u64_le(mem+53600,48,8315666335823327333) + ga_sb(mem+53600,56,0) in
  let _b = ga_build_rp(mem, root_ptr, mem+53000, mem+53500+(_ws&0)) + ga_build_rp(mem, root_ptr, mem+53700, mem+53600) in
  let _er = ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53700, 0, 0, 0) in
  (argc <= base || ga_is_selftest_flag(cli_argv_ptr(base)) == 0) ? ga_exec_pass(mem, mem+53000+(_er&0), argc, base, 0) : (
    let _fs = ga_put_u64_le(mem+54000,0,3851247749658406959) + ga_put_u64_le(mem+54000,8,7596853926513959983) + ga_put_u64_le(mem+54000,16,8227341398852200814) + ga_put_u64_le(mem+54000,24,7594810019978965093) + ga_put_u64_le(mem+54000,32,7435288389361169528) + ga_put_u64_le(mem+54000,40,8247321745374342255) + ga_put_u64_le(mem+54000,48,33340990083654497) + ga_put_u64_le(mem+54300,0,3851247749658406959) + ga_put_u64_le(mem+54300,8,7596853926513959983) + ga_put_u64_le(mem+54300,16,8227341398852200814) + ga_put_u64_le(mem+54300,24,7594810019978965093) + ga_put_u64_le(mem+54300,32,7867633953588737144) + ga_put_u64_le(mem+54300,40,8385531418094171253) + ga_put_u64_le(mem+54300,48,8535293461415551346) + ga_sb(mem+54300,56,0) + ga_put_u64_le(mem+54600,0,3851247749658406959) + ga_put_u64_le(mem+54600,8,7596853926513959983) + ga_put_u64_le(mem+54600,16,8227341398852200814) + ga_put_u64_le(mem+54600,24,7594810019978965093) + ga_put_u64_le(mem+54600,32,8372037111854232696) + ga_put_u64_le(mem+54600,40,7234316338069402994) + ga_put_u64_le(mem+54600,48,8371740234839389279) + ga_sb(mem+54600,56,115) + ga_sb(mem+54600,57,118) + ga_sb(mem+54600,58,0) in
    let _fp = ga_build_rp(mem, root_ptr, mem+53800, mem+54000+(_fs&0)) + ga_build_rp(mem, root_ptr, mem+54100, mem+54300) + ga_build_rp(mem, root_ptr, mem+54400, mem+54600) in
    (ga_file_exists(mem+53800+(_fp&0)) == 0 || ga_file_exists(mem+54100) == 0 || ga_file_exists(mem+54400) == 0) ? (
      let _mw = ga_put_u64_le(mem+54800,0,4705223969360270151) + ga_put_u64_le(mem+54800,8,4995695180055273305) + ga_put_u64_le(mem+54800,16,2327315652143830099) + ga_put_u64_le(mem+54800,24,6874584755391916397) + ga_put_u64_le(mem+54800,32,749130761817844070) + ga_sb(mem+54800,40,0) in
      let _w = sys_write(2, mem+54800+(_mw&0), 40) in sys_exit(1 + (_w & 0))
    ) : (
      let av = mem + 58000 in
      let _a0 = ga_put_u64_le(av,0,mem+53000) + ga_put_u64_le(av,8,mem+53800) + ga_put_u64_le(av,16,mem+53800) + ga_put_u64_le(av,24,0) in
      let n = ga_run_capture(mem, mem+53000, av+(_a0&0), mem+49152, 2048, mem+55080) in
      let rc0 = ga_get_u64_le(mem+55080, 0) in
      let _nd = ga_put_u64_le(mem+54700,0,4705223969360262480) + ga_put_u64_le(mem+54700,8,91617043168601) + ga_put_u64_le(mem+56752,0,7815273878500238383) + ga_sb(mem+56752,8,108) + ga_sb(mem+56752,9,0) in
      let _ck = ga_put_u64_le(mem+96,0,mem+49152) + ga_put_u64_le(mem+96,8,mem+54700+(_nd&0)) + ga_put_u64_le(mem+96,24,14) in
      (rc0 != 0 || n < 14 || iterate(ga_contains_outer, n - 13, 0+(_ck&0), mem+96) == 0) ? (
        let _mw = ga_put_u64_le(mem+54800,0,4705223969360270151) + ga_put_u64_le(mem+54800,8,4995695180055273305) + ga_put_u64_le(mem+54800,16,2327315652143830099) + ga_put_u64_le(mem+54800,24,7881139254677237607) + ga_put_u64_le(mem+54800,32,749958689459106665) + ga_sb(mem+54800,40,0) in
        let _w = sys_write(2, mem+54800+(_mw&0), 40) in sys_exit(1 + (_w & 0))
      ) : (
        let dfd = sys_openat((0-100), mem+56752, 1, 0) in
        let mc = ga_fork_exec_wait(mem, mem+53000, av+(ga_put_u64_le(av,16,mem+54100)&0), (0-1), dfd, dfd) in
        let tc = ga_fork_exec_wait(mem, mem+53000, av+(ga_put_u64_le(av,16,mem+54400)&0), (0-1), dfd, dfd) in
        let _cd = dfd >= 0 ? sys_close(dfd) : 0 in
        (mc == 0 || tc == 0) ? (
          let _mw = ga_put_u64_le(mem+54800,0,4705223969360270151) + ga_put_u64_le(mem+54800,8,4995695180055273305) + ga_put_u64_le(mem+54800,16,2327315652143830099) + ga_put_u64_le(mem+54800,24,7311146993653867886) + ga_put_u64_le(mem+54800,32,753072425037029983) + ga_sb(mem+54800,40,0) in
          let _w = sys_write(2, mem+54800+(_mw&0), 40) in sys_exit(1 + ((_w+_cd)&0))
        ) : (
          let _p1 = ga_put_u64_le(mem+54800,0,4705223969360270151) + ga_put_u64_le(mem+54800,8,4995695180055273305) + ga_put_u64_le(mem+54800,16,2329296972264854611) + ga_put_u64_le(mem+54800,24,5781898878369165159) + ga_put_u64_le(mem+54800,32,7022366830531662657) + ga_put_u64_le(mem+54800,40,17279316457186676) in
          let l1 = ga_put_dec(mem+54800, 47, mc) in
          let _p2 = ga_put_u64_le(mem+54900,0,8386093307208561696) + ga_put_u64_le(mem+54900,8,67497329910885) in
          let l2 = ga_put_dec(mem+54900, 14, tc) in
          let _p3 = ga_sb(mem+54900, l2, 59) + ga_sb(mem+54900, l2+1, 32) in
          let _w = sys_write(1, mem+54800+(_p1&0), l1) + sys_write(1, mem+54900+((_p2+_p3)&0), l2+2) in
          sys_exit(0 + ((_w+_cd)&0))
        )
      )
    )
  );

effect(mmap, fs_rw, read, write, close, proc, execve, exit_group)
fn ga_do_run_route(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let first = argc > base ? cli_argv_ptr(base) : 0 in
  let fl = first > 0 ? ga_strlen(mem + 64, first) : 0 in
  (first > 0 && (fl >= 3 && ga_ub(first,fl-3)==46 && ga_ub(first,fl-2)==103 && ga_ub(first,fl-1)==115) && ga_file_exists(first) == 1) ? ga_do_dx_run(mem, argc, base, root_ptr) : (
    let _ws = ga_put_u64_le(mem+53500,0,7161113929356619311) + ga_put_u64_le(mem+53500,8,7435288371925050728) + ga_put_u64_le(mem+53500,16,7810191106812043123) + ga_put_u64_le(mem+53500,24,439905234537) + ga_put_u64_le(mem+53600,0,8319398009853145903) + ga_put_u64_le(mem+53600,8,8315665150698156079) + ga_put_u64_le(mem+53600,16,6876562815129446191) + ga_put_u64_le(mem+53600,24,126886997486691) + ga_put_u64_le(mem+53900,0,7310012001352446767) + ga_put_u64_le(mem+53900,8,495652331886) + ga_put_u64_le(mem+54100,0,7596555726667150127) + ga_put_u64_le(mem+54100,8,8391718434515547231) + ga_put_u64_le(mem+54100,16,495652334697) + ga_put_u64_le(mem+54300,0,7311705249259221807) + ga_put_u64_le(mem+54300,8,1936141923) in
    let _b = ga_build_rp(mem,root_ptr,mem+53000,mem+53500+(_ws&0)) + ga_build_rp(mem,root_ptr,mem+53700,mem+53600) + ga_build_rp(mem,root_ptr,mem+53800,mem+53900) + ga_build_rp(mem,root_ptr,mem+54000,mem+54100) + ga_build_rp(mem,root_ptr,mem+54200,mem+54300) in
    let _er = ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53700, mem+53800, mem+54000, mem+54200) in
    ga_exec_pass(mem, mem+53000+(_er&0), argc, base, 0)
  );

effect(mmap, fs_rw, read, write, close, proc, execve, exit_group)
fn ga_do_handoff(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let cnt = argc > base ? (argc - base) : 0 in
  let bad = iterate(ga_opt_guard_step, cnt, (0 - 1), base) in
  bad >= 0 ? (
    let a = cli_argv_ptr(base + bad) in
    let _w = sys_write(2, "ERR: unknown handoff option '", 29) + sys_write(2, a, ga_strlen(mem + 64, a)) + sys_write(2, "'\n", 2) in
    sys_exit(2 + (_w & 0))
  ) : (
    let _ws = ga_put_u64_le(mem+53500,0,7161113929356619311) + ga_put_u64_le(mem+53500,8,7435288371925050728) + ga_put_u64_le(mem+53500,16,8386654066593849203) + ga_put_u64_le(mem+53500,24,1718379822) + ga_put_u64_le(mem+53600,0,7435288419375215663) + ga_put_u64_le(mem+53600,8,3417791687091760499) + ga_put_u64_le(mem+53600,16,7161128497717408615) + ga_put_u64_le(mem+53600,24,1936141940) + ga_put_u64_le(mem+53800,0,7218553816783531309) + ga_put_u64_le(mem+53800,8,126918051589487) in
    let _b = ga_build_rp(mem,root_ptr,mem+53000,mem+53500+(_ws&0)) + ga_build_rp(mem,root_ptr,mem+53700,mem+53600) in
    let _er = ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53700, 0, 0, 0) in
    ga_exec_pass(mem, mem+53000+(_er&0), argc, base, mem+53800)
  );

effect(mmap, fs_rw, read, write, close, proc, execve, exit_group)
fn ga_do_evolve_route(mem:int, argc:int, base:int, root_ptr:int, force_apply:int) -> int =
  (force_apply == 1 || (argc > base && ga_is_apply_flag(cli_argv_ptr(base)) == 1)) ? (
    let nb = force_apply == 1 ? base : (base + 1) in
    let _ws = ga_put_u64_le(mem+53500,0,7161113929356619311) + ga_put_u64_le(mem+53500,8,7435288371925050728) + ga_put_u64_le(mem+53500,16,7311150271066103667) + ga_put_u64_le(mem+53500,24,7380385139365012319) + ga_sb(mem+53500,32,0) + ga_put_u64_le(mem+53600,0,7435288419375215663) + ga_put_u64_le(mem+53600,8,3417791687091760499) + ga_put_u64_le(mem+53600,16,8533317948257825639) + ga_put_u64_le(mem+53600,24,8315666267287805797) + ga_sb(mem+53600,32,0) in
    let _b = ga_build_rp(mem,root_ptr,mem+53000,mem+53500+(_ws&0)) + ga_build_rp(mem,root_ptr,mem+53700,mem+53600) in
    let _er = ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53700, 0, 0, 0) in
    ga_exec_pass(mem, mem+53000+(_er&0), argc, nb, 0)
  ) : (
    let _nw = ga_put_u64_le(mem+53800,0,111559299790437) in
    ga_exec_gs(mem, root_ptr, mem+53800+(_nw&0), argc, base, 1)
  );

effect(mmap, fs_rw, read, write, close, proc, execve, exit_group)
fn ga_do_impact_graph(mem:int, argc:int, base:int, root_ptr:int, cmd:int, is_graph:int) -> int =
  let first = argc > base ? cli_argv_ptr(base) : 0 in
  (first > 0 && ga_ub(first, 0) == 45 && ga_is_impact_ok_opt(first) == 0) ? (
    let _w = sys_write(2, "ERR: unknown ", 13) + sys_write(2, cmd, ga_strlen(mem + 64, cmd)) + sys_write(2, " option '", 9) + sys_write(2, first, ga_strlen(mem + 64, first)) + sys_write(2, "'\n", 2) in
    sys_exit(2 + (_w & 0))
  ) : (
    let use_imp = ((first > 0 && ga_is_impact_ok_opt(first) == 1) || (is_graph == 1 && first == 0)) ? 1 : 0 in
    let _ws = use_imp == 1 ? (ga_put_u64_le(mem+53500,0,7161113929356619311) + ga_put_u64_le(mem+53500,8,7435288371925050728) + ga_put_u64_le(mem+53500,16,8386654066593849203) + ga_put_u64_le(mem+53500,24,1718379822) + ga_put_u64_le(mem+53600,0,7435288419375215663) + ga_put_u64_le(mem+53600,8,3417791687091760499) + ga_put_u64_le(mem+53600,16,7161128497717408615) + ga_put_u64_le(mem+53600,24,1936141940)) : (ga_put_u64_le(mem+53500,0,7161113929356619311) + ga_put_u64_le(mem+53500,8,7435288371925050728) + ga_put_u64_le(mem+53500,16,7883937546482442099) + ga_put_u64_le(mem+53500,24,7380385139548971376) + ga_sb(mem+53500,32,0) + ga_put_u64_le(mem+53600,0,8319398009853145903) + ga_put_u64_le(mem+53600,8,8315665150698156079) + ga_put_u64_le(mem+53600,16,7021232118410995503) + ga_put_u64_le(mem+53600,24,495652336739)) in
    let _b = ga_build_rp(mem,root_ptr,mem+53000,mem+53500+(_ws&0)) + ga_build_rp(mem,root_ptr,mem+53700,mem+53600) in
    let _er = ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53700, 0, 0, 0) in
    ga_exec_pass(mem, mem+53000+(_er&0), argc, base, 0)
  );

effect(mmap, fs_rw, read, write, close, proc, execve, exit_group)
fn ga_do_unified_route(mem:int, argc:int, base:int, root_ptr:int, cmd:int) -> int =
  let _ws = ga_put_u64_le(mem+53500,0,7161113929356619311) + ga_put_u64_le(mem+53500,8,7435288371925050728) + ga_put_u64_le(mem+53500,16,7307484473396125555) + ga_put_u64_le(mem+53500,24,439905234532) + ga_put_u64_le(mem+53600,0,8319398009853145903) + ga_put_u64_le(mem+53600,8,8315665150698156079) + ga_put_u64_le(mem+53600,16,7379550914814895919) + ga_put_u64_le(mem+53600,24,126886997157225) + ga_put_u64_le(mem+53900,0,8317981825891136303) + ga_put_u64_le(mem+53900,8,7434710102129519988) + ga_put_u64_le(mem+53900,16,7810136083935735667) + ga_put_u64_le(mem+53900,24,8299979573432710005) + ga_put_u64_le(mem+53900,32,7526464287069593960) + ga_put_u64_le(mem+53900,40,8247621846832591457) + ga_put_u64_le(mem+53900,48,1936141925) + ga_put_u64_le(mem+54100,0,7596573318853194543) + ga_put_u64_le(mem+54100,8,495652332899) in
  let _b = ga_build_rp(mem,root_ptr,mem+53000,mem+53500+(_ws&0)) + ga_build_rp(mem,root_ptr,mem+53700,mem+53600) + ga_build_rp(mem,root_ptr,mem+53800,mem+53900) + ga_build_rp(mem,root_ptr,mem+54000,mem+54100) in
  let _er = ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53700, mem+53800, mem+54000, 0) in
  ga_exec_pass(mem, mem+53000+(_er&0), argc, base, cmd);

effect(mmap, fs_rw, read, write, close, proc, execve, exit_group)
fn ga_do_release_check(mem:int, root_ptr:int) -> int =
  let _ss = ga_put_u64_le(mem+54500,0,5996038443850289967) + ga_put_u64_le(mem+54500,8,5459285) in
  let _sp = ga_build_rp(mem, root_ptr, mem+54400, mem+54500+(_ss&0)) in
  ga_file_exists(mem+54400+(_sp&0)) == 0 ? (
    let _w = sys_write(2, "GS_RELEASE_CHECK=FAIL missing=SHA256SUMS\n", 41) in sys_exit(1 + (_w & 0))
  ) : (
    let _ws = ga_put_u64_le(mem+53500,0,7161113929356619311) + ga_put_u64_le(mem+53500,8,7435288371925050728) + ga_put_u64_le(mem+53500,16,7307484473396125555) + ga_put_u64_le(mem+53500,24,439905234532) + ga_put_u64_le(mem+53600,0,8319398009853145903) + ga_put_u64_le(mem+53600,8,8315665150698156079) + ga_put_u64_le(mem+53600,16,7379550914814895919) + ga_put_u64_le(mem+53600,24,126886997157225) + ga_put_u64_le(mem+53900,0,8317981825891136303) + ga_put_u64_le(mem+53900,8,7434710102129519988) + ga_put_u64_le(mem+53900,16,7810136083935735667) + ga_put_u64_le(mem+53900,24,8299979573432710005) + ga_put_u64_le(mem+53900,32,7526464287069593960) + ga_put_u64_le(mem+53900,40,8247621846832591457) + ga_put_u64_le(mem+53900,48,1936141925) + ga_put_u64_le(mem+54100,0,7596573318853194543) + ga_put_u64_le(mem+54100,8,495652332899) + ga_put_u64_le(mem+54200,0,8515522072533887091) + ga_put_u64_le(mem+54200,8,521409229413) in
    let _b = ga_build_rp(mem,root_ptr,mem+53000,mem+53500+(_ws&0)) + ga_build_rp(mem,root_ptr,mem+53700,mem+53600) + ga_build_rp(mem,root_ptr,mem+53800,mem+53900) + ga_build_rp(mem,root_ptr,mem+54000,mem+54100) in
    let _er = ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53700, mem+53800, mem+54000, 0) in
    let _a = ga_put_u64_le(mem+58000,0,mem+53000+(_er&0)) + ga_put_u64_le(mem+58000,8,mem+54200) + ga_put_u64_le(mem+58000,16,root_ptr) + ga_put_u64_le(mem+58000,24,mem+54400) + ga_put_u64_le(mem+58000,32,0) in
    let _ex = sys_execve(mem+53000, mem+58000+(_a&0), 0) in
    sys_exit(127 + (_ex & 0))
  );

effect(mmap, fs_rw, read, write, close, proc, execve, exit_group)
fn ga_do_run_sandboxed(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let _ws = ga_put_u64_le(mem+53500,0,7161113929356619311) + ga_put_u64_le(mem+53500,8,7435288371925050728) + ga_put_u64_le(mem+53500,16,8313485983125430131) + ga_put_u64_le(mem+53500,24,7304680735940764517) + ga_put_u64_le(mem+53500,32,7810772726903170668) + ga_put_u64_le(mem+53500,40,28829629450382953) + ga_put_u64_le(mem+53700,0,7435288419375215663) + ga_put_u64_le(mem+53700,8,8299412234289884531) + ga_put_u64_le(mem+53700,16,7435285125134508901) + ga_put_u64_le(mem+53700,24,8313485983125430131) + ga_put_u64_le(mem+53700,32,7304680735940764517) + ga_put_u64_le(mem+53700,40,7810772726903170668) + ga_put_u64_le(mem+53700,48,126886997225065) + ga_put_u64_le(mem+53900,0,7596573318853194543) + ga_put_u64_le(mem+53900,8,495652332899) + ga_put_u64_le(mem+54100,0,7161113929356619311) + ga_put_u64_le(mem+54100,8,7435288371925050728) + ga_put_u64_le(mem+54100,16,8313476010178207603) + ga_put_u64_le(mem+54100,24,7016459164253974113) + ga_put_u64_le(mem+54100,32,7290890626830197092) + ga_sb(mem+54100,40,108) + ga_sb(mem+54100,41,102) + ga_sb(mem+54100,42,0) + ga_put_u64_le(mem+54300,0,7435288419375215663) + ga_put_u64_le(mem+54300,8,8299412234289884531) + ga_put_u64_le(mem+54300,16,7435285125134508901) + ga_put_u64_le(mem+54300,24,8313476010178207603) + ga_put_u64_le(mem+54300,32,7016459164253974113) + ga_put_u64_le(mem+54300,40,7435005814906052964) + ga_sb(mem+54300,48,115) + ga_sb(mem+54300,49,0) + ga_put_u64_le(mem+54400,0,7236828798542312818) + ga_put_u64_le(mem+54400,8,431199121250) in
  let _b = ga_build_rp(mem,root_ptr,mem+53000,mem+53500+(_ws&0)) + ga_build_rp(mem,root_ptr,mem+53600,mem+53700) + ga_build_rp(mem,root_ptr,mem+53800,mem+53900) + ga_build_rp(mem,root_ptr,mem+54000,mem+54100) + ga_build_rp(mem,root_ptr,mem+54200,mem+54300) in
  let _e = ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53600, mem+53800, 0, 0) + ga_ensure_cas(mem, root_ptr, mem+54000, mem+54200, 0, 0, 0) in
  ga_exec_gs(mem, root_ptr, mem+54400+(_e&0), argc, base, 0);

effect(mmap, fs_rw, read, write, close, proc, execve, exit_group)
fn ga_do_test_route(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let a0 = argc > base ? cli_argv_ptr(base) : 0 in
  let a1 = argc > (base + 1) ? cli_argv_ptr(base + 1) : 0 in
  let tf = (a0 > 0 && (ga_is_json_flag(a0) == 1 || ga_is_tap_flag(a0) == 1)) ? a1 : a0 in
  let tfl = tf > 0 ? ga_strlen(mem + 64, tf) : 0 in
  (tf > 0 && (tfl >= 3 && ga_ub(tf,tfl-3)==46 && ga_ub(tf,tfl-2)==103 && ga_ub(tf,tfl-1)==115)) ? ga_do_dx_test(mem, argc, base, root_ptr) : ga_do_test(mem, argc, base, root_ptr);

effect(mmap, fs_rw, read, write, close, proc, execve, exit_group)
fn ga_smoke_call(mem:int, root_ptr:int, c:int, a1:int, a2:int, expect_rc:int) -> int =
  let ab = cli_argv_ptr(0) in
  let _dw = ga_put_u64_le(mem+53000,0,7521983764486121828) + ga_sb(mem+53000,8,0) + ga_put_u64_le(mem+53032,0,128021959945517) + ga_put_u64_le(mem+56752,0,7815273878500238383) + ga_sb(mem+56752,8,108) + ga_sb(mem+56752,9,0) in
  let av = mem + 58000 in
  let _a = ga_put_u64_le(av,0,ab) + ga_put_u64_le(av,8,mem+53000+(_dw&0)) + ga_put_u64_le(av,16,mem+53032) + ga_put_u64_le(av,24,root_ptr) + ga_put_u64_le(av,32,c) in
  let i1 = a1 > 0 ? (let _x = ga_put_u64_le(av,40,a1) in 48+(_x&0)) : 40 in
  let i2 = a2 > 0 ? (let _x = ga_put_u64_le(av,i1,a2) in i1+8+(_x&0)) : i1 in
  let _az = ga_put_u64_le(av, i2, 0) in
  let dfd = sys_openat((0-100), mem+56752, 1, 0) in
  let rc = ga_fork_exec_wait(mem, ab, av+((_a+_az)&0), (0-1), dfd, dfd) in
  let _cd = dfd >= 0 ? sys_close(dfd) : 0 in
  expect_rc == 999 ? (rc != 0 ? 0 : 1) : (rc == expect_rc ? 0 : 1);

effect(mmap, fs_rw, read, write, close, proc, execve, exit_group)
fn ga_do_dx_smoke(mem:int, root_ptr:int) -> int =
  let _hw = ga_put_u64_le(mem+54400,0,123610860105005) + ga_put_u64_le(mem+54432,0,3275090441139268909) + ga_put_u64_le(mem+54432,8,8825217081212496998) + ga_sb(mem+54432,16,0) + ga_put_u64_le(mem+54464,0,461229090915) + ga_put_u64_le(mem+54500,0,7162245557609128751) + ga_put_u64_le(mem+54500,8,130238242517867) + ga_put_u64_le(mem+54700,0,8083239443319369005) + ga_sb(mem+54700,8,121) + ga_sb(mem+54700,9,0) + ga_put_u64_le(mem+54732,0,8083243785765858605) + ga_sb(mem+54732,8,121) + ga_sb(mem+54732,9,0) in
  let _cp = ga_build_rp(mem, root_ptr, mem+54600, mem+54500+(_hw&0)) in
  let _s1 = ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,7824750)&0),mem+54400,0,0) + ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,125823019609956)&0),mem+54400,0,0) + ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,1953719668)&0),mem+54400,0,0) + ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,474315907427)&0),mem+54400,0,0) + ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,8319381564436605283) + ga_sb(mem+54800,8,0)&0),mem+54400,0,0) + ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,127970185342313)&0),mem+54400,0,0) + ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,448562033255)&0),mem+54400,0,0) + ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,133480762729846)&0),mem+54400,0,0) + ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,28823076236845416)&0),mem+54400,0,0) + ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,1953393004)&0),mem+54400,0,0) + ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,8227360073151832436) + ga_put_u64_le(mem+54800,8,1702131055)&0),mem+54400,0,0) in
  let _s2 = ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,474315907427)&0),mem+54464,0,0) + ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,8319381564436605283) + ga_sb(mem+54800,8,0)&0),mem+54700,mem+54600,0) + ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,8319381564436605283) + ga_sb(mem+54800,8,0)&0),mem+54732,mem+54600,0) in
  let _s3 = ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,125823019609956)&0),mem+54432,0,2) + ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,1953719668)&0),mem+54432,0,2) + ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,474315907427)&0),mem+54432,0,2) + ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,8319381564436605283) + ga_sb(mem+54800,8,0)&0),mem+54432,0,2) + ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,127970185342313)&0),mem+54432,0,2) + ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,448562033255)&0),mem+54432,0,2) + ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,133480762729846)&0),mem+54432,0,2) + ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,28823076236845416)&0),mem+54432,0,2) + ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,1953393004)&0),mem+54432,0,2) + ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,8227360073151832436) + ga_put_u64_le(mem+54800,8,1702131055)&0),mem+54432,0,2) + ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,8316297129382275440) + ga_sb(mem+54800,8,116) + ga_sb(mem+54800,9,0)&0),mem+54432,0,2) + ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,8462949990295038320) + ga_sb(mem+54800,8,110) + ga_sb(mem+54800,9,101) + ga_sb(mem+54800,10,0)&0),mem+54432,0,2) + ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,474315907427)&0),mem+54464,mem+54432,2) in
  let _tw = ga_put_u64_le(mem+54832,0,3275074807475827759) + ga_put_u64_le(mem+54832,8,3850627595019185523) + ga_sb(mem+54832,16,106) + ga_sb(mem+54832,17,0) + ga_put_u64_le(mem+54864,0,3275074807475827759) + ga_put_u64_le(mem+54864,8,3850627595019185523) + ga_put_u64_le(mem+54864,16,126886998191978) + ga_put_u64_le(mem+54896,0,3275074807475827759) + ga_put_u64_le(mem+54896,8,3850627595019185523) + ga_put_u64_le(mem+54896,16,126886998126442) + ga_put_u64_le(mem+54928,0,3275074807475827759) + ga_put_u64_le(mem+54928,8,3850627595019185523) + ga_put_u64_le(mem+54928,16,126886997274474) in
  let _mk = sys_mkdirat((0-100), mem+54832+((_tw+_cp)&0), 493) in
  let _s4 = ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,7824750)&0),(mem+54960+(ga_put_u64_le(mem+54960,0,1953719668)&0)),mem+54864,0) + ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,7824750)&0),(mem+54960+(ga_put_u64_le(mem+54960,0,128026154263411)&0)),mem+54896,0) in
  let ffd = sys_openat((0-100), mem+54928, 577, 420) in
  let _fw = ga_put_u64_le(mem+54960,0,6876549548204912230) + ga_put_u64_le(mem+54960,8,7582505037644521830) + ga_put_u64_le(mem+54960,16,7575122936771212398) + ga_put_u64_le(mem+54960,24,2339664125348574318) + ga_put_u64_le(mem+54960,32,3539898714592132413) + ga_put_u64_le(mem+54960,40,2879797887777312) in
  let _fc = ffd >= 0 ? (sys_write(ffd, mem+54960+(_fw&0), 47) + sys_close(ffd)) : 0 in
  let _s5 = ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,121450705811556)&0),mem+54896,0,0) + ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,32777976876464228)&0),mem+54864,(mem+54992+(ga_put_u64_le(mem+54992,0,121424956763437)&0)),0) + ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,32777976876464228)&0),mem+54864,(mem+54992+(ga_put_u64_le(mem+54992,0,482671340845)&0)),0) + ga_smoke_call(mem,root_ptr,mem+54800+(ga_put_u64_le(mem+54800,0,32777976876464228)&0),mem+54928,(mem+54992+(ga_put_u64_le(mem+54992,0,121424956763437)&0)),999) in
  let _cu = sys_unlinkat((0-100),mem+54864,0) + sys_unlinkat((0-100),mem+54896,0) + sys_unlinkat((0-100),mem+54928,0) + sys_unlinkat((0-100),mem+54832,512) in
  (_s1 + _s2 + _s3 + _s4 + _s5) == 0 ? (
    let _mw = ga_put_u64_le(mem+54960,0,4993171805400160324) + ga_put_u64_le(mem+54960,8,11352995352637) in
    let _w = sys_write(1, mem+54960+(_mw&0), 14) in sys_exit(0 + ((_w+_mk+_fc+_cu)&0))
  ) : (
    let _mw = ga_put_u64_le(mem+54960,0,4993171805400160324) + ga_put_u64_le(mem+54960,8,11322762806845) in
    let _w = sys_write(2, mem+54960+(_mw&0), 14) in sys_exit(1 + ((_w+_mk+_fc+_cu)&0))
  );

effect(mmap, fs_rw, read, write, close, fstat, execve, proc, exit_group)
fn ga_do_dispatch(mem:int, argc:int, base:int, root_ptr:int) -> int =
  argc <= base ? (
    let hb = mem + 12368 in
    let _hw = ga_sb(hb,0,104) + ga_sb(hb,1,101) + ga_sb(hb,2,108) + ga_sb(hb,3,112) + ga_sb(hb,4,0) in
    ga_exec_gs(mem, root_ptr, hb + (_hw & 0), argc, base, 0)
  ) : (
    let cmd = cli_argv_ptr(base) in
    let abase = base + 1 in
    (argc > abase && ga_is_help_skip(cmd) == 0 && ga_is_help_flag(cli_argv_ptr(abase)) == 1) ? (
      let _w = sys_write(1, "Usage: scripts/gs ", 18) + sys_write(1, cmd, ga_strlen(mem + 64, cmd)) + sys_write(1, " [options]\n", 11) in
      sys_exit(0 + (_w & 0))
    ) :
    ga_is_help_cmd(cmd) == 1 ? (
      let hb = mem + 12368 in
      let _hw = ga_sb(hb,0,104) + ga_sb(hb,1,101) + ga_sb(hb,2,108) + ga_sb(hb,3,112) + ga_sb(hb,4,0) in
      ga_exec_gs(mem, root_ptr, hb + (_hw & 0), argc, argc, 0)
    ) :
    ga_is_gs_no_root(cmd) == 1 ? ga_exec_gs(mem, root_ptr, cmd, argc, abase, 0) :
    ga_is_doctor_cmd(cmd) == 1 ? (
      (argc > abase && ga_ub(cli_argv_ptr(abase), 0) == 45 && ga_is_doctor_ok(cli_argv_ptr(abase)) == 0) ? (
        let a = cli_argv_ptr(abase) in
        let _w = sys_write(2, "ERR: unknown doctor option '", 28) + sys_write(2, a, ga_strlen(mem + 64, a)) + sys_write(2, "'\n", 2) in
        sys_exit(2 + (_w & 0))
      ) : ga_exec_gs(mem, root_ptr, cmd, argc, abase, 1)
    ) :
    (ga_is_gs_root_a(cmd) == 1 || ga_is_gs_root_b(cmd) == 1) ? ga_exec_gs(mem, root_ptr, cmd, argc, abase, 1) :
    ga_is_ci_stats(cmd) == 1 ? ga_do_ci_stats(mem, argc, abase, root_ptr) :
    ga_is_apps_cmd(cmd) == 1 ? ga_exec_seed(mem, root_ptr, cmd, argc, abase, 1) :
    ga_is_pins_cmd(cmd) == 1 ? (
      let cnt = argc > abase ? (argc - abase) : 0 in
      let bad = iterate(ga_opt_guard_step, cnt, (0 - 1), abase) in
      bad >= 0 ? (
        let a = cli_argv_ptr(abase + bad) in
        let _w = sys_write(2, "ERR: unknown ", 13) + sys_write(2, cmd, ga_strlen(mem + 64, cmd)) + sys_write(2, " option '", 9) + sys_write(2, a, ga_strlen(mem + 64, a)) + sys_write(2, "'\n", 2) in
        sys_exit(2 + (_w & 0))
      ) : ga_exec_seed(mem, root_ptr, cmd, argc, abase, 0)
    ) :
    (ga_is_seed_a(cmd) == 1 || ga_is_seed_b(cmd) == 1) ? ga_exec_seed(mem, root_ptr, cmd, argc, abase, 0) :
    ga_is_canon(cmd) == 1 ? (
      (argc > abase && ga_is_canon_sub_check(cli_argv_ptr(abase)) == 1) ? ga_do_canon_check(mem, argc, abase + 1, root_ptr) : ga_do_canon(mem, argc, abase, root_ptr)
    ) :
    ga_is_test(cmd) == 1 ? ga_do_test_route(mem, argc, abase, root_ptr) :
    ga_is_run_cmd(cmd) == 1 ? ga_do_run_route(mem, argc, abase, root_ptr) :
    ga_is_replay_cmd(cmd) == 1 ? ga_do_replay(mem, argc, abase, root_ptr) :
    ga_is_dx_smoke_cmd(cmd) == 1 ? ga_do_dx_smoke(mem, root_ptr) :
    ga_is_run_sb_cmd(cmd) == 1 ? ga_do_run_sandboxed(mem, argc, abase, root_ptr) :
    ga_is_handoff_cmd(cmd) == 1 ? ga_do_handoff(mem, argc, abase, root_ptr) :
    ga_is_evolve_cmd(cmd) == 1 ? ga_do_evolve_route(mem, argc, abase, root_ptr, 0) :
    ga_is_evolve_apply_cmd(cmd) == 1 ? ga_do_evolve_route(mem, argc, abase, root_ptr, 1) :
    ga_is_impact_cmd(cmd) == 1 ? ga_do_impact_graph(mem, argc, abase, root_ptr, cmd, 0) :
    ga_is_graph_cmd(cmd) == 1 ? ga_do_impact_graph(mem, argc, abase, root_ptr, cmd, 1) :
    (ga_is_unified_a(cmd) == 1 || ga_is_unified_b(cmd) == 1) ? ga_do_unified_route(mem, argc, abase, root_ptr, cmd) :
    ga_is_sha_verify_cmd(cmd) == 1 ? (
      let _sv = ga_put_u64_le(mem+54200,0,8515522072533887091) + ga_put_u64_le(mem+54200,8,521409229413) in
      ga_do_unified_route(mem, argc, abase, root_ptr, mem+54200+(_sv&0))
    ) :
    ga_is_release_check_cmd(cmd) == 1 ? ga_do_release_check(mem, root_ptr) :
    ga_is_check(cmd) == 1 ? ga_do_check(mem, argc, abase, root_ptr) :
    (ga_is_lint(cmd) == 1 || ga_is_audit_tree_cmd(cmd) == 1 || ga_is_audit_tmp(cmd) == 1 || ga_is_exec_det(cmd) == 1) ? ga_do_lint(mem, argc, abase, root_ptr, cmd) :
    ga_is_target_route(cmd) == 1 ? ga_do_target_route(mem, argc, abase, root_ptr) :
    ga_is_infer_abi(cmd) == 1 ? ga_do_infer_abi(mem, argc, abase) :
    ga_is_dx_run(cmd) == 1 ? ga_do_dx_run(mem, argc, abase, root_ptr) :
    ga_is_dx_test(cmd) == 1 ? ga_do_dx_test(mem, argc, abase, root_ptr) :
    ga_is_opt_guard(cmd) == 1 ? ga_do_opt_guard(mem, argc, abase) :
    (
      let _w = sys_write(2, "Unknown command: ", 17) + sys_write(2, cmd, ga_strlen(mem + 64, cmd)) + sys_write(2, "\n", 1) in
      sys_exit(2 + (_w & 0))
    )
  );

effect(mmap, fs_rw, read, write, close, fstat, execve, proc, exit_group)
fn main(_argc0:int) -> int =
  let argc = cli_argc() in
  let mem = sys_mmap_rw(65536) in
  let def_root = (let _u = ga_sb(mem + 600, 0, 46) + ga_sb(mem + 600, 1, 0) in mem + 600 + (_u & 0)) in
  argc < 2 ? ga_do_dispatch(mem, argc, 1, def_root) : (
    let cmd = cli_argv_ptr(1) in
    let has_root = (argc >= 4 && ga_is_root(cli_argv_ptr(2)) == 1) ? 1 : 0 in
    let base = has_root == 1 ? 4 : 2 in
    let root_ptr = has_root == 1 ? cli_argv_ptr(3) : def_root in
    ga_is_dispatch(cmd) == 1 ? ga_do_dispatch(mem, argc, base, root_ptr) :
    (ga_is_root(cmd) == 1 && argc >= 3) ? ga_do_dispatch(mem, argc, 3, cli_argv_ptr(2)) :
    ga_is_check(cmd) == 1 ? ga_do_check(mem, argc, base, root_ptr) :
    (ga_is_lint(cmd) == 1 || ga_is_audit_tree(cmd) == 1 || ga_is_audit_tmp(cmd) == 1 || ga_is_exec_det(cmd) == 1) ? ga_do_lint(mem, argc, base, root_ptr, cmd) :
    ga_is_canon(cmd) == 1 ? (
      (argc > base && ga_is_canon_sub_check(cli_argv_ptr(base)) == 1) ? ga_do_canon_check(mem, argc, base + 1, root_ptr) : ga_do_canon(mem, argc, base, root_ptr)
    ) :
    ga_is_target_route(cmd) == 1 ? ga_do_target_route(mem, argc, base, root_ptr) :
    ga_is_test(cmd) == 1 ? ga_do_test(mem, argc, base, root_ptr) :
    ga_is_infer_abi(cmd) == 1 ? ga_do_infer_abi(mem, argc, base) :
    ga_is_dx_run(cmd) == 1 ? ga_do_dx_run(mem, argc, base, root_ptr) :
    ga_is_dx_test(cmd) == 1 ? ga_do_dx_test(mem, argc, base, root_ptr) :
    ga_is_opt_guard(cmd) == 1 ? ga_do_opt_guard(mem, argc, base) :
    ga_do_dispatch(mem, argc, 1, def_root)
  );
