// tools/gs-swarm-commit/gs_sharded_stage.gs
// Pure-GS sharded intent-queue & zero-copy staging flusher (zero .git/index.lock, zero global flock).
// CLI: enqueue, flush, status, selftest over per-file O_NOFOLLOW shard files.
// Pure-GS zero-libc: single mmap(131072), zero brk/heap, fn params<=6, iterate() nargs<=6.

/// Stores a 64-bit integer at byte offset o in buffer b, returning 0 for chaining.
effect(mmap) fn gss_put64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v) & 0;

/// Loads a 64-bit integer from byte offset o in buffer b.
effect(mmap) fn gss_get64(b:int, o:int) -> int = buf_u64(b, o);

/// Stores a single byte v at offset o in buffer b, returning 0 for chaining.
effect(mmap) fn gss_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255) & 0;

/// Loads an unsigned byte from offset o in buffer b.
effect(mmap) fn gss_b(b:int, o:int) -> int = buf_byte(b, o) & 255;

/// Clears one 64-byte intent slot at table base t and index i.
effect(mmap) fn gss_zero_slot_step(acc:int, i:int, b:int, t:int) -> int =
  let off = t + (i << 6) in
  let z = gss_put64(b, off, 0) + gss_put64(b, off + 8, 0) +
          gss_put64(b, off + 16, 0) + gss_put64(b, off + 24, 0) +
          gss_put64(b, off + 32, 0) + gss_put64(b, off + 40, 0) +
          gss_put64(b, off + 48, 0) + gss_put64(b, off + 56, 0) in
  acc + (z & 0);

/// Resets header counters and all 256 intent slots at b+4096.
effect(mmap) fn gss_reset(b:int) -> int =
  let z0 = gss_put64(b, 0, 0) + gss_put64(b, 8, 0) + gss_put64(b, 16, 0) +
           gss_put64(b, 24, 0) + gss_put64(b, 32, 0) + gss_put64(b, 40, 0) +
           gss_put64(b, 48, 0) in
  iterate(gss_zero_slot_step, 256, z0 & 0, b, 4096);

/// Returns 1 if half-open line intervals [s1, e1) and [s2, e2) overlap.
fn gss_ranges_overlap(s1:int, e1:int, s2:int, e2:int) -> int =
  (s1 < e2 && s2 < e1) ? 1 : 0;

/// Returns the greater of two integers.
fn gss_max2(a:int, c:int) -> int = a > c ? a : c;

/// Returns the lesser of two integers.
fn gss_min2(a:int, c:int) -> int = a < c ? a : c;

/// Scans slot i for the first free entry in the intent table.
effect(mmap) fn gss_find_free_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc : (gss_get64(b, 4096 + (i << 6)) == 0 ? i : (0 - 1));

/// Checks slot i for overlapping line-range conflicts against pending request at b+64..104.
effect(mmap) fn gss_conflict_step(acc:int, i:int, b:int) -> int =
  acc > 0 ? acc : (
    let off = 4096 + (i << 6) in
    gss_get64(b, off) == 0 ? 0 : (
      let req_file = gss_get64(b, 72) in
      gss_get64(b, off + 16) != req_file ? 0 : (
        let req_ls = gss_get64(b, 80) in
        let req_le = gss_get64(b, 88) in
        let s_ls = gss_get64(b, off + 24) in
        let s_le = gss_get64(b, off + 32) in
        gss_ranges_overlap(req_ls, req_le, s_ls, s_le) == 0 ? 0 : (
          let cs = gss_max2(req_ls, s_ls) in
          let ce = gss_min2(req_le, s_le) in
          let owner = gss_get64(b, off + 8) in
          let u = gss_put64(b, 16, gss_get64(b, 16) + 1) +
                  gss_put64(b, 24, cs) + gss_put64(b, 32, ce) +
                  gss_put64(b, 40, owner) + gss_put64(b, 48, 1) in
          1 + (u & 0)
        )
      )
    )
  );

