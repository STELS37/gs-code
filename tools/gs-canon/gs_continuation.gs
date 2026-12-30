// Module: tools/gs-canon/gs_continuation.gs
// Role: Pure-GS zero-libc Continuation & Swarm Handoff Ledger v2 CLI (v1/v2 owner_lock, depends_on).
// Returns: Exit code 0 on passing --selftest/check/next/claim/release; non-zero on schema/lock failure.
// Effects: Reads JSONL ledger paths and performs atomic unlock/claim rewrites via gs_ob_common.gs; zero libc.
// Safety: Fail-closed schema verification, depends_on gate, owner check, and lock TTL validation.
// Invariants: DET=1 zero_libc=1 ELF64, fn params <= 6, iterate() nargs <= 6; comment-only doc upgrade.
import "gs_ob_common.gs"
// tools/gs-canon/gs_continuation.gs
// Pure-GS Zero-Libc Continuation & Swarm Handoff Ledger v2 (DET=1, zero_libc=1)
// Backward-compatible with v1 records; supports v2 owner_lock, depends_on, acceptance.
// Subcommands:
//   --selftest                                    (positive v1/v2 & negative validation)
//   check <jsonl_path>                            (fail-closed schema/structure verification)
//   next <jsonl_path>                             (print active/queued items: id | status | next_step)
//   claim <jsonl_path> <id> <agent> <ttl> <now>   (fail-closed lock + depends_on gate + atomic rewrite)
//   release <jsonl_path> <id> <agent> <now>       (fail-closed owner check + unlock rewrite)
//   add-idea <jsonl_path> <id> <next_step> <ver>  (fail-closed dup-id check + append v2 idea)

import "std/slice.gs"

// Memory layout inside mmap region (2228224 bytes):
//   st + 0 .. 511       : 64 i64 slots
//   st + 512 .. 1023    : digit scratch buffer
//   st + 1024 .. 65535  : stdout output buffer (slot 0 = ob_len, max 60000)
//   st + 65536 .. +1MB  : input file buffer (max 1048576)
//   st + 1114112 .. +1MB: rewrite output buffer (slot 30 = wb_len, max 1048576)






/// gs_continuation: wb put (st, b) -> int =.
fn wb_put(st:int, b:int) -> int =
  let n = sget(st, 30) in
  n >= 1048500 ? st :
  let u = wr_b(st + 1114112, n, b) in
  sset(st + (u & 0), 30, n + 1);

/// gs_continuation: wb put4 (st, a, b, c, ...) -> int =.
fn wb_put4(st:int, a:int, b:int, c:int, d:int) -> int =
  wb_put(wb_put(wb_put(wb_put(st, a), b), c), d);

/// gs_continuation: wb emit rev step (acc, i, st) -> int =.
fn wb_emit_rev_step(acc:int, i:int, st:int) -> int =
  let cnt = sget(st, 1) in
  let idx = cnt - 1 - i in
  let u = wb_put(st, ub(st, 512 + idx)) in
  acc + (u & 0);

/// gs_continuation: wb put int (st, v) -> int =.
fn wb_put_int(st:int, v:int) -> int =
  v == 0 ? wb_put(st, 48) :
  let s0 = v < 0 ? wb_put(st, 45) : st in
  let av = v < 0 ? (0 - v) : v in
  let s1 = sset(s0, 1, 0) in
  let r0 = iterate(rev_digit_step, 22, av, s1) in
  let cnt = sget(s1 + (r0 & 0), 1) in
  let r1 = iterate(wb_emit_rev_step, cnt, 0, s1) in
  s1 + (r1 & 0);

/// gs_continuation: wb copy cstr step (acc, i, st) -> int =.
fn wb_copy_cstr_step(acc:int, i:int, st:int) -> int =
  sget(st, 32) != 0 ? acc :
  let b = ub(sget(st, 31), i) in
  b == 0 ? (let u = sset(st, 32, 1) in acc + (u & 0)) :
  let u = wb_put(st, b) in acc + (u & 0);

/// gs_continuation: wb put cstr (st, ptr) -> int =.
fn wb_put_cstr(st:int, ptr:int) -> int =
  let s0 = sset(sset(st, 31, ptr), 32, 0) in
  let r = iterate(wb_copy_cstr_step, 4096, 0, s0) in
  s0 + (r & 0);

/// gs_continuation: wb copy buf step (acc, i, st) -> int =.
fn wb_copy_buf_step(acc:int, i:int, st:int) -> int =
  let off = sget(st, 33) + i in
  let u = wb_put(st, ub(st + 65536, off)) in
  acc + (u & 0);

/// gs_continuation: wb put buf (st, off, len) -> int =.
fn wb_put_buf(st:int, off:int, len:int) -> int =
  len <= 0 ? st :
  let s0 = sset(st, 33, off) in
  let r = iterate(wb_copy_buf_step, len, 0, s0) in
  s0 + (r & 0);

/// gs_continuation: ob copy cstr step (acc, i, st) -> int =.
fn ob_copy_cstr_step(acc:int, i:int, st:int) -> int =
  sget(st, 32) != 0 ? acc :
  let b = ub(sget(st, 31), i) in
  b == 0 ? (let u = sset(st, 32, 1) in acc + (u & 0)) :
  let u = ob_put(st, b) in acc + (u & 0);

/// gs_continuation: gcnt ob put cstr (st, ptr) -> int =.
fn gcnt_ob_put_cstr(st:int, ptr:int) -> int =
  let s0 = sset(sset(st, 31, ptr), 32, 0) in
  let r = iterate(ob_copy_cstr_step, 1024, 0, s0) in
  s0 + (r & 0);

// Read file into st + 65536 (max 1048576 B). Slots: 2=fd, 3=eof
/// gs_continuation: read fd step (acc, i, st) -> int =.
effect(read, mmap)
fn read_fd_step(acc:int, i:int, st:int) -> int =
  sget(st, 3) != 0 ? acc :
  acc >= 1048576 ? (let u = sset(st, 3, 1) in acc + (u & 0)) :
  let rem = 1048576 - acc in
  let chunk = rem > 65536 ? 65536 : rem in
  let n = sys_read(sget(st, 2), st + 65536 + acc, chunk) in
  n <= 0 ? (let u = sset(st, 3, 1) in acc + (u & 0)) : (n > chunk ? (let u = sset(st, 3, 1) in acc + (u & 0)) : acc + n);

/// gs_continuation: read file (st, path) -> int =.
effect(openat, read, close, mmap)
fn read_file(st:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) :
  let s0 = sset(sset(st, 2, fd), 3, 0) in
  let n = iterate(read_fd_step, 32, 0, s0) in
  let cl = sys_close(fd + (n & 0)) in
  n + (cl & 0);

// Auxiliary memory layout (st + 2228224..2359295):
//   nodes[1024]     @ st + 2228224 (32 B each: +0 id_off, +8 id_len, +16 deps_s, +24 deps_e)
//   color[1024]     @ st + 2260992 (1 B each: 0=unvisited, 1=visiting, 2=done)
//   dfs_stack[1024] @ st + 2262016 (16 B each: +0 node_idx, +8 next_dep_pos)
//   lock_path[4096] @ st + 2278400
//   tmp_path[4096]  @ st + 2282496
//   aux[128]        @ st + 2286592 (i64 slots)
//     0=lock_fd, 1=node_count, 2=cycle_found, 3=dfs_sp, 4=gc_cleaned, 5=gc_now_ts,
//     6=gc_ls, 7=path_off, 8=src_ptr, 9=dst_ptr, 10=match_idx, 11=match_off,
//     12=match_len, 13=saved_ls, 14=saved_le, 15=build_ls, 16=file_n, 17=done_flag

/// gs_continuation: aget [effect(pure, mmap)] (st, idx) -> int = sget(st + 2286592, idx);.
effect(pure, mmap) fn aget(st:int, idx:int) -> int = sget(st + 2286592, idx);
/// gs_continuation: aset [effect(pure, mmap)] (st, idx, val) -> int =.
effect(pure, mmap) fn aset(st:int, idx:int, val:int) -> int =
  let u = sset(st + 2286592, idx, val) in
  st + (u & 0);

/// gs_continuation: dst put b (st, b) -> int =.
fn dst_put_b(st:int, b:int) -> int =
  let o = aget(st, 7) in
  o >= 4090 ? st :
  let u = wr_b(aget(st, 9), o, b) in
  aset(st + (u & 0), 7, o + 1);

/// gs_continuation: dst copy cstr step (acc, i, st) -> int =.
fn dst_copy_cstr_step(acc:int, i:int, st:int) -> int =
  aget(st, 17) != 0 ? acc :
  let b = ub(aget(st, 8), i) in
  b == 0 ? (let u = aset(st, 17, 1) in acc + (u & 0)) :
  let u = dst_put_b(st, b) in acc + (u & 0);

/// gs_continuation: dst put cstr (st, ptr) -> int =.
fn dst_put_cstr(st:int, ptr:int) -> int =
  let s0 = aset(aset(st, 8, ptr), 17, 0) in
  let r = iterate(dst_copy_cstr_step, 4000, 0, s0) in
  s0 + (r & 0);

/// gs_continuation: dst emit rev step (acc, i, st) -> int =.
fn dst_emit_rev_step(acc:int, i:int, st:int) -> int =
  let cnt = sget(st, 1) in
  let idx = cnt - 1 - i in
  let u = dst_put_b(st, ub(st, 512 + idx)) in
  acc + (u & 0);

/// gs_continuation: dst put uint (st, v) -> int =.
fn dst_put_uint(st:int, v:int) -> int =
  v <= 0 ? dst_put_b(st, 48) :
  let s1 = sset(st, 1, 0) in
  let r0 = iterate(rev_digit_step, 22, v, s1) in
  let cnt = sget(s1 + (r0 & 0), 1) in
  let r1 = iterate(dst_emit_rev_step, cnt, 0, s1) in
  s1 + (r1 & 0);

/// gs_continuation: gcnt build lock path (st, path) -> int =.
fn gcnt_build_lock_path(st:int, path:int) -> int =
  let s0 = aset(aset(st, 9, st + 2278400), 7, 0) in
  let s1 = dst_put_cstr(s0, path) in
  let s2 = dst_put_b(dst_put_b(dst_put_b(dst_put_b(dst_put_b(s1, 46), 108), 111), 99), 107) in
  let s3 = dst_put_b(s2, 0) in
  st + 2278400 + (s3 & 0);

