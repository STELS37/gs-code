// Pure-GS zero-libc 64-shard per-symbol OCC lease & merge-queue arbitrator (v4)
// Master Plan v2.0 (Swarm-1000 Revolution) — gsd-ready prototype:
//   - 64 shards * 1,024 slots * 256 B = 65,536 active slots (16 MiB)
//   - Independent monotonic queue_seq per shard, O(1) SymbolID hash routing
//   - Full 256-bit FIPS 180-4 SHA-256 verification via shared_sha256_pure.gs
//   - Streaming chunked WAL reader with unaligned short-read carry-over buffer
//   - Variable segment count (--wal-write-segs-n / --wal-replay-segs-n <dir> <N>)
//   - Unaligned short-read stress mode (--wal-replay-segs-short <dir> <N>, chunk=333 B)
//   - Atomic WAL segment rotation (<dir>/seg_XXXX.jsonl) + epoch Merkle checkpoints
//
// Arena layout inside sys_mmap_rw(33554432) [32 MiB]:
//   0 .. 1023              : SHA-256 context for per-payload hashing
//   1024 .. 1535           : per-shard monotonic queue_seq (64 shards * 8 B)
//   2048 .. 2095           : byte-op scratch ctx
//   2096 .. 2159           : occ_find_slot scratch ctx
//   2160 .. 2223           : occ_wal_replay_file / occ_run_wal_replay_segs scratch ctx
//   2224 .. 2319           : streaming segment replay / gen scratch ctx (96 B)
//   2320 .. 3343           : segment SHA-256 context (seg_ctx, 1024 B)
//   3344 .. 3471           : expected_prev_epoch_sha64 (64 B) + cur_calc_sha64 (64 B)
//   3472 .. 3599           : tmp_base64 (64 B) + tmp_sha64 (64 B)
//   3600 .. 3663           : occ_commit_verified calc_ptr (64 B)
//   3700 .. 4095           : selftest/wal-write payload & sha scratch (disjoint)
//   4096 .. 6143           : WAL tmp path buffer
//   6144 .. 8191           : WAL seg path buffer
//   8192 .. 49151          : streaming chunk + carry-over buffer (40,960 B)
//   49152 .. 212991        : segment write staging buffer (163,840 B)
//   1048576 .. 17825791    : 64 shards * 1024 slots * 256 B = 16,777,216 B
//     slot +   0 : sym_id (u64, 0 = empty)
//     slot +   8 : owner_id (u64)
//     slot +  16 : expire_tick (u64)
//     slot +  24 : queue_seq (u64, per-shard monotonic admission seq)
//     slot +  32 : state (0=FREE, 1=LEASED, 2=COMMITTED)
//     slot +  64 : base_sha64 (64 ASCII lowercase hex bytes)
//     slot + 128 : new_sha64 (64 ASCII lowercase hex bytes)
//
// Return codes:
//   0 = OK
//   1 = CONTENTION_REJECT
//   2 = WRONG_OWNER_REJECT
//   3 = LEASE_EXPIRED_REJECT
//   4 = HASH_MISMATCH_REJECT
//   5 = TABLE_FULL_OR_NOT_FOUND
//   6 = WAL_IO_OR_CORRUPT_REJECT
//   7 = EPOCH_CHAIN_BROKEN_REJECT
//   8 = SEGMENT_MERKLE_MISMATCH_REJECT

effect(mmap)
fn occ_rd_u64(p:int, o:int) -> int =
  (buf_byte(p, o) | (buf_byte(p, o + 1) << 8) | (buf_byte(p, o + 2) << 16) | (buf_byte(p, o + 3) << 24)) |
  ((buf_byte(p, o + 4) | (buf_byte(p, o + 5) << 8) | (buf_byte(p, o + 6) << 16) | (buf_byte(p, o + 7) << 24)) << 32);

