effect(fs_rw, exit_group)
fn w49_call_memfd(name:int, flags:int) -> int = sys_memfd_create(name, flags);
effect(fs_rw, exit_group)
fn w49_call_ftruncate(fd:int, sz:int) -> int = sys_ftruncate(fd, sz);
effect(fs_rw, exit_group)
fn w49_call_close(fd:int) -> int = sys_close(fd);
effect(fs_rw, mmap, exit_group)
fn main(x:int) -> int =
  let name = sys_mmap_rw(4096) in
  let fd = name > 0 ? w49_call_memfd(name, 0) : 0 - 1 in
  let tr = fd >= 0 ? w49_call_ftruncate(fd, 64) : 0 - 1 in
  let cl = fd >= 0 ? w49_call_close(fd) : 0 in
  (fd >= 0 && tr == 0 && cl == 0) ? x : 49;
