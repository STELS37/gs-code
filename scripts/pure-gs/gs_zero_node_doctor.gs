// gs-zero-node-doctor.sh -> pure-GS zero-libc direct exec
// Pure-GS zero-libc direct exec wrapper (Batch 7).
fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

fn wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  w0 + w1 + w2 + w3;

fn rd_u64(b:int, off:int) -> int =
  rd_u32(b, off) + (rd_u32(b, off + 4) << 32);

fn wr_u64(b:int, off:int, v:int) -> int =
  wr_u32(b, off, v & 4294967295) + wr_u32(b, off + 4, (v >> 32) & 4294967295);

fn init_w_0(p:int) -> int = wr_u32(p, 0, 1868705582) + wr_u32(p, 4, 1953723503) + wr_u32(p, 8, 795894130) + wr_u32(p, 12, 1932358503) + wr_u32(p, 16, 778331493) + wr_u32(p, 20, 1597388920) + wr_u32(p, 24, 1697526838) + wr_u32(p, 28, 26220) + wr_u32(p, 32, 0) + wr_u32(p, 36, 0) + wr_u32(p, 40, 0) + wr_u32(p, 44, 0) + wr_u32(p, 48, 0) + wr_u32(p, 52, 0) + wr_u32(p, 56, 0) + wr_u32(p, 60, 1213481296);
fn init_w_1(p:int) -> int = wr_u32(p, 64, 1937059645) + wr_u32(p, 68, 1869361010) + wr_u32(p, 72, 795631971) + wr_u32(p, 76, 1852400243) + wr_u32(p, 80, 1937059642) + wr_u32(p, 84, 1869361010) + wr_u32(p, 88, 795631971) + wr_u32(p, 92, 980314466) + wr_u32(p, 96, 1920169263) + wr_u32(p, 100, 1768059695) + wr_u32(p, 104, 1966029422) + wr_u32(p, 108, 1647276659) + wr_u32(p, 112, 792358505) + wr_u32(p, 116, 1852400243) + wr_u32(p, 120, 1768042298) + wr_u32(p, 124, 1330774126);
fn init_w_2(p:int) -> int = wr_u32(p, 128, 775771215) + wr_u32(p, 132, 0) + wr_u32(p, 136, 0) + wr_u32(p, 140, 0) + wr_u32(p, 144, 0) + wr_u32(p, 148, 0) + wr_u32(p, 152, 762537728) + wr_u32(p, 156, 1869768058) + wr_u32(p, 160, 1685024301) + wr_u32(p, 164, 1868836197) + wr_u32(p, 168, 1919906915) + wr_u32(p, 172, 543716142) + wr_u32(p, 176, 1881161261) + wr_u32(p, 180, 761623157) + wr_u32(p, 184, 2048938823) + wr_u32(p, 188, 762278501);
fn init_w_3(p:int) -> int = wr_u32(p, 192, 1667393900) + wr_u32(p, 196, 1919509536) + wr_u32(p, 200, 544498533) + wr_u32(p, 204, 1667594341) + wr_u32(p, 208, 1680682240) + wr_u32(p, 212, 1869898607) + wr_u32(p, 216, 3014770) + wr_u32(p, 220, 0) + wr_u32(p, 224, 0) + wr_u32(p, 228, 0) + wr_u32(p, 232, 0) + wr_u32(p, 236, 0);
fn init_g_0(p:int) -> int = init_w_0(p) + init_w_1(p) + init_w_2(p) + init_w_3(p);
fn init_t_0(p:int) -> int = init_g_0(p);
fn init_pool(p:int) -> int = init_t_0(p);
effect(openat, read, write, close, mmap, proc, exit_group)
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(32768) in
  let pool = mem + 0 in
  let ip = init_pool(pool) in
  let argv = mem + 16384 + ip * 0 in
  let envp = mem + 17408 in
  let ua = wr_u64(argv, 0, pool + 0) + wr_u64(argv, 8, pool + 209) + wr_u64(argv, 16, pool + 218) + wr_u64(argv, 24, 0) in
  let ue = wr_u64(envp, 0, pool + 60) + wr_u64(envp, 8, pool + 126) + wr_u64(envp, 16, 0) in
  let ex = sys_execve(pool + 0 + (ua + ue) * 0, argv, envp) in
  sys_exit(127 + ex * 0);
