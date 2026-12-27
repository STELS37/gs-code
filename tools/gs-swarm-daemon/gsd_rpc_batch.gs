import "gsd_cli_common.gs"
// gsd_rpc_batch.gs — Pure-GS zero-libc GSD1 RPC dispatcher + green micro-batch collector
// Master Plan v2.0 Contour 1 / Phase 1-3:
//   - Reuses GSD1 8-byte wire format from std/gsd_sock.gs (magic='GSD1', op, 0, BE16 len)
//   - Dispatches ops: context(1), ?hole(2), eval(3), batch_impact(4),
//                     occ_submit(5), lease_op(6), tree_head(7)
//   - Aligned with tools/gs-symbol-store/gs_swarm_occ_lease.gs:
//       * Fibonacci 64-shard routing: ((key * 11400714819323198485) >> 56) & 63
//       * Per-shard monotonic queue_seq[0..63]
//       * Canonical reject codes: 2=WRONG_OWNER, 3=LEASE_EXPIRED, 7=EPOCH_CHAIN_BROKEN
//       * Chained epoch Merkle checkpoint receipt (epoch, prev_head, tree_head) + fsync'd txlog
//   - Green micro-batch collector (64-tx threshold inside 50-200 window) with atomic
//     snapshot rollback on failed tx (restores shard heads, queue_seq, OCC table, txlog_cnt).




/// Stores a 64-bit integer into memory in little-endian order.
effect(mmap) fn gr_put_u64_le(base:int, off:int, v:int) -> int =
  let l0 = gsd_c_put_u32_le(base, off, v) in
  let l1 = gsd_c_put_u32_le(base, off + 4, v >> 32) in
  (l0 + l1) & 0;


/// Copies one byte between source and destination buffers.
/// 8-byte word copy step used for fast snapshot save/restore.
effect(mmap) fn gr_copy8_step(dst:int, i:int, src:int) -> int =
  let o = i << 3 in
  let w = buf_set_u64(dst, o, buf_u64(src, o)) in
  dst + (w & 0);

effect(mmap) fn gr_copy_step(dst:int, i:int, src:int) -> int =
  let w = buf_set_byte(dst, i, buf_byte(src, i) & 255) in
  dst + (w & 0);


// Fibonacci 64-shard routing matching tools/gs-symbol-store/gs_swarm_occ_lease.gs
/// Computes the shard index for a given key.
fn gr_shard_id(key:int) -> int =
  ((key * 11400714819323198485) >> 56) & 63;

// Memory map (base = mem, total 262144 B):
//   0..511          : 64 shard heads (8 B each)
//   512..25087      : OCC symbol table (1024 x 24 B: key, ver, (payload<<1)|lane)
//   32768..38911    : Advisory TTL-lease table (256 x 24 B: key, owner, expire_sec)
//   40960..45823    : Txlog buffer (up to 200 x 24 B = 4800 B)
//   49152..49215    : Path "/tmp/gsd_rpc_batch_txlog.bin\0"
//   49216..49231    : timespec (16 B)
//   49248..49263    : sockaddr_in (16 B)
//   49408           : txlog_cnt (u64)
//   49416           : epoch (u64)
//   49424           : batch_pending (u64)
//   49432           : batch_txlog_cnt_snap (u64)
//   49440           : batch_threshold (u64, default 64)
//   49448           : last_receipt_head (u64)
//   49456           : prev_epoch_head (u64)
//   49600..49999    : iterate scratch structs
//   50000..50255    : stdout emit buffers
//   50256..50511    : packed OCC req structs
//   51200..51711    : per-shard monotonic queue_seq[0..63] (512 B)
//   51712..52223    : rollback snapshot of queue_seq[0..63] (512 B)
//   53248..53759    : batch rollback snapshot of 64 shard heads (512 B)
//   53760..78335    : batch rollback snapshot of OCC table (24576 B)
//   81920..86015    : RPC request frame buffer (max 4096 B)
//   86016..90111    : RPC response frame buffer (max 4096 B)
//   90112..94207    : RPC payload scratch (4096 B)

/// Encodes an RPC batch request into wire frame format.
effect(mmap) fn gr_frame_encode(out:int, op_id:int, payload_ptr:int, payload_len:int) -> int =
  (op_id < 1 || op_id > 7) ? (0 - 1) :
  (payload_len < 0 || payload_len > 4088) ? (0 - 2) :
  let f3 = gsd_c_pack8(out, 0, 826561351, 4) in
  let f4 = buf_set_byte(out, 4, op_id & 255) in
  let f5 = buf_set_byte(out, 5, 0) in
  let f6 = buf_set_byte(out, 6, (payload_len >> 8) & 255) in
  let f7 = buf_set_byte(out, 7, payload_len & 255) in
  let cp = payload_len == 0 ? 0 : (iterate(gr_copy_step, payload_len, out + 8, payload_ptr) & 0) in
  (8 + payload_len) + ((f3 + f4 + f5 + f6 + f7 + cp) & 0);

// Fail-closed GSD1 validator: returns op_id (1..7) on valid frame, negative error otherwise
/// Validates framing headers and length of an RPC wire frame.
effect(mmap) fn gr_frame_validate(buf:int, total_len:int) -> int =
  total_len < 8 ? (0 - 10) :
  let m0 = buf_byte(buf, 0) & 255 in
  let m1 = buf_byte(buf, 1) & 255 in
  let m2 = buf_byte(buf, 2) & 255 in
  let m3 = buf_byte(buf, 3) & 255 in
  (m0 != 71 || m1 != 83 || m2 != 68 || m3 != 49) ? (0 - 11) :
  let op = buf_byte(buf, 4) & 255 in
  let rsv = buf_byte(buf, 5) & 255 in
  (op < 1 || op > 7 || rsv != 0) ? (0 - 12) :
  let plen = ((buf_byte(buf, 6) & 255) << 8) | (buf_byte(buf, 7) & 255) in
  (plen > 4088 || (8 + plen) != total_len) ? (0 - 13) : op;

