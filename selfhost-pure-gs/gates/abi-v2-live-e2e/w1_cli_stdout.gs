effect(write, exit_group)
fn w1_echo_arg(x:int) -> int =
  let ac = cli_argc() in
  let p = cli_argv_ptr(1) in
  let w = ac >= 2 ? sys_write(1, p, 5) : 0 in
  sys_exit(w == 5 ? 0 : 1);