/// gs_continuation: build tmp path (st, path) -> int =.
effect(getpid, mmap)
fn build_tmp_path(st:int, path:int) -> int =
  let pid = sys_getpid() in
  let s0 = aset(aset(st, 9, st + 2282496), 7, 0) in
  let s1 = dst_put_cstr(s0, path) in
  let s2 = dst_put_b(dst_put_b(dst_put_b(dst_put_b(dst_put_b(s1, 46), 116), 109), 112), 46) in
  let s3 = dst_put_uint(s2, pid) in
  let s4 = dst_put_b(s3, 0) in
  st + 2282496 + (s4 & 0);

/// gs_continuation: lock backoff step (i, acc, st) -> int =.
fn lock_backoff_step(i:int, acc:int, st:int) -> int =
  acc + i + (st & 0);

/// gs_continuation: lock try step (i, acc, st) -> int =.
effect(openat, mmap)
fn lock_try_step(i:int, acc:int, st:int) -> int =
  aget(st, 0) >= 0 ? acc :
    let fd = sys_openat(0 - 100, st + 2278400, 131265, 420) in
    fd >= 0 ? (let u = aset(st, 0, fd) in 1 + (u & 0)) :
      let sp = iterate(lock_backoff_step, 4096, 0, st) in
      0 + (sp & 0);

/// gs_continuation: gcnt acquire lock (st, path) -> int =.
effect(openat, close, mmap)
fn gcnt_acquire_lock(st:int, path:int) -> int =
  let s0 = aset(st, 0, 0 - 1) in
  let lp = gcnt_build_lock_path(s0, path) in
  let got = iterate(lock_try_step, 2000, 0, s0 + (lp & 0)) in
  aget(s0 + (got & 0), 0);

/// gs_continuation: gcnt release lock (st, fd) -> int =.
effect(close, unlink, write)
fn gcnt_release_lock(st:int, fd:int) -> int =
  fd < 0 ? 0 :
    let c = sys_close(fd) in
    let u = sys_unlink(st + 2278400) in
    0 + (c & 0) + (u & 0);

/// gs_continuation: gcnt atomic write file (st, path) -> int =.
effect(openat, write, close, rename, unlink, getpid, mmap)
fn gcnt_atomic_write_file(st:int, path:int) -> int =
  let tp = build_tmp_path(st, path) in
  // O_WRONLY | O_CREAT | O_TRUNC = 577, mode = 0644 (420)
  let fd = sys_openat(0 - 100, tp, 131649, 420) in
  fd < 0 ? (0 - 1) :
  let len = sget(st, 30) in
  let wr = sys_write(fd, st + 1114112, len) in
  let fs = wr == len ? 0 : (0 - 1) in
  let cl = sys_close(fd + (fs & 0)) in
  (wr != len || fs != 0) ? (let ul = sys_unlink(tp) in (0 - 1) + (ul & 0) + (cl & 0)) :
  let rn = sys_rename(tp, path) in
  rn != 0 ? (let ul = sys_unlink(tp) in (0 - 1) + (ul & 0)) : 0;

// Parse unsigned decimal int from C string
/// gs_continuation: parse uint step (acc, i, ptr) -> int =.
fn gc_parse_uint_step(acc:int, i:int, ptr:int) -> int =
  let b = ub(ptr, i) in
  (b >= 48 && b <= 57) ? (acc * 10 + (b - 48)) : acc;

/// gs_continuation: parse uint cstr (st, ptr) -> int =.
fn parse_uint_cstr(st:int, ptr:int) -> int =
  let len = bslice_cstr_len(ptr, 20) in
  iterate(gc_parse_uint_step, len, 0, ptr + (st & 0));

// Compare C string at ptr with buffer slice [off..off+len)
/// gs_continuation: eq cstr step (acc, i, st) -> int =.
fn eq_cstr_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let b1 = ub(sget(st, 31), i) in
  let b2 = ub(st + 65536, sget(st, 33) + i) in
  (b1 == b2 && b1 != 0) ? 1 : 0;

/// gs_continuation: eq buf cstr [effect(pure, mmap)] (st, off, len, ptr) -> int =.
effect(pure, mmap) fn eq_buf_cstr(st:int, off:int, len:int, ptr:int) -> int =
  ub(ptr, len) != 0 ? 0 :
  let s0 = sset(sset(st, 31, ptr), 33, off) in
  iterate(eq_cstr_step, len, 1, s0);

// Compare two buffer slices [o1..o1+l1) and [o2..o2+l2)
/// gs_continuation: eq slice step (acc, i, st) -> int =.
fn eq_slice_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  ub(st + 65536, sget(st, 33) + i) == ub(st + 65536, sget(st, 34) + i) ? 1 : 0;

/// gs_continuation: eq buf slice [effect(pure, mmap)] (st, o1, l1, o2, ...) -> int =.
effect(pure, mmap) fn eq_buf_slice(st:int, o1:int, l1:int, o2:int, l2:int) -> int =
  l1 != l2 ? 0 :
  let s0 = sset(sset(st, 33, o1), 34, o2) in
  iterate(eq_slice_step, l1, 1, s0);

/// gs_continuation: match4 (buf, pos, end, a, ...) -> int =.
fn match4(buf:int, pos:int, end:int, abcd:int) -> int =
  (pos + 4 <= end && ub(buf, pos) == (abcd & 255) && ub(buf, pos + 1) == ((abcd >> 8) & 255) && ub(buf, pos + 2) == ((abcd >> 16) & 255) && ub(buf, pos + 3) == ((abcd >> 24) & 255)) ? 1 : 0;

/// gs_continuation: match key step (acc, i, st) -> int =.
fn match_key_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  ub(sget(st, 31), i) == ub(st + 65536, sget(st, 33) + i) ? 1 : 0;

/// gs_continuation: str end step (acc, i, st) -> int =.
fn str_end_step(acc:int, i:int, st:int) -> int =
  sget(st, 19) != 0 ? acc :
  let p = sget(st, 10) + i in
  p >= sget(st, 11) ? (let u = sset(st, 19, 1) in acc + (u & 0)) :
  let c = ub(st + 65536, p) in
  c == 34 ? (let u = sset(st, 19, 1) in acc + (u & 0)) : acc + 1;

/// gs_continuation: extract str len (st, val_start) -> int =.
fn extract_str_len(st:int, val_start:int) -> int =
  let saved_ls = sget(st, 10) in
  let s0 = sset(sset(st, 10, val_start), 19, 0) in
  let len = iterate(str_end_step, 4096, 0, s0) in
  let s1 = sset(s0, 10, saved_ls) in
  len + (s1 & 0);

// Parse unsigned int from buf[pos..end)
/// gs_continuation: parse uint buf step (acc, i, st) -> int =.
fn parse_uint_buf_step(acc:int, i:int, st:int) -> int =
  sget(st, 32) != 0 ? acc :
  let p = sget(st, 33) + i in
  p >= sget(st, 11) ? (let u = sset(st, 32, 1) in acc + (u & 0)) :
  let b = ub(st + 65536, p) in
  (b >= 48 && b <= 57) ? (acc * 10 + (b - 48)) :
  (let u = sset(st, 32, 1) in acc + (u & 0));

/// gs_continuation: parse uint buf (st, pos) -> int =.
fn parse_uint_buf(st:int, pos:int) -> int =
  let s0 = sset(sset(st, 33, pos), 32, 0) in
  iterate(parse_uint_buf_step, 20, 0, s0);