effect(mmap)
fn occ_wr_u64(p:int, o:int, v:int) -> int =
  let w0 = buf_set_byte(p, o, v & 255) in
  let w1 = buf_set_byte(p, o + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(p, o + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(p, o + 3, (v >> 24) & 255) in
  let w4 = buf_set_byte(p, o + 4, (v >> 32) & 255) in
  let w5 = buf_set_byte(p, o + 5, (v >> 40) & 255) in
  let w6 = buf_set_byte(p, o + 6, (v >> 48) & 255) in
  let w7 = buf_set_byte(p, o + 7, (v >> 56) & 255) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7) & 0;

fn occ_shard_id(sym_id:int, shard_mask:int) -> int =
  ((sym_id * 11400714819323198485) >> 56) & shard_mask;

fn occ_slot_ptr(b:int, shard:int, idx:int) -> int =
  b + 1048576 + ((shard & 63) << 18) + ((idx & 1023) << 8);

effect(mmap)
fn occ_copy_bytes_step(acc:int, i:int, ctx:int) -> int =
  let dst = occ_rd_u64(ctx, 0) in
  let src = occ_rd_u64(ctx, 8) in
  acc + (buf_set_byte(dst, i, buf_byte(src, i)) & 0);

effect(mmap)
fn occ_copy_bytes(b:int, dst:int, src:int, n:int) -> int =
  let ctx = b + 2048 in
  let w0 = occ_wr_u64(ctx, 0, dst) in
  let w1 = occ_wr_u64(ctx, 8, src) in
  let r = iterate(occ_copy_bytes_step, n, 0, ctx + ((w0 + w1) & 0)) in
  r & 0;

effect(mmap)
fn occ_eq_bytes_step(acc:int, i:int, ctx:int) -> int =
  acc == 0 ? 0 :
  (let p1 = occ_rd_u64(ctx, 0) in
   let p2 = occ_rd_u64(ctx, 8) in
   buf_byte(p1, i) == buf_byte(p2, i) ? 1 : 0);

effect(mmap)
fn occ_eq_bytes(b:int, p1:int, p2:int, n:int) -> int =
  let ctx = b + 2048 in
  let w0 = occ_wr_u64(ctx, 0, p1) in
  let w1 = occ_wr_u64(ctx, 8, p2) in
  iterate(occ_eq_bytes_step, n, 1, ctx + ((w0 + w1) & 0));

effect(mmap)
fn occ_fill_byte_step(acc:int, i:int, ctx:int) -> int =
  let dst = occ_rd_u64(ctx, 0) in
  let bv = occ_rd_u64(ctx, 8) in
  acc + (buf_set_byte(dst, i, bv & 255) & 0);

effect(mmap)
fn occ_fill_byte(b:int, dst:int, bv:int, n:int) -> int =
  let ctx = b + 2048 in
  let w0 = occ_wr_u64(ctx, 0, dst) in
  let w1 = occ_wr_u64(ctx, 8, bv) in
  let r = iterate(occ_fill_byte_step, n, 0, ctx + ((w0 + w1) & 0)) in
  r & 0;

fn occ_is_hex(ch:int) -> int =
  ((ch >= 48 && ch <= 57) || (ch >= 97 && ch <= 102)) ? 1 : 0;

effect(mmap)
fn occ_valid_hex64_step(acc:int, i:int, p:int) -> int =
  acc == 0 ? 0 : occ_is_hex(buf_byte(p, i));

effect(mmap)
fn occ_valid_hex64(p:int) -> int =
  iterate(occ_valid_hex64_step, 64, 1, p);

effect(mmap)
fn occ_sha256_hex(b:int, src:int, n:int, out64:int) -> int =
  let c = b in
  let i0 = s256_init(c) in
  let u0 = s256_update(c + (i0 & 0), src, n) in
  let f0 = s256_final_hex(c + (u0 & 0)) in
  occ_copy_bytes(b + (f0 & 0), out64, c + 240, 64);

effect(mmap)
fn occ_probe_step(st:int, step:int, ctx:int) -> int =
  let done = (st >> 16) & 1 in
  done == 1 ? st :
  (let b = occ_rd_u64(ctx, 0) in
   let shard = occ_rd_u64(ctx, 8) in
   let sym = occ_rd_u64(ctx, 16) in
   let h0 = ((sym * 11400714819323198485) >> 46) & 1023 in
   let idx = (h0 + step) & 1023 in
   let sp = occ_slot_ptr(b, shard, idx) in
   let cur = occ_rd_u64(sp, 0) in
   (cur == sym || cur == 0) ? (idx | (1 << 16)) : st);

effect(mmap)
fn occ_find_slot(b:int, shard:int, sym_id:int) -> int =
  let ctx = b + 2096 in
  let w0 = occ_wr_u64(ctx, 0, b) in
  let w1 = occ_wr_u64(ctx, 8, shard) in
  let w2 = occ_wr_u64(ctx, 16, sym_id) in
  let res = iterate(occ_probe_step, 1024, 1024, ctx + ((w0 + w1 + w2) & 0)) in
  ((res >> 16) & 1) == 1 ? (res & 1023) : 1024;

effect(mmap)
fn occ_next_seq(b:int, shard:int) -> int =
  let off = 1024 + ((shard & 63) << 3) in
  let cur = occ_rd_u64(b, off) in
  let nxt = cur + 1 in
  let w0 = occ_wr_u64(b, off, nxt) in
  nxt + (w0 & 0);

effect(mmap)
fn occ_shard_seq(b:int, shard:int) -> int =
  occ_rd_u64(b, 1024 + ((shard & 63) << 3));

effect(mmap)
fn occ_count_active_shards_step(acc:int, sh:int, b:int) -> int =
  acc + (occ_shard_seq(b, sh) > 0 ? 1 : 0);

effect(mmap)
fn occ_acquire_sha(b:int, shard_mask:int, sym_id:int, owner_id:int, now_tick:int, ttl:int, base_sha_ptr:int) -> int =
  (sym_id == 0 || owner_id == 0 || ttl <= 0) ? 5 :
  (let sh = occ_shard_id(sym_id, shard_mask) in
   let idx = occ_find_slot(b, sh, sym_id) in
   idx >= 1024 ? 5 :
   (let sp = occ_slot_ptr(b, sh, idx) in
    let cur_sym = occ_rd_u64(sp, 0) in
    let cur_owner = occ_rd_u64(sp, 8) in
    let cur_exp = occ_rd_u64(sp, 16) in
    let cur_state = occ_rd_u64(sp, 32) in
    let can_take = (cur_sym == 0 || cur_state == 0 || cur_state == 2 || now_tick >= cur_exp || cur_owner == owner_id) ? 1 : 0 in
    can_take == 0 ? 1 :
    (let seq = occ_next_seq(b, sh) in
     let e0 = occ_wr_u64(sp, 0, sym_id) in
     let e1 = occ_wr_u64(sp, 8, owner_id) in
     let e2 = occ_wr_u64(sp, 16, now_tick + ttl) in
     let e3 = occ_wr_u64(sp, 24, seq) in
     let e4 = occ_wr_u64(sp, 32, 1) in
     let e5 = occ_copy_bytes(b, sp + 64, base_sha_ptr, 64) in
     let e6 = occ_fill_byte(b, sp + 128, 48, 64) in
     (e0 + e1 + e2 + e3 + e4 + e5 + e6) & 0)));

effect(mmap)
fn occ_release(b:int, shard_mask:int, sym_id:int, owner_id:int) -> int =
  let sh = occ_shard_id(sym_id, shard_mask) in
  let idx = occ_find_slot(b, sh, sym_id) in
  idx >= 1024 ? 5 :
  (let sp = occ_slot_ptr(b, sh, idx) in
   let cur_sym = occ_rd_u64(sp, 0) in
   let cur_owner = occ_rd_u64(sp, 8) in
   let cur_state = occ_rd_u64(sp, 32) in
   (cur_sym != sym_id || cur_state != 1) ? 5 :
   (cur_owner != owner_id ? 2 :
    (let e0 = occ_wr_u64(sp, 8, 0) in
     let e1 = occ_wr_u64(sp, 16, 0) in
     let e2 = occ_wr_u64(sp, 32, 0) in
     (e0 + e1 + e2) & 0)));

effect(mmap)
fn occ_commit_verified(b:int, shard_mask:int, sym_id:int, owner_id:int, now_tick:int, obs_base_ptr:int, payload_ptr:int, payload_len:int, claimed_sha_ptr:int) -> int =
  let sh = occ_shard_id(sym_id, shard_mask) in
  let idx = occ_find_slot(b, sh, sym_id) in
  idx >= 1024 ? 5 :
  (let sp = occ_slot_ptr(b, sh, idx) in
   let cur_sym = occ_rd_u64(sp, 0) in
   let cur_owner = occ_rd_u64(sp, 8) in
   let cur_exp = occ_rd_u64(sp, 16) in
   let cur_state = occ_rd_u64(sp, 32) in
   (cur_sym != sym_id || cur_state != 1) ? 5 :
   (cur_owner != owner_id ? 2 :
    (now_tick >= cur_exp ? 3 :
     (occ_eq_bytes(b, obs_base_ptr, sp + 64, 64) == 0 ? 4 :
      (let calc_ptr = b + 3600 in
       let h0 = occ_sha256_hex(b, payload_ptr, payload_len, calc_ptr) in
       occ_eq_bytes(b + (h0 & 0), calc_ptr, claimed_sha_ptr, 64) == 0 ? 4 :
       (let e0 = occ_copy_bytes(b, sp + 64, calc_ptr, 64) in
        let e1 = occ_copy_bytes(b, sp + 128, calc_ptr, 64) in
        let e2 = occ_wr_u64(sp, 32, 2) in
        (e0 + e1 + e2) & 0))))));

effect(mmap)
fn occ_get_state(b:int, shard_mask:int, sym_id:int) -> int =
  let sh = occ_shard_id(sym_id, shard_mask) in
  let idx = occ_find_slot(b, sh, sym_id) in
  idx >= 1024 ? 0 : occ_rd_u64(occ_slot_ptr(b, sh, idx), 32);

effect(mmap)
fn occ_get_base_ptr(b:int, shard_mask:int, sym_id:int) -> int =
  let sh = occ_shard_id(sym_id, shard_mask) in
  let idx = occ_find_slot(b, sh, sym_id) in
  idx >= 1024 ? 0 : (occ_slot_ptr(b, sh, idx) + 64);

// Insert 6,400 distinct symbols across all 64 shards (mask = 63)
effect(mmap)
fn occ_shard_fill_step(acc:int, i:int, b:int) -> int =
  let sym = 1001 + i in
  let base_ptr = b + 3472 in
  let rc = occ_acquire_sha(b, 63, sym, 1000 + (i & 63), 10, 100, base_ptr) in
  acc + (rc == 0 ? 1 : 0);

effect(mmap)
fn occ_cstr_len_step(st:int, i:int, p:int) -> int =
  ((st >> 16) & 1) == 1 ? st :
  (buf_byte(p, i) == 0 ? (i | (1 << 16)) : (i + 1));

effect(mmap)
fn occ_cstr_len(p:int) -> int =
  iterate(occ_cstr_len_step, 1024, 0, p) & 65535;

effect(mmap)
fn occ_parse_dec_step(acc:int, i:int, p:int) -> int =
  let ch = buf_byte(p, i) in
  (ch < 48 || ch > 57) ? acc : (acc * 10 + (ch - 48));

effect(mmap)
fn occ_parse_dec(p:int) -> int =
  let len = occ_cstr_len(p) in
  len <= 0 ? (0 - 1) : iterate(occ_parse_dec_step, len, 0, p);

effect(mmap)
fn occ_is_selftest(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 115 &&
   buf_byte(p, 3) == 101 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 102 &&
   buf_byte(p, 6) == 45 && buf_byte(p, 7) == 116 && buf_byte(p, 8) == 101 &&
   buf_byte(p, 9) == 115 && buf_byte(p, 10) == 116 && buf_byte(p, 11) == 0) ? 1 : 0;

effect(mmap)
fn occ_is_wal_write(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 119 &&
   buf_byte(p, 3) == 97 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 45 &&
   buf_byte(p, 6) == 119 && buf_byte(p, 7) == 114 && buf_byte(p, 8) == 105 &&
   buf_byte(p, 9) == 116 && buf_byte(p, 10) == 101 && buf_byte(p, 11) == 0) ? 1 : 0;

effect(mmap)
fn occ_is_wal_replay(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 119 &&
   buf_byte(p, 3) == 97 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 45 &&
   buf_byte(p, 6) == 114 && buf_byte(p, 7) == 101 && buf_byte(p, 8) == 112 &&
   buf_byte(p, 9) == 108 && buf_byte(p, 10) == 97 && buf_byte(p, 11) == 121 &&
   buf_byte(p, 12) == 0) ? 1 : 0;

effect(mmap)
fn occ_is_wal_write_segs(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 119 &&
   buf_byte(p, 3) == 97 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 45 &&
   buf_byte(p, 6) == 119 && buf_byte(p, 7) == 114 && buf_byte(p, 8) == 105 &&
   buf_byte(p, 9) == 116 && buf_byte(p, 10) == 101 && buf_byte(p, 11) == 45 &&
   buf_byte(p, 12) == 115 && buf_byte(p, 13) == 101 && buf_byte(p, 14) == 103 &&
   buf_byte(p, 15) == 115 && buf_byte(p, 16) == 0) ? 1 : 0;

effect(mmap)
fn occ_is_wal_replay_segs(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 119 &&
   buf_byte(p, 3) == 97 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 45 &&
   buf_byte(p, 6) == 114 && buf_byte(p, 7) == 101 && buf_byte(p, 8) == 112 &&
   buf_byte(p, 9) == 108 && buf_byte(p, 10) == 97 && buf_byte(p, 11) == 121 &&
   buf_byte(p, 12) == 45 && buf_byte(p, 13) == 115 && buf_byte(p, 14) == 101 &&
   buf_byte(p, 15) == 103 && buf_byte(p, 16) == 115 && buf_byte(p, 17) == 0) ? 1 : 0;

effect(mmap)
fn occ_is_wal_write_segs_n(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 119 &&
   buf_byte(p, 3) == 97 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 45 &&
   buf_byte(p, 6) == 119 && buf_byte(p, 7) == 114 && buf_byte(p, 8) == 105 &&
   buf_byte(p, 9) == 116 && buf_byte(p, 10) == 101 && buf_byte(p, 11) == 45 &&
   buf_byte(p, 12) == 115 && buf_byte(p, 13) == 101 && buf_byte(p, 14) == 103 &&
   buf_byte(p, 15) == 115 && buf_byte(p, 16) == 45 && buf_byte(p, 17) == 110 &&
   buf_byte(p, 18) == 0) ? 1 : 0;

effect(mmap)
fn occ_is_wal_replay_segs_n(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 119 &&
   buf_byte(p, 3) == 97 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 45 &&
   buf_byte(p, 6) == 114 && buf_byte(p, 7) == 101 && buf_byte(p, 8) == 112 &&
   buf_byte(p, 9) == 108 && buf_byte(p, 10) == 97 && buf_byte(p, 11) == 121 &&
   buf_byte(p, 12) == 45 && buf_byte(p, 13) == 115 && buf_byte(p, 14) == 101 &&
   buf_byte(p, 15) == 103 && buf_byte(p, 16) == 115 && buf_byte(p, 17) == 45 &&
   buf_byte(p, 18) == 110 && buf_byte(p, 19) == 0) ? 1 : 0;

effect(mmap)
fn occ_is_wal_replay_segs_short(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 119 &&
   buf_byte(p, 3) == 97 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 45 &&
   buf_byte(p, 6) == 114 && buf_byte(p, 7) == 101 && buf_byte(p, 8) == 112 &&
   buf_byte(p, 9) == 108 && buf_byte(p, 10) == 97 && buf_byte(p, 11) == 121 &&
   buf_byte(p, 12) == 45 && buf_byte(p, 13) == 115 && buf_byte(p, 14) == 101 &&
   buf_byte(p, 15) == 103 && buf_byte(p, 16) == 115 && buf_byte(p, 17) == 45 &&
   buf_byte(p, 18) == 115 && buf_byte(p, 19) == 104 && buf_byte(p, 20) == 111 &&
   buf_byte(p, 21) == 114 && buf_byte(p, 22) == 116 && buf_byte(p, 23) == 0) ? 1 : 0;

fn occ_hex_nib(v:int) -> int =
  let x = v & 15 in
  x < 10 ? (48 + x) : (87 + x);

effect(mmap)
fn occ_put_byte(buf:int, pos:int, ch:int) -> int =
  let z = buf_set_byte(buf, pos, ch) in
  pos + 1 + (z & 0);

effect(mmap)
fn occ_put_hex8(buf:int, pos:int, v:int) -> int =
  let p0 = occ_put_byte(buf, pos, occ_hex_nib(v >> 28)) in
  let p1 = occ_put_byte(buf, p0, occ_hex_nib(v >> 24)) in
  let p2 = occ_put_byte(buf, p1, occ_hex_nib(v >> 20)) in
  let p3 = occ_put_byte(buf, p2, occ_hex_nib(v >> 16)) in
  let p4 = occ_put_byte(buf, p3, occ_hex_nib(v >> 12)) in
  let p5 = occ_put_byte(buf, p4, occ_hex_nib(v >> 8)) in
  let p6 = occ_put_byte(buf, p5, occ_hex_nib(v >> 4)) in
  occ_put_byte(buf, p6, occ_hex_nib(v));

effect(mmap)
fn occ_append_wal_line(b:int, buf:int, pos:int, sym_id:int, base64:int, sha64:int) -> int =
  let p0 = occ_put_byte(buf, pos, 123) in
  let p1 = occ_put_byte(buf, p0, 34) in
  let p2 = occ_put_byte(buf, p1, 111) in
  let p3 = occ_put_byte(buf, p2, 107) in
  let p4 = occ_put_byte(buf, p3, 34) in
  let p5 = occ_put_byte(buf, p4, 58) in
  let p6 = occ_put_byte(buf, p5, 116) in
  let p7 = occ_put_byte(buf, p6, 114) in
  let p8 = occ_put_byte(buf, p7, 117) in
  let p9 = occ_put_byte(buf, p8, 101) in
  let p10 = occ_put_byte(buf, p9, 44) in
  let p11 = occ_put_byte(buf, p10, 34) in
  let p12 = occ_put_byte(buf, p11, 115) in
  let p13 = occ_put_byte(buf, p12, 121) in
  let p14 = occ_put_byte(buf, p13, 109) in
  let p15 = occ_put_byte(buf, p14, 34) in
  let p16 = occ_put_byte(buf, p15, 58) in
  let p17 = occ_put_byte(buf, p16, 34) in
  let p18 = occ_put_hex8(buf, p17, sym_id) in
  let p19 = occ_put_byte(buf, p18, 34) in
  let p20 = occ_put_byte(buf, p19, 44) in
  let p21 = occ_put_byte(buf, p20, 34) in
  let p22 = occ_put_byte(buf, p21, 98) in
  let p23 = occ_put_byte(buf, p22, 97) in
  let p24 = occ_put_byte(buf, p23, 115) in
  let p25 = occ_put_byte(buf, p24, 101) in
  let p26 = occ_put_byte(buf, p25, 34) in
  let p27 = occ_put_byte(buf, p26, 58) in
  let p28 = occ_put_byte(buf, p27, 34) in
  let c0 = occ_copy_bytes(b, buf + p28, base64, 64) in
  let p29 = p28 + 64 + (c0 & 0) in
  let p30 = occ_put_byte(buf, p29, 34) in
  let p31 = occ_put_byte(buf, p30, 44) in
  let p32 = occ_put_byte(buf, p31, 34) in
  let p33 = occ_put_byte(buf, p32, 115) in
  let p34 = occ_put_byte(buf, p33, 104) in
  let p35 = occ_put_byte(buf, p34, 97) in
  let p36 = occ_put_byte(buf, p35, 34) in
  let p37 = occ_put_byte(buf, p36, 58) in
  let p38 = occ_put_byte(buf, p37, 34) in
  let c1 = occ_copy_bytes(b, buf + p38, sha64, 64) in
  let p39 = p38 + 64 + (c1 & 0) in
  let p40 = occ_put_byte(buf, p39, 34) in
  let p41 = occ_put_byte(buf, p40, 125) in
  occ_put_byte(buf, p41, 10);

effect(mmap, fs_rw, fs_ro)
fn occ_wal_write_atomic(b:int, path_ptr:int, wal_buf:int, wal_len:int) -> int =
  let plen = occ_cstr_len(path_ptr) in
  let tmp_ptr = b + 4096 in
  let c0 = occ_copy_bytes(b, tmp_ptr, path_ptr, plen) in
  let t0 = buf_set_byte(tmp_ptr, plen + (c0 & 0), 46) in
  let t1 = buf_set_byte(tmp_ptr, plen + 1, 116) in
  let t2 = buf_set_byte(tmp_ptr, plen + 2, 109) in
  let t3 = buf_set_byte(tmp_ptr, plen + 3, 112) in
  let t4 = buf_set_byte(tmp_ptr, plen + 4, 0) in
  let fd = sys_openat(0 - 100, tmp_ptr + ((t0 + t1 + t2 + t3 + t4) & 0), 524865, 384) in
  fd < 0 ? 6 :
  (let nw = sys_write(fd, wal_buf, wal_len) in
   let fs = sys_fsync(fd) in
   let cl = sys_close(fd) in
   (nw != wal_len || fs < 0 || cl < 0) ? 6 :
   (sys_rename(tmp_ptr, path_ptr) == 0 ? 0 : 6));

effect(mmap)
fn occ_fmt_seg_path(b:int, dir_ptr:int, seg_idx:int, out_ptr:int) -> int =
  let dlen = occ_cstr_len(dir_ptr) in
  let c0 = occ_copy_bytes(b, out_ptr, dir_ptr, dlen) in
  let p = dlen + (c0 & 0) in
  let d0 = 48 + ((seg_idx / 1000) % 10) in
  let d1 = 48 + ((seg_idx / 100) % 10) in
  let d2 = 48 + ((seg_idx / 10) % 10) in
  let d3 = 48 + (seg_idx % 10) in
  let p0 = occ_put_byte(out_ptr, p, 47) in
  let p1 = occ_put_byte(out_ptr, p0, 115) in
  let p2 = occ_put_byte(out_ptr, p1, 101) in
  let p3 = occ_put_byte(out_ptr, p2, 103) in
  let p4 = occ_put_byte(out_ptr, p3, 95) in
  let p5 = occ_put_byte(out_ptr, p4, d0) in
  let p6 = occ_put_byte(out_ptr, p5, d1) in
  let p7 = occ_put_byte(out_ptr, p6, d2) in
  let p8 = occ_put_byte(out_ptr, p7, d3) in
  let p9 = occ_put_byte(out_ptr, p8, 46) in
  let p10 = occ_put_byte(out_ptr, p9, 106) in
  let p11 = occ_put_byte(out_ptr, p10, 115) in
  let p12 = occ_put_byte(out_ptr, p11, 111) in
  let p13 = occ_put_byte(out_ptr, p12, 110) in
  let p14 = occ_put_byte(out_ptr, p13, 108) in
  occ_put_byte(out_ptr, p14, 0);

fn occ_parse_hex_nib(ch:int) -> int =
  (ch >= 48 && ch <= 57) ? (ch - 48) :
  ((ch >= 97 && ch <= 102) ? (ch - 87) : (0 - 1));

effect(mmap)
fn occ_parse_hex8_step(acc:int, i:int, p:int) -> int =
  acc < 0 ? acc :
  (let v = occ_parse_hex_nib(buf_byte(p, i)) in
   v < 0 ? (0 - 1) : ((acc << 4) | v));

effect(mmap)
fn occ_parse_hex8(p:int) -> int =
  iterate(occ_parse_hex8_step, 8, 0, p);

effect(mmap)
fn occ_line_syntax_ok(lp:int) -> int =
  let ok_hdr =
    (buf_byte(lp, 0) == 123 && buf_byte(lp, 1) == 34 && buf_byte(lp, 2) == 111 &&
     buf_byte(lp, 3) == 107 && buf_byte(lp, 4) == 34 && buf_byte(lp, 5) == 58 &&
     buf_byte(lp, 6) == 116 && buf_byte(lp, 7) == 114 && buf_byte(lp, 8) == 117 &&
     buf_byte(lp, 9) == 101 && buf_byte(lp, 10) == 44 && buf_byte(lp, 11) == 34 &&
     buf_byte(lp, 12) == 115 && buf_byte(lp, 13) == 121 && buf_byte(lp, 14) == 109 &&
     buf_byte(lp, 15) == 34 && buf_byte(lp, 16) == 58 && buf_byte(lp, 17) == 34) ? 1 : 0 in
  let ok_mid1 =
    (buf_byte(lp, 26) == 34 && buf_byte(lp, 27) == 44 && buf_byte(lp, 28) == 34 &&
     buf_byte(lp, 29) == 98 && buf_byte(lp, 30) == 97 && buf_byte(lp, 31) == 115 &&
     buf_byte(lp, 32) == 101 && buf_byte(lp, 33) == 34 && buf_byte(lp, 34) == 58 &&
     buf_byte(lp, 35) == 34) ? 1 : 0 in
  let ok_mid2 =
    (buf_byte(lp, 100) == 34 && buf_byte(lp, 101) == 44 && buf_byte(lp, 102) == 34 &&
     buf_byte(lp, 103) == 115 && buf_byte(lp, 104) == 104 && buf_byte(lp, 105) == 97 &&
     buf_byte(lp, 106) == 34 && buf_byte(lp, 107) == 58 && buf_byte(lp, 108) == 34) ? 1 : 0 in
  let ok_end =
    (buf_byte(lp, 173) == 34 && buf_byte(lp, 174) == 125 && buf_byte(lp, 175) == 10) ? 1 : 0 in
  (ok_hdr == 1 && ok_mid1 == 1 && ok_mid2 == 1 && ok_end == 1 &&
   occ_valid_hex64(lp + 36) == 1 && occ_valid_hex64(lp + 109) == 1) ? 1 : 0;

effect(mmap)
fn occ_apply_data_line(b:int, lp:int, sym:int) -> int =
  let sh = occ_shard_id(sym, 63) in
  let idx = occ_find_slot(b, sh, sym) in
  idx >= 1024 ? 5 :
  (let sp = occ_slot_ptr(b, sh, idx) in
   let seq = occ_next_seq(b, sh) in
   let e0 = occ_wr_u64(sp, 0, sym) in
   let e1 = occ_wr_u64(sp, 8, 0) in
   let e2 = occ_wr_u64(sp, 16, 0) in
   let e3 = occ_wr_u64(sp, 24, seq) in
   let e4 = occ_wr_u64(sp, 32, 2) in
   let e5 = occ_copy_bytes(b, sp + 64, lp + 109, 64) in
   let e6 = occ_copy_bytes(b, sp + 128, lp + 109, 64) in
   (e0 + e1 + e2 + e3 + e4 + e5 + e6) & 0);

effect(mmap)
fn occ_validate_and_apply_line(b:int, lp:int) -> int =
  occ_line_syntax_ok(lp) == 0 ? 6 :
  (let sym = occ_parse_hex8(lp + 18) in
   sym <= 0 ? 6 : occ_apply_data_line(b, lp, sym));

effect(mmap)
fn occ_replay_step(st:int, line_i:int, ctx:int) -> int =
  st != 0 ? st :
  (let b = occ_rd_u64(ctx, 0) in
   let buf = occ_rd_u64(ctx, 8) in
   let lines = occ_rd_u64(ctx, 16) in
   line_i >= lines ? 0 : occ_validate_and_apply_line(b, buf + (line_i * 176)));

effect(mmap, fs_ro)
fn occ_wal_replay_file(b:int, path_ptr:int) -> int =
  let fd = sys_openat(0 - 100, path_ptr, 524288, 0) in
  fd < 0 ? 6 :
  (let buf = b + 8192 in
   let nr = sys_read(fd, buf, 35200) in
   let cl = sys_close(fd) in
   (nr <= 0 || cl < 0 || (nr % 176) != 0) ? 6 :
   (let lines = nr / 176 in
    let ctx = b + 2160 in
    let w0 = occ_wr_u64(ctx, 0, b) in
    let w1 = occ_wr_u64(ctx, 8, buf) in
    let w2 = occ_wr_u64(ctx, 16, lines) in
    iterate(occ_replay_step, lines, 0, ctx + ((w0 + w1 + w2) & 0))));

// ---- Streaming segment replay with unaligned short-read carry-over buffer ----
// ctx at b + 2224:
//   +0  : b
//   +8  : fd
//   +16 : done (0=active, 1=saw_checkpoint, 2=err)
//   +24 : err_code
//   +32 : data_lines_count
//   +40 : cur_chunk_lines
//   +48 : chunk_buf ptr (b + 8192)
//   +56 : seg_ctx ptr (b + 2320)
//   +64 : expected_prev_sha64 ptr (b + 3344)
//   +72 : calc_sha64 ptr (b + 3408)
//   +80 : carry_len (0..175)
//   +88 : read_size (e.g. 35200 or unaligned 333)

effect(mmap)
fn occ_seg_line_step(st:int, li:int, ctx:int) -> int =
  st != 0 ? st :
  (let nlines = occ_rd_u64(ctx, 40) in
   li >= nlines ? 0 :
   (let b = occ_rd_u64(ctx, 0) in
    let lp = occ_rd_u64(ctx, 48) + (li * 176) in
    let seg_ctx = occ_rd_u64(ctx, 56) in
    occ_line_syntax_ok(lp) == 0 ? 6 :
    (let sym = occ_parse_hex8(lp + 18) in
     sym < 0 ? 6 :
     (sym == 0 ?
       (let exp_prev = occ_rd_u64(ctx, 64) in
        let calc_ptr = occ_rd_u64(ctx, 72) in
        let f0 = s256_final_hex(seg_ctx) in
        let c0 = occ_copy_bytes(b + (f0 & 0), calc_ptr, seg_ctx + 240, 64) in
        let ok_prev = occ_eq_bytes(b + (c0 & 0), lp + 36, exp_prev, 64) in
        ok_prev == 0 ? 7 :
        (let ok_merkle = occ_eq_bytes(b, lp + 109, calc_ptr, 64) in
         ok_merkle == 0 ? 8 :
         (let c1 = occ_copy_bytes(b, exp_prev, lp + 109, 64) in
          let w0 = occ_wr_u64(ctx, 16, 1) in
          (c1 + w0) & 0))) :
       (let prev_done = occ_rd_u64(ctx, 16) in
        prev_done != 0 ? 6 :
        (let u0 = s256_update(seg_ctx, lp, 176) in
         let ap = occ_apply_data_line(b + (u0 & 0), lp, sym) in
         let dc = occ_rd_u64(ctx, 32) in
         let w0 = occ_wr_u64(ctx, 32, dc + 1) in
         ap != 0 ? ap : (w0 & 0)))))));

effect(mmap, fs_ro)
fn occ_seg_chunk_step(acc:int, chunk_i:int, ctx:int) -> int =
  let done = occ_rd_u64(ctx, 16) in
  done != 0 ? acc :
  (let b = occ_rd_u64(ctx, 0) in
   let fd = occ_rd_u64(ctx, 8) in
   let buf = occ_rd_u64(ctx, 48) in
   let carry = occ_rd_u64(ctx, 80) in
   let rsz = occ_rd_u64(ctx, 88) in
   let nr = sys_read(fd, buf + carry, rsz) in
   nr == 0 ?
     (let w0 = occ_wr_u64(ctx, 16, 2) in
      let w1 = occ_wr_u64(ctx, 24, 6) in
      (w0 + w1) & 0) :
   (nr < 0 ?
     (let w0 = occ_wr_u64(ctx, 16, 2) in
      let w1 = occ_wr_u64(ctx, 24, 6) in
      (w0 + w1) & 0) :
     (let total = carry + nr in
      let nlines = total / 176 in
      let rem = total % 176 in
      let w0 = occ_wr_u64(ctx, 40, nlines) in
      let rc = nlines > 0 ? iterate(occ_seg_line_step, nlines, 0, ctx + (w0 & 0)) : 0 in
      rc != 0 ?
        (let w1 = occ_wr_u64(ctx, 16, 2) in
         let w2 = occ_wr_u64(ctx, 24, rc) in
         (w1 + w2) & 0) :
      (let c0 = rem > 0 ? occ_copy_bytes(b, buf, buf + (nlines * 176), rem) : 0 in
       let w3 = occ_wr_u64(ctx, 80, rem + (c0 & 0)) in
       acc + (w3 & 0)))));

effect(mmap, fs_ro)
fn occ_replay_one_seg(b:int, dir_ptr:int, seg_idx:int, read_size:int) -> int =
  let path_ptr = b + 6144 in
  let pl = occ_fmt_seg_path(b, dir_ptr, seg_idx, path_ptr) in
  let fd = sys_openat(0 - 100, path_ptr + (pl & 0), 524288, 0) in
  fd < 0 ? 7 :
  (let seg_ctx = b + 2320 in
   let i0 = s256_init(seg_ctx) in
   let ctx = b + 2224 in
   let w0 = occ_wr_u64(ctx, 0, b) in
   let w1 = occ_wr_u64(ctx, 8, fd) in
   let w2 = occ_wr_u64(ctx, 16, 0) in
   let w3 = occ_wr_u64(ctx, 24, 0) in
   let w4 = occ_wr_u64(ctx, 32, 0) in
   let w5 = occ_wr_u64(ctx, 40, 0) in
   let w6 = occ_wr_u64(ctx, 48, b + 8192) in
   let w7 = occ_wr_u64(ctx, 56, seg_ctx) in
   let w8 = occ_wr_u64(ctx, 64, b + 3344) in
   let w9 = occ_wr_u64(ctx, 72, b + 3408) in
   let w10 = occ_wr_u64(ctx, 80, 0) in
   let w11 = occ_wr_u64(ctx, 88, read_size) in
   let r0 = iterate(occ_seg_chunk_step, 16384, 0, ctx + ((i0 + w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11) & 0)) in
   let cl = sys_close(fd) in
   let done = occ_rd_u64(ctx + (r0 & 0), 16) in
   let ec = occ_rd_u64(ctx, 24) in
   let rem = occ_rd_u64(ctx, 80) in
   (cl < 0 ? 6 : (done == 1 && rem == 0 ? 0 : (ec != 0 ? ec : 6))));

effect(mmap, fs_ro)
fn occ_replay_segs_step(st:int, seg_i:int, ctx:int) -> int =
  st != 0 ? st :
  (let b = occ_rd_u64(ctx, 0) in
   let dir_ptr = occ_rd_u64(ctx, 8) in
   let rsz = occ_rd_u64(ctx, 16) in
   occ_replay_one_seg(b, dir_ptr, seg_i, rsz));

effect(mmap, fs_ro)
fn occ_run_wal_replay_segs_n(b:int, dir_ptr:int, seg_count:int, read_size:int) -> int =
  (seg_count <= 0 || seg_count > 256) ? 6 :
  (let f0 = occ_fill_byte(b, b + 3344, 48, 64) in
   let rctx = b + 2160 in
   let w0 = occ_wr_u64(rctx, 0, b) in
   let w1 = occ_wr_u64(rctx, 8, dir_ptr) in
   let w2 = occ_wr_u64(rctx, 16, read_size) in
   let rc = iterate(occ_replay_segs_step, seg_count, 0, rctx + ((f0 + w0 + w1 + w2) & 0)) in
   rc != 0 ? rc :
   (let last_sym = seg_count * 800 in
    (occ_get_state(b, 63, 1) == 2 &&
     occ_get_state(b, 63, 800) == 2 &&
     occ_get_state(b, 63, last_sym) == 2) ? 0 : 6));

effect(mmap)
fn occ_init_payload(p:int, seed:int) -> int =
  let w0 = buf_set_byte(p, 0, 103) in
  let w1 = buf_set_byte(p, 1, 115) in
  let w2 = buf_set_byte(p, 2, 45) in
  let w3 = buf_set_byte(p, 3, seed & 255) in
  (w0 + w1 + w2 + w3) & 0;

effect(mmap)
fn occ_gen_seg_rec_step(pos:int, i:int, ctx:int) -> int =
  let b = occ_rd_u64(ctx, 0) in
  let seg_idx = occ_rd_u64(ctx, 8) in
  let wb = occ_rd_u64(ctx, 16) in
  let base_ptr = b + 3472 in
  let sha_ptr = b + 3536 in
  let sym = seg_idx * 800 + i + 1 in
  occ_append_wal_line(b, wb, pos, sym, base_ptr, sha_ptr);

effect(mmap, fs_rw, fs_ro)
fn occ_write_one_seg(b:int, dir_ptr:int, seg_idx:int) -> int =
  let wb = b + 49152 in
  let gctx = b + 2224 in
  let w0 = occ_wr_u64(gctx, 0, b) in
  let w1 = occ_wr_u64(gctx, 8, seg_idx) in
  let w2 = occ_wr_u64(gctx, 16, wb) in
  let data_len = iterate(occ_gen_seg_rec_step, 800, 0, gctx + ((w0 + w1 + w2) & 0)) in
  let seg_ctx = b + 2320 in
  let i0 = s256_init(seg_ctx) in
  let u0 = s256_update(seg_ctx + (i0 & 0), wb, data_len) in
  let f0 = s256_final_hex(seg_ctx + (u0 & 0)) in
  let cur_sha = b + 3408 in
  let c0 = occ_copy_bytes(b + (f0 & 0), cur_sha, seg_ctx + 240, 64) in
  let prev_sha = b + 3344 in
  let total_len = occ_append_wal_line(b + (c0 & 0), wb, data_len, 0, prev_sha, cur_sha) in
  let path_ptr = b + 6144 in
  let pl = occ_fmt_seg_path(b, dir_ptr, seg_idx, path_ptr) in
  let rc = occ_wal_write_atomic(b, path_ptr + (pl & 0), wb, total_len) in
  let c1 = occ_copy_bytes(b, prev_sha, cur_sha, 64) in
  rc != 0 ? rc : (c1 & 0);

effect(mmap, fs_rw, fs_ro)
fn occ_write_segs_step(st:int, seg_i:int, ctx:int) -> int =
  st != 0 ? st : occ_write_one_seg(occ_rd_u64(ctx, 0), occ_rd_u64(ctx, 8), seg_i);

effect(mmap, fs_rw, fs_ro)
fn occ_run_wal_write_segs_n(b:int, dir_ptr:int, seg_count:int) -> int =
  (seg_count <= 0 || seg_count > 256) ? 6 :
  (let base_ptr = b + 3472 in
   let f0 = occ_fill_byte(b, base_ptr, 48, 64) in
   let pay = b + 3700 in
   let p0 = occ_init_payload(pay, 65) in
   let h0 = occ_sha256_hex(b + (f0 + p0), pay, 4, b + 3536) in
   let f1 = occ_fill_byte(b + (h0 & 0), b + 3344, 48, 64) in
   let wctx = b + 2160 in
   let w0 = occ_wr_u64(wctx, 0, b) in
   let w1 = occ_wr_u64(wctx, 8, dir_ptr) in
   iterate(occ_write_segs_step, seg_count, 0, wctx + ((f1 + w0 + w1) & 0)));

effect(mmap)
fn occ_run_selftest(b:int) -> int =
  let base_ptr = b + 3472 in
  let f0 = occ_fill_byte(b, base_ptr, 48, 64) in
  let pay1 = b + 3700 in
  let p1 = occ_init_payload(pay1, 65) in
  let sha1 = b + 3720 in
  let h1 = occ_sha256_hex(b + (f0 + p1), pay1, 4, sha1) in
  let bad_sha = b + 3800 in
  let hbad = occ_copy_bytes(b + (h1 & 0), bad_sha, sha1, 64) in
  let bt = buf_set_byte(bad_sha, 0, buf_byte(bad_sha, 0) == 97 ? 98 : 97) in
  let r1 = occ_acquire_sha(b + ((hbad + bt) & 0), 63, 11, 101, 10, 50, base_ptr) in
  let r2 = occ_acquire_sha(b, 63, 22, 102, 10, 50, base_ptr) in
  let r3 = occ_acquire_sha(b, 63, 33, 103, 10, 50, base_ptr) in
  let r4 = occ_acquire_sha(b, 63, 11, 104, 20, 50, base_ptr) in
  let r5 = occ_acquire_sha(b, 63, 11, 104, 60, 50, base_ptr) in
  let r6 = occ_release(b, 63, 11, 101) in
  let r7 = occ_commit_verified(b, 63, 11, 104, 65, base_ptr, pay1, 4, bad_sha) in
  let r8 = occ_commit_verified(b, 63, 11, 104, 65, base_ptr, pay1, 4, sha1) in
  let eq_sha = occ_eq_bytes(b, occ_get_base_ptr(b, 63, 11), sha1, 64) in
  let r9 = occ_release(b, 63, 22, 102) in
  let r10 = occ_acquire_sha(b, 63, 22, 105, 70, 50, base_ptr) in
  // 64-shard distribution + >4,096 scaling test (6,400 symbols across all 64 shards)
  let filled = iterate(occ_shard_fill_step, 6400, 0, b) in
  let active_shards = iterate(occ_count_active_shards_step, 64, 0, b) in
  let r11 = occ_acquire_sha(b, 63, 7400, 9999, 15, 50, base_ptr) in
  (r1 != 0 || r2 != 0 || r3 != 0) ? 11 :
  (r4 != 1 ? 12 :
  (r5 != 0 ? 13 :
  (r6 != 2 ? 14 :
  (r7 != 4 ? 15 :
  ((r8 != 0 || eq_sha != 1) ? 16 :
  ((r9 != 0 || r10 != 0) ? 17 :
  (filled != 6400 ? 18 :
  (active_shards != 64 ? 19 :
  (r11 != 1 ? 20 : 0)))))))));

effect(mmap, fs_rw, fs_ro)
fn occ_run_wal_write(b:int, path_ptr:int) -> int =
  let base_ptr = b + 3472 in
  let f0 = occ_fill_byte(b, base_ptr, 48, 64) in
  let pay1 = b + 3700 in
  let p1 = occ_init_payload(pay1, 65) in
  let sha1 = b + 3720 in
  let h1 = occ_sha256_hex(b + (f0 + p1), pay1, 4, sha1) in
  let pay2 = b + 3800 in
  let p2 = occ_init_payload(pay2, 66) in
  let sha2 = b + 3820 in
  let h2 = occ_sha256_hex(b + (h1 + p2), pay2, 4, sha2) in
  let r1 = occ_acquire_sha(b + (h2 & 0), 63, 17, 201, 10, 50, base_ptr) in
  let r2 = occ_commit_verified(b, 63, 17, 201, 20, base_ptr, pay1, 4, sha1) in
  let r3 = occ_acquire_sha(b, 63, 4200, 202, 10, 50, base_ptr) in
  let r4 = occ_commit_verified(b, 63, 4200, 202, 20, base_ptr, pay2, 4, sha2) in
  (r1 != 0 || r2 != 0 || r3 != 0 || r4 != 0) ? 1 :
  (let wb = b + 8192 in
   let len1 = occ_append_wal_line(b, wb, 0, 17, base_ptr, sha1) in
   let len2 = occ_append_wal_line(b, wb, len1, 4200, base_ptr, sha2) in
   occ_wal_write_atomic(b, path_ptr, wb, len2));

effect(mmap, fs_ro)
fn occ_run_wal_replay(b:int, path_ptr:int) -> int =
  let rc = occ_wal_replay_file(b, path_ptr) in
  rc != 0 ? rc :
  (let s17 = occ_get_state(b, 63, 17) in
   let s4200 = occ_get_state(b, 63, 4200) in
   (s17 == 2 && s4200 == 2) ? 0 : 6);

effect(mmap, fs_rw, fs_ro, exit_group)
fn main(x:int) -> int =
  let b = sys_mmap_rw(33554432) in
  b <= 0 ? sys_exit(2) :
  (let argc = cli_argc() in
   argc == 2 ?
     (let a1 = cli_argv_ptr(1) in
      occ_is_selftest(a1) == 1 ? sys_exit(occ_run_selftest(b)) : sys_exit(1)) :
   (argc == 3 ?
     (let a1 = cli_argv_ptr(1) in
      let a2 = cli_argv_ptr(2) in
      occ_is_wal_write(a1) == 1 ? sys_exit(occ_run_wal_write(b, a2)) :
      (occ_is_wal_replay(a1) == 1 ? sys_exit(occ_run_wal_replay(b, a2)) :
      (occ_is_wal_write_segs(a1) == 1 ? sys_exit(occ_run_wal_write_segs_n(b, a2, 3)) :
      (occ_is_wal_replay_segs(a1) == 1 ? sys_exit(occ_run_wal_replay_segs_n(b, a2, 3, 35200)) : sys_exit(1))))) :
   (argc == 4 ?
     (let a1 = cli_argv_ptr(1) in
      let a2 = cli_argv_ptr(2) in
      let n = occ_parse_dec(cli_argv_ptr(3)) in
      occ_is_wal_write_segs_n(a1) == 1 ? sys_exit(occ_run_wal_write_segs_n(b, a2, n)) :
      (occ_is_wal_replay_segs_n(a1) == 1 ? sys_exit(occ_run_wal_replay_segs_n(b, a2, n, 35200)) :
      (occ_is_wal_replay_segs_short(a1) == 1 ? sys_exit(occ_run_wal_replay_segs_n(b, a2, n, 333)) : sys_exit(1)))) :
    sys_exit(1))));
