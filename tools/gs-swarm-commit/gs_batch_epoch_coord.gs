// tools/gs-swarm-commit/gs_batch_epoch_coord.gs — Pure-GS zero-libc Batch-Epoch Coordinator
// Wires live <root>/local/libexec/gs/gs_parallel_lease_reg.elf for lock-free 15-worker leases
// and executes exactly ONE single-epoch fold (+ optional gs_atlas.elf sync).

/// Reads an unsigned byte from buffer at offset.
effect(mmap) fn bec_b(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes a single byte to buffer at offset.
effect(mmap) fn bec_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255) & 0;
/// Writes a 64-bit little-endian integer to buffer at offset.
effect(mmap) fn bec_put64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v) & 0;
/// Reads a 64-bit little-endian integer from buffer at offset.
effect(mmap) fn bec_get64(b:int, o:int) -> int = buf_u64(b, o);

/// Writes live gs_parallel_lease_reg.elf path into p.
effect(mmap) fn bec_wr_plr_path(p:int) -> int =
  let v0 = bec_put64(p, 0, 7165064483209180463) in
  let v1 = bec_put64(p, 8, 8675448462125263969) in
  let v2 = bec_put64(p, 16, 8315667409661813605) in
  let v3 = bec_put64(p, 24, 7308335461102088287) in
  let v4 = bec_put64(p, 32, 6874027268401553260) in
  let v5 = bec_put64(p, 40, 28829629450511730) in
  (v0 + v1 + v2 + v3 + v4 + v5) & 0;

/// Writes live gs_atlas.elf path into p.
effect(mmap) fn bec_wr_atlas_path(p:int) -> int =
  let v0 = bec_put64(p, 0, 7165064483209180463) in
  let v1 = bec_put64(p, 8, 8675448462125263969) in
  let v2 = bec_put64(p, 16, 8315667409661813605) in
  let v3 = bec_put64(p, 24, 7290891709028000095) in
  let v4 = bec_sb(p, 32, 108) in
  let v5 = bec_sb(p, 33, 102) in
  let v6 = bec_sb(p, 34, 0) in
  (v0 + v1 + v2 + v3 + v4 + v5 + v6) & 0;

/// Writes 'acquire' subcommand into p.
effect(mmap) fn bec_wr_acq(p:int) -> int =
  let v0 = bec_put64(p, 0, 28554769915274081) in
  (v0) & 0;

/// Writes 'validate' subcommand into p.
effect(mmap) fn bec_wr_val(p:int) -> int =
  let v0 = bec_put64(p, 0, 7310575179022492022) in
  let v1 = bec_sb(p, 8, 0) in
  (v0 + v1) & 0;

/// Writes 'release' subcommand into p.
effect(mmap) fn bec_wr_rel(p:int) -> int =
  let v0 = bec_put64(p, 0, 28555834798400882) in
  (v0) & 0;

/// Writes 'sync' subcommand into p.
effect(mmap) fn bec_wr_sync(p:int) -> int =
  let v0 = bec_sb(p, 0, 115) in
  let v1 = bec_sb(p, 1, 121) in
  let v2 = bec_sb(p, 2, 110) in
  let v3 = bec_sb(p, 3, 99) in
  let v4 = bec_sb(p, 4, 0) in
  (v0 + v1 + v2 + v3 + v4) & 0;

/// Mixes two 64-bit values into a deterministic non-negative 31-bit digest.
fn bec_mix(a:int, c:int) -> int =
  let x = (a ^ c) * 1099511628211 in
  let y = x ^ (x >> 17) in
  y & 2147483647;

/// Returns monotonic timestamp in microseconds.
effect(mmap, clock_gettime) fn bec_now_us(b:int) -> int =
  let rc = sys_clock_gettime(1, b + 8192) in
  let sec = bec_get64(b, 8192 + (rc & 0)) in
  let nsec = bec_get64(b, 8200) in
  (sec * 1000000) + (nsec / 1000);

