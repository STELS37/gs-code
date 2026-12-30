// std/wal_cold_restart_gate.gs — standalone zero-libc cold-restart WAL recovery
// and multi-record corruption fail-closed gate (no net_tcp/sys_accept dependency).
import "std/arena.gs"
import "std/kv_wal_core.gs"

// === Inlined pure-arena/scalar leaf helpers (decoupled from consolidated std/* modules) ===
/// [bits] u32. Params: (x). Returns: int (negative/non-zero signals contract error).
fn w30_wal_cold_r_8_u32(x:int) -> int = x & 4294967295;
// === End inlined leaf helpers ===


/// Folds byte kb(ptr, i) into the running 31-bit FNV-1a WAL CRC.
effect(mmap)
fn wcg_crc_step(acc:int, i:int, ptr:int) -> int =
  ((acc * 16777619) ^ kb(ptr, i)) & 2147483647;

/// Computes the 31-bit FNV-1a checksum over ptr[0..n) with seed.
effect(mmap)
fn wcg_crc(ptr:int, n:int, seed:int) -> int =
  let h = n > 0 ? iterate(wcg_crc_step, n, seed, ptr) : seed in
  h == 0 ? 1 : h;

/// Compares one byte of two staged buffers during iterate.
effect(mmap)
fn wcg_eq_step(acc:int, i:int, ctx:int) -> int =
  let a = k_get_u64_le(ctx, 0) in
  let b = k_get_u64_le(ctx, 8) in
  kb(a, i) == kb(b, i) ? acc : 0;

/// Returns 1 if n bytes at buffers a and b match identically.
effect(mmap)
fn wcg_bytes_eq(a:int, b:int, n:int, ctx:int) -> int =
  let _p0 = k_put_u64_le(ctx, 0, a) in
  let _p1 = k_put_u64_le(ctx, 8, b) in
  let ok = n > 0 ? iterate(wcg_eq_step, n, 1, ctx) : 1 in
  ok + ((_p0 + _p1) & 0);

// Full-read loop via iterate() (ctx+0=fd, +8=buf, +16=target, +20=eof/err)
/// Reads the next chunk into the target buffer until target bytes complete.
effect(mmap, read)
fn wcg_read_step(done:int, i:int, ctx:int) -> int =
  let target = k_get_u32_le(ctx, 16) in
  let stopped = k_get_u32_le(ctx, 20) in
  (done >= target || stopped != 0) ? done :
  let fd = k_get_u32_le(ctx, 0) in
  let buf = k_get_u64_le(ctx, 8) in
  let r = sys_read(fd, buf + done, target - done) in
  r > 0 ? done + r :
  let _s = k_put_u32_le(ctx, 20, r == 0 ? 1 : 2) in
  done + (_s & 0);

/// Reads exactly target bytes from fd into buf using scratch context ctx.
effect(mmap, read)
fn wcg_read_exact(fd:int, buf:int, target:int, ctx:int) -> int =
  let _0 = k_put_u32_le(ctx, 0, fd) in
  let _1 = k_put_u64_le(ctx, 8, buf) in
  let _2 = buf_set_u64(ctx, 16, (target & 4294967295) | 0) in
  let got = iterate(wcg_read_step, 16, 0, ctx) in
  got + ((_0 + _1 + _2) & 0);

// Full-write loop via iterate()
/// Writes the next chunk from the source buffer until target bytes complete.
effect(mmap, write)
fn wcg_write_step(done:int, i:int, ctx:int) -> int =
  let target = k_get_u32_le(ctx, 16) in
  let stopped = k_get_u32_le(ctx, 20) in
  (done >= target || stopped != 0) ? done :
  let fd = k_get_u32_le(ctx, 0) in
  let buf = k_get_u64_le(ctx, 8) in
  let w = sys_write(fd, buf + done, target - done) in
  (w > 0 && w <= target - done) ? done + w :
  let _s = k_put_u32_le(ctx, 20, 2) in
  done + (_s & 0);

/// Writes all target bytes from buf to fd using scratch context ctx.
effect(mmap, write)
fn wcg_write_all(fd:int, buf:int, target:int, ctx:int) -> int =
  let _0 = k_put_u32_le(ctx, 0, fd) in
  let _1 = k_put_u64_le(ctx, 8, buf) in
  let _2 = buf_set_u64(ctx, 16, (target & 4294967295) | 0) in
  let put = iterate(wcg_write_step, 16, 0, ctx) in
  put + ((_0 + _1 + _2) & 0);

