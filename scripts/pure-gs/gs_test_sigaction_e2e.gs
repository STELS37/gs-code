/// Finish sigaction e2e check.
fn sa_done(r1:int, r2:int, h:int, r3:int, r4:int) -> int =
  r1 != 0 ? 11 : (r2 != 0 ? 12 : (h != 1 ? 13 : (r3 != -22 ? 14 : (r4 != -22 ? 15 : 0))));
effect(proc)
/// Run sigaction step 5.
fn sa_step5(mem:int, r1:int, r2:int) -> int =
  sa_done(r1, r2, buf_byte(mem + 128, 0), sys_rt_sigaction(13, 0, 0, 4), sys_rt_sigaction(9, mem, 0, 8));
effect(proc)
/// Run sigaction step 3.
fn sa_step3(mem:int, r1:int, w2:int) -> int =
  sa_step5(mem, r1, sys_rt_sigaction(13, 0, mem + 128, 8));
effect(proc)
/// Run sigaction step 2.
fn sa_step2(mem:int, w1:int) -> int =
  sa_step3(mem, sys_rt_sigaction(13, mem, 0, 8), buf_set_byte(mem + 128, 0, 99));
effect(proc)
/// Check sigaction delivery result.
fn sa_check(mem:int) -> int =
  sa_step2(mem, buf_set_byte(mem, 0, 1));
effect(mmap, proc, exit_group)
/// Run sigaction e2e test CLI.
fn main(argc_dummy:int) -> int =
  sys_exit(sa_check(sys_mmap_rw(4096)));