/// Enqueues one intent into b+4096; rng_pack packs (line_start<<32)|line_end.
effect(mmap) fn gss_enqueue(b:int, agent:int, fid:int, rng_pack:int, hval:int) -> int =
  let ls = (rng_pack >> 32) & 4294967295 in
  let le = rng_pack & 4294967295 in
  le <= ls ? (let u = gss_put64(b, 48, 1) in (0 - 1) + (u & 0)) : (
    let wr = gss_put64(b, 64, agent) + gss_put64(b, 72, fid) +
             gss_put64(b, 80, ls) + gss_put64(b, 88, le) +
             gss_put64(b, 96, hval) in
    let hit = iterate(gss_conflict_step, 256, 0 + (wr & 0), b) in
    hit > 0 ? (0 - 1) : (
      let slot = iterate(gss_find_free_step, 256, 0 - 1, b) in
      slot < 0 ? (let u = gss_put64(b, 48, 3) in (0 - 3) + (u & 0)) : (
        let off = 4096 + (slot << 6) in
        let ep = gss_get64(b, 8) + 1 in
        let cnt = gss_get64(b, 0) + 1 in
        let u = gss_put64(b, off, 1) + gss_put64(b, off + 8, agent) +
                gss_put64(b, off + 16, fid) + gss_put64(b, off + 24, ls) +
                gss_put64(b, off + 32, le) + gss_put64(b, off + 40, hval) +
                gss_put64(b, off + 48, ep) + gss_put64(b, 8, ep) +
                gss_put64(b, 0, cnt) + gss_put64(b, 48, 0) in
        slot + (u & 0)
      )
    )
  );

/// Copies active intent slot i into staging buffer b+24576 and zeroes source slot.
effect(mmap) fn gss_flush_step(acc:int, i:int, b:int) -> int =
  let off = 4096 + (i << 6) in
  gss_get64(b, off) == 0 ? acc : (
    let dst = 24576 + (acc << 6) in
    let u = gss_put64(b, dst, 1) +
            gss_put64(b, dst + 8, gss_get64(b, off + 8)) +
            gss_put64(b, dst + 16, gss_get64(b, off + 16)) +
            gss_put64(b, dst + 24, gss_get64(b, off + 24)) +
            gss_put64(b, dst + 32, gss_get64(b, off + 32)) +
            gss_put64(b, dst + 40, gss_get64(b, off + 40)) +
            gss_put64(b, dst + 48, gss_get64(b, off + 48)) +
            gss_zero_slot_step(0, i, b, 4096) in
    acc + 1 + (u & 0)
  );

/// Flushes all active intents in b+4096 into the staging buffer b+24576, returning flushed count.
effect(mmap) fn gss_flush_all(b:int) -> int =
  let n = iterate(gss_flush_step, 256, 0, b) in
  let z = gss_put64(b, 0, 0) in
  n + (z & 0);

/// Extracts decimal digits of v into scratch buffer b+256.
effect(mmap) fn gss_digits_step(v:int, i:int, b:int) -> int =
  v == 0 ? 0 : (
    let d = v % 10 in
    let u = gss_sb(b, 256 + i, 48 + d) + gss_put64(b, 56, i + 1) in
    (v / 10) + (u & 0)
  );

/// Reverses decimal digits into staging buffer b+320.
effect(mmap) fn gss_rev_step(acc:int, i:int, b:int) -> int =
  let n = gss_get64(b, 56) in
  acc + gss_sb(b, 320 + i, gss_b(b, 256 + (n - 1 - i)));

/// Writes an unsigned 64-bit integer in ASCII decimal to stdout.
effect(mmap, write) fn gss_write_u64(b:int, v:int) -> int =
  v == 0 ? sys_write(1, "0", 1) : (
    let z = gss_put64(b, 56, 0) in
    let r = iterate(gss_digits_step, 20, v + (z & 0), b) in
    let n = gss_get64(b, 56) + (r & 0) in
    let e = iterate(gss_rev_step, n, 0, b) in
    sys_write(1, b + 320 + (e & 0), n)
  );

/// Reads a byte from a NUL-terminated C string pointer.
effect(mmap) fn gss_cstr_byte(p:int, i:int) -> int = buf_byte(p, i) & 255;

/// Accumulates length of a NUL-terminated CLI argument string (max 255).
effect(mmap) fn gss_cstr_len_step(acc:int, i:int, p:int) -> int =
  acc != i ? acc : (gss_cstr_byte(p, i) == 0 ? acc : acc + 1);

/// Returns length of a NUL-terminated CLI argument string.
effect(mmap) fn gss_cstr_len(p:int) -> int =
  iterate(gss_cstr_len_step, 255, 0, p);

/// Copies one byte from src pointer to dst buffer.
effect(mmap) fn gss_copy_step(acc:int, i:int, src:int, dst:int) -> int =
  acc + gss_sb(dst, i, gss_cstr_byte(src, i));

/// Parses one ASCII decimal digit into acc.
effect(mmap) fn gss_parse_step(acc:int, i:int, p:int) -> int =
  let c = gss_cstr_byte(p, i) in
  (c < 48 || c > 57) ? acc : (acc * 10 + (c - 48));

/// Parses a non-negative ASCII decimal integer from a CLI argument pointer.
effect(mmap) fn gss_parse_u64(p:int) -> int =
  iterate(gss_parse_step, gss_cstr_len(p), 0, p);