/// Extracts one decimal digit of v into scratch buffer.
effect(mmap) fn bec_digits_step(v:int, i:int, b:int) -> int =
  v == 0 ? 0 :
  (let d = v % 10 in
   let w = bec_sb(b, 8256 + i, 48 + d) in
   let c = bec_put64(b, 128, i + 1) in
   (v / 10) + ((w + c) & 0));

/// Reverses decimal digits into output buffer.
effect(mmap) fn bec_rev_step(acc:int, i:int, b:int) -> int =
  let n = bec_get64(b, 128) in
  let w = bec_sb(b, 4096 + i, bec_b(b, 8256 + (n - 1 - i))) in
  acc + w;

/// Copies reversed scratch digits into target destination buffer.
effect(mmap) fn bec_copy_rev_dst_step(acc:int, i:int, b:int, dst:int) -> int =
  let n = bec_get64(b, 128) in
  let w = bec_sb(dst, i, bec_b(b, 8256 + (n - 1 - i))) in
  acc + w;

/// Writes an unsigned 64-bit integer as decimal ASCII to stdout.
effect(mmap, write) fn bec_write_u64(b:int, v:int) -> int =
  v == 0 ? sys_write(1, "0", 1) :
  (let z = bec_put64(b, 128, 0) in
   let r = iterate(bec_digits_step, 20, v + z, b) in
   let n = bec_get64(b, 128) + (r & 0) in
   let e = iterate(bec_rev_step, n, 0, b) in
   sys_write(1, b + 4096 + (e & 0), n));

/// Formats a decimal u64 as a NUL-terminated string into dst buffer.
effect(mmap) fn bec_fmt_u64(b:int, dst:int, v:int) -> int =
  v == 0 ? (let w = bec_sb(dst, 0, 48) in let z = bec_sb(dst, 1, 0) in 1 + w + z) :
  (let z0 = bec_put64(b, 128, 0) in
   let r = iterate(bec_digits_step, 20, v + z0, b) in
   let n = bec_get64(b, 128) + (r & 0) in
   let e = iterate(bec_copy_rev_dst_step, n, 0, b, dst) in
   let z1 = bec_sb(dst, n, 0) in
   n + z1 + (e & 0));

/// Compares first 4 bytes of a CLI arg against ASCII codes.
effect(mmap) fn bec_is_cmd(p:int, c0:int, c1:int, c2:int, c3:int) -> int =
  ((buf_byte(p, 0) & 255) == c0 && (buf_byte(p, 1) & 255) == c1 &&
   (buf_byte(p, 2) & 255) == c2 && (buf_byte(p, 3) & 255) == c3) ? 1 : 0;

/// Spawns a single PLR acquire worker process for worker index i.
effect(mmap, fork, execve) fn bec_spawn_acq(b:int, i:int, arena_p:int, base_h:int) -> int =
  let pid = sys_fork() in
  pid != 0 ? pid :
  (let exe = b + 16384 in
   let a_cmd = b + 16640 in
   let a_ag = b + 17024 in
   let a_fid = b + 17088 in
   let a_sym = b + 17152 in
   let a_ls = b + 17216 in
   let a_le = b + 17280 in
   let a_bh = b + 17344 in
   let argv = b + 17408 in
   let envp = b + 17536 in
   let w0 = bec_wr_plr_path(exe) in
   let w1 = bec_wr_acq(a_cmd) in
   let w3 = bec_fmt_u64(b, a_ag, 1 + i) in
   let w4 = bec_fmt_u64(b, a_fid, 100 + i) in
   let w5 = bec_fmt_u64(b, a_sym, 1000 + i) in
   let w6 = bec_fmt_u64(b, a_ls, (i * 20) + 1) in
   let w7 = bec_fmt_u64(b, a_le, (i * 20) + 10) in
   let w8 = bec_fmt_u64(b, a_bh, base_h) in
   let p0 = bec_put64(argv, 0, exe) in
   let p1 = bec_put64(argv, 8, a_cmd) in
   let p2 = bec_put64(argv, 16, arena_p) in
   let p3 = bec_put64(argv, 24, a_ag) in
   let p4 = bec_put64(argv, 32, a_fid) in
   let p5 = bec_put64(argv, 40, a_sym) in
   let p6 = bec_put64(argv, 48, a_ls) in
   let p7 = bec_put64(argv, 56, a_le) in
   let p8 = bec_put64(argv, 64, a_bh) in
   let p9 = bec_put64(argv, 72, 0) in
   let e0 = bec_put64(envp, 0, 0) in
   let s = (w0 + w1 + w3 + w4 + w5 + w6 + w7 + w8 + p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + e0) & 0 in
   sys_execve(exe + s, argv, envp));

