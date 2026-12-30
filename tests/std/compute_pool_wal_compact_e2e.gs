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
import "std/compute_pool_cpk1_wire.gs"

effect(mmap)
/// Write a compaction checkpoint record with epoch, grace_ep, and min_gen.
fn wc_ckpt_write(buf:int, last_seq:int, root:int, cur_ep:int, grace_min:int, fctx:int) -> int =
  let grace_ep = grace_min & 4294967295 in
  let min_gen = (grace_min >> 32) & 4294967295 in
  let _0 = buf_set_u64(buf, 0, 1129335601 | ((last_seq & 4294967295) << 32)) in
  let _2 = buf_set_u64(buf, 8, (root & 4294967295) | ((cur_ep & 4294967295) << 32)) in
  let _4 = buf_set_u64(buf, 16, (grace_ep & 4294967295) | ((min_gen & 4294967295) << 32)) in
  let _6 = buf_set_u64(buf, 24, 171798691841) in
  let crc = cw_fnv_buf_40(buf, 0, 32, fctx) in
  let _8 = buf_set_u64(buf, 32, (crc & 4294967295) | 0) in
  40 + ((_0 + _2 + _4 + _6 + _8) & 0);

effect(mmap)
/// Copy len bytes from src into dst using context ctx.
fn wc_copy_bytes(dst:int, src:int, len:int, ctx:int) -> int =
  let _0 = k_put_u64_le(ctx, 0, dst) in
  let _1 = k_put_u64_le(ctx, 8, src) in
  let _2 = k_put_u32_le(ctx, 16, len) in
  iterate(cw_copy_step, 128, 0, ctx) + ((_0 + _1 + _2) & 0);

effect(mmap)
/// Replay one indexed post-checkpoint tail entry into rctx.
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
  let exp_crc = cw_fnv_buf_40(buf, off, 40, fctx) in
  let exp_mac = cw_sign(ep, gen, rec_prev, task_h, wid, lid) in
  let exp_root = cw_merkle_next(rec_prev, mac) in
  (magic != 1129337431 || rec_crc != exp_crc || ep < min_ep || mac != exp_mac || rec_prev != prev_root || rec_root != exp_root) ?
    let _e = k_put_u32_le(rctx, 24, 2) in
    count + (_e & 0) :
  let _no = k_put_u32_le(rctx, 12, off + 48) in
  let _nr = k_put_u32_le(rctx, 28, rec_root) in
  (count + 1) + ((_no + _nr) & 0);

effect(mmap)
/// Replay all uncompacted WAL entries from buf into recovery context rctx.
fn wc_replay_raw(buf:int, sz:int, rctx:int, fctx:int) -> int =
  let _0 = k_put_u64_le(rctx, 0, buf) in
  let _1 = buf_set_u64(rctx, 8, (sz & 4294967295) | 0) in
  let _3 = k_put_u64_le(rctx, 16, fctx) in
  let _4 = buf_set_u64(rctx, 24, 0) in
  let _6 = buf_set_u64(rctx, 32, 4294967297) in
  iterate(wc_tail_step, 16, 0, rctx) + ((_0 + _1 + _3 + _4 + _6) & 0);

effect(mmap)
/// Replay a checkpoint plus tail WAL entries from buf into rctx.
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
  let exp_crc = cw_fnv_buf_40(buf, 0, 32, fctx) in
  (magic != 1129335601 || rec_crc != exp_crc) ?
    let _e = k_put_u32_le(rctx, 24, 4) in
    0 + ((_0 + _1 + _2 + _e) & 0) :
  let _3 = k_put_u32_le(rctx, 12, 40) in
  let _4 = buf_set_u64(rctx, 24, 0 | ((root & 4294967295) << 32)) in
  let _6 = buf_set_u64(rctx, 32, (cur_ep & 4294967295) | ((min_gen & 4294967295) << 32)) in
  iterate(wc_tail_step, 16, 0, rctx) + ((_0 + _1 + _2 + _3 + _4 + _6) & 0);

/// Validate incoming request epoch, generation, and receipt MAC against thresholds.
fn wc_check_incoming(ep_pair:int, gen_pair:int, prev_r:int, task_h:int, wid_lid:int, mac:int) -> int =
  let epoch = ep_pair & 4294967295 in
  let cur_ep = (ep_pair >> 32) & 4294967295 in
  let gen = gen_pair & 4294967295 in
  let min_gen = (gen_pair >> 32) & 4294967295 in
  let wid = wid_lid & 4294967295 in
  let lid = (wid_lid >> 32) & 4294967295 in
  gen < min_gen ? 409 :
  epoch != cur_ep ? 401 :
  cw_sign(epoch, gen, prev_r, task_h, wid, lid) != mac ? 401 : 0;

