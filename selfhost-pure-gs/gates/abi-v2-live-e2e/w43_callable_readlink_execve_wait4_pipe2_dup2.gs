effect(fs_rw, proc, exit_group)
fn w43_call_readlink(p:int, b:int, n:int) -> int = sys_readlink(p, b, n);
effect(proc, exit_group)
fn w43_call_execve(p:int, av:int, ep:int) -> int = sys_execve(p, av, ep);
effect(proc, exit_group)
fn w43_call_wait4(pid:int, st:int, opt:int, ru:int) -> int = sys_wait4(pid, st, opt, ru);
effect(proc, exit_group)
fn w43_call_pipe2(fds:int, fl:int) -> int = sys_pipe2(fds, fl);
effect(proc, exit_group)
fn w43_call_dup2(o:int, n:int) -> int = sys_dup2(o, n);
effect(fs_rw, proc, exit_group)
fn main(x:int) -> int =
  let y = x + 43 in
  y == 43 ? 0 : (w43_call_readlink(x, y, 8) + w43_call_execve(x, y, 0) + w43_call_wait4(x, y, 0, 0) + w43_call_pipe2(x, 0) + w43_call_dup2(x, y));