// Scan one line for v1 + v2 fields:
// Slots: 10=lstart, 11=lend, 12=flags(bit0=id,1=kind,2=status,3=next_step,4=verify,5=active,6=queued,7=idea,8=owner_lock,9=depends_on,10=acceptance,11=done)
//        13=id_off, 14=id_len, 15=st_off, 16=st_len, 17=ns_off, 18=ns_len
//        40=lock_key_off (or -1), 41=lock_val_end (pos after lock value), 42=lock_agent_off, 43=lock_agent_len, 44=lock_exp
//        45=deps_arr_start (pos after '['), 46=deps_arr_end (pos of ']'), 47=has_lock_obj
/// gs_continuation: line scan step (acc, i, st) -> int =.
fn line_scan_step(acc:int, i:int, st:int) -> int =
  let buf = st + 65536 in
  let pos = sget(st, 10) + i in
  let end = sget(st, 11) in
  pos >= end ? acc :
  let fl = sget(st, 12) in
  // `"id":"`
  let is_id = (match4(buf, pos, end, 577005858) == 1 && pos + 6 <= end && ub(buf, pos + 4) == 58 && ub(buf, pos + 5) == 34) ? 1 : 0 in
  let s1 = is_id == 1 ? (
    let vp = pos + 6 in
    let vl = extract_str_len(st, vp) in
    vl > 0 ? sset(sset(sset(st, 12, fl | 1), 13, vp), 14, vl) : st
  ) : st in
  let fl1 = sget(s1, 12) in
  let is_proj = sget(s1, 20) == 9 ? 1 : 0 in
  let s_proj = is_proj == 1 ? (
    let p_tgt = (match4(buf, pos, end, 1918989346) == 1 && pos + 10 <= end && ub(buf, pos + 4) == 103 && ub(buf, pos + 5) == 101 && ub(buf, pos + 6) == 116 && ub(buf, pos + 7) == 115 && ub(buf, pos + 8) == 34 && ub(buf, pos + 9) == 58) ? 2 : 0 in
    let p_cap = (match4(buf, pos, end, 1885430562) == 1 && pos + 15 <= end && ub(buf, pos + 4) == 97 && ub(buf, pos + 5) == 98 && ub(buf, pos + 12) == 115 && ub(buf, pos + 13) == 34 && ub(buf, pos + 14) == 58) ? 4 : 0 in
    let p_sch = (match4(buf, pos, end, 1635021602) == 1 && pos + 15 <= end && ub(buf, pos + 4) == 116 && ub(buf, pos + 5) == 101 && ub(buf, pos + 6) == 95 && ub(buf, pos + 13) == 34 && ub(buf, pos + 14) == 58) ? 8 : 0 in
    let p_exm = (match4(buf, pos, end, 1635280162) == 1 && pos + 7 <= end && ub(buf, pos + 4) == 109 && ub(buf, pos + 5) == 34 && ub(buf, pos + 6) == 58) ? 16 : 0 in
    let pm = p_tgt | p_cap | p_sch | p_exm in
    pm != 0 ? sset(s1, 12, fl1 | pm) : s1
  ) : s1 in
  is_proj == 1 ? (acc + (s_proj & 0)) :
  // `"kind":"`
  let is_kind = (match4(buf, pos, end, 1852402466) == 1 && pos + 8 <= end && ub(buf, pos + 4) == 100 && ub(buf, pos + 5) == 34 && ub(buf, pos + 6) == 58 && ub(buf, pos + 7) == 34) ? 1 : 0 in
  let s2 = is_kind == 1 ? (
    let vp = pos + 8 in
    let is_idea = match4(buf, vp, end, 1634034793) in
    sset(s1, 12, fl1 | 2 | (is_idea == 1 ? 128 : 0))
  ) : s1 in
  let fl2 = sget(s2, 12) in
  // `"status":"`
  let is_st = (match4(buf, pos, end, 1635021602) == 1 && pos + 10 <= end && ub(buf, pos + 4) == 116 && ub(buf, pos + 5) == 117 && ub(buf, pos + 6) == 115 && ub(buf, pos + 7) == 34 && ub(buf, pos + 8) == 58 && ub(buf, pos + 9) == 34) ? 1 : 0 in
  let s3 = is_st == 1 ? (
    let vp = pos + 10 in
    let vl = extract_str_len(s2, vp) in
    let is_act = match4(buf, vp, end, 1769235297) in
    let is_que = match4(buf, vp, end, 1969583473) in
    let is_done = (match4(buf, vp, end, 1701736292) == 1 || match4(buf, vp, end, 1886220131) == 1) ? 1 : 0 in
    sset(sset(sset(s2, 12, fl2 | 4 | (is_act == 1 ? 32 : 0) | (is_que == 1 ? 64 : 0) | (is_done == 1 ? 2048 : 0)), 15, vp), 16, vl)
  ) : s2 in
  let fl3 = sget(s3, 12) in
  // `"next_step":"`
  let is_ns = (match4(buf, pos, end, 2019913250) == 1 && pos + 13 <= end && buf_u64(buf, pos + 4) == 4189034184455708532 && buf_u64(buf, pos + 5) == 2466321612072579935) ? 1 : 0 in
  let s4 = is_ns == 1 ? (
    let vp = pos + 13 in
    let vl = extract_str_len(s3, vp) in
    vl > 0 ? sset(sset(sset(s3, 12, fl3 | 8), 17, vp), 18, vl) : s3
  ) : s3 in
  let fl4 = sget(s4, 12) in
  // `"verify":"`
  let is_vf = (match4(buf, pos, end, 1919252002) == 1 && pos + 10 <= end && ub(buf, pos + 4) == 105 && ub(buf, pos + 5) == 102 && ub(buf, pos + 6) == 121 && ub(buf, pos + 7) == 34 && ub(buf, pos + 8) == 58 && ub(buf, pos + 9) == 34) ? 1 : 0 in
  let s5 = is_vf == 1 ? sset(s4, 12, fl4 | 16) : s4 in
  let fl5 = sget(s5, 12) in
  // `"owner_lock":`
  let is_ol = (match4(buf, pos, end, 1853320994) == 1 && pos + 13 <= end && match4(buf, pos + 4, end, 1818194533) == 1 && match4(buf, pos + 8, end, 577463151) == 1 && ub(buf, pos + 12) == 58) ? 1 : 0 in
  let s6 = is_ol == 1 ? sset(sset(s5, 12, fl5 | 256), 40, pos) : s5 in
  let fl6 = sget(s6, 12) in
  // `"agent":"` (only record inside owner_lock when lock key seen)
  let is_ag = (sget(s6, 40) >= 0 && match4(buf, pos, end, 1701273890) == 1 && pos + 9 <= end && match4(buf, pos + 4, end, 975336558) == 1 && ub(buf, pos + 8) == 34) ? 1 : 0 in
  let s7 = is_ag == 1 ? (
    let vp = pos + 9 in
    let vl = extract_str_len(s6, vp) in
    sset(sset(sset(s6, 42, vp), 43, vl), 47, 1)
  ) : s6 in
  // `"expires_at":`
  let is_ex = (sget(s7, 40) >= 0 && match4(buf, pos, end, 1886938402) == 1 && pos + 13 <= end && match4(buf, pos + 4, end, 1936028265) == 1 && match4(buf, pos + 8, end, 578052447) == 1 && ub(buf, pos + 12) == 58) ? 1 : 0 in
  let s8 = is_ex == 1 ? sset(s7, 44, parse_uint_buf(s7, pos + 13)) : s7 in
  // `"depends_on":[`
  let is_dp = (match4(buf, pos, end, 1885692962) == 1 && pos + 14 <= end && match4(buf, pos + 4, end, 1935961701) == 1 && match4(buf, pos + 8, end, 577662815) == 1 && ub(buf, pos + 12) == 58 && ub(buf, pos + 13) == 91) ? 1 : 0 in
  let s9 = is_dp == 1 ? sset(sset(s8, 12, fl6 | 512), 45, pos + 14) : s8 in
  let fl9 = sget(s9, 12) in
  // `"acceptance":"`
  let is_ac = (match4(buf, pos, end, 1667457314) == 1 && pos + 14 <= end && match4(buf, pos + 4, end, 1635020901) == 1 && match4(buf, pos + 8, end, 577069934) == 1 && ub(buf, pos + 12) == 58 && ub(buf, pos + 13) == 34) ? 1 : 0 in
  let s10 = is_ac == 1 ? sset(s9, 12, fl9 | 1024) : s9 in
  acc + (s10 & 0);

/// gs_continuation: scan line [effect(pure, mmap)] (st, lstart, lend) -> int =.
effect(pure, mmap) fn scan_line(st:int, lstart:int, lend:int) -> int =
  let trimmed_end = (lend > lstart && ub(st + 65536, lend - 1) == 13) ? (lend - 1) : lend in
  let s0 = sset(sset(sset(st, 10, lstart), 11, trimmed_end), 12, 0) in
  let s1 = sset(sset(sset(s0, 14, 0), 16, 0), 18, 0) in
  let s2 = sset(sset(sset(s1, 40, 0 - 1), 43, 0), 44, 0) in
  let s3 = sset(sset(s2, 45, 0 - 1), 47, 0) in
  let r = iterate(line_scan_step, trimmed_end - lstart, 0, s3) in
  s3 + (r & 0);

/// gs_continuation: find char step (acc, i, st) -> int =.
fn find_char_step(acc:int, i:int, st:int) -> int =
  sget(st, 32) != 0 ? acc :
  let p = sget(st, 33) + i in
  p >= sget(st, 11) ? (let u = sset(st, 32, 1) in acc + (u & 0)) :
  ub(st + 65536, p) == sget(st, 34) ? (let u = sset(st, 32, 1) in p + (u & 0)) :
  acc;

/// gs_continuation: find char (st, start, end, ch) -> int =.
fn find_char(st:int, start:int, end:int, ch:int) -> int =
  let saved = sget(st, 11) in
  let s0 = sset(sset(sset(sset(st, 11, end), 32, 0), 33, start), 34, ch) in
  let r = iterate(find_char_step, end - start, 0 - 1, s0) in
  let s1 = sset(s0, 11, saved) in
  r + (s1 & 0);

/// gs_continuation: ob copy step (acc, i, st) -> int =.
fn ob_copy_step(acc:int, i:int, st:int) -> int =
  let p = sget(st, 28) + i in
  let u = ob_put(st, ub(st + 65536, p)) in
  acc + (u & 0);

/// gs_continuation: ob put slice (st, off, len) -> int =.
fn ob_put_slice(st:int, off:int, len:int) -> int =
  let s0 = sset(st, 28, off) in
  let r = iterate(ob_copy_step, len, 0, s0) in
  s0 + (r & 0);

// Counters: 21=total, 22=active, 23=queued, 24=ideas, 25=fail_line, 26=line_no, 28=tmp, 50=v2_count
/// gs_continuation: process line [effect(pure, mmap)] (st, lstart, lend) -> int =.
effect(pure, mmap) fn process_line(st:int, lstart:int, lend:int) -> int =
  let buf = st + 65536 in
  let trimmed_end = (lend > lstart && ub(buf, lend - 1) == 13) ? (lend - 1) : lend in
  trimmed_end <= lstart ? st :
  let s0 = s_inc(st, 26) in
  let lno = sget(s0, 26) in
  let first = ub(buf, lstart) in
  let last = ub(buf, trimmed_end - 1) in
  (first != 123 || last != 125) ? (sget(s0, 25) == 0 ? sset(s0, 25, lno) : s0) :
  let s3 = scan_line(s0, lstart, trimmed_end) in
  let fl = sget(s3, 12) in
  ((fl & 31) != 31) ? (sget(s3, 25) == 0 ? sset(s3, 25, lno) : s3) :
  let s4 = s_inc(s3, 21) in
  let s5 = ((fl & 32) != 0) ? s_inc(s4, 22) : s4 in
  let s6 = ((fl & 64) != 0) ? s_inc(s5, 23) : s5 in
  let s7 = ((fl & 128) != 0) ? s_inc(s6, 24) : s6 in
  let s8 = ((fl & 1792) == 1792) ? s_inc(s7, 50) : s7 in
  let mode = sget(s8, 20) in
  (mode == 1 && ((fl & 96) != 0)) ? (
    let o0 = ob_put_slice(s8, sget(s8, 13), sget(s8, 14)) in
    let o1 = ob_put(ob_put(ob_put(o0, 32), 124), 32) in
    let o2 = ob_put_slice(o1, sget(o1, 15), sget(o1, 16)) in
    let o3 = ob_put(ob_put(ob_put(o2, 32), 124), 32) in
    let o4 = ob_put_slice(o3, sget(o3, 17), sget(o3, 18)) in
    ob_put(o4, 10)
  ) : s8;

/// gs_continuation: scan file step (acc, i, st) -> int =.
fn scan_file_step(acc:int, i:int, st:int) -> int =
  let n = sget(st, 29) in
  i >= n ? acc :
  let c = ub(st + 65536, i) in
  c == 10 ? (
    let ls = sget(st, 27) in
    let s1 = process_line(st, ls, i) in
    let s2 = sset(s1, 27, i + 1) in
    acc + (s2 & 0)
  ) : acc;