effect(mmap, openat, write, read, fsync, close, unlinkat)
/// Persist and cold-reload compacted WAL bytes for roundtrip verification.
fn wc_cold_rt(src:int, dst:int, sz:int, ioctx:int) -> int =
  let _u0 = sys_unlinkat(0 - 100, "/tmp/gs_cp_compact_wal.log", 0) in
  let fdw = sys_openat(0 - 100, "/tmp/gs_cp_compact_wal.log", 655937, 420) in
  let wn = fdw >= 0 ? k_ctx_write_all(fdw, src, sz, ioctx) : 0 in
  let fs = fdw >= 0 ? sys_fsync(fdw) : (0 - 1) in
  let cw = fdw >= 0 ? sys_close(fdw) : (0 - 1) in
  let fdr = (wn == sz && fs == 0 && cw == 0) ? sys_openat(0 - 100, "/tmp/gs_cp_compact_wal.log", 655360, 0) : (0 - 1) in
  let rn = fdr >= 0 ? k_ctx_read_exact(fdr, dst, sz, ioctx) : 0 in
  let cr = fdr >= 0 ? sys_close(fdr) : (0 - 1) in
  let _u1 = sys_unlinkat(0 - 100, "/tmp/gs_cp_compact_wal.log", 0) in
  (fdw >= 0 && wn == sz && fs == 0 && cw == 0 && fdr >= 0 && rn == sz && cr == 0) ? 1 + ((_u0 + _u1) & 0) : 0;

effect(mmap, openat, write, read, fsync, close, unlinkat, exit_group)
/// Run the compute pool WAL compaction end-to-end verification test.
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

  let r1 = cw_wal_append_cpk1(raw, ((0 & 4294967295) | ((1 & 4294967295) << 32)), ((0 & 4294967295) | ((5001 & 4294967295) << 32)), ((0 & 4294967295) | ((1 & 4294967295) << 32)), ((1 & 4294967295) | ((301 & 4294967295) << 32)), fctx) in
  let r2 = cw_wal_append_cpk1(raw, ((48 & 4294967295) | ((2 & 4294967295) << 32)), ((r1 & 4294967295) | ((5002 & 4294967295) << 32)), ((1 & 4294967295) | ((1 & 4294967295) << 32)), ((2 & 4294967295) | ((302 & 4294967295) << 32)), fctx) in
  let r3 = cw_wal_append_cpk1(raw, ((96 & 4294967295) | ((3 & 4294967295) << 32)), ((r2 & 4294967295) | ((5003 & 4294967295) << 32)), ((0 & 4294967295) | ((1 & 4294967295) << 32)), ((2 & 4294967295) | ((303 & 4294967295) << 32)), fctx) in
  let r4 = cw_wal_append_cpk1(raw, ((144 & 4294967295) | ((4 & 4294967295) << 32)), ((r3 & 4294967295) | ((5004 & 4294967295) << 32)), ((2 & 4294967295) | ((2 & 4294967295) << 32)), ((3 & 4294967295) | ((304 & 4294967295) << 32)), fctx) in
  let r5 = cw_wal_append_cpk1(raw, ((192 & 4294967295) | ((5 & 4294967295) << 32)), ((r4 & 4294967295) | ((5005 & 4294967295) << 32)), ((1 & 4294967295) | ((2 & 4294967295) << 32)), ((3 & 4294967295) | ((305 & 4294967295) << 32)), fctx) in
  let r6 = cw_wal_append_cpk1(raw, ((240 & 4294967295) | ((6 & 4294967295) << 32)), ((r5 & 4294967295) | ((5006 & 4294967295) << 32)), ((2 & 4294967295) | ((2 & 4294967295) << 32)), ((3 & 4294967295) | ((306 & 4294967295) << 32)), fctx) in

  let raw_rt = wc_cold_rt(raw, raw_r, 288, ioctx) in
  let raw_cnt = raw_rt == 1 ? wc_replay_raw(raw_r, 288, rctx, fctx) : 0 in
  let raw_err = k_get_u32_le(rctx, 24) in
  let raw_root = k_get_u32_le(rctx, 28) in

  let ck_sz = wc_ckpt_write(cmp_buf, 4, r4, 2, 1 | (3 << 32), fctx) in
  let cp_n = wc_copy_bytes(cmp_buf + 40, raw_r + 192, 96, cctx) in
  let cmp_sz = ck_sz + cp_n in

  let cmp_rt = (ck_sz == 40 && cp_n == 96 && cmp_sz < 288) ? wc_cold_rt(cmp_buf, cmp_r, cmp_sz, ioctx) : 0 in
  let cmp_cnt = cmp_rt == 1 ? wc_replay_compacted(cmp_r, cmp_sz, rctx, fctx) : 0 in
  let cmp_err = k_get_u32_le(rctx, 24) in
  let cmp_root = k_get_u32_le(rctx, 28) in

  let rev_mac = cw_sign(1, 3, r6, 5007, 1, 307) in
  let neg_revoked = wc_check_incoming(1 | (2 << 32), 3 | (3 << 32), r6, 5007, 1 | (307 << 32), rev_mac) == 401 ? 1 : 0 in
  let cur_mac = cw_sign(2, 3, r6, 5007, 1, 307) in
  let neg_forged = wc_check_incoming(2 | (2 << 32), 3 | (3 << 32), r6, 5007, 1 | (307 << 32), cur_mac ^ 1) == 401 ? 1 : 0 in
  let neg_stale = wc_check_incoming(2 | (2 << 32), 2 | (3 << 32), r6, 5007, 1 | (307 << 32), cur_mac) == 409 ? 1 : 0 in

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