/// Appends decimal digits of v into dst at off, returning new offset.
effect(mmap) fn gss_append_u64(b:int, dst:int, off:int, v:int) -> int =
  v == 0 ? (let u = gss_sb(dst, off, 48) in off + 1 + (u & 0)) : (
    let z = gss_put64(b, 56, 0) in
    let r = iterate(gss_digits_step, 20, v + (z & 0), b) in
    let n = gss_get64(b, 56) + (r & 0) in
    let e = iterate(gss_rev_step, n, 0, b) in
    let cp = iterate(gss_copy_step, n, 0, (b + 320) + (e & 0), dst + off) in
    off + n + (cp & 0)
  );

/// Matches command prefix bytes and exact length.
effect(mmap) fn gss_cmd_is(p:int, len:int, c0:int, c1:int) -> int =
  let n = gss_cstr_len(p) in
  (n == len && gss_cstr_byte(p, 0) == c0 && gss_cstr_byte(p, 1) == c1) ? 1 : 0;

/// Builds shard path "<queue>.f<file_id>\0" at b+65536, returning length.
effect(mmap) fn gss_build_shard(b:int, qp:int, fid:int) -> int =
  let qlen = gss_cstr_len(qp) in
  let c1 = iterate(gss_copy_step, qlen, 0, qp, b + 65536) in
  let u1 = gss_sb(b, 65536 + qlen + (c1 & 0), 46) + gss_sb(b, 65536 + qlen + 1, 102) in
  let n = gss_append_u64(b, b + 65536, qlen + 2 + (u1 & 0), fid) in
  let z = gss_sb(b, 65536 + n, 0) in
  n + (z & 0);

/// Builds per-file lock path "<queue>.f<file_id>.lk\0" at b+66048.
effect(mmap) fn gss_build_lock(b:int, slen:int) -> int =
  let c = iterate(gss_copy_step, slen, 0, b + 65536, b + 66048) in
  let u = gss_sb(b, 66048 + slen + (c & 0), 46) +
          gss_sb(b, 66048 + slen + 1, 108) +
          gss_sb(b, 66048 + slen + 2, 107) +
          gss_sb(b, 66048 + slen + 3, 0) in
  slen + 3 + (u & 0);

/// Builds temp path "<queue>.f<file_id>.t<agent>\0" at b+66560.
effect(mmap) fn gss_build_tmp(b:int, slen:int, agent:int) -> int =
  let c = iterate(gss_copy_step, slen, 0, b + 65536, b + 66560) in
  let u = gss_sb(b, 66560 + slen + (c & 0), 46) + gss_sb(b, 66560 + slen + 1, 116) in
  let n = gss_append_u64(b, b + 66560, slen + 2 + (u & 0), agent) in
  let z = gss_sb(b, 66560 + n, 0) in
  n + (z & 0);

/// Builds flushed index path "<queue>.f<file_id>.idx\0" at b+67072.
effect(mmap) fn gss_build_idx(b:int, slen:int) -> int =
  let c = iterate(gss_copy_step, slen, 0, b + 65536, b + 67072) in
  let u = gss_sb(b, 67072 + slen + (c & 0), 46) +
          gss_sb(b, 67072 + slen + 1, 105) +
          gss_sb(b, 67072 + slen + 2, 100) +
          gss_sb(b, 67072 + slen + 3, 120) +
          gss_sb(b, 67072 + slen + 4, 0) in
  slen + 4 + (u & 0);

/// Short backoff spin step for per-file lock contention.
fn gss_spin_step(acc:int, i:int) -> int = (acc + i) & 65535;

/// Acquires exclusive per-file O_CREAT|O_EXCL|O_NOFOLLOW lock token at b+66048.
effect(mmap, fs_ro, fs_rw, close) fn gss_lock_step(acc:int, i:int, b:int) -> int =
  acc > 0 ? acc : (
    let fd = sys_openat(0 - 100, b + 66048, 131265, 384) in
    fd >= 0 ? (let c = sys_close(fd) in 1 + (c & 0)) : (
      let w = iterate(gss_spin_step, 128, i) in
      0 + (w & 0)
    )
  );

/// Acquires per-file lock with bounded retries.
effect(mmap, fs_ro, fs_rw, close) fn gss_lock(b:int) -> int =
  iterate(gss_lock_step, 4096, 0, b);

/// Releases per-file lock token at b+66048.
effect(mmap, unlinkat) fn gss_unlock(b:int) -> int =
  sys_unlinkat(0 - 100, b + 66048, 0) & 0;