// Append one aligned WAL record into wal_buf at wal_off; returns next offset.
/// Appends a framed WAL record with CRC and sequence number to wal_buf.
effect(mmap)
fn wcg_append(wal_buf:int, wal_off_cap:int, op_seq:int, key_ptr:int, val_ptr:int, klen_vlen:int) -> int =
  let wal_off = ((wal_off_cap & 4294967295) << 32) >> 32 in
  let wal_cap = wal_off_cap >> 32 in
  let op_type = ((op_seq & 4294967295) << 32) >> 32 in
  let seq = op_seq >> 32 in
  let klen = ((klen_vlen & 4294967295) << 32) >> 32 in
  let vlen = klen_vlen >> 32 in
  let raw_sz = 28 + klen + vlen in
  let aligned_sz = std_kv_wal_rec_aligned_bytes(raw_sz) in
  (aligned_sz <= 0 || wal_off + aligned_sz > wal_cap) ? (0 - 1) :
  let rec = wal_buf + wal_off in
  let _c0 = k_memcpy(rec, 28, key_ptr, 0, klen) in
  let _c1 = k_memcpy(rec, 28 + klen, val_ptr, 0, vlen) in
  let crc0 = wcg_crc(rec + 28, klen + vlen, 17 + op_type + seq) in
  let _h0 = buf_set_u64(rec, 0, (kvc_magic() & 4294967295) | 4294967296) in
  let _h2 = buf_set_u64(rec, 8, (op_type & 4294967295) | ((seq & 4294967295) << 32)) in
  let _h4 = buf_set_u64(rec, 16, (klen & 4294967295) | ((vlen & 4294967295) << 32)) in
  let _h6 = k_put_u32_le(rec, 24, crc0) in
  (wal_off + aligned_sz) + ((_c0 + _c1 + _h0 + _h2 + _h4 + _h6) & 0);

/// Verifies framing, sequence continuity, and CRC of one WAL record.
effect(mmap)
fn wcg_verify_one(wal_buf:int, wal_off:int, file_sz:int, prev_seq:int) -> int =
  let rec = wal_buf + wal_off in
  let avail = file_sz - wal_off in
  avail < 28 ? 506 :
  let magic = k_get_u32_le(rec, 0) in
  let ver = k_get_u32_le(rec, 4) in
  let op = k_get_u32_le(rec, 8) in
  let seq = k_get_u32_le(rec, 12) in
  let klen = k_get_u32_le(rec, 16) in
  let vlen = k_get_u32_le(rec, 20) in
  let stored_crc = k_get_u32_le(rec, 24) in
  let actual_crc = (klen >= 0 && vlen >= 0 && 28 + klen + vlen <= avail) ?
    wcg_crc(rec + 28, klen + vlen, 17 + op + seq) : 0 in
  std_kv_wal_verify_record(magic, ((ver) & 65535) | (((op) & 255) << 16) | (((0) & 255) << 24), ((klen) & 65535) | (((vlen) & 65535) << 16), avail - 4, ((stored_crc) & 4294967295) | (((actual_crc) & 4294967295) << 32), ((prev_seq) & 4294967295) | (((seq) & 4294967295) << 32));

// Multi-record replay ctx:
//   +0=wal_buf(u64), +8=file_sz(u32), +12=off(u32),
//   +16=prev_seq(u32), +20=valid_cnt(u32), +24=halted(u32), +28=last_rc(u32)
/// Replays and validates the next WAL record during iterate.
effect(mmap)
fn wcg_replay_step_fn(acc:int, i:int, ctx:int) -> int =
  let halted = k_get_u32_le(ctx, 24) in
  let wal_buf = k_get_u64_le(ctx, 0) in
  let file_sz = k_get_u32_le(ctx, 8) in
  let off = k_get_u32_le(ctx, 12) in
  let prev_seq = k_get_u32_le(ctx, 16) in
  let at_eof = off >= file_sz ? 1 : 0 in
  let v_rc = (halted == 0 && at_eof == 0) ? wcg_verify_one(wal_buf, off, file_sz, prev_seq) : 0 in
  let rec = wal_buf + off in
  let klen = (halted == 0 && at_eof == 0 && v_rc == 0) ? k_get_u32_le(rec, 16) : 0 in
  let vlen = (halted == 0 && at_eof == 0 && v_rc == 0) ? k_get_u32_le(rec, 20) : 0 in
  let rec_sz = (halted == 0 && at_eof == 0 && v_rc == 0) ? std_kv_wal_rec_aligned_bytes(28 + klen + vlen) : 0 in
  let r_step = (halted == 0 && at_eof == 0 && v_rc == 0) ? std_kv_wal_replay_step(prev_seq, v_rc, 0, off, rec_sz, file_sz) : 5 in
  let do_halt = (halted == 1 || at_eof == 1 || v_rc != 0 || r_step != 1) ? 1 : 0 in
  let seq = do_halt == 0 ? k_get_u32_le(rec, 12) : prev_seq in
  let _no = do_halt == 0 ? k_put_u32_le(ctx, 12, off + rec_sz) : 0 in
  let _ps = do_halt == 0 ? k_put_u32_le(ctx, 16, seq) : 0 in
  let _vc = do_halt == 0 ? k_put_u32_le(ctx, 20, acc + 1) : 0 in
  let _lh = (halted == 0 && (at_eof == 1 || v_rc != 0 || r_step != 1)) ? k_put_u32_le(ctx, 24, 1) : 0 in
  let _lr = (halted == 0 && at_eof == 0 && (v_rc != 0 || r_step != 1)) ? k_put_u32_le(ctx, 28, v_rc != 0 ? v_rc : 507) : 0 in
  let next_acc = do_halt == 0 ? acc + 1 : acc in
  next_acc + ((_no + _ps + _vc + _lh + _lr) & 0);

