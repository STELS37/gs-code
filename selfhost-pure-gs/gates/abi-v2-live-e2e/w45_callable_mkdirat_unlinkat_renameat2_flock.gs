effect(fs_rw, exit_group)
fn w45_call_mkdirat(dfd:int, p:int, mode:int) -> int = sys_mkdirat(dfd, p, mode);
effect(fs_rw, exit_group)
fn w45_call_unlinkat(dfd:int, p:int, flags:int) -> int = sys_unlinkat(dfd, p, flags);
effect(fs_rw, exit_group)
fn w45_call_renameat2(odfd:int, op:int, ndfd:int, np:int, flags:int) -> int = sys_renameat2(odfd, op, ndfd, np, flags);
effect(fs_rw, exit_group)
fn w45_call_flock(fd:int, op:int) -> int = sys_flock(fd, op);
effect(fs_rw, exit_group)
fn main(x:int) -> int =
  let y = x + 45 in
  y == 45 ? 0 : (w45_call_mkdirat(0 - 100, x, 493) + w45_call_unlinkat(0 - 100, x, 0) + w45_call_renameat2(0 - 100, x, 0 - 100, y, 0) + w45_call_flock(x, 6));