/// Checks one OCC table slot during key lookup.
effect(mmap) fn gr_occ_find_step(st:int, idx:int, extra:int) -> int =
  let found = gsd_c_get_u64_le(st, 24) in
  found >= 0 ? st :
  let tbl = gsd_c_get_u64_le(st, 0) in
  let key = gsd_c_get_u64_le(st, 8) in
  let probe = (gsd_c_get_u64_le(st, 16) + idx) & 1023 in
  let slot_off = tbl + probe * 24 in
  let cur_k = gsd_c_get_u64_le(slot_off, 0) in
  let w = (cur_k == key || cur_k == 0) ? gr_put_u64_le(st, 24, probe) : 0 in
  st + ((w + extra) & 0);

/// Searches the OCC table for an existing entry by key.
effect(mmap) fn gr_occ_find(mem:int, key:int) -> int =
  let st = mem + 49600 in
  let start = (key * 2654435761) & 1023 in
  let s0 = gr_put_u64_le(st, 0, mem + 512) in
  let s1 = gr_put_u64_le(st, 8, key) in
  let s2 = gr_put_u64_le(st, 16, start) in
  let s3 = gr_put_u64_le(st, 24, 0 - 1) in
  let run = iterate(gr_occ_find_step, 1024, st + ((s0 + s1 + s2 + s3) & 0), 0) in
  gsd_c_get_u64_le(st, 24) + (run & 0);

// Packed OCC commit at req: +0 key, +8 expect_ver, +16 lane, +24 payload
/// Applies an optimistic concurrency control commit if version matches.
effect(mmap) fn gr_occ_commit(mem:int, req:int) -> int =
  let key = gsd_c_get_u64_le(req, 0) in
  let expect_ver = gsd_c_get_u64_le(req, 8) in
  let lane = gsd_c_get_u64_le(req, 16) in
  let payload = gsd_c_get_u64_le(req, 24) in
  let slot = gr_occ_find(mem, key) in
  slot < 0 ? 5 :
  let slot_off = mem + 512 + slot * 24 in
  let cur_k = gsd_c_get_u64_le(slot_off, 0) in
  let cur_v = cur_k == 0 ? 0 : gsd_c_get_u64_le(slot_off, 8) in
  cur_v != expect_ver ? 12 :
  let new_v = cur_v + 1 in
  let lv = (payload << 1) | (lane & 1) in
  let w0 = gr_put_u64_le(slot_off, 0, key) in
  let w1 = gr_put_u64_le(slot_off, 8, new_v) in
  let w2 = gr_put_u64_le(slot_off, 16, lv) in
  let sid = gr_shard_id(key) in
  let q_off = mem + 51200 + sid * 8 in
  let qseq = gsd_c_get_u64_le(q_off, 0) + 1 in
  let wq = gr_put_u64_le(q_off, 0, qseq) in
  let h_off = mem + sid * 8 in
  let prev_h = gsd_c_get_u64_le(h_off, 0) in
  let next_h = gsd_c_mix64(prev_h, gsd_c_mix64(key, gsd_c_mix64(qseq, lv))) in
  let wh = gr_put_u64_le(h_off, 0, next_h) in
  let rc = gsd_c_get_u64_le(mem, 49408) in
  let ro = mem + 40960 + rc * 24 in
  let rw0 = rc < 200 ? gr_put_u64_le(ro, 0, key) : 0 in
  let rw1 = rc < 200 ? gr_put_u64_le(ro, 8, new_v) : 0 in
  let rw2 = rc < 200 ? gr_put_u64_le(ro, 16, lv) : 0 in
  let rwc = rc < 200 ? gr_put_u64_le(mem, 49408, rc + 1) : 0 in
  (w0 + w1 + w2 + wq + wh + rw0 + rw1 + rw2 + rwc) & 0;

/// Inspects one tree entry while locating the current head.
effect(mmap) fn gr_tree_head_step(st:int, idx:int, extra:int) -> int =
  let heads = gsd_c_get_u64_le(st, 0) in
  let acc = gsd_c_get_u64_le(st, 8) in
  let h = gsd_c_get_u64_le(heads + idx * 8, 0) in
  let nxt = gsd_c_mix64(acc, h ^ (idx + 1)) in
  let w = gr_put_u64_le(st, 8, nxt) in
  st + ((w + extra) & 0);

/// Returns the current head version/digest for a shard tree.
effect(mmap) fn gr_tree_head(mem:int) -> int =
  let st = mem + 49664 in
  let s0 = gr_put_u64_le(st, 0, mem) in
  let s1 = gr_put_u64_le(st, 8, 14695981039346656037) in
  let run = iterate(gr_tree_head_step, 64, st + ((s0 + s1) & 0), 0) in
  gsd_c_get_u64_le(st, 8) + (run & 0);

// Advisory TTL-lease table (256 slots at mem + 32768)
/// Checks one lease table slot during lookup.
effect(mmap) fn gr_lease_find_step(st:int, idx:int, extra:int) -> int =
  let found = gsd_c_get_u64_le(st, 24) in
  found >= 0 ? st :
  let tbl = gsd_c_get_u64_le(st, 0) in
  let key = gsd_c_get_u64_le(st, 8) in
  let probe = (gsd_c_get_u64_le(st, 16) + idx) & 255 in
  let slot_off = tbl + probe * 24 in
  let cur_k = gsd_c_get_u64_le(slot_off, 0) in
  let w = (cur_k == key || cur_k == 0) ? gr_put_u64_le(st, 24, probe) : 0 in
  st + ((w + extra) & 0);

