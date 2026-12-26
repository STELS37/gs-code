// std/compute_pool_wal_compact_e2e.gs
// Phase 3 Streaming WAL Compaction, Checkpoint Truncation, Partial-Disk Recovery & Key Rotation (Zero-Libc Pure-GS):
//   - Raw 6-record chained Merkle WAL (288 B) spanning signing key rotation epoch 1 -> 2
//   - Compacts records 1..4 into a 40-byte checkpoint (CPK1) + 2 tail WAL records (96 B) = 136 B (< 288 B)
//   - Cold roundtrip (write -> fsync -> close -> reopen) on raw & compacted segments
//   - Unified Merkle verification across checkpoint + tail WAL matches raw WAL root
//   - Simultaneous key rotation: epoch 1 revoked for post-cutoff writes (401), forged MAC (401), stale gen (409)
//   - Partial-disk recovery: short checkpoint header (err=1), torn partial tail (recovers committed 2/2 + err=3),
//     corrupted checkpoint header CRC (err=4), corrupted mid-tail CRC (bcnt=0, err=2)
import "std/arena.gs"

fn wc_fnv_step(h:int, b:int) -> int = (((h ^ (b & 255)) * 16777619) & 4294967295);

fn wc_fnv_u32(h:int, v:int) -> int =
  let h0 = wc_fnv_step(h, v & 255) in
  let h1 = wc_fnv_step(h0, (v >> 8) & 255) in
  let h2 = wc_fnv_step(h1, (v >> 16) & 255) in
  wc_fnv_step(h2, (v >> 24) & 255);

effect(mmap)
fn wc_fnv_buf_step(acc:int, i:int, ctx:int) -> int =
  let len = k_get_u32_le(ctx, 8) in
  i >= len ? acc :
  let buf = k_get_u64_le(ctx, 0) in
  let off = k_get_u32_le(ctx, 12) in
  wc_fnv_step(acc, kb(buf, off + i));

effect(mmap)
fn wc_fnv_buf(buf:int, off:int, len:int, ctx:int) -> int =
  let _0 = k_put_u64_le(ctx, 0, buf) in
  let _1 = k_put_u32_le(ctx, 8, len) in
  let _2 = k_put_u32_le(ctx, 12, off) in
  iterate(wc_fnv_buf_step, 40, 2166136261, ctx) + ((_0 + _1 + _2) & 0);

fn wc_epoch_key(epoch:int, gen:int) -> int =
  wc_fnv_u32(wc_fnv_u32(2166136261, epoch ^ 1640531527), gen ^ 2654435761);

fn wc_sign(epoch:int, gen:int, prev_r:int, task_h:int, wid:int, lid:int) -> int =
  let h0 = wc_fnv_u32(2166136261, wc_epoch_key(epoch, gen)) in
  let h1 = wc_fnv_u32(h0, prev_r) in
  let h2 = wc_fnv_u32(h1, task_h) in
  let h3 = wc_fnv_u32(h2, wid) in
  wc_fnv_u32(h3, lid);

fn wc_merkle_next(prev_r:int, mac:int) -> int =
  wc_fnv_u32(wc_fnv_u32(2166136261, prev_r), mac);

effect(mmap, write)
fn wc_write_step(acc:int, i:int, ctx:int) -> int =
  let total = k_get_u32_le(ctx, 16) in
  let off = k_get_u32_le(ctx, 4) in
  (acc < 0 || off >= total) ? acc :
  let fd = k_get_u32_le(ctx, 0) in
  let buf = k_get_u64_le(ctx, 8) in
  let n = sys_write(fd, buf + off, total - off) in
  n <= 0 ? (0 - 1) :
  let _no = k_put_u32_le(ctx, 4, off + n) in
  (acc + n) + (_no & 0);

