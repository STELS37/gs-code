// W40: readlinkat(267), getcwd(79), fdatasync(75), clone(56), kill(62), waitid(247), getpid(39), getuid(102)
// plus W38 S1 gap closure: connect, sendto, recvfrom
effect(readlinkat, getcwd, fdatasync, clone, kill, waitid, getpid, getuid, connect, sendto, recvfrom, mmap, exit_group)
fn main(x:int) -> int =
  let b = sys_mmap_rw(4096) in
  b > 0 ? 0 : 1;