/// Searches the lease table for an active entry by key.
effect(mmap) fn gr_lease_find(mem:int, key:int) -> int =
  let st = mem + 49728 in
  let start = (key * 40503) & 255 in
  let s0 = gr_put_u64_le(st, 0, mem + 32768) in
  let s1 = gr_put_u64_le(st, 8, key) in
  let s2 = gr_put_u64_le(st, 16, start) in
  let s3 = gr_put_u64_le(st, 24, 0 - 1) in
  let run = iterate(gr_lease_find_step, 256, st + ((s0 + s1 + s2 + s3) & 0), 0) in
  gsd_c_get_u64_le(st, 24) + (run & 0);

/// Returns the current monotonic or wall-clock time in seconds.
effect(mmap, clock_gettime) fn gr_now_sec(mem:int) -> int =
  let ts = mem + 49216 in
  let r = sys_clock_gettime(1, ts) in
  r == 0 ? gsd_c_get_u64_le(ts, 0) : 0;

// subop: 1=acquire, 2=renew (2=WRONG_OWNER_REJECT on owner mismatch), 3=check (lazy expiry)
/// Acquires, renews, or validates a lease execution request.
effect(mmap, clock_gettime) fn gr_lease_exec(mem:int, subop:int, key:int, owner:int, arg:int) -> int =
  let now = gr_now_sec(mem) in
  let slot = gr_lease_find(mem, key) in
  slot < 0 ? 5 :
  let off = mem + 32768 + slot * 24 in
  subop == 1 ? (
    let w0 = gr_put_u64_le(off, 0, key) in
    let w1 = gr_put_u64_le(off, 8, owner) in
    let w2 = gr_put_u64_le(off, 16, now + arg) in
    1 + ((w0 + w1 + w2) & 0)
  ) :
  subop == 2 ? (
    let cur_k = gsd_c_get_u64_le(off, 0) in
    let cur_o = gsd_c_get_u64_le(off, 8) in
    cur_k != key ? 5 :
    cur_o != owner ? 2 :
    let w2 = gr_put_u64_le(off, 16, now + arg) in
    1 + (w2 & 0)
  ) :
  subop == 3 ? (
    let cur_k = gsd_c_get_u64_le(off, 0) in
    cur_k != key ? 0 :
    let exp = gsd_c_get_u64_le(off, 16) in
    exp > (now + arg) ? 1 : 0
  ) : 0;

// batch_impact aggregator matching std/gsd_sock.gs
/// Accumulates one batch response item into the aggregate result.
effect(mmap) fn gr_agg_step(acc:int, i:int, codes_buf:int) -> int =
  let c = buf_byte(codes_buf, i) & 255 in
  let passed = (acc >> 16) & 65535 in
  let failed = (acc >> 32) & 65535 in
  let total = acc & 65535 in
  c == 0 ? ((failed << 32) | ((passed + 1) << 16) | (total + 1)) :
           (((failed + 1) << 32) | (passed << 16) | (total + 1));

// Pure-GS GSD1 RPC dispatcher: returns encoded response frame length, or negative on fail-closed reject
/// Dispatches a validated RPC batch command and writes response.
effect(mmap, clock_gettime) fn gr_rpc_dispatch(mem:int, in_buf:int, total_len:int, resp_buf:int) -> int =
  let op = gr_frame_validate(in_buf, total_len) in
  op < 0 ? op :
  let plen = total_len - 8 in
  let p = in_buf + 8 in
  let rpay = mem + 90112 in
  op == 1 ? (
    let ep = gsd_c_get_u64_le(mem, 49416) in
    let th = gr_tree_head(mem) in
    let w0 = gr_put_u64_le(rpay, 0, ep) in
    let w1 = gr_put_u64_le(rpay, 8, th) in
    gr_frame_encode(resp_buf, 1, rpay + ((w0 + w1) & 0), 16)
  ) :
  op == 2 ? (
    plen != 8 ? (0 - 20) :
    let key = gsd_c_get_u64_le(p, 0) in
    let slot = gr_occ_find(mem, key) in
    let cur_k = slot < 0 ? 0 : gsd_c_get_u64_le(mem + 512 + slot * 24, 0) in
    let present = cur_k == key ? 1 : 0 in
    let ver = present == 1 ? gsd_c_get_u64_le(mem + 512 + slot * 24, 8) : 0 in
    let w0 = gr_put_u64_le(rpay, 0, present) in
    let w1 = gr_put_u64_le(rpay, 8, ver) in
    gr_frame_encode(resp_buf, 2, rpay + ((w0 + w1) & 0), 16)
  ) :
  op == 3 ? (
    plen != 8 ? (0 - 20) :
    let key = gsd_c_get_u64_le(p, 0) in
    let slot = gr_occ_find(mem, key) in
    let cur_k = slot < 0 ? 0 : gsd_c_get_u64_le(mem + 512 + slot * 24, 0) in
    let lv = cur_k == key ? gsd_c_get_u64_le(mem + 512 + slot * 24, 16) : 0 in
    let val = (lv >> 1) ^ (lv & 1) in
    let w0 = gr_put_u64_le(rpay, 0, val) in
    gr_frame_encode(resp_buf, 3, rpay + (w0 & 0), 8)
  ) :
  op == 4 ? (
    let agg = (plen < 0 || plen > 256) ? (0 - 1) : iterate(gr_agg_step, plen, 0, p) in
    let w0 = gr_put_u64_le(rpay, 0, agg) in
    gr_frame_encode(resp_buf, 4, rpay + (w0 & 0), 8)
  ) :
  op == 5 ? (
    plen != 32 ? (0 - 20) :
    let rc = gr_occ_commit(mem, p) in
    let w0 = gr_put_u64_le(rpay, 0, rc) in
    gr_frame_encode(resp_buf, 5, rpay + (w0 & 0), 8)
  ) :
  op == 6 ? (
    plen != 32 ? (0 - 20) :
    let subop = gsd_c_get_u64_le(p, 0) in
    let key = gsd_c_get_u64_le(p, 8) in
    let owner = gsd_c_get_u64_le(p, 16) in
    let arg = gsd_c_get_u64_le(p, 24) in
    let lr = gr_lease_exec(mem, subop, key, owner, arg) in
    let w0 = gr_put_u64_le(rpay, 0, lr) in
    gr_frame_encode(resp_buf, 6, rpay + (w0 & 0), 8)
  ) :
  op == 7 ? (
    let th = gr_tree_head(mem) in
    let w0 = gr_put_u64_le(rpay, 0, th) in
    gr_frame_encode(resp_buf, 7, rpay + (w0 & 0), 8)
  ) : (0 - 12);