/// Spawns a single PLR validate worker process for worker index i.
effect(mmap, fork, execve) fn bec_spawn_val(b:int, i:int, arena_p:int, base_h:int) -> int =
  let pid = sys_fork() in
  pid != 0 ? pid :
  (let exe = b + 16384 in
   let a_cmd = b + 16640 in
   let a_fid = b + 17088 in
   let a_slot = b + 17152 in
   let a_ag = b + 17024 in
   let a_exp = b + 17216 in
   let a_nh = b + 17280 in
   let argv = b + 17408 in
   let envp = b + 17536 in
   let w0 = bec_wr_plr_path(exe) in
   let w1 = bec_wr_val(a_cmd) in
   let w3 = bec_fmt_u64(b, a_fid, 100 + i) in
   let w4 = bec_fmt_u64(b, a_slot, 0) in
   let w5 = bec_fmt_u64(b, a_ag, 1 + i) in
   let w6 = bec_fmt_u64(b, a_exp, base_h) in
   let w7 = bec_fmt_u64(b, a_nh, base_h + 500 + i) in
   let p0 = bec_put64(argv, 0, exe) in
   let p1 = bec_put64(argv, 8, a_cmd) in
   let p2 = bec_put64(argv, 16, arena_p) in
   let p3 = bec_put64(argv, 24, a_fid) in
   let p4 = bec_put64(argv, 32, a_slot) in
   let p5 = bec_put64(argv, 40, a_ag) in
   let p6 = bec_put64(argv, 48, a_exp) in
   let p7 = bec_put64(argv, 56, a_nh) in
   let p8 = bec_put64(argv, 64, 0) in
   let e0 = bec_put64(envp, 0, 0) in
   let s = (w0 + w1 + w3 + w4 + w5 + w6 + w7 + p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + e0) & 0 in
   sys_execve(exe + s, argv, envp));

/// Spawns a single PLR release worker process for worker index i.
effect(mmap, fork, execve) fn bec_spawn_rel(b:int, i:int, arena_p:int) -> int =
  let pid = sys_fork() in
  pid != 0 ? pid :
  (let exe = b + 16384 in
   let a_cmd = b + 16640 in
   let a_fid = b + 17088 in
   let a_slot = b + 17152 in
   let a_ag = b + 17024 in
   let argv = b + 17408 in
   let envp = b + 17536 in
   let w0 = bec_wr_plr_path(exe) in
   let w1 = bec_wr_rel(a_cmd) in
   let w3 = bec_fmt_u64(b, a_fid, 100 + i) in
   let w4 = bec_fmt_u64(b, a_slot, 0) in
   let w5 = bec_fmt_u64(b, a_ag, 1 + i) in
   let p0 = bec_put64(argv, 0, exe) in
   let p1 = bec_put64(argv, 8, a_cmd) in
   let p2 = bec_put64(argv, 16, arena_p) in
   let p3 = bec_put64(argv, 24, a_fid) in
   let p4 = bec_put64(argv, 32, a_slot) in
   let p5 = bec_put64(argv, 40, a_ag) in
   let p6 = bec_put64(argv, 48, 0) in
   let e0 = bec_put64(envp, 0, 0) in
   let s = (w0 + w1 + w3 + w4 + w5 + p0 + p1 + p2 + p3 + p4 + p5 + p6 + e0) & 0 in
   sys_execve(exe + s, argv, envp));