/// gs_continuation: run scan [effect(pure, mmap)] (st, n, mode) -> int =.
effect(pure, mmap) fn run_scan(st:int, n:int, mode:int) -> int =
  let s0 = sset(sset(sset(sset(st, 20, mode), 21, 0), 22, 0), 23, 0) in
  let s1 = sset(sset(sset(sset(s0, 24, 0), 25, 0), 26, 0), 27, 0) in
  let s2 = sset(sset(s1, 29, n), 50, 0) in
  let r = iterate(scan_file_step, n, 0, s2) in
  let s3 = s2 + (r & 0) in
  let rem_start = sget(s3, 27) in
  rem_start < n ? process_line(s3, rem_start, n) : s3;

// Search entire file for line matching id slice [dep_off..dep_off+dep_len) and return 1 if status is done/completed
// Uses slots 51=dep_found, 52=dep_done, 53=dep_off, 54=dep_len, 55=search_ls
/// gs_continuation: dep check line (st, ls, le) -> int =.
fn dep_check_line(st:int, ls:int, le:int) -> int =
  sget(st, 51) != 0 ? st :
  le <= ls ? st :
  let s1 = scan_line(st, ls, le) in
  let fl = sget(s1, 12) in
  (fl & 1) == 0 ? s1 :
  let eq = eq_buf_slice(s1, sget(s1, 13), sget(s1, 14), sget(s1, 53), sget(s1, 54)) in
  eq == 1 ? sset(sset(s1, 51, 1), 52, (fl & 2048) != 0 ? 1 : 0) : s1;

/// gs_continuation: dep search step (acc, i, st) -> int =.
fn dep_search_step(acc:int, i:int, st:int) -> int =
  sget(st, 51) != 0 ? acc :
  let n = sget(st, 29) in
  i >= n ? acc :
  ub(st + 65536, i) == 10 ? (
    let ls = sget(st, 55) in
    let s1 = dep_check_line(st, ls, i) in
    let s2 = sset(s1, 55, i + 1) in
    acc + (s2 & 0)
  ) : acc;

/// gs_continuation: is dep satisfied (st, n, dep_off, dep_len) -> int =.
fn is_dep_satisfied(st:int, n:int, dep_off:int, dep_len:int) -> int =
  let saved_ls = sget(st, 10) in
  let saved_le = sget(st, 11) in
  let s0 = sset(sset(sset(sset(sset(st, 51, 0), 52, 0), 53, dep_off), 54, dep_len), 55, 0) in
  let s1 = sset(s0, 29, n) in
  let r = iterate(dep_search_step, n, 0, s1) in
  let s2 = s1 + (r & 0) in
  let s3 = (sget(s2, 51) == 0 && sget(s2, 55) < n) ? dep_check_line(s2, sget(s2, 55), n) : s2 in
  let ok = (sget(s3, 51) == 1 && sget(s3, 52) == 1) ? 1 : 0 in
  let s4 = sset(sset(s3, 10, saved_ls), 11, saved_le) in
  ok + (s4 & 0);

// Scan depends_on array [arr_s..arr_e) in buf; slot 56=deps_ok, 57=dep_pos, 58=arr_e
/// gs_continuation: deps loop step (acc, i, st) -> int =.
fn deps_loop_step(acc:int, i:int, st:int) -> int =
  sget(st, 56) == 0 ? acc :
  let pos = sget(st, 57) in
  let arr_e = sget(st, 58) in
  pos >= arr_e ? acc :
  let q1 = find_char(st, pos, arr_e, 34) in
  q1 < 0 ? (let u = sset(st, 57, arr_e) in acc + (u & 0)) :
  let q2 = find_char(st, q1 + 1, arr_e, 34) in
  q2 < 0 ? (let u = sset(st, 56, 0) in acc + (u & 0)) :
  let dlen = q2 - (q1 + 1) in
  let ok = is_dep_satisfied(st, sget(st, 29), q1 + 1, dlen) in
  let s1 = ok == 1 ? sset(st, 57, q2 + 1) : sset(st, 56, 0) in
  acc + (s1 & 0);

/// gs_continuation: check target deps (st, n, arr_s, lend) -> int =.
fn check_target_deps(st:int, n:int, arr_s:int, lend:int) -> int =
  arr_s < 0 ? 1 :
  let arr_e = find_char(st, arr_s, lend, 93) in
  arr_e < 0 ? 0 :
  let saved_s = sget(st, 29) in
  let s0 = sset(sset(sset(sset(st, 29, n), 56, 1), 57, arr_s), 58, arr_e) in
  let r = iterate(deps_loop_step, 32, 0, s0) in
  let ok = sget(s0 + (r & 0), 56) in
  let s1 = sset(s0, 29, saved_s) in
  ok + (s1 & 0);

// Find line matching target_id cstr (in slot 60).
// Outputs: slot 61=found, 62=t_ls, 63=t_le
/// gs_continuation: find id line check (st, ls, le) -> int =.
fn find_id_line_check(st:int, ls:int, le:int) -> int =
  sget(st, 61) != 0 ? st :
  le <= ls ? st :
  let s1 = scan_line(st, ls, le) in
  (sget(s1, 12) & 1) == 0 ? s1 :
  eq_buf_cstr(s1, sget(s1, 13), sget(s1, 14), sget(s1, 60)) == 1 ?
    sset(sset(sset(s1, 61, 1), 62, ls), 63, le) : s1;

/// gs_continuation: gcnt find id step (acc, i, st) -> int =.
fn gcnt_find_id_step(acc:int, i:int, st:int) -> int =
  sget(st, 61) != 0 ? acc :
  let n = sget(st, 29) in
  i >= n ? acc :
  ub(st + 65536, i) == 10 ? (
    let ls = sget(st, 55) in
    let s1 = find_id_line_check(st, ls, i) in
    let s2 = sset(s1, 55, i + 1) in
    acc + (s2 & 0)
  ) : acc;

/// gs_continuation: find line by id (st, n, id_ptr) -> int =.
fn find_line_by_id(st:int, n:int, id_ptr:int) -> int =
  let s0 = sset(sset(sset(sset(st, 60, id_ptr), 61, 0), 55, 0), 29, n) in
  let r = iterate(gcnt_find_id_step, n, 0, s0) in
  let s1 = s0 + (r & 0) in
  sget(s1, 61) == 0 && sget(s1, 55) < n ? find_id_line_check(s1, sget(s1, 55), n) : s1;

// Write new owner_lock value into wb: either `{"agent":"<ag>","expires_at":<exp>}` (is_set=1) or `null` (is_set=0)
/// gs_continuation: wb put lock val (st, is_set, agent_ptr, exp_ts) -> int =.
fn wb_put_lock_val(st:int, is_set:int, agent_ptr:int, exp_ts:int) -> int =
  is_set == 0 ? wb_put4(st, 110, 117, 108, 108) :
  let w0 = wb_put4(st, 123, 34, 97, 103) in
  let w1 = wb_put4(w0, 101, 110, 116, 34) in
  let w2 = wb_put(wb_put(w1, 58), 34) in
  let w3 = wb_put_cstr(w2, agent_ptr) in
  let w4 = wb_put4(w3, 34, 44, 34, 101) in
  let w5 = wb_put4(w4, 120, 112, 105, 114) in
  let w6 = wb_put4(w5, 101, 115, 95, 97) in
  let w7 = wb_put4(w6, 116, 34, 58, 0) in
  let w7b = sset(w7, 30, sget(w7, 30) - 1) in
  let w8 = wb_put_int(w7b, exp_ts) in
  wb_put(w8, 125);

// Rewrite file replacing target line [t_ls..t_le) owner_lock field
/// gs_continuation: rewrite with lock (st, n, t_ls, t_le, ...) -> int =.
fn rewrite_with_lock(st:int, n:int, t_ls:int, t_le:int) -> int =
  let lock_key_off = sget(st, 4) in
  let is_set = sget(st, 5) in
  let agent_ptr = sget(st, 6) in
  let exp_ts = sget(st, 7) in
  let w0 = wb_put_buf(sset(st, 30, 0), 0, t_ls) in
  let t_end = (t_le > t_ls && ub(w0 + 65536, t_le - 1) == 13) ? (t_le - 1) : t_le in
  let w1 = lock_key_off >= 0 ? (
    let val_start = lock_key_off + 13 in
    let is_obj = ub(w0 + 65536, val_start) == 123 ? 1 : 0 in
    let val_end = is_obj == 1 ? (find_char(w0, val_start, t_end, 125) + 1) : (val_start + 4) in
    let a = wb_put_buf(w0, t_ls, val_start - t_ls) in
    let b = wb_put_lock_val(a, is_set, agent_ptr, exp_ts) in
    wb_put_buf(b, val_end, n - val_end)
  ) : (
    // Insert `,"owner_lock":...` before closing `}`
    let close_pos = t_end - 1 in
    let a = wb_put_buf(w0, t_ls, close_pos - t_ls) in
    let b = wb_put4(a, 44, 34, 111, 119) in
    let c = wb_put4(b, 110, 101, 114, 95) in
    let d = wb_put4(c, 108, 111, 99, 107) in
    let e = wb_put(wb_put(d, 34), 58) in
    let f = wb_put_lock_val(e, is_set, agent_ptr, exp_ts) in
    wb_put_buf(f, close_pos, n - close_pos)
  ) in
  w1;

// === Cycle detection in depends_on graph (3-color iterative DFS) ===
/// gs_continuation: node base (st, idx) -> int = st + 2228224 + idx * 32;.
fn node_base(st:int, idx:int) -> int = st + 2228224 + idx * 32;
/// gs_continuation: nget (st, idx, field) -> int = sget(node_base(st, idx), field);.
fn nget(st:int, idx:int, field:int) -> int = sget(node_base(st, idx), field);
/// gs_continuation: nset (st, idx, field, val) -> int =.
fn nset(st:int, idx:int, field:int, val:int) -> int =
  let u = sset(node_base(st, idx), field, val) in st + (u & 0);

/// gs_continuation: gcnt cget (st, idx) -> int = ub(st + 2260992, idx);.
fn gcnt_cget(st:int, idx:int) -> int = ub(st + 2260992, idx);
/// gs_continuation: cset (st, idx, val) -> int =.
fn cset(st:int, idx:int, val:int) -> int =
  let u = wr_b(st + 2260992, idx, val) in st + (u & 0);