// Micro-batch snapshot & rollback (includes per-shard monotonic queue_seq[0..63])
/// Initializes a new transactional RPC batch state.
effect(mmap) fn gr_batch_begin(mem:int) -> int =
  let c0 = iterate(gr_copy8_step, 64, mem + 53248, mem) in
  let c1 = iterate(gr_copy8_step, 64, mem + 51712, mem + 51200) in
  let c2 = iterate(gr_copy8_step, 3072, mem + 53760, mem + 512) in
  let s0 = gr_put_u64_le(mem, 49432, gsd_c_get_u64_le(mem, 49408)) in
  let s1 = gr_put_u64_le(mem, 49424, 0) in
  (c0 + c1 + c2 + s0 + s1) & 0;

/// Reverts staged mutations from an aborted RPC batch.
effect(mmap) fn gr_batch_rollback(mem:int) -> int =
  let c0 = iterate(gr_copy8_step, 64, mem, mem + 53248) in
  let c1 = iterate(gr_copy8_step, 64, mem + 51200, mem + 51712) in
  let c2 = iterate(gr_copy8_step, 3072, mem + 512, mem + 53760) in
  let s0 = gr_put_u64_le(mem, 49408, gsd_c_get_u64_le(mem, 49432)) in
  let s1 = gr_put_u64_le(mem, 49424, 0) in
  (c0 + c1 + c2 + s0 + s1) & 0;

/// Persists a committed batch state to the target path.
effect(mmap) fn gr_write_path(p:int) -> int =
  // "/tmp/gsd_rpc_batch_txlog.bin\0"
  let b28_u0 = gsd_c_pack8(p, 0, 7238242479561864239, 8) in
  let b28_u1 = gsd_c_pack8(p, 8, 8386092142970303071, 8) in
  let b28_u2 = gsd_c_pack8(p, 16, 7453295172925745251, 8) in
  let b28 = gsd_c_pack8(p, 24, 1852400174, 5) in
  (b28_u0 + b28_u1 + b28_u2 + b28) & 0;

// Flush micro-batch: 24B chained epoch receipt header (epoch, prev_head, tree_head) + 24B * rec_count txlog, fsync'd
/// Flushes queued batch mutations to storage.
effect(mmap, openat, write, fsync, close) fn gr_batch_flush(mem:int) -> int =
  let ep = gsd_c_get_u64_le(mem, 49416) + 1 in
  let prev_h = gsd_c_get_u64_le(mem, 49448) in
  let raw_th = gr_tree_head(mem) in
  let chain_th = gsd_c_mix64(prev_h, raw_th) in
  let rc = gsd_c_get_u64_le(mem, 49408) in
  let p = mem + 49152 in
  let wp = gr_write_path(p) in
  let hdr = mem + 49504 in
  let h0 = gr_put_u64_le(hdr, 0, ep) in
  let h1 = gr_put_u64_le(hdr, 8, prev_h) in
  let h2 = gr_put_u64_le(hdr, 16, chain_th) in
  let fd = sys_openat(0 - 100, p, 655937, 420) in
  fd < 0 ? 0 :
  let w0 = sys_write(fd, hdr, 24) in
  let nbytes = rc * 24 in
  let w1 = sys_write(fd, mem + 40960, nbytes) in
  let fs = sys_fsync(fd + ((w0 + w1) & 0)) in
  let cl = sys_close(fd + (fs & 0)) in
  let sp0 = gr_put_u64_le(mem, 49456, prev_h) in
  let se = gr_put_u64_le(mem, 49416, ep) in
  let sh = gr_put_u64_le(mem, 49448, chain_th) in
  let sp = gr_put_u64_le(mem, 49424, 0) in
  (w0 == 24 && w1 == nbytes ? 1 : 0) + ((wp + h0 + h1 + h2 + cl + sp0 + se + sh + sp) & 0);

