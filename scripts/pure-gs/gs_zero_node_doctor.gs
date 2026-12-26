// gs-zero-node-doctor.sh -> pure-GS zero-libc direct exec
// Pure-GS zero-libc direct exec wrapper (Batch 7).
// Migrated onto std/kit (--dep std/arena.gs: k_put_u32_le, k_get_u64_le, k_put_u64_le)
effect(mmap) fn init_w_0(p:int) -> int = k_put_u32_le(p, 0, 1868705582) + k_put_u32_le(p, 4, 1953723503) + k_put_u32_le(p, 8, 795894130) + k_put_u32_le(p, 12, 1932358503) + k_put_u32_le(p, 16, 778331493) + k_put_u32_le(p, 20, 1597388920) + k_put_u32_le(p, 24, 1697526838) + k_put_u32_le(p, 28, 26220) + k_put_u32_le(p, 32, 0) + k_put_u32_le(p, 36, 0) + k_put_u32_le(p, 40, 0) + k_put_u32_le(p, 44, 0) + k_put_u32_le(p, 48, 0) + k_put_u32_le(p, 52, 0) + k_put_u32_le(p, 56, 0) + k_put_u32_le(p, 60, 1213481296);
effect(mmap) fn init_w_1(p:int) -> int = k_put_u32_le(p, 64, 1937059645) + k_put_u32_le(p, 68, 1869361010) + k_put_u32_le(p, 72, 795631971) + k_put_u32_le(p, 76, 1852400243) + k_put_u32_le(p, 80, 1937059642) + k_put_u32_le(p, 84, 1869361010) + k_put_u32_le(p, 88, 795631971) + k_put_u32_le(p, 92, 980314466) + k_put_u32_le(p, 96, 1920169263) + k_put_u32_le(p, 100, 1768059695) + k_put_u32_le(p, 104, 1966029422) + k_put_u32_le(p, 108, 1647276659) + k_put_u32_le(p, 112, 792358505) + k_put_u32_le(p, 116, 1852400243) + k_put_u32_le(p, 120, 1768042298) + k_put_u32_le(p, 124, 1330774126);
effect(mmap) fn init_w_2(p:int) -> int = k_put_u32_le(p, 128, 775771215) + k_put_u32_le(p, 132, 0) + k_put_u32_le(p, 136, 0) + k_put_u32_le(p, 140, 0) + k_put_u32_le(p, 144, 0) + k_put_u32_le(p, 148, 0) + k_put_u32_le(p, 152, 762537728) + k_put_u32_le(p, 156, 1869768058) + k_put_u32_le(p, 160, 1685024301) + k_put_u32_le(p, 164, 1868836197) + k_put_u32_le(p, 168, 1919906915) + k_put_u32_le(p, 172, 543716142) + k_put_u32_le(p, 176, 1881161261) + k_put_u32_le(p, 180, 761623157) + k_put_u32_le(p, 184, 2048938823) + k_put_u32_le(p, 188, 762278501);
effect(mmap) fn init_w_3(p:int) -> int = k_put_u32_le(p, 192, 1667393900) + k_put_u32_le(p, 196, 1919509536) + k_put_u32_le(p, 200, 544498533) + k_put_u32_le(p, 204, 1667594341) + k_put_u32_le(p, 208, 1680682240) + k_put_u32_le(p, 212, 1869898607) + k_put_u32_le(p, 216, 3014770) + k_put_u32_le(p, 220, 0) + k_put_u32_le(p, 224, 0) + k_put_u32_le(p, 228, 0) + k_put_u32_le(p, 232, 0) + k_put_u32_le(p, 236, 0);
effect(mmap) fn init_g_0(p:int) -> int = init_w_0(p) + init_w_1(p) + init_w_2(p) + init_w_3(p);
effect(mmap) fn init_t_0(p:int) -> int = init_g_0(p);
effect(mmap) fn init_pool(p:int) -> int = init_t_0(p);
effect(openat, read, write, close, mmap, proc, exit_group)
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(32768) in
  let pool = mem + 0 in
  let ip = init_pool(pool) in
  let argv = mem + 16384 + ip * 0 in
  let envp = mem + 17408 in
  let ua = k_put_u64_le(argv, 0, pool + 0) + k_put_u64_le(argv, 8, pool + 209) + k_put_u64_le(argv, 16, pool + 218) + k_put_u64_le(argv, 24, 0) in
  let ue = k_put_u64_le(envp, 0, pool + 60) + k_put_u64_le(envp, 8, pool + 126) + k_put_u64_le(envp, 16, 0) in
  let ex = sys_execve(pool + 0 + (ua + ue) * 0, argv, envp) in
  sys_exit(127 + ex * 0);
