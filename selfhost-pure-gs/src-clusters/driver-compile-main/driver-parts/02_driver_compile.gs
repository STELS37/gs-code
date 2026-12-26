       let _j4 = lit_fp_j4(t + 224) in
       let p9 = buf_append_cstr(ob, p8, t + 224 + (_j4 & 0)) in
       let p10 = buf_append_i64(ob, p9, elapsed) in
       let _j5 = lit_fp_j5(t + 256) in
       buf_append_cstr(ob, p10, t + 256 + (_j5 & 0))) :
      (let _tp = ok == 1 ? lit_fp_t_pass(t) : lit_fp_t_fail(t) in
       let p1 = buf_append_cstr(ob, 0, t + (_tp & 0)) in
       let p2 = buf_append_i64(ob, p1, matches) in
       let _t1 = lit_fp_t1(t + 64) in
       let p3 = buf_append_cstr(ob, p2, t + 64 + (_t1 & 0)) in
       let p4 = buf_append_i64(ob, p3, elf_ok) in
       let _t2 = lit_fp_t2(t + 96) in
       let p5 = buf_append_cstr(ob, p4, t + 96 + (_t2 & 0)) in
       let p6 = buf_append_i64(ob, p5, tot) in
       let _t3 = lit_fp_t3(t + 128) in
       let p7 = buf_append_cstr(ob, p6, t + 128 + (_t3 & 0)) in
       let p8 = buf_append_i64(ob, p7, elapsed) in
       buf_append_byte(ob, p8, 10)) in
    let _w = write_all(1, ob, plen) in
    (ok == 1 ? 0 : 1) + (_w & 0)));

// ---- json_mode detector ----
effect(mmap)
fn has_json_flag_step(found:int, i:int, argc:int, jstr:int) -> int =
  (found != 0 || i >= argc) ? found :
  cstr_eq(cli_argv_ptr(i), jstr) == 1 ? 1 : 0;

// ---- gs_driver_main dispatch ----
effect(mmap, openat, read, write, close, fstat, mkdirat, rename, unlinkat, pipe2, dup2, fork, execve, wait4, exit_group, proc, clock_gettime)
fn dispatch_main(m:int, argc:int, a1:int) -> int =
  let t = o_lit(m) in
  let _lj = lit_cmd_json(t + 3072) in
  let jmode = iterate(has_json_flag_step, argc, 0, argc, t + 3072 + (_lj & 0)) in
  (cstr_eq(a1, t + (lit_cmd_verify(t) & 0)) == 1 || cstr_eq(a1, t + (lit_cmd_json(t) & 0)) == 1) ?
    exec_delegate(m, argc, t + 2048 + (lit_rel_core(t + 2048) & 0), t + 2560 + (lit_def_core(t + 2560) & 0)) :
  cstr_eq(a1, t + (lit_cmd_fixed(t) & 0)) == 1 ?
    cmd_fixed_point(m, jmode) :
  cstr_eq(a1, t + (lit_cmd_doctor(t) & 0)) == 1 ?
    cmd_doctor(m, argc) :
  cstr_eq(a1, t + (lit_cmd_sha(t) & 0)) == 1 ?
    (argc < 3 ? (let ob = o_out(m) in let n = lit_u_sha(ob) in let _w = write_all(2, ob, n) in 2 + (_w & 0)) :
     exec_delegate(m, argc, t + 2048 + (lit_rel_core(t + 2048) & 0), t + 2560 + (lit_def_core(t + 2560) & 0))) :
  cstr_eq(a1, t + (lit_cmd_elf(t) & 0)) == 1 ?
    (argc < 3 ? (let ob = o_out(m) in let n = lit_u_elf(ob) in let _w = write_all(2, ob, n) in 2 + (_w & 0)) :
     exec_delegate(m, argc, t + 2048 + (lit_rel_core(t + 2048) & 0), t + 2560 + (lit_def_core(t + 2560) & 0))) :
  cstr_eq(a1, t + (lit_cmd_ldeps(t) & 0)) == 1 ?
    exec_delegate(m, argc, t + 2048 + (lit_rel_bundler(t + 2048) & 0), t + 2560 + (lit_def_bundler(t + 2560) & 0)) :
  cstr_eq(a1, t + (lit_cmd_compile(t) & 0)) == 1 ?
    cmd_compile(m, argc) :
  cstr_eq(a1, t + (lit_cmd_detcompile(t) & 0)) == 1 ?
    cmd_det_compile(m, argc) :
  (cstr_eq(a1, t + (lit_cmd_build(t) & 0)) == 1 ||
   cstr_eq(a1, t + (lit_cmd_run(t) & 0)) == 1 ||
   cstr_eq(a1, t + (lit_cmd_test(t) & 0)) == 1 ||
   cstr_eq(a1, t + (lit_cmd_query(t) & 0)) == 1 ||
   cstr_eq(a1, t + (lit_cmd_qflag(t) & 0)) == 1 ||
   cstr_eq(a1, t + (lit_cmd_patch(t) & 0)) == 1 ||
   cstr_eq(a1, t + (lit_cmd_pflag(t) & 0)) == 1 ||
   cstr_eq(a1, t + (lit_cmd_dedup(t) & 0)) == 1 ||
   cstr_eq(a1, t + (lit_cmd_dflag(t) & 0)) == 1) ?
    exec_delegate(m, argc, t + 2048 + (lit_rel_sg(t + 2048) & 0), t + 2560 + (lit_def_sg(t + 2560) & 0)) :
  (cstr_eq(a1, t + (lit_cmd_ver(t) & 0)) == 1 || cstr_eq(a1, t + (lit_cmd_vshort(t) & 0)) == 1) ?
    (let ob = o_out(m) in let n = lit_version(ob) in let _w = write_all(1, ob, n) in 0 + (_w & 0)) :
  (cstr_eq(a1, t + (lit_cmd_help(t) & 0)) == 1 || cstr_eq(a1, t + (lit_cmd_hshort(t) & 0)) == 1) ?
    (let ob = o_out(m) in let n = lit_help(ob) in let _w = write_all(1, ob, n) in 0 + (_w & 0)) :
  emit_unknown_flag(m, a1);

effect(mmap, openat, read, write, close, fstat, mkdirat, rename, unlinkat, pipe2, dup2, fork, execve, wait4, exit_group, proc, clock_gettime)
fn main(argc_in:int) -> int =
  let m = sys_mmap_rw(16777216) in
  m <= 0 ? sys_exit(1) :
  (let _sk = sha_init_k(o_sk(m)) in
   let ir = init_runtime_paths(m + (_sk & 0)) in
   ir != 0 ? sys_exit(1) :
   (let argc = cli_argc() in
    argc < 2 ?
      (let t = o_lit(m) in
       sys_exit(exec_delegate(m, argc, t + 2048 + (lit_rel_core(t + 2048) & 0), t + 2560 + (lit_def_core(t + 2560) & 0)))) :
    sys_exit(dispatch_main(m, argc, cli_argv_ptr(1)))));