// 64 disjoint-shard commits via GSD1 op=5
/// Executes one item inside a 64-entry RPC batch test.
effect(mmap, clock_gettime) fn gr_batch64_step(st:int, idx:int, extra:int) -> int =
  let mem = gsd_c_get_u64_le(st, 0) in
  let pay = mem + 50256 in
  let w0 = gr_put_u64_le(pay, 0, idx + 1) in
  let w1 = gr_put_u64_le(pay, 8, 0) in
  let w2 = gr_put_u64_le(pay, 16, idx & 1) in
  let w3 = gr_put_u64_le(pay, 24, 500 + idx * 13) in
  let flen = gr_frame_encode(mem + 81920, 5, pay + ((w0 + w1 + w2 + w3) & 0), 32) in
  let rlen = gr_rpc_dispatch(mem, mem + 81920, flen, mem + 86016) in
  let rc = rlen == 16 ? gsd_c_get_u64_le(mem + 86016, 8) : 99 in
  let retries = gsd_c_get_u64_le(st, 8) in
  let ur = rc != 0 ? gr_put_u64_le(st, 8, retries + 1) : 0 in
  st + ((ur + extra) & 0);

// Real TCP loopback handshake on 127.0.0.1:19474 (port bytes: 76, 18)
/// Performs the loopback TCP handshake for RPC batch verification.
effect(mmap, net_tcp, close) fn gr_tcp_handshake(mem:int) -> int =
  let sa = mem + 49248 in
  let z0 = gr_put_u64_le(sa, 0, 0) in
  let z1 = gr_put_u64_le(sa, 8, 0) in
  let f0 = buf_set_byte(sa, 0, 2) in
  let a0 = gsd_c_pack8(sa, 2, 8327756, 3) in
  let a3 = buf_set_byte(sa, 7, 1) in
  let srv = sys_socket(2, 1, 0) in
  srv < 0 ? 0 :
  let rb = sys_bind(srv, sa, 16) in
  let rl = rb == 0 ? sys_listen(srv, 4) : (0 - 1) in
  let cli = rl == 0 ? sys_socket(2, 1, 0) : (0 - 1) in
  let rc = cli >= 0 ? sys_connect(cli, sa, 16) : (0 - 1) in
  let cl1 = cli >= 0 ? sys_close(cli) : 0 in
  let cl2 = sys_close(srv) in
  (rc == 0 ? 1 : 0) + ((z0 + z1 + f0 + a0 + a3 + cl1 + cl2) & 0);

/// Extracts one reversed decimal digit during u64 formatting.
effect(mmap) fn gr_emit_digits_step(st:int, idx:int, extra:int) -> int =
  let v = gsd_c_get_u64_le(st, 0) in
  let pos = gsd_c_get_u64_le(st, 8) in
  let buf = gsd_c_get_u64_le(st, 16) in
  (v == 0 && idx > 0) ? st :
  let d = v - (v / 10) * 10 in
  let wb = buf_set_byte(buf, 31 - pos, 48 + d) in
  let wv = gr_put_u64_le(st, 0, v / 10) in
  let wp = gr_put_u64_le(st, 8, pos + 1) in
  st + ((wb + wv + wp + extra) & 0);

/// Formats and writes a 64-bit unsigned integer followed by newline.
effect(mmap, write) fn gr_emit_u64_nl(mem:int, val:int) -> int =
  let st = mem + 50048 in
  let buf = mem + 50112 in
  let s0 = gr_put_u64_le(st, 0, val) in
  let s1 = gr_put_u64_le(st, 8, 0) in
  let s2 = gr_put_u64_le(st, 16, buf) in
  let run = iterate(gr_emit_digits_step, 20, st + ((s0 + s1 + s2) & 0), 0) in
  let len = gsd_c_get_u64_le(st, 8) in
  let nl = buf_set_byte(buf, 32, 10) in
  let w1 = sys_write(1, buf + (32 - len), len) in
  let w2 = sys_write(1, buf + 32, 1) in
  (run + nl + w1 + w2) & 0;

/// Emits three key-value diagnostic fields to stdout.
effect(mmap, write) fn gr_emit_kv3(mem:int, c0:int, c1:int, c2:int, val:int) -> int =
  let buf = mem + 50000 in
  let b0 = buf_set_byte(buf, 0, c0) in
  let b1 = buf_set_byte(buf, 1, c1) in
  let b2 = buf_set_byte(buf, 2, c2) in
  let b3 = buf_set_byte(buf, 3, 61) in
  let w = sys_write(1, buf, 4) in
  let wn = gr_emit_u64_nl(mem, val) in
  (b0 + b1 + b2 + b3 + w + wn) & 0;

/// Emits the RPC batch OK summary line to stdout.
effect(mmap, write) fn gr_emit_ok(mem:int) -> int =
  let buf = mem + 50016 in
  let b6 = gsd_c_pack8(buf, 0, 2897554039788103, 7) in
  let w = sys_write(1, buf, 7) in
  (b6 + w) & 0;


// === Phase 2: Speculative Micro-Batch Bisect O(log K) & Proof-Carry Cache ===
// Free arena slice inside sys_mmap_rw(262144):
//   98304 .. 100351  : 64-tx micro-batch table (64 * 32 B)
//   100352 .. 100479 : bisect state/counters (probes, isolated, lo, hi, done)
//   106496 .. 110591 : 64-slot proof-carry cache (64 * 64 B)

/// Computes the synthetic transaction value for sandbox self-test.
effect(mmap) fn gr_sb_tx(mem:int, idx:int) -> int = mem + 98304 + (idx << 5);

/// Initializes one slot in the sandbox bisection table.
effect(mmap) fn gr_sb_init_step(acc:int, i:int, mem:int) -> int =
  let tp = gr_sb_tx(mem, i) in
  let w0 = gr_put_u64_le(tp, 0, 100 + i) in
  let w1 = gr_put_u64_le(tp, 8, i & 7) in
  let w2 = gr_put_u64_le(tp, 16, 0) in
  let w3 = gr_put_u64_le(tp, 24, 0) in
  acc + ((w0 + w1 + w2 + w3) & 0) + 1;