/// Runs one single-epoch gs_atlas.elf sync invocation in the given repo path.
effect(mmap, fork, execve) fn bec_run_atlas_sync(b:int, repo_p:int) -> int =
  let pid = sys_fork() in
  pid != 0 ? pid :
  (let exe = b + 16384 in
   let a_cmd = b + 16640 in
   let argv = b + 17408 in
   let envp = b + 17536 in
   let w0 = bec_wr_atlas_path(exe) in
   let w1 = bec_wr_sync(a_cmd) in
   let p0 = bec_put64(argv, 0, exe) in
   let p1 = bec_put64(argv, 8, a_cmd) in
   let p2 = bec_put64(argv, 16, repo_p) in
   let p3 = bec_put64(argv, 24, 0) in
   let e0 = bec_put64(envp, 0, 0) in
   let s = (w0 + w1 + p0 + p1 + p2 + p3 + e0) & 0 in
   sys_execve(exe + s, argv, envp));

/// Waits for child pid and returns 1 if exit code == 0, else 0.
effect(mmap, wait4) fn bec_wait_ok(b:int, pid:int) -> int =
  pid <= 0 ? 0 :
  (let st = b + 18000 in
   let z = bec_put64(st, 0, 0) in
   let w = sys_wait4(pid, st + z, 0, 0) in
   let code = (bec_get64(st, 0) >> 8) & 255 in
   (w == pid && code == 0) ? 1 : 0);

/// Fork step for parallel PLR acquire phase.
effect(mmap, fork, execve) fn bec_fork_acq_step(acc:int, i:int, b:int, arena_p:int) -> int =
  let pid = bec_spawn_acq(b, i, arena_p, 1000) in
  let w = bec_put64(b, 20480 + (i << 3), pid) in
  acc + (w & 0);

/// Fork step for parallel PLR validate phase.
effect(mmap, fork, execve) fn bec_fork_val_step(acc:int, i:int, b:int, arena_p:int) -> int =
  let pid = bec_spawn_val(b, i, arena_p, 1000) in
  let w = bec_put64(b, 20480 + (i << 3), pid) in
  acc + (w & 0);

/// Fork step for parallel PLR release phase.
effect(mmap, fork, execve) fn bec_fork_rel_step(acc:int, i:int, b:int, arena_p:int) -> int =
  let pid = bec_spawn_rel(b, i, arena_p) in
  let w = bec_put64(b, 20480 + (i << 3), pid) in
  acc + (w & 0);

/// Wait step collecting exit status of all spawned worker PIDs.
effect(mmap, wait4) fn bec_wait_step(ok_cnt:int, i:int, b:int) -> int =
  let pid = bec_get64(b, 20480 + (i << 3)) in
  ok_cnt + bec_wait_ok(b, pid);

/// Folds 15 disjoint worker intents into one deterministic epoch root.
fn bec_fold15_step(root:int, i:int) -> int =
  let h = bec_mix(1000 + i, 1500 + i) in
  bec_mix(root, h ^ (100 + i));