/// gs_continuation: stk base (st, sp) -> int = st + 2262016 + sp * 16;.
fn stk_base(st:int, sp:int) -> int = st + 2262016 + sp * 16;
/// gs_continuation: stk push (st, idx, pos) -> int =.
fn stk_push(st:int, idx:int, pos:int) -> int =
  let sp = aget(st, 3) in
  sp >= 1024 ? st :
  let sb = stk_base(st, sp) in
  let u1 = sset(sb, 0, idx) in
  let u2 = sset(sb, 1, pos) in
  aset(st + (u1 & 0) + (u2 & 0), 3, sp + 1);

/// gs_continuation: build node line (st, ls, le) -> int =.
fn build_node_line(st:int, ls:int, le:int) -> int =
  let trimmed = (le > ls && ub(st + 65536, le - 1) == 13) ? (le - 1) : le in
  trimmed <= ls ? st :
  let nc = aget(st, 1) in
  nc >= 1024 ? st :
  let s1 = scan_line(st, ls, trimmed) in
  let fl = sget(s1, 12) in
  (fl & 1) == 0 ? s1 :
  let id_off = sget(s1, 13) in
  let id_len = sget(s1, 14) in
  let ds = (fl & 512) != 0 ? sget(s1, 45) : (0 - 1) in
  let de = ds >= 0 ? find_char(s1, ds, trimmed, 93) : 0 in
  let s2 = nset(s1, nc, 0, id_off) in
  let s3 = nset(s2, nc, 1, id_len) in
  let s4 = nset(s3, nc, 2, ds >= 0 && de >= 0 ? ds : (0 - 1)) in
  let s5 = nset(s4, nc, 3, ds >= 0 && de >= 0 ? de : 0) in
  let s6 = cset(s5, nc, 0) in
  aset(s6, 1, nc + 1);

/// gs_continuation: build nodes step (acc, i, st) -> int =.
fn build_nodes_step(acc:int, i:int, st:int) -> int =
  let n = aget(st, 16) in
  i >= n ? acc :
  ub(st + 65536, i) == 10 ? (
    let ls = aget(st, 15) in
    let s1 = build_node_line(st, ls, i) in
    let s2 = aset(s1, 15, i + 1) in
    acc + (s2 & 0)
  ) : acc;

/// gs_continuation: build nodes (st, n) -> int =.
fn build_nodes(st:int, n:int) -> int =
  let s0 = aset(aset(aset(st, 1, 0), 15, 0), 16, n) in
  let r = iterate(build_nodes_step, n, 0, s0) in
  let s1 = s0 + (r & 0) in
  let ls = aget(s1, 15) in
  ls < n ? build_node_line(s1, ls, n) : s1;

/// gs_continuation: find node step (acc, i, st) -> int =.
fn find_node_step(acc:int, i:int, st:int) -> int =
  aget(st, 10) >= 0 ? acc :
  i >= aget(st, 1) ? acc :
  eq_buf_slice(st, nget(st, i, 0), nget(st, i, 1), aget(st, 11), aget(st, 12)) == 1 ?
    (let u = aset(st, 10, i) in acc + (u & 0)) : acc;

/// gs_continuation: find node by slice (st, off, len) -> int =.
fn find_node_by_slice(st:int, off:int, len:int) -> int =
  let s0 = aset(aset(aset(st, 10, 0 - 1), 11, off), 12, len) in
  let r = iterate(find_node_step, aget(s0, 1), 0, s0) in
  aget(s0 + (r & 0), 10);

/// gs_continuation: dfs loop step (acc, i, st) -> int =.
fn dfs_loop_step(acc:int, i:int, st:int) -> int =
  aget(st, 2) != 0 ? acc :
  let sp = aget(st, 3) in
  sp <= 0 ? acc :
  let top = stk_base(st, sp - 1) in
  let u = sget(top, 0) in
  let pos = sget(top, 1) in
  let de = nget(st, u, 3) in
  (pos < 0 || pos >= de) ? (
    let s1 = cset(st, u, 2) in
    let s2 = aset(s1, 3, sp - 1) in
    acc + (s2 & 0)
  ) : (
    let q1 = find_char(st, pos, de, 34) in
    q1 < 0 ? (
      let s1 = cset(st, u, 2) in
      let s2 = aset(s1, 3, sp - 1) in
      acc + (s2 & 0)
    ) :
    let q2 = find_char(st, q1 + 1, de, 34) in
    q2 < 0 ? (
      let s1 = cset(st, u, 2) in
      let s2 = aset(s1, 3, sp - 1) in
      acc + (s2 & 0)
    ) :
    let u_adv = sset(top, 1, q2 + 1) in
    let st_a = st + (u_adv & 0) in
    let v = find_node_by_slice(st_a, q1 + 1, q2 - (q1 + 1)) in
    v < 0 ? acc :
    let cv = gcnt_cget(st_a, v) in
    cv == 1 ? (let s1 = aset(st_a, 2, 1) in acc + (s1 & 0)) :
    cv == 0 ? (
      let s1 = cset(st_a, v, 1) in
      let s2 = stk_push(s1, v, nget(s1, v, 2)) in
      acc + (s2 & 0)
    ) : acc
  );

/// gs_continuation: dfs start step (acc, i, st) -> int =.
fn dfs_start_step(acc:int, i:int, st:int) -> int =
  aget(st, 2) != 0 ? acc :
  i >= aget(st, 1) ? acc :
  gcnt_cget(st, i) != 0 ? acc :
  let s1 = cset(st, i, 1) in
  let s2 = aset(s1, 3, 0) in
  let s3 = stk_push(s2, i, nget(s2, i, 2)) in
  let r = iterate(dfs_loop_step, 4096, 0, s3) in
  acc + (r & 0);

// Returns 1 if any cycle exists in depends_on graph, 0 otherwise
/// gs_continuation: detect dep cycle (st, n) -> int =.
fn detect_dep_cycle(st:int, n:int) -> int =
  let s0 = aset(st, 2, 0) in
  let s1 = build_nodes(s0, n) in
  let r = iterate(dfs_start_step, aget(s1, 1), 0, s1) in
  aget(s1 + (r & 0), 2);

// === gc-locks: clear all expired owner_lock objects (expires_at <= now_ts) ===
/// gs_continuation: gc process line (st, ls, le, add_nl) -> int =.
fn gc_process_line(st:int, ls:int, le:int, add_nl:int) -> int =
  let has_cr = (le > ls && ub(st + 65536, le - 1) == 13) ? 1 : 0 in
  let trimmed = has_cr == 1 ? (le - 1) : le in
  let w0 = (trimmed <= ls) ? wb_put_buf(st, ls, le - ls) : (
    let s1 = scan_line(st, ls, trimmed) in
    let lock_key_off = sget(s1, 40) in
    let has_obj = sget(s1, 47) in
    let cur_exp = sget(s1, 44) in
    let now_ts = aget(s1, 5) in
    (lock_key_off >= 0 && has_obj == 1 && cur_exp <= now_ts) ? (
      let val_start = lock_key_off + 13 in
      let is_obj = ub(s1 + 65536, val_start) == 123 ? 1 : 0 in
      let val_end = is_obj == 1 ? (find_char(s1, val_start, trimmed, 125) + 1) : val_start in
      (is_obj == 1 && val_end > val_start) ? (
        let a = wb_put_buf(s1, ls, val_start - ls) in
        let b = wb_put4(a, 110, 117, 108, 108) in
        let c = wb_put_buf(b, val_end, le - val_end) in
        aset(c, 4, aget(c, 4) + 1)
      ) : wb_put_buf(s1, ls, le - ls)
    ) : wb_put_buf(s1, ls, le - ls)
  ) in
  add_nl == 1 ? wb_put(w0, 10) : w0;

/// gs_continuation: gc file step (acc, i, st) -> int =.
fn gc_file_step(acc:int, i:int, st:int) -> int =
  let n = aget(st, 16) in
  i >= n ? acc :
  ub(st + 65536, i) == 10 ? (
    let ls = aget(st, 6) in
    let s1 = gc_process_line(st, ls, i, 1) in
    let s2 = aset(s1, 6, i + 1) in
    acc + (s2 & 0)
  ) : acc;

/// gs_continuation: run gc locks (st, n, now_ts) -> int =.
fn run_gc_locks(st:int, n:int, now_ts:int) -> int =
  let s0 = aset(aset(aset(sset(st, 30, 0), 4, 0), 5, now_ts), 6, 0) in
  let s1 = aset(s0, 16, n) in
  let r = iterate(gc_file_step, n, 0, s1) in
  let s2 = s1 + (r & 0) in
  let ls = aget(s2, 6) in
  ls < n ? gc_process_line(s2, ls, n, 0) : s2;

// === Order-independent line rewrite for `done` command ===
// aux slots used: 20=st_vs, 21=st_ve, 22=lk_vs, 23=lk_ve, 24=skip_until, 25=d_close, 26=d_has_lk, 27=d_ls
/// gs_continuation: done copy step (acc, i, st) -> int =.
fn done_copy_step(acc:int, i:int, st:int) -> int =
  let pos = aget(st, 27) + i in
  pos >= aget(st, 25) ? acc :
  pos < aget(st, 24) ? acc :
  (pos == aget(st, 20)) ? (
    let w = wb_put4(st, 100, 111, 110, 101) in
    let u = aset(w, 24, aget(w, 21)) in
    acc + (u & 0)
  ) :
  (aget(st, 22) >= 0 && pos == aget(st, 22)) ? (
    let w = wb_put4(st, 110, 117, 108, 108) in
    let u = aset(w, 24, aget(w, 23)) in
    acc + (u & 0)
  ) : (
    let w = wb_put(st, ub(st + 65536, pos)) in
    acc + (w & 0)
  );