effect(mmap, write)
fn wc_write_all(fd:int, buf:int, len:int, ctx:int) -> int =
  let _0 = k_put_u32_le(ctx, 0, fd) in
  let _1 = k_put_u32_le(ctx, 4, 0) in
  let _2 = k_put_u64_le(ctx, 8, buf) in
  let _3 = k_put_u32_le(ctx, 16, len) in
  let _4 = k_put_u32_le(ctx, 20, 0) in
  iterate(wc_write_step, 16, 0, ctx) + ((_0 + _1 + _2 + _3 + _4) & 0);

effect(mmap, read)
fn wc_read_step(acc:int, i:int, ctx:int) -> int =
  let total = k_get_u32_le(ctx, 16) in
  let off = k_get_u32_le(ctx, 4) in
  let eof = k_get_u32_le(ctx, 20) in
  (eof != 0 || off >= total) ? acc :
  let fd = k_get_u32_le(ctx, 0) in
  let buf = k_get_u64_le(ctx, 8) in
  let n = sys_read(fd, buf + off, total - off) in
  n <= 0 ?
    let _ef = k_put_u32_le(ctx, 20, 1) in
    acc + (_ef & 0) :
  let _no = k_put_u32_le(ctx, 4, off + n) in
  (acc + n) + (_no & 0);

effect(mmap, read)
fn wc_read_exact(fd:int, buf:int, len:int, ctx:int) -> int =
  let _0 = k_put_u32_le(ctx, 0, fd) in
  let _1 = k_put_u32_le(ctx, 4, 0) in
  let _2 = k_put_u64_le(ctx, 8, buf) in
  let _3 = k_put_u32_le(ctx, 16, len) in
  let _4 = k_put_u32_le(ctx, 20, 0) in
  iterate(wc_read_step, 16, 0, ctx) + ((_0 + _1 + _2 + _3 + _4) & 0);

effect(mmap)
fn wc_wal_append(wal:int, off:int, seq:int, prev_r:int, task_h:int, wid:int, epoch:int, gen:int, lid:int, fctx:int) -> int =
  let mac = wc_sign(epoch, gen, prev_r, task_h, wid, lid) in
  let nroot = wc_merkle_next(prev_r, mac) in
  let _0 = k_put_u32_le(wal, off + 0, 1129337431) in
  let _1 = k_put_u32_le(wal, off + 4, seq) in
  let _2 = k_put_u32_le(wal, off + 8, prev_r) in
  let _3 = k_put_u32_le(wal, off + 12, task_h) in
  let _4 = k_put_u32_le(wal, off + 16, wid) in
  let _5 = k_put_u32_le(wal, off + 20, epoch) in
  let _6 = k_put_u32_le(wal, off + 24, gen) in
  let _7 = k_put_u32_le(wal, off + 28, mac) in
  let _8 = k_put_u32_le(wal, off + 32, nroot) in
  let _9 = k_put_u32_le(wal, off + 36, lid) in
  let crc = wc_fnv_buf(wal, off, 40, fctx) in
  let _10 = k_put_u32_le(wal, off + 40, crc) in
  let _11 = k_put_u32_le(wal, off + 44, 0) in
  nroot + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11) & 0);

effect(mmap)
fn wc_ckpt_write(buf:int, last_seq:int, root:int, cur_ep:int, grace_ep:int, min_gen:int, fctx:int) -> int =
  let _0 = k_put_u32_le(buf, 0, 1129335601) in
  let _1 = k_put_u32_le(buf, 4, last_seq) in
  let _2 = k_put_u32_le(buf, 8, root) in
  let _3 = k_put_u32_le(buf, 12, cur_ep) in
  let _4 = k_put_u32_le(buf, 16, grace_ep) in
  let _5 = k_put_u32_le(buf, 20, min_gen) in
  let _6 = k_put_u32_le(buf, 24, 1) in
  let _7 = k_put_u32_le(buf, 28, 40) in
  let crc = wc_fnv_buf(buf, 0, 32, fctx) in
  let _8 = k_put_u32_le(buf, 32, crc) in
  let _9 = k_put_u32_le(buf, 36, 0) in
  40 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9) & 0);

