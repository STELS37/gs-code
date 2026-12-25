effect(flock, fork, vfork, execve, wait4, pipe2, brk, lseek, fsync, mmap, munmap, openat, fstat, lstat, read, write, close, mkdirat, unlinkat, renameat2, dup2, poll, chdir, exit_group)
fn main(x:int) -> int =
  let buf = sys_mmap_rw(4096) in
  let w0 = buf > 0 ? buf_set_byte(buf, 0, 52) : 0 - 1 in
  let b0 = buf > 0 ? buf_byte(buf, 0) : 0 - 1 in
  sys_exit((w0 >= 0 && b0 == 52) ? 0 : 1);