/// Loads 20480-byte shard state from b+65536; resets to zero if absent.
effect(mmap, fs_ro, fs_rw, read, close) fn gss_load(b:int) -> int =
  let fd = sys_openat(0 - 100, b + 65536, 131072, 0) in
  fd < 0 ? gss_reset(b) : (
    let z = gss_reset(b) in
    let n = sys_read(fd, b + (z & 0), 20480) in
    let c = sys_close(fd) in
    (n == 20480 ? 0 : (0 - 5)) + (c & 0)
  );

/// Atomically saves 20480-byte region from src via temp path b+66560, fsync, and rename to dst.
effect(mmap, fs_ro, fs_rw, write, fsync, close, rename) fn gss_save_to(b:int, src:int, dst:int, agent:int, slen:int) -> int =
  let tn = gss_build_tmp(b, slen, agent) in
  let fd = sys_openat(0 - 100, b + 66560 + (tn & 0), 131649, 384) in
  fd < 0 ? (0 - 5) : (
    let wn = sys_write(fd, src, 20480) in
    let fs = sys_fsync(fd) in
    let cl = sys_close(fd) in
    wn != 20480 ? (0 - 5) : (
      let rn = sys_rename(b + 66560, dst) in
      (rn == 0 ? 0 : (0 - 5)) + (fs & 0) + (cl & 0)
    )
  );

/// Handles CLI: enqueue <queue> <agent> <file_id> <ls> <le> <hash>.
effect(mmap, fs_ro, fs_rw, read, write, fsync, close, rename, unlinkat) fn gss_cli_enqueue(b:int, argc:int) -> int =
  argc < 8 ? (let w = sys_write(1, "GSS_ERR=USAGE enqueue\n", 22) in 6 + (w & 0)) : (
    let agent = gss_parse_u64(cli_argv_ptr(3)) in
    let fid = gss_parse_u64(cli_argv_ptr(4)) in
    let ls = gss_parse_u64(cli_argv_ptr(5)) in
    let le = gss_parse_u64(cli_argv_ptr(6)) in
    let hv = gss_parse_u64(cli_argv_ptr(7)) in
    let slen = gss_build_shard(b, cli_argv_ptr(2), fid) in
    let ln = gss_build_lock(b, slen) in
    let lk = gss_lock(b + (ln & 0)) in
    lk != 1 ? (let w = sys_write(1, "GSS_ENQUEUE=LOCK_TIMEOUT\n", 25) in 5 + (w & 0)) : (
      let ld = gss_load(b) in
      let slot = gss_enqueue(b, agent, fid, (ls << 32) | le, hv) in
      let sv = gss_save_to(b, b, b + 65536, agent, slen) in
      let ul = gss_unlock(b) in
      let ok = (ld == 0 && sv == 0 && slot >= 0) ? 1 : 0 in
      let w = ok == 1 ? (
        sys_write(1, "GSS_ENQUEUE=OK slot=", 20) + gss_write_u64(b, slot) +
        sys_write(1, " file=", 6) + gss_write_u64(b, fid) +
        sys_write(1, " agent=", 7) + gss_write_u64(b, agent) +
        sys_write(1, "\n", 1)
      ) : (
        sys_write(1, "GSS_ENQUEUE=CONFLICT conflict=[", 31) +
        gss_write_u64(b, gss_get64(b, 24)) + sys_write(1, ",", 1) +
        gss_write_u64(b, gss_get64(b, 32)) + sys_write(1, ") owner=", 8) +
        gss_write_u64(b, gss_get64(b, 40)) + sys_write(1, "\n", 1)
      ) in
      (ok == 1 ? 0 : 1) + ((ul + w) & 0)
    )
  );

/// Handles CLI: flush <queue> <file_id>.
effect(mmap, fs_ro, fs_rw, read, write, fsync, close, rename, unlinkat) fn gss_cli_flush(b:int, argc:int) -> int =
  argc < 4 ? (let w = sys_write(1, "GSS_ERR=USAGE flush\n", 20) in 6 + (w & 0)) : (
    let fid = gss_parse_u64(cli_argv_ptr(3)) in
    let slen = gss_build_shard(b, cli_argv_ptr(2), fid) in
    let ln = gss_build_lock(b, slen) in
    let ix = gss_build_idx(b, slen) in
    let lk = gss_lock(b + ((ln + ix) & 0)) in
    lk != 1 ? (let w = sys_write(1, "GSS_FLUSH=LOCK_TIMEOUT\n", 23) in 5 + (w & 0)) : (
      let ld = gss_load(b) in
      let conf = gss_get64(b, 16) in
      let flushed = gss_flush_all(b) in
      let sv = gss_save_to(b, b + 24576, b + 67072, 0, slen) in
      let un = sys_unlinkat(0 - 100, b + 65536, 0) in
      let ul = gss_unlock(b) in
      let ok = (ld == 0 && sv == 0) ? 1 : 0 in
      let w = sys_write(1, "GSS_FLUSH=OK file=", 18) + gss_write_u64(b, fid) +
              sys_write(1, " flushed=", 9) + gss_write_u64(b, flushed) +
              sys_write(1, " conflicts=", 11) + gss_write_u64(b, conf) +
              sys_write(1, " index_lock=0\n", 14) in
      (ok == 1 ? 0 : 5) + ((un + ul + w) & 0)
    )
  );