effect(mmap)
fn wc_copy_step(acc:int, i:int, ctx:int) -> int =
  let len = k_get_u32_le(ctx, 16) in
  i >= len ? acc :
  let dst = k_get_u64_le(ctx, 0) in
  let src = k_get_u64_le(ctx, 8) in
  let _w = ksb(dst, i, kb(src, i)) in
  (acc + 1) + (_w & 0);

effect(mmap)
fn wc_copy_bytes(dst:int, src:int, len:int, ctx:int) -> int =
  let _0 = k_put_u64_le(ctx, 0, dst) in
  let _1 = k_put_u64_le(ctx, 8, src) in
  let _2 = k_put_u32_le(ctx, 16, len) in
  iterate(wc_copy_step, 128, 0, ctx) + ((_0 + _1 + _2) & 0);

effect(mmap)
fn wc_tail_step(count:int, i:int, rctx:int) -> int =
  let err = k_get_u32_le(rctx, 24) in
  let off = k_get_u32_le(rctx, 12) in
  let sz = k_get_u32_le(rctx, 8) in
  (err != 0 || off >= sz) ? count :
  (off + 48) > sz ?
    let _e = k_put_u32_le(rctx, 24, 3) in
    count + (_e & 0) :
  let buf = k_get_u64_le(rctx, 0) in
  let fctx = k_get_u64_le(rctx, 16) in
  let prev_root = k_get_u32_le(rctx, 28) in
  let min_ep = k_get_u32_le(rctx, 32) in
  let magic = k_get_u32_le(buf, off + 0) in
  let rec_prev = k_get_u32_le(buf, off + 8) in
  let task_h = k_get_u32_le(buf, off + 12) in
  let wid = k_get_u32_le(buf, off + 16) in
  let ep = k_get_u32_le(buf, off + 20) in
  let gen = k_get_u32_le(buf, off + 24) in
  let mac = k_get_u32_le(buf, off + 28) in
  let rec_root = k_get_u32_le(buf, off + 32) in
  let lid = k_get_u32_le(buf, off + 36) in
  let rec_crc = k_get_u32_le(buf, off + 40) in
  let exp_crc = wc_fnv_buf(buf, off, 40, fctx) in
  let exp_mac = wc_sign(ep, gen, rec_prev, task_h, wid, lid) in
  let exp_root = wc_merkle_next(rec_prev, mac) in
  (magic != 1129337431 || rec_crc != exp_crc || ep < min_ep || mac != exp_mac || rec_prev != prev_root || rec_root != exp_root) ?
    let _e = k_put_u32_le(rctx, 24, 2) in
    count + (_e & 0) :
  let _no = k_put_u32_le(rctx, 12, off + 48) in
  let _nr = k_put_u32_le(rctx, 28, rec_root) in
  (count + 1) + ((_no + _nr) & 0);

effect(mmap)
fn wc_replay_raw(buf:int, sz:int, rctx:int, fctx:int) -> int =
  let _0 = k_put_u64_le(rctx, 0, buf) in
  let _1 = k_put_u32_le(rctx, 8, sz) in
  let _2 = k_put_u32_le(rctx, 12, 0) in
  let _3 = k_put_u64_le(rctx, 16, fctx) in
  let _4 = k_put_u32_le(rctx, 24, 0) in
  let _5 = k_put_u32_le(rctx, 28, 0) in
  let _6 = k_put_u32_le(rctx, 32, 1) in
  let _7 = k_put_u32_le(rctx, 36, 1) in
  iterate(wc_tail_step, 16, 0, rctx) + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

