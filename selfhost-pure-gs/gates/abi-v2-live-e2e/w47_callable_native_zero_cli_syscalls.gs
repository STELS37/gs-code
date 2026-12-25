effect(fs_rw, exit_group)
fn w47_call_fchmod(fd:int, mode:int) -> int = sys_fchmod(fd, mode);
effect(fs_rw, exit_group)
fn w47_call_chmod(p:int, mode:int) -> int = sys_chmod(p, mode);
effect(fs_rw, exit_group)
fn w47_call_fchmodat(dfd:int, p:int, mode:int) -> int = sys_fchmodat(dfd, p, mode);
effect(fs_ro, exit_group)
fn w47_call_readlinkat(dfd:int, p:int, buf:int, sz:int) -> int = sys_readlinkat(dfd, p, buf, sz);
effect(proc, exit_group)
fn w47_call_getpid() -> int = sys_getpid();
effect(fs_ro, exit_group)
fn w47_call_lseek(fd:int, off:int, whence:int) -> int = sys_lseek(fd, off, whence);
effect(fs_ro, exit_group)
fn w47_call_getcwd(buf:int, sz:int) -> int = sys_getcwd(buf, sz);
effect(fs_ro, fs_rw, proc, mmap, exit_group)
fn main(x:int) -> int =
  let pid = w47_call_getpid() in
  let buf = sys_mmap_rw(4096) in
  let cw = buf > 0 ? w47_call_getcwd(buf, 4096) : 0 - 1 in
  let y = x + 47 in
  (pid > 0 && cw > 0) ? (y == 47 ? 0 : (w47_call_fchmod(x, 420) + w47_call_chmod(x, 420) + w47_call_fchmodat(0 - 100, x, 420) + w47_call_readlinkat(0 - 100, x, buf, 256) + w47_call_lseek(x, 0, 0))) : 47;
