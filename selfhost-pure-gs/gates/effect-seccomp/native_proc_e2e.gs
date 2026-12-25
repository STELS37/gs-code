effect(pipe2, vfork, execve, wait4, exit_group)
fn proc_child(p:int) effect(proc) -> int =
  let er = sys_execve(p, 0, 0) in
  sys_exit(er == 0 ? 126 : 127);
fn proc_spawn(pid:int, p:int) effect(proc) -> int =
  pid == 0 ? proc_child(p) :
  (sys_wait4(pid, 0, 0, 0) == pid && pid > 0 ? 0 : 12);
fn proc_e2e(x:int) effect(proc) -> int =
  let b0 = cli_argv_byte(1, 0) in
  let p = cli_argv_ptr(1) in
  let r = b0 == 49 ? (sys_pipe2(0, 524288) == -14 ? 0 : 10) :
          b0 == 50 ? (sys_pipe2(0, 1) == -14 ? 0 : 11) :
          proc_spawn(sys_vfork(), p) in
  sys_exit(r);