effect(mmap)
fn wc_replay_compacted(buf:int, sz:int, rctx:int, fctx:int) -> int =
  let _0 = k_put_u64_le(rctx, 0, buf) in
  let _1 = k_put_u32_le(rctx, 8, sz) in
  let _2 = k_put_u64_le(rctx, 16, fctx) in
  sz < 40 ?
    let _e = k_put_u32_le(rctx, 24, 1) in
    0 + ((_0 + _1 + _2 + _e) & 0) :
  let magic = k_get_u32_le(buf, 0) in
  let root = k_get_u32_le(buf, 8) in
  let cur_ep = k_get_u32_le(buf, 12) in
  let min_gen = k_get_u32_le(buf, 20) in
  let rec_crc = k_get_u32_le(buf, 32) in
  let exp_crc = wc_fnv_buf(buf, 0, 32, fctx) in
  (magic != 1129335601 || rec_crc != exp_crc) ?
    let _e = k_put_u32_le(rctx, 24, 4) in
    0 + ((_0 + _1 + _2 + _e) & 0) :
  let _3 = k_put_u32_le(rctx, 12, 40) in
  let _4 = k_put_u32_le(rctx, 24, 0) in
  let _5 = k_put_u32_le(rctx, 28, root) in
  let _6 = k_put_u32_le(rctx, 32, cur_ep) in
  let _7 = k_put_u32_le(rctx, 36, min_gen) in
  iterate(wc_tail_step, 16, 0, rctx) + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0);

fn wc_check_incoming(epoch:int, cur_ep:int, gen:int, min_gen:int, prev_r:int, task_h:int, wid:int, lid:int, mac:int) -> int =
  gen < min_gen ? 409 :
  epoch != cur_ep ? 401 :
  wc_sign(epoch, gen, prev_r, task_h, wid, lid) != mac ? 401 : 0;

effect(mmap, openat, write, read, fsync, close, unlinkat)
fn wc_cold_rt(src:int, dst:int, sz:int, ioctx:int) -> int =
  let _u0 = sys_unlinkat(0 - 100, "/tmp/gs_cp_compact_wal.log", 0) in
  let fdw = sys_openat(0 - 100, "/tmp/gs_cp_compact_wal.log", 131649, 420) in
  let wn = fdw >= 0 ? wc_write_all(fdw, src, sz, ioctx) : 0 in
  let fs = fdw >= 0 ? sys_fsync(fdw) : (0 - 1) in
  let cw = fdw >= 0 ? sys_close(fdw) : (0 - 1) in
  let fdr = (wn == sz && fs == 0 && cw == 0) ? sys_openat(0 - 100, "/tmp/gs_cp_compact_wal.log", 131072, 0) : (0 - 1) in
  let rn = fdr >= 0 ? wc_read_exact(fdr, dst, sz, ioctx) : 0 in
  let cr = fdr >= 0 ? sys_close(fdr) : (0 - 1) in
  let _u1 = sys_unlinkat(0 - 100, "/tmp/gs_cp_compact_wal.log", 0) in
  (fdw >= 0 && wn == sz && fs == 0 && cw == 0 && fdr >= 0 && rn == sz && cr == 0) ? 1 + ((_u0 + _u1) & 0) : 0;