/// Replays up to max_recs records from wal_buf up to file_sz bytes.
effect(mmap)
fn wcg_replay_all(wal_buf:int, file_sz:int, max_recs:int, ctx:int) -> int =
  let _0 = k_put_u64_le(ctx, 0, wal_buf) in
  let _1 = buf_set_u64(ctx, 8, (file_sz & 4294967295) | 0) in
  let _3 = buf_set_u64(ctx, 16, 0) in
  let _5 = buf_set_u64(ctx, 24, 0) in
  let cnt = iterate(wcg_replay_step_fn, max_recs, 0, ctx) in
  cnt + ((_0 + _1 + _3 + _5) & 0);

/// Writes/reopens only its own exclusively-created synthetic WAL fixture.
effect(mmap, openat, write, read, fsync, close, unlinkat) fn wcg_file_roundtrip(mem:int, wal_sz:int, path:int) -> int =
  let fdw = sys_openat(0 - 100, path, 655553, 384) in
  fdw < 0 ? 0 :
  let wn = wcg_write_all(fdw, mem + 1024, wal_sz, mem + 8192) in
  let fs = sys_fsync(fdw) in
  let cw = sys_close(fdw) in
  let fdr = (wn == wal_sz && fs == 0 && cw == 0) ? sys_openat(0 - 100, path, 655360, 0) : (0 - 1) in
  let rn = fdr >= 0 ? wcg_read_exact(fdr, mem + 4096, wal_sz, mem + 8192) : 0 in
  let cr = fdr >= 0 ? sys_close(fdr) : (0 - 1) in
  let clean = sys_unlinkat(0 - 100, path, 0) in
  let eq = rn == wal_sz ? wcg_bytes_eq(mem + 1024, mem + 4096, wal_sz, mem + 8256) : 0 in
  (wn == wal_sz && fs == 0 && cw == 0 && fdr >= 0 && rn == wal_sz && cr == 0 && clean == 0 && eq == 1) ? 1 : 0;

/// Attempt one exclusive private directory name; return exact length on success.
effect(mmap, mkdirat) fn wcg_dir_step(n:int, i:int, dir:int, scr:int, pid:int) -> int =
  n > 0 ? n :
  let a = k_put_u64_le(dir, 0, 3275074807475827759) in
  let b = k_put_u64_le(dir + (a & 0), 8, 7236281173032067447) in
  let c = k_put_u64_le(dir + (b & 0), 16, 2961972) in
  let o2 = k_put_i64(dir + (c & 0), 19, pid, scr) in
  let d = ksb(dir, o2, 45) in
  let o3 = k_put_i64(dir, o2 + 1 + (d & 0), i, scr) in
  let z = ksb(dir, o3, 0) in
  sys_mkdirat(0 - 100, dir + (z & 0), 448) == 0 ? o3 : 0;

/// No-argument gate uses bounded, exclusive private temporary directory creation.
effect(mmap, mkdirat, proc, openat, write, read, fsync, close, unlinkat) fn wcg_default_roundtrip(mem:int, wal_sz:int) -> int =
  let dir = mem + 8448 in
  let path = mem + 8704 in
  let scr = mem + 8960 in
  let pid = k_fx_getpid() in
  pid <= 0 ? 0 :
  let created = iterate(wcg_dir_step, 16, 0, dir, scr, pid) in
  created <= 0 ? 0 :
  let cp = k_memcpy(path, 0, dir, 0, created) in
  let a = k_put_u64_le(path + (cp & 0), created, 7809644666712713775) in
  let b = k_put_u64_le(path + (a & 0), created + 8, 1818326830) in
  let rt = wcg_file_roundtrip(mem, wal_sz, path + (b & 0)) in
  let clean = sys_unlinkat(0 - 100, dir + (rt & 0), 512) in
  (rt == 1 && clean == 0) ? 1 : 0;

