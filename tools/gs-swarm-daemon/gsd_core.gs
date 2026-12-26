// gsd_core.gs — Zero-libc resident pure-GS swarm daemon core (Master Plan v2.0 Contour 1 / Phase 1)
// Implements:
//   1. 64-shard atomic state heads (shard_id = key & 63) + 1024-slot open-addressing OCC table
//      with contract-bump lane flag (0=impl-body, 1=contract-bump)
//   2. 256-slot open-addressing advisory TTL-lease table backed by CLOCK_MONOTONIC
//   3. Epoch Merkle-style 64-bit TREE_HEAD over all 64 shard heads
//   4. Binary txlog persistence (24 B/record, fsync) + cold recovery replay verification
//   5. Real TCP loopback listener + client connect handshake on 127.0.0.1:19473

effect(mmap)
fn gsd_put_u32_le(base:int, off:int, v:int) -> int =
  let b0 = buf_set_byte(base, off + 0, v & 255) in
  let b1 = buf_set_byte(base, off + 1, (v >> 8) & 255) in
  let b2 = buf_set_byte(base, off + 2, (v >> 16) & 255) in
  let b3 = buf_set_byte(base, off + 3, (v >> 24) & 255) in
  (b0 + b1 + b2 + b3) & 0;

effect(mmap)
fn gsd_get_u32_le(base:int, off:int) -> int =
  let b0 = buf_byte(base, off + 0) in
  let b1 = buf_byte(base, off + 1) in
  let b2 = buf_byte(base, off + 2) in
  let b3 = buf_byte(base, off + 3) in
  b0 | (b1 << 8) | (b2 << 16) | (b3 << 24);

effect(mmap)
fn gsd_put_u64_le(base:int, off:int, v:int) -> int =
  let l0 = gsd_put_u32_le(base, off, v) in
  let l1 = gsd_put_u32_le(base, off + 4, v >> 32) in
  (l0 + l1) & 0;

effect(mmap)
fn gsd_get_u64_le(base:int, off:int) -> int =
  let lo = gsd_get_u32_le(base, off) in
  let hi = gsd_get_u32_le(base, off + 4) in
  lo | (hi << 32);

fn gsd_mix64(a:int, b:int) -> int =
  let h0 = (a ^ b) * 1099511628211 in
  let h1 = h0 ^ (h0 >> 30) in
  h1 * 2685821657736338717;

effect(mmap)
fn gsd_occ_find_step(st:int, idx:int, extra:int) -> int =
  let found = gsd_get_u64_le(st, 24) in
  found >= 0 ? st :
  let tbl = gsd_get_u64_le(st, 0) in
  let key = gsd_get_u64_le(st, 8) in
  let probe = (gsd_get_u64_le(st, 16) + idx) & 1023 in
  let slot_off = tbl + probe * 24 in
  let cur_k = gsd_get_u64_le(slot_off, 0) in
  let w = (cur_k == key || cur_k == 0) ? gsd_put_u64_le(st, 24, probe) : 0 in
  st + ((w + extra) & 0);

effect(mmap)
fn gsd_occ_find(mem:int, tbl:int, key:int) -> int =
  let st = mem + 49600 in
  let start = (key * 2654435761) & 1023 in
  let s0 = gsd_put_u64_le(st, 0, tbl) in
  let s1 = gsd_put_u64_le(st, 8, key) in
  let s2 = gsd_put_u64_le(st, 16, start) in
  let s3 = gsd_put_u64_le(st, 24, 0 - 1) in
  let run = iterate(gsd_occ_find_step, 1024, st + ((s0 + s1 + s2 + s3) & 0), 0) in
  gsd_get_u64_le(st, 24) + (run & 0);