effect(mmap, openat, write, read, fsync, close, unlinkat, exit_group)
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(16384) in
  mem <= 0 ? 10 :
  let _ai = arena_init(mem, 16384) in
  let raw = mem + 1024 in
  let raw_r = mem + 2048 in
  let cmp_buf = mem + 3072 in
  let cmp_r = mem + 4096 in
  let fctx = mem + 8192 in
  let rctx = mem + 8256 in
  let ioctx = mem + 8320 in
  let cctx = mem + 8384 in

  let r1 = wc_wal_append(raw, 0,   1, 0,  5001, 0, 1, 1, 301, fctx) in
  let r2 = wc_wal_append(raw, 48,  2, r1, 5002, 1, 1, 2, 302, fctx) in
  let r3 = wc_wal_append(raw, 96,  3, r2, 5003, 0, 1, 2, 303, fctx) in
  let r4 = wc_wal_append(raw, 144, 4, r3, 5004, 2, 2, 3, 304, fctx) in
  let r5 = wc_wal_append(raw, 192, 5, r4, 5005, 1, 2, 3, 305, fctx) in
  let r6 = wc_wal_append(raw, 240, 6, r5, 5006, 2, 2, 3, 306, fctx) in

  let raw_rt = wc_cold_rt(raw, raw_r, 288, ioctx) in
  let raw_cnt = raw_rt == 1 ? wc_replay_raw(raw_r, 288, rctx, fctx) : 0 in
  let raw_err = k_get_u32_le(rctx, 24) in
  let raw_root = k_get_u32_le(rctx, 28) in

  let ck_sz = wc_ckpt_write(cmp_buf, 4, r4, 2, 1, 3, fctx) in
  let cp_n = wc_copy_bytes(cmp_buf + 40, raw_r + 192, 96, cctx) in
  let cmp_sz = ck_sz + cp_n in

  let cmp_rt = (ck_sz == 40 && cp_n == 96 && cmp_sz < 288) ? wc_cold_rt(cmp_buf, cmp_r, cmp_sz, ioctx) : 0 in
  let cmp_cnt = cmp_rt == 1 ? wc_replay_compacted(cmp_r, cmp_sz, rctx, fctx) : 0 in
  let cmp_err = k_get_u32_le(rctx, 24) in
  let cmp_root = k_get_u32_le(rctx, 28) in

  let rev_mac = wc_sign(1, 3, r6, 5007, 1, 307) in
  let neg_revoked = wc_check_incoming(1, 2, 3, 3, r6, 5007, 1, 307, rev_mac) == 401 ? 1 : 0 in
  let cur_mac = wc_sign(2, 3, r6, 5007, 1, 307) in
  let neg_forged = wc_check_incoming(2, 2, 3, 3, r6, 5007, 1, 307, cur_mac ^ 1) == 401 ? 1 : 0 in
  let neg_stale = wc_check_incoming(2, 2, 2, 3, r6, 5007, 1, 307, cur_mac) == 409 ? 1 : 0 in

  let _sh = wc_replay_compacted(cmp_r, 20, rctx, fctx) in
  let sh_err = k_get_u32_le(rctx, 24) in

  let pt_cnt = wc_replay_compacted(cmp_r, cmp_sz + 24, rctx, fctx) in
  let pt_err = k_get_u32_le(rctx, 24) in
  let pt_root = k_get_u32_le(rctx, 28) in

  let hob = kb(cmp_r, 10) in
  let _hcb = ksb(cmp_r, 10, 255 - hob) in
  let hc_cnt = wc_replay_compacted(cmp_r, cmp_sz, rctx, fctx) in
  let hc_err = k_get_u32_le(rctx, 24) in
  let _hrb = ksb(cmp_r, 10, hob) in

  let tob = kb(cmp_r, 40 + 20) in
  let _tcb = ksb(cmp_r, 40 + 20, 255 - tob) in
  let tc_cnt = wc_replay_compacted(cmp_r, cmp_sz, rctx, fctx) in
  let tc_err = k_get_u32_le(rctx, 24) in
  let _trb = ksb(cmp_r, 40 + 20, tob) in

  let ok = (raw_rt == 1 && raw_cnt == 6 && raw_err == 0 && raw_root == r6 &&
            cmp_sz == 136 && cmp_rt == 1 && cmp_cnt == 2 && cmp_err == 0 && cmp_root == r6 &&
            neg_revoked == 1 && neg_forged == 1 && neg_stale == 1 &&
            sh_err == 1 && pt_cnt == 2 && pt_err == 3 && pt_root == r6 &&
            hc_cnt == 0 && hc_err == 4 && tc_cnt == 0 && tc_err == 2) ? 1 : 0 in
  let _keep = (_ai + _sh + _hcb + _hrb + _tcb + _trb) & 0 in
  ok == 1 ?
    let _w = sys_write(1, "GS_WAL_COMPACT=PASS raw=288B cmp=136B merkle_eq=OK key_rot=1->2 rev_neg=401 short_hdr=OK partial_tail=2/2 ckpt_crc=OK tail_crc=OK zero_libc=1\n", 142) in
    0 + ((_w + _keep) & 0) :
  let _f = sys_write(1, "GS_WAL_COMPACT=FAIL\n", 20) in
  1 + ((_f + _keep) & 0);
