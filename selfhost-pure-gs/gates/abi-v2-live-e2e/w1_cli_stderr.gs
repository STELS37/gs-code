effect(write, exit_group)
fn w1_stderr(x:int) -> int =
  let ac = cli_argc() in
  let p = cli_argv_ptr(1) in
  let w = ac >= 2 ? sys_write(2, p, 3) : 0 in
  sys_exit(w == 3 ? 0 : 1);
