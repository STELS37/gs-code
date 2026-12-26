fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  let mem = sys_mmap_rw(65536) in
  let pool = mem + 0 in
  let ip = init_pool(pool) in
  let argv = mem + 32768 + ip * 0 in
  let envp = mem + 33792 in
  let st = mem + 34816 in
  let ua = k_put_u64_le(argv, 0, pool + 0) + k_put_u64_le(argv, 8, pool + 10) + k_put_u64_le(argv, 16, pool + 101) + k_put_u64_le(argv, 24, pool + 13) in
  let us = k_put_u64_le(st, 0, argc) + k_put_u64_le(st, 8, argv) in
  let ncopied = iterate(copy_arg_step, 16 + (ua + us) * 0, 0, st) in
  let un = k_put_u64_le(argv, (ncopied + 4) * 8, 0) in
  let ue = k_put_u64_le(envp, 0, pool + 15) + k_put_u64_le(envp, 8, pool + 81) + k_put_u64_le(envp, 16, pool + 92) + k_put_u64_le(envp, 24, 0) in
  let ex = sys_execve(pool + 0 + (un + ue) * 0, argv, envp) in
  sys_exit(127 + ex * 0);