// Packed OCC commit args at `req`:
//   +0: heads_base, +8: tbl_base, +16: key, +24: expect_ver,
//   +32: lane, +40: payload, +48: rec_buf (0 to skip logging), +56: rec_cnt_off
// Returns 0 on commit success, 12 on OCC version conflict, 17 if table full
effect(mmap)
fn gsd_occ_commit(mem:int, req:int) -> int =
  let heads_base = gsd_get_u64_le(req, 0) in
  let tbl_base = gsd_get_u64_le(req, 8) in
  let key = gsd_get_u64_le(req, 16) in
  let expect_ver = gsd_get_u64_le(req, 24) in
  let lane = gsd_get_u64_le(req, 32) in
  let payload = gsd_get_u64_le(req, 40) in
  let rec_buf = gsd_get_u64_le(req, 48) in
  let rec_cnt_off = gsd_get_u64_le(req, 56) in
  let slot = gsd_occ_find(mem, tbl_base, key) in
  slot < 0 ? 17 :
  let slot_off = tbl_base + slot * 24 in
  let cur_k = gsd_get_u64_le(slot_off, 0) in
  let cur_v = cur_k == 0 ? 0 : gsd_get_u64_le(slot_off, 8) in
  cur_v != expect_ver ? 12 :
  let new_v = cur_v + 1 in
  let lv = (payload << 1) | (lane & 1) in
  let w0 = gsd_put_u64_le(slot_off, 0, key) in
  let w1 = gsd_put_u64_le(slot_off, 8, new_v) in
  let w2 = gsd_put_u64_le(slot_off, 16, lv) in
  let sid = key & 63 in
  let h_off = heads_base + sid * 8 in
  let prev_h = gsd_get_u64_le(h_off, 0) in
  let next_h = gsd_mix64(prev_h, gsd_mix64(key, gsd_mix64(new_v, lv))) in
  let wh = gsd_put_u64_le(h_off, 0, next_h) in
  let rc = rec_buf > 0 ? gsd_get_u64_le(mem, rec_cnt_off) : 0 in
  let ro = rec_buf + rc * 24 in
  let rw0 = rec_buf > 0 ? gsd_put_u64_le(ro, 0, key) : 0 in
  let rw1 = rec_buf > 0 ? gsd_put_u64_le(ro, 8, new_v) : 0 in
  let rw2 = rec_buf > 0 ? gsd_put_u64_le(ro, 16, lv) : 0 in
  let rwc = rec_buf > 0 ? gsd_put_u64_le(mem, rec_cnt_off, rc + 1) : 0 in
  (w0 + w1 + w2 + wh + rw0 + rw1 + rw2 + rwc) & 0;

effect(mmap)
fn gsd_tree_head_step(st:int, idx:int, extra:int) -> int =
  let heads = gsd_get_u64_le(st, 0) in
  let acc = gsd_get_u64_le(st, 8) in
  let h = gsd_get_u64_le(heads + idx * 8, 0) in
  let nxt = gsd_mix64(acc, h ^ (idx + 1)) in
  let w = gsd_put_u64_le(st, 8, nxt) in
  st + ((w + extra) & 0);

effect(mmap)
fn gsd_tree_head(mem:int, heads_base:int) -> int =
  let st = mem + 49664 in
  let s0 = gsd_put_u64_le(st, 0, heads_base) in
  let s1 = gsd_put_u64_le(st, 8, 14695981039346656037) in
  let run = iterate(gsd_tree_head_step, 64, st + ((s0 + s1) & 0), 0) in
  gsd_get_u64_le(st, 8) + (run & 0);

// Advisory TTL-lease table (256 slots at mem + 32768)
effect(mmap)
fn gsd_lease_find_step(st:int, idx:int, extra:int) -> int =
  let found = gsd_get_u64_le(st, 24) in
  found >= 0 ? st :
  let tbl = gsd_get_u64_le(st, 0) in
  let key = gsd_get_u64_le(st, 8) in
  let probe = (gsd_get_u64_le(st, 16) + idx) & 255 in
  let slot_off = tbl + probe * 24 in
  let cur_k = gsd_get_u64_le(slot_off, 0) in
  let w = (cur_k == key || cur_k == 0) ? gsd_put_u64_le(st, 24, probe) : 0 in
  st + ((w + extra) & 0);

effect(mmap)
fn gsd_lease_find(mem:int, key:int) -> int =
  let st = mem + 49728 in
  let start = (key * 40503) & 255 in
  let s0 = gsd_put_u64_le(st, 0, mem + 32768) in
  let s1 = gsd_put_u64_le(st, 8, key) in
  let s2 = gsd_put_u64_le(st, 16, start) in
  let s3 = gsd_put_u64_le(st, 24, 0 - 1) in
  let run = iterate(gsd_lease_find_step, 256, st + ((s0 + s1 + s2 + s3) & 0), 0) in
  gsd_get_u64_le(st, 24) + (run & 0);

effect(mmap, clock_gettime)
fn gsd_now_sec(mem:int) -> int =
  let ts = mem + 49216 in
  let r = sys_clock_gettime(1, ts) in
  r == 0 ? gsd_get_u64_le(ts, 0) : 0;

effect(mmap, clock_gettime)
fn gsd_lease_acquire(mem:int, key:int, owner:int, ttl_sec:int) -> int =
  let now = gsd_now_sec(mem) in
  let slot = gsd_lease_find(mem, key) in
  slot < 0 ? 0 :
  let off = mem + 32768 + slot * 24 in
  let w0 = gsd_put_u64_le(off, 0, key) in
  let w1 = gsd_put_u64_le(off, 8, owner) in
  let w2 = gsd_put_u64_le(off, 16, now + ttl_sec) in
  1 + ((w0 + w1 + w2) & 0);