/// gs_continuation: rewrite for done (st, n, t_ls, t_le, ...) -> int =.
fn rewrite_for_done(st:int, n:int, t_ls:int, t_le:int, sha_ptr:int) -> int =
  let st_off = sget(st, 15) in
  let st_len = sget(st, 16) in
  let lk_off = sget(st, 40) in
  let t_end = (t_le > t_ls && ub(st + 65536, t_le - 1) == 13) ? (t_le - 1) : t_le in
  let close_pos = t_end - 1 in
  let lk_vs = lk_off >= 0 ? (lk_off + 13) : (0 - 1) in
  let lk_ve = lk_vs >= 0 ? (
    ub(st + 65536, lk_vs) == 123 ? (find_char(st, lk_vs, t_end, 125) + 1) : (lk_vs + 4)
  ) : (0 - 1) in
  let s0 = wb_put_buf(sset(st, 30, 0), 0, t_ls) in
  let s1 = aset(aset(aset(aset(s0, 20, st_off), 21, st_off + st_len), 22, lk_vs), 23, lk_ve) in
  let s2 = aset(aset(aset(aset(s1, 24, 0), 25, close_pos), 26, lk_off >= 0 ? 1 : 0), 27, t_ls) in
  let r = iterate(done_copy_step, close_pos - t_ls, 0, s2) in
  let s4 = s2 + (r & 0) in
  let s5 = aget(s4, 26) == 0 ? (
    let a = wb_put4(s4, 44, 34, 111, 119) in
    let b = wb_put4(a, 110, 101, 114, 95) in
    let c = wb_put4(b, 108, 111, 99, 107) in
    let d = wb_put(wb_put(c, 34), 58) in
    wb_put4(d, 110, 117, 108, 108)
  ) : s4 in
  let d0 = wb_put4(s5, 44, 34, 100, 111) in
  let d1 = wb_put4(d0, 110, 101, 95, 115) in
  let d2 = wb_put4(d1, 104, 97, 34, 58) in
  let d3 = wb_put_cstr(wb_put(d2, 34), sha_ptr) in
  let d4 = wb_put(d3, 34) in
  wb_put_buf(d4, close_pos, n - close_pos);

// === Dependency-aware topological `next` ===
// aux slots used: 30=tn_ls, 31=tn_n, 32=tn_fail, 33=tn_id_o, 34=tn_id_l, 35=tn_st_o, 36=tn_st_l, 37=tn_ns_o, 38=tn_ns_l
/// gs_continuation: topo next line (st, ls, le) -> int =.
fn topo_next_line(st:int, ls:int, le:int) -> int =
  let trimmed = (le > ls && ub(st + 65536, le - 1) == 13) ? (le - 1) : le in
  trimmed <= ls ? st :
  let first = ub(st + 65536, ls) in
  let last = ub(st + 65536, trimmed - 1) in
  (first != 123 || last != 125) ? aset(st, 32, 1) :
  let s1 = scan_line(st, ls, trimmed) in
  let fl = sget(s1, 12) in
  ((fl & 31) != 31) ? aset(s1, 32, 1) :
  ((fl & 96) == 0) ? s1 :
  let s2 = aset(aset(aset(s1, 33, sget(s1, 13)), 34, sget(s1, 14)), 35, sget(s1, 15)) in
  let s3 = aset(aset(aset(s2, 36, sget(s2, 16)), 37, sget(s2, 17)), 38, sget(s2, 18)) in
  let deps_s = (fl & 512) != 0 ? sget(s3, 45) : (0 - 1) in
  let ok = check_target_deps(s3, aget(s3, 31), deps_s, trimmed) in
  ok == 0 ? s3 :
  let o0 = ob_put_slice(s3, aget(s3, 33), aget(s3, 34)) in
  let o1 = ob_put(ob_put(ob_put(o0, 32), 124), 32) in
  let o2 = ob_put_slice(o1, aget(o1, 35), aget(o1, 36)) in
  let o3 = ob_put(ob_put(ob_put(o2, 32), 124), 32) in
  let o4 = ob_put_slice(o3, aget(o3, 37), aget(o3, 38)) in
  ob_put(o4, 10);

/// gs_continuation: topo next step (acc, i, st) -> int =.
fn topo_next_step(acc:int, i:int, st:int) -> int =
  let n = aget(st, 31) in
  i >= n ? acc :
  ub(st + 65536, i) == 10 ? (
    let ls = aget(st, 30) in
    let s1 = topo_next_line(st, ls, i) in
    let s2 = aset(s1, 30, i + 1) in
    acc + (s2 & 0)
  ) : acc;

/// gs_continuation: run topo next (st, n) -> int =.
fn run_topo_next(st:int, n:int) -> int =
  let s0 = aset(aset(aset(sset(st, 0, 0), 30, 0), 31, n), 32, 0) in
  let r = iterate(topo_next_step, n, 0, s0) in
  let s1 = s0 + (r & 0) in
  let ls = aget(s1, 30) in
  ls < n ? topo_next_line(s1, ls, n) : s1;

/// gs_continuation: cmd done (st, path, tid, owner, ...) -> int =.
effect(openat, read, write, close, rename, unlink, getpid, mmap)
fn cmd_done(st:int, path:int, tid:int, owner:int, sha_ptr:int) -> int =
  let lfd = gcnt_acquire_lock(st, path) in
  lfd < 0 ? emit_err(st, 7, 76, 75, 69, 82) :
  let n = read_file(st, path) in
  n <= 0 ? (let rl = gcnt_release_lock(st, lfd) in 2 + (rl & 0)) :
  let sf = find_line_by_id(st, n, tid) in
  sget(sf, 61) == 0 ? (let rl = gcnt_release_lock(st, lfd) in emit_err(sf, 3, 78, 79, 73, 68) + (rl & 0)) :
  let t_ls = sget(sf, 62) in
  let t_le = sget(sf, 63) in
  let fl_line = sget(sf, 12) in
  ((fl_line & 2048) != 0) ? (let rl = gcnt_release_lock(st, lfd) in emit_err(sf, 9, 68, 79, 78, 69) + (rl & 0)) :
  let has_obj = sget(sf, 47) in
  let same_owner = (has_obj == 1 && eq_buf_cstr(sf, sget(sf, 42), sget(sf, 43), owner) == 1) ? 1 : 0 in
  (has_obj == 1 && same_owner == 0) ? (let rl = gcnt_release_lock(st, lfd) in emit_err(sf, 4, 76, 79, 67, 75) + (rl & 0)) :
  let sw = rewrite_for_done(sf, n, t_ls, t_le, sha_ptr) in
  let wr = gcnt_atomic_write_file(sw, path) in
  let rl = gcnt_release_lock(st, lfd) in
  wr != 0 ? (emit_err(sw, 7, 73, 79, 69, 82) + (rl & 0)) :
  let ob = ob_put4(sset(sw, 0, 0), 71, 83, 95, 67) in
  let ob = ob_put4(ob, 79, 78, 84, 95) in
  let ob = ob_put4(ob, 68, 79, 78, 69) in
  let ob = ob_put4(ob, 95, 79, 75, 32) in
  let ob = gcnt_ob_put_cstr(ob, tid) in
  let ob = ob_put(gcnt_ob_put_cstr(ob_put(ob, 32), sha_ptr), 10) in
  let fl = ob_flush(ob) in
  0 + (fl & 0) + (rl & 0);

// Self-test helper
/// gs_continuation: put st b [effect(pure, mmap)] (st, off, b) -> int =.
effect(pure, mmap) fn put_st_b(st:int, off:int, b:int) -> int =
  let u = wr_b(st + 65536, off, b) in off + 1 + (u & 0);
/// gs_continuation: put st 4 [effect(pure, mmap)] (st, off, a, b, ...) -> int =.
effect(pure, mmap) fn put_st_4(st:int, off:int, a:int, b:int, c:int, d:int) -> int =
  put_st_b(st, put_st_b(st, put_st_b(st, put_st_b(st, off, a), b), c), d);

/// gs_continuation: run selftest (st) -> int =.
effect(write, mmap)
fn run_selftest(st:int) -> int =
  // Positive v1 test
  let o = put_st_4(st, 0, 123, 34, 105, 100) in
  let o = put_st_4(st, o, 34, 58, 34, 97) in
  let o = put_st_4(st, o, 34, 44, 34, 107) in
  let o = put_st_4(st, o, 105, 110, 100, 34) in
  let o = put_st_4(st, o, 58, 34, 112, 34) in
  let o = put_st_4(st, o, 44, 34, 115, 116) in
  let o = put_st_4(st, o, 97, 116, 117, 115) in
  let o = put_st_4(st, o, 34, 58, 34, 97) in
  let o = put_st_4(st, o, 99, 116, 105, 118) in
  let o = put_st_4(st, o, 101, 34, 44, 34) in
  let o = put_st_4(st, o, 110, 101, 120, 116) in
  let o = put_st_4(st, o, 95, 115, 116, 101) in
  let o = put_st_4(st, o, 112, 34, 58, 34) in
  let o = put_st_4(st, o, 103, 111, 34, 44) in
  let o = put_st_4(st, o, 34, 118, 101, 114) in
  let o = put_st_4(st, o, 105, 102, 121, 34) in
  let o = put_st_4(st, o, 58, 34, 111, 107) in
  let o = put_st_b(st, put_st_b(st, o, 34), 125) in
  let s1 = run_scan(st, o, 0) in
  let ok1 = (sget(s1, 25) == 0 && sget(s1, 21) == 1 && sget(s1, 22) == 1) ? 1 : 0 in
  // Negative test
  let o2 = put_st_4(s1, 0, 123, 34, 105, 100) in
  let o2 = put_st_4(s1, o2, 34, 58, 34, 97) in
  let o2 = put_st_b(s1, put_st_b(s1, o2, 34), 125) in
  let s2 = run_scan(s1, o2, 0) in
  let ok2 = (sget(s2, 25) == 1 && sget(s2, 21) == 0) ? 1 : 0 in
  // Cycle positive test: {"id":"a","depends_on":["b"]}\n{"id":"b","depends_on":["a"]}
  let c0 = put_st_4(s2, 0, 123, 34, 105, 100) in
  let c0 = put_st_4(s2, c0, 34, 58, 34, 97) in
  let c0 = put_st_4(s2, c0, 34, 44, 34, 100) in
  let c0 = put_st_4(s2, c0, 101, 112, 101, 110) in
  let c0 = put_st_4(s2, c0, 100, 115, 95, 111) in
  let c0 = put_st_4(s2, c0, 110, 34, 58, 91) in
  let c0 = put_st_4(s2, c0, 34, 98, 34, 93) in
  let c0 = put_st_4(s2, c0, 125, 10, 123, 34) in
  let c0 = put_st_4(s2, c0, 105, 100, 34, 58) in
  let c0 = put_st_4(s2, c0, 34, 98, 34, 44) in
  let c0 = put_st_4(s2, c0, 34, 100, 101, 112) in
  let c0 = put_st_4(s2, c0, 101, 110, 100, 115) in
  let c0 = put_st_4(s2, c0, 95, 111, 110, 34) in
  let c0 = put_st_4(s2, c0, 58, 91, 34, 97) in
  let c0 = put_st_4(s2, c0, 34, 93, 125, 10) in
  let cyc1 = detect_dep_cycle(s2, c0) in
  let ok3 = cyc1 == 1 ? 1 : 0 in
  // Cycle negative test: {"id":"a","depends_on":["b"]}\n{"id":"b","depends_on":[]}
  let c1 = put_st_4(s2, 0, 123, 34, 105, 100) in
  let c1 = put_st_4(s2, c1, 34, 58, 34, 97) in
  let c1 = put_st_4(s2, c1, 34, 44, 34, 100) in
  let c1 = put_st_4(s2, c1, 101, 112, 101, 110) in
  let c1 = put_st_4(s2, c1, 100, 115, 95, 111) in
  let c1 = put_st_4(s2, c1, 110, 34, 58, 91) in
  let c1 = put_st_4(s2, c1, 34, 98, 34, 93) in
  let c1 = put_st_4(s2, c1, 125, 10, 123, 34) in
  let c1 = put_st_4(s2, c1, 105, 100, 34, 58) in
  let c1 = put_st_4(s2, c1, 34, 98, 34, 44) in
  let c1 = put_st_4(s2, c1, 34, 100, 101, 112) in
  let c1 = put_st_4(s2, c1, 101, 110, 100, 115) in
  let c1 = put_st_4(s2, c1, 95, 111, 110, 34) in
  let c1 = put_st_4(s2, c1, 58, 91, 93, 125) in
  let cyc2 = detect_dep_cycle(s2, c1) in
  let ok4 = cyc2 == 0 ? 1 : 0 in
  let ok = (ok1 == 1 && ok2 == 1 && ok3 == 1 && ok4 == 1) ? 1 : 0 in
  let ob = ob_put4(sset(s2, 0, 0), 71, 83, 95, 67) in
  let ob = ob_put4(ob, 79, 78, 84, 95) in
  let ob = ob_put4(ob, 83, 84, 95, ok == 1 ? 79 : 70) in
  let ob = ok == 1 ? ob_put(ob_put(ob, 75), 10) : ob_put4(ob, 65, 73, 76, 10) in
  let fl = ob_flush(ob) in
  (ok == 1 ? 0 : 1) + (fl & 0);

