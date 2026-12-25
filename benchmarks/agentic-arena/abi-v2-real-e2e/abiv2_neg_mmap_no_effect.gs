effect(exit_group)
fn w18_neg_mmap_main(x:int) -> int =
  let p = sys_mmap_rw(4096) in
  sys_exit(p > 0 ? 0 : 1);