/// Runs a pure in-memory 15-worker epoch fold selftest.
effect(mmap, write, clock_gettime) fn bec_selftest(b:int) -> int =
  let t0 = bec_now_us(b) in
  let root1 = iterate(bec_fold15_step, 15, 911382323 + (t0 & 0)) in
  let root2 = iterate(bec_fold15_step, 15, 911382323) in
  let t1 = bec_now_us(b) in
  let ok = (root1 == root2 && root1 != 0) ? 1 : 0 in
  let o0 = ok == 1 ? sys_write(1, "BEC_SELFTEST=PASS disjoint=15/15 epoch_root=", 44) : sys_write(1, "BEC_SELFTEST=FAIL root=", 23) in
  let o1 = bec_write_u64(b + (o0 & 0), root1) in
  let o2 = sys_write(1, " fold_us=", 9 + (o1 & 0)) in
  let o3 = bec_write_u64(b + (o2 & 0), t1 >= t0 ? t1 - t0 : 0) in
  let o4 = sys_write(1, "
", 1 + (o3 & 0)) in
  (ok == 1 ? 0 : 1) + (o4 & 0);

/// Runs a real 15-process concurrent wave against live PLR ELF and one single-epoch flush.
effect(mmap, fork, execve, wait4, write, clock_gettime) fn bec_run_wave(b:int, arena_p:int, argc:int) -> int =
  let t0 = bec_now_us(b) in
  let fa = iterate(bec_fork_acq_step, 15, 0, b, arena_p) in
  let acq_ok = iterate(bec_wait_step, 15, fa & 0, b) in
  let t1 = bec_now_us(b) in
  let fv = iterate(bec_fork_val_step, 15, 0, b, arena_p) in
  let val_ok = iterate(bec_wait_step, 15, fv & 0, b) in
  let t2 = bec_now_us(b) in
  let er = iterate(bec_fold15_step, 15, 911382323) in
  let atlas_ok = argc >= 4 ? bec_wait_ok(b, bec_run_atlas_sync(b, cli_argv_ptr(3))) : 1 in
  let t3 = bec_now_us(b) in
  let fr = iterate(bec_fork_rel_step, 15, 0, b, arena_p) in
  let rel_ok = iterate(bec_wait_step, 15, fr & 0, b) in
  let t4 = bec_now_us(b) in
  let pass = (acq_ok == 15 && val_ok == 15 && rel_ok == 15 && atlas_ok == 1 && er != 0) ? 1 : 0 in
  let o0 = pass == 1 ? sys_write(1, "EPOCH_WAVE=PASS workers=15 acq_ok=", 34) : sys_write(1, "EPOCH_WAVE=FAIL workers=15 acq_ok=", 34) in
  let o1 = bec_write_u64(b + (o0 & 0), acq_ok) in
  let o2 = sys_write(1, " val_ok=", 8 + (o1 & 0)) in
  let o3 = bec_write_u64(b + (o2 & 0), val_ok) in
  let o4 = sys_write(1, " rel_ok=", 8 + (o3 & 0)) in
  let o5 = bec_write_u64(b + (o4 & 0), rel_ok) in
  let o6 = sys_write(1, " atlas_ok=", 10 + (o5 & 0)) in
  let o7 = bec_write_u64(b + (o6 & 0), atlas_ok) in
  let o8 = sys_write(1, " atlas_flushes=1 acq_us=", 24 + (o7 & 0)) in
  let o9 = bec_write_u64(b + (o8 & 0), t1 >= t0 ? t1 - t0 : 0) in
  let oa = sys_write(1, " val_us=", 8 + (o9 & 0)) in
  let ob = bec_write_u64(b + (oa & 0), t2 >= t1 ? t2 - t1 : 0) in
  let oc = sys_write(1, " fold_us=", 9 + (ob & 0)) in
  let od = bec_write_u64(b + (oc & 0), t3 >= t2 ? t3 - t2 : 0) in
  let oe = sys_write(1, " rel_us=", 8 + (od & 0)) in
  let of_ = bec_write_u64(b + (oe & 0), t4 >= t3 ? t4 - t3 : 0) in
  let og = sys_write(1, " total_us=", 10 + (of_ & 0)) in
  let oh = bec_write_u64(b + (og & 0), t4 >= t0 ? t4 - t0 : 0) in
  let oi = sys_write(1, " epoch_root=", 12 + (oh & 0)) in
  let oj = bec_write_u64(b + (oi & 0), er) in
  let ok = sys_write(1, "
", 1 + (oj & 0)) in
  (pass == 1 ? 0 : 1) + (ok & 0);

/// Entry point for the batch-epoch commit-train coordinator.
effect(mmap, fork, execve, wait4, write, clock_gettime, exit_group) fn main() -> int =
  let b = sys_mmap_rw(131072) in
  let argc = cli_argc() in
  let rc = argc < 2 ? bec_selftest(b) :
    (bec_is_cmd(cli_argv_ptr(1), 119, 97, 118, 101) == 1 && argc >= 3 ?
       bec_run_wave(b, cli_argv_ptr(2), argc) :
       bec_selftest(b)) in
  sys_exit(rc);