/// Runs negative corruption tests to ensure damaged WAL records fail closed.
effect(mmap)
fn wcg_verify_neg(mem:int, w1:int, w2:int, wal_sz:int) -> int =
  // 1) Corrupt payload byte inside middle record (record 2)
  let orig_mid = kb(mem + 4096, w1 + 28) in
  let _cm = ksb(mem + 4096, w1 + 28, 255 - orig_mid) in
  let c1 = wcg_replay_all(mem + 4096, wal_sz, 8, mem + 8320) in
  let o1 = k_get_u32_le(mem + 8320, 12) in
  let h1 = k_get_u32_le(mem + 8320, 24) in
  let e1 = k_get_u32_le(mem + 8320, 28) in
  let _rm = ksb(mem + 4096, w1 + 28, orig_mid) in
  let mid_ok = (c1 == 1 && o1 == w1 && h1 == 1 && e1 != 0) ? 1 : 0 in
  // 2) Corrupt magic byte inside record 1 header
  let orig_hdr = kb(mem + 4096, 0) in
  let _ch = ksb(mem + 4096, 0, 255 - orig_hdr) in
  let c2 = wcg_replay_all(mem + 4096, wal_sz, 8, mem + 8320) in
  let o2 = k_get_u32_le(mem + 8320, 12) in
  let e2 = k_get_u32_le(mem + 8320, 28) in
  let _rh = ksb(mem + 4096, 0, orig_hdr) in
  let hdr_ok = (c2 == 0 && o2 == 0 && e2 != 0) ? 1 : 0 in
  // 3) Truncate journal mid-record 3
  let c3 = wcg_replay_all(mem + 4096, w2 + 12, 8, mem + 8320) in
  let o3 = k_get_u32_le(mem + 8320, 12) in
  let e3 = k_get_u32_le(mem + 8320, 28) in
  let tr_ok = (c3 == 2 && o3 == w2 && e3 != 0) ? 1 : 0 in
  (mid_ok == 1 && hdr_ok == 1 && tr_ok == 1) ? 1 + ((_cm + _rm + _ch + _rh) & 0) : 0;

/// Executes the full WAL cold restart roundtrip and negative integrity gate.
effect(mmap, openat, write, read, fsync, close, unlinkat, exit_group, mkdirat, proc) fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  (argc != 1 && argc != 2) ? 11 :
  let mem = sys_mmap_rw(16384) in
  mem <= 0 ? 10 :
  let _ai = arena_init(mem, 16384) in
  let _k0 = k_put_u32_le(mem, 256, 7040363) in
  let _v0 = k_put_u64_le(mem, 288, 32550529888022881) in
  let w1 = wcg_append(mem + 1024, (((0) & 4294967295) | (((2048) & 4294967295) << 32)), (((2) & 4294967295) | (((1) & 4294967295) << 32)), mem + 256, mem + 288, (((3) & 4294967295) | (((7) & 4294967295) << 32))) in
  let w2 = w1 > 0 ? wcg_append(mem + 1024, (((w1) & 4294967295) | (((2048) & 4294967295) << 32)), (((2) & 4294967295) | (((2) & 4294967295) << 32)), mem + 256, mem + 288, (((3) & 4294967295) | (((7) & 4294967295) << 32))) : 0 in
  let w3 = w2 > w1 ? wcg_append(mem + 1024, (((w2) & 4294967295) | (((2048) & 4294967295) << 32)), (((2) & 4294967295) | (((3) & 4294967295) << 32)), mem + 256, mem + 288, (((3) & 4294967295) | (((7) & 4294967295) << 32))) : 0 in
  let rt = w3 > w2 ? (argc == 1 ? wcg_default_roundtrip(mem, w3) : wcg_file_roundtrip(mem, w3, cli_argv_ptr(1))) : 0 in
  let ok_cnt = rt == 1 ? wcg_replay_all(mem + 4096, w3, 8, mem + 8320) : 0 in
  let ok_off = k_get_u32_le(mem + 8320, 12) in
  let ok_rc = k_get_u32_le(mem + 8320, 28) in
  let neg_ok = ok_cnt == 3 ? wcg_verify_neg(mem, w1, w2, w3) : 0 in
  (rt == 1 && ok_cnt == 3 && ok_off == w3 && ok_rc == 0 && neg_ok == 1) ?
    let _w = sys_write(1, "GS_WAL_COLD42=PASS write_fsync_close_reopen=OK replay=3/3 mid_neg=OK hdr_neg=OK trunc_neg=OK zero_libc=1\n", 105) in
    0 + ((_w + _ai + _k0 + _v0) & 0) :
  let _f = sys_write(1, "GS_WAL_COLD42=FAIL\n", 19) in
  1 + ((_f + _ai + _k0 + _v0) & 0);
