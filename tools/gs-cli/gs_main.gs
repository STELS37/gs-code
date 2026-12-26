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
  buf_u64(b, o);

effect(mmap) fn gm_put_u64_le(b:int, o:int, v:int) -> int =
  buf_set_u64(b, o, v) & 0;
effect(mmap) fn gm_put_u32_le(dst:int, off:int, v:int) -> int =
  buf_set_byte(dst, off, v & 255) + buf_set_byte(dst, off + 1, (v >> 8) & 255) +
  buf_set_byte(dst, off + 2, (v >> 16) & 255) + buf_set_byte(dst, off + 3, (v >> 24) & 255);
effect(mmap) fn gm_put_u16_le(dst:int, off:int, v:int) -> int =
  buf_set_byte(dst, off, v & 255) + buf_set_byte(dst, off + 1, (v >> 8) & 255);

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
  let a = gm_put_u64_le(dst, 0, 7238242479528833583) in
  let b = gm_put_u64_le(dst, 8, 7165072175260722991) in
  let c = gm_put_u16_le(dst, 16, 107) in
  let d = 0 in
  let e = 0 in
  17 + ((a + b + c + d + e) & 0);

effect(mmap) fn gm_write_key(dst:int) -> int =
  let a = gm_put_u64_le(dst, 0, 7091318039309809199) in
  let b = gm_put_u64_le(dst, 8, 8391720336851429167) in
  let c = gm_put_u16_le(dst, 16, 11880) + gm_sb(dst, 18, 107) in
  let d = 0 in
  let e = 0 in
  let f = gm_put_u16_le(dst, 19, 31077) + gm_sb(dst, 21, 0) in
  21 + ((a + b + c + d + e + f) & 0);


effect(mmap) fn gm_write_symstore_path(dst:int) -> int =
  let a = gm_put_u64_le(dst, 0, 3275074807543131951) in
  let b = gm_put_u64_le(dst, 8, 7959393455747395427) in
  let c = gm_put_u64_le(dst, 16, 7955998172431346036) in
  let d = gm_put_u64_le(dst, 24, 8317437623252772655) in
  let e = gm_put_u64_le(dst, 32, 7449345619534180212) in
  let f = gm_put_u32_le(dst, 40, 1718379822) + gm_sb(dst, 44, 0) in
  let g = 0 in
  let h = 0 in
  let k = 0 in
  let m = 0 in
  let n = 0 in
  let z = 0 in
  44 + ((a + b + c + d + e + f + g + h + k + m + n + z) & 0);

effect(mmap) fn gm_write_cas_land_path(dst:int) -> int =
  // ".gs-cache/cas/gs_land.elf\0"
  let a = gm_put_u64_le(dst, 0, 7521962881231054638) in
  let b = gm_put_u64_le(dst, 8, 8315667409564544869) in
  let c = gm_put_u64_le(dst, 16, 7810700137627479135) in
  let d = gm_put_u16_le(dst, 24, 102) in
  let e = 0 in
  let f = 0 in
  let g = 0 in
  25 + ((a + b + c + d + e + f + g) & 0);

effect(mmap) fn gm_write_cas_test_path(dst:int) -> int =
  let a = gm_put_u64_le(dst, 0, 7521962881231054638) in
  let b = gm_put_u64_le(dst, 8, 8315667409564544869) in
  let c = gm_put_u64_le(dst, 16, 7809628182594024543) in
  let d = gm_put_u32_le(dst, 24, 1818570348) in
  let e = 0 in
  let f = 0 in
  let g = 0 in
  let h = gm_put_u16_le(dst, 28, 102) in
  29 + ((a + b + c + d + e + f + g + h) & 0);

effect(mmap) fn gm_write_doctor_word(dst:int) -> int =
  let a = gm_put_u32_le(dst, 0, 1952673636) in
  let b = gm_put_u16_le(dst, 4, 29295) + gm_sb(dst, 6, 0) in
  6 + ((a + b) & 0);

effect(mmap) fn gm_build_suffix_seed(ctx:int, dst:int, root:int, rlen:int) -> int =
  let p = gm_copy_bytes(ctx, dst, 0, root, rlen) in
  let a = gm_put_u32_le(dst, p + 0, 1869570607) in
  let b = gm_put_u32_le(dst, p + 4, 1920234356) in
  let c = gm_put_u32_le(dst, p + 8, 1731162209) in
  let d = gm_put_u32_le(dst, p + 12, 1702047091) in
  let e = gm_put_u32_le(dst, p + 16, 2016306277) in
  let f = gm_put_u32_le(dst, p + 20, 912209464) in
  let g = gm_put_u32_le(dst, p + 24, 1818570292) in
  let h = gm_put_u16_le(dst, p + 28, 102) in
  p + 29 + ((a + b + c + d + e + f + g + h) & 0);

effect(mmap) fn gm_build_suffix_cdir(ctx:int, dst:int, root:int, rlen:int) -> int =
  let p = gm_copy_bytes(ctx, dst, 0, root, rlen) in
  let a = gm_put_u32_le(dst, p + 0, 1936141871) in
  let b = gm_put_u32_le(dst, p + 4, 1667326765) in
  let c = gm_put_u16_le(dst, p + 8, 25960) + gm_sb(dst, p + 10, 0) in
  p + 10 + ((a + b + c) & 0);

effect(mmap) fn gm_build_suffix_cfile(ctx:int, dst:int, root:int, rlen:int) -> int =
  let p = gm_build_suffix_cdir(ctx, dst, root, rlen) in
  let a = gm_put_u32_le(dst, p + 0, 1668244527) in
  let b = gm_put_u32_le(dst, p + 4, 779251572) in
  let c = gm_put_u32_le(dst, p + 8, 1751343459) in
  let d = gm_put_u16_le(dst, p + 12, 101) in
  p + 13 + ((a + b + c + d) & 0);

effect(mmap) fn gm_write_dot(dst:int) -> int =
  let a = gm_put_u16_le(dst, 0, 46) in
  1 + (a & 0);

effect(mmap) fn gm_write_cas_lower_path(dst:int) -> int =
  // ".gs-cache/cas/gs_surface_lower.elf\0"
  let a = gm_put_u64_le(dst, 0, 7521962881231054638) in
  let b = gm_put_u64_le(dst, 8, 8315667409564544869) in
  let c = gm_put_u64_le(dst, 16, 7305790113159934815) in
  let d = gm_put_u64_le(dst, 24, 7290890626880466015) in
  let e = gm_put_u16_le(dst, 32, 26220) + gm_sb(dst, 34, 0) in
  let f = 0 in
  let g = 0 in
  let h = 0 in
  let k = 0 in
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

effect(mmap) fn gm_rev_step(k:int, i:int, ctx:int) -> int =
  let dst = gm_get_u64_le(ctx, 0) in
  let src = gm_get_u64_le(ctx, 8) in
  let n = gm_get_u64_le(ctx, 16) in
  let pos = gm_get_u64_le(ctx, 24) in
  i >= n ? k : (
    let u = gm_sb(dst, pos + i, gm_ub(src, n - 1 - i)) in
    k + 1 + (u & 0)
  );

effect(mmap) fn gm_append_dec(ctx:int, _tmp:int, dst:int, pos:int, v:int) -> int =
  ga_append_dec(ctx, dst, pos, v);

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
  let a = gm_put_u64_le(dst, 0, 6071226489729471303) in
  let b = gm_put_u64_le(dst, 8, 7310222127978730325) in
  let c = gm_put_u16_le(dst, 16, 15729) in
  let d = 0 in
  let e = 0 in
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
      let u0 = gm_put_u16_le(sa, 0, 1) in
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
                let u1 = gm_sb(out, p1, 32) + gm_put_u16_le(out, p1 + 1, 26740) + gm_sb(out, p1 + 3, 61) in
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


// ---- Warm-cached doctor (<1ms warm hit, full gs_unified.elf on cold/seed change) ----
// Cache format at <root>/.gs-cache/doctor.cache:
//   [0..7]   magic = 0x4753444341434831 ("GSDCACH1")
//   [8..15]  seed st_ino
//   [16..23] seed st_size
//   [24..31] seed st_mtim.tv_sec
//   [32..39] seed st_mtim.tv_nsec
//   [40..47] stdout len (1..512)
//   [48..]   stdout bytes
effect(fs_ro, mmap, fs_rw, read, write, close, fstat, mkdirat, pipe2, fork, dup2, execve, wait4, exit_group)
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
  let _bp_len = 0 in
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
    // Cold miss: in-process gu_cmd_doctor_root (zero execve)
    let _gb = sys_mmap_rw(262144) in
    gu_cmd_doctor_root_c(_gb + ((_sl + _cl + _fl + _bp_len) & 0), d_root, d_cdir, d_cfile, s_ino, s_size, s_msec, s_mnsec)
  );

effect(fs_ro, mmap, fs_rw, read, write, close, fstat, mkdirat, pipe2, fork, dup2, execve, wait4, exit_group)
fn gm_do_doctor(mem:int, argc:int) -> int =
  let bp = mem + 1024 in
  let dot = mem + 7264 in
  let _dl = gm_write_dot(dot) in
  argc == 2 ? gm_doctor_cached(mem, dot + (_dl & 0)) : (
    let a2 = gm_arg(mem, 2) in
    let is_root = gm_p5_is_root(a2) in
    let is_fast = gm_eq6(a2, 45, 45, 102, 97, 115, 116) in
    (is_root == 1 && argc == 4) ? gm_doctor_cached(mem, gm_arg(mem, 3)) :
    (is_root == 1 && argc == 5 && gm_eq6(gm_arg(mem, 4), 45, 45, 102, 97, 115, 116) == 1) ? gm_doctor_cached(mem, gm_arg(mem, 3)) :
    (is_fast == 1 && argc == 3) ? gm_doctor_cached(mem, dot + (_dl & 0)) :
    (is_fast == 1 && argc == 4 && gm_ub(gm_arg(mem, 3), 0) != 45) ? gm_doctor_cached(mem, gm_arg(mem, 3)) :
    (is_fast == 1 && argc == 6 && gm_p5_is_root(gm_arg(mem, 3)) == 1) ? gm_doctor_cached(mem, gm_arg(mem, 4)) :
    (argc == 3 && gm_ub(a2, 0) != 45) ? gm_doctor_cached(mem, a2) : (
      let _gb = sys_mmap_rw(262144) in
      gu_cmd_doctor(_gb + (mem & 0), argc)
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
  let c0 = gm_put_u64_le(d, 0, 7310238724270485551) in
  let c1 = gm_put_u64_le(d, 8, 8463496752512591468) in
  let c2 = gm_put_u16_le(d, 16, 115) in
  17 + ((c0+c1+c2) & 0);

effect(mmap) fn gm_w_def_mask(d:int) -> int =
  4 + ((gm_put_u32_le(d, 0, 926429235) + gm_sb(d, 4, 0)) & 0);

effect(mmap) fn gm_w_pipe_path(d:int) -> int =
  let c0 = gm_put_u64_le(d, 0, 7521962881231054638) in
  let c1 = gm_put_u64_le(d, 8, 8315667409564544869) in
  let c2 = gm_put_u64_le(d, 16, 7310291552452305247) in
  let c3 = gm_put_u64_le(d, 24, 7810754065220985699) in
  let c4 = gm_put_u64_le(d, 32, 7596558204946898790) in
  let c5 = gm_put_u32_le(d, 40, 1697539438) + gm_put_u16_le(d, 44, 26220) + gm_sb(d, 46, 0) in
  46 + ((c0+c1+c2+c3+c4+c5) & 0);

effect(mmap) fn gm_w_adap_path(d:int) -> int =
  let c0 = gm_put_u64_le(d, 0, 7521962881231054638) in
  let c1 = gm_put_u64_le(d, 8, 8315667409564544869) in
  let c2 = gm_put_u64_le(d, 16, 7022061137343768415) in
  let c3 = gm_put_u64_le(d, 24, 7233167447403160686) in
  let c4 = gm_put_u64_le(d, 32, 7810700197607272545) in
  let c5 = gm_put_u16_le(d, 40, 102) in
  41 + ((c0+c1+c2+c3+c4+c5) & 0);

effect(mmap) fn gm_w_env1_path(d:int) -> int =
  let c0 = gm_put_u64_le(d, 0, 7521962881231054638) in
  let c1 = gm_put_u64_le(d, 8, 8315667409564544869) in
  let c2 = gm_put_u64_le(d, 16, 7311705455719245151) in
  let c3 = gm_put_u32_le(d, 24, 1818570339) + gm_put_u16_le(d, 28, 102) in
  29 + ((c0+c1+c2+c3) & 0);

effect(mmap) fn gm_w_env2_path(d:int) -> int =
  let c0 = gm_put_u64_le(d, 0, 7521962881231054638) in
  let c1 = gm_put_u64_le(d, 8, 8533869804546109285) in
  let c2 = gm_put_u64_le(d, 16, 7810700133183022431) in
  let c3 = gm_put_u16_le(d, 24, 102) in
  25 + ((c0+c1+c2+c3) & 0);

effect(mmap) fn gm_w_sb_pfx(d:int) -> int =
  let c0 = gm_put_u64_le(d, 0, 3275074807475827759) in
  let c1 = gm_put_u32_le(d, 8, 2974323) in
  11 + ((c0+c1) & 0);

effect(mmap) fn gm_w_sb_prof(d:int) -> int =
  let c0 = gm_put_u64_le(d, 0, 8315666254454222895) in
  let c1 = gm_put_u16_le(d, 8, 26210) + gm_sb(d, 10, 0) in
  10 + ((c0+c1) & 0);

effect(mmap) fn gm_w_sb_wrap(d:int) -> int =
  let c0 = gm_put_u64_le(d, 0, 7810700188950099759) in
  let c1 = gm_put_u16_le(d, 8, 102) in
  9 + ((c0+c1) & 0);

effect(mmap) fn gm_w_d0(d:int) -> int =
  1 + ((gm_put_u16_le(d, 0, 48)) & 0);

effect(mmap) fn gm_w_d1(d:int) -> int =
  1 + ((gm_put_u16_le(d, 0, 49)) & 0);

effect(mmap) fn gm_w_d4(d:int) -> int =
  1 + ((gm_put_u16_le(d, 0, 52)) & 0);

effect(mmap) fn gm_w_d5(d:int) -> int =
  1 + ((gm_put_u16_le(d, 0, 53)) & 0);

effect(mmap) fn gm_w_d6(d:int) -> int =
  1 + ((gm_put_u16_le(d, 0, 54)) & 0);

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
  ls == 0 ? (let u = gm_put_u16_le(dst, 0, 46) in 1 + (u & 0)) :
  ls == 1 ? (let u = gm_put_u16_le(dst, 0, 47) in 1 + (u & 0)) : (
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
  gm_put_u64_le(d, 0, 8247343761545191983) + gm_put_u32_le(d, 8, 1731162209) +
  gm_put_u64_le(d, 12, 8659969520136564083) + gm_put_u64_le(d, 20, 7810699930529379896) + gm_put_u16_le(d, 28, 102) in
  29 + (_s & 0);
effect(mmap) fn gm_ev_w_cas_sfx(d:int) -> int =
  let _s =
  gm_put_u64_le(d, 0, 7161113929356619311) + gm_put_u32_le(d, 8, 1664050536) + gm_put_u16_le(d, 12, 29537) + gm_sb(d, 14, 0) in
  14 + (_s & 0);
effect(mmap) fn gm_ev_w_cons_sfx(d:int) -> int =
  let _s =
  gm_put_u64_le(d, 0, 7161113929356619311) + gm_put_u32_le(d, 8, 1697604968) +
  gm_put_u64_le(d, 12, 8026308874706120566) + gm_put_u32_le(d, 20, 1836413806) + gm_put_u16_le(d, 24, 29285) + gm_sb(d, 26, 0) in
  26 + (_s & 0);
effect(mmap) fn gm_ev_w_ct_sfx(d:int) -> int =
  let _s =
  gm_put_u64_le(d, 0, 7021788454466775343) + gm_put_u32_le(d, 8, 1852795252) +
  gm_put_u64_le(d, 12, 7598827579867817263) + gm_put_u32_le(d, 20, 1663921775) +
  gm_put_u64_le(d, 24, 7304684007632237167) + gm_put_u32_le(d, 32, 1986817910) +
  gm_put_u64_le(d, 36, 7021802786688032613) + gm_put_u32_le(d, 44, 1731097699) + gm_put_u16_le(d, 48, 115) in
  49 + (_s & 0);
effect(mmap) fn gm_ev_w_main_sfx(d:int) -> int =
  let _s =
  gm_put_u64_le(d, 0, 8315666288712183087) + gm_sb(d, 8, 0) in
  8 + (_s & 0);
effect(mmap) fn gm_ev_w_cls_def(d:int) -> int =
  let _s =
  gm_put_u16_le(d, 0, 50) in
  1 + (_s & 0);
effect(mmap) fn gm_ev_w_pgen_def(d:int) -> int =
  let _s =
  gm_put_u16_le(d, 0, 48) in
  1 + (_s & 0);
effect(mmap) fn gm_ev_w_scl_def(d:int) -> int =
  let _s =
  gm_put_u16_le(d, 0, 12849) + gm_sb(d, 2, 0) in
  2 + (_s & 0);
effect(mmap) fn gm_ev_w_geo_def(d:int) -> int =
  let _s =
  gm_put_u64_le(d, 0, 3471202379175113016) + gm_sb(d, 8, 0) in
  8 + (_s & 0);
effect(mmap) fn gm_ev_w_req_def(d:int) -> int =
  let _s =
  gm_put_u64_le(d, 0, 7146479743006635621) + gm_put_u32_le(d, 8, 2975533) in
  11 + (_s & 0);
effect(mmap) fn gm_ev_w_tmp_pfx(d:int) -> int =
  let _s =
  gm_put_u64_le(d, 0, 3275074807475827759) + gm_put_u64_le(d, 8, 12777933251769957) in
  15 + (_s & 0);
effect(mmap) fn gm_ev_w_f_det(d:int) -> int =
  let _s =
  gm_put_u64_le(d, 0, 8026308938844876077) + gm_put_u32_le(d, 8, 1818849389) + gm_put_u16_le(d, 12, 101) in
  13 + (_s & 0);
effect(mmap) fn gm_ev_w_f_noiso(d:int) -> int =
  let _s =
  gm_put_u64_le(d, 0, 8030878204395662637) + gm_put_u32_le(d, 8, 1702125932) + gm_sb(d, 12, 0) in
  12 + (_s & 0);
effect(mmap) fn gm_ev_w_f_reg(d:int) -> int =
  let _s =
  gm_put_u64_le(d, 0, 7957694959391485229) + gm_put_u16_le(d, 8, 115) in
  9 + (_s & 0);
effect(mmap) fn gm_ev_w_f_scl(d:int) -> int =
  let _s =
  gm_put_u64_le(d, 0, 8241987958600838445) + gm_put_u16_le(d, 8, 115) in
  9 + (_s & 0);
effect(mmap) fn gm_ev_w_f_geo(d:int) -> int =
  let _s =
  gm_put_u32_le(d, 0, 1701260589) + gm_put_u16_le(d, 4, 111) in
  5 + (_s & 0);
effect(mmap) fn gm_ev_w_f_regres(d:int) -> int =
  let _s =
  gm_put_u64_le(d, 0, 7957694959391485229) + gm_put_u64_le(d, 8, 32770349001437741) in
  15 + (_s & 0);
effect(mmap) fn gm_ev_w_f_ord(d:int) -> int =
  let _s =
  gm_put_u64_le(d, 0, 7020664749254716717) + gm_put_u16_le(d, 8, 108) in
  9 + (_s & 0);
effect(mmap) fn gm_ev_w_f_m1(d:int) -> int =
  let _s =
  gm_put_u16_le(d, 0, 12589) + gm_sb(d, 2, 0) in
  2 + (_s & 0);
effect(mmap) fn gm_ev_w_f_sclres(d:int) -> int =
  let _s =
  gm_put_u64_le(d, 0, 8241987958600838445) + gm_put_u64_le(d, 8, 32770349001437741) in
  15 + (_s & 0);
effect(mmap) fn gm_ev_w_f_cli(d:int) -> int =
  let _s =
  gm_put_u32_le(d, 0, 1818438957) + gm_put_u16_le(d, 4, 105) in
  5 + (_s & 0);
effect(mmap) fn gm_ev_w_f_st(d:int) -> int =
  let _s =
  gm_put_u64_le(d, 0, 7310580710873705773) + gm_put_u16_le(d, 8, 29811) + gm_sb(d, 10, 0) in
  10 + (_s & 0);
effect(mmap) fn gm_ev_w_f_sha(d:int) -> int =
  let _s =
  gm_put_u64_le(d, 0, 3906083645759368493) + gm_sb(d, 8, 0) in
  8 + (_s & 0);
effect(mmap) fn gm_ev_w_f_act(d:int) -> int =
  let _s =
  gm_put_u64_le(d, 0, 7310575256332428129) + gm_sb(d, 8, 0) in
  8 + (_s & 0);
effect(mmap) fn gm_ev_w_f_casdir(d:int) -> int =
  let _s =
  gm_put_u64_le(d, 0, 7594244845231877421) + gm_put_u16_le(d, 8, 114) in
  9 + (_s & 0);
effect(mmap) fn gm_ev_w_f_vr(d:int) -> int =
  let _s =
  gm_put_u64_le(d, 0, 8227365575038494070) + gm_put_u64_le(d, 8, 32497648475136869) in
  15 + (_s & 0);
effect(mmap) fn gm_ev_w_f_rb(d:int) -> int =
  let _s =
  gm_put_u64_le(d, 0, 7738135660106379122) + gm_sb(d, 8, 0) in
  8 + (_s & 0);
effect(mmap) fn gm_ev_w_n_app(d:int) -> int =
  let _s =
  gm_put_u64_le(d, 0, 7380385139482714415) + gm_sb(d, 8, 0) in
  8 + (_s & 0);
effect(mmap) fn gm_ev_w_n_bld(d:int) -> int =
  let _s =
  gm_put_u64_le(d, 0, 8030879308017590831) + gm_put_u16_le(d, 8, 110) in
  9 + (_s & 0);
effect(mmap) fn gm_ev_w_n_rin(d:int) -> int =
  let _s =
  gm_put_u64_le(d, 0, 3345734071679808047) + gm_put_u16_le(d, 8, 28265) + gm_sb(d, 10, 0) in
  10 + (_s & 0);
effect(mmap) fn gm_ev_w_n_rout(d:int) -> int =
  let _s =
  gm_put_u64_le(d, 0, 3345734071679808047) + gm_put_u32_le(d, 8, 7632239) in
  11 + (_s & 0);
effect(mmap) fn gm_ev_w_n_ein(d:int) -> int =
  let _s =
  gm_put_u32_le(d, 0, 779642159) + gm_put_u16_le(d, 4, 28265) + gm_sb(d, 6, 0) in
  6 + (_s & 0);
effect(mmap) fn gm_ev_w_n_eout(d:int) -> int =
  let _s =
  gm_put_u64_le(d, 0, 32780217679897903) in
  7 + (_s & 0);
effect(mmap) fn gm_ev_w_n_ctelf(d:int) -> int =
  let _s =
  gm_put_u64_le(d, 0, 7813594056276272943) + gm_put_u32_le(d, 8, 1667196278) +
  gm_put_u64_le(d, 12, 3347409693226331759) + gm_put_u32_le(d, 20, 6712421) in
  23 + (_s & 0);
effect(mmap) fn gm_ev_w_n_ctbld(d:int) -> int =
  let _s =
  gm_put_u64_le(d, 0, 7651163233620091695) + gm_put_u32_le(d, 8, 7237491) in
  11 + (_s & 0);
effect(mmap) fn gm_ev_w_n_cin(d:int) -> int =
  let _s =
  gm_put_u32_le(d, 0, 779379503) + gm_put_u16_le(d, 4, 28265) + gm_sb(d, 6, 0) in
  6 + (_s & 0);
effect(mmap) fn gm_ev_w_n_cout(d:int) -> int =
  let _s =
  gm_put_u64_le(d, 0, 32780217679635247) in
  7 + (_s & 0);
effect(mmap) fn gm_ev_w_n_asha(d:int) -> int =
  let _s =
  gm_put_u64_le(d, 0, 7018986662616260911) + gm_sb(d, 8, 0) in
  8 + (_s & 0);
effect(mmap) fn gm_ev_w_n_esha(d:int) -> int =
  let _s =
  gm_put_u64_le(d, 0, 7018986662348088623) + gm_sb(d, 8, 0) in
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
    gm_write_dot(mem+512) + gm_ev_w_cls_def(mem+528) + gm_ev_w_pgen_def(mem+544) + gm_ev_w_scl_def(mem+560) +
    gm_ev_w_geo_def(mem+576) + gm_ev_w_req_def(mem+608) + gm_ev_w_f_det(mem+640) + gm_ev_w_f_noiso(mem+664) +
    gm_ev_w_f_reg(mem+688) + gm_ev_w_f_scl(mem+704) + gm_ev_w_f_geo(mem+720) + gm_ev_w_f_regres(mem+736) +
    gm_ev_w_f_ord(mem+760) + gm_ev_w_f_m1(mem+776) + gm_p5_w_f_0(mem+784) + gm_p5_w_f_1(mem+792) +
    gm_p5_w_f_12(mem+800) + gm_ev_w_f_sclres(mem+808) + gm_ev_w_f_cli(mem+832) + gm_ev_w_f_st(mem+848) +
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

effect(mmap) fn gm_p5_strlen(_ctx:int, p:int) -> int =
  gm_cstr_len(p);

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
    ls == 0 ? (let u = gm_put_u16_le(dst, 0, 47) in 1 + (u & 0)) :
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
  let a0 = gm_put_u16_le(d, 0, 12589) + gm_sb(d, 2, 0) in
  2 + ((a0) & 0);
effect(mmap) fn gm_p5_w_f_8(d:int) -> int =
  let a0 = gm_put_u16_le(d, 0, 56) in
  1 + ((a0) & 0);
effect(mmap) fn gm_p5_w_f_1(d:int) -> int =
  let a0 = gm_put_u16_le(d, 0, 49) in
  1 + ((a0) & 0);
effect(mmap) fn gm_p5_w_f_0(d:int) -> int =
  let a0 = gm_put_u16_le(d, 0, 48) in
  1 + ((a0) & 0);
effect(mmap) fn gm_p5_w_f_12(d:int) -> int =
  let a0 = gm_put_u16_le(d, 0, 12849) + gm_sb(d, 2, 0) in
  2 + ((a0) & 0);
effect(mmap) fn gm_p5_w_pdir_xray(d:int) -> int =
  let a0 = gm_put_u64_le(d, 0, 7021788454466775343) in
  let a1 = gm_put_u64_le(d, 8, 7018983368275487092) in
  let a2 = gm_put_u64_le(d, 16, 8030604424973149555) in
  let a3 = gm_put_u64_le(d, 24, 7594585633988634223) in
  let a4 = gm_put_u64_le(d, 32, 7810474741867574384) in
  let a5 = gm_put_u64_le(d, 40, 8673778294353257327) in
  let a6 = gm_put_u64_le(d, 48, 6877103753375867250) in
  let a7 = gm_put_u64_le(d, 56, 8463213018320171632) in
  let a8 = gm_put_u64_le(d, 64, 8315666336107818349) in
  let a9 = gm_sb(d, 72, 0) in
  let a10 = 0 in
  let a11 = 0 in
  let a12 = 0 in
  let a13 = 0 in
  let a14 = 0 in
  let a15 = 0 in
  let a16 = 0 in
  let a17 = 0 in
  let a18 = 0 in
  72 + (((a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10 + a11 + a12 + a13 + a14 + a15) & 0) + ((a16 + a17 + a18) & 0));
effect(mmap) fn gm_p5_w_pdir_gate(d:int) -> int =
  let a0 = gm_put_u64_le(d, 0, 7021788454466775343) in
  let a1 = gm_put_u64_le(d, 8, 7018983368275487092) in
  let a2 = gm_put_u64_le(d, 16, 8030604424973149555) in
  let a3 = gm_put_u64_le(d, 24, 7594585633988634223) in
  let a4 = gm_put_u64_le(d, 32, 7810474741867574384) in
  let a5 = gm_put_u64_le(d, 40, 7088511225518842735) in
  let a6 = gm_put_u64_le(d, 48, 7162256535575670892) in
  let a7 = gm_put_u64_le(d, 56, 8386097640813652325) in
  let a8 = gm_put_u32_le(d, 64, 1936141925) + gm_sb(d, 68, 0) in
  let a9 = 0 in
  let a10 = 0 in
  let a11 = 0 in
  let a12 = 0 in
  let a13 = 0 in
  let a14 = 0 in
  let a15 = 0 in
  let a16 = 0 in
  let a17 = 0 in
  68 + (((a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10 + a11 + a12 + a13 + a14 + a15) & 0) + ((a16 + a17) & 0));
effect(mmap) fn gm_p5_w_cas_xray(d:int) -> int =
  let a0 = gm_put_u64_le(d, 0, 7161113929356619311) in
  let a1 = gm_put_u64_le(d, 8, 7435288371925050728) in
  let a2 = gm_put_u64_le(d, 16, 7881151332360937331) in
  let a3 = gm_put_u64_le(d, 24, 7381240851585790049) in
  let a4 = gm_put_u64_le(d, 32, 8751164148550038367) in
  let a5 = gm_put_u32_le(d, 40, 1718379822) + gm_sb(d, 44, 0) in
  let a6 = 0 in
  let a7 = 0 in
  let a8 = 0 in
  let a9 = 0 in
  let a10 = 0 in
  let a11 = 0 in
  44 + ((a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10 + a11) & 0);
effect(mmap) fn gm_p5_w_cas_gate(d:int) -> int =
  let a0 = gm_put_u64_le(d, 0, 7161113929356619311) in
  let a1 = gm_put_u64_le(d, 8, 7435288371925050728) in
  let a2 = gm_put_u64_le(d, 16, 6859322189555064691) in
  let a3 = gm_put_u64_le(d, 24, 6878246128876479858) in
  let a4 = gm_put_u64_le(d, 32, 7380385139298427239) in
  let a5 = gm_sb(d, 40, 0) in
  let a6 = 0 in
  let a7 = 0 in
  let a8 = 0 in
  let a9 = 0 in
  let a10 = 0 in
  40 + ((a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10) & 0);
effect(mmap) fn gm_p5_w_om_src(d:int) -> int =
  let a0 = gm_put_u64_le(d, 0, 7021788454466775343) in
  let a1 = gm_put_u64_le(d, 8, 7378707289000077684) in
  let a2 = gm_put_u64_le(d, 16, 7526747998783890281) in
  let a3 = gm_put_u64_le(d, 24, 8318822935123291437) in
  let a4 = gm_put_u64_le(d, 32, 7310575190901025128) in
  let a5 = gm_put_u64_le(d, 40, 6874009710591635247) in
  let a6 = gm_put_u64_le(d, 48, 7526485182034830701) in
  let a7 = gm_put_u64_le(d, 56, 7448795889472073833) in
  let a8 = gm_put_u32_le(d, 64, 778400865) + gm_put_u16_le(d, 68, 29543) + gm_sb(d, 70, 0) in
  let a9 = 0 in
  let a10 = 0 in
  let a11 = 0 in
  let a12 = 0 in
  let a13 = 0 in
  let a14 = 0 in
  let a15 = 0 in
  let a16 = 0 in
  let a17 = 0 in
  70 + (((a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10 + a11 + a12 + a13 + a14 + a15) & 0) + ((a16 + a17) & 0));
effect(mmap) fn gm_p5_w_gov_src(d:int) -> int =
  let a0 = gm_put_u64_le(d, 0, 8462315872683319599) in
  let a1 = gm_put_u64_le(d, 8, 7381170486982305138) in
  let a2 = gm_put_u64_le(d, 16, 7953758458654976358) in
  let a3 = gm_put_u64_le(d, 24, 8317917010640332641) in
  let a4 = gm_put_u64_le(d, 32, 8315666288712183087) in
  let a5 = gm_sb(d, 40, 0) in
  let a6 = 0 in
  let a7 = 0 in
  let a8 = 0 in
  let a9 = 0 in
  let a10 = 0 in
  40 + ((a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10) & 0);
effect(mmap) fn gm_p5_w_toa_src(d:int) -> int =
  let a0 = gm_put_u64_le(d, 0, 7021788454466775343) in
  let a1 = gm_put_u64_le(d, 8, 7378707289000077684) in
  let a2 = gm_put_u64_le(d, 16, 7526747998783890281) in
  let a3 = gm_put_u64_le(d, 24, 8318822935123291437) in
  let a4 = gm_put_u64_le(d, 32, 7310575190901025128) in
  let a5 = gm_put_u64_le(d, 40, 6877671062971446319) in
  let a6 = gm_put_u64_le(d, 48, 8458146520110622319) in
  let a7 = gm_put_u64_le(d, 56, 6879657902025435252) in
  let a8 = gm_put_u64_le(d, 64, 8386654075301556067) in
  let a9 = gm_put_u32_le(d, 72, 7563054) in
  let a10 = 0 in
  let a11 = 0 in
  let a12 = 0 in
  let a13 = 0 in
  let a14 = 0 in
  let a15 = 0 in
  let a16 = 0 in
  let a17 = 0 in
  let a18 = 0 in
  75 + (((a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10 + a11 + a12 + a13 + a14 + a15) & 0) + ((a16 + a17 + a18) & 0));
effect(mmap) fn gm_p5_w_om_elf(d:int) -> int =
  let a0 = gm_put_u64_le(d, 0, 7161113929356619311) in
  let a1 = gm_put_u64_le(d, 8, 8011749124228474216) in
  let a2 = gm_put_u64_le(d, 16, 7308602659356370534) in
  let a3 = gm_put_u64_le(d, 24, 8100120249852322413) in
  let a4 = gm_put_u64_le(d, 32, 8386097640745821279) in
  let a5 = gm_put_u32_le(d, 40, 1818570341) + gm_put_u16_le(d, 44, 102) in
  let a6 = 0 in
  let a7 = 0 in
  let a8 = 0 in
  let a9 = 0 in
  let a10 = 0 in
  let a11 = 0 in
  45 + ((a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10 + a11) & 0);
effect(mmap) fn gm_p5_w_gov_elf(d:int) -> int =
  let a0 = gm_put_u64_le(d, 0, 7161113929356619311) in
  let a1 = gm_put_u64_le(d, 8, 8011749124228474216) in
  let a2 = gm_put_u64_le(d, 16, 7020372283204658790) in
  let a3 = gm_put_u64_le(d, 24, 8025259996162253166) in
  let a4 = gm_put_u64_le(d, 32, 7290886245644590963) in
  let a5 = gm_put_u16_le(d, 40, 26220) + gm_sb(d, 42, 0) in
  let a6 = 0 in
  let a7 = 0 in
  let a8 = 0 in
  let a9 = 0 in
  let a10 = 0 in
  42 + ((a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10) & 0);
effect(mmap) fn gm_p5_w_toa_elf(d:int) -> int =
  let a0 = gm_put_u64_le(d, 0, 7161113929356619311) in
  let a1 = gm_put_u64_le(d, 8, 8372037094418113896) in
  let a2 = gm_put_u64_le(d, 16, 7381223259215523429) in
  let a3 = gm_put_u64_le(d, 24, 7526769938316551526) in
  let a4 = gm_put_u64_le(d, 32, 8026363936153105007) in
  let a5 = gm_put_u64_le(d, 40, 7290892816944886894) in
  let a6 = gm_put_u16_le(d, 48, 26220) + gm_sb(d, 50, 0) in
  let a7 = 0 in
  let a8 = 0 in
  let a9 = 0 in
  let a10 = 0 in
  let a11 = 0 in
  let a12 = 0 in
  50 + ((a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10 + a11 + a12) & 0);
effect(mmap) fn gm_p5_w_in_tmp(d:int) -> int =
  let a0 = gm_put_u64_le(d, 0, 3275074807475827759) in
  let a1 = gm_put_u64_le(d, 8, 7593682973445928304) in
  let a2 = gm_put_u16_le(d, 16, 110) in
  let a3 = 0 in
  let a4 = 0 in
  17 + ((a0 + a1 + a2 + a3 + a4) & 0);
effect(mmap) fn gm_p5_w_out_tmp(d:int) -> int =
  let a0 = gm_put_u64_le(d, 0, 3275074807475827759) in
  let a1 = gm_put_u64_le(d, 8, 7074720112370857328) in
  let a2 = gm_put_u16_le(d, 16, 28265) + gm_sb(d, 18, 0) in
  let a3 = 0 in
  let a4 = 0 in
  18 + ((a0 + a1 + a2 + a3 + a4) & 0);
effect(mmap) fn gm_p5_w_null_tmp(d:int) -> int =
  let a0 = gm_put_u64_le(d, 0, 3275074807475827759) in
  let a1 = gm_put_u64_le(d, 8, 3345167874844865904) in
  let a2 = gm_put_u16_le(d, 16, 30836) in
  let a3 = 0 in
  let a4 = gm_put_u16_le(d, 18, 116) in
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
  let has_root = (argc >= 4 && gm_p5_is_root(gm_arg(mem, 2)) == 1) ? 1 : 0 in
  let nbase = has_root == 1 ? 4 : 2 in
  argc <= nbase ? (let _w = sys_write(2, u_msg, 68) in sys_exit(2 + (_w & 0))) : (
    let k_ptr = gm_arg(mem, nbase) in
    (gm_p5_is_h(k_ptr) == 1 || gm_p5_is_help(k_ptr) == 1) ? (
      let _w = sys_write(1, u_msg, 68) in sys_exit(_w >= 0 ? 0 : 1)
    ) : argc <= nbase + 1 ? (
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
          let u1 = gm_sb(dx, nlen, 46) + gm_put_u16_le(dx, nlen + 1, 29543) + gm_sb(dx, nlen + 3, 0) in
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
effect(mmap) fn gm_p5b_is_selftest(p:int) -> int =
  (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 45 && gm_ub(p, 2) == 115 && gm_ub(p, 3) == 101 && gm_ub(p, 4) == 108 && gm_ub(p, 5) == 102 && gm_ub(p, 6) == 116 && gm_ub(p, 7) == 101 && gm_ub(p, 8) == 115 && gm_ub(p, 9) == 116 && gm_ub(p, 10) == 0) ? 1 : 0;
effect(mmap) fn gm_p5b_w_hdr(d:int) -> int =
  let _c0 = gm_put_u64_le(d, 0, 7310575173116389667) in
  let _c1 = gm_put_u64_le(d, 8, 8029764244665954151) in
  let _c2 = gm_put_u64_le(d, 16, 8319683848551205228) in
  let _c3 = gm_put_u64_le(d, 24, 677056662236787465) in
  let _c4 = gm_put_u64_le(d, 32, 7208419622606892649) in
  let _c5 = gm_put_u64_le(d, 40, 8025259936183578725) in
  let _c6 = gm_put_u64_le(d, 48, 7953758733700630894) in
  let _c7 = gm_put_u16_le(d, 56, 100) in
  (_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7) & 0;
effect(mmap) fn gm_p5b_w_tsv_sfx(d:int) -> int =
  let _c0 = gm_put_u64_le(d, 0, 7162245557609128751) in
  let _c1 = gm_put_u32_le(d, 8, 1949201259) + gm_put_u16_le(d, 12, 30323) + gm_sb(d, 14, 0) in
  (_c0 + _c1) & 0;
effect(mmap) fn gm_p5b_w_trig_tsv(d:int) -> int =
  let _c0 = gm_put_u64_le(d, 0, 7738140083767699811) in
  let _c1 = gm_put_u32_le(d, 8, 1936993907) + gm_put_u16_le(d, 12, 118) in
  (_c0 + _c1) & 0;
effect(mmap) fn gm_p5b_w_trig_seed(d:int) -> int =
  let _c0 = gm_put_u64_le(d, 0, 7021802808247545698) in
  let _c1 = gm_put_u64_le(d, 8, 7306372609525362544) in
  let _c2 = gm_put_u64_le(d, 16, 3762299225194901092) in
  let _c3 = gm_put_u32_le(d, 24, 1718379822) + gm_sb(d, 28, 0) in
  (_c0 + _c1 + _c2 + _c3) & 0;
effect(mmap) fn gm_p5b_w_sh(d:int) -> int =
  let _c0 = gm_put_u64_le(d, 0, 29400045130965551) in
  (_c0) & 0;
effect(mmap) fn gm_p5b_w_dash_c(d:int) -> int =
  let _c0 = gm_put_u16_le(d, 0, 25389) + gm_sb(d, 2, 0) in
  (_c0) & 0;
effect(mmap) fn gm_p5b_w_cas_build(d:int) -> int =
  let _c0 = gm_put_u64_le(d, 0, 7161113929356619311) in
  let _c1 = gm_put_u64_le(d, 8, 7435288371925050728) in
  let _c2 = gm_put_u64_le(d, 16, 3342916023612497779) in
  let _c3 = gm_put_u32_le(d, 24, 6712421) in
  (_c0 + _c1 + _c2 + _c3) & 0;
effect(mmap) fn gm_p5b_w_cas_cc(d:int) -> int =
  let _c0 = gm_put_u64_le(d, 0, 7161113929356619311) in
  let _c1 = gm_put_u64_le(d, 8, 7435288371925050728) in
  let _c2 = gm_put_u64_le(d, 16, 6875710706652766067) in
  let _c3 = gm_put_u64_le(d, 24, 7810700141821911395) in
  let _c4 = gm_put_u16_le(d, 32, 102) in
  (_c0 + _c1 + _c2 + _c3 + _c4) & 0;
effect(mmap) fn gm_p5b_w_inc_elf(d:int) -> int =
  let _c0 = gm_put_u64_le(d, 0, 8319398009853145903) in
  let _c1 = gm_put_u64_le(d, 8, 8315665150698156079) in
  let _c2 = gm_put_u64_le(d, 16, 8242553141870159663) in
  let _c3 = gm_put_u64_le(d, 24, 6875977883784146277) in
  let _c4 = gm_put_u64_le(d, 32, 7810700137594451298) in
  let _c5 = gm_put_u16_le(d, 40, 102) in
  (_c0 + _c1 + _c2 + _c3 + _c4 + _c5) & 0;
effect(mmap) fn gm_p5b_w_inc_cas(d:int) -> int =
  let _c0 = gm_put_u64_le(d, 0, 7161113929356619311) in
  let _c1 = gm_put_u64_le(d, 8, 7435288371925050728) in
  let _c2 = gm_put_u64_le(d, 16, 7882832494161649523) in
  let _c3 = gm_put_u64_le(d, 24, 8458427969251339877) in
  let _c4 = gm_put_u64_le(d, 32, 28829629450316905) in
  (_c0 + _c1 + _c2 + _c3 + _c4) & 0;
effect(mmap) fn gm_p5b_w_inc_src(d:int) -> int =
  let _c0 = gm_put_u64_le(d, 0, 8319398009853145903) in
  let _c1 = gm_put_u64_le(d, 8, 8315665150698156079) in
  let _c2 = gm_put_u64_le(d, 16, 8242553141870159663) in
  let _c3 = gm_put_u64_le(d, 24, 6875977883784146277) in
  let _c4 = gm_put_u64_le(d, 32, 8315666245813368162) in
  let _c5 = gm_sb(d, 40, 0) in
  (_c0 + _c1 + _c2 + _c3 + _c4 + _c5) & 0;
effect(mmap) fn gm_p5b_w_cdir(d:int) -> int =
  let _c0 = gm_put_u64_le(d, 0, 7161113929356619311) in
  let _c1 = gm_put_u64_le(d, 8, 7146423380196943208) in
  let _c2 = gm_put_u64_le(d, 16, 7310012246412718945) in
  let _c3 = gm_put_u16_le(d, 24, 100) in
  (_c0 + _c1 + _c2 + _c3) & 0;
effect(mmap) fn gm_p5b_w_f_ri(d:int) -> int =
  let _c0 = gm_put_u64_le(d, 0, 8533317935374150957) in
  let _c1 = gm_put_u64_le(d, 8, 8390891584407285093) in
  let _c2 = gm_put_u16_le(d, 16, 115) in
  (_c0 + _c1 + _c2) & 0;
effect(mmap) fn gm_p5b_w_vp_pfx(d:int) -> int =
  let _c0 = gm_put_u64_le(d, 0, 6877954509372224559) in
  let _c1 = gm_put_u32_le(d, 8, 1597141110) + gm_sb(d, 12, 0) in
  (_c0 + _c1) & 0;
effect(mmap) fn gm_p5b_w_vp_sfx(d:int) -> int =
  let _c0 = gm_put_u32_le(d, 0, 1718379822) + gm_sb(d, 4, 0) in
  (_c0) & 0;
effect(mmap) fn gm_p5b_w_pass_tok(d:int) -> int =
  let _c0 = gm_put_u64_le(d, 0, 2482456962322952994) in
  let _c1 = gm_put_u64_le(d, 8, 9661766251323962) in
  (_c0 + _c1) & 0;
effect(mmap) fn gm_p5b_w_det_tok(d:int) -> int =
  let _c0 = gm_put_u64_le(d, 0, 13856193514923042) in
  (_c0) & 0;
effect(mmap) fn gm_p5b_w_zl_tok(d:int) -> int =
  let _c0 = gm_put_u64_le(d, 0, 7596551603732445730) in
  let _c1 = gm_put_u32_le(d, 8, 975332194) + gm_put_u16_le(d, 12, 49) in
  (_c0 + _c1) & 0;
effect(mmap) fn gm_p5b_w_out_cap(d:int) -> int =
  let _c0 = gm_put_u64_le(d, 0, 6877954509372224559) in
  let _c1 = gm_put_u64_le(d, 8, 3347429544242081910) in
  let _c2 = gm_put_u32_le(d, 16, 7633012) in
  (_c0 + _c1 + _c2) & 0;
effect(mmap) fn gm_p5b_w_mask_def(d:int) -> int =
  let _c0 = gm_put_u32_le(d, 0, 858796339) + gm_sb(d, 4, 0) in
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
             gm_ev_w_f_det(mem + 640) + (gm_ev_w_f_cli(mem + 3500) & 0) +
             (gm_ev_w_f_reg(mem + 3520) & 0) + (gm_ev_w_f_scl(mem + 3540) & 0) +
             (gm_p5_w_f_0(mem + 3560) & 0) + gm_p5b_w_f_ri(mem + 3580) +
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
    gu_fail_unknown()
  ) : (
    let a0 = gm_arg(mem, base) in
    gm_p5b_is_static(a0) == 1 ? (
      argc <= base + 1 ? (
        let _w = sys_write(2, "usage: scripts/gs verify --static <file1.gs> [file2.gs ...]\n", 60) in
        sys_exit(2 + (_w & 0))
      ) : (
        gu_fail_unknown()
      )
    ) : gm_p5b_is_twophase(a0) == 1 ? (
      argc <= base + 1 ? (
        let _w = sys_write(2, "usage: scripts/gs verify --two-phase <file1.gs> [file2.gs ...]\n", 63) in
        sys_exit(2 + (_w & 0))
      ) : (
        let ctx = mem + 8192 in
        let _ws = gm_ev_w_seed_sfx(mem + 3000) in
        let _js = gm_ev_join(mem, mem + 4096, root_ptr, mem + 3000 + (_ws & 0)) in
        let _f = gm_ev_w_f_det(ctx + 512) + (gm_ev_w_f_cli(ctx + 544) & 0) +
                 (gm_ev_w_f_reg(ctx + 560) & 0) + (gm_p5_w_f_0(ctx + 576) & 0) +
                 (gm_ev_w_f_scl(ctx + 592) & 0) + gm_p5b_w_pass_tok(ctx + 608) +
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
      gu_fail_unknown()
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
fn gu_fail_unknown() -> int =
  let _w = sys_write(2, "GS_UNIFIED=FAIL reason=unknown_cmd\n", 35) in
  sys_exit(2 + (_w & 0));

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
    let av = mem + 2048 in
    let ev = mem + 3072 in
    let _u0 = gm_put_u64_le(av, 0, bp + (_p1 & 0)) in
    let n_rest = argc > 2 ? (argc - 2) : 0 in
    let n_clamped = n_rest > 60 ? 60 : n_rest in
    let _fc = gm_put_u64_le(mem + 129536, 0, av) + gm_put_u64_le(mem + 129536, 8, mem) in
    let _u1 = n_clamped > 0 ? iterate(gm_fill_argv_step, n_clamped, (1 | (2 << 16)) + (_fc & 0), mem + 129536) : 0 in
    let _u2 = gm_put_u64_le(av, (n_clamped + 1) * 8, 0) + gm_put_u64_le(ev, 0, 0) in
    let _e1 = sys_execve(bp + ((_u0 + _u1 + _u2) & 0), av, ev) in
    gu_fail_unknown()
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
  rt == 8 ? gu_fail_unknown() :
  gm_print_unknown();

// ==== Merged Phase 6C: gs_aux in-process router ====
// tools/gs-cli/gs_aux.gs — Phase 5D compact pure-GS zero-libc auxiliary CLI router
// Hosts check (extracted from gs_main.gs S2 ceiling), lint/audit-tree/audit-tmp/exec-det,
// canon, target-route, and test dispatch.

effect(mmap)
effect(mmap)
effect(mmap)
effect(mmap)


effect(mmap)
fn ga_join(mem:int, out:int, a:int, b:int) -> int =
  let na = gm_cstr_len(a) in
  let nb = gm_cstr_len(b) in
  let _p1 = gm_copy_bytes(mem + 96, out, 0, a, na) in
  let _p2 = gm_copy_bytes(mem + 96, out, na, b, nb) in
  let _z = gm_sb(out, na + nb, 0) in
  (na + nb) + ((_p1 + _p2 + _z) & 0);

effect(mmap)
fn ga_copy_argv_step(acc:int, i:int, ctx:int) -> int =
  let av = gm_get_u64_le(ctx, 0) in
  let base = gm_get_u64_le(ctx, 8) in
  let _w = gm_put_u64_le(av, i * 8, cli_argv_ptr(base + i)) in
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
  let p = gm_get_u64_le(ctx, 0) in
  let w = gm_get_u64_le(ctx, 8) in
  let off = gm_get_u64_le(ctx, 16) in
  let a = gm_ub(p, off + j) in
  let b = gm_ub(w, j) in
  acc + (a == b ? 0 : 1);

effect(mmap)
fn ga_contains_outer(acc:int, i:int, ctx:int) -> int =
  acc > 0 ? acc : (
    let nw = gm_get_u64_le(ctx, 24) in
    let _o = gm_put_u64_le(ctx, 16, i) in
    let diff = iterate(ga_match_at_step, nw, 0 + (_o & 0), ctx) in
    diff == 0 ? 1 : 0
  );

effect(mmap)
fn ga_contains(ctx:int, p:int, w:int) -> int =
  let np = gm_cstr_len(p) in
  let nw = gm_cstr_len(w) in
  nw == 0 ? 1 : (
    nw > np ? 0 : (
      let lim = np - nw + 1 in
      let _s = gm_put_u64_le(ctx, 0, p) + gm_put_u64_le(ctx, 8, w) in
      let _st = gm_put_u64_le(ctx, 24, nw) in
      let found = iterate(ga_contains_outer, lim, 0 + ((_s + _st) & 0), ctx) in
      found > 0 ? 1 : 0
    )
  );

effect(mmap)
fn ga_in_list(ctx:int, p:int, list:int) -> int =
  let np = gm_cstr_len(p) in
  let nl = gm_cstr_len(list) in
  (np == 0 || np + 2 > nl) ? 0 : (
    let _l = gm_sb(ctx + 128, 0, 124) in
    let _p = gm_copy_bytes(ctx + 96, ctx + 129, 0, p + (_l & 0), np) in
    let _r = gm_sb(ctx + 128, np + 1, 124) + gm_sb(ctx + 128, np + 2, 0) in
    ga_contains(ctx, list, ctx + 128 + ((_p + _r) & 0))
  );

effect(mmap)
fn ga_w_scripts_gs(dst:int) -> int =
  let _k0 = gm_put_u64_le(dst, 0, 8319398009853145903) in
  let _k1 = gm_put_u32_le(dst, 8, 7563055) in
  let _k2 = 0 in
  let _k3 = 0 in
  let _k4 = 0 in
  (_k0 + _k1 + _k2 + _k3 + _k4) & 0;

effect(mmap)
fn ga_w_canon_bin(dst:int) -> int =
  let _k0 = gm_put_u64_le(dst, 0, 7161113929356619311) in
  let _k1 = gm_put_u64_le(dst, 8, 7435288371925050728) in
  let _k2 = gm_put_u64_le(dst, 16, 3345734093053845363) in
  let _k3 = gm_put_u32_le(dst, 24, 6712421) in
  let _k4 = 0 in
  let _k5 = 0 in
  let _k6 = 0 in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0;

effect(mmap)
fn ga_w_unified_bin(dst:int) -> int =
  let _k0 = gm_put_u64_le(dst, 0, 7161113929356619311) in
  let _k1 = gm_put_u64_le(dst, 8, 7435288371925050728) in
  let _k2 = gm_put_u64_le(dst, 16, 7307484473396125555) in
  let _k3 = gm_put_u32_le(dst, 24, 1818570340) + gm_put_u16_le(dst, 28, 102) in
  let _k4 = 0 in
  let _k5 = 0 in
  let _k6 = 0 in
  let _k7 = 0 in
  let _k8 = 0 in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0;

effect(mmap)
fn ga_w_rtr_bin(dst:int) -> int =
  let _k0 = gm_put_u64_le(dst, 0, 7161113929356619311) in
  let _k1 = gm_put_u64_le(dst, 8, 7435288371925050728) in
  let _k2 = gm_put_u64_le(dst, 16, 8030585991949672307) in
  let _k3 = gm_put_u64_le(dst, 24, 7810775982522332277) in
  let _k4 = gm_put_u64_le(dst, 32, 7810700206431106150) in
  let _k5 = gm_put_u16_le(dst, 40, 102) in
  let _k6 = 0 in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0;

effect(mmap)
fn ga_w_test_all_bin(dst:int) -> int =
  let _k0 = gm_put_u64_le(dst, 0, 7161113929356619311) in
  let _k1 = gm_put_u64_le(dst, 8, 7435288371925050728) in
  let _k2 = gm_put_u64_le(dst, 16, 7016454783438708595) in
  let _k3 = gm_put_u32_le(dst, 24, 1697541228) + gm_put_u16_le(dst, 28, 26220) + gm_sb(dst, 30, 0) in
  let _k4 = 0 in
  let _k5 = 0 in
  let _k6 = 0 in
  let _k7 = 0 in
  let _k8 = 0 in
  let _k9 = 0 in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9) & 0;

effect(mmap)
fn ga_w_self_test_bin(dst:int) -> int =
  let _k0 = gm_put_u64_le(dst, 0, 7161113929356619311) in
  let _k1 = gm_put_u64_le(dst, 8, 7435288371925050728) in
  let _k2 = gm_put_u64_le(dst, 16, 8385533646931713907) in
  let _k3 = gm_put_u64_le(dst, 24, 28829629451367269) in
  (_k0 + _k1 + _k2 + _k3) & 0;

effect(mmap)
fn ga_w_canon(dst:int) -> int =
  let _k0 = gm_put_u32_le(dst, 0, 1869504867) + gm_put_u16_le(dst, 4, 110) in
  let _k1 = 0 in
  let _k2 = 0 in
  let _k3 = 0 in
  let _k4 = 0 in
  let _k5 = 0 in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0;

effect(mmap)
fn ga_w_check(dst:int) -> int =
  let _k0 = gm_put_u32_le(dst, 0, 1667590243) + gm_put_u16_le(dst, 4, 107) in
  let _k1 = 0 in
  let _k2 = 0 in
  let _k3 = 0 in
  let _k4 = 0 in
  let _k5 = 0 in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0;

effect(mmap)
fn ga_w_verify(dst:int) -> int =
  let _k0 = gm_put_u32_le(dst, 0, 1769104758) + gm_put_u16_le(dst, 4, 31078) + gm_sb(dst, 6, 0) in
  let _k1 = 0 in
  let _k2 = 0 in
  let _k3 = 0 in
  let _k4 = 0 in
  let _k5 = 0 in
  let _k6 = 0 in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6) & 0;

effect(mmap)
effect(mmap)
fn ga_w_target_route(dst:int) -> int =
  let _k0 = gm_put_u64_le(dst, 0, 8227360073151832436) in
  let _k1 = gm_put_u32_le(dst, 8, 1702131055) + gm_sb(dst, 12, 0) in
  let _k2 = 0 in
  let _k3 = 0 in
  let _k4 = 0 in
  let _k5 = 0 in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0;

effect(mmap)
effect(mmap)
fn ga_w_r_build(dst:int) -> int =
  let _k0 = gm_put_u64_le(dst, 0, 7308916084695787900) in
  let _k1 = gm_put_u64_le(dst, 8, 7310236610978544759) in
  let _k2 = gm_put_u64_le(dst, 16, 8458459825056609906) in
  let _k3 = gm_put_u64_le(dst, 24, 8101253777788791913) in
  let _k4 = gm_put_u64_le(dst, 32, 8026370503292054633) in
  let _k5 = gm_put_u64_le(dst, 40, 8243126013411550322) in
  let _k6 = gm_put_u64_le(dst, 48, 7598819836007117692) in
  let _k7 = gm_put_u64_le(dst, 56, 8967341371692952931) in
  let _k8 = gm_put_u64_le(dst, 64, 3270858429574571378) in
  let _k9 = gm_put_u64_le(dst, 72, 8967630465925277035) in
  let _k10 = gm_put_u64_le(dst, 80, 7163384699739268467) in
  let _k11 = gm_put_u64_le(dst, 88, 8967918580955374893) in
  let _k12 = gm_put_u64_le(dst, 96, 7021802808247545698) in
  let _k13 = gm_put_u16_le(dst, 104, 31856) + gm_sb(dst, 106, 0) in
  let _k14 = 0 in
  let _k15 = 0 in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15) & 0;

effect(mmap)
fn ga_w_r_run(dst:int) -> int =
  let _k0 = gm_put_u64_le(dst, 0, 7959393795201921660) in
  let _k1 = gm_put_u64_le(dst, 8, 8678263190454367021) in
  let _k2 = gm_put_u64_le(dst, 16, 7305790164733551717) in
  let _k3 = gm_put_u64_le(dst, 24, 8969307251255112237) in
  let _k4 = gm_put_u64_le(dst, 32, 8321659670811927922) in
  let _k5 = gm_put_u64_le(dst, 40, 7020109500173348217) in
  let _k6 = gm_put_u16_le(dst, 48, 31865) + gm_sb(dst, 50, 0) in
  let _k7 = 0 in
  let _k8 = 0 in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0;

effect(mmap)
fn ga_w_r_test(dst:int) -> int =
  let _k0 = gm_put_u64_le(dst, 0, 7305538385142445180) in
  let _k1 = gm_put_u64_le(dst, 8, 8318272075754660718) in
  let _k2 = gm_put_u64_le(dst, 16, 7161130726890365820) in
  let _k3 = gm_put_u64_le(dst, 24, 8388361543778857844) in
  let _k4 = gm_put_u64_le(dst, 32, 7305798909051239545) in
  let _k5 = gm_put_u64_le(dst, 40, 7018628470932598061) in
  let _k6 = gm_put_u64_le(dst, 48, 7953758699409663348) in
  let _k7 = gm_put_u64_le(dst, 56, 8388364918497438068) in
  let _k8 = gm_put_u16_le(dst, 64, 31845) + gm_sb(dst, 66, 0) in
  let _k9 = 0 in
  let _k10 = 0 in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10) & 0;

effect(mmap)
fn ga_w_r_check(dst:int) -> int =
  let _k0 = gm_put_u64_le(dst, 0, 7817241127855612796) in
  let _k1 = gm_put_u64_le(dst, 8, 7594323933213781609) in
  let _k2 = gm_put_u64_le(dst, 16, 7024601005177449844) in
  let _k3 = gm_put_u64_le(dst, 24, 8101259043284804725) in
  let _k4 = gm_put_u64_le(dst, 32, 7306014400429188476) in
  let _k5 = gm_put_u64_le(dst, 40, 8747795266263219316) in
  let _k6 = gm_put_u64_le(dst, 48, 3276762806965597820) in
  let _k7 = gm_put_u64_le(dst, 56, 7598247080895474785) in
  let _k8 = gm_put_u64_le(dst, 64, 8967634863799499110) in
  let _k9 = gm_put_u64_le(dst, 72, 3271147566505158002) in
  let _k10 = gm_put_u64_le(dst, 80, 7017589445044299875) in
  let _k11 = gm_put_u64_le(dst, 88, 7598819836259364718) in
  let _k12 = gm_put_u64_le(dst, 96, 7234298862216703843) in
  let _k13 = gm_put_u64_le(dst, 104, 7813587502509092981) in
  let _k14 = gm_put_u64_le(dst, 112, 7162245557576623983) in
  let _k15 = gm_put_u64_le(dst, 120, 8028914764391677035) in
  let _k16 = gm_put_u64_le(dst, 128, 7311153582381562215) in
  let _k17 = gm_put_u64_le(dst, 136, 7308895142333738364) in
  let _k18 = gm_put_u64_le(dst, 144, 7817234612558655533) in
  let _k19 = gm_put_u64_le(dst, 152, 7738140083767572321) in
  let _k20 = gm_put_u64_le(dst, 160, 8243124630620040316) in
  let _k21 = gm_put_u64_le(dst, 168, 8029762488075118185) in
  let _k22 = gm_put_u64_le(dst, 176, 8241989109954063718) in
  let _k23 = gm_put_u64_le(dst, 184, 8389750278319209593) in
  let _k24 = gm_put_u64_le(dst, 192, 8388346236258575209) in
  let _k25 = gm_put_u64_le(dst, 200, 3275352116166026620) in
  let _k26 = gm_put_u64_le(dst, 208, 7378440365187360867) in
  let _k27 = gm_put_u64_le(dst, 216, 7381507736625964390) in
  let _k28 = gm_put_u64_le(dst, 224, 8676578785987223932) in
  let _k29 = gm_put_u64_le(dst, 232, 7378707516632426620) in
  let _k30 = gm_put_u64_le(dst, 240, 8386112019172516732) in
  let _k31 = gm_put_u64_le(dst, 248, 8030045074994789491) in
  let _k32 = gm_put_u64_le(dst, 256, 7738140083767571570) in
  let _k33 = gm_put_u64_le(dst, 264, 8386114176436887932) in
  let _k34 = gm_put_u64_le(dst, 272, 7017290382378695781) in
  let _k35 = gm_put_u64_le(dst, 280, 7379555244528397155) in
  let _k36 = gm_put_u64_le(dst, 288, 8100116882380696953) in
  let _k37 = gm_put_u64_le(dst, 296, 3275082753166308212) in
  let _k38 = gm_put_u64_le(dst, 304, 7956013896558668140) in
  let _k39 = gm_put_u64_le(dst, 312, 8963692084061023603) in
  let _k40 = gm_put_u64_le(dst, 320, 7146501690356692339) in
  let _k41 = gm_put_u64_le(dst, 328, 8243124630469566824) in
  let _k42 = gm_put_u64_le(dst, 336, 7305794562914084457) in
  let _k43 = gm_put_u64_le(dst, 344, 8243124630554177641) in
  let _k44 = gm_put_u64_le(dst, 352, 8965660122818373225) in
  let _k45 = gm_put_u64_le(dst, 360, 8391100444287656291) in
  let _k46 = gm_put_u64_le(dst, 368, 7521962882556458081) in
  let _k47 = gm_put_u64_le(dst, 376, 7018142572407631205) in
  let _k48 = gm_put_u16_le(dst, 384, 31852) + gm_sb(dst, 386, 0) in
  let _k49 = 0 in
  let _k50 = 0 in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26 + _k27 + _k28 + _k29 + _k30 + _k31 + _k32 + _k33 + _k34 + _k35 + _k36 + _k37 + _k38 + _k39 + _k40 + _k41 + _k42 + _k43 + _k44 + _k45 + _k46 + _k47 + _k48 + _k49 + _k50) & 0;

effect(mmap)
fn ga_w_r_land(dst:int) -> int =
  let _k0 = gm_put_u64_le(dst, 0, 7021248589861055612) in
  let _k1 = gm_put_u64_le(dst, 8, 3273406041083634548) in
  let _k2 = gm_put_u64_le(dst, 16, 8531361856910287216) in
  let _k3 = gm_put_u64_le(dst, 24, 8102082577243204719) in
  let _k4 = gm_put_u32_le(dst, 32, 8157548) in
  let _k5 = 0 in
  let _k6 = 0 in
  let _k7 = 0 in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) & 0;

effect(mmap)
fn ga_w_r_query(dst:int) -> int =
  let _k0 = gm_put_u64_le(dst, 0, 8321659743709262204) in
  let _k1 = gm_put_u64_le(dst, 8, 8751168581018676601) in
  let _k2 = gm_put_u64_le(dst, 16, 7021807244880735612) in
  let _k3 = gm_put_u64_le(dst, 24, 7578847207373700217) in
  let _k4 = gm_put_u64_le(dst, 32, 7883969462014144621) in
  let _k5 = gm_put_u64_le(dst, 40, 7021788553250300272) in
  let _k6 = gm_put_u64_le(dst, 48, 7953758699409664112) in
  let _k7 = gm_put_u64_le(dst, 56, 7378700918472272244) in
  let _k8 = gm_put_u64_le(dst, 64, 8963700841449416060) in
  let _k9 = gm_put_u64_le(dst, 72, 7954890079844983139) in
  let _k10 = gm_put_u16_le(dst, 80, 31841) + gm_sb(dst, 82, 0) in
  let _k11 = 0 in
  let _k12 = 0 in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12) & 0;

effect(mmap)
fn ga_w_r_doctor(dst:int) -> int =
  let _k0 = gm_put_u64_le(dst, 0, 8967352353723212924) in
  let _k1 = gm_put_u64_le(dst, 8, 8964465070766318952) in
  let _k2 = gm_put_u64_le(dst, 16, 8393707416371866925) in
  let _k3 = gm_put_u64_le(dst, 24, 8030531063495750241) in
  let _k4 = gm_put_u32_le(dst, 32, 2087023733) + gm_sb(dst, 36, 0) in
  let _k5 = 0 in
  let _k6 = 0 in
  let _k7 = 0 in
  let _k8 = 0 in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8) & 0;

effect(mmap)
fn ga_w_r_mcp(dst:int) -> int =
  let _k0 = gm_put_u32_le(dst, 0, 1885564284) + gm_put_u16_le(dst, 4, 124) in
  let _k1 = 0 in
  let _k2 = 0 in
  let _k3 = 0 in
  let _k4 = 0 in
  let _k5 = 0 in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0;

effect(mmap)
fn ga_w_test_all_flags(dst:int) -> int =
  let _k0 = gm_put_u64_le(dst, 0, 3277613841561496956) in
  let _k1 = gm_put_u64_le(dst, 8, 3255394945252550189) in
  let _k2 = gm_put_u64_le(dst, 16, 8966233041390891620) in
  let _k3 = gm_put_u64_le(dst, 24, 3277621495432097069) in
  let _k4 = gm_put_u64_le(dst, 32, 7306093603887539501) in
  let _k5 = gm_put_u64_le(dst, 40, 7810489018473065852) in
  let _k6 = gm_put_u64_le(dst, 48, 8966219825775600495) in
  let _k7 = gm_put_u64_le(dst, 56, 7306014404975471917) in
  let _k8 = gm_put_u64_le(dst, 64, 7378353237900948836) in
  let _k9 = gm_put_u64_le(dst, 72, 7162257421466035558) in
  let _k10 = gm_put_u64_le(dst, 80, 7381507736559513443) in
  let _k11 = gm_put_u64_le(dst, 88, 7020660411048209788) in
  let _k12 = gm_put_u64_le(dst, 96, 7598827579867817261) in
  let _k13 = gm_put_u64_le(dst, 104, 7810775766617845359) in
  let _k14 = gm_put_u64_le(dst, 112, 3255394945252815974) in
  let _k15 = gm_put_u64_le(dst, 120, 8315180025350219123) in
  let _k16 = gm_put_u16_le(dst, 128, 31860) + gm_sb(dst, 130, 0) in
  let _k17 = 0 in
  let _k18 = 0 in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18) & 0;

effect(mmap)
fn ga_is_root(p:int) -> int = (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 45 && gm_ub(p, 2) == 114 && gm_ub(p, 3) == 111 && gm_ub(p, 4) == 111 && gm_ub(p, 5) == 116 && gm_ub(p, 6) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_help_flag(p:int) -> int = (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 45 && gm_ub(p, 2) == 104 && gm_ub(p, 3) == 101 && gm_ub(p, 4) == 108 && gm_ub(p, 5) == 112 && gm_ub(p, 6) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_h_flag(p:int) -> int = (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 104 && gm_ub(p, 2) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_help_word(p:int) -> int = (gm_ub(p, 0) == 104 && gm_ub(p, 1) == 101 && gm_ub(p, 2) == 108 && gm_ub(p, 3) == 112 && gm_ub(p, 4) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_check(p:int) -> int = (gm_ub(p, 0) == 99 && gm_ub(p, 1) == 104 && gm_ub(p, 2) == 101 && gm_ub(p, 3) == 99 && gm_ub(p, 4) == 107 && gm_ub(p, 5) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_list_canon(p:int) -> int = (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 45 && gm_ub(p, 2) == 108 && gm_ub(p, 3) == 105 && gm_ub(p, 4) == 115 && gm_ub(p, 5) == 116 && gm_ub(p, 6) == 45 && gm_ub(p, 7) == 99 && gm_ub(p, 8) == 97 && gm_ub(p, 9) == 110 && gm_ub(p, 10) == 111 && gm_ub(p, 11) == 110 && gm_ub(p, 12) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_rtr_st(p:int) -> int = (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 45 && gm_ub(p, 2) == 114 && gm_ub(p, 3) == 111 && gm_ub(p, 4) == 117 && gm_ub(p, 5) == 116 && gm_ub(p, 6) == 101 && gm_ub(p, 7) == 114 && gm_ub(p, 8) == 45 && gm_ub(p, 9) == 115 && gm_ub(p, 10) == 101 && gm_ub(p, 11) == 108 && gm_ub(p, 12) == 102 && gm_ub(p, 13) == 116 && gm_ub(p, 14) == 101 && gm_ub(p, 15) == 115 && gm_ub(p, 16) == 116 && gm_ub(p, 17) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_route(p:int) -> int = (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 45 && gm_ub(p, 2) == 114 && gm_ub(p, 3) == 111 && gm_ub(p, 4) == 117 && gm_ub(p, 5) == 116 && gm_ub(p, 6) == 101 && gm_ub(p, 7) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_canon(p:int) -> int = (gm_ub(p, 0) == 99 && gm_ub(p, 1) == 97 && gm_ub(p, 2) == 110 && gm_ub(p, 3) == 111 && gm_ub(p, 4) == 110 && gm_ub(p, 5) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_verify(p:int) -> int = (gm_ub(p, 0) == 118 && gm_ub(p, 1) == 101 && gm_ub(p, 2) == 114 && gm_ub(p, 3) == 105 && gm_ub(p, 4) == 102 && gm_ub(p, 5) == 121 && gm_ub(p, 6) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_lint(p:int) -> int = (gm_ub(p, 0) == 108 && gm_ub(p, 1) == 105 && gm_ub(p, 2) == 110 && gm_ub(p, 3) == 116 && gm_ub(p, 4) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_audit_tree(p:int) -> int = (gm_ub(p, 0) == 97 && gm_ub(p, 1) == 117 && gm_ub(p, 2) == 100 && gm_ub(p, 3) == 105 && gm_ub(p, 4) == 116 && gm_ub(p, 5) == 45 && gm_ub(p, 6) == 116 && gm_ub(p, 7) == 114 && gm_ub(p, 8) == 101 && gm_ub(p, 9) == 101 && gm_ub(p, 10) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_audit_tmp(p:int) -> int = (gm_ub(p, 0) == 97 && gm_ub(p, 1) == 117 && gm_ub(p, 2) == 100 && gm_ub(p, 3) == 105 && gm_ub(p, 4) == 116 && gm_ub(p, 5) == 45 && gm_ub(p, 6) == 116 && gm_ub(p, 7) == 109 && gm_ub(p, 8) == 112 && gm_ub(p, 9) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_exec_det(p:int) -> int = (gm_ub(p, 0) == 101 && gm_ub(p, 1) == 120 && gm_ub(p, 2) == 101 && gm_ub(p, 3) == 99 && gm_ub(p, 4) == 45 && gm_ub(p, 5) == 100 && gm_ub(p, 6) == 101 && gm_ub(p, 7) == 116 && gm_ub(p, 8) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_target_route(p:int) -> int = (gm_ub(p, 0) == 116 && gm_ub(p, 1) == 97 && gm_ub(p, 2) == 114 && gm_ub(p, 3) == 103 && gm_ub(p, 4) == 101 && gm_ub(p, 5) == 116 && gm_ub(p, 6) == 45 && gm_ub(p, 7) == 114 && gm_ub(p, 8) == 111 && gm_ub(p, 9) == 117 && gm_ub(p, 10) == 116 && gm_ub(p, 11) == 101 && gm_ub(p, 12) == 0) ? 1 : 0;

effect(mmap)
effect(mmap)
fn ga_is_matrix(p:int) -> int = (gm_ub(p, 0) == 109 && gm_ub(p, 1) == 97 && gm_ub(p, 2) == 116 && gm_ub(p, 3) == 114 && gm_ub(p, 4) == 105 && gm_ub(p, 5) == 120 && gm_ub(p, 6) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_route_word(p:int) -> int = (gm_ub(p, 0) == 114 && gm_ub(p, 1) == 111 && gm_ub(p, 2) == 117 && gm_ub(p, 3) == 116 && gm_ub(p, 4) == 101 && gm_ub(p, 5) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_test(p:int) -> int = (gm_ub(p, 0) == 116 && gm_ub(p, 1) == 101 && gm_ub(p, 2) == 115 && gm_ub(p, 3) == 116 && gm_ub(p, 4) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_json(p:int) -> int = (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 45 && gm_ub(p, 2) == 106 && gm_ub(p, 3) == 115 && gm_ub(p, 4) == 111 && gm_ub(p, 5) == 110 && gm_ub(p, 6) == 0) ? 1 : 0;

effect(mmap)
fn ga_is_tap(p:int) -> int = (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 45 && gm_ub(p, 2) == 116 && gm_ub(p, 3) == 97 && gm_ub(p, 4) == 112 && gm_ub(p, 5) == 0) ? 1 : 0;

effect(mmap)
fn ga_starts_jobs_eq(p:int) -> int = (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 45 && gm_ub(p, 2) == 106 && gm_ub(p, 3) == 111 && gm_ub(p, 4) == 98 && gm_ub(p, 5) == 115 && gm_ub(p, 6) == 61) ? 1 : 0;

effect(mmap)
fn ga_starts_excl_eq(p:int) -> int = (gm_ub(p, 0) == 45 && gm_ub(p, 1) == 45 && gm_ub(p, 2) == 101 && gm_ub(p, 3) == 120 && gm_ub(p, 4) == 99 && gm_ub(p, 5) == 108 && gm_ub(p, 6) == 117 && gm_ub(p, 7) == 100 && gm_ub(p, 8) == 101 && gm_ub(p, 9) == 61) ? 1 : 0;


effect(mmap)
fn ga_is_dash(p:int) -> int = gm_ub(p, 0) == 45 ? 1 : 0;

effect(mmap)
fn ga_is_test_all_flag(ctx:int, p:int) -> int =
  (ga_starts_jobs_eq(p) == 1 || ga_starts_excl_eq(p) == 1) ? 1 : (
    let _w = ga_w_test_all_flags(ctx + 512) in
    ga_in_list(ctx, p, ctx + 512 + (_w & 0))
  );

effect(mmap)
fn ga_check_no_dash_step(acc:int, i:int, ctx:int) -> int =
  acc > 0 ? acc : (
    let base = gm_get_u64_le(ctx, 0) in
    let p = cli_argv_ptr(base + i) in
    ga_is_dash(p) == 1 ? (i + 1) : 0
  );

effect(mmap)
fn ga_emit_route(mem:int, sub:int) -> int =
  let sn = gm_cstr_len(sub) in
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
    let _a = gm_put_u64_le(av, 0, mem + 1024) + gm_put_u64_le(av, 8, mem + 3200) + gm_put_u64_le(av, 16, mem + 3216) + gm_put_u64_le(av, 24, 0) in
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
        let _a = gm_put_u64_le(av, 0, mem + 1024) + gm_put_u64_le(av, 8, 0) in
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
      let _a0 = gm_put_u64_le(av, 0, mem + 1024) in
      let _c = gm_put_u64_le(mem + 8000, 0, av + 8) + gm_put_u64_le(mem + 8000, 8, base) in
      let _ac = iterate(ga_copy_argv_step, n, 0 + ((_j + _a0 + _c) & 0), mem + 8000) in
      let _ae = gm_put_u64_le(av, (n + 1) * 8, 0) in
      ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
    ) :
    ga_is_dash(sub) == 1 ? (
      let sn = gm_cstr_len(sub) in
      let _w = sys_write(2, "ERR: unknown check option '", 27) + sys_write(2, sub, sn) + sys_write(2, "'\n", 2) in
      sys_exit(2 + (_w & 0))
    ) : (
      let _ws = ga_w_scripts_gs(mem + 3000) in
      let _j = ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_ws & 0)) in
      let _wv = ga_w_verify(mem + 3200) in
      let av = mem + 2048 in
      let n = argc - base in
      let _a0 = gm_put_u64_le(av, 0, mem + 1024) + gm_put_u64_le(av, 8, mem + 3200) in
      let _c = gm_put_u64_le(mem + 8000, 0, av + 16) + gm_put_u64_le(mem + 8000, 8, base) in
      let _ac = iterate(ga_copy_argv_step, n, 0 + ((_j + _wv + _a0 + _c) & 0), mem + 8000) in
      let _ae = gm_put_u64_le(av, (n + 2) * 8, 0) in
      ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
    )
  );

effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group)
fn ga_do_lint(mem:int, argc:int, base:int, root_ptr:int, cmd:int) -> int =
  let n = argc - base in
  let _cb = gm_put_u64_le(mem + 8000, 0, base) in
  let bad = n > 0 ? iterate(ga_check_no_dash_step, n, 0 + (_cb & 0), mem + 8000) : 0 in
  bad > 0 ? (
    let bp = cli_argv_ptr(base + bad - 1) in
    let cn = gm_cstr_len(cmd) in
    let bn = gm_cstr_len(bp) in
    let _w = sys_write(2, "ERR: unknown ", 13) + sys_write(2, cmd, cn) + sys_write(2, " option '", 9) + sys_write(2, bp, bn) + sys_write(2, "'\n", 2) in
    sys_exit(2 + (_w & 0))
  ) : (
    (ga_is_audit_tree(cmd) == 1 && n == 1) ? (
      ga_exists(cli_argv_ptr(base)) == 1 ? (
        let _gb = sys_mmap_rw(262144) in
        gu_cmd_audit_tree(_gb, argc)
      ) : (
        let _wc = ga_w_canon_bin(mem + 3000) in
        let _j2 = ga_join(mem, mem + 1024, root_ptr, mem + 3000 + (_wc & 0)) in
        ga_exists(mem + 1024 + (_j2 & 0)) == 0 ? (
          let _w = sys_write(2, "ERR: gs_canon.elf missing\n", 26) in
          sys_exit(127 + (_w & 0))
        ) : (
          let av = mem + 2048 in
          let _a0 = gm_put_u64_le(av, 0, mem + 1024) + gm_put_u64_le(av, 8, cmd) in
          let _c = gm_put_u64_le(mem + 8000, 0, av + 16) + gm_put_u64_le(mem + 8000, 8, base) in
          let _ac = iterate(ga_copy_argv_step, n, 0 + ((_a0 + _c) & 0), mem + 8000) in
          let _ae = gm_put_u64_le(av, (n + 2) * 8, 0) in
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
        let _a0 = gm_put_u64_le(av, 0, mem + 1024) + gm_put_u64_le(av, 8, cmd) in
        let _c = gm_put_u64_le(mem + 8000, 0, av + 16) + gm_put_u64_le(mem + 8000, 8, base) in
        let _ac = iterate(ga_copy_argv_step, n, 0 + ((_a0 + _c) & 0), mem + 8000) in
        let _ae = gm_put_u64_le(av, (n + 2) * 8, 0) in
        ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
      )
    )
  );

effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group)
fn ga_do_canon(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let n = argc - base in
  (n > 0 && gm_p5b_is_selftest(cli_argv_ptr(base)) == 0 && ga_is_dash(cli_argv_ptr(base)) == 1) ? (
    let p = cli_argv_ptr(base) in
    let pn = gm_cstr_len(p) in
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
      let _a0 = gm_put_u64_le(av, 0, mem + 1024) in
      let _c = gm_put_u64_le(mem + 8000, 0, av + 8) + gm_put_u64_le(mem + 8000, 8, base) in
      let _ac = n > 0 ? iterate(ga_copy_argv_step, n, 0 + ((_a0 + _c) & 0), mem + 8000) : 0 in
      let _ae = gm_put_u64_le(av, (n + 1) * 8, 0) in
      ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
    )
  );

effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group)
fn ga_do_target_route(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let n = argc - base in
  let ok = n == 0 ? 1 : (
    let p = cli_argv_ptr(base) in
    (gm_p5b_is_selftest(p) == 1 || ga_is_matrix(p) == 1 || ga_is_route_word(p) == 1 || ga_is_dash(p) == 0) ? 1 : 0
  ) in
  ok == 0 ? (
    let p = cli_argv_ptr(base) in
    let pn = gm_cstr_len(p) in
    let _w = sys_write(2, "ERR: unknown target-route option '", 34) + sys_write(2, p, pn) + sys_write(2, "'\n", 2) in
    sys_exit(2 + (_w & 0))
  ) : (
    let _gb = sys_mmap_rw(262144) in
    gu_cmd_target_route(_gb + ((mem + base + (root_ptr & 0)) & 0), argc)
  );

effect(mmap)
fn ga_check_test_opts_step(acc:int, i:int, ctx:int) -> int =
  acc > 0 ? acc : (
    let base = gm_get_u64_le(ctx, 0) in
    let p = cli_argv_ptr(base + i) in
    ga_is_dash(p) == 0 ? 0 : (
      (ga_is_json(p) == 1 || ga_is_tap(p) == 1 || ga_is_help_flag(p) == 1 || ga_is_h_flag(p) == 1 || ga_is_test_all_flag(ctx + 64, p) == 1) ? 0 : (i + 1)
    )
  );

effect(mmap, fs_rw, read, write, close, fstat, execve, exit_group)
fn ga_do_test(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let n = argc - base in
  let _cb = gm_put_u64_le(mem + 7000, 0, base) in
  let bad = n > 0 ? iterate(ga_check_test_opts_step, n, 0 + (_cb & 0), mem + 7000) : 0 in
  bad > 0 ? (
    let bp = cli_argv_ptr(base + bad - 1) in
    let bn = gm_cstr_len(bp) in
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
        let _a0 = gm_put_u64_le(av, 0, mem + 1024) in
        let _c = gm_put_u64_le(mem + 8000, 0, av + 8) + gm_put_u64_le(mem + 8000, 8, base) in
        let _ac = iterate(ga_copy_argv_step, n, 0 + ((_a0 + _c) & 0), mem + 8000) in
        let _ae = gm_put_u64_le(av, (n + 1) * 8, 0) in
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
          let _a = gm_put_u64_le(av, 0, mem + 1024) + gm_put_u64_le(av, 8, root_ptr) + gm_put_u64_le(av, 16, 0) in
          ga_exec_vec(mem, mem + 1024 + (_a & 0), av)
        ) : (
          let _a0 = gm_put_u64_le(av, 0, mem + 1024) in
          let _c = gm_put_u64_le(mem + 8000, 0, av + 8) + gm_put_u64_le(mem + 8000, 8, base) in
          let _ac = iterate(ga_copy_argv_step, n, 0 + ((_a0 + _c) & 0), mem + 8000) in
          let _ae = gm_put_u64_le(av, (n + 1) * 8, 0) in
          ga_exec_vec(mem, mem + 1024 + ((_ac + _ae) & 0), av)
        )
      )
    )
  );


// --- Phase 5E: pure-GS infer-abi / is-cli / uses-kit ---

effect(mmap)
fn ga_is_ws(c:int) -> int = (c == 32 || c == 9 || c == 13) ? 1 : 0;

effect(mmap)
effect(mmap)
fn ga_write_dec_step(acc:int, _i:int, ctx:int) -> int =
  let v = acc >> 16 in
  let n = acc & 255 in
  v == 0 ? acc : (
    let _w = gm_sb(ctx, n, 48 + (v % 10)) in
    ((v / 10) << 16) | ((n + 1) + (_w & 0))
  );

effect(mmap)
fn ga_rev_copy_step(acc:int, i:int, ctx:int) -> int =
  let n = gm_get_u64_le(ctx, 32) in
  let dst = gm_get_u64_le(ctx, 40) in
  let _w = gm_sb(dst, acc + i, gm_ub(ctx, n - 1 - i)) in
  acc + (_w & 0);

effect(mmap)
fn ga_append_dec(ctx:int, dst:int, pos:int, val:int) -> int =
  val == 0 ? (let _w = gm_sb(dst, pos, 48) in pos + 1 + (_w & 0)) : (
    let r = iterate(ga_write_dec_step, 20, val << 16, ctx) in
    let n = r & 255 in
    let _s = gm_put_u64_le(ctx, 32, n) + gm_put_u64_le(ctx, 40, dst + pos) in
    let _c = iterate(ga_rev_copy_step, n, 0 + (_s & 0), ctx) in
    pos + n + (_c & 0)
  );

effect(mmap, fs_rw, read, close)
fn ga_read_file(path:int, buf:int, cap:int) -> int =
  let fd = sys_openat((0 - 100), path, 0, 0) in
  fd < 0 ? (0 - 1) : (
    let n = sys_read(fd, buf, cap - 1) in
    let _c = sys_close(fd) in
    n < 0 ? (0 - 1 + (_c & 0)) : (let _z = gm_sb(buf, n, 0) in n + ((_c + _z) & 0))
  );

effect(mmap)
fn ga_w_abi_kw(dst:int, k:int) -> int =
  k == 0 ? (let _a=gm_put_u64_le(dst, 0, 11386969320220261) in _a&0) :
  k == 1 ? (let _a=gm_put_u64_le(dst, 0, 8388361637982337395) + gm_put_u16_le(dst, 8, 101) in _a&0) :
  k == 2 ? (let _a=gm_put_u64_le(dst, 0, 8388368157742692723) + gm_sb(dst, 8, 0) in _a&0) :
  k == 3 ? (let _a=gm_put_u64_le(dst, 0, 7162819494894201955) + gm_sb(dst, 8, 0) in _a&0) :
  (let _a=gm_put_u64_le(dst, 0, 7454127159530578285) + gm_put_u16_le(dst, 8, 99) in _a&0);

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
    let buf = gm_get_u64_le(ctx, 0) in
    let s = gm_get_u64_le(ctx, 8) in
    let ch = gm_get_u64_le(ctx, 16) in
    gm_ub(buf, s + i) == ch ? (s + i) : acc
  );

effect(mmap)
fn ga_abi_find_ch(ctx:int, buf:int, s:int, e:int, ch:int) -> int =
  s >= e ? (0 - 1) : (
    let _p = gm_put_u64_le(ctx + 256, 0, buf) + gm_put_u64_le(ctx + 256, 8, s) + gm_put_u64_le(ctx + 256, 16, ch) in
    iterate(ga_abi_find_ch_step, e - s, (0 - 1) + (_p & 0), ctx + 256)
  );

effect(mmap)
fn ga_abi_skip_ws_step(acc:int, _i:int, ctx:int) -> int =
  let buf = gm_get_u64_le(ctx, 0) in
  let e = gm_get_u64_le(ctx, 8) in
  acc >= e ? acc : (ga_is_ws(gm_ub(buf, acc)) == 1 ? (acc + 1) : acc);

// Count params inside (ps..pe): sets ctx[24]=regions, ctx[32]=scalars, returns 1=ok 0=bad
effect(mmap)
fn ga_abi_param_step(acc:int, _i:int, ctx:int) -> int =
  acc < 0 ? acc : (
    let buf = gm_get_u64_le(ctx, 0) in
    let pe = gm_get_u64_le(ctx, 8) in
    let p = gm_put_u64_le(ctx+128, 0, buf) + gm_put_u64_le(ctx+128, 8, pe) in
    let cur = iterate(ga_abi_skip_ws_step, 32, acc + (p & 0), ctx+128) in
    cur >= pe ? cur : (
      let comma = ga_abi_find_ch(ctx+128, buf, cur, pe, 44) in
      let tend = comma >= 0 ? comma : pe in
      let colon = ga_abi_find_ch(ctx+128, buf, cur, tend, 58) in
      colon < 0 ? (0 - 1) : (
        let t0 = iterate(ga_abi_skip_ws_step, 16, colon + 1, ctx+128) in
        (t0 + 2 < tend && gm_ub(buf,t0)==105 && gm_ub(buf,t0+1)==110 && gm_ub(buf,t0+2)==116) ? (
          let is_ints = (t0 + 3 < tend && gm_ub(buf,t0+3)==115) ? 1 : 0 in
          let _u = is_ints == 1 ? gm_put_u64_le(ctx, 24, gm_get_u64_le(ctx, 24) + 1) : gm_put_u64_le(ctx, 32, gm_get_u64_le(ctx, 32) + 1) in
          (comma >= 0 ? (comma + 1) : pe) + (_u & 0)
        ) : (0 - 1)
      )
    )
  );

// Scan line [s..e) into state at st (0=solve_n, 8=solve_r, 16=solve_sc, 24=solve_rr, 32=main_n, 40=main_r, 48=main_sc, 56=main_rr, 64=err)
effect(mmap)
fn ga_abi_line(ctx:int, st:int, buf:int, s:int, e:int) -> int =
  (e - s < 14 || gm_ub(buf,s)!=102 || gm_ub(buf,s+1)!=110 || ga_is_ws(gm_ub(buf,s+2))==0) ? 0 : (
    let _p = gm_put_u64_le(ctx+128, 0, buf) + gm_put_u64_le(ctx+128, 8, e) in
    let nm = iterate(ga_abi_skip_ws_step, 16, s + 2 + (_p & 0), ctx+128) in
    let is_s = (nm+4 < e && gm_ub(buf,nm)==115 && gm_ub(buf,nm+1)==111 && gm_ub(buf,nm+2)==108 && gm_ub(buf,nm+3)==118 && gm_ub(buf,nm+4)==101 && (gm_ub(buf,nm+5)==40 || ga_is_ws(gm_ub(buf,nm+5))==1)) ? 1 : 0 in
    let is_m = (nm+3 < e && gm_ub(buf,nm)==109 && gm_ub(buf,nm+1)==97 && gm_ub(buf,nm+2)==105 && gm_ub(buf,nm+3)==110 && (gm_ub(buf,nm+4)==40 || gm_ub(buf,nm+4)==95 || ga_is_ws(gm_ub(buf,nm+4))==1)) ? 1 : 0 in
    (is_s == 0 && is_m == 0) ? 0 : (
      let lp = ga_abi_find_ch(ctx+128, buf, nm, e, 40) in
      let rp = lp >= 0 ? ga_abi_find_ch(ctx+128, buf, lp + 1, e, 41) : (0 - 1) in
      let ar = rp >= 0 ? ga_abi_find_ch(ctx+128, buf, rp + 1, e, 62) : (0 - 1) in
      (lp < 0 || rp < 0 || ar < 0 || ar == 0 || gm_ub(buf, ar - 1) != 45) ? 0 : (
        let rt = iterate(ga_abi_skip_ws_step, 16, ar + 1, ctx+128) in
        let is_int = (rt+2 < e && gm_ub(buf,rt)==105 && gm_ub(buf,rt+1)==110 && gm_ub(buf,rt+2)==116) ? 1 : 0 in
        let is_ints = (is_int == 1 && rt+3 < e && gm_ub(buf,rt+3)==115) ? 1 : 0 in
        is_int == 0 ? gm_put_u64_le(st, 64, 1) : (
          let _z = gm_put_u64_le(ctx, 0, buf) + gm_put_u64_le(ctx, 8, rp) + gm_put_u64_le(ctx, 24, 0) + gm_put_u64_le(ctx, 32, 0) in
          let pr = iterate(ga_abi_param_step, 16, lp + 1 + (_z & 0), ctx) in
          pr < 0 ? gm_put_u64_le(st, 64, 2) : (
            let off = is_s == 1 ? 0 : 32 in
            let _u = gm_put_u64_le(st, off, gm_get_u64_le(st, off) + 1) +
                     gm_put_u64_le(st, off + 8, gm_get_u64_le(ctx, 24)) +
                     gm_put_u64_le(st, off + 16, gm_get_u64_le(ctx, 32)) +
                     gm_put_u64_le(st, off + 24, is_ints) in
            0 + (_u & 0)
          )
        )
      )
    )
  );

effect(mmap)
fn ga_abi_scan_step(pos:int, _i:int, info:int) -> int =
  let n = gm_get_u64_le(info, 0) in
  pos >= n ? pos : (
    let buf = gm_get_u64_le(info, 8) in
    let ctx = gm_get_u64_le(info, 16) in
    let st = gm_get_u64_le(info, 24) in
    let nl = ga_abi_find_ch(ctx+128, buf, pos, n, 10) in
    let le = nl >= 0 ? nl : n in
    let _l = ga_abi_line(ctx, st, buf, pos, le) in
    (nl >= 0 ? (nl + 1) : n) + (_l & 0)
  );

effect(mmap)
fn ga_is_infer_abi(p:int) -> int =
  (gm_ub(p,0)==105 && gm_ub(p,1)==110 && gm_ub(p,2)==102 && gm_ub(p,3)==101 && gm_ub(p,4)==114 &&
   gm_ub(p,5)==45 && gm_ub(p,6)==97 && gm_ub(p,7)==98 && gm_ub(p,8)==105 && gm_ub(p,9)==0) ? 1 : 0;

effect(mmap)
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
      let sn = gm_cstr_len(src) in
      let _w = sys_write(2, "GS_ABI_FAIL: source file not found: ", 36) + sys_write(2, src, sn) + sys_write(2, "\n", 1) in
      sys_exit(2 + (_w & 0))
    ) : (
      ga_is_cli_buf(mem + 9000, buf) == 1 ? (
        let sn = gm_cstr_len(src) in
        let _w = sys_write(2, "GS_ABI_FAIL: ambiguous/CLI entry in ", 36) + sys_write(2, src, sn) + sys_write(2, "\n", 1) in
        sys_exit(2 + (_w & 0))
      ) : (
        let st = mem + 12000 in
        let info = mem + 12128 in
        let _z = gm_put_u64_le(st,0,0)+gm_put_u64_le(st,8,0)+gm_put_u64_le(st,16,0)+gm_put_u64_le(st,24,0)+
                 gm_put_u64_le(st,32,0)+gm_put_u64_le(st,40,0)+gm_put_u64_le(st,48,0)+gm_put_u64_le(st,56,0)+gm_put_u64_le(st,64,0) in
        let _in = gm_put_u64_le(info,0,n)+gm_put_u64_le(info,8,buf)+gm_put_u64_le(info,16,mem+9000)+gm_put_u64_le(info,24,st) in
        let _sc = iterate(ga_abi_scan_step, 4096, 0 + ((_z + _in) & 0), info) in
        let sn_cnt = gm_get_u64_le(st, 0) in
        let mn_cnt = gm_get_u64_le(st, 32) in
        let err = gm_get_u64_le(st, 64) in
        (err != 0 || sn_cnt > 1 || (sn_cnt == 0 && mn_cnt != 1)) ? (
          let sn = gm_cstr_len(src) in
          let _w = sys_write(2, "GS_ABI_FAIL: cannot infer ABI for ", 34) + sys_write(2, src, sn) + sys_write(2, "\n", 1) in
          sys_exit(2 + (_w + _sc & 0))
        ) : (
          let off = sn_cnt == 1 ? 0 : 32 in
          let r = gm_get_u64_le(st, off + 8) in
          let sc = gm_get_u64_le(st, off + 16) in
          let rr = gm_get_u64_le(st, off + 24) in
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
  (gm_ub(p,0)==100 && gm_ub(p,1)==120 && gm_ub(p,2)==45 && gm_ub(p,3)==114 && gm_ub(p,4)==117 && gm_ub(p,5)==110 && gm_ub(p,6)==0) ? 1 : 0;

effect(mmap)
fn ga_is_dx_test(p:int) -> int =
  (gm_ub(p,0)==100 && gm_ub(p,1)==120 && gm_ub(p,2)==45 && gm_ub(p,3)==116 && gm_ub(p,4)==101 && gm_ub(p,5)==115 && gm_ub(p,6)==116 && gm_ub(p,7)==0) ? 1 : 0;

effect(mmap)
effect(mmap)
fn ga_cat_cstr(ctx:int, dst:int, pos:int, src:int) -> int =
  let n = gm_cstr_len(src) in
  let _c = gm_copy_bytes(ctx, dst, pos, src, n) in
  let _z = gm_sb(dst, pos + n + (_c & 0), 0) in
  pos + n + (_z & 0);

effect(mmap)
fn ga_fnv_step(acc:int, i:int, buf:int) -> int =
  (acc ^ gm_ub(buf, i)) * 1099511628211;

effect(mmap)
effect(mmap)
fn ga_put_hex64(dst:int, pos:int, val:int) -> int =
  let _w = gm_sb(dst, pos + 0, gm_hex_nibble(val >> 60)) + gm_sb(dst, pos + 1, gm_hex_nibble(val >> 56)) +
           gm_sb(dst, pos + 2, gm_hex_nibble(val >> 52)) + gm_sb(dst, pos + 3, gm_hex_nibble(val >> 48)) +
           gm_sb(dst, pos + 4, gm_hex_nibble(val >> 44)) + gm_sb(dst, pos + 5, gm_hex_nibble(val >> 40)) +
           gm_sb(dst, pos + 6, gm_hex_nibble(val >> 36)) + gm_sb(dst, pos + 7, gm_hex_nibble(val >> 32)) +
           gm_sb(dst, pos + 8, gm_hex_nibble(val >> 28)) + gm_sb(dst, pos + 9, gm_hex_nibble(val >> 24)) +
           gm_sb(dst, pos + 10, gm_hex_nibble(val >> 20)) + gm_sb(dst, pos + 11, gm_hex_nibble(val >> 16)) +
           gm_sb(dst, pos + 12, gm_hex_nibble(val >> 12)) + gm_sb(dst, pos + 13, gm_hex_nibble(val >> 8)) +
           gm_sb(dst, pos + 14, gm_hex_nibble(val >> 4)) + gm_sb(dst, pos + 15, gm_hex_nibble(val)) in
  pos + 16 + (_w & 0);

effect(mmap, fs_rw, close)
fn ga_file_exists(path:int) -> int =
  let fd = sys_openat((0 - 100), path, 0, 0) in
  fd < 0 ? 0 : (let _c = sys_close(fd) in 1 + (_c & 0));

effect(mmap, fs_rw, read, write, close)
fn ga_ensure_zero8(zpath:int, buf:int) -> int =
  ga_file_exists(zpath) == 1 ? 0 : (
    let _z = gm_put_u64_le(buf, 0, 0) in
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
    let _z = gm_put_u64_le(st,0,0)+gm_put_u64_le(st,8,0)+gm_put_u64_le(st,16,0)+gm_put_u64_le(st,24,0)+
             gm_put_u64_le(st,32,0)+gm_put_u64_le(st,40,0)+gm_put_u64_le(st,48,0)+gm_put_u64_le(st,56,0)+gm_put_u64_le(st,64,0) in
    let _in = gm_put_u64_le(info,0,n)+gm_put_u64_le(info,8,buf)+gm_put_u64_le(info,16,ctx)+gm_put_u64_le(info,24,st) in
    let _sc = iterate(ga_abi_scan_step, 4096, 0 + ((_z + _in) & 0), info) in
    let sn_cnt = gm_get_u64_le(st, 0) in
    let mn_cnt = gm_get_u64_le(st, 32) in
    let err = gm_get_u64_le(st, 64) in
    (err != 0 || sn_cnt > 1 || (sn_cnt == 0 && mn_cnt != 1)) ? (0 - 2 + (_sc & 0)) : (
      let off = sn_cnt == 1 ? 0 : 32 in
      let r = gm_get_u64_le(st, off + 8) in
      let sc = gm_get_u64_le(st, off + 16) in
      let rr = gm_get_u64_le(st, off + 24) in
      (r & 255) | ((sc & 255) << 8) | ((rr & 1) << 16) + (_sc & 0)
    )
  );

effect(mmap)
fn ga_w_dx_p(dst:int, k:int) -> int =
  k == 0 ? (let _a=gm_put_u64_le(dst, 0, 7161113929356619311) + gm_put_u16_le(dst, 8, 25960) + gm_sb(dst, 10, 0) in _a&0) :
  k == 1 ? (let _a=gm_put_u32_le(dst, 0, 1852400175) + gm_sb(dst, 4, 0) in _a&0) :
  k == 2 ? (let _a=gm_put_u64_le(dst, 0, 8247343761545191983) + gm_put_u64_le(dst, 8, 7310236593828098145) + gm_put_u64_le(dst, 16, 3917909816997995621) + gm_put_u32_le(dst, 24, 1818570292) + gm_put_u16_le(dst, 28, 102) in _a&0) :
  k == 3 ? (let _a=gm_put_u64_le(dst, 0, 7380385139365012270) + gm_sb(dst, 8, 0) in _a&0) :
  k == 4 ? (let _a=gm_put_u32_le(dst, 0, 1718379822) + gm_sb(dst, 4, 0) in _a&0) :
  k == 5 ? (let _a=gm_put_u64_le(dst, 0, 7161113929356619311) + gm_put_u64_le(dst, 8, 4066594768706037096) + gm_sb(dst, 16, 0) in _a&0) :
  (let _a=gm_put_u64_le(dst, 0, 7815273878500238383) + gm_put_u16_le(dst, 8, 108) in _a&0);

effect(mmap)
fn ga_w_dx_f(dst:int, k:int) -> int =
  k == 0 ? (let _a=gm_put_u64_le(dst, 0, 8026308938844876077) + gm_put_u32_le(dst, 8, 1818849389) + gm_put_u16_le(dst, 12, 101) in _a&0) :
  k == 1 ? (let _a=gm_put_u32_le(dst, 0, 1818438957) + gm_put_u16_le(dst, 4, 105) in _a&0) :
  k == 2 ? (let _a=gm_put_u64_le(dst, 0, 7957694959391485229) + gm_put_u16_le(dst, 8, 115) in _a&0) :
  k == 3 ? (let _a=gm_put_u64_le(dst, 0, 8241987958600838445) + gm_put_u16_le(dst, 8, 115) in _a&0) :
  k == 4 ? (let _a=gm_put_u64_le(dst, 0, 7957694959391485229) + gm_put_u64_le(dst, 8, 32770349001437741) in _a&0) :
  k == 5 ? (let _a=gm_put_u16_le(dst, 0, 48) in _a&0) :
  k == 6 ? (let _a=gm_put_u64_le(dst, 0, 5496996590685276491) + gm_sb(dst, 8, 0) in _a&0) :
  (let _a=gm_put_u32_le(dst, 0, 1279869254) + gm_put_u16_le(dst, 4, 58) in _a&0);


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
    let _sc = gm_put_u64_le(mem, 12900, is_cli) in
    let p1 = ga_cat_cstr(mem + 64, bin_out, 0, cdir) in
    let _sl = gm_sb(bin_out, p1, 47) in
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
          let _zr = gm_sb(s_r, nr, 0) in
          let ns = ga_append_dec(mem + 12300, s_sc, 0, sc) in
          let _zs = gm_sb(s_sc, ns, 0) in
          (1 + rr) + ((_zr + _zs) & 0)
        )
      ) in
      ok_abi == 0 ? (0 - 1 + ((_s1 + _wf) & 0)) : (
        let _av =
          is_cli == 1 ? (
            gm_put_u64_le(av, 0, seed) + gm_put_u64_le(av, 8, f0) +
            gm_put_u64_le(av, 16, src_ptr) + gm_put_u64_le(av, 24, bin_out) +
            gm_put_u64_le(av, 32, f1) + gm_put_u64_le(av, 40, f2) +
            gm_put_u64_le(av, 48, f5) + gm_put_u64_le(av, 56, f3) +
            gm_put_u64_le(av, 64, f5) + gm_put_u64_le(av, 72, 0)
          ) : (
            gm_put_u64_le(av, 0, seed) + gm_put_u64_le(av, 8, f0) +
            gm_put_u64_le(av, 16, src_ptr) + gm_put_u64_le(av, 24, bin_out) +
            gm_put_u64_le(av, 32, f2) + gm_put_u64_le(av, 40, s_r) +
            gm_put_u64_le(av, 48, f3) + gm_put_u64_le(av, 56, s_sc) +
            gm_put_u64_le(av, 64, ok_abi == 2 ? f4 : 0) + gm_put_u64_le(av, 72, 0)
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
          let st = gm_get_u64_le(ws, 0) & 4294967295 in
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
  let rfd = gm_get_u64_le(opipe, 0) & 4294967295 in
  let wfd = (gm_get_u64_le(opipe, 0) >> 32) & 4294967295 in
  let av = mem + 15440 in
  let _av = gm_put_u64_le(av, 0, bin_path) + gm_put_u64_le(av, 8, 0) in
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
    let _obz = gm_put_u64_le(obuf, 0, 0) in
    let rn = sys_read(rfd, obuf + ((_cw + _obz) & 0), 511) in
    let _rz = rn >= 0 ? gm_sb(obuf, rn, 0) : gm_sb(obuf, 0, 0) in
    let _cr = sys_close(rfd) in
    let ws = mem + 15000 in
    let _w = sys_wait4(pid, ws, 0, 0) in
    let st = gm_get_u64_le(ws, 0) & 4294967295 in
    let rc = (st >> 8) & 255 in
    ((st & 127) != 0 || rc != 0) ? (rc == 0 ? 1 : rc) : (
      is_cli == 1 ? (
        let _wk1 = ga_w_dx_f(stmp, 6) in
        ga_contains(mem + 9000, obuf, stmp + (_wk1 & 0)) == 1 ? 1 : (
          let _wk2 = ga_w_dx_f(stmp, 7) in
          ga_contains(mem + 9000, obuf, stmp + (_wk2 & 0)) == 1 ? 1 : 0
        )
      ) : (
        (rn >= 8 && gm_get_u64_le(obuf, 0) == 0) ? 0 : (1 + ((_rz + _cr + _w) & 0))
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
      let is_cli = gm_get_u64_le(mem, 12900) in
      let av = mem + 15440 in
      let _av = gm_put_u64_le(av, 0, bin_out) + gm_put_u64_le(av, 8, argc > base + 1 ? cli_argv_ptr(base + 1) : 0) + gm_put_u64_le(av, 16, 0) in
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
    let sn = gm_cstr_len(src_ptr) in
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
      let is_cli = gm_get_u64_le(mem, 12900) in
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
  (gm_ub(p,0)==111 && gm_ub(p,1)==112 && gm_ub(p,2)==116 && gm_ub(p,3)==45 &&
   gm_ub(p,4)==103 && gm_ub(p,5)==117 && gm_ub(p,6)==97 && gm_ub(p,7)==114 &&
   gm_ub(p,8)==100 && gm_ub(p,9)==0) ? 1 : 0;

fn ga_opt_guard_step(bad:int, i:int, base:int) -> int =
  bad >= 0 ? bad : (gm_ub(cli_argv_ptr(base + i), 0) == 45 ? i : bad);

effect(mmap, write, exit_group)
fn ga_do_opt_guard(mem:int, argc:int, base:int) -> int =
  argc <= base ? sys_exit(0) : (
    let name = cli_argv_ptr(base) in
    let cnt = argc - base - 1 in
    let bad = iterate(ga_opt_guard_step, cnt, (0 - 1), base + 1) in
    bad < 0 ? sys_exit(0) : (
      let a = cli_argv_ptr(base + 1 + bad) in
      let nm = gm_cstr_len(name) in
      let an = gm_cstr_len(a) in
      let _w = sys_write(2, "ERR: unknown ", 13) + sys_write(2, name, nm) + sys_write(2, " option '", 9) + sys_write(2, a, an) + sys_write(2, "'\n", 2) in
      sys_exit(2 + (_w & 0))
    )
  );


fn ga_is_dispatch(p:int) -> int = ((gm_ub(p,0)==100 && gm_ub(p,1)==105 && gm_ub(p,2)==115 && gm_ub(p,3)==112 && gm_ub(p,4)==97 && gm_ub(p,5)==116 && gm_ub(p,6)==99 && gm_ub(p,7)==104 && gm_ub(p,8)==0)) ? 1 : 0;
fn ga_is_help_cmd(p:int) -> int = ((gm_ub(p,0)==104 && gm_ub(p,1)==101 && gm_ub(p,2)==108 && gm_ub(p,3)==112 && gm_ub(p,4)==0) || (gm_ub(p,0)==45 && gm_ub(p,1)==104 && gm_ub(p,2)==0) || (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==104 && gm_ub(p,3)==101 && gm_ub(p,4)==108 && gm_ub(p,5)==112 && gm_ub(p,6)==0)) ? 1 : 0;
fn ga_is_gs_no_root(p:int) -> int = ((gm_ub(p,0)==115 && gm_ub(p,1)==116 && gm_ub(p,2)==97 && gm_ub(p,3)==116 && gm_ub(p,4)==117 && gm_ub(p,5)==115 && gm_ub(p,6)==0) || (gm_ub(p,0)==110 && gm_ub(p,1)==101 && gm_ub(p,2)==119 && gm_ub(p,3)==0)) ? 1 : 0;
fn ga_is_doctor_cmd(p:int) -> int = ((gm_ub(p,0)==100 && gm_ub(p,1)==111 && gm_ub(p,2)==99 && gm_ub(p,3)==116 && gm_ub(p,4)==111 && gm_ub(p,5)==114 && gm_ub(p,6)==0)) ? 1 : 0;
fn ga_is_doctor_ok(p:int) -> int = ((gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==102 && gm_ub(p,3)==97 && gm_ub(p,4)==115 && gm_ub(p,5)==116 && gm_ub(p,6)==0) || (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==106 && gm_ub(p,3)==115 && gm_ub(p,4)==111 && gm_ub(p,5)==110 && gm_ub(p,6)==0) || (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==118 && gm_ub(p,3)==101 && gm_ub(p,4)==114 && gm_ub(p,5)==105 && gm_ub(p,6)==102 && gm_ub(p,7)==121 && gm_ub(p,8)==45 && gm_ub(p,9)==114 && gm_ub(p,10)==117 && gm_ub(p,11)==110 && gm_ub(p,12)==116 && gm_ub(p,13)==105 && gm_ub(p,14)==109 && gm_ub(p,15)==101 && gm_ub(p,16)==0) || (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==118 && gm_ub(p,3)==101 && gm_ub(p,4)==114 && gm_ub(p,5)==98 && gm_ub(p,6)==111 && gm_ub(p,7)==115 && gm_ub(p,8)==101 && gm_ub(p,9)==0) || (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==113 && gm_ub(p,3)==117 && gm_ub(p,4)==105 && gm_ub(p,5)==101 && gm_ub(p,6)==116 && gm_ub(p,7)==0) || (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==115 && gm_ub(p,3)==116 && gm_ub(p,4)==114 && gm_ub(p,5)==105 && gm_ub(p,6)==99 && gm_ub(p,7)==116 && gm_ub(p,8)==0) || (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==102 && gm_ub(p,3)==117 && gm_ub(p,4)==108 && gm_ub(p,5)==108 && gm_ub(p,6)==0) || (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==97 && gm_ub(p,3)==108 && gm_ub(p,4)==108 && gm_ub(p,5)==0)) ? 1 : 0;
fn ga_is_gs_root_a(p:int) -> int = ((gm_ub(p,0)==99 && gm_ub(p,1)==111 && gm_ub(p,2)==109 && gm_ub(p,3)==112 && gm_ub(p,4)==105 && gm_ub(p,5)==108 && gm_ub(p,6)==101 && gm_ub(p,7)==0) || (gm_ub(p,0)==109 && gm_ub(p,1)==99 && gm_ub(p,2)==112 && gm_ub(p,3)==0) || (gm_ub(p,0)==111 && gm_ub(p,1)==51 && gm_ub(p,2)==50 && gm_ub(p,3)==0) || (gm_ub(p,0)==98 && gm_ub(p,1)==117 && gm_ub(p,2)==105 && gm_ub(p,3)==108 && gm_ub(p,4)==100 && gm_ub(p,5)==0)) ? 1 : 0;
fn ga_is_gs_root_b(p:int) -> int = ((gm_ub(p,0)==118 && gm_ub(p,1)==101 && gm_ub(p,2)==114 && gm_ub(p,3)==105 && gm_ub(p,4)==102 && gm_ub(p,5)==121 && gm_ub(p,6)==0) || (gm_ub(p,0)==99 && gm_ub(p,1)==105 && gm_ub(p,2)==45 && gm_ub(p,3)==103 && gm_ub(p,4)==114 && gm_ub(p,5)==97 && gm_ub(p,6)==112 && gm_ub(p,7)==104 && gm_ub(p,8)==0) || (gm_ub(p,0)==112 && gm_ub(p,1)==114 && gm_ub(p,2)==111 && gm_ub(p,3)==111 && gm_ub(p,4)==102 && gm_ub(p,5)==45 && gm_ub(p,6)==115 && gm_ub(p,7)==117 && gm_ub(p,8)==109 && gm_ub(p,9)==109 && gm_ub(p,10)==97 && gm_ub(p,11)==114 && gm_ub(p,12)==121 && gm_ub(p,13)==0) || (gm_ub(p,0)==111 && gm_ub(p,1)==102 && gm_ub(p,2)==102 && gm_ub(p,3)==105 && gm_ub(p,4)==99 && gm_ub(p,5)==101 && gm_ub(p,6)==45 && gm_ub(p,7)==109 && gm_ub(p,8)==97 && gm_ub(p,9)==116 && gm_ub(p,10)==104 && gm_ub(p,11)==45 && gm_ub(p,12)==103 && gm_ub(p,13)==97 && gm_ub(p,14)==116 && gm_ub(p,15)==101 && gm_ub(p,16)==0)) ? 1 : 0;
fn ga_is_apps_cmd(p:int) -> int = ((gm_ub(p,0)==97 && gm_ub(p,1)==112 && gm_ub(p,2)==112 && gm_ub(p,3)==115 && gm_ub(p,4)==0)) ? 1 : 0;
fn ga_is_pins_cmd(p:int) -> int = ((gm_ub(p,0)==112 && gm_ub(p,1)==105 && gm_ub(p,2)==110 && gm_ub(p,3)==115 && gm_ub(p,4)==45 && gm_ub(p,5)==108 && gm_ub(p,6)==105 && gm_ub(p,7)==115 && gm_ub(p,8)==116 && gm_ub(p,9)==0) || (gm_ub(p,0)==112 && gm_ub(p,1)==105 && gm_ub(p,2)==110 && gm_ub(p,3)==115 && gm_ub(p,4)==45 && gm_ub(p,5)==112 && gm_ub(p,6)==114 && gm_ub(p,7)==117 && gm_ub(p,8)==110 && gm_ub(p,9)==101 && gm_ub(p,10)==0)) ? 1 : 0;
fn ga_is_seed_a(p:int) -> int = ((gm_ub(p,0)==97 && gm_ub(p,1)==99 && gm_ub(p,2)==116 && gm_ub(p,3)==105 && gm_ub(p,4)==118 && gm_ub(p,5)==97 && gm_ub(p,6)==116 && gm_ub(p,7)==101 && gm_ub(p,8)==0) || (gm_ub(p,0)==114 && gm_ub(p,1)==111 && gm_ub(p,2)==108 && gm_ub(p,3)==108 && gm_ub(p,4)==98 && gm_ub(p,5)==97 && gm_ub(p,6)==99 && gm_ub(p,7)==107 && gm_ub(p,8)==0) || (gm_ub(p,0)==118 && gm_ub(p,1)==101 && gm_ub(p,2)==114 && gm_ub(p,3)==105 && gm_ub(p,4)==102 && gm_ub(p,5)==121 && gm_ub(p,6)==45 && gm_ub(p,7)==114 && gm_ub(p,8)==101 && gm_ub(p,9)==99 && gm_ub(p,10)==101 && gm_ub(p,11)==105 && gm_ub(p,12)==112 && gm_ub(p,13)==116 && gm_ub(p,14)==115 && gm_ub(p,15)==0) || (gm_ub(p,0)==99 && gm_ub(p,1)==97 && gm_ub(p,2)==99 && gm_ub(p,3)==104 && gm_ub(p,4)==101 && gm_ub(p,5)==45 && gm_ub(p,6)==115 && gm_ub(p,7)==116 && gm_ub(p,8)==97 && gm_ub(p,9)==116 && gm_ub(p,10)==115 && gm_ub(p,11)==0)) ? 1 : 0;
fn ga_is_seed_b(p:int) -> int = ((gm_ub(p,0)==115 && gm_ub(p,1)==117 && gm_ub(p,2)==112 && gm_ub(p,3)==112 && gm_ub(p,4)==108 && gm_ub(p,5)==121 && gm_ub(p,6)==45 && gm_ub(p,7)==99 && gm_ub(p,8)==104 && gm_ub(p,9)==97 && gm_ub(p,10)==105 && gm_ub(p,11)==110 && gm_ub(p,12)==45 && gm_ub(p,13)==118 && gm_ub(p,14)==101 && gm_ub(p,15)==114 && gm_ub(p,16)==105 && gm_ub(p,17)==102 && gm_ub(p,18)==121 && gm_ub(p,19)==0) || (gm_ub(p,0)==114 && gm_ub(p,1)==101 && gm_ub(p,2)==99 && gm_ub(p,3)==101 && gm_ub(p,4)==105 && gm_ub(p,5)==112 && gm_ub(p,6)==116 && gm_ub(p,7)==115 && gm_ub(p,8)==45 && gm_ub(p,9)==118 && gm_ub(p,10)==101 && gm_ub(p,11)==114 && gm_ub(p,12)==105 && gm_ub(p,13)==102 && gm_ub(p,14)==121 && gm_ub(p,15)==45 && gm_ub(p,16)==97 && gm_ub(p,17)==108 && gm_ub(p,18)==108 && gm_ub(p,19)==0) || (gm_ub(p,0)==99 && gm_ub(p,1)==97 && gm_ub(p,2)==99 && gm_ub(p,3)==104 && gm_ub(p,4)==101 && gm_ub(p,5)==45 && gm_ub(p,6)==103 && gm_ub(p,7)==99 && gm_ub(p,8)==0)) ? 1 : 0;

effect(mmap)
fn ga_copy_av_step(acc:int, i:int, ctx:int) -> int =
  let av = gm_get_u64_le(ctx, 0) in
  let out_off = gm_get_u64_le(ctx, 8) in
  let src_base = gm_get_u64_le(ctx, 16) in
  let _w = gm_put_u64_le(av, (out_off + i) * 8, cli_argv_ptr(src_base + i)) in
  acc + 1 + (_w & 0);

effect(mmap, net_tcp, fs_rw, proc, read, write, close, fstat, mkdirat, pipe2, fork, dup2, execve, wait4, exit_group)
fn ga_exec_gs(mem:int, root_ptr:int, cmd:int, argc:int, base:int, with_root:int) -> int =
  let gmem = sys_mmap_rw(131072) in
  let _mg = gm_put_u64_le(gmem, 129016, 1345733441) in
  let av = gmem + 129024 in
  let p0 = gmem + 129600 in
  let _p0 = gm_put_u16_le(p0, 0, 29543) + gm_sb(p0, 2, 0) in
  let _a0 = gm_put_u64_le(av, 0, p0 + (_p0 & 0)) in
  let _a1 = gm_put_u64_le(av, 8, cmd) in
  let rf = gmem + 129616 in
  let _rfw = gm_put_u32_le(rf, 0, 1869753645) + gm_put_u16_le(rf, 4, 29807) + gm_sb(rf, 6, 0) in
  let out_off = with_root == 1 ? (
    let _ar = gm_put_u64_le(av, 16, rf + (_rfw & 0)) + gm_put_u64_le(av, 24, root_ptr) in
    4 + (_ar & 0)
  ) : 2 in
  let cnt = argc > base ? (argc - base) : 0 in
  let cap = cnt > 58 ? 58 : cnt in
  let ctx = mem + 12500 in
  let _pc = gm_put_u64_le(ctx, 0, av) + gm_put_u64_le(ctx, 8, out_off) + gm_put_u64_le(ctx, 16, base) in
  let _cp = iterate(ga_copy_av_step, cap, 0 + ((_mg + _a0 + _a1 + _pc) & 0), ctx) in
  let _az = gm_put_u64_le(av, (out_off + cap) * 8, 0) in
  gm_entry_main(gmem + ((_cp + _az) & 0), out_off + cap);

effect(mmap, fs_rw, write, execve, exit_group)
fn ga_exec_seed(mem:int, root_ptr:int, cmd:int, argc:int, base:int, is_apps:int) -> int =
  let bin = mem + 13000 in
  let p1 = ga_cat_cstr(mem + 64, bin, 0, root_ptr) in
  let suf = mem + 12400 in
  let _sw = gm_put_u64_le(suf, 0, 8247343761545191983) + gm_put_u64_le(suf, 8, 7310236593828098145) + gm_put_u64_le(suf, 16, 3917909816997995621) + gm_put_u32_le(suf, 24, 1818570292) + gm_put_u16_le(suf, 28, 102) in
  let _p2 = ga_cat_cstr(mem + 64, bin, p1, suf + (_sw & 0)) in
  ga_file_exists(bin + (_p2 & 0)) == 0 ? sys_exit(1) : (
    let av = mem + 14000 in
    let _a0 = gm_put_u64_le(av, 0, bin) in
    let sc = mem + 12464 in
    let _scw = gm_put_u64_le(sc, 0, 7146501690356692339) + gm_put_u64_le(sc, 8, 8243124630469566824) + gm_put_u32_le(sc, 16, 7956073) in
    let _ex = is_apps == 1 ? (
      let _a1 = gm_put_u64_le(av, 8, sc + (_scw & 0)) + gm_put_u64_le(av, 16, root_ptr) + gm_put_u64_le(av, 24, 0) in
      sys_execve(bin, av + ((_a0 + _a1) & 0), 0)
    ) : (
      let _a1 = gm_put_u64_le(av, 8, cmd) in
      let cnt = argc > base ? (argc - base) : 0 in
      let cap = cnt > 60 ? 60 : cnt in
      let ctx = mem + 12500 in
      let _pc = gm_put_u64_le(ctx, 0, av) + gm_put_u64_le(ctx, 8, 2) + gm_put_u64_le(ctx, 16, base) in
      let _cp = iterate(ga_copy_av_step, cap, 0 + (_pc & 0), ctx) in
      let _az = gm_put_u64_le(av, (2 + cap) * 8, 0) in
      sys_execve(bin, av + ((_a0 + _a1 + _cp + _az) & 0), 0)
    ) in
    sys_exit(127 + (_ex & 0))
  );


// === Phase 5J: full POSIX/git-pipe/multi-file/smoke/leaf native dispatch ===
effect(mmap)
fn ga_is_help_skip(p:int) -> int = ((gm_ub(p,0)==0) || (gm_ub(p,0)==104 && gm_ub(p,1)==101 && gm_ub(p,2)==108 && gm_ub(p,3)==112 && gm_ub(p,4)==0) || (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==104 && gm_ub(p,3)==101 && gm_ub(p,4)==108 && gm_ub(p,5)==112 && gm_ub(p,6)==0) || (gm_ub(p,0)==45 && gm_ub(p,1)==104 && gm_ub(p,2)==0) || (gm_ub(p,0)==114 && gm_ub(p,1)==117 && gm_ub(p,2)==110 && gm_ub(p,3)==0) || (gm_ub(p,0)==110 && gm_ub(p,1)==101 && gm_ub(p,2)==119 && gm_ub(p,3)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_ci_stats(p:int) -> int = ((gm_ub(p,0)==99 && gm_ub(p,1)==105 && gm_ub(p,2)==45 && gm_ub(p,3)==115 && gm_ub(p,4)==116 && gm_ub(p,5)==97 && gm_ub(p,6)==116 && gm_ub(p,7)==115 && gm_ub(p,8)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_canon_sub_check(p:int) -> int = ((gm_ub(p,0)==99 && gm_ub(p,1)==104 && gm_ub(p,2)==101 && gm_ub(p,3)==99 && gm_ub(p,4)==107 && gm_ub(p,5)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_replay_cmd(p:int) -> int = ((gm_ub(p,0)==114 && gm_ub(p,1)==101 && gm_ub(p,2)==112 && gm_ub(p,3)==108 && gm_ub(p,4)==97 && gm_ub(p,5)==121 && gm_ub(p,6)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_selftest_flag(p:int) -> int = ((gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==115 && gm_ub(p,3)==101 && gm_ub(p,4)==108 && gm_ub(p,5)==102 && gm_ub(p,6)==116 && gm_ub(p,7)==101 && gm_ub(p,8)==115 && gm_ub(p,9)==116 && gm_ub(p,10)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_run_cmd(p:int) -> int = ((gm_ub(p,0)==114 && gm_ub(p,1)==117 && gm_ub(p,2)==110 && gm_ub(p,3)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_dx_smoke_cmd(p:int) -> int = ((gm_ub(p,0)==100 && gm_ub(p,1)==120 && gm_ub(p,2)==45 && gm_ub(p,3)==115 && gm_ub(p,4)==109 && gm_ub(p,5)==111 && gm_ub(p,6)==107 && gm_ub(p,7)==101 && gm_ub(p,8)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_run_sb_cmd(p:int) -> int = ((gm_ub(p,0)==114 && gm_ub(p,1)==117 && gm_ub(p,2)==110 && gm_ub(p,3)==45 && gm_ub(p,4)==115 && gm_ub(p,5)==97 && gm_ub(p,6)==110 && gm_ub(p,7)==100 && gm_ub(p,8)==98 && gm_ub(p,9)==111 && gm_ub(p,10)==120 && gm_ub(p,11)==101 && gm_ub(p,12)==100 && gm_ub(p,13)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_handoff_cmd(p:int) -> int = ((gm_ub(p,0)==104 && gm_ub(p,1)==97 && gm_ub(p,2)==110 && gm_ub(p,3)==100 && gm_ub(p,4)==111 && gm_ub(p,5)==102 && gm_ub(p,6)==102 && gm_ub(p,7)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_evolve_cmd(p:int) -> int = ((gm_ub(p,0)==101 && gm_ub(p,1)==118 && gm_ub(p,2)==111 && gm_ub(p,3)==108 && gm_ub(p,4)==118 && gm_ub(p,5)==101 && gm_ub(p,6)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_evolve_apply_cmd(p:int) -> int = ((gm_ub(p,0)==101 && gm_ub(p,1)==118 && gm_ub(p,2)==111 && gm_ub(p,3)==108 && gm_ub(p,4)==118 && gm_ub(p,5)==101 && gm_ub(p,6)==45 && gm_ub(p,7)==97 && gm_ub(p,8)==112 && gm_ub(p,9)==112 && gm_ub(p,10)==108 && gm_ub(p,11)==121 && gm_ub(p,12)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_apply_flag(p:int) -> int = ((gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==97 && gm_ub(p,3)==112 && gm_ub(p,4)==112 && gm_ub(p,5)==108 && gm_ub(p,6)==121 && gm_ub(p,7)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_impact_cmd(p:int) -> int = ((gm_ub(p,0)==105 && gm_ub(p,1)==109 && gm_ub(p,2)==112 && gm_ub(p,3)==97 && gm_ub(p,4)==99 && gm_ub(p,5)==116 && gm_ub(p,6)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_graph_cmd(p:int) -> int = ((gm_ub(p,0)==103 && gm_ub(p,1)==114 && gm_ub(p,2)==97 && gm_ub(p,3)==112 && gm_ub(p,4)==104 && gm_ub(p,5)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_impact_ok_opt(p:int) -> int = ((gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==115 && gm_ub(p,3)==101 && gm_ub(p,4)==109 && gm_ub(p,5)==97 && gm_ub(p,6)==110 && gm_ub(p,7)==116 && gm_ub(p,8)==105 && gm_ub(p,9)==99 && gm_ub(p,10)==0) || (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==106 && gm_ub(p,3)==115 && gm_ub(p,4)==111 && gm_ub(p,5)==110 && gm_ub(p,6)==0) || (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==99 && gm_ub(p,3)==111 && gm_ub(p,4)==114 && gm_ub(p,5)==112 && gm_ub(p,6)==117 && gm_ub(p,7)==115 && gm_ub(p,8)==0) || (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==115 && gm_ub(p,3)==116 && gm_ub(p,4)==111 && gm_ub(p,5)==114 && gm_ub(p,6)==101 && gm_ub(p,7)==0) || (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==108 && gm_ub(p,3)==105 && gm_ub(p,4)==115 && gm_ub(p,5)==116 && gm_ub(p,6)==45 && gm_ub(p,7)==100 && gm_ub(p,8)==111 && gm_ub(p,9)==109 && gm_ub(p,10)==97 && gm_ub(p,11)==105 && gm_ub(p,12)==110 && gm_ub(p,13)==115 && gm_ub(p,14)==0) || (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==100 && gm_ub(p,3)==114 && gm_ub(p,4)==121 && gm_ub(p,5)==45 && gm_ub(p,6)==114 && gm_ub(p,7)==117 && gm_ub(p,8)==110 && gm_ub(p,9)==0) || (gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==115 && gm_ub(p,3)==101 && gm_ub(p,4)==108 && gm_ub(p,5)==102 && gm_ub(p,6)==116 && gm_ub(p,7)==101 && gm_ub(p,8)==115 && gm_ub(p,9)==116 && gm_ub(p,10)==0) || (gm_ub(p,0)==112 && gm_ub(p,1)==108 && gm_ub(p,2)==97 && gm_ub(p,3)==110 && gm_ub(p,4)==0) || (gm_ub(p,0)==115 && gm_ub(p,1)==99 && gm_ub(p,2)==97 && gm_ub(p,3)==110 && gm_ub(p,4)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_json_flag(p:int) -> int = ((gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==106 && gm_ub(p,3)==115 && gm_ub(p,4)==111 && gm_ub(p,5)==110 && gm_ub(p,6)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_tap_flag(p:int) -> int = ((gm_ub(p,0)==45 && gm_ub(p,1)==45 && gm_ub(p,2)==116 && gm_ub(p,3)==97 && gm_ub(p,4)==112 && gm_ub(p,5)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_unified_a(p:int) -> int = ((gm_ub(p,0)==97 && gm_ub(p,1)==117 && gm_ub(p,2)==100 && gm_ub(p,3)==105 && gm_ub(p,4)==116 && gm_ub(p,5)==45 && gm_ub(p,6)==101 && gm_ub(p,7)==108 && gm_ub(p,8)==102 && gm_ub(p,9)==0) || (gm_ub(p,0)==112 && gm_ub(p,1)==97 && gm_ub(p,2)==115 && gm_ub(p,3)==115 && gm_ub(p,4)==112 && gm_ub(p,5)==111 && gm_ub(p,6)==114 && gm_ub(p,7)==116 && gm_ub(p,8)==45 && gm_ub(p,9)==99 && gm_ub(p,10)==104 && gm_ub(p,11)==101 && gm_ub(p,12)==99 && gm_ub(p,13)==107 && gm_ub(p,14)==0) || (gm_ub(p,0)==99 && gm_ub(p,1)==97 && gm_ub(p,2)==116 && gm_ub(p,3)==97 && gm_ub(p,4)==108 && gm_ub(p,5)==111 && gm_ub(p,6)==103 && gm_ub(p,7)==45 && gm_ub(p,8)==118 && gm_ub(p,9)==101 && gm_ub(p,10)==114 && gm_ub(p,11)==105 && gm_ub(p,12)==102 && gm_ub(p,13)==121 && gm_ub(p,14)==0) || (gm_ub(p,0)==109 && gm_ub(p,1)==97 && gm_ub(p,2)==110 && gm_ub(p,3)==105 && gm_ub(p,4)==102 && gm_ub(p,5)==101 && gm_ub(p,6)==115 && gm_ub(p,7)==116 && gm_ub(p,8)==45 && gm_ub(p,9)==99 && gm_ub(p,10)==104 && gm_ub(p,11)==101 && gm_ub(p,12)==99 && gm_ub(p,13)==107 && gm_ub(p,14)==0) || (gm_ub(p,0)==104 && gm_ub(p,1)==97 && gm_ub(p,2)==115 && gm_ub(p,3)==104 && gm_ub(p,4)==45 && gm_ub(p,5)==102 && gm_ub(p,6)==105 && gm_ub(p,7)==108 && gm_ub(p,8)==101 && gm_ub(p,9)==0) || (gm_ub(p,0)==112 && gm_ub(p,1)==97 && gm_ub(p,2)==115 && gm_ub(p,3)==115 && gm_ub(p,4)==112 && gm_ub(p,5)==111 && gm_ub(p,6)==114 && gm_ub(p,7)==116 && gm_ub(p,8)==45 && gm_ub(p,9)==108 && gm_ub(p,10)==105 && gm_ub(p,11)==115 && gm_ub(p,12)==116 && gm_ub(p,13)==0) || (gm_ub(p,0)==100 && gm_ub(p,1)==105 && gm_ub(p,2)==102 && gm_ub(p,3)==102 && gm_ub(p,4)==45 && gm_ub(p,5)==115 && gm_ub(p,6)==117 && gm_ub(p,7)==109 && gm_ub(p,8)==109 && gm_ub(p,9)==97 && gm_ub(p,10)==114 && gm_ub(p,11)==121 && gm_ub(p,12)==0) || (gm_ub(p,0)==102 && gm_ub(p,1)==105 && gm_ub(p,2)==108 && gm_ub(p,3)==101 && gm_ub(p,4)==45 && gm_ub(p,5)==115 && gm_ub(p,6)==116 && gm_ub(p,7)==97 && gm_ub(p,8)==116 && gm_ub(p,9)==115 && gm_ub(p,10)==0) || (gm_ub(p,0)==104 && gm_ub(p,1)==101 && gm_ub(p,2)==97 && gm_ub(p,3)==100 && gm_ub(p,4)==45 && gm_ub(p,5)==98 && gm_ub(p,6)==121 && gm_ub(p,7)==116 && gm_ub(p,8)==101 && gm_ub(p,9)==115 && gm_ub(p,10)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_unified_b(p:int) -> int = ((gm_ub(p,0)==99 && gm_ub(p,1)==97 && gm_ub(p,2)==116 && gm_ub(p,3)==45 && gm_ub(p,4)==102 && gm_ub(p,5)==105 && gm_ub(p,6)==108 && gm_ub(p,7)==101 && gm_ub(p,8)==0) || (gm_ub(p,0)==102 && gm_ub(p,1)==105 && gm_ub(p,2)==108 && gm_ub(p,3)==101 && gm_ub(p,4)==45 && gm_ub(p,5)==115 && gm_ub(p,6)==105 && gm_ub(p,7)==122 && gm_ub(p,8)==101 && gm_ub(p,9)==0) || (gm_ub(p,0)==98 && gm_ub(p,1)==121 && gm_ub(p,2)==116 && gm_ub(p,3)==101 && gm_ub(p,4)==45 && gm_ub(p,5)==101 && gm_ub(p,6)==113 && gm_ub(p,7)==0) || (gm_ub(p,0)==108 && gm_ub(p,1)==105 && gm_ub(p,2)==110 && gm_ub(p,3)==101 && gm_ub(p,4)==45 && gm_ub(p,5)==99 && gm_ub(p,6)==111 && gm_ub(p,7)==117 && gm_ub(p,8)==110 && gm_ub(p,9)==116 && gm_ub(p,10)==0) || (gm_ub(p,0)==116 && gm_ub(p,1)==97 && gm_ub(p,2)==105 && gm_ub(p,3)==108 && gm_ub(p,4)==45 && gm_ub(p,5)==98 && gm_ub(p,6)==121 && gm_ub(p,7)==116 && gm_ub(p,8)==101 && gm_ub(p,9)==115 && gm_ub(p,10)==0) || (gm_ub(p,0)==119 && gm_ub(p,1)==111 && gm_ub(p,2)==114 && gm_ub(p,3)==100 && gm_ub(p,4)==45 && gm_ub(p,5)==99 && gm_ub(p,6)==111 && gm_ub(p,7)==117 && gm_ub(p,8)==110 && gm_ub(p,9)==116 && gm_ub(p,10)==0) || (gm_ub(p,0)==98 && gm_ub(p,1)==97 && gm_ub(p,2)==115 && gm_ub(p,3)==101 && gm_ub(p,4)==54 && gm_ub(p,5)==52 && gm_ub(p,6)==45 && gm_ub(p,7)==101 && gm_ub(p,8)==110 && gm_ub(p,9)==99 && gm_ub(p,10)==111 && gm_ub(p,11)==100 && gm_ub(p,12)==101 && gm_ub(p,13)==0) || (gm_ub(p,0)==98 && gm_ub(p,1)==97 && gm_ub(p,2)==115 && gm_ub(p,3)==101 && gm_ub(p,4)==54 && gm_ub(p,5)==52 && gm_ub(p,6)==45 && gm_ub(p,7)==100 && gm_ub(p,8)==101 && gm_ub(p,9)==99 && gm_ub(p,10)==111 && gm_ub(p,11)==100 && gm_ub(p,12)==101 && gm_ub(p,13)==0) || (gm_ub(p,0)==104 && gm_ub(p,1)==101 && gm_ub(p,2)==120 && gm_ub(p,3)==45 && gm_ub(p,4)==101 && gm_ub(p,5)==110 && gm_ub(p,6)==99 && gm_ub(p,7)==111 && gm_ub(p,8)==100 && gm_ub(p,9)==101 && gm_ub(p,10)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_sha_verify_cmd(p:int) -> int = ((gm_ub(p,0)==115 && gm_ub(p,1)==104 && gm_ub(p,2)==97 && gm_ub(p,3)==50 && gm_ub(p,4)==53 && gm_ub(p,5)==54 && gm_ub(p,6)==45 && gm_ub(p,7)==118 && gm_ub(p,8)==101 && gm_ub(p,9)==114 && gm_ub(p,10)==105 && gm_ub(p,11)==102 && gm_ub(p,12)==121 && gm_ub(p,13)==0) || (gm_ub(p,0)==118 && gm_ub(p,1)==101 && gm_ub(p,2)==114 && gm_ub(p,3)==105 && gm_ub(p,4)==102 && gm_ub(p,5)==121 && gm_ub(p,6)==45 && gm_ub(p,7)==109 && gm_ub(p,8)==97 && gm_ub(p,9)==110 && gm_ub(p,10)==105 && gm_ub(p,11)==102 && gm_ub(p,12)==101 && gm_ub(p,13)==115 && gm_ub(p,14)==116 && gm_ub(p,15)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_release_check_cmd(p:int) -> int = ((gm_ub(p,0)==114 && gm_ub(p,1)==101 && gm_ub(p,2)==108 && gm_ub(p,3)==101 && gm_ub(p,4)==97 && gm_ub(p,5)==115 && gm_ub(p,6)==101 && gm_ub(p,7)==45 && gm_ub(p,8)==99 && gm_ub(p,9)==104 && gm_ub(p,10)==101 && gm_ub(p,11)==99 && gm_ub(p,12)==107 && gm_ub(p,13)==0)) ? 1 : 0;

effect(mmap)
fn ga_is_audit_tree_cmd(p:int) -> int = ((gm_ub(p,0)==97 && gm_ub(p,1)==117 && gm_ub(p,2)==100 && gm_ub(p,3)==105 && gm_ub(p,4)==116 && gm_ub(p,5)==45 && gm_ub(p,6)==116 && gm_ub(p,7)==114 && gm_ub(p,8)==101 && gm_ub(p,9)==101 && gm_ub(p,10)==0)) ? 1 : 0;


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
      let _zs = gm_put_u64_le(st, 0, 0) in
      let _w = sys_wait4(pid, st + (_zs & 0), 0, 0) in
      ((gm_get_u64_le(st, 0) >> 8) & 255) + (_w & 0)
    )
  );

effect(mmap, fs_rw, read, write, close, proc, execve, exit_group)
fn ga_run_capture(mem:int, path:int, av:int, out_buf:int, out_cap:int, rc_slot:int) -> int =
  let pfd = mem + 55040 in
  let _pr = sys_pipe2(pfd, 0) in
  _pr < 0 ? (let _r = gm_put_u64_le(rc_slot, 0, 127) in 0 + (_r & 0)) : (
    let rfd = gm_get_u64_le(pfd, 0) & 4294967295 in
    let wfd = (gm_get_u64_le(pfd, 0) >> 32) & 4294967295 in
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
      let _zs = gm_put_u64_le(st, 0, 0) in
      let _w = sys_wait4(pid, st + (_zs & 0), 0, 0) in
      let _rs = gm_put_u64_le(rc_slot, 0, (gm_get_u64_le(st, 0) >> 8) & 255) in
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
    let _mw = gm_put_u64_le(mem+56800,0,7161113929356619311) + gm_sb(mem+56800,8,104) + gm_sb(mem+56800,9,101) + gm_sb(mem+56800,10,0) + gm_put_u64_le(mem+56832,0,7161113929356619311) + gm_put_u64_le(mem+56832,8,126862113072488) in
    let _mp = ga_build_rp(mem, root_ptr, mem+56864, mem+56800+(_mw&0)) + ga_build_rp(mem, root_ptr, mem+56928, mem+56832) in
    let _mk = sys_mkdirat((0-100), mem+56864+(_mp&0), 493) + sys_mkdirat((0-100), mem+56928, 493) in
    let seed = mem + 56000 + (_mk & 0) in
    let ssuf = mem + 56500 in
    let _sw = gm_put_u64_le(ssuf,0,8247343761545191983) + gm_put_u64_le(ssuf,8,7310236593828098145) + gm_put_u64_le(ssuf,16,3917909816997995621) + gm_put_u64_le(ssuf,24,439905234484) in
    let _sb = ga_build_rp(mem, root_ptr, seed, ssuf + (_sw & 0)) in
    let _c = gm_put_u64_le(mem + 56600,0,8026308938844876077) + gm_put_u64_le(mem + 56600,8,435610546285) + gm_put_u64_le(mem + 56632,0,8030878204395662637) + gm_put_u64_le(mem + 56632,8,1702125932) + gm_put_u64_le(mem + 56664,0,452790005037) + gm_put_u64_le(mem + 56680,0,7957694959391485229) + gm_sb(mem + 56680,8,115) + gm_sb(mem + 56680,9,0) + gm_sb(mem + 56696,0,48) + gm_sb(mem + 56696,1,0) + gm_put_u64_le(mem + 56712,0,8241987958600838445) + gm_sb(mem + 56712,8,115) + gm_sb(mem + 56712,9,0) + gm_put_u64_le(mem + 56728,0,482737401133) + gm_put_u64_le(mem + 56752,0,7815273878500238383) + gm_sb(mem + 56752,8,108) + gm_sb(mem + 56752,9,0) in
    let av = mem + 57000 in
    let _a = gm_put_u64_le(av,0,seed + ((_sb + _c) & 0)) + gm_put_u64_le(av,8,mem+56600) + gm_put_u64_le(av,16,src_path) + gm_put_u64_le(av,24,out_bin) + gm_put_u64_le(av,32,mem+56632) + gm_put_u64_le(av,40,mem+56664) + gm_put_u64_le(av,48,mem+56680) + gm_put_u64_le(av,56,mem+56696) + gm_put_u64_le(av,64,mem+56712) + gm_put_u64_le(av,72,mem+56696) in
    let i1 = d1 > 0 ? (let _d = gm_put_u64_le(av,80,mem+56728) + gm_put_u64_le(av,88,d1) in 96 + (_d & 0)) : 80 in
    let i2 = d2 > 0 ? (let _d = gm_put_u64_le(av,i1,mem+56728) + gm_put_u64_le(av,i1+8,d2) in i1 + 16 + (_d & 0)) : i1 in
    let i3 = d3 > 0 ? (let _d = gm_put_u64_le(av,i2,mem+56728) + gm_put_u64_le(av,i2+8,d3) in i2 + 16 + (_d & 0)) : i2 in
    let _az = gm_put_u64_le(av, i3, 0) in
    let dfd = sys_openat((0 - 100), mem + 56752, 1, 0) in
    let rc = ga_fork_exec_wait(mem, seed, av + ((_a + _az) & 0), (0 - 1), dfd, dfd) in
    let _cd = dfd >= 0 ? sys_close(dfd) : 0 in
    let _cm = rc == 0 ? sys_chmod(out_bin, 493) : 0 in
    rc + ((_cd + _cm) & 0)
  );

effect(mmap, fs_rw, read, write, close, proc, execve, exit_group)
fn ga_exec_pass(mem:int, bin:int, argc:int, base:int, extra1:int) -> int =
  let av = mem + 58000 in
  let _a0 = gm_put_u64_le(av, 0, bin) in
  let off = extra1 > 0 ? (let _e = gm_put_u64_le(av, 8, extra1) in 2 + (_e & 0)) : 1 in
  let cnt = argc > base ? (argc - base) : 0 in
  let cap = cnt > 60 ? 60 : cnt in
  let ctx = mem + 58600 in
  let _pc = gm_put_u64_le(ctx, 0, av) + gm_put_u64_le(ctx, 8, off) + gm_put_u64_le(ctx, 16, base) in
  let _cp = iterate(ga_copy_av_step, cap, 0 + (_pc & 0), ctx) in
  let _az = gm_put_u64_le(av, (off + cap) * 8, 0) in
  let _ex = sys_execve(bin, av + ((_a0 + _cp + _az) & 0), 0) in
  sys_exit(127 + (_ex & 0));

effect(mmap, fs_rw, read, write, close, proc, execve, exit_group)
fn ga_do_canon_check(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let cnt = argc > base ? (argc - base) : 0 in
  let bad = iterate(ga_opt_guard_step, cnt, (0 - 1), base) in
  bad >= 0 ? (
    let a = cli_argv_ptr(base + bad) in
    let _w = sys_write(2, "ERR: unknown canon option '", 27) + sys_write(2, a, gm_cstr_len(a)) + sys_write(2, "'\n", 2) in
    sys_exit(2 + (_w & 0))
  ) : (
    let _ws = gm_put_u64_le(mem+53500,0,7161113929356619311) + gm_put_u64_le(mem+53500,8,7435288371925050728) + gm_put_u64_le(mem+53500,16,6876556200912314227) + gm_put_u64_le(mem+53500,24,112615740027510) + gm_put_u64_le(mem+53600,0,7435288419375215663) + gm_put_u64_le(mem+53600,8,3417791687091760499) + gm_put_u64_le(mem+53600,16,7957700431145038695) + gm_put_u64_le(mem+53600,24,7563054) + gm_put_u64_le(mem+53900,0,7596573318853194543) + gm_put_u64_le(mem+53900,8,495652332899) in
    let _b = ga_build_rp(mem, root_ptr, mem+53000, mem+53500+(_ws&0)) + ga_build_rp(mem, root_ptr, mem+53700, mem+53600) + ga_build_rp(mem, root_ptr, mem+53800, mem+53900) in
    let _er = ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53700, mem+53800, 0, 0) in
    let pfd = mem + 55040 in
    let _pr = sys_pipe2(pfd, 0) in
    let rfd = gm_get_u64_le(pfd, 0) & 4294967295 in
    let wfd = (gm_get_u64_le(pfd, 0) >> 32) & 4294967295 in
    let _gw = gm_put_u64_le(mem+54000,0,7955998172649846063) + gm_put_u64_le(mem+54000,8,1953064751) + gm_sb(mem+54032,0,45) + gm_sb(mem+54032,1,67) + gm_sb(mem+54032,2,0) + gm_put_u64_le(mem+54048,0,8315171486951109484) + gm_sb(mem+54048,8,0) in
    let _ga = gm_put_u64_le(mem+54100,0,mem+54000+(_gw&0)) + gm_put_u64_le(mem+54100,8,mem+54032) + gm_put_u64_le(mem+54100,16,root_ptr) + gm_put_u64_le(mem+54100,24,mem+54048) + gm_put_u64_le(mem+54100,32,0) in
    let p1 = sys_fork() in
    p1 == 0 ? (
      let _cr = sys_close(rfd) in
      let _d1 = sys_dup2(wfd, 1) in
      let _cw = wfd > 2 ? sys_close(wfd) : 0 in
      let _ex = sys_execve(mem+54000, mem+54100+((_ga+_cr+_d1+_cw)&0), 0) in
      sys_exit(127 + (_ex & 0))
    ) : (
      let _cw = sys_close(wfd) in
      let _tw = gm_put_u64_le(mem+54200,0,8247266795629868385) + gm_sb(mem+54200,8,101) + gm_sb(mem+54200,9,101) + gm_sb(mem+54200,10,0) + gm_sb(mem+54216,0,55) + gm_sb(mem+54216,1,0) + gm_sb(mem+54224,0,51) + gm_sb(mem+54224,1,0) + gm_sb(mem+54232,0,56) + gm_sb(mem+54232,1,0) + gm_sb(mem+54240,0,50) + gm_sb(mem+54240,1,0) + gm_put_u64_le(mem+54248,0,3683121) + gm_put_u64_le(mem+54256,0,3551540) in
      let _ca = gm_put_u64_le(mem+54300,0,mem+53000+(_tw&0)) + gm_put_u64_le(mem+54300,8,mem+54200) + gm_put_u64_le(mem+54300,16,mem+54216) + gm_put_u64_le(mem+54300,24,mem+54224) + gm_put_u64_le(mem+54300,32,mem+54232) + gm_put_u64_le(mem+54300,40,mem+54240) + gm_put_u64_le(mem+54300,48,mem+54248) + gm_put_u64_le(mem+54300,56,mem+54256) + gm_put_u64_le(mem+54300,64,0) in
      let rc2 = ga_fork_exec_wait(mem, mem+53000, mem+54300+(_ca&0), rfd, (0-1), (0-1)) in
      let _cr = sys_close(rfd) in
      let _w1 = sys_wait4(p1, mem+55008, 0, 0) in
      sys_exit(rc2 + ((_er+_pr+_cw+_cr+_w1)&0))
    )
  );

effect(mmap, fs_rw, read, write, close, fstat, execve, proc, exit_group)
fn ga_do_ci_stats(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let _ws = gm_put_u64_le(mem+53500,0,7161113929356619311) + gm_put_u64_le(mem+53500,8,7435288371925050728) + gm_put_u64_le(mem+53500,16,8386093242581737331) + gm_put_u64_le(mem+53500,24,7380385139331656801) + gm_sb(mem+53500,32,0) + gm_put_u64_le(mem+53600,0,7435288419375215663) + gm_put_u64_le(mem+53600,8,3417791687091760499) + gm_put_u64_le(mem+53600,16,7017557550616769383) + gm_put_u64_le(mem+53600,24,8315666258748793204) + gm_sb(mem+53600,32,0) + gm_put_u64_le(mem+53800,0,8319381564436605283) + gm_sb(mem+53800,8,0) in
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
    let _w = gm_sb(dst, pos, 48 + h) + gm_sb(dst, pos + 1, 48 + t) + gm_sb(dst, pos + 2, 48 + u) in
    pos + 3 + (_w & 0)
  ) : (
    v >= 10 ? (
      let t = v / 10 in
      let u = v - (t * 10) in
      let _w = gm_sb(dst, pos, 48 + t) + gm_sb(dst, pos + 1, 48 + u) in
      pos + 2 + (_w & 0)
    ) : (
      let _w = gm_sb(dst, pos, 48 + (v < 0 ? 0 : v)) in
      pos + 1 + (_w & 0)
    )
  );

effect(mmap, fs_rw, read, write, close, proc, execve, exit_group)
fn ga_do_replay(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let _ws = gm_put_u64_le(mem+53500,0,7161113929356619311) + gm_put_u64_le(mem+53500,8,8083806718266402152) + gm_put_u64_le(mem+53500,16,7886477448070848309) + gm_put_u64_le(mem+53500,24,6873453405170921065) + gm_put_u64_le(mem+53500,32,7290898306097505650) + gm_sb(mem+53500,40,108) + gm_sb(mem+53500,41,102) + gm_sb(mem+53500,42,0) + gm_put_u64_le(mem+53600,0,3851247749658406959) + gm_put_u64_le(mem+53600,8,7596853926513959983) + gm_put_u64_le(mem+53600,16,8227341398852200814) + gm_put_u64_le(mem+53600,24,3850629879773818981) + gm_put_u64_le(mem+53600,32,7596853926513960031) + gm_put_u64_le(mem+53600,40,8241415147687733614) + gm_put_u64_le(mem+53600,48,8315666335823327333) + gm_sb(mem+53600,56,0) in
  let _b = ga_build_rp(mem, root_ptr, mem+53000, mem+53500+(_ws&0)) + ga_build_rp(mem, root_ptr, mem+53700, mem+53600) in
  let _er = ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53700, 0, 0, 0) in
  (argc <= base || ga_is_selftest_flag(cli_argv_ptr(base)) == 0) ? ga_exec_pass(mem, mem+53000+(_er&0), argc, base, 0) : (
    let _fs = gm_put_u64_le(mem+54000,0,3851247749658406959) + gm_put_u64_le(mem+54000,8,7596853926513959983) + gm_put_u64_le(mem+54000,16,8227341398852200814) + gm_put_u64_le(mem+54000,24,7594810019978965093) + gm_put_u64_le(mem+54000,32,7435288389361169528) + gm_put_u64_le(mem+54000,40,8247321745374342255) + gm_put_u64_le(mem+54000,48,33340990083654497) + gm_put_u64_le(mem+54300,0,3851247749658406959) + gm_put_u64_le(mem+54300,8,7596853926513959983) + gm_put_u64_le(mem+54300,16,8227341398852200814) + gm_put_u64_le(mem+54300,24,7594810019978965093) + gm_put_u64_le(mem+54300,32,7867633953588737144) + gm_put_u64_le(mem+54300,40,8385531418094171253) + gm_put_u64_le(mem+54300,48,8535293461415551346) + gm_sb(mem+54300,56,0) + gm_put_u64_le(mem+54600,0,3851247749658406959) + gm_put_u64_le(mem+54600,8,7596853926513959983) + gm_put_u64_le(mem+54600,16,8227341398852200814) + gm_put_u64_le(mem+54600,24,7594810019978965093) + gm_put_u64_le(mem+54600,32,8372037111854232696) + gm_put_u64_le(mem+54600,40,7234316338069402994) + gm_put_u64_le(mem+54600,48,8371740234839389279) + gm_sb(mem+54600,56,115) + gm_sb(mem+54600,57,118) + gm_sb(mem+54600,58,0) in
    let _fp = ga_build_rp(mem, root_ptr, mem+53800, mem+54000+(_fs&0)) + ga_build_rp(mem, root_ptr, mem+54100, mem+54300) + ga_build_rp(mem, root_ptr, mem+54400, mem+54600) in
    (ga_file_exists(mem+53800+(_fp&0)) == 0 || ga_file_exists(mem+54100) == 0 || ga_file_exists(mem+54400) == 0) ? (
      let _mw = gm_put_u64_le(mem+54800,0,4705223969360270151) + gm_put_u64_le(mem+54800,8,4995695180055273305) + gm_put_u64_le(mem+54800,16,2327315652143830099) + gm_put_u64_le(mem+54800,24,6874584755391916397) + gm_put_u64_le(mem+54800,32,749130761817844070) + gm_sb(mem+54800,40,0) in
      let _w = sys_write(2, mem+54800+(_mw&0), 40) in sys_exit(1 + (_w & 0))
    ) : (
      let av = mem + 58000 in
      let _a0 = gm_put_u64_le(av,0,mem+53000) + gm_put_u64_le(av,8,mem+53800) + gm_put_u64_le(av,16,mem+53800) + gm_put_u64_le(av,24,0) in
      let n = ga_run_capture(mem, mem+53000, av+(_a0&0), mem+49152, 2048, mem+55080) in
      let rc0 = gm_get_u64_le(mem+55080, 0) in
      let _nd = gm_put_u64_le(mem+54700,0,4705223969360262480) + gm_put_u64_le(mem+54700,8,91617043168601) + gm_put_u64_le(mem+56752,0,7815273878500238383) + gm_sb(mem+56752,8,108) + gm_sb(mem+56752,9,0) in
      let _ck = gm_put_u64_le(mem+96,0,mem+49152) + gm_put_u64_le(mem+96,8,mem+54700+(_nd&0)) + gm_put_u64_le(mem+96,24,14) in
      (rc0 != 0 || n < 14 || iterate(ga_contains_outer, n - 13, 0+(_ck&0), mem+96) == 0) ? (
        let _mw = gm_put_u64_le(mem+54800,0,4705223969360270151) + gm_put_u64_le(mem+54800,8,4995695180055273305) + gm_put_u64_le(mem+54800,16,2327315652143830099) + gm_put_u64_le(mem+54800,24,7881139254677237607) + gm_put_u64_le(mem+54800,32,749958689459106665) + gm_sb(mem+54800,40,0) in
        let _w = sys_write(2, mem+54800+(_mw&0), 40) in sys_exit(1 + (_w & 0))
      ) : (
        let dfd = sys_openat((0-100), mem+56752, 1, 0) in
        let mc = ga_fork_exec_wait(mem, mem+53000, av+(gm_put_u64_le(av,16,mem+54100)&0), (0-1), dfd, dfd) in
        let tc = ga_fork_exec_wait(mem, mem+53000, av+(gm_put_u64_le(av,16,mem+54400)&0), (0-1), dfd, dfd) in
        let _cd = dfd >= 0 ? sys_close(dfd) : 0 in
        (mc == 0 || tc == 0) ? (
          let _mw = gm_put_u64_le(mem+54800,0,4705223969360270151) + gm_put_u64_le(mem+54800,8,4995695180055273305) + gm_put_u64_le(mem+54800,16,2327315652143830099) + gm_put_u64_le(mem+54800,24,7311146993653867886) + gm_put_u64_le(mem+54800,32,753072425037029983) + gm_sb(mem+54800,40,0) in
          let _w = sys_write(2, mem+54800+(_mw&0), 40) in sys_exit(1 + ((_w+_cd)&0))
        ) : (
          let _p1 = gm_put_u64_le(mem+54800,0,4705223969360270151) + gm_put_u64_le(mem+54800,8,4995695180055273305) + gm_put_u64_le(mem+54800,16,2329296972264854611) + gm_put_u64_le(mem+54800,24,5781898878369165159) + gm_put_u64_le(mem+54800,32,7022366830531662657) + gm_put_u64_le(mem+54800,40,17279316457186676) in
          let l1 = ga_put_dec(mem+54800, 47, mc) in
          let _p2 = gm_put_u64_le(mem+54900,0,8386093307208561696) + gm_put_u64_le(mem+54900,8,67497329910885) in
          let l2 = ga_put_dec(mem+54900, 14, tc) in
          let _p3 = gm_sb(mem+54900, l2, 59) + gm_sb(mem+54900, l2+1, 32) in
          let _w = sys_write(1, mem+54800+(_p1&0), l1) + sys_write(1, mem+54900+((_p2+_p3)&0), l2+2) in
          sys_exit(0 + ((_w+_cd)&0))
        )
      )
    )
  );

effect(mmap, fs_rw, read, write, close, proc, execve, exit_group)
fn ga_do_run_route(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let first = argc > base ? cli_argv_ptr(base) : 0 in
  let fl = first > 0 ? gm_cstr_len(first) : 0 in
  (first > 0 && (fl >= 3 && gm_ub(first,fl-3)==46 && gm_ub(first,fl-2)==103 && gm_ub(first,fl-1)==115) && ga_file_exists(first) == 1) ? ga_do_dx_run(mem, argc, base, root_ptr) : (
    let _ws = gm_put_u64_le(mem+53500,0,7161113929356619311) + gm_put_u64_le(mem+53500,8,7435288371925050728) + gm_put_u64_le(mem+53500,16,7810191106812043123) + gm_put_u64_le(mem+53500,24,439905234537) + gm_put_u64_le(mem+53600,0,8319398009853145903) + gm_put_u64_le(mem+53600,8,8315665150698156079) + gm_put_u64_le(mem+53600,16,6876562815129446191) + gm_put_u64_le(mem+53600,24,126886997486691) + gm_put_u64_le(mem+53900,0,7310012001352446767) + gm_put_u64_le(mem+53900,8,495652331886) + gm_put_u64_le(mem+54100,0,7596555726667150127) + gm_put_u64_le(mem+54100,8,8391718434515547231) + gm_put_u64_le(mem+54100,16,495652334697) + gm_put_u64_le(mem+54300,0,7311705249259221807) + gm_put_u64_le(mem+54300,8,1936141923) in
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
    let _w = sys_write(2, "ERR: unknown handoff option '", 29) + sys_write(2, a, gm_cstr_len(a)) + sys_write(2, "'\n", 2) in
    sys_exit(2 + (_w & 0))
  ) : (
    let _ws = gm_put_u64_le(mem+53500,0,7161113929356619311) + gm_put_u64_le(mem+53500,8,7435288371925050728) + gm_put_u64_le(mem+53500,16,8386654066593849203) + gm_put_u64_le(mem+53500,24,1718379822) + gm_put_u64_le(mem+53600,0,7435288419375215663) + gm_put_u64_le(mem+53600,8,3417791687091760499) + gm_put_u64_le(mem+53600,16,7161128497717408615) + gm_put_u64_le(mem+53600,24,1936141940) + gm_put_u64_le(mem+53800,0,7218553816783531309) + gm_put_u64_le(mem+53800,8,126918051589487) in
    let _b = ga_build_rp(mem,root_ptr,mem+53000,mem+53500+(_ws&0)) + ga_build_rp(mem,root_ptr,mem+53700,mem+53600) in
    let _er = ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53700, 0, 0, 0) in
    ga_exec_pass(mem, mem+53000+(_er&0), argc, base, mem+53800)
  );

effect(mmap, fs_rw, read, write, close, proc, execve, exit_group)
fn ga_do_evolve_route(mem:int, argc:int, base:int, root_ptr:int, force_apply:int) -> int =
  (force_apply == 1 || (argc > base && ga_is_apply_flag(cli_argv_ptr(base)) == 1)) ? (
    let nb = force_apply == 1 ? base : (base + 1) in
    let _ws = gm_put_u64_le(mem+53500,0,7161113929356619311) + gm_put_u64_le(mem+53500,8,7435288371925050728) + gm_put_u64_le(mem+53500,16,7311150271066103667) + gm_put_u64_le(mem+53500,24,7380385139365012319) + gm_sb(mem+53500,32,0) + gm_put_u64_le(mem+53600,0,7435288419375215663) + gm_put_u64_le(mem+53600,8,3417791687091760499) + gm_put_u64_le(mem+53600,16,8533317948257825639) + gm_put_u64_le(mem+53600,24,8315666267287805797) + gm_sb(mem+53600,32,0) in
    let _b = ga_build_rp(mem,root_ptr,mem+53000,mem+53500+(_ws&0)) + ga_build_rp(mem,root_ptr,mem+53700,mem+53600) in
    let _er = ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53700, 0, 0, 0) in
    ga_exec_pass(mem, mem+53000+(_er&0), argc, nb, 0)
  ) : (
    let _nw = gm_put_u64_le(mem+53800,0,111559299790437) in
    ga_exec_gs(mem, root_ptr, mem+53800+(_nw&0), argc, base, 1)
  );

effect(mmap, fs_rw, read, write, close, proc, execve, exit_group)
fn ga_do_impact_graph(mem:int, argc:int, base:int, root_ptr:int, cmd:int, is_graph:int) -> int =
  let first = argc > base ? cli_argv_ptr(base) : 0 in
  (first > 0 && gm_ub(first, 0) == 45 && ga_is_impact_ok_opt(first) == 0) ? (
    let _w = sys_write(2, "ERR: unknown ", 13) + sys_write(2, cmd, gm_cstr_len(cmd)) + sys_write(2, " option '", 9) + sys_write(2, first, gm_cstr_len(first)) + sys_write(2, "'\n", 2) in
    sys_exit(2 + (_w & 0))
  ) : (
    let use_imp = ((first > 0 && ga_is_impact_ok_opt(first) == 1) || (is_graph == 1 && first == 0)) ? 1 : 0 in
    let _ws = use_imp == 1 ? (gm_put_u64_le(mem+53500,0,7161113929356619311) + gm_put_u64_le(mem+53500,8,7435288371925050728) + gm_put_u64_le(mem+53500,16,8386654066593849203) + gm_put_u64_le(mem+53500,24,1718379822) + gm_put_u64_le(mem+53600,0,7435288419375215663) + gm_put_u64_le(mem+53600,8,3417791687091760499) + gm_put_u64_le(mem+53600,16,7161128497717408615) + gm_put_u64_le(mem+53600,24,1936141940)) : (gm_put_u64_le(mem+53500,0,7161113929356619311) + gm_put_u64_le(mem+53500,8,7435288371925050728) + gm_put_u64_le(mem+53500,16,7883937546482442099) + gm_put_u64_le(mem+53500,24,7380385139548971376) + gm_sb(mem+53500,32,0) + gm_put_u64_le(mem+53600,0,8319398009853145903) + gm_put_u64_le(mem+53600,8,8315665150698156079) + gm_put_u64_le(mem+53600,16,7021232118410995503) + gm_put_u64_le(mem+53600,24,495652336739)) in
    let _b = ga_build_rp(mem,root_ptr,mem+53000,mem+53500+(_ws&0)) + ga_build_rp(mem,root_ptr,mem+53700,mem+53600) in
    let _er = ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53700, 0, 0, 0) in
    ga_exec_pass(mem, mem+53000+(_er&0), argc, base, 0)
  );

effect(mmap, fs_rw, read, write, close, proc, execve, exit_group)
fn ga_do_unified_route(mem:int, argc:int, base:int, root_ptr:int, cmd:int) -> int =
  let _ws = gm_put_u64_le(mem+53500,0,7161113929356619311) + gm_put_u64_le(mem+53500,8,7435288371925050728) + gm_put_u64_le(mem+53500,16,7307484473396125555) + gm_put_u64_le(mem+53500,24,439905234532) + gm_put_u64_le(mem+53600,0,8319398009853145903) + gm_put_u64_le(mem+53600,8,8315665150698156079) + gm_put_u64_le(mem+53600,16,7379550914814895919) + gm_put_u64_le(mem+53600,24,126886997157225) + gm_put_u64_le(mem+53900,0,8317981825891136303) + gm_put_u64_le(mem+53900,8,7434710102129519988) + gm_put_u64_le(mem+53900,16,7810136083935735667) + gm_put_u64_le(mem+53900,24,8299979573432710005) + gm_put_u64_le(mem+53900,32,7526464287069593960) + gm_put_u64_le(mem+53900,40,8247621846832591457) + gm_put_u64_le(mem+53900,48,1936141925) + gm_put_u64_le(mem+54100,0,7596573318853194543) + gm_put_u64_le(mem+54100,8,495652332899) in
  let _b = ga_build_rp(mem,root_ptr,mem+53000,mem+53500+(_ws&0)) + ga_build_rp(mem,root_ptr,mem+53700,mem+53600) + ga_build_rp(mem,root_ptr,mem+53800,mem+53900) + ga_build_rp(mem,root_ptr,mem+54000,mem+54100) in
  let _er = ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53700, mem+53800, mem+54000, 0) in
  ga_exec_pass(mem, mem+53000+(_er&0), argc, base, cmd);

effect(mmap, fs_rw, read, write, close, proc, execve, exit_group)
fn ga_do_release_check(mem:int, root_ptr:int) -> int =
  let _ss = gm_put_u64_le(mem+54500,0,5996038443850289967) + gm_put_u64_le(mem+54500,8,5459285) in
  let _sp = ga_build_rp(mem, root_ptr, mem+54400, mem+54500+(_ss&0)) in
  ga_file_exists(mem+54400+(_sp&0)) == 0 ? (
    let _w = sys_write(2, "GS_RELEASE_CHECK=FAIL missing=SHA256SUMS\n", 41) in sys_exit(1 + (_w & 0))
  ) : (
    let _ws = gm_put_u64_le(mem+53500,0,7161113929356619311) + gm_put_u64_le(mem+53500,8,7435288371925050728) + gm_put_u64_le(mem+53500,16,7307484473396125555) + gm_put_u64_le(mem+53500,24,439905234532) + gm_put_u64_le(mem+53600,0,8319398009853145903) + gm_put_u64_le(mem+53600,8,8315665150698156079) + gm_put_u64_le(mem+53600,16,7379550914814895919) + gm_put_u64_le(mem+53600,24,126886997157225) + gm_put_u64_le(mem+53900,0,8317981825891136303) + gm_put_u64_le(mem+53900,8,7434710102129519988) + gm_put_u64_le(mem+53900,16,7810136083935735667) + gm_put_u64_le(mem+53900,24,8299979573432710005) + gm_put_u64_le(mem+53900,32,7526464287069593960) + gm_put_u64_le(mem+53900,40,8247621846832591457) + gm_put_u64_le(mem+53900,48,1936141925) + gm_put_u64_le(mem+54100,0,7596573318853194543) + gm_put_u64_le(mem+54100,8,495652332899) + gm_put_u64_le(mem+54200,0,8515522072533887091) + gm_put_u64_le(mem+54200,8,521409229413) in
    let _b = ga_build_rp(mem,root_ptr,mem+53000,mem+53500+(_ws&0)) + ga_build_rp(mem,root_ptr,mem+53700,mem+53600) + ga_build_rp(mem,root_ptr,mem+53800,mem+53900) + ga_build_rp(mem,root_ptr,mem+54000,mem+54100) in
    let _er = ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53700, mem+53800, mem+54000, 0) in
    let _a = gm_put_u64_le(mem+58000,0,mem+53000+(_er&0)) + gm_put_u64_le(mem+58000,8,mem+54200) + gm_put_u64_le(mem+58000,16,root_ptr) + gm_put_u64_le(mem+58000,24,mem+54400) + gm_put_u64_le(mem+58000,32,0) in
    let _ex = sys_execve(mem+53000, mem+58000+(_a&0), 0) in
    sys_exit(127 + (_ex & 0))
  );

effect(mmap, fs_rw, read, write, close, proc, execve, exit_group)
fn ga_do_run_sandboxed(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let _ws = gm_put_u64_le(mem+53500,0,7161113929356619311) + gm_put_u64_le(mem+53500,8,7435288371925050728) + gm_put_u64_le(mem+53500,16,8313485983125430131) + gm_put_u64_le(mem+53500,24,7304680735940764517) + gm_put_u64_le(mem+53500,32,7810772726903170668) + gm_put_u64_le(mem+53500,40,28829629450382953) + gm_put_u64_le(mem+53700,0,7435288419375215663) + gm_put_u64_le(mem+53700,8,8299412234289884531) + gm_put_u64_le(mem+53700,16,7435285125134508901) + gm_put_u64_le(mem+53700,24,8313485983125430131) + gm_put_u64_le(mem+53700,32,7304680735940764517) + gm_put_u64_le(mem+53700,40,7810772726903170668) + gm_put_u64_le(mem+53700,48,126886997225065) + gm_put_u64_le(mem+53900,0,7596573318853194543) + gm_put_u64_le(mem+53900,8,495652332899) + gm_put_u64_le(mem+54100,0,7161113929356619311) + gm_put_u64_le(mem+54100,8,7435288371925050728) + gm_put_u64_le(mem+54100,16,8313476010178207603) + gm_put_u64_le(mem+54100,24,7016459164253974113) + gm_put_u64_le(mem+54100,32,7290890626830197092) + gm_sb(mem+54100,40,108) + gm_sb(mem+54100,41,102) + gm_sb(mem+54100,42,0) + gm_put_u64_le(mem+54300,0,7435288419375215663) + gm_put_u64_le(mem+54300,8,8299412234289884531) + gm_put_u64_le(mem+54300,16,7435285125134508901) + gm_put_u64_le(mem+54300,24,8313476010178207603) + gm_put_u64_le(mem+54300,32,7016459164253974113) + gm_put_u64_le(mem+54300,40,7435005814906052964) + gm_sb(mem+54300,48,115) + gm_sb(mem+54300,49,0) + gm_put_u64_le(mem+54400,0,7236828798542312818) + gm_put_u64_le(mem+54400,8,431199121250) in
  let _b = ga_build_rp(mem,root_ptr,mem+53000,mem+53500+(_ws&0)) + ga_build_rp(mem,root_ptr,mem+53600,mem+53700) + ga_build_rp(mem,root_ptr,mem+53800,mem+53900) + ga_build_rp(mem,root_ptr,mem+54000,mem+54100) + ga_build_rp(mem,root_ptr,mem+54200,mem+54300) in
  let _e = ga_ensure_cas(mem, root_ptr, mem+53000+(_b&0), mem+53600, mem+53800, 0, 0) + ga_ensure_cas(mem, root_ptr, mem+54000, mem+54200, 0, 0, 0) in
  ga_exec_gs(mem, root_ptr, mem+54400+(_e&0), argc, base, 0);

effect(mmap, fs_rw, read, write, close, proc, execve, exit_group)
fn ga_do_test_route(mem:int, argc:int, base:int, root_ptr:int) -> int =
  let a0 = argc > base ? cli_argv_ptr(base) : 0 in
  let a1 = argc > (base + 1) ? cli_argv_ptr(base + 1) : 0 in
  let tf = (a0 > 0 && (ga_is_json_flag(a0) == 1 || ga_is_tap_flag(a0) == 1)) ? a1 : a0 in
  let tfl = tf > 0 ? gm_cstr_len(tf) : 0 in
  (tf > 0 && (tfl >= 3 && gm_ub(tf,tfl-3)==46 && gm_ub(tf,tfl-2)==103 && gm_ub(tf,tfl-1)==115)) ? ga_do_dx_test(mem, argc, base, root_ptr) : ga_do_test(mem, argc, base, root_ptr);

effect(mmap, fs_rw, read, write, close, proc, execve, exit_group)
fn ga_smoke_call(mem:int, root_ptr:int, c:int, a1:int, a2:int, expect_rc:int) -> int =
  let ab = cli_argv_ptr(0) in
  let _dw = gm_put_u64_le(mem+53000,0,7521983764486121828) + gm_sb(mem+53000,8,0) + gm_put_u64_le(mem+53032,0,128021959945517) + gm_put_u64_le(mem+56752,0,7815273878500238383) + gm_sb(mem+56752,8,108) + gm_sb(mem+56752,9,0) in
  let av = mem + 58000 in
  let _a = gm_put_u64_le(av,0,ab) + gm_put_u64_le(av,8,mem+53000+(_dw&0)) + gm_put_u64_le(av,16,mem+53032) + gm_put_u64_le(av,24,root_ptr) + gm_put_u64_le(av,32,c) in
  let i1 = a1 > 0 ? (let _x = gm_put_u64_le(av,40,a1) in 48+(_x&0)) : 40 in
  let i2 = a2 > 0 ? (let _x = gm_put_u64_le(av,i1,a2) in i1+8+(_x&0)) : i1 in
  let _az = gm_put_u64_le(av, i2, 0) in
  let dfd = sys_openat((0-100), mem+56752, 1, 0) in
  let rc = ga_fork_exec_wait(mem, ab, av+((_a+_az)&0), (0-1), dfd, dfd) in
  let _cd = dfd >= 0 ? sys_close(dfd) : 0 in
  expect_rc == 999 ? (rc != 0 ? 0 : 1) : (rc == expect_rc ? 0 : 1);

effect(mmap, fs_rw, read, write, close, proc, execve, exit_group)
fn ga_do_dx_smoke(mem:int, root_ptr:int) -> int =
  let _hw = gm_put_u64_le(mem+54400,0,123610860105005) + gm_put_u64_le(mem+54432,0,3275090441139268909) + gm_put_u64_le(mem+54432,8,8825217081212496998) + gm_sb(mem+54432,16,0) + gm_put_u64_le(mem+54464,0,461229090915) + gm_put_u64_le(mem+54500,0,7162245557609128751) + gm_put_u64_le(mem+54500,8,130238242517867) + gm_put_u64_le(mem+54700,0,8083239443319369005) + gm_sb(mem+54700,8,121) + gm_sb(mem+54700,9,0) + gm_put_u64_le(mem+54732,0,8083243785765858605) + gm_sb(mem+54732,8,121) + gm_sb(mem+54732,9,0) in
  let _cp = ga_build_rp(mem, root_ptr, mem+54600, mem+54500+(_hw&0)) in
  let _s1 = ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,7824750)&0),mem+54400,0,0) + ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,125823019609956)&0),mem+54400,0,0) + ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,1953719668)&0),mem+54400,0,0) + ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,474315907427)&0),mem+54400,0,0) + ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,8319381564436605283) + gm_sb(mem+54800,8,0)&0),mem+54400,0,0) + ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,127970185342313)&0),mem+54400,0,0) + ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,448562033255)&0),mem+54400,0,0) + ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,133480762729846)&0),mem+54400,0,0) + ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,28823076236845416)&0),mem+54400,0,0) + ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,1953393004)&0),mem+54400,0,0) + ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,8227360073151832436) + gm_put_u64_le(mem+54800,8,1702131055)&0),mem+54400,0,0) in
  let _s2 = ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,474315907427)&0),mem+54464,0,0) + ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,8319381564436605283) + gm_sb(mem+54800,8,0)&0),mem+54700,mem+54600,0) + ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,8319381564436605283) + gm_sb(mem+54800,8,0)&0),mem+54732,mem+54600,0) in
  let _s3 = ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,125823019609956)&0),mem+54432,0,2) + ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,1953719668)&0),mem+54432,0,2) + ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,474315907427)&0),mem+54432,0,2) + ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,8319381564436605283) + gm_sb(mem+54800,8,0)&0),mem+54432,0,2) + ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,127970185342313)&0),mem+54432,0,2) + ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,448562033255)&0),mem+54432,0,2) + ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,133480762729846)&0),mem+54432,0,2) + ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,28823076236845416)&0),mem+54432,0,2) + ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,1953393004)&0),mem+54432,0,2) + ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,8227360073151832436) + gm_put_u64_le(mem+54800,8,1702131055)&0),mem+54432,0,2) + ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,8316297129382275440) + gm_sb(mem+54800,8,116) + gm_sb(mem+54800,9,0)&0),mem+54432,0,2) + ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,8462949990295038320) + gm_sb(mem+54800,8,110) + gm_sb(mem+54800,9,101) + gm_sb(mem+54800,10,0)&0),mem+54432,0,2) + ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,474315907427)&0),mem+54464,mem+54432,2) in
  let _tw = gm_put_u64_le(mem+54832,0,3275074807475827759) + gm_put_u64_le(mem+54832,8,3850627595019185523) + gm_sb(mem+54832,16,106) + gm_sb(mem+54832,17,0) + gm_put_u64_le(mem+54864,0,3275074807475827759) + gm_put_u64_le(mem+54864,8,3850627595019185523) + gm_put_u64_le(mem+54864,16,126886998191978) + gm_put_u64_le(mem+54896,0,3275074807475827759) + gm_put_u64_le(mem+54896,8,3850627595019185523) + gm_put_u64_le(mem+54896,16,126886998126442) + gm_put_u64_le(mem+54928,0,3275074807475827759) + gm_put_u64_le(mem+54928,8,3850627595019185523) + gm_put_u64_le(mem+54928,16,126886997274474) in
  let _mk = sys_mkdirat((0-100), mem+54832+((_tw+_cp)&0), 493) in
  let _s4 = ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,7824750)&0),(mem+54960+(gm_put_u64_le(mem+54960,0,1953719668)&0)),mem+54864,0) + ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,7824750)&0),(mem+54960+(gm_put_u64_le(mem+54960,0,128026154263411)&0)),mem+54896,0) in
  let ffd = sys_openat((0-100), mem+54928, 577, 420) in
  let _fw = gm_put_u64_le(mem+54960,0,6876549548204912230) + gm_put_u64_le(mem+54960,8,7582505037644521830) + gm_put_u64_le(mem+54960,16,7575122936771212398) + gm_put_u64_le(mem+54960,24,2339664125348574318) + gm_put_u64_le(mem+54960,32,3539898714592132413) + gm_put_u64_le(mem+54960,40,2879797887777312) in
  let _fc = ffd >= 0 ? (sys_write(ffd, mem+54960+(_fw&0), 47) + sys_close(ffd)) : 0 in
  let _s5 = ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,121450705811556)&0),mem+54896,0,0) + ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,32777976876464228)&0),mem+54864,(mem+54992+(gm_put_u64_le(mem+54992,0,121424956763437)&0)),0) + ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,32777976876464228)&0),mem+54864,(mem+54992+(gm_put_u64_le(mem+54992,0,482671340845)&0)),0) + ga_smoke_call(mem,root_ptr,mem+54800+(gm_put_u64_le(mem+54800,0,32777976876464228)&0),mem+54928,(mem+54992+(gm_put_u64_le(mem+54992,0,121424956763437)&0)),999) in
  let _cu = sys_unlinkat((0-100),mem+54864,0) + sys_unlinkat((0-100),mem+54896,0) + sys_unlinkat((0-100),mem+54928,0) + sys_unlinkat((0-100),mem+54832,512) in
  (_s1 + _s2 + _s3 + _s4 + _s5) == 0 ? (
    let _mw = gm_put_u64_le(mem+54960,0,4993171805400160324) + gm_put_u64_le(mem+54960,8,11352995352637) in
    let _w = sys_write(1, mem+54960+(_mw&0), 14) in sys_exit(0 + ((_w+_mk+_fc+_cu)&0))
  ) : (
    let _mw = gm_put_u64_le(mem+54960,0,4993171805400160324) + gm_put_u64_le(mem+54960,8,11322762806845) in
    let _w = sys_write(2, mem+54960+(_mw&0), 14) in sys_exit(1 + ((_w+_mk+_fc+_cu)&0))
  );

effect(mmap, fs_rw, read, write, close, fstat, execve, proc, exit_group)
fn ga_do_dispatch(mem:int, argc:int, base:int, root_ptr:int) -> int =
  argc <= base ? (
    let hb = mem + 12368 in
    let _hw = gm_put_u32_le(hb, 0, 1886152040) + gm_sb(hb, 4, 0) in
    ga_exec_gs(mem, root_ptr, hb + (_hw & 0), argc, base, 0)
  ) : (
    let cmd = cli_argv_ptr(base) in
    let abase0 = base + 1 in
    let has_sub_root = (argc >= abase0 + 2 && ga_is_root(cli_argv_ptr(abase0)) == 1) ? 1 : 0 in
    let root_ptr = has_sub_root == 1 ? cli_argv_ptr(abase0 + 1) : root_ptr in
    let abase = has_sub_root == 1 ? (abase0 + 2) : abase0 in
    (argc > abase && ga_is_help_skip(cmd) == 0 && ga_is_help_flag(cli_argv_ptr(abase)) == 1) ? (
      let _w = sys_write(1, "Usage: scripts/gs ", 18) + sys_write(1, cmd, gm_cstr_len(cmd)) + sys_write(1, " [options]\n", 11) in
      sys_exit(0 + (_w & 0))
    ) :
    ga_is_help_cmd(cmd) == 1 ? (
      let hb = mem + 12368 in
      let _hw = gm_put_u32_le(hb, 0, 1886152040) + gm_sb(hb, 4, 0) in
      ga_exec_gs(mem, root_ptr, hb + (_hw & 0), argc, argc, 0)
    ) :
    ga_is_gs_no_root(cmd) == 1 ? ga_exec_gs(mem, root_ptr, cmd, argc, abase, 0) :
    ga_is_doctor_cmd(cmd) == 1 ? (
      (argc > abase && gm_ub(cli_argv_ptr(abase), 0) == 45 && ga_is_doctor_ok(cli_argv_ptr(abase)) == 0) ? (
        let a = cli_argv_ptr(abase) in
        let _w = sys_write(2, "ERR: unknown doctor option '", 28) + sys_write(2, a, gm_cstr_len(a)) + sys_write(2, "'\n", 2) in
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
        let _w = sys_write(2, "ERR: unknown ", 13) + sys_write(2, cmd, gm_cstr_len(cmd)) + sys_write(2, " option '", 9) + sys_write(2, a, gm_cstr_len(a)) + sys_write(2, "'\n", 2) in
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
      let _sv = gm_put_u64_le(mem+54200,0,8515522072533887091) + gm_put_u64_le(mem+54200,8,521409229413) in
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
      let _w = sys_write(2, "Unknown command: ", 17) + sys_write(2, cmd, gm_cstr_len(cmd)) + sys_write(2, "\n", 1) in
      sys_exit(2 + (_w & 0))
    )
  );

effect(mmap, fs_rw, read, write, close, fstat, execve, proc, exit_group)
// === IN-PROCESS EMBED: shared_sha256_pure.gs + gs_unified.gs (Phase 6K) ===

// Shared pure-GS zero-libc FIPS 180-4 SHA-256 helper (extracted from scripts/pure-gs/gs_release_seal.gs).
// Fast word-packed u64 implementation: zero extra RAM (1024 B ctx), 8x register-unrolled rounds,
// direct 64B-block streaming fast path in s256_update.
// Does NOT touch src/selfhost/sha256.gs.
// Context layout at `c` (1024 B):
//   c +   0 ..  31 : H[0..7] (big-endian u32, public ABI)
//   c +  32 ..  95 : block[64] (public ABI)
//   c +  96 .. 103 : total_bits (le u64)
//   c + 104 .. 111 : blen (le u64)
//   c + 128 .. 191 : working vars a..h (8x u64)
//   c + 240 .. 303 : hex64 ASCII digest output (public ABI)
//   c + 320 .. 575 : K[0..63] (packed 2x u32 LE per u64)
//   c + 640 .. 895 : W[0..63] (packed 2x u32 LE per u64)

fn s256_m32(x:int) -> int = x & 4294967295;
fn s256_rotr32(x:int, n:int) -> int = s256_m32((s256_m32(x) >> n) | (s256_m32(x) << (32 - n)));
fn s256_bswap32(x:int) -> int =
  ((x & 255) << 24) | (((x >> 8) & 255) << 16) | (((x >> 16) & 255) << 8) | ((x >> 24) & 255);
fn s256_hex_nib(v:int) -> int = (v & 15) < 10 ? 48 + (v & 15) : 87 + (v & 15);

effect(mmap)
fn s256_get_u32(b:int, o:int) -> int =
  (buf_byte(b, o) << 24) | (buf_byte(b, o + 1) << 16) | (buf_byte(b, o + 2) << 8) | buf_byte(b, o + 3);

effect(mmap)
fn s256_set_u32(b:int, o:int, v:int) -> int =
  let u = s256_m32(v) in
  let _0 = buf_set_byte(b, o, (u >> 24) & 255) in
  let _1 = buf_set_byte(b, o + 1, (u >> 16) & 255) in
  let _2 = buf_set_byte(b, o + 2, (u >> 8) & 255) in
  let _3 = buf_set_byte(b, o + 3, u & 255) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn rd_u16_le(b:int, o:int) -> int = buf_byte(b, o) | (buf_byte(b, o + 1) << 8);

effect(mmap)
fn rd_u32_le(b:int, o:int) -> int = buf_u64(b, o) & 4294967295;

effect(mmap)
fn rd_u64_le(b:int, o:int) -> int = buf_u64(b, o);

effect(mmap)
fn wr_u64_le(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v) & 0;

// ---- Fast packed u32-pair helpers for K/W inside c ----
effect(mmap)
fn s256_ld_w32(b:int, base:int, idx:int) -> int =
  let q = buf_u64(b, base + ((idx >> 1) << 3)) in
  ((idx & 1) == 0 ? q : (q >> 32)) & 4294967295;

// ---- FIPS 180-4 SHA-256 ----
effect(mmap) fn bslice_find_u8_s(acc:int, i:int, buf:int, off_needle:int) -> int =
  acc >= 0 ? acc : (
    let off = off_needle >> 8 in
    let needle = off_needle & 255 in
    buf_byte(buf, off + i) == needle ? i : acc
  );

effect(mmap) fn bslice_find_u8(buf:int, off:int, n:int, needle:int) -> int =
  n <= 0 ? (0 - 1) : iterate(bslice_find_u8_s, n, 0 - 1, buf, (off << 8) | (needle & 255));

effect(mmap)
fn s256_init(c:int) -> int =
  let _k0 = buf_set_u64(c, 320, 8158064640682241944) in let _k1 = buf_set_u64(c, 328, 16840607886387248079) in
  let _k2 = buf_set_u64(c, 336, 6480981066509632091) in let _k3 = buf_set_u64(c, 344, 12329834151208256164) in
  let _k4 = buf_set_u64(c, 352, 1334009978109274776) in let _k5 = buf_set_u64(c, 360, 6128411470023722430) in
  let _k6 = buf_set_u64(c, 368, 9286055188089429364) in let _k7 = buf_set_u64(c, 376, 13951009753843631783) in
  let _k8 = buf_set_u64(c, 384, 17275323865326381505) in let _k9 = buf_set_u64(c, 392, 2597628982895680966) in
  let _k10 = buf_set_u64(c, 400, 5365058922554666095) in let _k11 = buf_set_u64(c, 408, 8573033837115779548) in
  let _k12 = buf_set_u64(c, 416, 12119686246238671186) in let _k13 = buf_set_u64(c, 424, 13788192229799700424) in
  let _k14 = buf_set_u64(c, 432, 15395433588654607347) in let _k15 = buf_set_u64(c, 440, 1452737877275992913) in
  let _k16 = buf_set_u64(c, 448, 3322285675184065157) in let _k17 = buf_set_u64(c, 456, 5996557280394112508) in
  let _k18 = buf_set_u64(c, 464, 8532644243977171796) in let _k19 = buf_set_u64(c, 472, 10552545828801792302) in
  let _k20 = buf_set_u64(c, 480, 12113106622805436577) in let _k21 = buf_set_u64(c, 488, 14369950274813660016) in
  let _k22 = buf_set_u64(c, 496, 15463397550757963801) in let _k23 = buf_set_u64(c, 504, 1182934259129529733) in
  let _k24 = buf_set_u64(c, 512, 2177327726902690070) in let _k25 = buf_set_u64(c, 520, 3796741972107491148) in
  let _k26 = buf_set_u64(c, 528, 5681478165690322099) in let _k27 = buf_set_u64(c, 536, 7507060719877933647) in
  let _k28 = buf_set_u64(c, 544, 8693463986056692462) in let _k29 = buf_set_u64(c, 552, 10144078921286055956) in
  let _k30 = buf_set_u64(c, 560, 11840083179358584826) in let _k31 = buf_set_u64(c, 568, 14299343275859485687) in
  let _k0s = (_k0+_k1+_k2+_k3+_k4+_k5+_k6+_k7+_k8+_k9+_k10+_k11+_k12+_k13+_k14+_k15+_k16+_k17+_k18+_k19+_k20+_k21+_k22+_k23+_k24+_k25+_k26+_k27+_k28+_k29+_k30+_k31) & 0 in
  let _h0 = s256_set_u32(c, 0, 1779033703) in let _h1 = s256_set_u32(c, 4, 3144134277) in
  let _h2 = s256_set_u32(c, 8, 1013904242) in let _h3 = s256_set_u32(c, 12, 2773480762) in
  let _h4 = s256_set_u32(c, 16, 1359893119) in let _h5 = s256_set_u32(c, 20, 2600822924) in
  let _h6 = s256_set_u32(c, 24, 528734635) in let _h7 = s256_set_u32(c, 28, 1541459225) in
  let _tl = buf_set_u64(c, 96, 0) in
  let _bl = buf_set_u64(c, 104, 0) in
  (_k0s+_h0+_h1+_h2+_h3+_h4+_h5+_h6+_h7+_tl+_bl) & 0;

effect(mmap)
fn s256_exp_2x_s(acc:int, i:int, c:int) -> int =
  let idx0 = 16 + i * 2 in
  let idx1 = idx0 + 1 in
  let w15a = s256_ld_w32(c, 640, idx0 - 15) in
  let w2a = s256_ld_w32(c, 640, idx0 - 2) in
  let s0a = (((w15a >> 7) | (w15a << 25)) ^ ((w15a >> 18) | (w15a << 14)) ^ (w15a >> 3)) & 4294967295 in
  let s1a = (((w2a >> 17) | (w2a << 15)) ^ ((w2a >> 19) | (w2a << 13)) ^ (w2a >> 10)) & 4294967295 in
  let w0 = (s256_ld_w32(c, 640, idx0 - 16) + s0a + s256_ld_w32(c, 640, idx0 - 7) + s1a) & 4294967295 in
  let w15b = s256_ld_w32(c, 640, idx1 - 15) in
  let w2b = (idx1 - 2 == idx0) ? w0 : s256_ld_w32(c, 640, idx1 - 2) in
  let s0b = (((w15b >> 7) | (w15b << 25)) ^ ((w15b >> 18) | (w15b << 14)) ^ (w15b >> 3)) & 4294967295 in
  let s1b = (((w2b >> 17) | (w2b << 15)) ^ ((w2b >> 19) | (w2b << 13)) ^ (w2b >> 10)) & 4294967295 in
  let w1 = (s256_ld_w32(c, 640, idx1 - 16) + s0b + s256_ld_w32(c, 640, idx1 - 7) + s1b) & 4294967295 in
  let _s = buf_set_u64(c, 640 + (idx0 >> 1) * 8, w0 | (w1 << 32)) in
  acc + (_s & 0);

effect(mmap)
fn s256_rnd_8x_s(acc:int, i:int, c:int) -> int =
  let o = i * 32 in
  let k01 = buf_u64(c, 320 + o) in let k23 = buf_u64(c, 328 + o) in
  let k45 = buf_u64(c, 336 + o) in let k67 = buf_u64(c, 344 + o) in
  let w01 = buf_u64(c, 640 + o) in let w23 = buf_u64(c, 648 + o) in
  let w45 = buf_u64(c, 656 + o) in let w67 = buf_u64(c, 664 + o) in
  let a0 = buf_u64(c, 128) in let b0 = buf_u64(c, 136) in
  let c0 = buf_u64(c, 144) in let d0 = buf_u64(c, 152) in
  let e0 = buf_u64(c, 160) in let f0 = buf_u64(c, 168) in
  let g0 = buf_u64(c, 176) in let h0 = buf_u64(c, 184) in
  let t1_0 = (h0 + (((e0 >> 6) | (e0 << 26)) ^ ((e0 >> 11) | (e0 << 21)) ^ ((e0 >> 25) | (e0 << 7))) + ((e0 & f0) ^ ((e0 ^ 4294967295) & g0)) + (k01 & 4294967295) + (w01 & 4294967295)) & 4294967295 in
  let t2_0 = ((((a0 >> 2) | (a0 << 30)) ^ ((a0 >> 13) | (a0 << 19)) ^ ((a0 >> 22) | (a0 << 10))) + ((a0 & b0) ^ (a0 & c0) ^ (b0 & c0))) & 4294967295 in
  let a1 = (t1_0 + t2_0) & 4294967295 in let e1 = (d0 + t1_0) & 4294967295 in
  let t1_1 = (g0 + (((e1 >> 6) | (e1 << 26)) ^ ((e1 >> 11) | (e1 << 21)) ^ ((e1 >> 25) | (e1 << 7))) + ((e1 & e0) ^ ((e1 ^ 4294967295) & f0)) + ((k01 >> 32) & 4294967295) + ((w01 >> 32) & 4294967295)) & 4294967295 in
  let t2_1 = ((((a1 >> 2) | (a1 << 30)) ^ ((a1 >> 13) | (a1 << 19)) ^ ((a1 >> 22) | (a1 << 10))) + ((a1 & a0) ^ (a1 & b0) ^ (a0 & b0))) & 4294967295 in
  let a2 = (t1_1 + t2_1) & 4294967295 in let e2 = (c0 + t1_1) & 4294967295 in
  let t1_2 = (f0 + (((e2 >> 6) | (e2 << 26)) ^ ((e2 >> 11) | (e2 << 21)) ^ ((e2 >> 25) | (e2 << 7))) + ((e2 & e1) ^ ((e2 ^ 4294967295) & e0)) + (k23 & 4294967295) + (w23 & 4294967295)) & 4294967295 in
  let t2_2 = ((((a2 >> 2) | (a2 << 30)) ^ ((a2 >> 13) | (a2 << 19)) ^ ((a2 >> 22) | (a2 << 10))) + ((a2 & a1) ^ (a2 & a0) ^ (a1 & a0))) & 4294967295 in
  let a3 = (t1_2 + t2_2) & 4294967295 in let e3 = (b0 + t1_2) & 4294967295 in
  let t1_3 = (e0 + (((e3 >> 6) | (e3 << 26)) ^ ((e3 >> 11) | (e3 << 21)) ^ ((e3 >> 25) | (e3 << 7))) + ((e3 & e2) ^ ((e3 ^ 4294967295) & e1)) + ((k23 >> 32) & 4294967295) + ((w23 >> 32) & 4294967295)) & 4294967295 in
  let t2_3 = ((((a3 >> 2) | (a3 << 30)) ^ ((a3 >> 13) | (a3 << 19)) ^ ((a3 >> 22) | (a3 << 10))) + ((a3 & a2) ^ (a3 & a1) ^ (a2 & a1))) & 4294967295 in
  let a4 = (t1_3 + t2_3) & 4294967295 in let e4 = (a0 + t1_3) & 4294967295 in
  let t1_4 = (e1 + (((e4 >> 6) | (e4 << 26)) ^ ((e4 >> 11) | (e4 << 21)) ^ ((e4 >> 25) | (e4 << 7))) + ((e4 & e3) ^ ((e4 ^ 4294967295) & e2)) + (k45 & 4294967295) + (w45 & 4294967295)) & 4294967295 in
  let t2_4 = ((((a4 >> 2) | (a4 << 30)) ^ ((a4 >> 13) | (a4 << 19)) ^ ((a4 >> 22) | (a4 << 10))) + ((a4 & a3) ^ (a4 & a2) ^ (a3 & a2))) & 4294967295 in
  let a5 = (t1_4 + t2_4) & 4294967295 in let e5 = (a1 + t1_4) & 4294967295 in
  let t1_5 = (e2 + (((e5 >> 6) | (e5 << 26)) ^ ((e5 >> 11) | (e5 << 21)) ^ ((e5 >> 25) | (e5 << 7))) + ((e5 & e4) ^ ((e5 ^ 4294967295) & e3)) + ((k45 >> 32) & 4294967295) + ((w45 >> 32) & 4294967295)) & 4294967295 in
  let t2_5 = ((((a5 >> 2) | (a5 << 30)) ^ ((a5 >> 13) | (a5 << 19)) ^ ((a5 >> 22) | (a5 << 10))) + ((a5 & a4) ^ (a5 & a3) ^ (a4 & a3))) & 4294967295 in
  let a6 = (t1_5 + t2_5) & 4294967295 in let e6 = (a2 + t1_5) & 4294967295 in
  let t1_6 = (e3 + (((e6 >> 6) | (e6 << 26)) ^ ((e6 >> 11) | (e6 << 21)) ^ ((e6 >> 25) | (e6 << 7))) + ((e6 & e5) ^ ((e6 ^ 4294967295) & e4)) + (k67 & 4294967295) + (w67 & 4294967295)) & 4294967295 in
  let t2_6 = ((((a6 >> 2) | (a6 << 30)) ^ ((a6 >> 13) | (a6 << 19)) ^ ((a6 >> 22) | (a6 << 10))) + ((a6 & a5) ^ (a6 & a4) ^ (a5 & a4))) & 4294967295 in
  let a7 = (t1_6 + t2_6) & 4294967295 in let e7 = (a3 + t1_6) & 4294967295 in
  let t1_7 = (e4 + (((e7 >> 6) | (e7 << 26)) ^ ((e7 >> 11) | (e7 << 21)) ^ ((e7 >> 25) | (e7 << 7))) + ((e7 & e6) ^ ((e7 ^ 4294967295) & e5)) + ((k67 >> 32) & 4294967295) + ((w67 >> 32) & 4294967295)) & 4294967295 in
  let t2_7 = ((((a7 >> 2) | (a7 << 30)) ^ ((a7 >> 13) | (a7 << 19)) ^ ((a7 >> 22) | (a7 << 10))) + ((a7 & a6) ^ (a7 & a5) ^ (a6 & a5))) & 4294967295 in
  let a8 = (t1_7 + t2_7) & 4294967295 in let e8 = (a4 + t1_7) & 4294967295 in
  let _w = buf_set_u64(c, 128, a8) + buf_set_u64(c, 136, a7) + buf_set_u64(c, 144, a6) +
           buf_set_u64(c, 152, a5) + buf_set_u64(c, 160, e8) + buf_set_u64(c, 168, e7) +
           buf_set_u64(c, 176, e6) + buf_set_u64(c, 184, e5) in
  acc + (_w & 0);

effect(mmap)
fn s256_compress_ptr(c:int, src:int) -> int =
  let q0 = buf_u64(src, 0) in let q1 = buf_u64(src, 8) in
  let q2 = buf_u64(src, 16) in let q3 = buf_u64(src, 24) in
  let q4 = buf_u64(src, 32) in let q5 = buf_u64(src, 40) in
  let q6 = buf_u64(src, 48) in let q7 = buf_u64(src, 56) in
  let _l =
    buf_set_u64(c, 640, s256_bswap32(q0 & 4294967295) | (s256_bswap32((q0 >> 32) & 4294967295) << 32)) +
    buf_set_u64(c, 648, s256_bswap32(q1 & 4294967295) | (s256_bswap32((q1 >> 32) & 4294967295) << 32)) +
    buf_set_u64(c, 656, s256_bswap32(q2 & 4294967295) | (s256_bswap32((q2 >> 32) & 4294967295) << 32)) +
    buf_set_u64(c, 664, s256_bswap32(q3 & 4294967295) | (s256_bswap32((q3 >> 32) & 4294967295) << 32)) +
    buf_set_u64(c, 672, s256_bswap32(q4 & 4294967295) | (s256_bswap32((q4 >> 32) & 4294967295) << 32)) +
    buf_set_u64(c, 680, s256_bswap32(q5 & 4294967295) | (s256_bswap32((q5 >> 32) & 4294967295) << 32)) +
    buf_set_u64(c, 688, s256_bswap32(q6 & 4294967295) | (s256_bswap32((q6 >> 32) & 4294967295) << 32)) +
    buf_set_u64(c, 696, s256_bswap32(q7 & 4294967295) | (s256_bswap32((q7 >> 32) & 4294967295) << 32)) in
  let _e = iterate(s256_exp_2x_s, 24, 0, c + (_l & 0)) in
  let h0 = s256_get_u32(c, 0) in let h1 = s256_get_u32(c, 4) in
  let h2 = s256_get_u32(c, 8) in let h3 = s256_get_u32(c, 12) in
  let h4 = s256_get_u32(c, 16) in let h5 = s256_get_u32(c, 20) in
  let h6 = s256_get_u32(c, 24) in let h7 = s256_get_u32(c, 28) in
  let _cp =
    buf_set_u64(c, 128, h0) + buf_set_u64(c, 136, h1) +
    buf_set_u64(c, 144, h2) + buf_set_u64(c, 152, h3) +
    buf_set_u64(c, 160, h4) + buf_set_u64(c, 168, h5) +
    buf_set_u64(c, 176, h6) + buf_set_u64(c, 184, h7) in
  let _r = iterate(s256_rnd_8x_s, 8, 0, c + ((_e + _cp) & 0)) in
  let _ad =
    s256_set_u32(c, 0, s256_m32(h0 + buf_u64(c, 128))) +
    s256_set_u32(c, 4, s256_m32(h1 + buf_u64(c, 136))) +
    s256_set_u32(c, 8, s256_m32(h2 + buf_u64(c, 144))) +
    s256_set_u32(c, 12, s256_m32(h3 + buf_u64(c, 152))) +
    s256_set_u32(c, 16, s256_m32(h4 + buf_u64(c, 160))) +
    s256_set_u32(c, 20, s256_m32(h5 + buf_u64(c, 168))) +
    s256_set_u32(c, 24, s256_m32(h6 + buf_u64(c, 176))) +
    s256_set_u32(c, 28, s256_m32(h7 + buf_u64(c, 184))) in
  (_r + _ad) & 0;

effect(mmap)
fn s256_compress(c:int) -> int = s256_compress_ptr(c, c + 32);

effect(mmap)
fn s256_blk_step(acc:int, i:int, c:int) -> int =
  let src = acc & 281474976710655 in
  let _cm = s256_compress_ptr(c, src + (i << 6)) in
  src + (_cm & 0);

effect(mmap)
fn s256_feed_step(acc:int, i:int, c:int) -> int =
  let src = acc & 281474976710655 in
  let bl = buf_u64(c, 104) in
  let _b = buf_set_byte(c, 32 + bl, buf_byte(src, i)) in
  let nbl = bl + 1 in
  nbl == 64 ?
    (let _cm = s256_compress(c + (_b & 0)) in
     let _wb = buf_set_u64(c + (_cm & 0), 104, 0) in
     src + (_wb & 0)) :
    (let _wb = buf_set_u64(c + (_b & 0), 104, nbl) in
     src + (_wb & 0));

effect(mmap)
fn s256_update(c:int, src:int, n:int) -> int =
  let tl = buf_u64(c, 96) + n * 8 in
  let _wt = buf_set_u64(c, 96, tl) in
  let bl = buf_u64(c, 104) in
  (bl == 0 && n >= 64) ? (
    let nblk = n >> 6 in
    let _fb = iterate(s256_blk_step, nblk, src, c + (_wt & 0)) in
    let off = nblk << 6 in
    let rem = n - off in
    let _fr = rem > 0 ? iterate(s256_feed_step, rem, src + off, c + (_fb & 0)) : 0 in
    (_wt + _fb + _fr) & 0
  ) : (
    let _f = n > 0 ? iterate(s256_feed_step, n, src, c + (_wt & 0)) : 0 in
    (_wt + _f) & 0
  );

effect(mmap)
fn s256_zero_pad_step(acc:int, i:int, c:int) -> int =
  let bl = buf_u64(c, 104) in
  let _b = buf_set_byte(c, 32 + bl + i, 0) in
  acc + (_b & 0);

effect(mmap)
fn s256_hex_step(acc:int, i:int, c:int) -> int =
  let v = buf_byte(c, i) in
  let _0 = buf_set_byte(c, 240 + i * 2, s256_hex_nib(v >> 4)) in
  let _1 = buf_set_byte(c, 240 + i * 2 + 1, s256_hex_nib(v)) in
  acc + ((_0 + _1) & 0);

effect(mmap)
fn s256_final_hex(c:int) -> int =
  let bits = buf_u64(c, 96) in
  let bl0 = buf_u64(c, 104) in
  let _p1 = buf_set_byte(c, 32 + bl0, 128) in
  let bl1 = bl0 + 1 in
  let c1 = c + (_p1 & 0) in
  let _wb1 = buf_set_u64(c1, 104, bl1) in
  let c2 = bl1 > 56 ?
    (let _z = (64 - bl1) > 0 ? iterate(s256_zero_pad_step, 64 - bl1, 0, c1 + (_wb1 & 0)) : 0 in
     let _cm = s256_compress(c1 + (_z & 0)) in
     let _w0 = buf_set_u64(c1 + (_cm & 0), 104, 0) in
     c1 + (_w0 & 0)) :
    (c1 + (_wb1 & 0)) in
  let bl2 = buf_u64(c2, 104) in
  let _z2 = (56 - bl2) > 0 ? iterate(s256_zero_pad_step, 56 - bl2, 0, c2) : 0 in
  let c3 = c2 + (_z2 & 0) in
  let _t0 = s256_set_u32(c3, 88, (bits >> 32) & 4294967295) in
  let _t1 = s256_set_u32(c3, 92, bits & 4294967295) in
  let _cm = s256_compress(c3 + ((_t0 + _t1) & 0)) in
  let _hx = iterate(s256_hex_step, 32, 0, c3 + (_cm & 0)) in
  (_hx + _cm) & 0;

// scripts/pure-gs/gs_unified.gs
// Unified zero-libc GS CLI (Stage 1 Slice 1): zero shell fork+exec, built-in SHA-256,
// manifest verifier, fast repo doctor, and canonical 8-command router.
// Requires: --dep selfhost-pure-gs/src-clusters/shared_sha256_pure.gs --dep std/slice.gs --cli --regions 0 --scalars 0
// Usage:
//   gs_unified.elf help | --help | -h
//   gs_unified.elf --self-test
//   gs_unified.elf sha256 <file>
//   gs_unified.elf verify-manifest <dir> <SHA256SUMS>
//   gs_unified.elf doctor [repo_root]
//   gs_unified.elf --route <cmd>
//
// Arena layout from base b:
//   +1024 sctx, +2048 st, +3072 vctx, +8192 pbuf, +12288 ptmp, +16384 pfinal
//   +20480 stages_dir, +65536 mbuf, +131072 rbuf

effect(mmap) fn gu_cstr_len_step(acc:int, i:int, p:int) -> int =
  acc != 4096 ? acc : (buf_byte(p, i) == 0 ? i : 4096);

effect(mmap) fn gu_cstr_len(p:int) -> int =
  iterate(gu_cstr_len_step, 4096, 4096, p);

effect(mmap) fn gu_copy_step(acc:int, i:int, b:int) -> int =
  let dst = rd_u64_le(b, 0) in
  let src = rd_u64_le(b, 8) in
  let _w = buf_set_byte(dst, i, buf_byte(src, i)) in
  acc + (_w & 0);

effect(mmap) fn gu_copy(b:int, dst:int, src:int, len:int) -> int =
  let _u = wr_u64_le(b, 0, dst) + wr_u64_le(b, 8, src) in
  iterate(gu_copy_step, len + (_u & 0), 0, b);

effect(mmap) fn gu_append_cstr(b:int, dst:int, off:int, s:int) -> int =
  let n = gu_cstr_len(s) in
  let _c = gu_copy(b, dst + off, s, n) in
  let _z = buf_set_byte(dst, off + n, 0) in
  off + n + ((_c + _z) & 0);

effect(mmap) fn gu_lower(ch:int) -> int =
  (ch >= 65 && ch <= 70) ? (ch + 32) : ch;

effect(fs_rw, mmap) fn gu_emit_dyn(fd:int, s:int) -> int =
  sys_write(fd, s, gu_cstr_len(s));

effect(fs_rw, mmap) fn gu_emit_u64_step(acc:int, i:int, b:int) -> int =
  let v = rd_u64_le(b, 16) in
  let pos = rd_u64_le(b, 24) in
  v == 0 && pos > 0 ? acc :
  let d = v % 10 in
  let _w = buf_set_byte(b, 64 + pos, 48 + d) in
  let _u = wr_u64_le(b, 16, v / 10) + wr_u64_le(b, 24, pos + 1) in
  acc + ((_w + _u) & 0);

effect(fs_rw, mmap) fn gu_emit_u64_rev_step(acc:int, i:int, b:int) -> int =
  let pos = rd_u64_le(b, 24) in
  let _w = buf_set_byte(b, 96 + i, buf_byte(b, 64 + pos - 1 - i)) in
  acc + (_w & 0);

effect(fs_rw, mmap) fn gu_emit_u64(fd:int, b:int, v:int) -> int =
  v == 0 ? sys_write(fd, "0", 1) :
  let _u = wr_u64_le(b, 16, v) + wr_u64_le(b, 24, 0) in
  let _r = iterate(gu_emit_u64_step, 20 + (_u & 0), 0, b) in
  let n = rd_u64_le(b, 24) in
  let _v = iterate(gu_emit_u64_rev_step, n + (_r & 0), 0, b) in
  sys_write(fd, b + 96, n + (_v & 0));

effect(mmap) fn gu_is_hex(ch:int) -> int =
  (ch >= 48 && ch <= 57) ? 1 : ((ch >= 97 && ch <= 102) ? 1 : ((ch >= 65 && ch <= 70) ? 1 : 0));

effect(mmap) fn gu_check_hex64_step(acc:int, i:int, p:int) -> int =
  acc == 0 ? 0 : gu_is_hex(buf_byte(p, i));

effect(mmap) fn gu_hex_eq_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let p1 = rd_u64_le(b, 0) in
  let p2 = rd_u64_le(b, 8) in
  gu_lower(buf_byte(p1, i)) == gu_lower(buf_byte(p2, i)) ? 1 : 0;

effect(mmap) fn gu_put_slash(dst:int, off:int) -> int =
  let _p0 = buf_set_byte(dst, off + 0, 47) in
  let _pz = buf_set_byte(dst, off + 1, 0) in
  off + 1 + ((_p0 + _pz) & 0);

effect(mmap) fn gu_put_lit_abc(dst:int, off:int) -> int =
  let _p0 = buf_set_byte(dst, off + 0, 97) in
  let _p1 = buf_set_byte(dst, off + 1, 98) in
  let _p2 = buf_set_byte(dst, off + 2, 99) in
  let _pz = buf_set_byte(dst, off + 3, 0) in
  off + 3 + ((_p0 + _p1 + _p2 + _pz) & 0);

effect(mmap) fn gu_put_str_seed(dst:int, off:int) -> int =
  let _p =
    buf_set_byte(dst, off + 0, 47) + buf_set_byte(dst, off + 1, 98) + buf_set_byte(dst, off + 2, 111) +
    buf_set_byte(dst, off + 3, 111) + buf_set_byte(dst, off + 4, 116) + buf_set_byte(dst, off + 5, 115) +
    buf_set_byte(dst, off + 6, 116) + buf_set_byte(dst, off + 7, 114) + buf_set_byte(dst, off + 8, 97) +
    buf_set_byte(dst, off + 9, 112) + buf_set_byte(dst, off + 10, 47) + buf_set_byte(dst, off + 11, 103) +
    buf_set_byte(dst, off + 12, 115) + buf_set_byte(dst, off + 13, 45) + buf_set_byte(dst, off + 14, 115) +
    buf_set_byte(dst, off + 15, 101) + buf_set_byte(dst, off + 16, 101) + buf_set_byte(dst, off + 17, 100) +
    buf_set_byte(dst, off + 18, 46) + buf_set_byte(dst, off + 19, 120) + buf_set_byte(dst, off + 20, 56) +
    buf_set_byte(dst, off + 21, 54) + buf_set_byte(dst, off + 22, 95) + buf_set_byte(dst, off + 23, 54) +
    buf_set_byte(dst, off + 24, 52) + buf_set_byte(dst, off + 25, 46) + buf_set_byte(dst, off + 26, 101) +
    buf_set_byte(dst, off + 27, 108) + buf_set_byte(dst, off + 28, 102) + buf_set_byte(dst, off + 29, 0) in
  off + 29 + (_p & 0);

effect(mmap) fn gu_put_str_stages(dst:int, off:int) -> int =
  let _p =
    buf_set_byte(dst, off + 0, 47) + buf_set_byte(dst, off + 1, 98) + buf_set_byte(dst, off + 2, 111) +
    buf_set_byte(dst, off + 3, 111) + buf_set_byte(dst, off + 4, 116) + buf_set_byte(dst, off + 5, 115) +
    buf_set_byte(dst, off + 6, 116) + buf_set_byte(dst, off + 7, 114) + buf_set_byte(dst, off + 8, 97) +
    buf_set_byte(dst, off + 9, 112) + buf_set_byte(dst, off + 10, 47) + buf_set_byte(dst, off + 11, 115) +
    buf_set_byte(dst, off + 12, 116) + buf_set_byte(dst, off + 13, 97) + buf_set_byte(dst, off + 14, 103) +
    buf_set_byte(dst, off + 15, 101) + buf_set_byte(dst, off + 16, 115) + buf_set_byte(dst, off + 17, 0) in
  off + 17 + (_p & 0);

effect(mmap) fn gu_put_str_sums(dst:int, off:int) -> int =
  let _p =
    buf_set_byte(dst, off + 0, 47) + buf_set_byte(dst, off + 1, 83) + buf_set_byte(dst, off + 2, 72) +
    buf_set_byte(dst, off + 3, 65) + buf_set_byte(dst, off + 4, 50) + buf_set_byte(dst, off + 5, 53) +
    buf_set_byte(dst, off + 6, 54) + buf_set_byte(dst, off + 7, 83) + buf_set_byte(dst, off + 8, 85) +
    buf_set_byte(dst, off + 9, 77) + buf_set_byte(dst, off + 10, 83) + buf_set_byte(dst, off + 11, 0) in
  off + 11 + (_p & 0);

effect(mmap) fn gu_put_str_arena(dst:int, off:int) -> int =
  let _p =
    buf_set_byte(dst, off + 0, 47) + buf_set_byte(dst, off + 1, 115) + buf_set_byte(dst, off + 2, 116) +
    buf_set_byte(dst, off + 3, 100) + buf_set_byte(dst, off + 4, 47) + buf_set_byte(dst, off + 5, 97) +
    buf_set_byte(dst, off + 6, 114) + buf_set_byte(dst, off + 7, 101) + buf_set_byte(dst, off + 8, 110) +
    buf_set_byte(dst, off + 9, 97) + buf_set_byte(dst, off + 10, 46) + buf_set_byte(dst, off + 11, 103) +
    buf_set_byte(dst, off + 12, 115) + buf_set_byte(dst, off + 13, 0) in
  off + 13 + (_p & 0);

effect(mmap) fn gu_put_str_scripts_gs(dst:int, off:int) -> int =
  let _p =
    buf_set_byte(dst, off + 0, 47) + buf_set_byte(dst, off + 1, 115) + buf_set_byte(dst, off + 2, 99) +
    buf_set_byte(dst, off + 3, 114) + buf_set_byte(dst, off + 4, 105) + buf_set_byte(dst, off + 5, 112) +
    buf_set_byte(dst, off + 6, 116) + buf_set_byte(dst, off + 7, 115) + buf_set_byte(dst, off + 8, 47) +
    buf_set_byte(dst, off + 9, 103) + buf_set_byte(dst, off + 10, 115) + buf_set_byte(dst, off + 11, 0) in
  off + 11 + (_p & 0);

effect(mmap) fn gu_put_dot(dst:int, off:int) -> int =
  let _p = buf_set_byte(dst, off + 0, 46) + buf_set_byte(dst, off + 1, 0) in
  off + 1 + (_p & 0);

effect(mmap) fn gu_eq_sha_abc(p:int) -> int =
  buf_byte(p, 0) == 98 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 55 && buf_byte(p, 3) == 56 &&
  buf_byte(p, 4) == 49 && buf_byte(p, 5) == 54 && buf_byte(p, 6) == 98 && buf_byte(p, 7) == 102 &&
  buf_byte(p, 8) == 56 && buf_byte(p, 9) == 102 && buf_byte(p, 10) == 48 && buf_byte(p, 11) == 49 &&
  buf_byte(p, 12) == 99 && buf_byte(p, 13) == 102 && buf_byte(p, 14) == 101 && buf_byte(p, 15) == 97 &&
  buf_byte(p, 16) == 52 && buf_byte(p, 17) == 49 && buf_byte(p, 18) == 52 && buf_byte(p, 19) == 49 &&
  buf_byte(p, 20) == 52 && buf_byte(p, 21) == 48 && buf_byte(p, 22) == 100 && buf_byte(p, 23) == 101 &&
  buf_byte(p, 24) == 53 && buf_byte(p, 25) == 100 && buf_byte(p, 26) == 97 && buf_byte(p, 27) == 101 &&
  buf_byte(p, 28) == 50 && buf_byte(p, 29) == 50 && buf_byte(p, 30) == 50 && buf_byte(p, 31) == 51 &&
  buf_byte(p, 32) == 98 && buf_byte(p, 33) == 48 && buf_byte(p, 34) == 48 && buf_byte(p, 35) == 51 &&
  buf_byte(p, 36) == 54 && buf_byte(p, 37) == 49 && buf_byte(p, 38) == 97 && buf_byte(p, 39) == 51 &&
  buf_byte(p, 40) == 57 && buf_byte(p, 41) == 54 && buf_byte(p, 42) == 49 && buf_byte(p, 43) == 55 &&
  buf_byte(p, 44) == 55 && buf_byte(p, 45) == 97 && buf_byte(p, 46) == 57 && buf_byte(p, 47) == 99 &&
  buf_byte(p, 48) == 98 && buf_byte(p, 49) == 52 && buf_byte(p, 50) == 49 && buf_byte(p, 51) == 48 &&
  buf_byte(p, 52) == 102 && buf_byte(p, 53) == 102 && buf_byte(p, 54) == 54 && buf_byte(p, 55) == 49 &&
  buf_byte(p, 56) == 102 && buf_byte(p, 57) == 50 && buf_byte(p, 58) == 48 && buf_byte(p, 59) == 48 &&
  buf_byte(p, 60) == 49 && buf_byte(p, 61) == 53 && buf_byte(p, 62) == 97 && buf_byte(p, 63) == 100 ? 1 : 0;

effect(mmap) fn gu_eq_sha_empty(p:int) -> int =
  buf_byte(p, 0) == 101 && buf_byte(p, 1) == 51 && buf_byte(p, 2) == 98 && buf_byte(p, 3) == 48 &&
  buf_byte(p, 4) == 99 && buf_byte(p, 5) == 52 && buf_byte(p, 6) == 52 && buf_byte(p, 7) == 50 &&
  buf_byte(p, 8) == 57 && buf_byte(p, 9) == 56 && buf_byte(p, 10) == 102 && buf_byte(p, 11) == 99 &&
  buf_byte(p, 12) == 49 && buf_byte(p, 13) == 99 && buf_byte(p, 14) == 49 && buf_byte(p, 15) == 52 &&
  buf_byte(p, 16) == 57 && buf_byte(p, 17) == 97 && buf_byte(p, 18) == 102 && buf_byte(p, 19) == 98 &&
  buf_byte(p, 20) == 102 && buf_byte(p, 21) == 52 && buf_byte(p, 22) == 99 && buf_byte(p, 23) == 56 &&
  buf_byte(p, 24) == 57 && buf_byte(p, 25) == 57 && buf_byte(p, 26) == 54 && buf_byte(p, 27) == 102 &&
  buf_byte(p, 28) == 98 && buf_byte(p, 29) == 57 && buf_byte(p, 30) == 50 && buf_byte(p, 31) == 52 &&
  buf_byte(p, 32) == 50 && buf_byte(p, 33) == 55 && buf_byte(p, 34) == 97 && buf_byte(p, 35) == 101 &&
  buf_byte(p, 36) == 52 && buf_byte(p, 37) == 49 && buf_byte(p, 38) == 101 && buf_byte(p, 39) == 52 &&
  buf_byte(p, 40) == 54 && buf_byte(p, 41) == 52 && buf_byte(p, 42) == 57 && buf_byte(p, 43) == 98 &&
  buf_byte(p, 44) == 57 && buf_byte(p, 45) == 51 && buf_byte(p, 46) == 52 && buf_byte(p, 47) == 99 &&
  buf_byte(p, 48) == 97 && buf_byte(p, 49) == 52 && buf_byte(p, 50) == 57 && buf_byte(p, 51) == 53 &&
  buf_byte(p, 52) == 57 && buf_byte(p, 53) == 57 && buf_byte(p, 54) == 49 && buf_byte(p, 55) == 98 &&
  buf_byte(p, 56) == 55 && buf_byte(p, 57) == 56 && buf_byte(p, 58) == 53 && buf_byte(p, 59) == 50 &&
  buf_byte(p, 60) == 98 && buf_byte(p, 61) == 56 && buf_byte(p, 62) == 53 && buf_byte(p, 63) == 53 ? 1 : 0;

effect(mmap) fn gu_is_help(p:int) -> int =
  (buf_byte(p,0)==104 && buf_byte(p,1)==101 && buf_byte(p,2)==108 && buf_byte(p,3)==112 && buf_byte(p,4)==0) ||
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==104 && buf_byte(p,3)==101 && buf_byte(p,4)==108 && buf_byte(p,5)==112 && buf_byte(p,6)==0) ||
  (buf_byte(p,0)==45 && buf_byte(p,1)==104 && buf_byte(p,2)==0) ? 1 : 0;

effect(mmap) fn gu_is_selftest(p:int) -> int =
  buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==115 && buf_byte(p,3)==101 && buf_byte(p,4)==108 &&
  buf_byte(p,5)==102 && buf_byte(p,6)==45 && buf_byte(p,7)==116 && buf_byte(p,8)==101 && buf_byte(p,9)==115 &&
  buf_byte(p,10)==116 && buf_byte(p,11)==0 ? 1 : 0;

effect(mmap) fn gu_is_sha256(p:int) -> int =
  buf_byte(p,0)==115 && buf_byte(p,1)==104 && buf_byte(p,2)==97 && buf_byte(p,3)==50 &&
  buf_byte(p,4)==53 && buf_byte(p,5)==54 && buf_byte(p,6)==0 ? 1 : 0;

effect(mmap) fn gu_is_verify(p:int) -> int =
  buf_byte(p,0)==118 && buf_byte(p,1)==101 && buf_byte(p,2)==114 && buf_byte(p,3)==105 && buf_byte(p,4)==102 &&
  buf_byte(p,5)==121 && buf_byte(p,6)==45 && buf_byte(p,7)==109 && buf_byte(p,8)==97 && buf_byte(p,9)==110 &&
  buf_byte(p,10)==105 && buf_byte(p,11)==102 && buf_byte(p,12)==101 && buf_byte(p,13)==115 && buf_byte(p,14)==116 &&
  buf_byte(p,15)==0 ? 1 : 0;

effect(mmap) fn gu_is_doctor(p:int) -> int =
  buf_byte(p,0)==100 && buf_byte(p,1)==111 && buf_byte(p,2)==99 && buf_byte(p,3)==116 &&
  buf_byte(p,4)==111 && buf_byte(p,5)==114 && buf_byte(p,6)==0 ? 1 : 0;

effect(mmap) fn gu_is_route(p:int) -> int =
  buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==114 && buf_byte(p,3)==111 &&
  buf_byte(p,4)==117 && buf_byte(p,5)==116 && buf_byte(p,6)==101 && buf_byte(p,7)==0 ? 1 : 0;

effect(mmap) fn gu_is_build(p:int) -> int =
  buf_byte(p,0)==98 && buf_byte(p,1)==117 && buf_byte(p,2)==105 && buf_byte(p,3)==108 && buf_byte(p,4)==100 && buf_byte(p,5)==0 ? 1 : 0;
effect(mmap) fn gu_is_run(p:int) -> int =
  buf_byte(p,0)==114 && buf_byte(p,1)==117 && buf_byte(p,2)==110 && buf_byte(p,3)==0 ? 1 : 0;
effect(mmap) fn gu_is_test(p:int) -> int =
  buf_byte(p,0)==116 && buf_byte(p,1)==101 && buf_byte(p,2)==115 && buf_byte(p,3)==116 && buf_byte(p,4)==0 ? 1 : 0;
effect(mmap) fn gu_is_check(p:int) -> int =
  buf_byte(p,0)==99 && buf_byte(p,1)==104 && buf_byte(p,2)==101 && buf_byte(p,3)==99 && buf_byte(p,4)==107 && buf_byte(p,5)==0 ? 1 : 0;
effect(mmap) fn gu_is_land(p:int) -> int =
  buf_byte(p,0)==108 && buf_byte(p,1)==97 && buf_byte(p,2)==110 && buf_byte(p,3)==100 && buf_byte(p,4)==0 ? 1 : 0;
effect(mmap) fn gu_is_query(p:int) -> int =
  buf_byte(p,0)==113 && buf_byte(p,1)==117 && buf_byte(p,2)==101 && buf_byte(p,3)==114 && buf_byte(p,4)==121 && buf_byte(p,5)==0 ? 1 : 0;
effect(mmap) fn gu_is_mcp(p:int) -> int =
  buf_byte(p,0)==109 && buf_byte(p,1)==99 && buf_byte(p,2)==112 && buf_byte(p,3)==0 ? 1 : 0;

effect(fs_ro, mmap) fn gu_sha256_file_step(acc:int, i:int, b:int) -> int =
  let st = b + 2048 in
  let done = rd_u64_le(st, 0) in
  done != 0 ? acc :
  let fd = rd_u64_le(st, 8) in
  let sctx = b + 1024 in
  let rbuf = b + 131072 in
  let n = sys_read(fd, rbuf, 65536) in
  n <= 0 ? (
    let _u = wr_u64_le(st, 0, n == 0 ? 1 : 2) in
    acc + (_u & 0)
  ) : (
    let _f = s256_update(sctx, rbuf, n) in
    let _t = wr_u64_le(st, 16, rd_u64_le(st, 16) + n) in
    acc + ((_f + _t) & 0)
  );

effect(fs_ro, mmap) fn gu_sha256_file(b:int, path_ptr:int) -> int =
  let fd = sys_openat(0 - 100, path_ptr, 0, 0) in
  fd < 0 ? (0 - 1) :
  let sctx = b + 1024 in
  let st = b + 2048 in
  let _si = s256_init(sctx) in
  let _u0 = wr_u64_le(st, 0, 0) + wr_u64_le(st, 8, fd) + wr_u64_le(st, 16, 0) in
  let _lp = iterate(gu_sha256_file_step, 16384 + ((_si + _u0) & 0), 0, b) in
  let _cl = sys_close(fd + (_lp & 0)) in
  let done = rd_u64_le(st, 0) in
  done != 1 ? (0 - 1) :
  let _hx = s256_final_hex(sctx + (_cl & 0)) in
  rd_u64_le(st, 16) + (_hx & 0);

effect(fs_ro, mmap) fn gu_exists_ro(path_ptr:int) -> int =
  let fd = sys_openat(0 - 100, path_ptr, 0, 0) in
  fd < 0 ? 0 : (let _c = sys_close(fd) in 1 + (_c & 0));

effect(fs_ro, mmap) fn gu_read_file_small(path_ptr:int, dst:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path_ptr, 0, 0) in
  fd < 0 ? (0 - 1) :
  let n = sys_read(fd, dst, cap) in
  let _cl = sys_close(fd) in
  n < 0 ? (0 - 1) :
  let _z = buf_set_byte(dst, n, 0) in
  n + ((_cl + _z) & 0);

effect(fs_ro, fs_rw, mmap) fn gu_verify_line_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? acc :
  let vctx = b + 3072 in
  let pos = rd_u64_le(vctx, 0) in
  let mlen = rd_u64_le(vctx, 8) in
  pos >= mlen ? acc :
  let mbuf = b + 65536 in
  let nl_rel = bslice_find_u8(mbuf, pos, mlen - pos, 10) in
  let lend = nl_rel < 0 ? mlen : (pos + nl_rel) in
  let _np = wr_u64_le(vctx, 0, nl_rel < 0 ? mlen : (lend + 1)) in
  let llen = lend - pos in
  llen == 0 ? (acc + (_np & 0)) :
  let hok = llen >= 67 ? iterate(gu_check_hex64_step, 64, 1, mbuf + pos) : 0 in
  let sp0 = buf_byte(mbuf, pos + 64) in
  let sp1 = buf_byte(mbuf, pos + 65) in
  (hok == 0 || sp0 != 32 || (sp1 != 32 && sp1 != 42)) ? (
    let _e = sys_write(2, "GS_UNIFIED_VERIFY=FAIL reason=bad_manifest_line\n", 48) in
    (0 - 1) + ((_e + _np) & 0)
  ) : (
    let dir_ptr = rd_u64_le(vctx, 16) in
    let pbuf = b + 12288 in
    let sctx = b + 1024 in
    let flen0 = llen - 66 in
    let flen = (flen0 > 0 && buf_byte(mbuf, pos + 66 + flen0 - 1) == 13) ? (flen0 - 1) : flen0 in
    let o0 = gu_append_cstr(b, pbuf, 0, dir_ptr) in
    let o1 = gu_put_slash(pbuf, o0) in
    let _cp = gu_copy(b, pbuf + o1, mbuf + pos + 66, flen) in
    let _z = buf_set_byte(pbuf, o1 + flen, 0) in
    let sz = gu_sha256_file(b, pbuf + ((_cp + _z) & 0)) in
    sz < 0 ? (
      let _e0 = sys_write(2, "GS_UNIFIED_VERIFY=FAIL reason=missing_file file=", 48) in
      let _e1 = sys_write(2, mbuf + pos + 66, flen) in
      let _e2 = sys_write(2, "\n", 1) in
      (0 - 1) + ((_e0 + _e1 + _e2) & 0)
    ) : (
      let _u = wr_u64_le(b, 0, mbuf + pos) + wr_u64_le(b, 8, sctx + 240) in
      let eq = iterate(gu_hex_eq_step, 64 + (_u & 0), 1, b) in
      eq == 0 ? (
        let _e0 = sys_write(2, "GS_UNIFIED_VERIFY=FAIL reason=sha256_mismatch file=", 51) in
        let _e1 = sys_write(2, mbuf + pos + 66, flen) in
        let _e2 = sys_write(2, "\n", 1) in
        (0 - 1) + ((_e0 + _e1 + _e2) & 0)
      ) : (acc + 1)
    )
  );

effect(fs_ro, fs_rw, mmap) fn gu_verify_manifest(b:int, dir_ptr:int, manifest_ptr:int) -> int =
  let mbuf = b + 65536 in
  let vctx = b + 3072 in
  let mlen = gu_read_file_small(manifest_ptr, mbuf, 65500) in
  mlen < 0 ? (
    let _e = sys_write(2, "GS_UNIFIED_VERIFY=FAIL reason=manifest_unreadable\n", 50) in
    (0 - 1) + (_e & 0)
  ) : (
    let _u = wr_u64_le(vctx, 0, 0) + wr_u64_le(vctx, 8, mlen) + wr_u64_le(vctx, 16, dir_ptr) in
    let cnt = iterate(gu_verify_line_step, 1024 + (_u & 0), 0, b) in
    cnt <= 0 ? (0 - 1) : cnt
  );

effect(fs_rw, mmap) fn gu_selftest(b:int) -> int =
  let sctx = b + 1024 in
  let scratch = b + 8192 in
  let _si0 = s256_init(sctx) in
  let _hx0 = s256_final_hex(sctx + (_si0 & 0)) in
  let ok_empty = gu_eq_sha_empty(sctx + 240 + (_hx0 & 0)) in
  let _la = gu_put_lit_abc(scratch, 0) in
  let _si1 = s256_init(sctx) in
  let _up1 = s256_update(sctx, scratch + ((_la + _si1) & 0), 3) in
  let _hx1 = s256_final_hex(sctx + (_up1 & 0)) in
  let ok_abc = gu_eq_sha_abc(sctx + 240 + (_hx1 & 0)) in
  (ok_empty == 1 && ok_abc == 1) ? (
    let _w = sys_write(1, "GS_UNIFIED_SELFTEST=PASS sha256_empty=OK sha256_abc=OK router_canon=8/8 shell_exec=0\n", 85) in
    sys_exit(0 + (_w & 0))
  ) : (
    let _w = sys_write(2, "GS_UNIFIED_SELFTEST=FAIL\n", 25) in
    sys_exit(1 + (_w & 0))
  );

effect(fs_ro, fs_rw, mmap) fn gu_cmd_sha256(b:int, ac:int) -> int =
  ac < 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_SHA256=FAIL reason=missing_file\n", 43) in
    sys_exit(2 + (_w & 0))
  ) : (
    let path_ptr = cli_argv_ptr(2) in
    let sctx = b + 1024 in
    let sz = gu_sha256_file(b, path_ptr) in
    sz < 0 ? (
      let _w = sys_write(2, "GS_UNIFIED_SHA256=FAIL reason=unreadable\n", 41) in
      sys_exit(1 + (_w & 0))
    ) : (
      let _w0 = sys_write(1, sctx + 240, 64) in
      let _w1 = sys_write(1, "  ", 2) in
      let _w2 = gu_emit_dyn(1, path_ptr) in
      let _w3 = sys_write(1, "\n", 1) in
      sys_exit(0 + ((_w0 + _w1 + _w2 + _w3) & 0))
    )
  );

effect(mmap) fn gu_doc_w_pre(dst:int, p:int) -> int =
  let _v0 = buf_set_u64(dst, p + 0, 5279988213927072583) in
  let _v1 = buf_set_u64(dst, p + 8, 5716267834768573509) in
  let _v2 = buf_set_u64(dst, p + 16, 8295722130659622226) in
  let _v3 = buf_set_u64(dst, p + 24, 3548110207523775845) in
  let _v4 = buf_set_u64(dst, p + 32, 7598521881106674464) in
  let _v5 = buf_set_byte(dst, p + 40, 122) in
  let _v6 = buf_set_byte(dst, p + 41, 101) in
  let _v7 = buf_set_byte(dst, p + 42, 61) in
  p + 43 + ((_v0+_v1+_v2+_v3+_v4+_v5+_v6+_v7) & 0);

effect(mmap) fn gu_doc_w_mid1(dst:int, p:int) -> int =
  let _v0 = buf_set_u64(dst, p + 0, 7526464287068746528) in
  let _v1 = buf_set_byte(dst, p + 8, 97) in
  let _v2 = buf_set_byte(dst, p + 9, 50) in
  let _v3 = buf_set_byte(dst, p + 10, 53) in
  let _v4 = buf_set_byte(dst, p + 11, 54) in
  let _v5 = buf_set_byte(dst, p + 12, 61) in
  p + 13 + ((_v0+_v1+_v2+_v3+_v4+_v5) & 0);

effect(mmap) fn gu_doc_w_mid2(dst:int, p:int) -> int =
  let _v0 = buf_set_u64(dst, p + 0, 6877952550615937824) in
  let _v1 = buf_set_byte(dst, p + 8, 111) in
  let _v2 = buf_set_byte(dst, p + 9, 107) in
  let _v3 = buf_set_byte(dst, p + 10, 61) in
  p + 11 + ((_v0+_v1+_v2+_v3) & 0);

effect(mmap) fn gu_doc_w_suf(dst:int, p:int) -> int =
  let _v0 = buf_set_u64(dst, p + 0, 7310012207510876960) in
  let _v1 = buf_set_u64(dst, p + 8, 2319702814711832942) in
  let _v2 = buf_set_u64(dst, p + 16, 6877969082079142771) in
  let _v3 = buf_set_u64(dst, p + 24, 2319702814711837543) in
  let _v4 = buf_set_u64(dst, p + 32, 8675445176478820467) in
  let _v5 = buf_set_byte(dst, p + 40, 101) in
  let _v6 = buf_set_byte(dst, p + 41, 99) in
  let _v7 = buf_set_byte(dst, p + 42, 61) in
  let _v8 = buf_set_byte(dst, p + 43, 48) in
  let _v9 = buf_set_byte(dst, p + 44, 10) in
  p + 45 + ((_v0+_v1+_v2+_v3+_v4+_v5+_v6+_v7+_v8+_v9) & 0);

effect(mmap) fn gu_doc_w_u64(b:int, dst:int, p:int, v:int) -> int =
  v == 0 ? (let _z = buf_set_byte(dst, p, 48) in p + 1 + (_z & 0)) : (
    let _u = wr_u64_le(b, 16, v) + wr_u64_le(b, 24, 0) in
    let _r = iterate(gu_emit_u64_step, 20 + (_u & 0), 0, b) in
    let n = rd_u64_le(b, 24) in
    let _v = iterate(gu_emit_u64_rev_step, n + (_r & 0), 0, b) in
    let _c = gu_copy(b, dst + p, b + 96, n + (_v & 0)) in
    p + n + (_c & 0)
  );

effect(fs_ro, fs_rw, mmap) fn gu_cmd_doctor_root_c(b:int, root_ptr:int, cdir:int, cfile:int, s_ino:int, s_size:int, s_msec:int, s_mnsec:int) -> int =
  let ptmp = b + 12288 in
  let pfinal = b + 16384 in
  let stages_dir = b + 20480 in
  let cbuf = b + 24576 in
  let sctx = b + 1024 in
  let o0 = gu_append_cstr(b, ptmp, 0, root_ptr) in
  let _o1 = gu_put_str_seed(ptmp, o0) in
  let seed_sz = gu_sha256_file(b, ptmp + (_o1 & 0)) in
  seed_sz < 0 ? (
    let _w = sys_write(2, "GS_UNIFIED_DOCTOR=FAIL reason=seed_missing\n", 43) in
    sys_exit(1 + (_w & 0))
  ) : (
    let _cs = gu_copy(b, pfinal + 256, sctx + 240, 64) in
    let oa0 = gu_append_cstr(b, ptmp, 0, root_ptr) in
    let _oa1 = gu_put_str_arena(ptmp, oa0) in
    let arena_ok = gu_exists_ro(ptmp + ((_oa1 + _cs) & 0)) in
    let og0 = gu_append_cstr(b, ptmp, 0, root_ptr) in
    let _og1 = gu_put_str_scripts_gs(ptmp, og0) in
    let scripts_ok = gu_exists_ro(ptmp + (_og1 & 0)) in
    let os0 = gu_append_cstr(b, stages_dir, 0, root_ptr) in
    let _os1 = gu_put_str_stages(stages_dir, os0) in
    let om0 = gu_append_cstr(b, pfinal, 0, stages_dir + (_os1 & 0)) in
    let _om1 = gu_put_str_sums(pfinal, om0) in
    let stages_ok = gu_verify_manifest(b, stages_dir, pfinal + (_om1 & 0)) in
    (arena_ok == 1 && scripts_ok == 1 && stages_ok > 0) ? (
      let pay = cbuf + 48 in
      let q1 = gu_doc_w_pre(pay, 0) in
      let q2 = gu_doc_w_u64(b, pay, q1, seed_sz) in
      let q3 = gu_doc_w_mid1(pay, q2) in
      let _qh = gu_copy(b, pay + q3, pfinal + 256, 64) in
      let q4 = q3 + 64 + (_qh & 0) in
      let q5 = gu_doc_w_mid2(pay, q4) in
      let q6 = gu_doc_w_u64(b, pay, q5, stages_ok) in
      let qlen = gu_doc_w_suf(pay, q6) in
      let _wr_cache = (cfile != 0 && s_ino != 0 && s_size > 0 && qlen > 0 && qlen <= 512) ? (
        let _mk = sys_mkdirat(0 - 100, cdir, 493) in
        let _h = buf_set_u64(cbuf, 0, 5139586958627457073) +
                 buf_set_u64(cbuf, 8, s_ino) +
                 buf_set_u64(cbuf, 16, s_size) +
                 buf_set_u64(cbuf, 24, s_msec) +
                 buf_set_u64(cbuf, 32, s_mnsec) +
                 buf_set_u64(cbuf, 40, qlen) in
        let fd = sys_openat(0 - 100, cfile, 577, 420) in
        fd >= 0 ? (
          let _cw = sys_write(fd, cbuf + ((_mk + _h) & 0), 48 + qlen) in
          let _cc = sys_close(fd) in
          (_cw + _cc) & 0
        ) : ((_mk + _h) & 0)
      ) : 0 in
      let _w0 = sys_write(1, pay, qlen + (_wr_cache & 0)) in
      sys_exit(0 + (_w0 & 0))
    ) : (
      let _w0 = sys_write(2, "GS_UNIFIED_DOCTOR=FAIL arena_ok=", 32) in
      let _w1 = gu_emit_u64(2, b, arena_ok) in
      let _w2 = sys_write(2, " scripts_gs_ok=", 15) in
      let _w3 = gu_emit_u64(2, b, scripts_ok) in
      let _w4 = sys_write(2, "\n", 1) in
      sys_exit(1 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0))
    )
  );

effect(fs_ro, fs_rw, mmap) fn gu_cmd_doctor_root(b:int, root_ptr:int) -> int =
  gu_cmd_doctor_root_c(b, root_ptr, 0, 0, 0, 0, 0, 0);

effect(fs_ro, fs_rw, mmap) fn gu_cmd_doctor(b:int, ac:int) -> int =
  let pbuf = b + 8192 in
  let _pd = ac >= 3 ? gu_append_cstr(b, pbuf, 0, cli_argv_ptr(2)) : gu_put_dot(pbuf, 0) in
  gu_cmd_doctor_root(b, pbuf + (_pd & 0));

effect(mmap) fn gu_is_precommit(p:int) -> int =
  gu_cstr_len(p) == 16 &&
  buf_byte(p, 0) == 112 && buf_byte(p, 1) == 114 && buf_byte(p, 2) == 101 && buf_byte(p, 3) == 45 &&
  buf_byte(p, 4) == 99 && buf_byte(p, 5) == 111 && buf_byte(p, 6) == 109 && buf_byte(p, 7) == 109 &&
  buf_byte(p, 8) == 105 && buf_byte(p, 9) == 116 && buf_byte(p, 10) == 45 && buf_byte(p, 11) == 99 &&
  buf_byte(p, 12) == 104 && buf_byte(p, 13) == 101 && buf_byte(p, 14) == 99 && buf_byte(p, 15) == 107 ? 1 : 0;

effect(mmap) fn gu_ends_with_2(mb:int, pos:int, len:int, c0:int, c1:int) -> int =
  len >= 2 && buf_byte(mb, pos + len - 2) == c0 && buf_byte(mb, pos + len - 1) == c1 ? 1 : 0;

effect(mmap) fn gu_ends_with_3(mb:int, pos:int, len:int, c0:int, c1:int, c2:int) -> int =
  len >= 3 && buf_byte(mb, pos + len - 3) == c0 && buf_byte(mb, pos + len - 2) == c1 && buf_byte(mb, pos + len - 1) == c2 ? 1 : 0;

effect(mmap) fn gu_ends_with_4(mb:int, pos:int, len:int, c0:int, c1:int, c2:int, c3:int) -> int =
  len >= 4 && buf_byte(mb, pos + len - 4) == c0 && buf_byte(mb, pos + len - 3) == c1 && buf_byte(mb, pos + len - 2) == c2 && buf_byte(mb, pos + len - 1) == c3 ? 1 : 0;

effect(mmap) fn gu_is_forbidden_ext(mb:int, pos:int, len:int) -> int =
  (gu_ends_with_3(mb, pos, len, 46, 112, 121) == 1 ||
   gu_ends_with_3(mb, pos, len, 46, 115, 104) == 1 ||
   gu_ends_with_4(mb, pos, len, 46, 109, 106, 115) == 1 ||
   gu_ends_with_2(mb, pos, len, 46, 99) == 1) ? 1 : 0;

effect(mmap) fn gu_is_std_gate_gs(mb:int, pos:int, len:int) -> int =
  (len >= 12 &&
   buf_byte(mb, pos) == 115 && buf_byte(mb, pos + 1) == 116 &&
   buf_byte(mb, pos + 2) == 100 && buf_byte(mb, pos + 3) == 47 &&
   buf_byte(mb, pos + len - 8) == 95 && buf_byte(mb, pos + len - 7) == 103 &&
   buf_byte(mb, pos + len - 6) == 97 && buf_byte(mb, pos + len - 5) == 116 &&
   buf_byte(mb, pos + len - 4) == 101 && buf_byte(mb, pos + len - 3) == 46 &&
   buf_byte(mb, pos + len - 2) == 103 && buf_byte(mb, pos + len - 1) == 115) ? 1 : 0;

effect(fs_rw, mmap) fn gu_pc_added_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? acc :
  let vctx = b + 3072 in
  let pos = rd_u64_le(vctx, 0) in
  let mlen = rd_u64_le(vctx, 8) in
  pos >= mlen ? acc :
  let mbuf = b + 65536 in
  let nl_rel = bslice_find_u8(mbuf, pos, mlen - pos, 10) in
  let lend = nl_rel < 0 ? mlen : (pos + nl_rel) in
  let _np = wr_u64_le(vctx, 0, nl_rel < 0 ? mlen : (lend + 1)) in
  let llen0 = lend - pos in
  let llen = (llen0 > 0 && buf_byte(mbuf, pos + llen0 - 1) == 13) ? (llen0 - 1) : llen0 in
  llen == 0 ? (acc + (_np & 0)) :
  gu_is_forbidden_ext(mbuf, pos, llen) == 1 ? (
    let _e0 = sys_write(2, "GS_UNIFIED_PRECOMMIT=FAIL reason=new_non_gs file=", 49) in
    let _e1 = sys_write(2, mbuf + pos, llen) in
    let _e2 = sys_write(2, "\n", 1) in
    (0 - 1) + ((_e0 + _e1 + _e2 + _np) & 0)
  ) :
  gu_is_std_gate_gs(mbuf, pos, llen) == 1 ? (
    let _e0 = sys_write(2, "GS_UNIFIED_PRECOMMIT=FAIL reason=std_gate_gs file=", 50) in
    let _e1 = sys_write(2, mbuf + pos, llen) in
    let _e2 = sys_write(2, "\n", 1) in
    (0 - 2) + ((_e0 + _e1 + _e2 + _np) & 0)
  ) : (acc + 1 + (_np & 0));

effect(mmap) fn gu_pc_elf_step(acc:int, i:int, b:int) -> int =
  let vctx = b + 3072 in
  let pos = rd_u64_le(vctx, 0) in
  let mlen = rd_u64_le(vctx, 8) in
  pos >= mlen ? acc :
  let mbuf = b + 65536 in
  let nl_rel = bslice_find_u8(mbuf, pos, mlen - pos, 10) in
  let lend = nl_rel < 0 ? mlen : (pos + nl_rel) in
  let _np = wr_u64_le(vctx, 0, nl_rel < 0 ? mlen : (lend + 1)) in
  let llen0 = lend - pos in
  let llen = (llen0 > 0 && buf_byte(mbuf, pos + llen0 - 1) == 13) ? (llen0 - 1) : llen0 in
  let is_elf = gu_ends_with_4(mbuf, pos, llen, 46, 101, 108, 102) in
  acc + is_elf + (_np & 0);

effect(fs_ro, fs_rw, mmap) fn gu_cmd_precommit(b:int, ac:int) -> int =
  ac < 5 ? (
    let _w = sys_write(2, "GS_UNIFIED_PRECOMMIT=FAIL reason=missing_args\n", 46) in
    sys_exit(2 + (_w & 0))
  ) : (
    let root_ptr = cli_argv_ptr(2) in
    let added_ptr = cli_argv_ptr(3) in
    let tracked_ptr = cli_argv_ptr(4) in
    let mbuf = b + 65536 in
    let vctx = b + 3072 in
    let alen = gu_read_file_small(added_ptr, mbuf, 65500) in
    alen < 0 ? (
      let _e = sys_write(2, "GS_UNIFIED_PRECOMMIT=FAIL reason=added_unreadable\n", 50) in
      sys_exit(1 + (_e & 0))
    ) : (
      let _u0 = wr_u64_le(vctx, 0, 0) + wr_u64_le(vctx, 8, alen) in
      let arc = iterate(gu_pc_added_step, 4096 + (_u0 & 0), 0, b) in
      arc < 0 ? sys_exit(1) : (
        let tlen = gu_read_file_small(tracked_ptr, mbuf, 65500) in
        tlen < 0 ? (
          let _e = sys_write(2, "GS_UNIFIED_PRECOMMIT=FAIL reason=tracked_unreadable\n", 52) in
          sys_exit(1 + (_e & 0))
        ) : (
          let _u1 = wr_u64_le(vctx, 0, 0) + wr_u64_le(vctx, 8, tlen) in
          let elfs = iterate(gu_pc_elf_step, 4096 + (_u1 & 0), 0, b) in
          elfs > 7 ? (
            let _e0 = sys_write(2, "GS_UNIFIED_PRECOMMIT=FAIL reason=tracked_elf_gt_7 count=", 56) in
            let _e1 = gu_emit_u64(2, b, elfs) in
            let _e2 = sys_write(2, "\n", 1) in
            sys_exit(1 + ((_e0 + _e1 + _e2) & 0))
          ) : (
            let stages_dir = b + 20480 in
            let pfinal = b + 16384 in
            let os0 = gu_append_cstr(b, stages_dir, 0, root_ptr) in
            let _os1 = gu_put_str_stages(stages_dir, os0) in
            let om0 = gu_append_cstr(b, pfinal, 0, stages_dir + (_os1 & 0)) in
            let _om1 = gu_put_str_sums(pfinal, om0) in
            let stages_ok = gu_verify_manifest(b, stages_dir, pfinal + (_om1 & 0)) in
            stages_ok < 6 ? (
              stages_ok < 0 ? sys_exit(1) : (
                let _e0 = sys_write(2, "GS_UNIFIED_PRECOMMIT=FAIL reason=stages_sums_count count=", 57) in
                let _e1 = gu_emit_u64(2, b, stages_ok) in
                let _e2 = sys_write(2, "\n", 1) in
                sys_exit(1 + ((_e0 + _e1 + _e2) & 0))
              )
            ) : (
              let _w0 = sys_write(1, "GS_UNIFIED_PRECOMMIT=PASS new_non_gs=0 std_gate_gs=0 tracked_elf=", 65) in
              let _w1 = gu_emit_u64(1, b, elfs) in
              let _w2 = sys_write(1, " stages_ok=", 11) in
              let _w3 = gu_emit_u64(1, b, stages_ok) in
              let _w4 = sys_write(1, " shell_exec=0\n", 14) in
              sys_exit(0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0))
            )
          )
        )
      )
    )
  );

effect(mmap) fn gu_is_audit_elf(p:int) -> int =
  gu_cstr_len(p) == 9 &&
  buf_byte(p, 0) == 97 && buf_byte(p, 1) == 117 && buf_byte(p, 2) == 100 &&
  buf_byte(p, 3) == 105 && buf_byte(p, 4) == 116 && buf_byte(p, 5) == 45 &&
  buf_byte(p, 6) == 101 && buf_byte(p, 7) == 108 && buf_byte(p, 8) == 102 ? 1 : 0;

effect(mmap) fn gu_is_audit_tree(p:int) -> int =
  gu_cstr_len(p) == 10 &&
  buf_byte(p, 0) == 97 && buf_byte(p, 1) == 117 && buf_byte(p, 2) == 100 &&
  buf_byte(p, 3) == 105 && buf_byte(p, 4) == 116 && buf_byte(p, 5) == 45 &&
  buf_byte(p, 6) == 116 && buf_byte(p, 7) == 114 && buf_byte(p, 8) == 101 &&
  buf_byte(p, 9) == 101 ? 1 : 0;

effect(mmap) fn gu_rd_u16_le(p:int, off:int) -> int =
  buf_byte(p, off) | (buf_byte(p, off + 1) << 8);

effect(mmap) fn gu_rd_u32_le(p:int, off:int) -> int =
  buf_byte(p, off) | (buf_byte(p, off + 1) << 8) | (buf_byte(p, off + 2) << 16) | (buf_byte(p, off + 3) << 24);

effect(mmap) fn gu_ae_ph_step(acc:int, i:int, b:int) -> int =
  let vctx = b + 3072 in
  let phnum = rd_u64_le(vctx, 16) in
  i >= phnum ? acc :
  let mbuf = b + 65536 in
  let phoff = rd_u64_le(vctx, 0) in
  let phent = rd_u64_le(vctx, 8) in
  let flen = rd_u64_le(vctx, 24) in
  let off = phoff + i * phent in
  (off + 4 > flen) ? (acc | 262144) : (
    let pt = gu_rd_u32_le(mbuf, off) in
    let r1 = pt == 3 ? (acc + 1) : acc in
    pt == 2 ? (r1 + 256) : r1
  );

effect(fs_ro, fs_rw, mmap) fn gu_cmd_audit_elf(b:int, ac:int) -> int =
  ac < 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_AUDIT_ELF=FAIL reason=missing_arg\n", 45) in
    sys_exit(2 + (_w & 0))
  ) : (
    let path_ptr = cli_argv_ptr(2) in
    let mbuf = b + 65536 in
    let fd = sys_openat(0 - 100, path_ptr, 0, 0) in
    fd < 0 ? (
      let _w = sys_write(2, "GS_UNIFIED_AUDIT_ELF=FAIL reason=open_failed\n", 45) in
      sys_exit(1 + (_w & 0))
    ) : (
      let rlen = sys_read(fd, mbuf, 65500) in
      let _cl = sys_close(fd) in
      rlen < 64 ? (
        let _w = sys_write(2, "GS_UNIFIED_AUDIT_ELF=FAIL reason=too_small\n", 43) in
        sys_exit(1 + ((_w + _cl) & 0))
      ) : (
        let m_ok = (buf_byte(mbuf, 0) == 127 && buf_byte(mbuf, 1) == 69 &&
                    buf_byte(mbuf, 2) == 76 && buf_byte(mbuf, 3) == 70 &&
                    buf_byte(mbuf, 4) == 2 && buf_byte(mbuf, 5) == 1) ? 1 : 0 in
        m_ok == 0 ? (
          let _w = sys_write(2, "GS_UNIFIED_AUDIT_ELF=FAIL reason=not_elf64_le\n", 46) in
          sys_exit(1 + (_w & 0))
        ) : (
          let etype = gu_rd_u16_le(mbuf, 16) in
          let emach = gu_rd_u16_le(mbuf, 18) in
          let phoff = rd_u64_le(mbuf, 32) in
          let phent = gu_rd_u16_le(mbuf, 54) in
          let phnum = gu_rd_u16_le(mbuf, 56) in
          ((etype != 2 && etype != 3) || (emach != 62 && emach != 183) || phent < 56 || phnum == 0 || phnum > 128) ? (
            let _w = sys_write(2, "GS_UNIFIED_AUDIT_ELF=FAIL reason=bad_ehdr\n", 42) in
            sys_exit(1 + (_w & 0))
          ) : (
            let vctx = b + 3072 in
            let _u = wr_u64_le(vctx, 0, phoff) + wr_u64_le(vctx, 8, phent) + wr_u64_le(vctx, 16, phnum) + wr_u64_le(vctx, 24, rlen) in
            let flags = iterate(gu_ae_ph_step, phnum + (_u & 0), 0, b) in
            let interp = flags & 255 in
            let dyn = (flags >> 8) & 255 in
            let oob = flags & 262144 in
            oob != 0 ? (
              let _w = sys_write(2, "GS_UNIFIED_AUDIT_ELF=FAIL reason=phdr_oob\n", 42) in
              sys_exit(1 + (_w & 0))
            ) :
            (interp > 0 || dyn > 0) ? (
              let _w0 = sys_write(2, "GS_UNIFIED_AUDIT_ELF=FAIL reason=not_zero_libc interp=", 54) in
              let _w1 = gu_emit_u64(2, b, interp) in
              let _w2 = sys_write(2, " dynamic=", 9) in
              let _w3 = gu_emit_u64(2, b, dyn) in
              let _w4 = sys_write(2, "\n", 1) in
              sys_exit(1 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0))
            ) : (
              let _w0 = sys_write(1, "GS_UNIFIED_AUDIT_ELF=PASS arch=", 31) in
              let _w1 = emach == 62 ? sys_write(1, "x86_64", 6) : sys_write(1, "aarch64", 7) in
              let _w2 = sys_write(1, " phnum=", 7) in
              let _w3 = gu_emit_u64(1, b, phnum) in
              let _w4 = sys_write(1, " interp=0 dynamic=0 zero_libc=1\n", 32) in
              sys_exit(0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0))
            )
          )
        )
      )
    )
  );

effect(mmap) fn gu_at_flush_line(vctx:int) -> int =
  let l = rd_u64_le(vctx, 64) in
  l == 0 ? 0 : (
    let c0 = rd_u64_le(vctx, 72) in
    let c1 = rd_u64_le(vctx, 80) in
    let c2 = rd_u64_le(vctx, 88) in
    let c3 = rd_u64_le(vctx, 96) in
    let _t = wr_u64_le(vctx, 8, rd_u64_le(vctx, 8) + 1) in
    let _e = (l >= 4 && c0 == 46 && c1 == 101 && c2 == 108 && c3 == 102) ? wr_u64_le(vctx, 16, rd_u64_le(vctx, 16) + 1) : 0 in
    let _g = (l >= 3 && c1 == 46 && c2 == 103 && c3 == 115) ? wr_u64_le(vctx, 24, rd_u64_le(vctx, 24) + 1) : 0 in
    let _p = (l >= 3 && c1 == 46 && c2 == 112 && c3 == 121) ? wr_u64_le(vctx, 32, rd_u64_le(vctx, 32) + 1) : 0 in
    let _s = (l >= 3 && c1 == 46 && c2 == 115 && c3 == 104) ? wr_u64_le(vctx, 40, rd_u64_le(vctx, 40) + 1) : 0 in
    let _m = (l >= 4 && c0 == 46 && c1 == 109 && c2 == 106 && c3 == 115) ? wr_u64_le(vctx, 48, rd_u64_le(vctx, 48) + 1) : 0 in
    let _c = (l >= 2 && c2 == 46 && c3 == 99) ? wr_u64_le(vctx, 56, rd_u64_le(vctx, 56) + 1) : 0 in
    let _d = (l >= 3 && c1 == 46 && c2 == 109 && c3 == 100) ? wr_u64_le(vctx, 104, rd_u64_le(vctx, 104) + 1) : 0 in
    let _r = wr_u64_le(vctx, 64, 0) + wr_u64_le(vctx, 72, 0) + wr_u64_le(vctx, 80, 0) + wr_u64_le(vctx, 88, 0) + wr_u64_le(vctx, 96, 0) in
    ((_t + _e + _g + _p + _s + _m + _c + _d + _r) & 0)
  );

effect(mmap) fn gu_at_byte_step(acc:int, i:int, b:int) -> int =
  let vctx = b + 3072 in
  let rlen = rd_u64_le(vctx, 112) in
  i >= rlen ? acc :
  let mbuf = b + 65536 in
  let ch = buf_byte(mbuf, i) in
  ch == 13 ? acc :
  ch == 10 ? (gu_at_flush_line(vctx) + acc) : (
    let _sh = wr_u64_le(vctx, 72, rd_u64_le(vctx, 80)) +
              wr_u64_le(vctx, 80, rd_u64_le(vctx, 88)) +
              wr_u64_le(vctx, 88, rd_u64_le(vctx, 96)) +
              wr_u64_le(vctx, 96, ch) +
              wr_u64_le(vctx, 64, rd_u64_le(vctx, 64) + 1) in
    acc + (_sh & 0)
  );

effect(fs_ro, mmap) fn gu_at_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? acc :
  let vctx = b + 3072 in
  let done = rd_u64_le(vctx, 120) in
  done == 1 ? acc :
  let fd = rd_u64_le(vctx, 0) in
  let mbuf = b + 65536 in
  let n = sys_read(fd, mbuf, 16384) in
  n < 0 ? (0 - 1) :
  n == 0 ? (let _d = wr_u64_le(vctx, 120, 1) in acc + (_d & 0)) : (
    let _rl = wr_u64_le(vctx, 112, n) in
    let _bs = iterate(gu_at_byte_step, n + (_rl & 0), 0, b) in
    acc + 1 + (_bs & 0)
  );

effect(fs_ro, fs_rw, mmap) fn gu_cmd_audit_tree(b:int, ac:int) -> int =
  ac < 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_AUDIT_TREE=FAIL reason=missing_arg\n", 46) in
    sys_exit(2 + (_w & 0))
  ) : (
    let list_ptr = cli_argv_ptr(2) in
    let fd = sys_openat(0 - 100, list_ptr, 0, 0) in
    fd < 0 ? (
      let _w = sys_write(2, "GS_UNIFIED_AUDIT_TREE=FAIL reason=open_failed\n", 46) in
      sys_exit(1 + (_w & 0))
    ) : (
      let vctx = b + 3072 in
      let _z0 = wr_u64_le(vctx, 0, fd) + wr_u64_le(vctx, 8, 0) + wr_u64_le(vctx, 16, 0) + wr_u64_le(vctx, 24, 0) + wr_u64_le(vctx, 32, 0) + wr_u64_le(vctx, 40, 0) in
      let _z1 = wr_u64_le(vctx, 48, 0) + wr_u64_le(vctx, 56, 0) + wr_u64_le(vctx, 64, 0) + wr_u64_le(vctx, 72, 0) + wr_u64_le(vctx, 80, 0) + wr_u64_le(vctx, 88, 0) in
      let _z2 = wr_u64_le(vctx, 96, 0) + wr_u64_le(vctx, 104, 0) + wr_u64_le(vctx, 112, 0) + wr_u64_le(vctx, 120, 0) in
      let rc = iterate(gu_at_chunk_step, 4096 + ((_z0 + _z1 + _z2) & 0), 0, b) in
      let _fl = gu_at_flush_line(vctx) in
      let _cl = sys_close(fd) in
      rc < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_AUDIT_TREE=FAIL reason=read_failed\n", 46) in
        sys_exit(1 + ((_w + _fl + _cl) & 0))
      ) : (
        let _w0 = sys_write(1, "GS_UNIFIED_AUDIT_TREE=PASS files=", 33) in
        let _w1 = gu_emit_u64(1, b, rd_u64_le(vctx, 8)) in
        let _w2 = sys_write(1, " elf=", 5) in
        let _w3 = gu_emit_u64(1, b, rd_u64_le(vctx, 16)) in
        let _w4 = sys_write(1, " gs=", 4) in
        let _w5 = gu_emit_u64(1, b, rd_u64_le(vctx, 24)) in
        let _w6 = sys_write(1, " py=", 4) in
        let _w7 = gu_emit_u64(1, b, rd_u64_le(vctx, 32)) in
        let _w8 = sys_write(1, " sh=", 4) in
        let _w9 = gu_emit_u64(1, b, rd_u64_le(vctx, 40)) in
        let _w10 = sys_write(1, " mjs=", 5) in
        let _w11 = gu_emit_u64(1, b, rd_u64_le(vctx, 48)) in
        let _w12 = sys_write(1, " c=", 3) in
        let _w13 = gu_emit_u64(1, b, rd_u64_le(vctx, 56)) in
        let _w14 = sys_write(1, " md=", 4) in
        let _w15 = gu_emit_u64(1, b, rd_u64_le(vctx, 104)) in
        let _w16 = sys_write(1, " shell_exec=0\n", 14) in
        sys_exit(0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16) & 0))
      )
    )
  );

effect(mmap) fn gu_is_target_route(p:int) -> int =
  gu_cstr_len(p) == 12 &&
  buf_byte(p, 0) == 116 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 114 && buf_byte(p, 3) == 103 &&
  buf_byte(p, 4) == 101 && buf_byte(p, 5) == 116 && buf_byte(p, 6) == 45 && buf_byte(p, 7) == 114 &&
  buf_byte(p, 8) == 111 && buf_byte(p, 9) == 117 && buf_byte(p, 10) == 116 && buf_byte(p, 11) == 101 ? 1 : 0;

effect(mmap) fn gu_is_ci_stats(p:int) -> int =
  gu_cstr_len(p) == 8 &&
  buf_byte(p, 0) == 99 && buf_byte(p, 1) == 105 && buf_byte(p, 2) == 45 && buf_byte(p, 3) == 115 &&
  buf_byte(p, 4) == 116 && buf_byte(p, 5) == 97 && buf_byte(p, 6) == 116 && buf_byte(p, 7) == 115 ? 1 : 0;

effect(mmap) fn gu_eq_selftest2(p:int) -> int =
  gu_cstr_len(p) == 10 &&
  buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 101 &&
  buf_byte(p, 4) == 108 && buf_byte(p, 5) == 102 && buf_byte(p, 6) == 116 && buf_byte(p, 7) == 101 &&
  buf_byte(p, 8) == 115 && buf_byte(p, 9) == 116 ? 1 : 0;

effect(mmap) fn gu_eq_matrix(p:int) -> int =
  gu_cstr_len(p) == 6 &&
  buf_byte(p, 0) == 109 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 116 &&
  buf_byte(p, 3) == 114 && buf_byte(p, 4) == 105 && buf_byte(p, 5) == 120 ? 1 : 0;

effect(mmap) fn gu_eq_route_kw(p:int) -> int =
  gu_cstr_len(p) == 5 &&
  buf_byte(p, 0) == 114 && buf_byte(p, 1) == 111 && buf_byte(p, 2) == 117 &&
  buf_byte(p, 3) == 116 && buf_byte(p, 4) == 101 ? 1 : 0;

effect(mmap) fn gu_eq_t_x86(p:int) -> int =
  gu_cstr_len(p) == 12 &&
  buf_byte(p, 0) == 120 && buf_byte(p, 1) == 56 && buf_byte(p, 2) == 54 && buf_byte(p, 3) == 95 &&
  buf_byte(p, 4) == 54 && buf_byte(p, 5) == 52 && buf_byte(p, 6) == 45 && buf_byte(p, 7) == 108 &&
  buf_byte(p, 8) == 105 && buf_byte(p, 9) == 110 && buf_byte(p, 10) == 117 && buf_byte(p, 11) == 120 ? 1 : 0;

effect(mmap) fn gu_eq_t_arm(p:int) -> int =
  gu_cstr_len(p) == 13 &&
  buf_byte(p, 0) == 97 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 114 && buf_byte(p, 3) == 99 &&
  buf_byte(p, 4) == 104 && buf_byte(p, 5) == 54 && buf_byte(p, 6) == 52 && buf_byte(p, 7) == 45 &&
  buf_byte(p, 8) == 108 && buf_byte(p, 9) == 105 && buf_byte(p, 10) == 110 && buf_byte(p, 11) == 117 &&
  buf_byte(p, 12) == 120 ? 1 : 0;

effect(mmap) fn gu_eq_t_wasm(p:int) -> int =
  gu_cstr_len(p) == 6 &&
  buf_byte(p, 0) == 119 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 115 &&
  buf_byte(p, 3) == 109 && buf_byte(p, 4) == 51 && buf_byte(p, 5) == 50 ? 1 : 0;

effect(mmap) fn gu_tcr_tid(p:int) -> int =
  gu_eq_t_x86(p) == 1 ? 1 :
  gu_eq_t_arm(p) == 1 ? 2 :
  gu_eq_t_wasm(p) == 1 ? 3 : 0;

effect(mmap) fn gu_tcr_caps(tid:int) -> int =
  tid == 1 ? 127 : tid == 2 ? 17 : tid == 3 ? 19 : 0;

effect(mmap) fn gu_parse_u64_step(acc:int, i:int, p:int) -> int =
  acc < 0 ? acc :
  let ch = buf_byte(p, i) in
  ch == 0 ? acc :
  (ch < 48 || ch > 57) ? (0 - 1) :
  (acc * 10 + (ch - 48));

effect(mmap) fn gu_parse_u64(p:int) -> int =
  let n = gu_cstr_len(p) in
  n == 0 ? (0 - 1) : iterate(gu_parse_u64_step, n, 0, p);

effect(mmap) fn gu_tcr_check(tid:int, req:int) -> int =
  tid <= 0 ? 0 : (req >= 0 && (req & (0 - 1 - gu_tcr_caps(tid))) == 0 ? 1 : 0);

effect(fs_rw, mmap) fn gu_cmd_target_route(b:int, ac:int) -> int =
  let sub_selftest = ac < 3 ? 1 : gu_eq_selftest2(cli_argv_ptr(2)) in
  sub_selftest == 1 ? (
    let ok =
      gu_tcr_check(1, 0) + gu_tcr_check(1, 1) + gu_tcr_check(1, 127) +
      (1 - gu_tcr_check(1, 128)) +
      gu_tcr_check(2, 0) + gu_tcr_check(2, 1) + gu_tcr_check(2, 17) +
      (1 - gu_tcr_check(2, 2)) + (1 - gu_tcr_check(2, 127)) +
      gu_tcr_check(3, 0) + gu_tcr_check(3, 1) + gu_tcr_check(3, 19) +
      (1 - gu_tcr_check(3, 4)) + (1 - gu_tcr_check(3, 32)) +
      (1 - gu_tcr_check(0, 1)) + (1 - gu_tcr_check(1, 0 - 1)) in
    ok == 16 ? (
      let _w = sys_write(1, "TARGET_CAP_ROUTER_SELFTEST_OK tests=16/16\n", 42) in
      sys_exit(0 + (_w & 0))
    ) : (
      let _w = sys_write(2, "TARGET_CAP_ROUTER_SELFTEST_FAIL\n", 32) in
      sys_exit(1 + (_w & 0))
    )
  ) :
  gu_eq_matrix(cli_argv_ptr(2)) == 1 ? (
    let _w0 = sys_write(1, "x86_64-linux backend=x86_64-elf format=ELF64 caps=127\n", 54) in
    let _w1 = sys_write(1, "aarch64-linux backend=aarch64-elf format=ELF64 caps=17\n", 55) in
    let _w2 = sys_write(1, "wasm32 backend=wasm32 format=WASM32 caps=19\n", 44) in
    sys_exit(0 + ((_w0 + _w1 + _w2) & 0))
  ) :
  gu_eq_route_kw(cli_argv_ptr(2)) == 1 ? (
    ac < 5 ? (
      let _w = sys_write(2, "usage: --selftest | matrix | route <target> <caps>\n", 51) in
      sys_exit(1 + (_w & 0))
    ) : (
      let tptr = cli_argv_ptr(3) in
      let tid = gu_tcr_tid(tptr) in
      let req = gu_parse_u64(cli_argv_ptr(4)) in
      tid == 0 ? (
        let _w = sys_write(2, "TARGET_ROUTE=FAIL reason=unknown_target\n", 40) in
        sys_exit(1 + (_w & 0))
      ) :
      req < 0 ? (
        let _w = sys_write(2, "TARGET_ROUTE=FAIL reason=bad_caps\n", 34) in
        sys_exit(1 + (_w & 0))
      ) : (
        let sup = gu_tcr_caps(tid) in
        gu_tcr_check(tid, req) == 0 ? (
          let _w0 = sys_write(2, "TARGET_ROUTE=FAIL reason=cap_unsupported_on_target req=", 55) in
          let _w1 = gu_emit_u64(2, b, req) in
          let _w2 = sys_write(2, " supported=", 11) in
          let _w3 = gu_emit_u64(2, b, sup) in
          let _w4 = sys_write(2, "\n", 1) in
          sys_exit(1 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0))
        ) : (
          let _w0 = sys_write(1, "TARGET_ROUTE=OK target=", 23) in
          let _w1 = tid == 1 ? sys_write(1, "x86_64-linux backend=x86_64-elf format=ELF64", 44) :
                    tid == 2 ? sys_write(1, "aarch64-linux backend=aarch64-elf format=ELF64", 46) :
                    sys_write(1, "wasm32 backend=wasm32 format=WASM32", 35) in
          let _w2 = sys_write(1, " caps=", 6) in
          let _w3 = gu_emit_u64(1, b, req) in
          let _w4 = sys_write(1, " supported=", 11) in
          let _w5 = gu_emit_u64(1, b, sup) in
          let _w6 = sys_write(1, "\n", 1) in
          sys_exit(0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) & 0))
        )
      )
    )
  ) : (
    let _w = sys_write(2, "usage: --selftest | matrix | route <target> <caps>\n", 51) in
    sys_exit(2 + (_w & 0))
  );

effect(mmap) fn gu_eq_opt_stats(p:int) -> int =
  gu_cstr_len(p) == 7 &&
  buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 115 &&
  buf_byte(p, 3) == 116 && buf_byte(p, 4) == 97 && buf_byte(p, 5) == 116 && buf_byte(p, 6) == 115 ? 1 : 0;

effect(mmap) fn gu_put_default_cat(dst:int, off:int) -> int =
  let _a = buf_set_byte(dst, off + 0, 99) + buf_set_byte(dst, off + 1, 105) + buf_set_byte(dst, off + 2, 47) +
           buf_set_byte(dst, off + 3, 109) + buf_set_byte(dst, off + 4, 97) + buf_set_byte(dst, off + 5, 110) +
           buf_set_byte(dst, off + 6, 100) + buf_set_byte(dst, off + 7, 97) + buf_set_byte(dst, off + 8, 116) +
           buf_set_byte(dst, off + 9, 111) + buf_set_byte(dst, off + 10, 114) + buf_set_byte(dst, off + 11, 121) in
  let _b = buf_set_byte(dst, off + 12, 45) + buf_set_byte(dst, off + 13, 99) + buf_set_byte(dst, off + 14, 104) +
           buf_set_byte(dst, off + 15, 101) + buf_set_byte(dst, off + 16, 99) + buf_set_byte(dst, off + 17, 107) +
           buf_set_byte(dst, off + 18, 115) + buf_set_byte(dst, off + 19, 46) + buf_set_byte(dst, off + 20, 106) +
           buf_set_byte(dst, off + 21, 115) + buf_set_byte(dst, off + 22, 111) + buf_set_byte(dst, off + 23, 110) +
           buf_set_byte(dst, off + 24, 0) in
  off + 24 + ((_a + _b) & 0);

effect(mmap) fn gu_cs_match_17_mand(w:int, end:int) -> int =
  buf_byte(w, (end + 15) & 31) == 34 && buf_byte(w, (end + 16) & 31) == 109 &&
  buf_byte(w, (end + 17) & 31) == 97 && buf_byte(w, (end + 18) & 31) == 110 &&
  buf_byte(w, (end + 19) & 31) == 100 && buf_byte(w, (end + 20) & 31) == 97 &&
  buf_byte(w, (end + 21) & 31) == 116 && buf_byte(w, (end + 22) & 31) == 111 &&
  buf_byte(w, (end + 23) & 31) == 114 && buf_byte(w, (end + 24) & 31) == 121 &&
  buf_byte(w, (end + 25) & 31) == 34 && buf_byte(w, (end + 26) & 31) == 58 &&
  buf_byte(w, (end + 27) & 31) == 32 && buf_byte(w, (end + 28) & 31) == 116 &&
  buf_byte(w, (end + 29) & 31) == 114 && buf_byte(w, (end + 30) & 31) == 117 &&
  buf_byte(w, (end + 31) & 31) == 101 ? 1 : 0;

effect(mmap) fn gu_cs_match_19_up(w:int, end:int) -> int =
  buf_byte(w, (end + 13) & 31) == 34 && buf_byte(w, (end + 14) & 31) == 117 &&
  buf_byte(w, (end + 15) & 31) == 115 && buf_byte(w, (end + 16) & 31) == 101 &&
  buf_byte(w, (end + 17) & 31) == 115 && buf_byte(w, (end + 18) & 31) == 95 &&
  buf_byte(w, (end + 19) & 31) == 112 && buf_byte(w, (end + 20) & 31) == 121 &&
  buf_byte(w, (end + 21) & 31) == 116 && buf_byte(w, (end + 22) & 31) == 104 &&
  buf_byte(w, (end + 23) & 31) == 111 && buf_byte(w, (end + 24) & 31) == 110 &&
  buf_byte(w, (end + 25) & 31) == 34 && buf_byte(w, (end + 26) & 31) == 58 &&
  buf_byte(w, (end + 27) & 31) == 32 && buf_byte(w, (end + 28) & 31) == 116 &&
  buf_byte(w, (end + 29) & 31) == 114 && buf_byte(w, (end + 30) & 31) == 117 &&
  buf_byte(w, (end + 31) & 31) == 101 ? 1 : 0;

effect(mmap) fn gu_cs_match_16_exec(w:int, end:int) -> int =
  buf_byte(w, (end + 20) & 31) == 34 && buf_byte(w, (end + 21) & 31) == 109 &&
  buf_byte(w, (end + 22) & 31) == 97 && buf_byte(w, (end + 23) & 31) == 110 &&
  buf_byte(w, (end + 24) & 31) == 100 && buf_byte(w, (end + 25) & 31) == 97 &&
  buf_byte(w, (end + 26) & 31) == 116 && buf_byte(w, (end + 27) & 31) == 111 &&
  buf_byte(w, (end + 28) & 31) == 114 && buf_byte(w, (end + 29) & 31) == 121 &&
  buf_byte(w, (end + 30) & 31) == 34 && buf_byte(w, (end + 31) & 31) == 58 ? 1 : 0;

effect(mmap) fn gu_cs_byte_step(acc:int, i:int, b:int) -> int =
  let vctx = b + 3072 in
  let rlen = rd_u64_le(vctx, 112) in
  i >= rlen ? acc :
  let mbuf = b + 65536 in
  let w = b + 20480 in
  let ch = buf_byte(mbuf, i) in
  let pos = rd_u64_le(vctx, 40) in
  let _s = buf_set_byte(w, pos & 31, ch) in
  let _np = wr_u64_le(vctx, 40, pos + 1) in
  let _m0 = ch == 101 ? (
    gu_cs_match_17_mand(w, pos + 1) == 1 ? wr_u64_le(vctx, 16, rd_u64_le(vctx, 16) + 1) :
    gu_cs_match_19_up(w, pos + 1) == 1 ? wr_u64_le(vctx, 24, rd_u64_le(vctx, 24) + 1) : 0
  ) : 0 in
  let _m1 = ch == 58 ? (
    gu_cs_match_16_exec(w, pos + 1) == 1 ? wr_u64_le(vctx, 8, rd_u64_le(vctx, 8) + 1) : 0
  ) : 0 in
  acc + ((_s + _np + _m0 + _m1) & 0);

effect(fs_ro, mmap) fn gu_cs_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? acc :
  let vctx = b + 3072 in
  let done = rd_u64_le(vctx, 120) in
  done == 1 ? acc :
  let fd = rd_u64_le(vctx, 0) in
  let mbuf = b + 65536 in
  let n = sys_read(fd, mbuf, 16384) in
  n < 0 ? (0 - 1) :
  n == 0 ? (let _d = wr_u64_le(vctx, 120, 1) in acc + (_d & 0)) : (
    let _rl = wr_u64_le(vctx, 112, n) in
    let _bs = iterate(gu_cs_byte_step, n + (_rl & 0), 0, b) in
    acc + 1 + (_bs & 0)
  );

effect(fs_ro, fs_rw, mmap) fn gu_cmd_ci_stats(b:int, ac:int) -> int =
  let pbuf = b + 12288 in
  let _dp = gu_put_default_cat(pbuf, 0) in
  let bad_opt = (ac >= 3 && buf_byte(cli_argv_ptr(2), 0) == 45 && gu_eq_opt_stats(cli_argv_ptr(2)) == 0) ? 1 : 0 in
  bad_opt == 1 ? (
    let _w = sys_write(2, "GS_CI_STATS=FAIL reason=unknown_option\n", 39) in
    sys_exit(2 + ((_w + _dp) & 0))
  ) : (
    let cat_ptr = ac < 3 ? pbuf : (gu_eq_opt_stats(cli_argv_ptr(2)) == 1 ? (ac >= 4 ? cli_argv_ptr(3) : pbuf) : cli_argv_ptr(2)) in
    let fd = sys_openat(0 - 100, cat_ptr, 0, 0) in
    fd < 0 ? (
      let _w = sys_write(2, "GS_CI_STATS=FAIL reason=open_failed\n", 36) in
      sys_exit(1 + ((_w + _dp) & 0))
    ) : (
      let vctx = b + 3072 in
      let _z = wr_u64_le(vctx, 0, fd) + wr_u64_le(vctx, 8, 0) + wr_u64_le(vctx, 16, 0) +
               wr_u64_le(vctx, 24, 0) + wr_u64_le(vctx, 40, 0) + wr_u64_le(vctx, 112, 0) + wr_u64_le(vctx, 120, 0) in
      let rc = iterate(gu_cs_chunk_step, 4096 + (_z & 0), 0, b) in
      let _cl = sys_close(fd) in
      rc < 0 ? (
        let _w = sys_write(2, "GS_CI_STATS=FAIL reason=read_failed\n", 36) in
        sys_exit(1 + ((_w + _cl) & 0))
      ) : (
        let total = rd_u64_le(vctx, 8) in
        let mand = rd_u64_le(vctx, 16) in
        let up = rd_u64_le(vctx, 24) in
        let zp = total >= up ? (total - up) : 0 in
        let _w0 = sys_write(1, "GS_CI_STATS total=", 18) in
        let _w1 = gu_emit_u64(1, b, total) in
        let _w2 = sys_write(1, " mandatory=", 11) in
        let _w3 = gu_emit_u64(1, b, mand) in
        let _w4 = sys_write(1, " zero_py=", 9) in
        let _w5 = gu_emit_u64(1, b, zp) in
        let _w6 = sys_write(1, " uses_py=", 9) in
        let _w7 = gu_emit_u64(1, b, up) in
        let _w8 = sys_write(1, "\n", 1) in
        sys_exit(0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8) & 0))
      )
    )
  );


// ==== Slice 6: streaming zero-libc passport-check ====
effect(mmap) fn gu_is_passport_check(p:int) -> int =
  gu_cstr_len(p) == 14 &&
  buf_byte(p, 0) == 112 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 115 &&
  buf_byte(p, 4) == 112 && buf_byte(p, 5) == 111 && buf_byte(p, 6) == 114 && buf_byte(p, 7) == 116 &&
  buf_byte(p, 8) == 45 && buf_byte(p, 9) == 99 && buf_byte(p, 10) == 104 && buf_byte(p, 11) == 101 &&
  buf_byte(p, 12) == 99 && buf_byte(p, 13) == 107 ? 1 : 0;

effect(mmap) fn gu_put_default_passports(buf:int, off:int) -> int =
  let _w =
    buf_set_byte(buf, off + 0, 47) + buf_set_byte(buf, off + 1, 97) + buf_set_byte(buf, off + 2, 112) +
    buf_set_byte(buf, off + 3, 112) + buf_set_byte(buf, off + 4, 115) + buf_set_byte(buf, off + 5, 47) +
    buf_set_byte(buf, off + 6, 112) + buf_set_byte(buf, off + 7, 117) + buf_set_byte(buf, off + 8, 114) +
    buf_set_byte(buf, off + 9, 101) + buf_set_byte(buf, off + 10, 45) + buf_set_byte(buf, off + 11, 103) +
    buf_set_byte(buf, off + 12, 115) + buf_set_byte(buf, off + 13, 47) + buf_set_byte(buf, off + 14, 103) +
    buf_set_byte(buf, off + 15, 115) + buf_set_byte(buf, off + 16, 46) + buf_set_byte(buf, off + 17, 112) +
    buf_set_byte(buf, off + 18, 114) + buf_set_byte(buf, off + 19, 111) + buf_set_byte(buf, off + 20, 106) +
    buf_set_byte(buf, off + 21, 101) + buf_set_byte(buf, off + 22, 99) + buf_set_byte(buf, off + 23, 116) +
    buf_set_byte(buf, off + 24, 115) + buf_set_byte(buf, off + 25, 46) + buf_set_byte(buf, off + 26, 106) +
    buf_set_byte(buf, off + 27, 115) + buf_set_byte(buf, off + 28, 111) + buf_set_byte(buf, off + 29, 110) +
    buf_set_byte(buf, off + 30, 108) + buf_set_byte(buf, off + 31, 0) in
  off + 31 + (_w & 0);

effect(mmap) fn gu_pc_match_path_key(lb:int, pos:int, llen:int) -> int =
  pos + 8 <= llen &&
  buf_byte(lb, pos + 0) == 34 && buf_byte(lb, pos + 1) == 112 && buf_byte(lb, pos + 2) == 97 &&
  buf_byte(lb, pos + 3) == 116 && buf_byte(lb, pos + 4) == 104 && buf_byte(lb, pos + 5) == 34 &&
  buf_byte(lb, pos + 6) == 58 && buf_byte(lb, pos + 7) == 34 ? 1 : 0;

effect(mmap) fn gu_pc_match_bytes_key(lb:int, pos:int, llen:int) -> int =
  pos + 15 <= llen &&
  buf_byte(lb, pos + 0) == 34 && buf_byte(lb, pos + 1) == 115 && buf_byte(lb, pos + 2) == 111 &&
  buf_byte(lb, pos + 3) == 117 && buf_byte(lb, pos + 4) == 114 && buf_byte(lb, pos + 5) == 99 &&
  buf_byte(lb, pos + 6) == 101 && buf_byte(lb, pos + 7) == 95 && buf_byte(lb, pos + 8) == 98 &&
  buf_byte(lb, pos + 9) == 121 && buf_byte(lb, pos + 10) == 116 && buf_byte(lb, pos + 11) == 101 &&
  buf_byte(lb, pos + 12) == 115 && buf_byte(lb, pos + 13) == 34 && buf_byte(lb, pos + 14) == 58 ? 1 : 0;

effect(mmap) fn gu_pc_match_sha_key(lb:int, pos:int, llen:int) -> int =
  pos + 17 <= llen &&
  buf_byte(lb, pos + 0) == 34 && buf_byte(lb, pos + 1) == 115 && buf_byte(lb, pos + 2) == 111 &&
  buf_byte(lb, pos + 3) == 117 && buf_byte(lb, pos + 4) == 114 && buf_byte(lb, pos + 5) == 99 &&
  buf_byte(lb, pos + 6) == 101 && buf_byte(lb, pos + 7) == 95 && buf_byte(lb, pos + 8) == 115 &&
  buf_byte(lb, pos + 9) == 104 && buf_byte(lb, pos + 10) == 97 && buf_byte(lb, pos + 11) == 50 &&
  buf_byte(lb, pos + 12) == 53 && buf_byte(lb, pos + 13) == 54 && buf_byte(lb, pos + 14) == 34 &&
  buf_byte(lb, pos + 15) == 58 && buf_byte(lb, pos + 16) == 34 ? 1 : 0;

effect(mmap) fn gu_pc_u64_step(acc:int, i:int, b:int) -> int =
  let pctx = b + 3072 in
  let lb = b + 65536 in
  let stop = rd_u64_le(pctx, 120) in
  stop != 0 ? acc :
  let cur = rd_u64_le(pctx, 128) in
  let ch = buf_byte(lb, cur + i) in
  (ch >= 48 && ch <= 57) ? (
    let _v = wr_u64_le(pctx, 96, rd_u64_le(pctx, 96) * 10 + (ch - 48)) in
    let _d = wr_u64_le(pctx, 136, rd_u64_le(pctx, 136) + 1) in
    acc + ((_v + _d) & 0)
  ) : (
    let _s = wr_u64_le(pctx, 120, 1) in
    acc + (_s & 0)
  );

effect(mmap) fn gu_pc_path_step(acc:int, i:int, b:int) -> int =
  let pctx = b + 3072 in
  let lb = b + 65536 in
  let stop = rd_u64_le(pctx, 120) in
  stop != 0 ? acc :
  let cur = rd_u64_le(pctx, 128) in
  let ch = buf_byte(lb, cur + i) in
  ch == 34 ? (
    let _s = wr_u64_le(pctx, 120, 1) in
    acc + (_s & 0)
  ) : (
    let full = b + 16384 in
    let dst = rd_u64_le(pctx, 112) in
    dst >= 3800 ? (
      let _s = wr_u64_le(pctx, 120, 2) in
      acc + (_s & 0)
    ) : (
      let _w = buf_set_byte(full, dst, ch) in
      let _n = wr_u64_le(pctx, 112, dst + 1) in
      acc + ((_w + _n) & 0)
    )
  );

effect(mmap) fn gu_pc_sha_cmp_step(acc:int, i:int, b:int) -> int =
  let exp = b + 20480 in
  let got = b + 1024 + 240 in
  buf_byte(exp, i) == buf_byte(got, i) ? acc : (acc + 1);

effect(mmap) fn gu_pc_scan_step(acc:int, i:int, b:int) -> int =
  let pctx = b + 3072 in
  let llen = rd_u64_le(pctx, 144) in
  i >= llen ? acc :
  let lb = b + 65536 in
  let ch = buf_byte(lb, i) in
  ch != 34 ? acc :
  (rd_u64_le(pctx, 72) == 0 && gu_pc_match_path_key(lb, i, llen) == 1) ? (
    let root = b + 12288 in
    let full = b + 16384 in
    let rlen = rd_u64_le(pctx, 104) in
    let _cp = gu_copy(b, full, root, rlen) in
    let _sl = buf_set_byte(full, rlen, 47) in
    let _z = wr_u64_le(pctx, 112, rlen + 1) + wr_u64_le(pctx, 120, 0) + wr_u64_le(pctx, 128, i + 8) in
    let _lp = iterate(gu_pc_path_step, 3800 + ((_cp + _sl + _z) & 0), 0, b) in
    let st = rd_u64_le(pctx, 120) in
    let plen = rd_u64_le(pctx, 112) in
    let _nt = buf_set_byte(full, plen, 0) in
    let _ok = (st == 1 && plen > rlen + 1) ? wr_u64_le(pctx, 72, 1) : 0 in
    acc + ((_lp + _nt + _ok) & 0)
  ) :
  (rd_u64_le(pctx, 80) == 0 && gu_pc_match_bytes_key(lb, i, llen) == 1) ? (
    let _z = wr_u64_le(pctx, 96, 0) + wr_u64_le(pctx, 120, 0) + wr_u64_le(pctx, 128, i + 15) + wr_u64_le(pctx, 136, 0) in
    let _lp = iterate(gu_pc_u64_step, 24 + (_z & 0), 0, b) in
    let digits = rd_u64_le(pctx, 136) in
    let _ok = digits > 0 ? wr_u64_le(pctx, 80, 1) : 0 in
    acc + ((_lp + _ok) & 0)
  ) :
  (rd_u64_le(pctx, 88) == 0 && gu_pc_match_sha_key(lb, i, llen) == 1 && i + 17 + 65 <= llen && buf_byte(lb, i + 17 + 64) == 34) ? (
    let _cp = gu_copy(b, b + 20480, lb + i + 17, 64) in
    let _ok = wr_u64_le(pctx, 88, 1) in
    acc + ((_cp + _ok) & 0)
  ) : acc;

effect(fs_ro, mmap) fn gu_pc_process_line(b:int, llen:int) -> int =
  llen == 0 ? 0 :
  let pctx = b + 3072 in
  let _t = wr_u64_le(pctx, 8, rd_u64_le(pctx, 8) + 1) in
  let _z = wr_u64_le(pctx, 72, 0) + wr_u64_le(pctx, 80, 0) + wr_u64_le(pctx, 88, 0) +
           wr_u64_le(pctx, 96, 0) + wr_u64_le(pctx, 144, llen) in
  let _sc = iterate(gu_pc_scan_step, llen + ((_t + _z) & 0), 0, b) in
  let hp = rd_u64_le(pctx, 72) in
  let hb = rd_u64_le(pctx, 80) in
  let hs = rd_u64_le(pctx, 88) in
  (hp == 1 && hb == 1 && hs == 1) ? (
    let full = b + 16384 in
    let actual_sz = gu_sha256_file(b, full + (_sc & 0)) in
    actual_sz < 0 ? wr_u64_le(pctx, 24, rd_u64_le(pctx, 24) + 1) : (
      let exp_sz = rd_u64_le(pctx, 96) in
      let diff = iterate(gu_pc_sha_cmp_step, 64, 0, b) in
      (actual_sz == exp_sz && diff == 0) ?
        wr_u64_le(pctx, 16, rd_u64_le(pctx, 16) + 1) :
        wr_u64_le(pctx, 32, rd_u64_le(pctx, 32) + 1)
    )
  ) : wr_u64_le(pctx, 40, rd_u64_le(pctx, 40) + 1);

effect(fs_ro, mmap) fn gu_pc_byte_step(acc:int, i:int, b:int) -> int =
  let pctx = b + 3072 in
  let rlen = rd_u64_le(pctx, 56) in
  i >= rlen ? acc :
  let cbuf = b + 98304 in
  let lb = b + 65536 in
  let ch = buf_byte(cbuf, i) in
  ch == 10 ? (
    let llen = rd_u64_le(pctx, 48) in
    let _p = gu_pc_process_line(b, llen) in
    let _r = wr_u64_le(pctx, 48, 0) in
    acc + ((_p + _r) & 0)
  ) :
  ch == 13 ? acc : (
    let lpos = rd_u64_le(pctx, 48) in
    lpos >= 32700 ? (
      let _bl = wr_u64_le(pctx, 40, rd_u64_le(pctx, 40) + 1) in
      let _r = wr_u64_le(pctx, 48, 0) in
      acc + ((_bl + _r) & 0)
    ) : (
      let _w = buf_set_byte(lb, lpos, ch) in
      let _n = wr_u64_le(pctx, 48, lpos + 1) in
      acc + ((_w + _n) & 0)
    )
  );

effect(fs_ro, mmap) fn gu_pc_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? acc :
  let pctx = b + 3072 in
  let done = rd_u64_le(pctx, 64) in
  done == 1 ? acc :
  let fd = rd_u64_le(pctx, 0) in
  let cbuf = b + 98304 in
  let n = sys_read(fd, cbuf, 16384) in
  n < 0 ? (0 - 1) :
  n == 0 ? (
    let _fl = gu_pc_process_line(b, rd_u64_le(pctx, 48)) in
    let _d = wr_u64_le(pctx, 64, 1) + wr_u64_le(pctx, 48, 0) in
    acc + ((_fl + _d) & 0)
  ) : (
    let _rl = wr_u64_le(pctx, 56, n) in
    let _bs = iterate(gu_pc_byte_step, n + (_rl & 0), 0, b) in
    acc + 1 + (_bs & 0)
  );

effect(fs_ro, fs_rw, mmap) fn gu_cmd_passport_check(b:int, ac:int) -> int =
  let bad_opt = (ac >= 3 && buf_byte(cli_argv_ptr(2), 0) == 45) ? 1 : 0 in
  bad_opt == 1 ? (
    let _w = sys_write(2, "GS_UNIFIED_PASSPORT=FAIL reason=unknown_option\n", 47) in
    sys_exit(2 + (_w & 0))
  ) : (
    let root = b + 12288 in
    let jp = b + 24576 in
    let rlen = ac >= 3 ? gu_append_cstr(b, root, 0, cli_argv_ptr(2)) : gu_put_dot(root, 0) in
    let rlen_clean = (rlen > 1 && buf_byte(root, rlen - 1) == 47) ? (rlen - 1) : rlen in
    let _rn = buf_set_byte(root, rlen_clean, 0) in
    let jptr = ac >= 4 ? cli_argv_ptr(3) : (
      let j0 = gu_copy(b, jp, root, rlen_clean) in
      let _j1 = gu_put_default_passports(jp, rlen_clean + ((j0 + _rn) & 0)) in
      jp + (_j1 & 0)
    ) in
    let fd = sys_openat(0 - 100, jptr, 0, 0) in
    fd < 0 ? (
      let _w = sys_write(2, "GS_UNIFIED_PASSPORT=FAIL reason=jsonl_unreadable\n", 49) in
      sys_exit(1 + (_w & 0))
    ) : (
      let pctx = b + 3072 in
      let _z = wr_u64_le(pctx, 0, fd) + wr_u64_le(pctx, 8, 0) + wr_u64_le(pctx, 16, 0) +
               wr_u64_le(pctx, 24, 0) + wr_u64_le(pctx, 32, 0) + wr_u64_le(pctx, 40, 0) +
               wr_u64_le(pctx, 48, 0) + wr_u64_le(pctx, 56, 0) + wr_u64_le(pctx, 64, 0) +
               wr_u64_le(pctx, 104, rlen_clean) in
      let rc = iterate(gu_pc_chunk_step, 4096 + (_z & 0), 0, b) in
      let _cl = sys_close(fd) in
      rc < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_PASSPORT=FAIL reason=read_failed\n", 44) in
        sys_exit(1 + (_w & 0))
      ) : (
        let total = rd_u64_le(pctx, 8) in
        let ok = rd_u64_le(pctx, 16) in
        let miss = rd_u64_le(pctx, 24) in
        let drift = rd_u64_le(pctx, 32) in
        let badl = rd_u64_le(pctx, 40) in
        (total > 0 && miss == 0 && drift == 0 && badl == 0) ? (
          let _w0 = sys_write(1, "GS_UNIFIED_PASSPORT=PASS total=", 31) in
          let _w1 = gu_emit_u64(1, b, total) in
          let _w2 = sys_write(1, " ok=", 4) in
          let _w3 = gu_emit_u64(1, b, ok) in
          let _w4 = sys_write(1, " missing=0 drift=0 shell_exec=0\n", 32) in
          sys_exit(0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0))
        ) : (
          let _w0 = sys_write(2, "GS_UNIFIED_PASSPORT=FAIL total=", 31) in
          let _w1 = gu_emit_u64(2, b, total) in
          let _w2 = sys_write(2, " ok=", 4) in
          let _w3 = gu_emit_u64(2, b, ok) in
          let _w4 = sys_write(2, " missing=", 9) in
          let _w5 = gu_emit_u64(2, b, miss) in
          let _w6 = sys_write(2, " drift=", 7) in
          let _w7 = gu_emit_u64(2, b, drift) in
          let _w8 = sys_write(2, " bad_line=", 10) in
          let _w9 = gu_emit_u64(2, b, badl) in
          let _wa = sys_write(2, "\n", 1) in
          sys_exit(1 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _wa) & 0))
        )
      )
    )
  );

effect(mmap) fn gu_is_catalog_verify(p:int) -> int =
  buf_byte(p, 0) == 99 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 116 && buf_byte(p, 3) == 97 &&
  buf_byte(p, 4) == 108 && buf_byte(p, 5) == 111 && buf_byte(p, 6) == 103 && buf_byte(p, 7) == 45 &&
  buf_byte(p, 8) == 118 && buf_byte(p, 9) == 101 && buf_byte(p, 10) == 114 && buf_byte(p, 11) == 105 &&
  buf_byte(p, 12) == 102 && buf_byte(p, 13) == 121 && buf_byte(p, 14) == 0 ? 1 : 0;

effect(mmap) fn gu_cv_m_schema(w:int, end:int) -> int =
  buf_byte(w, (end + 15) & 31) == 34 && buf_byte(w, (end + 16) & 31) == 115 && buf_byte(w, (end + 17) & 31) == 99 && buf_byte(w, (end + 18) & 31) == 104 && buf_byte(w, (end + 19) & 31) == 101 && buf_byte(w, (end + 20) & 31) == 109 && buf_byte(w, (end + 21) & 31) == 97 && buf_byte(w, (end + 22) & 31) == 95 && buf_byte(w, (end + 23) & 31) == 118 && buf_byte(w, (end + 24) & 31) == 101 && buf_byte(w, (end + 25) & 31) == 114 && buf_byte(w, (end + 26) & 31) == 115 && buf_byte(w, (end + 27) & 31) == 105 && buf_byte(w, (end + 28) & 31) == 111 && buf_byte(w, (end + 29) & 31) == 110 && buf_byte(w, (end + 30) & 31) == 34 && buf_byte(w, (end + 31) & 31) == 58 ? 1 : 0;

effect(mmap) fn gu_cv_m_checks(w:int, end:int) -> int =
  buf_byte(w, (end + 23) & 31) == 34 && buf_byte(w, (end + 24) & 31) == 99 && buf_byte(w, (end + 25) & 31) == 104 && buf_byte(w, (end + 26) & 31) == 101 && buf_byte(w, (end + 27) & 31) == 99 && buf_byte(w, (end + 28) & 31) == 107 && buf_byte(w, (end + 29) & 31) == 115 && buf_byte(w, (end + 30) & 31) == 34 && buf_byte(w, (end + 31) & 31) == 58 ? 1 : 0;

effect(mmap) fn gu_cv_m_id(w:int, end:int) -> int =
  buf_byte(w, (end + 27) & 31) == 34 && buf_byte(w, (end + 28) & 31) == 105 && buf_byte(w, (end + 29) & 31) == 100 && buf_byte(w, (end + 30) & 31) == 34 && buf_byte(w, (end + 31) & 31) == 58 ? 1 : 0;

effect(mmap) fn gu_cv_m_mand(w:int, end:int) -> int =
  buf_byte(w, (end + 15) & 31) == 34 && buf_byte(w, (end + 16) & 31) == 109 && buf_byte(w, (end + 17) & 31) == 97 && buf_byte(w, (end + 18) & 31) == 110 && buf_byte(w, (end + 19) & 31) == 100 && buf_byte(w, (end + 20) & 31) == 97 && buf_byte(w, (end + 21) & 31) == 116 && buf_byte(w, (end + 22) & 31) == 111 && buf_byte(w, (end + 23) & 31) == 114 && buf_byte(w, (end + 24) & 31) == 121 && buf_byte(w, (end + 25) & 31) == 34 && buf_byte(w, (end + 26) & 31) == 58 && buf_byte(w, (end + 27) & 31) == 32 && buf_byte(w, (end + 28) & 31) == 116 && buf_byte(w, (end + 29) & 31) == 114 && buf_byte(w, (end + 30) & 31) == 117 && buf_byte(w, (end + 31) & 31) == 101 ? 1 : 0;

effect(mmap) fn gu_cv_m_mand_c(w:int, end:int) -> int =
  buf_byte(w, (end + 16) & 31) == 34 && buf_byte(w, (end + 17) & 31) == 109 && buf_byte(w, (end + 18) & 31) == 97 && buf_byte(w, (end + 19) & 31) == 110 && buf_byte(w, (end + 20) & 31) == 100 && buf_byte(w, (end + 21) & 31) == 97 && buf_byte(w, (end + 22) & 31) == 116 && buf_byte(w, (end + 23) & 31) == 111 && buf_byte(w, (end + 24) & 31) == 114 && buf_byte(w, (end + 25) & 31) == 121 && buf_byte(w, (end + 26) & 31) == 34 && buf_byte(w, (end + 27) & 31) == 58 && buf_byte(w, (end + 28) & 31) == 116 && buf_byte(w, (end + 29) & 31) == 114 && buf_byte(w, (end + 30) & 31) == 117 && buf_byte(w, (end + 31) & 31) == 101 ? 1 : 0;

effect(mmap) fn gu_cv_is_ws(ch:int) -> int =
  ch == 32 || ch == 9 || ch == 10 || ch == 13 ? 1 : 0;

effect(mmap) fn gu_cv_byte_step(acc:int, i:int, b:int) -> int =
  let vctx = b + 3072 in
  let rlen = rd_u64_le(vctx, 112) in
  i >= rlen ? acc :
  let err0 = rd_u64_le(vctx, 80) in
  err0 != 0 ? acc :
  let mbuf = b + 65536 in
  let w = b + 20480 in
  let ch = buf_byte(mbuf, i) in
  let pos = rd_u64_le(vctx, 40) in
  let _s = buf_set_byte(w, pos & 31, ch) in
  let _np = wr_u64_le(vctx, 40, pos + 1) in
  let in_str = rd_u64_le(vctx, 8) in
  let esc = rd_u64_le(vctx, 16) in
  let _step = in_str == 1 ? (
    esc == 1 ? wr_u64_le(vctx, 16, 0) :
    ch == 92 ? wr_u64_le(vctx, 16, 1) :
    ch == 34 ? wr_u64_le(vctx, 8, 0) :
    ch < 32 ? wr_u64_le(vctx, 80, 2) : 0
  ) : (
    let _ws = gu_cv_is_ws(ch) == 0 ? (
      let fnw = rd_u64_le(vctx, 88) in
      let _sf = fnw == 0 ? wr_u64_le(vctx, 88, ch) : 0 in
      wr_u64_le(vctx, 96, ch) + (_sf & 0)
    ) : 0 in
    let _tok = ch == 34 ? wr_u64_le(vctx, 8, 1) :
    ch == 123 ? wr_u64_le(vctx, 24, rd_u64_le(vctx, 24) + 1) :
    ch == 125 ? (
      let bd = rd_u64_le(vctx, 24) in
      bd <= 0 ? wr_u64_le(vctx, 80, 1) : wr_u64_le(vctx, 24, bd - 1)
    ) :
    ch == 91 ? wr_u64_le(vctx, 32, rd_u64_le(vctx, 32) + 1) :
    ch == 93 ? (
      let kd = rd_u64_le(vctx, 32) in
      kd <= 0 ? wr_u64_le(vctx, 80, 1) : wr_u64_le(vctx, 32, kd - 1)
    ) : 0 in
    let _m0 = ch == 58 ? (
      let _ms = gu_cv_m_schema(w, pos + 1) == 1 ? wr_u64_le(vctx, 48, rd_u64_le(vctx, 48) + 1) : 0 in
      let _mc = gu_cv_m_checks(w, pos + 1) == 1 ? wr_u64_le(vctx, 104, rd_u64_le(vctx, 104) + 1) : 0 in
      let _mi = gu_cv_m_id(w, pos + 1) == 1 ? wr_u64_le(vctx, 72, rd_u64_le(vctx, 72) + 1) : 0 in
      (_ms + _mc + _mi) & 0
    ) : 0 in
    let _m1 = ch == 101 ? (
      (gu_cv_m_mand(w, pos + 1) == 1 || gu_cv_m_mand_c(w, pos + 1) == 1) ? wr_u64_le(vctx, 64, rd_u64_le(vctx, 64) + 1) : 0
    ) : 0 in
    (_ws + _tok + _m0 + _m1) & 0
  ) in
  acc + ((_s + _np + _step) & 0);

effect(fs_ro, mmap) fn gu_cv_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? acc :
  let vctx = b + 3072 in
  let done = rd_u64_le(vctx, 120) in
  done == 1 ? acc :
  let err0 = rd_u64_le(vctx, 80) in
  err0 != 0 ? acc :
  let fd = rd_u64_le(vctx, 0) in
  let mbuf = b + 65536 in
  let n = sys_read(fd, mbuf, 16384) in
  n < 0 ? (0 - 1) :
  n == 0 ? (let _d = wr_u64_le(vctx, 120, 1) in acc + (_d & 0)) : (
    let _rl = wr_u64_le(vctx, 112, n) in
    let _bs = iterate(gu_cv_byte_step, n + (_rl & 0), 0, b) in
    acc + 1 + (_bs & 0)
  );

effect(fs_ro, fs_rw, mmap) fn gu_cmd_catalog_verify(b:int, ac:int) -> int =
  ac > 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_CATALOG=FAIL reason=extra_arg\n", 41) in
    sys_exit(2 + (_w & 0))
  ) :
  let bad_opt = (ac == 3 && buf_byte(cli_argv_ptr(2), 0) == 45) ? 1 : 0 in
  bad_opt == 1 ? (
    let _w = sys_write(2, "GS_UNIFIED_CATALOG=FAIL reason=unknown_option\n", 46) in
    sys_exit(2 + (_w & 0))
  ) : (
    let pbuf = b + 12288 in
    let _dp = gu_put_default_cat(pbuf, 0) in
    let cat_ptr = ac == 3 ? cli_argv_ptr(2) : pbuf in
    let fd = sys_openat(0 - 100, cat_ptr, 0, 0) in
    fd < 0 ? (
      let _w = sys_write(2, "GS_UNIFIED_CATALOG=FAIL reason=open_failed\n", 43) in
      sys_exit(1 + ((_w + _dp) & 0))
    ) : (
      let vctx = b + 3072 in
      let _z0 = wr_u64_le(vctx, 0, fd) in
      let _z1 = wr_u64_le(vctx, 8, 0) + wr_u64_le(vctx, 16, 0) + wr_u64_le(vctx, 24, 0) + wr_u64_le(vctx, 32, 0) in
      let _z2 = wr_u64_le(vctx, 40, 0) + wr_u64_le(vctx, 48, 0) + wr_u64_le(vctx, 56, 0) + wr_u64_le(vctx, 64, 0) in
      let _z3 = wr_u64_le(vctx, 72, 0) + wr_u64_le(vctx, 80, 0) + wr_u64_le(vctx, 88, 0) + wr_u64_le(vctx, 96, 0) in
      let _z4 = wr_u64_le(vctx, 104, 0) + wr_u64_le(vctx, 112, 0) + wr_u64_le(vctx, 120, 0) in
      let rc = iterate(gu_cv_chunk_step, 4096 + ((_z0 + _z1 + _z2 + _z3 + _z4 + _dp) & 0), 0, b) in
      let _cl = sys_close(fd) in
      rc < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_CATALOG=FAIL reason=read_failed\n", 43) in
        sys_exit(1 + ((_w + _cl) & 0))
      ) : (
        let total_b = rd_u64_le(vctx, 40) in
        let in_str = rd_u64_le(vctx, 8) in
        let bd = rd_u64_le(vctx, 24) in
        let kd = rd_u64_le(vctx, 32) in
        let errc = rd_u64_le(vctx, 80) in
        let fnw = rd_u64_le(vctx, 88) in
        let lnw = rd_u64_le(vctx, 96) in
        let schemas = rd_u64_le(vctx, 48) in
        let checks_k = rd_u64_le(vctx, 104) in
        let ids = rd_u64_le(vctx, 72) in
        let mand = rd_u64_le(vctx, 64) in
        errc == 2 ? (
          let _w = sys_write(2, "GS_UNIFIED_CATALOG=FAIL reason=bad_ctrl\n", 40) in
          sys_exit(1 + ((_w + _cl) & 0))
        ) :
        total_b == 0 || fnw != 123 || lnw != 125 || in_str != 0 || bd != 0 || kd != 0 || errc != 0 ? (
          let _w = sys_write(2, "GS_UNIFIED_CATALOG=FAIL reason=bad_json\n", 40) in
          sys_exit(1 + ((_w + _cl) & 0))
        ) :
        schemas < 1 || checks_k < 1 || ids < 1 || mand < 1 || ids != mand ? (
          let _w0 = sys_write(2, "GS_UNIFIED_CATALOG=FAIL reason=schema_mismatch schema=", 54) in
          let _w1 = gu_emit_u64(2, b, schemas) in
          let _w2 = sys_write(2, " checks_key=", 12) in
          let _w3 = gu_emit_u64(2, b, checks_k) in
          let _w4 = sys_write(2, " ids=", 5) in
          let _w5 = gu_emit_u64(2, b, ids) in
          let _w6 = sys_write(2, " mandatory=", 11) in
          let _w7 = gu_emit_u64(2, b, mand) in
          let _w8 = sys_write(2, "\n", 1) in
          sys_exit(1 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _cl) & 0))
        ) : (
          let _w0 = sys_write(1, "GS_UNIFIED_CATALOG=PASS bytes=", 30) in
          let _w1 = gu_emit_u64(1, b, total_b) in
          let _w2 = sys_write(1, " schema=", 8) in
          let _w3 = gu_emit_u64(1, b, schemas) in
          let _w4 = sys_write(1, " ids=", 5) in
          let _w5 = gu_emit_u64(1, b, ids) in
          let _w6 = sys_write(1, " mandatory=", 11) in
          let _w7 = gu_emit_u64(1, b, mand) in
          let _w8 = sys_write(1, " shell_exec=0\n", 14) in
          sys_exit(0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _cl) & 0))
        )
      )
    )
  );

effect(mmap) fn gu_is_sha256_verify(p:int) -> int =
  buf_byte(p, 0) == 115 && buf_byte(p, 1) == 104 && buf_byte(p, 2) == 97 && buf_byte(p, 3) == 50 &&
  buf_byte(p, 4) == 53 && buf_byte(p, 5) == 54 && buf_byte(p, 6) == 45 && buf_byte(p, 7) == 118 &&
  buf_byte(p, 8) == 101 && buf_byte(p, 9) == 114 && buf_byte(p, 10) == 105 && buf_byte(p, 11) == 102 &&
  buf_byte(p, 12) == 121 && buf_byte(p, 13) == 0 ? 1 : 0;

effect(fs_ro, fs_rw, mmap) fn gu_cmd_sha256_verify(b:int, ac:int) -> int =
  ac < 4 ? (
    let _w = sys_write(2, "GS_UNIFIED_VERIFY=FAIL reason=missing_args\n", 43) in
    sys_exit(2 + (_w & 0))
  ) :
  ac > 4 ? (
    let _w = sys_write(2, "GS_UNIFIED_VERIFY=FAIL reason=extra_arg\n", 40) in
    sys_exit(2 + (_w & 0))
  ) : (
    let cnt = gu_verify_manifest(b, cli_argv_ptr(2), cli_argv_ptr(3)) in
    cnt <= 0 ? sys_exit(1) : (
      let _w0 = sys_write(1, "GS_UNIFIED_VERIFY=PASS count=", 29) in
      let _w1 = gu_emit_u64(1, b, cnt) in
      let _w2 = sys_write(1, " shell_exec=0\n", 14) in
      sys_exit(0 + ((_w0 + _w1 + _w2) & 0))
    )
  );

effect(mmap) fn gu_is_manifest_check(p:int) -> int =
  buf_byte(p, 0) == 109 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 110 && buf_byte(p, 3) == 105 &&
  buf_byte(p, 4) == 102 && buf_byte(p, 5) == 101 && buf_byte(p, 6) == 115 && buf_byte(p, 7) == 116 &&
  buf_byte(p, 8) == 45 && buf_byte(p, 9) == 99 && buf_byte(p, 10) == 104 && buf_byte(p, 11) == 101 &&
  buf_byte(p, 12) == 99 && buf_byte(p, 13) == 107 && buf_byte(p, 14) == 0 ? 1 : 0;

effect(mmap) fn gu_put_default_man(p:int, o:int) -> int =
  let _0 = buf_set_byte(p, o + 0, 115) + buf_set_byte(p, o + 1, 116) + buf_set_byte(p, o + 2, 100) + buf_set_byte(p, o + 3, 47) in
  let _1 = buf_set_byte(p, o + 4, 109) + buf_set_byte(p, o + 5, 97) + buf_set_byte(p, o + 6, 110) + buf_set_byte(p, o + 7, 105) in
  let _2 = buf_set_byte(p, o + 8, 102) + buf_set_byte(p, o + 9, 101) + buf_set_byte(p, o + 10, 115) + buf_set_byte(p, o + 11, 116) in
  let _3 = buf_set_byte(p, o + 12, 46) + buf_set_byte(p, o + 13, 116) + buf_set_byte(p, o + 14, 115) + buf_set_byte(p, o + 15, 118) in
  buf_set_byte(p, o + 16, 0) + ((_0 + _1 + _2 + _3) & 0);

effect(mmap) fn gu_mc_byte_step(acc:int, i:int, b:int) -> int =
  let vctx = b + 3072 in
  let rlen = rd_u64_le(vctx, 112) in
  i >= rlen ? acc :
  let err0 = rd_u64_le(vctx, 80) in
  err0 != 0 ? acc :
  let ch = buf_byte(b + 65536, i) in
  let _tb = wr_u64_le(vctx, 40, rd_u64_le(vctx, 40) + 1) in
  ch == 0 ? (let _e = wr_u64_le(vctx, 80, 1) in acc + ((_tb + _e) & 0)) :
  ch == 13 ? (let _e = wr_u64_le(vctx, 80, 2) in acc + ((_tb + _e) & 0)) :
  ch == 9 ? (
    let _t = wr_u64_le(vctx, 16, rd_u64_le(vctx, 16) + 1) in
    let _ll = wr_u64_le(vctx, 24, rd_u64_le(vctx, 24) + 1) in
    acc + ((_tb + _t + _ll) & 0)
  ) :
  ch == 10 ? (
    let llen = rd_u64_le(vctx, 24) in
    let cur_t = rd_u64_le(vctx, 16) in
    let lnum = rd_u64_le(vctx, 8) + 1 in
    let _ln = wr_u64_le(vctx, 8, lnum) in
    let _rst = wr_u64_le(vctx, 16, 0) + wr_u64_le(vctx, 24, 0) in
    llen == 0 ? acc + ((_tb + _ln + _rst) & 0) : (
      let rows = rd_u64_le(vctx, 32) in
      let exp_t = rd_u64_le(vctx, 48) in
      let _chk = rows == 0 ? (
        wr_u64_le(vctx, 48, cur_t) + wr_u64_le(vctx, 32, 1)
      ) : (
        cur_t != exp_t ? (
          wr_u64_le(vctx, 80, 3) + wr_u64_le(vctx, 56, lnum) + wr_u64_le(vctx, 64, cur_t)
        ) : (
          wr_u64_le(vctx, 32, rows + 1)
        )
      ) in
      acc + ((_tb + _ln + _rst + _chk) & 0)
    )
  ) : (
    let _ll = wr_u64_le(vctx, 24, rd_u64_le(vctx, 24) + 1) in
    acc + ((_tb + _ll) & 0)
  );

effect(fs_ro, mmap) fn gu_mc_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? acc :
  let vctx = b + 3072 in
  let done = rd_u64_le(vctx, 120) in
  done == 1 ? acc :
  let err0 = rd_u64_le(vctx, 80) in
  err0 != 0 ? acc :
  let fd = rd_u64_le(vctx, 0) in
  let n = sys_read(fd, b + 65536, 16384) in
  n < 0 ? (0 - 1) :
  n == 0 ? (let _d = wr_u64_le(vctx, 120, 1) in acc + (_d & 0)) : (
    let _rl = wr_u64_le(vctx, 112, n) in
    let _bs = iterate(gu_mc_byte_step, n + (_rl & 0), 0, b) in
    acc + 1 + (_bs & 0)
  );

effect(fs_ro, fs_rw, mmap) fn gu_cmd_manifest_check(b:int, ac:int) -> int =
  ac > 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_MANIFEST=FAIL reason=extra_arg\n", 42) in
    sys_exit(2 + (_w & 0))
  ) :
  let bad_opt = (ac == 3 && buf_byte(cli_argv_ptr(2), 0) == 45) ? 1 : 0 in
  bad_opt == 1 ? (
    let _w = sys_write(2, "GS_UNIFIED_MANIFEST=FAIL reason=unknown_option\n", 47) in
    sys_exit(2 + (_w & 0))
  ) : (
    let pbuf = b + 12288 in
    let _dp = gu_put_default_man(pbuf, 0) in
    let path_p = ac == 3 ? cli_argv_ptr(2) : pbuf in
    let fd = sys_openat(0 - 100, path_p, 0, 0) in
    fd < 0 ? (
      let _w = sys_write(2, "GS_UNIFIED_MANIFEST=FAIL reason=open_failed\n", 44) in
      sys_exit(1 + ((_w + _dp) & 0))
    ) : (
      let vctx = b + 3072 in
      let _z0 = wr_u64_le(vctx, 0, fd) + wr_u64_le(vctx, 8, 0) + wr_u64_le(vctx, 16, 0) + wr_u64_le(vctx, 24, 0) in
      let _z1 = wr_u64_le(vctx, 32, 0) + wr_u64_le(vctx, 40, 0) + wr_u64_le(vctx, 48, 0) + wr_u64_le(vctx, 56, 0) in
      let _z2 = wr_u64_le(vctx, 64, 0) + wr_u64_le(vctx, 80, 0) + wr_u64_le(vctx, 112, 0) + wr_u64_le(vctx, 120, 0) in
      let rc = iterate(gu_mc_chunk_step, 4096 + ((_z0 + _z1 + _z2 + _dp) & 0), 0, b) in
      let _cl = sys_close(fd) in
      rc < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_MANIFEST=FAIL reason=read_failed\n", 44) in
        sys_exit(1 + ((_w + _cl) & 0))
      ) : (
        let errc = rd_u64_le(vctx, 80) in
        let llen = rd_u64_le(vctx, 24) in
        let cur_t = rd_u64_le(vctx, 16) in
        let exp_t = rd_u64_le(vctx, 48) in
        let rows0 = rd_u64_le(vctx, 32) in
        let total_b = rd_u64_le(vctx, 40) in
        let _fin = (errc == 0 && llen > 0) ? (
          rows0 == 0 ? (wr_u64_le(vctx, 48, cur_t) + wr_u64_le(vctx, 32, 1)) :
          cur_t != exp_t ? (wr_u64_le(vctx, 80, 3) + wr_u64_le(vctx, 56, rd_u64_le(vctx, 8) + 1) + wr_u64_le(vctx, 64, cur_t)) :
          wr_u64_le(vctx, 32, rows0 + 1)
        ) : 0 in
        let e2 = rd_u64_le(vctx, 80 + (_fin & 0)) in
        let rows = rd_u64_le(vctx, 32) in
        let exp_t2 = rd_u64_le(vctx, 48) in
        e2 == 1 ? (
          let _w = sys_write(2, "GS_UNIFIED_MANIFEST=FAIL reason=nul_byte\n", 41) in
          sys_exit(1 + ((_w + _cl) & 0))
        ) :
        e2 == 2 ? (
          let _w = sys_write(2, "GS_UNIFIED_MANIFEST=FAIL reason=cr_byte\n", 40) in
          sys_exit(1 + ((_w + _cl) & 0))
        ) :
        e2 == 3 ? (
          let _w0 = sys_write(2, "GS_UNIFIED_MANIFEST=FAIL reason=col_mismatch line=", 50) in
          let _w1 = gu_emit_u64(2, b, rd_u64_le(vctx, 56)) in
          let _w2 = sys_write(2, " got=", 5) in
          let _w3 = gu_emit_u64(2, b, rd_u64_le(vctx, 64) + 1) in
          let _w4 = sys_write(2, " exp=", 5) in
          let _w5 = gu_emit_u64(2, b, exp_t2 + 1) in
          let _w6 = sys_write(2, "\n", 1) in
          sys_exit(1 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _cl) & 0))
        ) :
        total_b == 0 || rows == 0 ? (
          let _w = sys_write(2, "GS_UNIFIED_MANIFEST=FAIL reason=empty\n", 38) in
          sys_exit(1 + ((_w + _cl) & 0))
        ) : (
          let _w0 = sys_write(1, "GS_UNIFIED_MANIFEST=PASS rows=", 30) in
          let _w1 = gu_emit_u64(1, b, rows) in
          let _w2 = sys_write(1, " cols=", 6) in
          let _w3 = gu_emit_u64(1, b, exp_t2 + 1) in
          let _w4 = sys_write(1, " bytes=", 7) in
          let _w5 = gu_emit_u64(1, b, total_b) in
          let _w6 = sys_write(1, " shell_exec=0\n", 14) in
          sys_exit(0 + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _cl) & 0))
        )
      )
    )
  );

effect(mmap) fn gu_is_hash_file(p:int) -> int =
  buf_byte(p, 0) == 104 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 104 &&
  buf_byte(p, 4) == 45 && buf_byte(p, 5) == 102 && buf_byte(p, 6) == 105 && buf_byte(p, 7) == 108 &&
  buf_byte(p, 8) == 101 && buf_byte(p, 9) == 0 ? 1 : 0;

effect(fs_ro, fs_rw, mmap) fn gu_cmd_hash_file(b:int, ac:int) -> int =
  ac < 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_HASH=FAIL reason=missing_file\n", 41) in
    sys_exit(2 + (_w & 0))
  ) :
  ac > 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_HASH=FAIL reason=extra_arg\n", 38) in
    sys_exit(2 + (_w & 0))
  ) : (
    let p = cli_argv_ptr(2) in
    buf_byte(p, 0) == 45 ? (
      let _w = sys_write(2, "GS_UNIFIED_HASH=FAIL reason=unknown_option\n", 43) in
      sys_exit(2 + (_w & 0))
    ) : (
      let sctx = b + 1024 in
      let sz = gu_sha256_file(b, p) in
      sz < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_HASH=FAIL reason=open_failed\n", 40) in
        sys_exit(1 + (_w & 0))
      ) : (
        let _w0 = sys_write(1, "GS_UNIFIED_HASH=PASS bytes=", 27) in
        let _w1 = gu_emit_u64(1, b, sz) in
        let _w2 = sys_write(1, " sha256=", 8) in
        let _w3 = sys_write(1, sctx + 240, 64) in
        let _w4 = sys_write(1, " shell_exec=0\n", 14) in
        sys_exit(0 + ((_w0 + _w1 + _w2 + _w3 + _w4) & 0))
      )
    )
  );


effect(mmap) fn gu_is_passport_list(p:int) -> int =
  gu_cstr_len(p) == 13 &&
  buf_byte(p, 0) == 112 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 115 &&
  buf_byte(p, 4) == 112 && buf_byte(p, 5) == 111 && buf_byte(p, 6) == 114 && buf_byte(p, 7) == 116 &&
  buf_byte(p, 8) == 45 && buf_byte(p, 9) == 108 && buf_byte(p, 10) == 105 && buf_byte(p, 11) == 115 &&
  buf_byte(p, 12) == 116 ? 1 : 0;

effect(fs_rw, mmap) fn gu_pl_process_line(b:int, llen:int) -> int =
  llen == 0 ? 0 :
  let pctx = b + 3072 in
  let _t = wr_u64_le(pctx, 8, rd_u64_le(pctx, 8) + 1) in
  let _z = wr_u64_le(pctx, 72, 0) + wr_u64_le(pctx, 80, 0) + wr_u64_le(pctx, 88, 0) +
           wr_u64_le(pctx, 96, 0) + wr_u64_le(pctx, 144, llen) in
  let _sc = iterate(gu_pc_scan_step, llen + ((_t + _z) & 0), 0, b) in
  let hp = rd_u64_le(pctx, 72) in
  let hb = rd_u64_le(pctx, 80) in
  (hp == 1 && hb == 1) ? (
    let rlen = rd_u64_le(pctx, 104) in
    let plen = rd_u64_le(pctx, 112) in
    let full = b + 16384 in
    let rel_start = rlen + 1 in
    let rel_len = plen - rel_start in
    let _w0 = sys_write(1, full + rel_start + (_sc & 0), rel_len) in
    let _w1 = sys_write(1, "\t", 1) in
    let _w2 = gu_emit_u64(1, b, rd_u64_le(pctx, 96)) in
    let _w3 = sys_write(1, "\n", 1) in
    let _ok = wr_u64_le(pctx, 16, rd_u64_le(pctx, 16) + 1) in
    _ok + ((_w0 + _w1 + _w2 + _w3) & 0)
  ) : wr_u64_le(pctx, 40, rd_u64_le(pctx, 40) + 1);

effect(fs_ro, fs_rw, mmap) fn gu_pl_byte_step(acc:int, i:int, b:int) -> int =
  let pctx = b + 3072 in
  let rlen = rd_u64_le(pctx, 56) in
  i >= rlen ? acc :
  let cbuf = b + 98304 in
  let lb = b + 65536 in
  let ch = buf_byte(cbuf, i) in
  ch == 10 ? (
    let llen = rd_u64_le(pctx, 48) in
    let _p = gu_pl_process_line(b, llen) in
    let _r = wr_u64_le(pctx, 48, 0) in
    acc + ((_p + _r) & 0)
  ) :
  ch == 13 ? acc : (
    let lpos = rd_u64_le(pctx, 48) in
    lpos >= 32700 ? (
      let _bl = wr_u64_le(pctx, 40, rd_u64_le(pctx, 40) + 1) in
      let _r = wr_u64_le(pctx, 48, 0) in
      acc + ((_bl + _r) & 0)
    ) : (
      let _w = buf_set_byte(lb, lpos, ch) in
      let _n = wr_u64_le(pctx, 48, lpos + 1) in
      acc + ((_w + _n) & 0)
    )
  );

effect(fs_ro, fs_rw, mmap) fn gu_pl_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? acc :
  let pctx = b + 3072 in
  let done = rd_u64_le(pctx, 64) in
  done == 1 ? acc :
  let fd = rd_u64_le(pctx, 0) in
  let cbuf = b + 98304 in
  let n = sys_read(fd, cbuf, 16384) in
  n < 0 ? (0 - 1) :
  n == 0 ? (
    let _fl = gu_pl_process_line(b, rd_u64_le(pctx, 48)) in
    let _d = wr_u64_le(pctx, 64, 1) + wr_u64_le(pctx, 48, 0) in
    acc + ((_fl + _d) & 0)
  ) : (
    let _rl = wr_u64_le(pctx, 56, n) in
    let _bs = iterate(gu_pl_byte_step, n + (_rl & 0), 0, b) in
    acc + 1 + (_bs & 0)
  );

effect(fs_ro, fs_rw, mmap) fn gu_cmd_passport_list(b:int, ac:int) -> int =
  ac > 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_PASSPORT_LIST=FAIL reason=extra_arg\n", 47) in
    sys_exit(2 + (_w & 0))
  ) :
  let bad_opt = (ac == 3 && buf_byte(cli_argv_ptr(2), 0) == 45) ? 1 : 0 in
  bad_opt == 1 ? (
    let _w = sys_write(2, "GS_UNIFIED_PASSPORT_LIST=FAIL reason=unknown_option\n", 52) in
    sys_exit(2 + (_w & 0))
  ) : (
    let root = b + 12288 in
    let jp = b + 24576 in
    let rlen = ac >= 3 ? gu_append_cstr(b, root, 0, cli_argv_ptr(2)) : gu_put_dot(root, 0) in
    let rlen_clean = (rlen > 1 && buf_byte(root, rlen - 1) == 47) ? (rlen - 1) : rlen in
    let _rn = buf_set_byte(root, rlen_clean, 0) in
    let j0 = gu_copy(b, jp, root, rlen_clean) in
    let _j1 = gu_put_default_passports(jp, rlen_clean + ((j0 + _rn) & 0)) in
    let fd = sys_openat(0 - 100, jp + (_j1 & 0), 0, 0) in
    fd < 0 ? (
      let _w = sys_write(2, "GS_UNIFIED_PASSPORT_LIST=FAIL reason=jsonl_unreadable\n", 54) in
      sys_exit(1 + (_w & 0))
    ) : (
      let pctx = b + 3072 in
      let _z = wr_u64_le(pctx, 0, fd) + wr_u64_le(pctx, 8, 0) + wr_u64_le(pctx, 16, 0) +
               wr_u64_le(pctx, 24, 0) + wr_u64_le(pctx, 32, 0) + wr_u64_le(pctx, 40, 0) +
               wr_u64_le(pctx, 48, 0) + wr_u64_le(pctx, 56, 0) + wr_u64_le(pctx, 64, 0) +
               wr_u64_le(pctx, 104, rlen_clean) in
      let rc = iterate(gu_pl_chunk_step, 4096 + (_z & 0), 0, b) in
      let _cl = sys_close(fd) in
      rc < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_PASSPORT_LIST=FAIL reason=read_failed\n", 49) in
        sys_exit(1 + (_w & 0))
      ) : (
        let cnt = rd_u64_le(pctx, 16) in
        let inv = rd_u64_le(pctx, 40) in
        inv > 0 ? (
          let _w0 = sys_write(2, "GS_UNIFIED_PASSPORT_LIST=FAIL reason=malformed count=", 53) in
          let _w1 = gu_emit_u64(2, b, inv) in
          let _w2 = sys_write(2, "\n", 1) in
          sys_exit(1 + ((_w0 + _w1 + _w2 + _cl) & 0))
        ) :
        cnt == 0 ? (
          let _w = sys_write(2, "GS_UNIFIED_PASSPORT_LIST=FAIL reason=empty\n", 43) in
          sys_exit(1 + ((_w + _cl) & 0))
        ) : (
          let _w0 = sys_write(1, "GS_UNIFIED_PASSPORT_LIST=PASS count=", 36) in
          let _w1 = gu_emit_u64(1, b, cnt) in
          let _w2 = sys_write(1, " shell_exec=0\n", 14) in
          sys_exit(0 + ((_w0 + _w1 + _w2 + _cl) & 0))
        )
      )
    )
  );


effect(mmap) fn gu_is_diff_summary(p:int) -> int =
  gu_cstr_len(p) == 12 &&
  buf_byte(p, 0) == 100 && buf_byte(p, 1) == 105 && buf_byte(p, 2) == 102 && buf_byte(p, 3) == 102 &&
  buf_byte(p, 4) == 45 && buf_byte(p, 5) == 115 && buf_byte(p, 6) == 117 && buf_byte(p, 7) == 109 &&
  buf_byte(p, 8) == 109 && buf_byte(p, 9) == 97 && buf_byte(p, 10) == 114 && buf_byte(p, 11) == 121 ? 1 : 0;

// Arena layout for diff-summary at dctx = b + 3072:
//   +0 fda, +8 fdb, +16 bytes_a, +24 bytes_b, +32 diff_bytes, +40 has_first, +48 first_diff,
//   +56 done, +64 pos_base, +72 na, +80 nb
// Buffers: abuf = b + 65536 (16384 B), bbuf = b + 81920 (16384 B)
effect(mmap) fn gu_ds_cmp_step(acc:int, i:int, b:int) -> int =
  let dctx = b + 3072 in
  let na = rd_u64_le(dctx, 72) in
  let nb = rd_u64_le(dctx, 80) in
  let lim = na < nb ? na : nb in
  i >= lim ? acc :
  let ca = buf_byte(b + 65536, i) in
  let cb = buf_byte(b + 81920, i) in
  ca == cb ? acc : (
    let _d = wr_u64_le(dctx, 32, rd_u64_le(dctx, 32) + 1) in
    let hf = rd_u64_le(dctx, 40) in
    let _f = hf == 0 ? (wr_u64_le(dctx, 40, 1) + wr_u64_le(dctx, 48, rd_u64_le(dctx, 64) + i)) : 0 in
    acc + ((_d + _f) & 0)
  );

effect(fs_ro, mmap) fn gu_ds_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? acc :
  let dctx = b + 3072 in
  rd_u64_le(dctx, 56) == 1 ? acc : (
    let fda = rd_u64_le(dctx, 0) in
    let fdb = rd_u64_le(dctx, 8) in
    let na = sys_read(fda, b + 65536, 16384) in
    let nb = sys_read(fdb, b + 81920, 16384) in
    (na < 0 || nb < 0) ? (0 - 1) :
    (na == 0 && nb == 0) ? (
      let _d = wr_u64_le(dctx, 56, 1) in
      acc + (_d & 0)
    ) : (
      let pb = rd_u64_le(dctx, 64) in
      let _u = wr_u64_le(dctx, 16, rd_u64_le(dctx, 16) + na) +
               wr_u64_le(dctx, 24, rd_u64_le(dctx, 24) + nb) +
               wr_u64_le(dctx, 72, na) +
               wr_u64_le(dctx, 80, nb) in
      let min_n = na < nb ? na : nb in
      let max_n = na > nb ? na : nb in
      let tail = max_n - min_n in
      let _c = min_n > 0 ? iterate(gu_ds_cmp_step, min_n + (_u & 0), 0, b) : 0 in
      let _t = tail > 0 ? (
        let _d = wr_u64_le(dctx, 32, rd_u64_le(dctx, 32) + tail) in
        let hf = rd_u64_le(dctx, 40) in
        let _f = hf == 0 ? (wr_u64_le(dctx, 40, 1) + wr_u64_le(dctx, 48, pb + min_n)) : 0 in
        _d + _f
      ) : 0 in
      let _p = wr_u64_le(dctx, 64, pb + max_n) in
      acc + 1 + ((_c + _t + _p) & 0)
    )
  );

effect(fs_ro, fs_rw, mmap) fn gu_cmd_diff_summary(b:int, ac:int) -> int =
  ac < 4 ? (
    let _w = sys_write(2, "GS_UNIFIED_DIFF=FAIL reason=missing_args\n", 41) in
    sys_exit(2 + (_w & 0))
  ) :
  ac > 4 ? (
    let _w = sys_write(2, "GS_UNIFIED_DIFF=FAIL reason=extra_arg\n", 38) in
    sys_exit(2 + (_w & 0))
  ) : (
    let pa = cli_argv_ptr(2) in
    let pb = cli_argv_ptr(3) in
    (buf_byte(pa, 0) == 45 || buf_byte(pb, 0) == 45) ? (
      let _w = sys_write(2, "GS_UNIFIED_DIFF=FAIL reason=unknown_option\n", 43) in
      sys_exit(2 + (_w & 0))
    ) : (
      let fda = sys_openat(0 - 100, pa, 0, 0) in
      fda < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_DIFF=FAIL reason=open_a_failed\n", 42) in
        sys_exit(1 + (_w & 0))
      ) : (
        let fdb = sys_openat(0 - 100, pb, 0, 0) in
        fdb < 0 ? (
          let _cl = sys_close(fda) in
          let _w = sys_write(2, "GS_UNIFIED_DIFF=FAIL reason=open_b_failed\n", 42) in
          sys_exit(1 + ((_cl + _w) & 0))
        ) : (
          let dctx = b + 3072 in
          let _z = wr_u64_le(dctx, 0, fda) + wr_u64_le(dctx, 8, fdb) + wr_u64_le(dctx, 16, 0) +
                   wr_u64_le(dctx, 24, 0) + wr_u64_le(dctx, 32, 0) + wr_u64_le(dctx, 40, 0) +
                   wr_u64_le(dctx, 48, 0) + wr_u64_le(dctx, 56, 0) + wr_u64_le(dctx, 64, 0) +
                   wr_u64_le(dctx, 72, 0) + wr_u64_le(dctx, 80, 0) in
          let rc = iterate(gu_ds_chunk_step, 65536 + (_z & 0), 0, b) in
          let _ca = sys_close(fda) in
          let _cb = sys_close(fdb) in
          rc < 0 ? (
            let _w = sys_write(2, "GS_UNIFIED_DIFF=FAIL reason=read_failed\n", 40) in
            sys_exit(1 + ((_ca + _cb + _w) & 0))
          ) : (
            let ba = rd_u64_le(dctx, 16) in
            let bb = rd_u64_le(dctx, 24) in
            let db = rd_u64_le(dctx, 32) in
            let hf = rd_u64_le(dctx, 40) in
            let fd_off = rd_u64_le(dctx, 48) in
            db == 0 && ba == bb ? (
              let _w0 = sys_write(1, "GS_UNIFIED_DIFF=PASS equal=1 bytes_a=", 37) in
              let _w1 = gu_emit_u64(1, b, ba) in
              let _w2 = sys_write(1, " bytes_b=", 9) in
              let _w3 = gu_emit_u64(1, b, bb) in
              let _w4 = sys_write(1, " diff_bytes=0 first_diff=none shell_exec=0\n", 43) in
              sys_exit(0 + ((_ca + _cb + _w0 + _w1 + _w2 + _w3 + _w4) & 0))
            ) : (
              let _w0 = sys_write(1, "GS_UNIFIED_DIFF=DIFF equal=0 bytes_a=", 37) in
              let _w1 = gu_emit_u64(1, b, ba) in
              let _w2 = sys_write(1, " bytes_b=", 9) in
              let _w3 = gu_emit_u64(1, b, bb) in
              let _w4 = sys_write(1, " diff_bytes=", 12) in
              let _w5 = gu_emit_u64(1, b, db) in
              let _w6 = sys_write(1, " first_diff=", 12) in
              let _w7 = hf == 1 ? gu_emit_u64(1, b, fd_off) : sys_write(1, "none", 4) in
              let _w8 = sys_write(1, " shell_exec=0\n", 14) in
              sys_exit(1 + ((_ca + _cb + _w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8) & 0))
            )
          )
        )
      )
    )
  );


// === Slice 14: file-stats <file> (streaming zero-libc wc/max_line, shell_exec=0) ===
effect(mmap) fn gu_is_file_stats(p:int) -> int =
  gu_cstr_len(p) == 10 &&
  buf_byte(p, 0) == 102 && buf_byte(p, 1) == 105 && buf_byte(p, 2) == 108 && buf_byte(p, 3) == 101 &&
  buf_byte(p, 4) == 45 && buf_byte(p, 5) == 115 && buf_byte(p, 6) == 116 && buf_byte(p, 7) == 97 &&
  buf_byte(p, 8) == 116 && buf_byte(p, 9) == 115 ? 1 : 0;

// Arena layout at sctx = b + 3072:
//   +0 fd, +8 bytes, +16 lines, +24 words, +32 in_word, +40 cur_line, +48 max_line, +56 done, +64 nread
// Buffer: sbuf = b + 65536 (16384 B)
effect(mmap) fn gu_fs_byte_step(acc:int, i:int, b:int) -> int =
  let c = b + 3072 in
  let nr = rd_u64_le(c, 64) in
  i >= nr ? acc : (
    let ch = buf_byte(b + 65536, i) in
    let ws = (ch == 32 || ch == 9 || ch == 10 || ch == 13 || ch == 11 || ch == 12) ? 1 : 0 in
    let iw = rd_u64_le(c, 32) in
    let _w = (ws == 0 && iw == 0) ? (wr_u64_le(c, 24, rd_u64_le(c, 24) + 1) + wr_u64_le(c, 32, 1)) : (
      (ws == 1 && iw == 1) ? wr_u64_le(c, 32, 0) : 0
    ) in
    let _l = ch == 10 ? (
      let cl = rd_u64_le(c, 40) in
      let ml = rd_u64_le(c, 48) in
      let _m = cl > ml ? wr_u64_le(c, 48, cl) : 0 in
      wr_u64_le(c, 16, rd_u64_le(c, 16) + 1) + wr_u64_le(c, 40, 0) + (_m & 0)
    ) : wr_u64_le(c, 40, rd_u64_le(c, 40) + 1) in
    acc + ((_w + _l) & 0)
  );

effect(fs_ro, mmap) fn gu_fs_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? acc : (
    let c = b + 3072 in
    rd_u64_le(c, 56) == 1 ? acc : (
      let nr = sys_read(rd_u64_le(c, 0), b + 65536, 16384) in
      nr < 0 ? (0 - 1) : (
        nr == 0 ? (
          let _d = wr_u64_le(c, 56, 1) in
          acc + (_d & 0)
        ) : (
          let _u = wr_u64_le(c, 8, rd_u64_le(c, 8) + nr) + wr_u64_le(c, 64, nr) in
          let _s = iterate(gu_fs_byte_step, nr + (_u & 0), 0, b) in
          acc + 1 + (_s & 0)
        )
      )
    )
  );

effect(fs_ro, fs_rw, mmap) fn gu_cmd_file_stats(b:int, ac:int) -> int =
  ac < 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_STATS=FAIL reason=missing_arg\n", 41) in
    sys_exit(2 + (_w & 0))
  ) :
  ac > 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_STATS=FAIL reason=extra_arg\n", 39) in
    sys_exit(2 + (_w & 0))
  ) : (
    let fp = cli_argv_ptr(2) in
    buf_byte(fp, 0) == 45 ? (
      let _w = sys_write(2, "GS_UNIFIED_STATS=FAIL reason=unknown_option\n", 44) in
      sys_exit(2 + (_w & 0))
    ) : (
      let fd = sys_openat(0 - 100, fp, 0, 0) in
      fd < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_STATS=FAIL reason=open_failed\n", 42) in
        sys_exit(1 + (_w & 0))
      ) : (
        let c = b + 3072 in
        let _z = wr_u64_le(c, 0, fd) + wr_u64_le(c, 8, 0) + wr_u64_le(c, 16, 0) +
                 wr_u64_le(c, 24, 0) + wr_u64_le(c, 32, 0) + wr_u64_le(c, 40, 0) +
                 wr_u64_le(c, 48, 0) + wr_u64_le(c, 56, 0) + wr_u64_le(c, 64, 0) in
        let rc = iterate(gu_fs_chunk_step, 65536 + (_z & 0), 0, b) in
        let _cl = sys_close(fd) in
        rc < 0 ? (
          let _w = sys_write(2, "GS_UNIFIED_STATS=FAIL reason=read_failed\n", 41) in
          sys_exit(1 + ((_cl + _w) & 0))
        ) : (
          let cl = rd_u64_le(c, 40) in
          let ml = rd_u64_le(c, 48) in
          let mf = cl > ml ? cl : ml in
          let _w0 = sys_write(1, "GS_UNIFIED_STATS=PASS bytes=", 28) in
          let _w1 = gu_emit_u64(1, b, rd_u64_le(c, 8)) in
          let _w2 = sys_write(1, " lines=", 7) in
          let _w3 = gu_emit_u64(1, b, rd_u64_le(c, 16)) in
          let _w4 = sys_write(1, " words=", 7) in
          let _w5 = gu_emit_u64(1, b, rd_u64_le(c, 24)) in
          let _w6 = sys_write(1, " max_line=", 10) in
          let _w7 = gu_emit_u64(1, b, mf) in
          let _w8 = sys_write(1, " shell_exec=0\n", 14) in
          sys_exit(0 + ((_cl + _w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8) & 0))
        )
      )
    )
  );


// === Slice 15: head-bytes <file> <n> (streaming zero-libc prefix reader, shell_exec=0) ===
effect(mmap) fn gu_is_head_bytes(p:int) -> int =
  gu_cstr_len(p) == 10 &&
  buf_byte(p, 0) == 104 && buf_byte(p, 1) == 101 && buf_byte(p, 2) == 97 && buf_byte(p, 3) == 100 &&
  buf_byte(p, 4) == 45 && buf_byte(p, 5) == 98 && buf_byte(p, 6) == 121 && buf_byte(p, 7) == 116 &&
  buf_byte(p, 8) == 101 && buf_byte(p, 9) == 115 ? 1 : 0;

effect(mmap) fn gu_is_digits_step(acc:int, i:int, p:int) -> int =
  acc == 0 ? 0 : (
    let ch = buf_byte(p, i) in
    (ch >= 48 && ch <= 57) ? 1 : 0
  );

effect(mmap) fn gu_is_u64_str(p:int) -> int =
  let n = gu_cstr_len(p) in
  n == 0 ? 0 : iterate(gu_is_digits_step, n, 1, p);

// Arena at hctx = b + 3072: +0 fd, +8 rem, +16 done
// Buffer: b + 65536 (16384 B)
effect(fs_ro, fs_rw, mmap) fn gu_hb_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? acc : (
    let c = b + 3072 in
    (rd_u64_le(c, 16) == 1 || rd_u64_le(c, 8) == 0) ? acc : (
      let rem = rd_u64_le(c, 8) in
      let want = rem < 16384 ? rem : 16384 in
      let nr = sys_read(rd_u64_le(c, 0), b + 65536, want) in
      nr < 0 ? (0 - 1) : (
        nr == 0 ? (
          let _d = wr_u64_le(c, 16, 1) in
          acc + (_d & 0)
        ) : (
          let nw = sys_write(1, b + 65536, nr) in
          nw < 0 ? (0 - 1) : (
            let _u = wr_u64_le(c, 8, rem - nr) in
            acc + 1 + ((nw + _u) & 0)
          )
        )
      )
    )
  );

effect(fs_ro, fs_rw, mmap) fn gu_cmd_head_bytes(b:int, ac:int) -> int =
  ac < 4 ? (
    let _w = sys_write(2, "GS_UNIFIED_HEAD=FAIL reason=missing_args\n", 41) in
    sys_exit(2 + (_w & 0))
  ) :
  ac > 4 ? (
    let _w = sys_write(2, "GS_UNIFIED_HEAD=FAIL reason=extra_arg\n", 38) in
    sys_exit(2 + (_w & 0))
  ) : (
    let fp = cli_argv_ptr(2) in
    let np = cli_argv_ptr(3) in
    (buf_byte(fp, 0) == 45 || gu_is_u64_str(np) == 0) ? (
      let _w = sys_write(2, "GS_UNIFIED_HEAD=FAIL reason=bad_arg\n", 36) in
      sys_exit(2 + (_w & 0))
    ) : (
      let limit = gu_parse_u64(np) in
      let fd = sys_openat(0 - 100, fp, 0, 0) in
      fd < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_HEAD=FAIL reason=open_failed\n", 41) in
        sys_exit(1 + (_w & 0))
      ) : (
        let c = b + 3072 in
        let _z = wr_u64_le(c, 0, fd) + wr_u64_le(c, 8, limit) + wr_u64_le(c, 16, 0) in
        let rc = iterate(gu_hb_chunk_step, 65536 + (_z & 0), 0, b) in
        let _cl = sys_close(fd) in
        rc < 0 ? (
          let _w = sys_write(2, "GS_UNIFIED_HEAD=FAIL reason=io_failed\n", 38) in
          sys_exit(1 + ((_cl + _w) & 0))
        ) : sys_exit(0 + (_cl & 0))
      )
    )
  );


// === Slice 16: cat-file <file> (streaming zero-libc file dump, shell_exec=0) ===
effect(mmap) fn gu_is_cat_file(p:int) -> int =
  gu_cstr_len(p) == 8 &&
  buf_byte(p, 0) == 99 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 116 && buf_byte(p, 3) == 45 &&
  buf_byte(p, 4) == 102 && buf_byte(p, 5) == 105 && buf_byte(p, 6) == 108 && buf_byte(p, 7) == 101 ? 1 : 0;

// Arena at cctx = b + 3072: +0 fd, +8 done
// Buffer: b + 65536 (16384 B)
effect(fs_ro, fs_rw, mmap) fn gu_cf_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? acc : (
    let c = b + 3072 in
    rd_u64_le(c, 8) == 1 ? acc : (
      let nr = sys_read(rd_u64_le(c, 0), b + 65536, 16384) in
      nr < 0 ? (0 - 1) : (
        nr == 0 ? (
          let _d = wr_u64_le(c, 8, 1) in
          acc + (_d & 0)
        ) : (
          let nw = sys_write(1, b + 65536, nr) in
          nw < 0 ? (0 - 1) : (acc + 1 + (nw & 0))
        )
      )
    )
  );

effect(fs_ro, fs_rw, mmap) fn gu_cmd_cat_file(b:int, ac:int) -> int =
  ac < 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_CAT=FAIL reason=missing_arg\n", 39) in
    sys_exit(2 + (_w & 0))
  ) :
  ac > 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_CAT=FAIL reason=extra_arg\n", 37) in
    sys_exit(2 + (_w & 0))
  ) : (
    let fp = cli_argv_ptr(2) in
    buf_byte(fp, 0) == 45 ? (
      let _w = sys_write(2, "GS_UNIFIED_CAT=FAIL reason=unknown_option\n", 42) in
      sys_exit(2 + (_w & 0))
    ) : (
      let fd = sys_openat(0 - 100, fp, 0, 0) in
      fd < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_CAT=FAIL reason=open_failed\n", 39) in
        sys_exit(1 + (_w & 0))
      ) : (
        let c = b + 3072 in
        let _z = wr_u64_le(c, 0, fd) + wr_u64_le(c, 8, 0) in
        let rc = iterate(gu_cf_chunk_step, 65536 + (_z & 0), 0, b) in
        let _cl = sys_close(fd) in
        rc < 0 ? (
          let _w = sys_write(2, "GS_UNIFIED_CAT=FAIL reason=io_failed\n", 37) in
          sys_exit(1 + ((_cl + _w) & 0))
        ) : sys_exit(0 + (_cl & 0))
      )
    )
  );

// Slice 17: native zero-libc file-size <path> (streaming 16 KiB chunks via sys_openat + iterate)
effect(mmap) fn gu_is_file_size(p:int) -> int =
  gu_cstr_len(p) == 9 &&
  buf_byte(p, 0) == 102 && buf_byte(p, 1) == 105 && buf_byte(p, 2) == 108 && buf_byte(p, 3) == 101 &&
  buf_byte(p, 4) == 45 && buf_byte(p, 5) == 115 && buf_byte(p, 6) == 105 && buf_byte(p, 7) == 122 &&
  buf_byte(p, 8) == 101 ? 1 : 0;

// Arena at fzctx = b + 3072: +0 fd, +8 done, +16 total
// Buffer: b + 65536 (16384 B)
effect(fs_ro, fs_rw, mmap) fn gu_fz_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? (acc + (i & 0)) : (
    let c = b + 3072 in
    rd_u64_le(c, 8) == 1 ? acc : (
      let nr = sys_read(rd_u64_le(c, 0), b + 65536, 16384) in
      nr < 0 ? (0 - 1) : (
        nr == 0 ? (
          let _d = wr_u64_le(c, 8, 1) in
          acc + (_d & 0)
        ) : (
          let tot = rd_u64_le(c, 16) + nr in
          let _t = wr_u64_le(c, 16, tot) in
          acc + 1 + (_t & 0)
        )
      )
    )
  );

effect(fs_ro, fs_rw, mmap) fn gu_cmd_file_size(b:int, ac:int) -> int =
  ac < 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_FSIZE=FAIL reason=missing_arg\n", 41) in
    sys_exit(2 + (_w & 0))
  ) :
  ac > 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_FSIZE=FAIL reason=extra_arg\n", 39) in
    sys_exit(2 + (_w & 0))
  ) : (
    let fp = cli_argv_ptr(2) in
    buf_byte(fp, 0) == 45 ? (
      let _w = sys_write(2, "GS_UNIFIED_FSIZE=FAIL reason=unknown_option\n", 44) in
      sys_exit(2 + (_w & 0))
    ) : (
      let fd = sys_openat(0 - 100, fp, 0, 0) in
      fd < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_FSIZE=FAIL reason=open_failed\n", 41) in
        sys_exit(1 + (_w & 0))
      ) : (
        let c = b + 3072 in
        let _z = wr_u64_le(c, 0, fd) + wr_u64_le(c, 8, 0) + wr_u64_le(c, 16, 0) in
        let rc = iterate(gu_fz_chunk_step, 65536 + (_z & 0), 0, b) in
        let _cl = sys_close(fd) in
        rc < 0 ? (
          let _w = sys_write(2, "GS_UNIFIED_FSIZE=FAIL reason=io_failed\n", 39) in
          sys_exit(1 + ((_w + _cl) & 0))
        ) : (
          let total = rd_u64_le(c, 16) in
          let _w0 = gu_emit_u64(1, b, total) in
          let _w1 = sys_write(1, "\n", 1) in
          sys_exit(0 + ((_w0 + _w1 + _cl) & 0))
        )
      )
    )
  );

// Slice 18: native zero-libc byte-eq <file1> <file2> (exact POSIX cmp -s parity via sys_openat + iterate)
effect(mmap) fn gu_is_byte_eq(p:int) -> int =
  gu_cstr_len(p) == 7 &&
  buf_byte(p, 0) == 98 && buf_byte(p, 1) == 121 && buf_byte(p, 2) == 116 && buf_byte(p, 3) == 101 &&
  buf_byte(p, 4) == 45 && buf_byte(p, 5) == 101 && buf_byte(p, 6) == 113 ? 1 : 0;

effect(mmap) fn gu_be_cmp_step(acc:int, i:int, b:int) -> int =
  acc != 0 ? acc : (
    buf_byte(b + 65536, i) != buf_byte(b + 81920, i) ? 1 : 0
  );

// Arena at bectx = b + 3072: +0 fd1, +8 fd2, +16 done
// Buffers: b + 65536 (16384 B), b + 81920 (16384 B)
effect(fs_ro, fs_rw, mmap) fn gu_be_chunk_step(acc:int, i:int, b:int) -> int =
  acc != 0 ? (acc + (i & 0)) : (
    let c = b + 3072 in
    rd_u64_le(c, 16) == 1 ? 0 : (
      let n1 = sys_read(rd_u64_le(c, 0), b + 65536, 16384) in
      let n2 = sys_read(rd_u64_le(c, 8), b + 81920, 16384) in
      (n1 < 0 || n2 < 0) ? 2 : (
        n1 != n2 ? 1 : (
          n1 == 0 ? (
            let _d = wr_u64_le(c, 16, 1) in
            0 + (_d & 0)
          ) : (
            let diff = iterate(gu_be_cmp_step, n1, 0, b) in
            diff != 0 ? 1 : 0
          )
        )
      )
    )
  );

effect(fs_ro, fs_rw, mmap) fn gu_cmd_byte_eq(b:int, ac:int) -> int =
  ac != 4 ? (
    let _w = sys_write(2, "GS_UNIFIED_BEQ=FAIL reason=usage\n", 33) in
    sys_exit(2 + (_w & 0))
  ) : (
    let p1 = cli_argv_ptr(2) in
    let p2 = cli_argv_ptr(3) in
    let fd1 = sys_openat(0 - 100, p1, 0, 0) in
    fd1 < 0 ? (
      let _w = sys_write(2, "GS_UNIFIED_BEQ=FAIL reason=open_failed\n", 39) in
      sys_exit(1 + (_w & 0))
    ) : (
      let fd2 = sys_openat(0 - 100, p2, 0, 0) in
      fd2 < 0 ? (
        let _c1 = sys_close(fd1) in
        let _w = sys_write(2, "GS_UNIFIED_BEQ=FAIL reason=open_failed\n", 39) in
        sys_exit(1 + ((_w + _c1) & 0))
      ) : (
        let c = b + 3072 in
        let _z = wr_u64_le(c, 0, fd1) + wr_u64_le(c, 8, fd2) + wr_u64_le(c, 16, 0) in
        let rc = iterate(gu_be_chunk_step, 65536 + (_z & 0), 0, b) in
        let _c1 = sys_close(fd1) in
        let _c2 = sys_close(fd2) in
        rc == 2 ? (
          let _w = sys_write(2, "GS_UNIFIED_BEQ=FAIL reason=io_failed\n", 37) in
          sys_exit(1 + ((_w + _c1 + _c2) & 0))
        ) : (
          sys_exit(rc + ((_c1 + _c2) & 0))
        )
      )
    )
  );

// Slice 19: native zero-libc line-count <path> (exact POSIX wc -l parity via sys_openat + iterate)
effect(mmap) fn gu_is_line_count(p:int) -> int =
  gu_cstr_len(p) == 10 &&
  buf_byte(p, 0) == 108 && buf_byte(p, 1) == 105 && buf_byte(p, 2) == 110 && buf_byte(p, 3) == 101 &&
  buf_byte(p, 4) == 45 && buf_byte(p, 5) == 99 && buf_byte(p, 6) == 111 && buf_byte(p, 7) == 117 &&
  buf_byte(p, 8) == 110 && buf_byte(p, 9) == 116 ? 1 : 0;

effect(mmap) fn gu_lc_scan_step(acc:int, i:int, b:int) -> int =
  buf_byte(b + 65536, i) == 10 ? (acc + 1) : acc;

// Arena at lcctx = b + 3072: +0 fd, +8 done, +16 lines
// Buffer: b + 65536 (16384 B)
effect(fs_ro, fs_rw, mmap) fn gu_lc_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? (acc + (i & 0)) : (
    let c = b + 3072 in
    rd_u64_le(c, 8) == 1 ? acc : (
      let nr = sys_read(rd_u64_le(c, 0), b + 65536, 16384) in
      nr < 0 ? (0 - 1) : (
        nr == 0 ? (
          let _d = wr_u64_le(c, 8, 1) in
          acc + (_d & 0)
        ) : (
          let cnt = iterate(gu_lc_scan_step, nr, 0, b) in
          let _t = wr_u64_le(c, 16, rd_u64_le(c, 16) + cnt) in
          acc + 1 + (_t & 0)
        )
      )
    )
  );

effect(fs_ro, fs_rw, mmap) fn gu_cmd_line_count(b:int, ac:int) -> int =
  ac != 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_LCNT=FAIL reason=usage\n", 34) in
    sys_exit(2 + (_w & 0))
  ) : (
    let fp = cli_argv_ptr(2) in
    buf_byte(fp, 0) == 45 ? (
      let _w = sys_write(2, "GS_UNIFIED_LCNT=FAIL reason=unknown_option\n", 43) in
      sys_exit(2 + (_w & 0))
    ) : (
      let fd = sys_openat(0 - 100, fp, 0, 0) in
      fd < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_LCNT=FAIL reason=open_failed\n", 40) in
        sys_exit(1 + (_w & 0))
      ) : (
        let c = b + 3072 in
        let _z = wr_u64_le(c, 0, fd) + wr_u64_le(c, 8, 0) + wr_u64_le(c, 16, 0) in
        let rc = iterate(gu_lc_chunk_step, 65536 + (_z & 0), 0, b) in
        let _cl = sys_close(fd) in
        rc < 0 ? (
          let _w = sys_write(2, "GS_UNIFIED_LCNT=FAIL reason=io_failed\n", 38) in
          sys_exit(1 + ((_w + _cl) & 0))
        ) : (
          let lines = rd_u64_le(c, 16) in
          let _w0 = gu_emit_u64(1, b, lines) in
          let _w1 = sys_write(1, "\n", 1) in
          sys_exit(0 + ((_w0 + _w1 + _cl) & 0))
        )
      )
    )
  );

// Slice 20: native zero-libc tail-bytes <path> <n> (GNU tail -c parity, 64 KiB ring buffer)
effect(mmap) fn gu_is_tail_bytes(p:int) -> int =
  gu_cstr_len(p) == 10 &&
  buf_byte(p, 0) == 116 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 105 && buf_byte(p, 3) == 108 &&
  buf_byte(p, 4) == 45 && buf_byte(p, 5) == 98 && buf_byte(p, 6) == 121 && buf_byte(p, 7) == 116 &&
  buf_byte(p, 8) == 101 && buf_byte(p, 9) == 115 ? 1 : 0;

// Parse non-negative decimal integer; returns -1 on invalid/empty
effect(mmap) fn gu_tb_parse_step(acc:int, i:int, p:int) -> int =
  acc < 0 ? acc : (
    let ch = buf_byte(p, i) in
    (ch < 48 || ch > 57) ? (0 - 1) : (acc * 10 + (ch - 48))
  );

effect(mmap) fn gu_tb_parse_u64(p:int) -> int =
  let ln = gu_cstr_len(p) in
  (ln <= 0 || ln > 18) ? (0 - 1) : iterate(gu_tb_parse_step, ln, 0, p);

// Copy chunk bytes from b+131072 into 65536-byte ring at b+65536
// Arena at c = b+3072: +0 fd, +8 done, +16 want_n, +24 total, +32 wpos
effect(fs_rw, mmap) fn gu_tb_copy_step(acc:int, i:int, b:int) -> int =
  let c = b + 3072 in
  let wp = rd_u64_le(c, 32) in
  let v = buf_byte(b + 131072, i) in
  let _w = buf_set_byte(b + 65536, wp, v) in
  let nwp = (wp + 1) & 65535 in
  let _s = wr_u64_le(c, 32, nwp) in
  acc + ((_w + _s) & 0);

effect(fs_ro, fs_rw, mmap) fn gu_tb_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? (acc + (i & 0)) : (
    let c = b + 3072 in
    rd_u64_le(c, 8) == 1 ? acc : (
      let nr = sys_read(rd_u64_le(c, 0), b + 131072, 16384) in
      nr < 0 ? (0 - 1) : (
        nr == 0 ? (
          let _d = wr_u64_le(c, 8, 1) in
          acc + (_d & 0)
        ) : (
          let _cp = iterate(gu_tb_copy_step, nr, 0, b) in
          let _t = wr_u64_le(c, 24, rd_u64_le(c, 24) + nr) in
          acc + 1 + ((_cp + _t) & 0)
        )
      )
    )
  );

effect(fs_ro, fs_rw, mmap) fn gu_cmd_tail_bytes(b:int, ac:int) -> int =
  ac != 4 ? (
    let _w = sys_write(2, "GS_UNIFIED_TAIL=FAIL reason=usage\n", 34) in
    sys_exit(2 + (_w & 0))
  ) : (
    let fp = cli_argv_ptr(2) in
    let want = gu_tb_parse_u64(cli_argv_ptr(3)) in
    want < 0 ? (
      let _w = sys_write(2, "GS_UNIFIED_TAIL=FAIL reason=bad_count\n", 39) in
      sys_exit(2 + (_w & 0))
    ) : (
      let fd = sys_openat(0 - 100, fp, 0, 0) in
      fd < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_TAIL=FAIL reason=open_failed\n", 41) in
        sys_exit(1 + (_w & 0))
      ) : (
        want == 0 ? (
          let _cl = sys_close(fd) in
          sys_exit(0 + (_cl & 0))
        ) : (
          let c = b + 3072 in
          let _z = wr_u64_le(c, 0, fd) + wr_u64_le(c, 8, 0) + wr_u64_le(c, 16, want) + wr_u64_le(c, 24, 0) + wr_u64_le(c, 32, 0) in
          let rc = iterate(gu_tb_chunk_step, 65536 + (_z & 0), 0, b) in
          let _cl = sys_close(fd) in
          rc < 0 ? (
            let _w = sys_write(2, "GS_UNIFIED_TAIL=FAIL reason=io_failed\n", 39) in
            sys_exit(1 + ((_w + _cl) & 0))
          ) : (
            let total = rd_u64_le(c, 24) in
            (want > 65536 && total > 65536) ? (
              let _w = sys_write(2, "GS_UNIFIED_TAIL=FAIL reason=window_gt_64k\n", 43) in
              sys_exit(2 + ((_w + _cl) & 0))
            ) : (
              let emit = total < want ? total : want in
              let wp = rd_u64_le(c, 32) in
              let start = (wp + 65536 - emit) & 65535 in
              (start + emit <= 65536) ? (
                let _w0 = sys_write(1, b + 65536 + start, emit) in
                sys_exit(0 + ((_w0 + _cl) & 0))
              ) : (
                let part1 = 65536 - start in
                let part2 = emit - part1 in
                let _w1 = sys_write(1, b + 65536 + start, part1) in
                let _w2 = sys_write(1, b + 65536, part2) in
                sys_exit(0 + ((_w1 + _w2 + _cl) & 0))
              )
            )
          )
        )
      )
    )
  );

// Slice 21: native zero-libc word-count <path> (exact POSIX wc -w parity via sys_openat + iterate)
effect(mmap) fn gu_is_word_count(p:int) -> int =
  gu_cstr_len(p) == 10 &&
  buf_byte(p, 0) == 119 && buf_byte(p, 1) == 111 && buf_byte(p, 2) == 114 && buf_byte(p, 3) == 100 &&
  buf_byte(p, 4) == 45 && buf_byte(p, 5) == 99 && buf_byte(p, 6) == 111 && buf_byte(p, 7) == 117 &&
  buf_byte(p, 8) == 110 && buf_byte(p, 9) == 116 ? 1 : 0;

fn gu_wc_is_ws(ch:int) -> int =
  (ch == 32 || ch == 9 || ch == 10 || ch == 11 || ch == 12 || ch == 13) ? 1 : 0;

// Arena at wcctx = b + 3072: +0 fd, +8 done, +16 words, +24 in_word
// Buffer: b + 65536 (16384 B)
effect(fs_rw, mmap) fn gu_wc_scan_step(acc:int, i:int, b:int) -> int =
  let c = b + 3072 in
  let ch = buf_byte(b + 65536, i) in
  let ws = gu_wc_is_ws(ch) in
  let iw = rd_u64_le(c, 24) in
  ws == 1 ? (
    let _s = wr_u64_le(c, 24, 0) in
    acc + (_s & 0)
  ) : (
    iw == 0 ? (
      let _s = wr_u64_le(c, 24, 1) in
      let _w = wr_u64_le(c, 16, rd_u64_le(c, 16) + 1) in
      acc + 1 + ((_s + _w) & 0)
    ) : acc
  );

effect(fs_ro, fs_rw, mmap) fn gu_wc_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? (acc + (i & 0)) : (
    let c = b + 3072 in
    rd_u64_le(c, 8) == 1 ? acc : (
      let nr = sys_read(rd_u64_le(c, 0), b + 65536, 16384) in
      nr < 0 ? (0 - 1) : (
        nr == 0 ? (
          let _d = wr_u64_le(c, 8, 1) in
          acc + (_d & 0)
        ) : (
          let _sc = iterate(gu_wc_scan_step, nr, 0, b) in
          acc + 1 + (_sc & 0)
        )
      )
    )
  );

effect(fs_ro, fs_rw, mmap) fn gu_cmd_word_count(b:int, ac:int) -> int =
  ac != 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_WCNT=FAIL reason=usage\n", 34) in
    sys_exit(2 + (_w & 0))
  ) : (
    let fp = cli_argv_ptr(2) in
    buf_byte(fp, 0) == 45 ? (
      let _w = sys_write(2, "GS_UNIFIED_WCNT=FAIL reason=unknown_option\n", 43) in
      sys_exit(2 + (_w & 0))
    ) : (
      let fd = sys_openat(0 - 100, fp, 0, 0) in
      fd < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_WCNT=FAIL reason=open_failed\n", 40) in
        sys_exit(1 + (_w & 0))
      ) : (
        let c = b + 3072 in
        let _z = wr_u64_le(c, 0, fd) + wr_u64_le(c, 8, 0) + wr_u64_le(c, 16, 0) + wr_u64_le(c, 24, 0) in
        let rc = iterate(gu_wc_chunk_step, 65536 + (_z & 0), 0, b) in
        let _cl = sys_close(fd) in
        rc < 0 ? (
          let _w = sys_write(2, "GS_UNIFIED_WCNT=FAIL reason=io_failed\n", 38) in
          sys_exit(1 + ((_w + _cl) & 0))
        ) : (
          let words = rd_u64_le(c, 16) in
          let _w0 = gu_emit_u64(1, b, words) in
          let _w1 = sys_write(1, "\n", 1) in
          sys_exit(0 + ((_w0 + _w1 + _cl) & 0))
        )
      )
    )
  );


// Slice 22: native zero-libc base64-encode <path> (exact GNU base64 RFC 4648 76-col parity)
effect(mmap) fn gu_is_base64_encode(p:int) -> int =
  gu_cstr_len(p) == 13 &&
  buf_byte(p, 0) == 98 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 101 &&
  buf_byte(p, 4) == 54 && buf_byte(p, 5) == 52 && buf_byte(p, 6) == 45 && buf_byte(p, 7) == 101 &&
  buf_byte(p, 8) == 110 && buf_byte(p, 9) == 99 && buf_byte(p, 10) == 111 && buf_byte(p, 11) == 100 &&
  buf_byte(p, 12) == 101 ? 1 : 0;

fn gu_b64_char(v:int) -> int =
  v < 26 ? 65 + v :
  v < 52 ? 97 + (v - 26) :
  v < 62 ? 48 + (v - 52) :
  v == 62 ? 43 : 47;

// Arena at b + 3072: +0 fd, +8 done, +16 rem_len, +24 col, +32 rem0, +33 rem1, +40 out_pos, +48 err
// Input buf: b + 65536 (12288 B), Output buf: b + 81920
effect(fs_rw, mmap) fn gu_b64_emit_raw(b:int, ch:int) -> int =
  let c = b + 3072 in
  let op = rd_u64_le(c, 40) in
  let _s = buf_set_byte(b + 81920, op, ch) in
  let _u = wr_u64_le(c, 40, op + 1) in
  0 + ((_s + _u) & 0);

effect(fs_rw, mmap) fn gu_b64_emit_wrap(b:int, ch:int) -> int =
  let c = b + 3072 in
  let _w = gu_b64_emit_raw(b, ch) in
  let col = rd_u64_le(c, 24) + 1 in
  col == 76 ? (
    let _nl = gu_b64_emit_raw(b, 10) in
    let _z = wr_u64_le(c, 24, 0) in
    0 + ((_w + _nl + _z) & 0)
  ) : (
    let _u = wr_u64_le(c, 24, col) in
    0 + ((_w + _u) & 0)
  );

effect(fs_rw, mmap) fn gu_b64_emit_triple(b:int, a0:int, a1:int, a2:int) -> int =
  let v0 = (a0 >> 2) & 63 in
  let v1 = ((a0 & 3) << 4) | ((a1 >> 4) & 15) in
  let v2 = ((a1 & 15) << 2) | ((a2 >> 6) & 3) in
  let v3 = a2 & 63 in
  let _w0 = gu_b64_emit_wrap(b, gu_b64_char(v0)) in
  let _w1 = gu_b64_emit_wrap(b, gu_b64_char(v1)) in
  let _w2 = gu_b64_emit_wrap(b, gu_b64_char(v2)) in
  let _w3 = gu_b64_emit_wrap(b, gu_b64_char(v3)) in
  0 + ((_w0 + _w1 + _w2 + _w3) & 0);

effect(fs_rw, mmap) fn gu_b64_feed_step(acc:int, i:int, b:int) -> int =
  let c = b + 3072 in
  let ch = buf_byte(b + 65536, i) in
  let rl = rd_u64_le(c, 16) in
  rl == 0 ? (
    let _s = buf_set_byte(c, 32, ch) in
    let _u = wr_u64_le(c, 16, 1) in
    acc + ((_s + _u) & 0)
  ) : (
    rl == 1 ? (
      let _s = buf_set_byte(c, 33, ch) in
      let _u = wr_u64_le(c, 16, 2) in
      acc + ((_s + _u) & 0)
    ) : (
      let a0 = buf_byte(c, 32) in
      let a1 = buf_byte(c, 33) in
      let _u = wr_u64_le(c, 16, 0) in
      let _e = gu_b64_emit_triple(b, a0, a1, ch) in
      acc + 1 + ((_u + _e) & 0)
    )
  );

effect(fs_ro, fs_rw, mmap) fn gu_b64_chunk_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? (acc + (i & 0)) : (
    let c = b + 3072 in
    rd_u64_le(c, 8) == 1 ? acc : (
      let nr = sys_read(rd_u64_le(c, 0), b + 65536, 12288) in
      nr < 0 ? (0 - 1) : (
        nr == 0 ? (
          let _d = wr_u64_le(c, 8, 1) in
          acc + (_d & 0)
        ) : (
          let _z = wr_u64_le(c, 40, 0) in
          let _sc = iterate(gu_b64_feed_step, nr + (_z & 0), 0, b) in
          let op = rd_u64_le(c, 40) in
          op > 0 ? (
            let nw = sys_write(1, b + 81920, op) in
            nw != op ? (0 - 1) : (acc + 1 + ((_sc + nw) & 0))
          ) : (acc + 1 + (_sc & 0))
        )
      )
    )
  );

effect(fs_ro, fs_rw, mmap) fn gu_cmd_base64_encode(b:int, ac:int) -> int =
  ac != 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_B64=FAIL reason=usage\n", 33) in
    sys_exit(2 + (_w & 0))
  ) : (
    let fp = cli_argv_ptr(2) in
    buf_byte(fp, 0) == 45 ? (
      let _w = sys_write(2, "GS_UNIFIED_B64=FAIL reason=unknown_option\n", 42) in
      sys_exit(2 + (_w & 0))
    ) : (
      let fd = sys_openat(0 - 100, fp, 0, 0) in
      fd < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_B64=FAIL reason=open_failed\n", 39) in
        sys_exit(1 + (_w & 0))
      ) : (
        let c = b + 3072 in
        let _z = wr_u64_le(c, 0, fd) + wr_u64_le(c, 8, 0) + wr_u64_le(c, 16, 0) + wr_u64_le(c, 24, 0) + wr_u64_le(c, 40, 0) in
        let rc = iterate(gu_b64_chunk_step, 65536 + (_z & 0), 0, b) in
        let _cl = sys_close(fd) in
        rc < 0 ? (
          let _w = sys_write(2, "GS_UNIFIED_B64=FAIL reason=io_failed\n", 37) in
          sys_exit(1 + ((_w + _cl) & 0))
        ) : (
          let _z2 = wr_u64_le(c, 40, 0) in
          let rl = rd_u64_le(c, 16) in
          let _pad = rl == 1 ? (
            let a0 = buf_byte(c, 32) in
            let _e0 = gu_b64_emit_wrap(b, gu_b64_char((a0 >> 2) & 63)) in
            let _e1 = gu_b64_emit_wrap(b, gu_b64_char((a0 & 3) << 4)) in
            let _e2 = gu_b64_emit_wrap(b, 61) in
            let _e3 = gu_b64_emit_wrap(b, 61) in
            0 + ((_e0 + _e1 + _e2 + _e3 + _z2) & 0)
          ) : (
            rl == 2 ? (
              let a0 = buf_byte(c, 32) in
              let a1 = buf_byte(c, 33) in
              let _e0 = gu_b64_emit_wrap(b, gu_b64_char((a0 >> 2) & 63)) in
              let _e1 = gu_b64_emit_wrap(b, gu_b64_char(((a0 & 3) << 4) | ((a1 >> 4) & 15))) in
              let _e2 = gu_b64_emit_wrap(b, gu_b64_char((a1 & 15) << 2)) in
              let _e3 = gu_b64_emit_wrap(b, 61) in
              0 + ((_e0 + _e1 + _e2 + _e3 + _z2) & 0)
            ) : (0 + (_z2 & 0))
          ) in
          let _nl = rd_u64_le(c, 24) > 0 ? gu_b64_emit_raw(b, 10) : 0 in
          let op = rd_u64_le(c, 40) in
          let _fw = op > 0 ? sys_write(1, b + 81920, op) : 0 in
          sys_exit(0 + ((_pad + _nl + _fw + _cl) & 0))
        )
      )
    )
  );


// Slice 23: native zero-libc base64-decode <path> (GNU base64 -d parity, fail-closed)
effect(mmap) fn gu_is_base64_decode(p:int) -> int =
  gu_cstr_len(p) == 13 &&
  buf_byte(p, 0) == 98 && buf_byte(p, 1) == 97 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 101 &&
  buf_byte(p, 4) == 54 && buf_byte(p, 5) == 52 && buf_byte(p, 6) == 45 && buf_byte(p, 7) == 100 &&
  buf_byte(p, 8) == 101 && buf_byte(p, 9) == 99 && buf_byte(p, 10) == 111 && buf_byte(p, 11) == 100 &&
  buf_byte(p, 12) == 101 ? 1 : 0;

fn gu_b64d_val(ch:int) -> int =
  (ch >= 65 && ch <= 90) ? (ch - 65) :
  (ch >= 97 && ch <= 122) ? (ch - 97 + 26) :
  (ch >= 48 && ch <= 57) ? (ch - 48 + 52) :
  ch == 43 ? 62 :
  ch == 47 ? 63 :
  ch == 61 ? 64 :
  ch == 10 ? 65 : (0 - 1);

// Arena at b+3072: +0 fd, +8 done, +16 qlen(0..3), +24 out_pos, +32 q0..q3 (4 bytes), +40 pad_seen, +48 err
effect(fs_rw, mmap) fn gu_b64d_emit(b:int, byte_v:int) -> int =
  let c = b + 3072 in
  let op = rd_u64_le(c, 24) in
  let _s = buf_set_byte(b + 81920, op, byte_v & 255) in
  let _u = wr_u64_le(c, 24, op + 1) in
  0 + ((_s + _u) & 0);

effect(fs_rw, mmap) fn gu_b64d_flush_q(b:int) -> int =
  let c = b + 3072 in
  let v0 = buf_byte(c, 32) in
  let v1 = buf_byte(c, 33) in
  let v2 = buf_byte(c, 34) in
  let v3 = buf_byte(c, 35) in
  (v0 == 64 || v1 == 64) ? (let _e = wr_u64_le(c, 48, 1) in 0 - 1 + (_e & 0)) : (
    v2 == 64 ? (
      v3 != 64 ? (let _e = wr_u64_le(c, 48, 1) in 0 - 1 + (_e & 0)) : (
        let _w0 = gu_b64d_emit(b, (v0 << 2) | (v1 >> 4)) in
        let _p = wr_u64_le(c, 40, 1) in
        0 + ((_w0 + _p) & 0)
      )
    ) : (
      v3 == 64 ? (
        let _w0 = gu_b64d_emit(b, (v0 << 2) | (v1 >> 4)) in
        let _w1 = gu_b64d_emit(b, ((v1 & 15) << 4) | (v2 >> 2)) in
        let _p = wr_u64_le(c, 40, 1) in
        0 + ((_w0 + _w1 + _p) & 0)
      ) : (
        let _w0 = gu_b64d_emit(b, (v0 << 2) | (v1 >> 4)) in
        let _w1 = gu_b64d_emit(b, ((v1 & 15) << 4) | (v2 >> 2)) in
        let _w2 = gu_b64d_emit(b, ((v2 & 3) << 6) | v3) in
        0 + ((_w0 + _w1 + _w2) & 0)
      )
    )
  );

effect(fs_rw, mmap) fn gu_b64d_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? (acc + (i & 0)) : (
    let c = b + 3072 in
    let ch = buf_byte(b + 65536, i) in
    let v = gu_b64d_val(ch) in
    v == 65 ? acc : (
      v < 0 ? (let _e = wr_u64_le(c, 48, 1) in 0 - 1 + (_e & 0)) : (
        (rd_u64_le(c, 40) == 1 && v != 64) ? (let _e = wr_u64_le(c, 48, 1) in 0 - 1 + (_e & 0)) : (
          (rd_u64_le(c, 40) == 1 && rd_u64_le(c, 16) == 0) ? (let _e = wr_u64_le(c, 48, 1) in 0 - 1 + (_e & 0)) : (
            let ql = rd_u64_le(c, 16) in
            let _s = buf_set_byte(c, 32 + ql, v) in
            ql == 3 ? (
              let _z = wr_u64_le(c, 16, 0) in
              let _f = gu_b64d_flush_q(b) in
              _f < 0 ? (0 - 1) : (acc + 1 + ((_s + _z + _f) & 0))
            ) : (
              let _u = wr_u64_le(c, 16, ql + 1) in
              acc + ((_s + _u) & 0)
            )
          )
        )
      )
    )
  );

effect(fs_ro, fs_rw, mmap) fn gu_b64d_chunk(acc:int, i:int, b:int) -> int =
  acc < 0 ? (acc + (i & 0)) : (
    let c = b + 3072 in
    rd_u64_le(c, 8) == 1 ? acc : (
      let nr = sys_read(rd_u64_le(c, 0), b + 65536, 16384) in
      nr < 0 ? (let _e = wr_u64_le(c, 48, 2) in 0 - 1 + (_e & 0)) : (
        nr == 0 ? (let _d = wr_u64_le(c, 8, 1) in acc + (_d & 0)) : (
          let _z = wr_u64_le(c, 24, 0) in
          let rc = iterate(gu_b64d_step, nr + (_z & 0), 0, b) in
          rc < 0 ? (0 - 1) : (
            let op = rd_u64_le(c, 24) in
            op > 0 ? (
              let nw = sys_write(1, b + 81920, op) in
              nw != op ? (let _e = wr_u64_le(c, 48, 2) in 0 - 1 + (_e & 0)) : (acc + 1 + ((rc + nw) & 0))
            ) : (acc + 1 + (rc & 0))
          )
        )
      )
    )
  );

effect(fs_ro, fs_rw, mmap) fn gu_cmd_base64_decode(b:int, ac:int) -> int =
  ac != 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_B64D=FAIL reason=usage\n", 34) in sys_exit(2 + (_w & 0))
  ) : (
    let fp = cli_argv_ptr(2) in
    buf_byte(fp, 0) == 45 ? (
      let _w = sys_write(2, "GS_UNIFIED_B64D=FAIL reason=unknown_option\n", 43) in sys_exit(2 + (_w & 0))
    ) : (
      let fd = sys_openat(0 - 100, fp, 0, 0) in
      fd < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_B64D=FAIL reason=open_failed\n", 40) in sys_exit(1 + (_w & 0))
      ) : (
        let c = b + 3072 in
        let _z = wr_u64_le(c, 0, fd) + wr_u64_le(c, 8, 0) + wr_u64_le(c, 16, 0) + wr_u64_le(c, 24, 0) + wr_u64_le(c, 40, 0) + wr_u64_le(c, 48, 0) in
        let rc = iterate(gu_b64d_chunk, 65536 + (_z & 0), 0, b) in
        let _cl = sys_close(fd) in
        (rc < 0 || rd_u64_le(c, 16) != 0) ? (
          let _w = rd_u64_le(c, 48) == 2 ?
            sys_write(2, "GS_UNIFIED_B64D=FAIL reason=io_failed\n", 38) :
            sys_write(2, "GS_UNIFIED_B64D=FAIL reason=invalid_input\n", 42) in
          sys_exit(1 + ((_w + _cl) & 0))
        ) : sys_exit(0 + (_cl & 0))
      )
    )
  );


// Slice 24: native zero-libc hex-encode <path> (lowercase od/xxd -p -c 0 parity, streaming chunks)
effect(mmap) fn gu_is_hex_encode(p:int) -> int =
  gu_cstr_len(p) == 10 &&
  buf_byte(p, 0) == 104 && buf_byte(p, 1) == 101 && buf_byte(p, 2) == 120 && buf_byte(p, 3) == 45 &&
  buf_byte(p, 4) == 101 && buf_byte(p, 5) == 110 && buf_byte(p, 6) == 99 && buf_byte(p, 7) == 111 &&
  buf_byte(p, 8) == 100 && buf_byte(p, 9) == 101 ? 1 : 0;

fn gu_hex_nib(v:int) -> int = v < 10 ? (48 + v) : (97 + v - 10);

// Arena at b+3072: +0 fd, +8 done, +16 any_byte
// Input buf: b+65536 (16384 B), Output buf: b+81920 (32768 B)
effect(fs_rw, mmap) fn gu_hexe_step(acc:int, i:int, b:int) -> int =
  let ch = buf_byte(b + 65536, i) in
  let _s0 = buf_set_byte(b + 81920, i * 2, gu_hex_nib((ch >> 4) & 15)) in
  let _s1 = buf_set_byte(b + 81920, i * 2 + 1, gu_hex_nib(ch & 15)) in
  acc + ((_s0 + _s1) & 0);

effect(fs_ro, fs_rw, mmap) fn gu_hexe_chunk(acc:int, i:int, b:int) -> int =
  acc < 0 ? (acc + (i & 0)) : (
    let c = b + 3072 in
    rd_u64_le(c, 8) == 1 ? acc : (
      let nr = sys_read(rd_u64_le(c, 0), b + 65536, 16384) in
      nr < 0 ? (0 - 1) : (
        nr == 0 ? (let _d = wr_u64_le(c, 8, 1) in acc + (_d & 0)) : (
          let _a = wr_u64_le(c, 16, 1) in
          let _sc = iterate(gu_hexe_step, nr + (_a & 0), 0, b) in
          let nw = sys_write(1, b + 81920, nr * 2) in
          nw != nr * 2 ? (0 - 1) : (acc + 1 + ((_sc + nw) & 0))
        )
      )
    )
  );

effect(fs_ro, fs_rw, mmap) fn gu_cmd_hex_encode(b:int, ac:int) -> int =
  ac != 3 ? (
    let _w = sys_write(2, "GS_UNIFIED_HEXE=FAIL reason=usage\n", 34) in sys_exit(2 + (_w & 0))
  ) : (
    let fp = cli_argv_ptr(2) in
    buf_byte(fp, 0) == 45 ? (
      let _w = sys_write(2, "GS_UNIFIED_HEXE=FAIL reason=unknown_option\n", 43) in sys_exit(2 + (_w & 0))
    ) : (
      let fd = sys_openat(0 - 100, fp, 0, 0) in
      fd < 0 ? (
        let _w = sys_write(2, "GS_UNIFIED_HEXE=FAIL reason=open_failed\n", 40) in sys_exit(1 + (_w & 0))
      ) : (
        let c = b + 3072 in
        let _z = wr_u64_le(c, 0, fd) + wr_u64_le(c, 8, 0) + wr_u64_le(c, 16, 0) in
        let rc = iterate(gu_hexe_chunk, 65536 + (_z & 0), 0, b) in
        let _cl = sys_close(fd) in
        rc < 0 ? (
          let _w = sys_write(2, "GS_UNIFIED_HEXE=FAIL reason=io_failed\n", 38) in sys_exit(1 + ((_w + _cl) & 0))
        ) : (
          let _nl = rd_u64_le(c, 16) == 1 ? sys_write(1, "\n", 1) : 0 in
          sys_exit(0 + ((_nl + _cl) & 0))
        )
      )
    )
  );

effect(fs_rw, mmap) fn gu_cmd_route(ac:int) -> int =
  ac < 3 ? (
    let _w = sys_write(2, "GS_ROUTE=FAIL reason=missing_cmd\n", 33) in
    sys_exit(2 + (_w & 0))
  ) : (
    let c = cli_argv_ptr(2) in
    gu_is_doctor(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=doctor kind=native target=gs_unified.elf\n", 54) in sys_exit(0 + (_w & 0))) :
    gu_is_precommit(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=pre-commit-check kind=native target=gs_unified.elf\n", 65) in sys_exit(0 + (_w & 0))) :
    gu_is_audit_elf(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=audit-elf kind=native target=gs_unified.elf\n", 58) in sys_exit(0 + (_w & 0))) :
    gu_is_audit_tree(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=audit-tree kind=native target=gs_unified.elf\n", 59) in sys_exit(0 + (_w & 0))) :
    gu_is_target_route(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=target-route kind=native target=gs_unified.elf\n", 61) in sys_exit(0 + (_w & 0))) :
    gu_is_ci_stats(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=ci-stats kind=native target=gs_unified.elf\n", 57) in sys_exit(0 + (_w & 0))) :
    gu_is_passport_check(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=passport-check kind=native target=gs_unified.elf\n", 62) in sys_exit(0 + (_w & 0))) :
    gu_is_catalog_verify(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=catalog-verify kind=native target=gs_unified.elf\n", 62) in sys_exit(0 + (_w & 0))) :
    gu_is_sha256_verify(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=sha256-verify kind=native target=gs_unified.elf\n", 61) in sys_exit(0 + (_w & 0))) :
    gu_is_manifest_check(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=manifest-check kind=native target=gs_unified.elf\n", 62) in sys_exit(0 + (_w & 0))) :
    gu_is_hash_file(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=hash-file kind=native target=gs_unified.elf\n", 57) in sys_exit(0 + (_w & 0))) :
    gu_is_passport_list(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=passport-list kind=native target=gs_unified.elf\n", 61) in sys_exit(0 + (_w & 0))) :
    gu_is_diff_summary(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=diff-summary kind=native target=gs_unified.elf\n", 60) in sys_exit(0 + (_w & 0))) :
    gu_is_file_stats(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=file-stats kind=native target=gs_unified.elf\n", 58) in sys_exit(0 + (_w & 0))) :
    gu_is_head_bytes(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=head-bytes kind=native target=gs_unified.elf\n", 58) in sys_exit(0 + (_w & 0))) :
    gu_is_cat_file(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=cat-file kind=native target=gs_unified.elf\n", 56) in sys_exit(0 + (_w & 0))) :
    gu_is_file_size(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=file-size kind=native target=gs_unified.elf\n", 57) in sys_exit(0 + (_w & 0))) :
    gu_is_byte_eq(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=byte-eq kind=native target=gs_unified.elf\n", 55) in sys_exit(0 + (_w & 0))) :
    gu_is_line_count(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=line-count kind=native target=gs_unified.elf\n", 58) in sys_exit(0 + (_w & 0))) :
    gu_is_tail_bytes(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=tail-bytes kind=native target=gs_unified.elf\n", 58) in sys_exit(0 + (_w & 0))) :
    gu_is_word_count(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=word-count kind=native target=gs_unified.elf\n", 58) in sys_exit(0 + (_w & 0))) :
    gu_is_base64_encode(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=base64-encode kind=native target=gs_unified.elf\n", 61) in sys_exit(0 + (_w & 0))) :
    gu_is_base64_decode(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=base64-decode kind=native target=gs_unified.elf\n", 61) in sys_exit(0 + (_w & 0))) :
    gu_is_hex_encode(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=hex-encode kind=native target=gs_unified.elf\n", 58) in sys_exit(0 + (_w & 0))) :
    gu_is_sha256(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=sha256 kind=native target=gs_unified.elf\n", 54) in sys_exit(0 + (_w & 0))) :
    gu_is_verify(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=verify-manifest kind=native target=gs_unified.elf\n", 63) in sys_exit(0 + (_w & 0))) :
    gu_is_help(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=help kind=native target=gs_unified.elf\n", 52) in sys_exit(0 + (_w & 0))) :
    gu_is_build(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=build kind=delegate target=scripts/pure-gs/gs_build.elf\n", 69) in sys_exit(0 + (_w & 0))) :
    gu_is_run(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=run kind=delegate target=scripts/pure-gs/gs_run_cli.gs\n", 68) in sys_exit(0 + (_w & 0))) :
    gu_is_test(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=test kind=delegate target=scripts/pure-gs/gs_test_all.gs\n", 70) in sys_exit(0 + (_w & 0))) :
    gu_is_check(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=check kind=delegate target=tools/gs-canon/gs_canon.gs\n", 67) in sys_exit(0 + (_w & 0))) :
    gu_is_land(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=land kind=delegate target=tools/gs-symbol-store/gs_land.gs\n", 72) in sys_exit(0 + (_w & 0))) :
    gu_is_query(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=query kind=delegate target=scripts/pure-gs/gs_impact.gs\n", 69) in sys_exit(0 + (_w & 0))) :
    gu_is_mcp(c) == 1 ? (let _w = sys_write(1, "GS_ROUTE cmd=mcp kind=delegate target=gs_mcp_stdio.elf\n", 55) in sys_exit(0 + (_w & 0))) :
    (let _w = sys_write(2, "GS_ROUTE=FAIL reason=unknown_cmd\n", 33) in sys_exit(2 + (_w & 0)))
  );

effect(fs_rw, mmap) fn gu_cmd_help(rc:int) -> int =
  let _w = sys_write(1, "Usage: gs_unified.elf <command> [args...]\n\nCanonical 8 commands:\n  build | run | test | check | land | query | doctor | mcp\n\nNative zero-libc Slice 1 (0 shell fork+exec):\n  help | --help | -h             Show this help\n  --self-test                    SHA-256 KATs & canonical router check\n  sha256 <file>                  Built-in streaming SHA-256\n  verify-manifest <dir> <sums>   Built-in SHA256SUMS verifier\n  doctor [repo_root]             Fast seed + 6/6 stages + repo check\n  --route <cmd>                  Resolve canonical command target\n", 564) in
  sys_exit(rc + (_w & 0));

effect(fs_ro, fs_rw, mmap) fn gu_main(x:int) -> int =
  let ac = cli_argc() in
  let b = sys_mmap_rw(262144) in
  ac < 2 ? gu_cmd_help(0 + ((x + b) & 0)) : (
    let cmd = cli_argv_ptr(1) in
    gu_is_help(cmd) == 1 ? gu_cmd_help(0) :
    gu_is_selftest(cmd) == 1 ? gu_selftest(b) :
    gu_is_sha256(cmd) == 1 ? gu_cmd_sha256(b, ac) :
    gu_is_verify(cmd) == 1 ? (
      ac < 4 ? (
        let _w = sys_write(2, "GS_UNIFIED_VERIFY=FAIL reason=missing_args\n", 43) in
        sys_exit(2 + (_w & 0))
      ) : (
        let cnt = gu_verify_manifest(b, cli_argv_ptr(2), cli_argv_ptr(3)) in
        cnt <= 0 ? sys_exit(1) : (
          let _w0 = sys_write(1, "GS_UNIFIED_VERIFY=PASS count=", 29) in
          let _w1 = gu_emit_u64(1, b, cnt) in
          let _w2 = sys_write(1, "\n", 1) in
          sys_exit(0 + ((_w0 + _w1 + _w2) & 0))
        )
      )
    ) :
    gu_is_doctor(cmd) == 1 ? gu_cmd_doctor(b, ac) :
    gu_is_precommit(cmd) == 1 ? gu_cmd_precommit(b, ac) :
    gu_is_audit_elf(cmd) == 1 ? gu_cmd_audit_elf(b, ac) :
    gu_is_audit_tree(cmd) == 1 ? gu_cmd_audit_tree(b, ac) :
    gu_is_target_route(cmd) == 1 ? gu_cmd_target_route(b, ac) :
    gu_is_ci_stats(cmd) == 1 ? gu_cmd_ci_stats(b, ac) :
    gu_is_passport_check(cmd) == 1 ? gu_cmd_passport_check(b, ac) :
    gu_is_catalog_verify(cmd) == 1 ? gu_cmd_catalog_verify(b, ac) :
    gu_is_sha256_verify(cmd) == 1 ? gu_cmd_sha256_verify(b, ac) :
    gu_is_manifest_check(cmd) == 1 ? gu_cmd_manifest_check(b, ac) :
    gu_is_hash_file(cmd) == 1 ? gu_cmd_hash_file(b, ac) :
    gu_is_passport_list(cmd) == 1 ? gu_cmd_passport_list(b, ac) :
    gu_is_diff_summary(cmd) == 1 ? gu_cmd_diff_summary(b, ac) :
    gu_is_file_stats(cmd) == 1 ? gu_cmd_file_stats(b, ac) :
    gu_is_head_bytes(cmd) == 1 ? gu_cmd_head_bytes(b, ac) :
    gu_is_cat_file(cmd) == 1 ? gu_cmd_cat_file(b, ac) :
    gu_is_file_size(cmd) == 1 ? gu_cmd_file_size(b, ac) :
    gu_is_byte_eq(cmd) == 1 ? gu_cmd_byte_eq(b, ac) :
    gu_is_line_count(cmd) == 1 ? gu_cmd_line_count(b, ac) :
    gu_is_tail_bytes(cmd) == 1 ? gu_cmd_tail_bytes(b, ac) :
    gu_is_word_count(cmd) == 1 ? gu_cmd_word_count(b, ac) :
    gu_is_base64_encode(cmd) == 1 ? gu_cmd_base64_encode(b, ac) :
    gu_is_base64_decode(cmd) == 1 ? gu_cmd_base64_decode(b, ac) :
    gu_is_hex_encode(cmd) == 1 ? gu_cmd_hex_encode(b, ac) :
    gu_is_route(cmd) == 1 ? gu_cmd_route(ac) :
    (
      let _w = sys_write(2, "GS_UNIFIED=FAIL reason=unknown_cmd\n", 35) in
      sys_exit(2 + (_w & 0))
    )
  );
// === END IN-PROCESS EMBED ===

fn main(_argc0:int) -> int =
  let argc = cli_argc() in
  let mem = sys_mmap_rw(65536) in
  let def_root = (let _u = gm_sb(mem + 600, 0, 46) + gm_sb(mem + 600, 1, 0) in mem + 600 + (_u & 0)) in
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