effect(mmap)
fn gsd_lease_is_active(mem:int, key:int, check_sec:int) -> int =
  let slot = gsd_lease_find(mem, key) in
  slot < 0 ? 0 :
  let off = mem + 32768 + slot * 24 in
  let cur_k = gsd_get_u64_le(off, 0) in
  cur_k != key ? 0 :
  let exp = gsd_get_u64_le(off, 16) in
  exp > check_sec ? 1 : 0;

// Commit 128 disjoint-shard symbols (keys 1..128, 2 per shard across 64 shards)
effect(mmap)
fn gsd_commit_128_step(st:int, idx:int, extra:int) -> int =
  let mem = gsd_get_u64_le(st, 0) in
  let req = mem + 50240 in
  let r0 = gsd_put_u64_le(req, 0, mem) in
  let r1 = gsd_put_u64_le(req, 8, mem + 512) in
  let r2 = gsd_put_u64_le(req, 16, idx + 1) in
  let r3 = gsd_put_u64_le(req, 24, 0) in
  let r4 = gsd_put_u64_le(req, 32, idx & 1) in
  let r5 = gsd_put_u64_le(req, 40, 1000 + idx * 7) in
  let r6 = gsd_put_u64_le(req, 48, mem + 40960) in
  let r7 = gsd_put_u64_le(req, 56, 49408) in
  let rc = gsd_occ_commit(mem + ((r0 + r1 + r2 + r3 + r4 + r5 + r6 + r7) & 0), req) in
  let retries = gsd_get_u64_le(st, 8) in
  let w = rc != 0 ? gsd_put_u64_le(st, 8, retries + 1) : 0 in
  st + ((w + extra) & 0);

// Replay txlog records into zeroed recovery tables at mem+53248 / mem+53760
effect(mmap)
fn gsd_replay_step(st:int, idx:int, extra:int) -> int =
  let mem = gsd_get_u64_le(st, 0) in
  let buf = gsd_get_u64_le(st, 8) in
  let ro = buf + idx * 24 in
  let key = gsd_get_u64_le(ro, 0) in
  let ver = gsd_get_u64_le(ro, 8) in
  let lv = gsd_get_u64_le(ro, 16) in
  let req = mem + 50320 in
  let r0 = gsd_put_u64_le(req, 0, mem + 53248) in
  let r1 = gsd_put_u64_le(req, 8, mem + 53760) in
  let r2 = gsd_put_u64_le(req, 16, key) in
  let r3 = gsd_put_u64_le(req, 24, ver - 1) in
  let r4 = gsd_put_u64_le(req, 32, lv & 1) in
  let r5 = gsd_put_u64_le(req, 40, lv >> 1) in
  let r6 = gsd_put_u64_le(req, 48, 0) in
  let r7 = gsd_put_u64_le(req, 56, 0) in
  let rc = gsd_occ_commit(mem + ((r0 + r1 + r2 + r3 + r4 + r5 + r6 + r7) & 0), req) in
  let ok = gsd_get_u64_le(st, 16) in
  let w = rc == 0 ? gsd_put_u64_le(st, 16, ok + 1) : 0 in
  st + ((w + extra) & 0);

effect(mmap)
fn gsd_write_path(p:int) -> int =
  let b0 = buf_set_byte(p, 0, 47) in
  let b1 = buf_set_byte(p, 1, 116) in
  let b2 = buf_set_byte(p, 2, 109) in
  let b3 = buf_set_byte(p, 3, 112) in
  let b4 = buf_set_byte(p, 4, 47) in
  let b5 = buf_set_byte(p, 5, 103) in
  let b6 = buf_set_byte(p, 6, 115) in
  let b7 = buf_set_byte(p, 7, 100) in
  let b8 = buf_set_byte(p, 8, 95) in
  let b9 = buf_set_byte(p, 9, 99) in
  let b10 = buf_set_byte(p, 10, 111) in
  let b11 = buf_set_byte(p, 11, 114) in
  let b12 = buf_set_byte(p, 12, 101) in
  let b13 = buf_set_byte(p, 13, 95) in
  let b14 = buf_set_byte(p, 14, 116) in
  let b15 = buf_set_byte(p, 15, 120) in
  let b16 = buf_set_byte(p, 16, 108) in
  let b17 = buf_set_byte(p, 17, 111) in
  let b18 = buf_set_byte(p, 18, 103) in
  let b19 = buf_set_byte(p, 19, 46) in
  let b20 = buf_set_byte(p, 20, 98) in
  let b21 = buf_set_byte(p, 21, 105) in
  let b22 = buf_set_byte(p, 22, 110) in
  let b23 = buf_set_byte(p, 23, 0) in
  (b0 + b1 + b2 + b3 + b4 + b5 + b6 + b7 + b8 + b9 + b10 + b11 + b12 + b13 + b14 + b15 + b16 + b17 + b18 + b19 + b20 + b21 + b22 + b23) & 0;