/// gs_continuation: is check (p) -> int = ub(p, 0) == 99 && ub(p, 1) == 104 && ub(p, 2) == 101 ? 1 : 0;.
fn is_check(p:int) -> int = (ub(p, 0) == 99 && ub(p, 1) == 104 && ub(p, 2) == 101 && ub(p, 3) == 99 && ub(p, 4) == 107 && ub(p, 5) == 0) ? 1 : 0;
/// gs_continuation: is next (p) -> int = ub(p, 0) == 110 && ub(p, 1) == 101 && ub(p, 2) == 120 ? 1 : 0;.
fn is_next(p:int) -> int = (ub(p, 0) == 110 && ub(p, 1) == 101 && ub(p, 2) == 120 && ub(p, 3) == 116 && ub(p, 4) == 0) ? 1 : 0;
/// gs_continuation: is claim (p) -> int = ub(p, 0) == 99 && ub(p, 1) == 108 && ub(p, 2) == 97 ? 1 : 0;.
fn is_claim(p:int) -> int = (ub(p, 0) == 99 && ub(p, 1) == 108 && ub(p, 2) == 97 && ub(p, 3) == 105 && ub(p, 4) == 109 && ub(p, 5) == 0) ? 1 : 0;
/// gs_continuation: is release (p) -> int = ub(p, 0) == 114 && ub(p, 1) == 101 && ub(p, 2) == 108 ? 1 : 0;.
fn is_release(p:int) -> int = (buf_u64(p, 0) == 28555834798400882) ? 1 : 0;
/// gs_continuation: is add idea (p) -> int = ub(p, 0) == 97 && ub(p, 1) == 100 && ub(p, 2) == 100 ? 1 : 0;.
fn is_add_idea(p:int) -> int = (buf_u64(p, 0) == 7018125997222683745 && buf_u64(p, 1) == 27414554676651108) ? 1 : 0;
/// gs_continuation: is gc locks (p) -> int = ub(p, 0) == 103 && ub(p, 1) == 99 && ub(p, 2) == 45 ? 1 : 0;.
fn is_gc_locks(p:int) -> int = (buf_u64(p, 0) == 8316850467077186407 && buf_u64(p, 1) == 32487697137020259) ? 1 : 0;
/// gs_continuation: is projects (p) -> int = ub(p, 0) == 112 && ub(p, 1) == 114 && ub(p, 2) == 111 ? 1 : 0;.
fn is_projects(p:int) -> int = (buf_u64(p, 0) == 8319383698888684144 && buf_u64(p, 1) == 32497592573783922) ? 1 : 0;
/// gs_continuation: is done (p) -> int = ub(p, 0) == 100 && ub(p, 1) == 111 && ub(p, 2) == 110 && ub(p, 3) == 101 && ub(p, 4) == 0 ? 1 : 0;.
fn is_done(p:int) -> int = ub(p, 0) == 100 && ub(p, 1) == 111 && ub(p, 2) == 110 && ub(p, 3) == 101 && ub(p, 4) == 0 ? 1 : 0;

/// gs_continuation: emit err (st, code, a, b, ...) -> int =.
effect(write, mmap)
fn emit_err(st:int, code:int, a:int, b:int, c:int, d:int) -> int =
  let ob = ob_put4(sset(st, 0, 0), 71, 83, 95, 67) in
  let ob = ob_put4(ob, 79, 78, 84, 95) in
  let ob = ob_put4(ob, 69, 82, 82, 32) in
  let ob = ob_put(ob_put4(ob, a, b, c, d), 10) in
  let fl = ob_flush(ob) in
  code + (fl & 0);

/// gs_continuation: cmd check run (st, path) -> int =.
effect(openat, read, close, write, mmap)
fn cmd_check_run(st:int, path:int) -> int =
  let n = read_file(st, path) in
  n <= 0 ? 2 :
  let s1 = run_scan(st, n, 0) in
  let fail = sget(s1, 25) in
  let tot = sget(s1, 21) in
  let cyc = detect_dep_cycle(s1, n) in
  let ok = (fail == 0 && tot > 0 && cyc == 0) ? 1 : 0 in
  let ob = ob_put4(sset(s1, 0, 0), 71, 83, 95, 67) in
  let ob = ob_put4(ob, 79, 78, 84, 95) in
  let ob = ok == 1 ? ob_put(ob_put(ob, 79), 75) : ob_put4(ob, 70, 65, 73, 76) in
  let ob = ob_put_int(ob_put4(ob, 32, 116, 61, 32), tot) in
  let ob = ob_put_int(ob_put4(ob, 32, 97, 61, 32), sget(s1, 22)) in
  let ob = ob_put_int(ob_put4(ob, 32, 113, 61, 32), sget(s1, 23)) in
  let ob = ob_put_int(ob_put4(ob, 32, 105, 61, 32), sget(s1, 24)) in
  let ob = ob_put_int(ob_put4(ob, 32, 102, 61, 32), fail) in
  let ob = ob_put_int(ob_put4(ob, 32, 118, 50, 61), sget(s1, 50)) in
  let ob = ob_put_int(ob_put(ob_put(ob_put(ob, 32), 99), 61), cyc) in
  let ob = ob_put(ob, 10) in
  let fl = ob_flush(ob) in
  (ok == 1 ? 0 : (cyc == 1 ? 8 : 1)) + (fl & 0);

/// gs_continuation: cmd projects run (st, path) -> int =.
effect(openat, read, close, write, mmap)
fn cmd_projects_run(st:int, path:int) -> int =
  let n = read_file(st, path) in
  n <= 0 ? 2 :
  let s1 = run_scan(st, n, 9) in
  let fail = sget(s1, 25) in
  let tot = sget(s1, 21) in
  let ok = (fail == 0 && tot > 0) ? 1 : 0 in
  let ob = ob_put4(sset(s1, 0, 0), 71, 83, 95, 80) in
  let ob = ob_put4(ob, 82, 79, 74, 95) in
  let ob = ok == 1 ? ob_put(ob_put(ob, 79), 75) : ob_put4(ob, 70, 65, 73, 76) in
  let ob = ob_put_int(ob_put4(ob, 32, 110, 61, 32), tot) in
  let ob = ob_put_int(ob_put4(ob, 32, 102, 61, 32), fail) in
  let ob = ob_put(ob, 10) in
  let fl = ob_flush(ob) in
  (ok == 1 ? 0 : 1) + (fl & 0);

