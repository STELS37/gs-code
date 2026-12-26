fn main(argc_in:int) -> int =
  let m = sys_mmap_rw(8388608) in
  m <= 0 ? sys_exit(1) :
  (let _sk = sha_init_k(o_sk(m)) in
   let _ir = init_runtime_paths(m + (_sk & 0)) in
   let argc = cli_argc() + (_ir & 0) in
   argc < 2 ?
     (let ob = o_out(m) in let n = lit_help(ob) in let _w = write_all(1, ob, n) in sys_exit(0 + (_w & 0))) :
   sys_exit(dispatch_cmd(m, argc, cli_argv_ptr(1))));