effect(mmap, openat, write, fsync, close)
fn gsd_txlog_persist(mem:int, rec_count:int) -> int =
  let p = mem + 49152 in
  let wp = gsd_write_path(p) in
  let fd = sys_openat(0 - 100, p, 655937, 420) in
  fd < 0 ? 0 :
  let nbytes = rec_count * 24 in
  let nw = sys_write(fd, mem + 40960, nbytes) in
  let fs = sys_fsync(fd + (nw & 0)) in
  let cl = sys_close(fd + (fs & 0)) in
  nw == nbytes ? 1 : (0 + ((wp + cl) & 0));

effect(mmap, openat, read, close)
fn gsd_txlog_recover(mem:int, rec_count:int) -> int =
  let p = mem + 49152 in
  let fd = sys_openat(0 - 100, p, 655360, 0) in
  fd < 0 ? 0 :
  let nbytes = rec_count * 24 in
  let nr = sys_read(fd, mem + 81920, nbytes) in
  let cl = sys_close(fd + (nr & 0)) in
  nr != nbytes ? 0 :
  let st = mem + 49856 in
  let s0 = gsd_put_u64_le(st, 0, mem) in
  let s1 = gsd_put_u64_le(st, 8, mem + 81920) in
  let s2 = gsd_put_u64_le(st, 16, 0) in
  let run = iterate(gsd_replay_step, rec_count, st + ((s0 + s1 + s2) & 0), 0) in
  gsd_get_u64_le(st, 16) + ((run + cl) & 0);

// Real TCP loopback bind+listen+connect handshake on 127.0.0.1:19473 (port bytes: 76, 17)
effect(mmap, net_tcp, close)
fn gsd_tcp_handshake(mem:int) -> int =
  let sa = mem + 49248 in
  let z0 = gsd_put_u64_le(sa, 0, 0) in
  let z1 = gsd_put_u64_le(sa, 8, 0) in
  let f0 = buf_set_byte(sa, 0, 2) in
  let p0 = buf_set_byte(sa, 2, 76) in
  let p1 = buf_set_byte(sa, 3, 17) in
  let a0 = buf_set_byte(sa, 4, 127) in
  let a3 = buf_set_byte(sa, 7, 1) in
  let srv = sys_socket(2, 1, 0) in
  srv < 0 ? 0 :
  let rb = sys_bind(srv, sa, 16) in
  let rl = rb == 0 ? sys_listen(srv, 4) : (0 - 1) in
  let cli = rl == 0 ? sys_socket(2, 1, 0) : (0 - 1) in
  let rc = cli >= 0 ? sys_connect(cli, sa, 16) : (0 - 1) in
  let cl1 = cli >= 0 ? sys_close(cli) : 0 in
  let cl2 = sys_close(srv) in
  (rc == 0 ? 1 : 0) + ((z0 + z1 + f0 + p0 + p1 + a0 + a3 + cl1 + cl2) & 0);

effect(mmap)
fn gsd_emit_digits_step(st:int, idx:int, extra:int) -> int =
  let v = gsd_get_u64_le(st, 0) in
  let pos = gsd_get_u64_le(st, 8) in
  let buf = gsd_get_u64_le(st, 16) in
  (v == 0 && idx > 0) ? st :
  let d = v - (v / 10) * 10 in
  let wb = buf_set_byte(buf, 31 - pos, 48 + d) in
  let wv = gsd_put_u64_le(st, 0, v / 10) in
  let wp = gsd_put_u64_le(st, 8, pos + 1) in
  st + ((wb + wv + wp + extra) & 0);

effect(mmap, write)
fn gsd_emit_u64_nl(mem:int, val:int) -> int =
  let st = mem + 50048 in
  let buf = mem + 50112 in
  let s0 = gsd_put_u64_le(st, 0, val) in
  let s1 = gsd_put_u64_le(st, 8, 0) in
  let s2 = gsd_put_u64_le(st, 16, buf) in
  let run = iterate(gsd_emit_digits_step, 20, st + ((s0 + s1 + s2) & 0), 0) in
  let len = gsd_get_u64_le(st, 8) in
  let nl = buf_set_byte(buf, 32, 10) in
  let w1 = sys_write(1, buf + (32 - len), len) in
  let w2 = sys_write(1, buf + 32, 1) in
  (run + nl + w1 + w2) & 0;