/// Probes one transaction step during sandbox verification.
effect(mmap) fn gr_sb_probe_step(acc:int, off:int, ctx:int) -> int =
  acc == 1 ? 1 :
  (let mem = gsd_c_get_u64_le(ctx, 0) in
   let lo = gsd_c_get_u64_le(ctx, 8) in
   let tp = gr_sb_tx(mem, lo + off) in
   (gsd_c_get_u64_le(tp, 16) != 2 && gsd_c_get_u64_le(tp, 24) == 1) ? 1 : 0);

/// Runs the sandbox probe across a transaction range.
effect(mmap) fn gr_sb_probe(mem:int, lo:int, len:int) -> int =
  let pr = gsd_c_get_u64_le(mem, 100352) in
  let wp = gr_put_u64_le(mem, 100352, pr + 1) in
  let ctx = mem + 100400 in
  let w0 = gr_put_u64_le(ctx, 0, mem) in
  let w1 = gr_put_u64_le(ctx, 8, lo) in
  iterate(gr_sb_probe_step, len, 0, ctx + ((wp + w0 + w1) & 0));

/// Executes one bisection step isolating a failing transaction.
effect(mmap) fn gr_sb_bisect_step(acc:int, step:int, mem:int) -> int =
  gsd_c_get_u64_le(mem, 100384) == 1 ? acc :
  (let lo = gsd_c_get_u64_le(mem, 100368) in
   let hi = gsd_c_get_u64_le(mem, 100376) in
   hi - lo <= 1 ?
     (let wi = gr_put_u64_le(gr_sb_tx(mem, lo), 16, 2) in
      let wd = gr_put_u64_le(mem, 100384, 1) in
      lo + ((wi + wd) & 0)) :
     (let mid = (lo + hi) >> 1 in
      gr_sb_probe(mem, lo, mid - lo) == 1 ?
        (let wh = gr_put_u64_le(mem, 100376, mid) in acc + (wh & 0)) :
        (let wl = gr_put_u64_le(mem, 100368, mid) in acc + (wl & 0))));

/// Applies one commit step during sandbox self-test.
effect(mmap) fn gr_sb_commit_step(acc:int, i:int, mem:int) -> int =
  let tp = gr_sb_tx(mem, i) in
  gsd_c_get_u64_le(tp, 16) == 0 ?
    (let w = gr_put_u64_le(tp, 16, 1) in acc + 1 + (w & 0)) : acc;

/// Runs the built-in sandbox bisection self-tests.
effect(mmap) fn gr_sb_selftest(mem:int) -> int =
  let wp = gr_put_u64_le(mem, 100352, 0) in
  let wl = gr_put_u64_le(mem, 100368, 0) in
  let wh = gr_put_u64_le(mem, 100376, 64) in
  let wd = gr_put_u64_le(mem, 100384, 0) in
  let ini = iterate(gr_sb_init_step, 64, 0, mem + ((wp + wl + wh + wd) & 0)) in
  let pz = gr_put_u64_le(gr_sb_tx(mem + (ini & 0), 41), 24, 1) in
  let iso = iterate(gr_sb_bisect_step, 12, -1, mem + (pz & 0)) in
  let probes = gsd_c_get_u64_le(mem, 100352) in
  let com = iterate(gr_sb_commit_step, 64, 0, mem) in
  (iso == 41 && probes <= 6 && com == 63 && gsd_c_get_u64_le(gr_sb_tx(mem, 41), 16) == 2) ? 1 : 0;

/// Derives the proof-cache lookup key for a transaction.
effect(mmap) fn gr_pc_key(sym:int, ep:int, deps:int) -> int =
  gsd_c_mix64(gsd_c_mix64(sym, ep), deps);

/// Computes the proof digest stored in the proof cache.
effect(mmap) fn gr_pc_proof(key:int, verdict:int) -> int =
  gsd_c_mix64(key ^ 306340664881, verdict);

/// Maps a proof-cache key to its slot index.
effect(mmap) fn gr_pc_slot(mem:int, key:int) -> int =
  mem + 106496 + ((key & 63) << 6);

/// Stores a key/proof entry into the proof cache.
effect(mmap) fn gr_pc_store(mem:int, sym:int, ep:int, deps:int, verdict:int) -> int =
  let k = gr_pc_key(sym, ep, deps) in
  let sp = gr_pc_slot(mem, k) in
  let w0 = gr_put_u64_le(sp, 0, 1) in
  let w1 = gr_put_u64_le(sp, 8, k) in
  let w2 = gr_put_u64_le(sp, 16, ep) in
  let w3 = gr_put_u64_le(sp, 24, verdict) in
  let w4 = gr_put_u64_le(sp, 32, gr_pc_proof(k, verdict)) in
  (w0 + w1 + w2 + w3 + w4) & 0;

// 0=HIT_PASS, 1=MISS, 2=TAMPER_REJECT
/// Looks up a cached proof entry by key.
effect(mmap) fn gr_pc_lookup(mem:int, sym:int, ep:int, deps:int) -> int =
  let k = gr_pc_key(sym, ep, deps) in
  let sp = gr_pc_slot(mem, k) in
  gsd_c_get_u64_le(sp, 0) != 1 ? 1 :
  (gsd_c_get_u64_le(sp, 8) != k || gsd_c_get_u64_le(sp, 16) != ep ? 1 :
  (let v = gsd_c_get_u64_le(sp, 24) in
   gsd_c_get_u64_le(sp, 32) != gr_pc_proof(k, v) ? 2 :
   (v == 1 ? 0 : 1)));

