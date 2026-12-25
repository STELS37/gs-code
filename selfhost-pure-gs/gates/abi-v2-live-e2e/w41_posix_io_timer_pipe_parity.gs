// W41: pipe(22), fcntl(72), statx(332), openat2(437), pread64(17), fstatfs(138),
// pwrite64(18), nanosleep(35), clock_nanosleep(230) full S1<->S5<->driver parity
// plus execve/pipe2/dup2/fsync/renameat2/unlinkat/flock/mkdirat/vfork regression
effect(pipe, pipe2, dup2, execve, vfork, fsync, renameat2, unlinkat, flock, mkdirat, fcntl, statx, openat2, pread64, pwrite64, fstatfs, nanosleep, clock_nanosleep, mmap, exit_group)
fn main(x:int) -> int =
  let b = sys_mmap_rw(4096) in
  b > 0 ? 0 : 1;