effect(mmap, write)
fn gsd_emit_kv(mem:int, c0:int, c1:int, c2:int, val:int) -> int =
  let buf = mem + 50000 in
  let b0 = buf_set_byte(buf, 0, c0) in
  let b1 = buf_set_byte(buf, 1, c1) in
  let b2 = buf_set_byte(buf, 2, c2) in
  let b3 = buf_set_byte(buf, 3, 61) in
  let w = sys_write(1, buf, 4) in
  let wn = gsd_emit_u64_nl(mem, val) in
  (b0 + b1 + b2 + b3 + w + wn) & 0;

effect(mmap, write)
fn gsd_emit_ok(mem:int) -> int =
  let buf = mem + 50016 in
  let b0 = buf_set_byte(buf, 0, 71) in
  let b1 = buf_set_byte(buf, 1, 83) in
  let b2 = buf_set_byte(buf, 2, 68) in
  let b3 = buf_set_byte(buf, 3, 95) in
  let b4 = buf_set_byte(buf, 4, 79) in
  let b5 = buf_set_byte(buf, 5, 75) in
  let b6 = buf_set_byte(buf, 6, 10) in
  let w = sys_write(1, buf, 7) in
  (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w) & 0;

effect(mmap, openat, read, write, fsync, close, net_tcp, clock_gettime, exit_group)
fn main(argc:int) -> int =
  let mem = sys_mmap_rw(262144) in
  let st = mem + 49792 in
  let s0 = gsd_put_u64_le(st, 0, mem) in
  let s1 = gsd_put_u64_le(st, 8, 0) in
  let run = iterate(gsd_commit_128_step, 128, st + ((s0 + s1) & 0), 0) in
  let rtr = gsd_get_u64_le(st, 8) in
  let creq = mem + 50400 in
  let c0 = gsd_put_u64_le(creq, 0, mem) in
  let c1 = gsd_put_u64_le(creq, 8, mem + 512) in
  let c2 = gsd_put_u64_le(creq, 16, 1) in
  let c3 = gsd_put_u64_le(creq, 24, 0) in
  let c4 = gsd_put_u64_le(creq, 32, 0) in
  let c5 = gsd_put_u64_le(creq, 40, 999) in
  let c6 = gsd_put_u64_le(creq, 48, 0) in
  let c7 = gsd_put_u64_le(creq, 56, 0) in
  let con = gsd_occ_commit(mem + ((c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7) & 0), creq) in
  let now = gsd_now_sec(mem) in
  let la = gsd_lease_acquire(mem, 42, 7, 90) in
  let lac = gsd_lease_is_active(mem, 42, now + 10) in
  let lex = gsd_lease_is_active(mem, 42, now + 120) in
  let th_live = gsd_tree_head(mem, mem) in
  let rec_cnt = gsd_get_u64_le(mem, 49408) in
  let pw = gsd_txlog_persist(mem, rec_cnt) in
  let nrc = pw == 1 ? gsd_txlog_recover(mem, rec_cnt) : 0 in
  let th_rec = gsd_tree_head(mem, mem + 53248) in
  let rec = (pw == 1 && nrc == rec_cnt && th_rec == th_live) ? 1 : 0 in
  let tcp = gsd_tcp_handshake(mem) in
  let e0 = gsd_emit_kv(mem, 82, 84, 82, rtr) in
  let e1 = gsd_emit_kv(mem, 67, 79, 78, con) in
  let e2 = gsd_emit_kv(mem, 76, 65, 67, lac) in
  let e3 = gsd_emit_kv(mem, 76, 69, 88, lex) in
  let e4 = gsd_emit_kv(mem, 82, 69, 67, rec) in
  let e5 = gsd_emit_kv(mem, 78, 82, 67, nrc) in
  let e6 = gsd_emit_kv(mem, 84, 67, 80, tcp) in
  let all_ok = (rtr == 0 && con == 12 && lac == 1 && lex == 0 && rec == 1 && nrc == 128 && tcp == 1 && la == 1) ? 1 : 0 in
  let e7 = all_ok == 1 ? gsd_emit_ok(mem) : 0 in
  let code = all_ok == 1 ? 0 : 1 in
  sys_exit(code + ((run + e0 + e1 + e2 + e3 + e4 + e5 + e6 + e7) & 0));