/// Runs the built-in proof-cache self-tests.
effect(mmap) fn gr_pc_selftest(mem:int) -> int =
  let s0 = gr_pc_store(mem, 77, 3, 555, 1) in
  let hit = gr_pc_lookup(mem + (s0 & 0), 77, 3, 555) in
  let miss_ep = gr_pc_lookup(mem, 77, 4, 555) in
  let sp = gr_pc_slot(mem, gr_pc_key(77, 3, 555)) in
  let tf = gr_put_u64_le(sp, 32, gsd_c_get_u64_le(sp, 32) ^ 1) in
  let bad = gr_pc_lookup(mem + (tf & 0), 77, 3, 555) in
  (hit == 0 && miss_ep == 1 && bad == 2) ? 1 : 0;

/// Entry point for gsd_rpc_batch CLI.
effect(mmap, openat, write, fsync, close, net_tcp, clock_gettime, exit_group) fn main(argc:int) -> int =
  let mem = sys_mmap_rw(262144) in
  let req = mem + 81920 in
  let resp = mem + 86016 in
  let pay = mem + 50320 in
  // 1. Negative GSD1 magic/length fail-closed checks
  let bm0 = buf_set_byte(req, 0, 88) in
  let bad_m = gr_rpc_dispatch(mem, req, 8, resp) in
  let mg_ok = bad_m == (0 - 11) ? 1 : 0 in
  let f_len = gr_frame_encode(req, 7, pay, 0) in
  let bad_l = gr_rpc_dispatch(mem, req, f_len + 3, resp) in
  let ln_ok = bad_l == (0 - 13) ? 1 : 0 in
  // 2. Micro-batch #1: 64 disjoint-shard commits via GSD1 op=5 + chained epoch flush
  let bb1 = gr_batch_begin(mem) in
  let st = mem + 49792 in
  let s0 = gr_put_u64_le(st, 0, mem) in
  let s1 = gr_put_u64_le(st, 8, 0) in
  let run = iterate(gr_batch64_step, 64, st + ((s0 + s1) & 0), 0) in
  let rtr = gsd_c_get_u64_le(st, 8) in
  let fl = gr_batch_flush(mem) in
  let th_after_b1 = gr_tree_head(mem) in
  let ep_after_b1 = gsd_c_get_u64_le(mem, 49416) in
  let ch_ok = (gsd_c_get_u64_le(mem, 49448) == gsd_c_mix64(0, th_after_b1) && gsd_c_get_u64_le(mem, 49456) == 0) ? 1 : 0 in
  // 3. RPC context(1), ?hole(2), tree_head(7) checks
  let fc = gr_frame_encode(req, 1, pay, 0) in
  let rc_len = gr_rpc_dispatch(mem, req, fc, resp) in
  let ctx_ok = (rc_len == 24 && gsd_c_get_u64_le(resp, 8) == 1 && gsd_c_get_u64_le(resp, 16) == th_after_b1) ? 1 : 0 in
  let hk0 = gr_put_u64_le(pay, 0, 1) in
  let fh1 = gr_frame_encode(req, 2, pay + (hk0 & 0), 8) in
  let rh1 = gr_rpc_dispatch(mem, req, fh1, resp) in
  let h1_ok = (rh1 == 24 && gsd_c_get_u64_le(resp, 8) == 1 && gsd_c_get_u64_le(resp, 16) == 1) ? 1 : 0 in
  let hk2 = gr_put_u64_le(pay, 0, 999) in
  let fh2 = gr_frame_encode(req, 2, pay + (hk2 & 0), 8) in
  let rh2 = gr_rpc_dispatch(mem, req, fh2, resp) in
  let h2_ok = (rh2 == 24 && gsd_c_get_u64_le(resp, 8) == 0) ? 1 : 0 in
  let hole_ok = (h1_ok == 1 && h2_ok == 1) ? 1 : 0 in
  let ft = gr_frame_encode(req, 7, pay, 0) in
  let rt = gr_rpc_dispatch(mem, req, ft, resp) in
  let th_ok = (rt == 16 && gsd_c_get_u64_le(resp, 8) == th_after_b1) ? 1 : 0 in
  // 4. Micro-batch #2: commit valid tx (key 200), hit OCC conflict (key 1, expect_ver=0) -> atomic rollback (incl. queue_seq)!
  let q_before = gsd_c_get_u64_le(mem, 51200 + gr_shard_id(200) * 8) in
  let bb2 = gr_batch_begin(mem) in
  let v0 = gr_put_u64_le(pay, 0, 200) in
  let v1 = gr_put_u64_le(pay, 8, 0) in
  let v2 = gr_put_u64_le(pay, 16, 0) in
  let v3 = gr_put_u64_le(pay, 24, 777) in
  let fv = gr_frame_encode(req, 5, pay + ((v0 + v1 + v2 + v3) & 0), 32) in
  let rv = gr_rpc_dispatch(mem, req, fv, resp) in
  let v_rc = rv == 16 ? gsd_c_get_u64_le(resp, 8) : 99 in
  let k0 = gr_put_u64_le(pay, 0, 1) in
  let k1 = gr_put_u64_le(pay, 8, 0) in
  let k2 = gr_put_u64_le(pay, 16, 0) in
  let k3 = gr_put_u64_le(pay, 24, 999) in
  let fk = gr_frame_encode(req, 5, pay + ((k0 + k1 + k2 + k3) & 0), 32) in
  let rk = gr_rpc_dispatch(mem, req, fk, resp) in
  let con = rk == 16 ? gsd_c_get_u64_le(resp, 8) : 99 in
  let rbk_run = (v_rc == 0 && con == 12) ? gr_batch_rollback(mem) : 0 in
  let q_after = gsd_c_get_u64_le(mem, 51200 + gr_shard_id(200) * 8) in
  let th_after_rbk = gr_tree_head(mem) in
  let ep_after_rbk = gsd_c_get_u64_le(mem, 49416) in
  let rbk_ok = (th_after_rbk == th_after_b1 && ep_after_rbk == ep_after_b1 && q_after == q_before && gsd_c_get_u64_le(mem, 49408) == 64) ? 1 : 0 in
  // 5. Advisory TTL-lease acquire(1) -> wrong-owner renew reject(2) -> owner renew(1) -> check active(+90) / expired(+200) via op=6
  let l0 = gr_put_u64_le(pay, 0, 1) in
  let l1 = gr_put_u64_le(pay, 8, 77) in
  let l2 = gr_put_u64_le(pay, 16, 9) in
  let l3 = gr_put_u64_le(pay, 24, 60) in
  let fl1 = gr_frame_encode(req, 6, pay + ((l0 + l1 + l2 + l3) & 0), 32) in
  let rl1 = gr_rpc_dispatch(mem, req, fl1, resp) in
  let lac = rl1 == 16 ? gsd_c_get_u64_le(resp, 8) : 0 in
  let lw0 = gr_put_u64_le(pay, 0, 2) in
  let lw1 = gr_put_u64_le(pay, 16, 99) in
  let flw = gr_frame_encode(req, 6, pay + ((lw0 + lw1) & 0), 32) in
  let rlw = gr_rpc_dispatch(mem, req, flw, resp) in
  let own_rej = rlw == 16 ? gsd_c_get_u64_le(resp, 8) : 0 in
  let l4 = gr_put_u64_le(pay, 16, 9) in
  let l5 = gr_put_u64_le(pay, 24, 120) in
  let fl2 = gr_frame_encode(req, 6, pay + ((l4 + l5) & 0), 32) in
  let rl2 = gr_rpc_dispatch(mem, req, fl2, resp) in
  let lrn = rl2 == 16 ? gsd_c_get_u64_le(resp, 8) : 0 in
  let l6 = gr_put_u64_le(pay, 0, 3) in
  let l7 = gr_put_u64_le(pay, 24, 90) in
  let fl3 = gr_frame_encode(req, 6, pay + ((l6 + l7) & 0), 32) in
  let rl3 = gr_rpc_dispatch(mem, req, fl3, resp) in
  let lck_ok = rl3 == 16 ? gsd_c_get_u64_le(resp, 8) : 0 in
  let l8 = gr_put_u64_le(pay, 24, 200) in
  let fl4 = gr_frame_encode(req, 6, pay + (l8 & 0), 32) in
  let rl4 = gr_rpc_dispatch(mem, req, fl4, resp) in
  let lex = rl4 == 16 ? gsd_c_get_u64_le(resp, 8) : 1 in
  // 6. Real TCP loopback bind+listen+connect handshake (127.0.0.1:19474)
  let tcp = gr_tcp_handshake(mem) in
  let bsp = gr_sb_selftest(mem) in
  let pcv = gr_pc_selftest(mem) in
  // Emit compact status lines
  let e0 = gr_emit_kv3(mem, 66, 77, 71, mg_ok) in
  let e1 = gr_emit_kv3(mem, 66, 76, 78, ln_ok) in
  let e2 = gr_emit_kv3(mem, 82, 84, 82, rtr) in
  let e3 = gr_emit_kv3(mem, 67, 72, 75, ch_ok) in
  let e4 = gr_emit_kv3(mem, 67, 84, 88, ctx_ok) in
  let e5 = gr_emit_kv3(mem, 72, 79, 76, hole_ok) in
  let e6 = gr_emit_kv3(mem, 84, 72, 81, th_ok) in
  let e7 = gr_emit_kv3(mem, 67, 79, 78, con) in
  let e8 = gr_emit_kv3(mem, 82, 66, 75, rbk_ok) in
  let e9 = gr_emit_kv3(mem, 76, 65, 67, lac) in
  let ea = gr_emit_kv3(mem, 79, 87, 78, own_rej) in
  let eb = gr_emit_kv3(mem, 76, 82, 78, lrn) in
  let ec = gr_emit_kv3(mem, 76, 69, 88, lex) in
  let ed = gr_emit_kv3(mem, 84, 67, 80, tcp) in
  let ebsp = gr_emit_kv3(mem, 66, 83, 80, bsp) in
  let epcv = gr_emit_kv3(mem, 80, 67, 86, pcv) in
  let all_ok = (mg_ok == 1 && ln_ok == 1 && rtr == 0 && fl == 1 && ch_ok == 1 && ctx_ok == 1 && hole_ok == 1 && th_ok == 1 && con == 12 && rbk_ok == 1 && lac == 1 && own_rej == 2 && lrn == 1 && lck_ok == 1 && lex == 0 && tcp == 1 && bsp == 1 && pcv == 1) ? 1 : 0 in
  let ee = all_ok == 1 ? gr_emit_ok(mem) : 0 in
  let code = all_ok == 1 ? 0 : 1 in
  sys_exit(code + ((bm0 + bb1 + bb2 + run + rbk_run + e0 + e1 + e2 + e3 + e4 + e5 + e6 + e7 + e8 + e9 + ea + eb + ec + ed + ebsp + epcv + ee) & 0));
