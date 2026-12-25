effect(time, exit_group)
fn w48_call_clock_gettime(cid:int, tp:int) -> int = sys_clock_gettime(cid, tp);
effect(time, exit_group)
fn w48_call_nanosleep(req:int, rem:int) -> int = sys_nanosleep(req, rem);
effect(proc, exit_group)
fn w48_call_kill(pid:int, sig:int) -> int = sys_kill(pid, sig);
effect(fs_rw, exit_group)
fn w48_call_utimensat(dfd:int, p:int, ts:int, fl:int) -> int = sys_utimensat(dfd, p, ts, fl);
effect(time, exit_group)
fn w48_call_getrandom(buf:int, sz:int, fl:int) -> int = sys_getrandom(buf, sz, fl);
effect(time, proc, fs_rw, mmap, exit_group)
fn main(x:int) -> int =
  let buf = sys_mmap_rw(4096) in
  let cg = buf > 0 ? w48_call_clock_gettime(1, buf) : 0 - 1 in
  let gr = buf > 0 ? w48_call_getrandom(buf + 64, 16, 0) : 0 - 1 in
  let y = x + 48 in
  (cg == 0 && gr == 16) ? (y == 48 ? 0 : (w48_call_nanosleep(buf + 128, 0) + w48_call_kill(0, 0) + w48_call_utimensat(0 - 100, x, 0, 0))) : 48;