/// gs_continuation: gcnt main after mmap (st, argc) -> int =.
effect(openat, read, close, write, mmap, exit_group, rename, unlink, getpid)
fn gcnt_main_after_mmap(st:int, argc:int) -> int =
  let a1 = cli_argv_ptr(1) in
  is_selftest(a1) == 1 ? sys_exit(run_selftest(st)) :
  argc < 3 ? sys_exit(201) :
  let path = cli_argv_ptr(2) in
  is_check(a1) == 1 ? sys_exit(cmd_check_run(st, path)) :
  is_next(a1) == 1 ? (
    let n = read_file(st, path) in
    n <= 0 ? sys_exit(2) :
    let cyc = detect_dep_cycle(st, n) in
    cyc != 0 ? sys_exit(emit_err(st, 8, 67, 89, 67, 76)) :
    let s1 = run_topo_next(st, n) in
    let fail = aget(s1, 32) in
    let fl = ob_flush(s1) in
    sys_exit((fail == 0 ? 0 : 1) + (fl & 0))
  ) :
  is_claim(a1) == 1 ? (
    argc < 7 ? sys_exit(201) :
    let tid = cli_argv_ptr(3) in
    let agent = cli_argv_ptr(4) in
    let ttl = parse_uint_cstr(st, cli_argv_ptr(5)) in
    let now_ts = parse_uint_cstr(st, cli_argv_ptr(6)) in
    let exp_ts = now_ts + ttl in
    let lfd = gcnt_acquire_lock(st, path) in
    lfd < 0 ? sys_exit(emit_err(st, 7, 76, 75, 69, 82)) :
    let n = read_file(st, path) in
    n <= 0 ? (let rl = gcnt_release_lock(st, lfd) in sys_exit(2 + (rl & 0))) :
    let cyc = detect_dep_cycle(st, n) in
    cyc != 0 ? (let rl = gcnt_release_lock(st, lfd) in sys_exit(emit_err(st, 8, 67, 89, 67, 76) + (rl & 0))) :
    let sf = find_line_by_id(st, n, tid) in
    sget(sf, 61) == 0 ? (let rl = gcnt_release_lock(st, lfd) in sys_exit(emit_err(sf, 3, 78, 79, 73, 68) + (rl & 0))) :
    let t_ls = sget(sf, 62) in
    let t_le = sget(sf, 63) in
    let has_obj = sget(sf, 47) in
    let cur_exp = sget(sf, 44) in
    let same_agent = (has_obj == 1 && eq_buf_cstr(sf, sget(sf, 42), sget(sf, 43), agent) == 1) ? 1 : 0 in
    (has_obj == 1 && cur_exp > now_ts && same_agent == 0) ? (let rl = gcnt_release_lock(st, lfd) in sys_exit(emit_err(sf, 4, 76, 79, 67, 75) + (rl & 0))) :
    let deps_ok = check_target_deps(sf, n, sget(sf, 45), t_le) in
    deps_ok == 0 ? (let rl = gcnt_release_lock(st, lfd) in sys_exit(emit_err(sf, 5, 68, 69, 80, 83) + (rl & 0))) :
    let sr = scan_line(sf, t_ls, t_le) in
    let sw = rewrite_with_lock(sset(sset(sset(sset(sr, 4, sget(sr, 40)), 5, 1), 6, agent), 7, exp_ts), n, t_ls, t_le) in
    let wr = gcnt_atomic_write_file(sw, path) in
    let rl = gcnt_release_lock(st, lfd) in
    wr != 0 ? sys_exit(emit_err(sw, 7, 73, 79, 69, 82) + (rl & 0)) :
    let ob = ob_put4(sset(sw, 0, 0), 71, 83, 95, 67) in
    let ob = ob_put4(ob, 79, 78, 84, 95) in
    let ob = ob_put4(ob, 67, 76, 65, 73) in
    let ob = gcnt_ob_put_cstr(ob_put(ob_put4(ob, 77, 95, 79, 75), 32), tid) in
    let ob = ob_put(ob_put_int(ob_put(ob, 32), exp_ts), 10) in
    let fl = ob_flush(ob) in
    sys_exit(0 + (fl & 0) + (rl & 0))
  ) :
  is_release(a1) == 1 ? (
    argc < 6 ? sys_exit(201) :
    let tid = cli_argv_ptr(3) in
    let agent = cli_argv_ptr(4) in
    let now_ts = parse_uint_cstr(st, cli_argv_ptr(5)) in
    let lfd = gcnt_acquire_lock(st, path) in
    lfd < 0 ? sys_exit(emit_err(st, 7, 76, 75, 69, 82)) :
    let n = read_file(st, path) in
    n <= 0 ? (let rl = gcnt_release_lock(st, lfd) in sys_exit(2 + (rl & 0))) :
    let sf = find_line_by_id(st, n, tid) in
    sget(sf, 61) == 0 ? (let rl = gcnt_release_lock(st, lfd) in sys_exit(emit_err(sf, 3, 78, 79, 73, 68) + (rl & 0))) :
    let t_ls = sget(sf, 62) in
    let t_le = sget(sf, 63) in
    let lock_key_off = sget(sf, 40) in
    let has_obj = sget(sf, 47) in
    let cur_exp = sget(sf, 44) in
    let same_agent = (has_obj == 1 && eq_buf_cstr(sf, sget(sf, 42), sget(sf, 43), agent) == 1) ? 1 : 0 in
    (has_obj == 1 && cur_exp > now_ts && same_agent == 0) ? (let rl = gcnt_release_lock(st, lfd) in sys_exit(emit_err(sf, 4, 76, 79, 67, 75) + (rl & 0))) :
    let sw = rewrite_with_lock(sset(sset(sset(sset(sf, 4, lock_key_off), 5, 0), 6, agent), 7, 0), n, t_ls, t_le) in
    let wr = gcnt_atomic_write_file(sw, path) in
    let rl = gcnt_release_lock(st, lfd) in
    wr != 0 ? sys_exit(emit_err(sw, 7, 73, 79, 69, 82) + (rl & 0)) :
    let ob = ob_put4(sset(sw, 0, 0), 71, 83, 95, 67) in
    let ob = ob_put4(ob, 79, 78, 84, 95) in
    let ob = ob_put4(ob, 82, 69, 76, 95) in
    let ob = ob_put(gcnt_ob_put_cstr(ob_put(ob_put(ob_put(ob, 79), 75), 32), tid), 10) in
    let fl = ob_flush(ob) in
    sys_exit(0 + (fl & 0) + (rl & 0))
  ) :
  is_add_idea(a1) == 1 ? (
    argc < 6 ? sys_exit(201) :
    let tid = cli_argv_ptr(3) in
    let nstep = cli_argv_ptr(4) in
    let ver = cli_argv_ptr(5) in
    let lfd = gcnt_acquire_lock(st, path) in
    lfd < 0 ? sys_exit(emit_err(st, 7, 76, 75, 69, 82)) :
    let n = read_file(st, path) in
    n <= 0 ? (let rl = gcnt_release_lock(st, lfd) in sys_exit(2 + (rl & 0))) :
    let sf = find_line_by_id(st, n, tid) in
    sget(sf, 61) != 0 ? (let rl = gcnt_release_lock(st, lfd) in sys_exit(emit_err(sf, 6, 68, 85, 80, 73) + (rl & 0))) :
    let a0 = wb_put_buf(sset(sf, 30, 0), 0, n) in
    let a1b = (n > 0 && ub(a0 + 65536, n - 1) != 10) ? wb_put(a0, 10) : a0 in
    let a2 = wb_put(wb_put(wb_put(wb_put4(a1b, 123, 34, 105, 100), 34), 58), 34) in
    let a3 = wb_put_cstr(a2, tid) in
    let a4 = wb_put4(wb_put4(wb_put4(a3, 34, 44, 34, 107), 105, 110, 100, 34), 58, 34, 105, 100) in
    let a5 = wb_put4(wb_put4(wb_put4(a4, 101, 97, 34, 44), 34, 115, 116, 97), 116, 117, 115, 34) in
    let a6 = wb_put4(wb_put4(a5, 58, 34, 113, 117), 101, 117, 101, 100) in
    let a7 = wb_put4(wb_put4(wb_put4(a6, 34, 44, 34, 110), 101, 120, 116, 95), 115, 116, 101, 112) in
    let a8 = wb_put_cstr(wb_put(wb_put(wb_put(a7, 34), 58), 34), nstep) in
    let a9 = wb_put4(wb_put4(wb_put(wb_put(a8, 34), 44), 34, 118, 101, 114), 105, 102, 121, 34) in
    let a10 = wb_put_cstr(wb_put(wb_put(a9, 58), 34), ver) in
    let a11 = wb_put4(wb_put4(wb_put4(a10, 34, 44, 34, 111), 119, 110, 101, 114), 95, 108, 111, 99) in
    let a12 = wb_put4(wb_put4(a11, 107, 34, 58, 110), 117, 108, 108, 44) in
    let a13 = wb_put4(wb_put4(wb_put4(a12, 34, 100, 101, 112), 101, 110, 100, 115), 95, 111, 110, 34) in
    let a14 = wb_put4(wb_put4(wb_put4(a13, 58, 91, 93, 44), 34, 97, 99, 99), 101, 112, 116, 97) in
    let a15 = wb_put4(wb_put4(wb_put4(a14, 110, 99, 101, 34), 58, 34, 111, 107), 34, 125, 10, 10) in
    let a16 = sset(a15, 30, sget(a15, 30) - 1) in
    let wr = gcnt_atomic_write_file(a16, path) in
    let rl = gcnt_release_lock(st, lfd) in
    wr != 0 ? sys_exit(emit_err(a16, 7, 73, 79, 69, 82) + (rl & 0)) :
    let ob = ob_put4(sset(a16, 0, 0), 71, 83, 95, 67) in
    let ob = ob_put4(ob, 79, 78, 84, 95) in
    let ob = ob_put4(ob, 65, 68, 68, 95) in
    let ob = ob_put(gcnt_ob_put_cstr(ob_put(ob_put(ob_put(ob, 79), 75), 32), tid), 10) in
    let fl = ob_flush(ob) in
    sys_exit(0 + (fl & 0) + (rl & 0))
  ) :
  is_gc_locks(a1) == 1 ? (
    argc < 4 ? sys_exit(201) :
    let now_ts = parse_uint_cstr(st, cli_argv_ptr(3)) in
    let lfd = gcnt_acquire_lock(st, path) in
    lfd < 0 ? sys_exit(emit_err(st, 7, 76, 75, 69, 82)) :
    let n = read_file(st, path) in
    n <= 0 ? (let rl = gcnt_release_lock(st, lfd) in sys_exit(2 + (rl & 0))) :
    let sg = run_gc_locks(st, n, now_ts) in
    let cleaned = aget(sg, 4) in
    let wr = cleaned > 0 ? gcnt_atomic_write_file(sg, path) : 0 in
    let rl = gcnt_release_lock(st, lfd) in
    wr != 0 ? sys_exit(emit_err(sg, 7, 73, 79, 69, 82) + (rl & 0)) :
    let ob = ob_put4(sset(sg, 0, 0), 71, 83, 95, 67) in
    let ob = ob_put4(ob, 79, 78, 84, 95) in
    let ob = ob_put4(ob, 71, 67, 95, 79) in
    let ob = ob_put4(ob, 75, 32, 99, 61) in
    let ob = ob_put(ob_put_int(ob, cleaned), 10) in
    let fl = ob_flush(ob) in
    sys_exit(0 + (fl & 0) + (rl & 0))
  ) :
  is_done(a1) == 1 ? (
    argc < 6 ? sys_exit(201) :
    sys_exit(cmd_done(st, path, cli_argv_ptr(3), cli_argv_ptr(4), cli_argv_ptr(5)))
  ) :
  is_projects(a1) == 1 ? sys_exit(cmd_projects_run(st, path)) : sys_exit(201);

/// gs_continuation: main (argc_dummy) -> int =.
effect(openat, read, close, write, mmap, exit_group, rename, unlink, getpid)
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(201) :
  let st = sys_mmap_rw(2359296) in
  st <= 0 ? sys_exit(202) :
  gcnt_main_after_mmap(st, argc);