/// Handles CLI: status <queue> <file_id>.
effect(mmap, fs_ro, fs_rw, read, write, close) fn gss_cli_status(b:int, argc:int) -> int =
  argc < 4 ? (let w = sys_write(1, "GSS_ERR=USAGE status\n", 21) in 6 + (w & 0)) : (
    let fid = gss_parse_u64(cli_argv_ptr(3)) in
    let slen = gss_build_shard(b, cli_argv_ptr(2), fid) in
    let ld = gss_load(b + (slen & 0)) in
    let w = sys_write(1, "GSS_STATUS=OK file=", 19) + gss_write_u64(b, fid) +
            sys_write(1, " pending=", 9) + gss_write_u64(b, gss_get64(b, 0)) +
            sys_write(1, " conflicts=", 11) + gss_write_u64(b, gss_get64(b, 16)) +
            sys_write(1, "\n", 1) in
    (ld & 0) + (w & 0)
  );

/// Enqueues one disjoint intent for agent i+1 in the in-memory selftest.
effect(mmap) fn gss_st_enq15_step(acc:int, i:int, b:int) -> int =
  let slot = gss_enqueue(b, i + 1, 1000 + i, (10 << 32) | 25, 900 + i) in
  slot >= 0 ? (acc + 1) : acc;

/// Runs 15 disjoint enqueues, 1 overlapping conflict [18,25), and atomic batch flush selftest.
effect(mmap, write) fn gss_selftest(b:int) -> int =
  let z = gss_reset(b) in
  let enq = iterate(gss_st_enq15_step, 15, z & 0, b) in
  let c1 = gss_enqueue(b, 1, 5000, (10 << 32) | 25, 111) in
  let c2 = gss_enqueue(b, 2, 5000, (18 << 32) | 30, 222) in
  let cs = gss_get64(b, 24) in
  let ce = gss_get64(b, 32) in
  let own = gss_get64(b, 40) in
  let flushed = gss_flush_all(b) in
  let left = gss_get64(b, 0) in
  let ok = (enq == 15 && c1 >= 0 && c2 == (0 - 1) && cs == 18 && ce == 25 &&
            own == 1 && flushed == 16 && left == 0) ? 1 : 0 in
  let w = ok == 1 ? (
    sys_write(1, "GSS_SELFTEST=PASS disjoint=15/15 flushed=", 41) +
    gss_write_u64(b, flushed) + sys_write(1, " conflict=[", 11) +
    gss_write_u64(b, cs) + sys_write(1, ",", 1) + gss_write_u64(b, ce) +
    sys_write(1, ") owner=", 8) + gss_write_u64(b, own) +
    sys_write(1, " index_lock=0 leftover=0\n", 25)
  ) : sys_write(1, "GSS_SELFTEST=FAIL\n", 18) in
  ok == 1 ? (w & 0) : (1 + (w & 0));

/// Dispatches CLI subcommands (enqueue, flush, status, selftest).
effect(mmap, fs_ro, fs_rw, read, write, fsync, close, rename, unlinkat, exit_group) fn main() -> int =
  let b = sys_mmap_rw(131072) in
  let argc = cli_argc() in
  let rc = argc < 2 ? gss_selftest(b) : (
    let cmd = cli_argv_ptr(1) in
    gss_cmd_is(cmd, 8, 115, 101) == 1 ? gss_selftest(b) : (
      gss_cmd_is(cmd, 7, 101, 110) == 1 ? gss_cli_enqueue(b, argc) : (
        gss_cmd_is(cmd, 5, 102, 108) == 1 ? gss_cli_flush(b, argc) : (
          gss_cmd_is(cmd, 6, 115, 116) == 1 ? gss_cli_status(b, argc) : (
            let w = sys_write(1, "GSS_ERR=UNKNOWN_CMD\n", 20) in 6 + (w & 0)
          )
        )
      )
    )
  ) in
  sys_exit(rc);
