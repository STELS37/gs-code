effect(openat, read, close, exit_group)
fn w20_bad(x:int) -> int =
  let ac = cli_argc() in
  ac < 2 ? sys_exit(1) :
  sys_exit(sys_mkdirat(0 - 100, cli_argv_ptr(1), 493));
