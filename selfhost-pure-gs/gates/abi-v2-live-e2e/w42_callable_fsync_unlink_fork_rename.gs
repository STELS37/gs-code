effect(fs_rw, proc, exit_group)
fn w42_call_fsync(fd:int) -> int = sys_fsync(fd);
effect(fs_rw, exit_group)
fn w42_call_unlink(p:int) -> int = sys_unlink(p);
effect(proc, exit_group)
fn w42_call_fork() -> int = sys_fork();
effect(fs_rw, exit_group)
fn w42_call_rename(a:int, b:int) -> int = sys_rename(a, b);
effect(fs_rw, proc, exit_group)
fn main(x:int) -> int =
  let y = x + 42 in
  y == 42 ? 0 : (w42_call_fsync(x) + w42_call_unlink(x) + w42_call_fork() + w42_call_rename(x, y));
