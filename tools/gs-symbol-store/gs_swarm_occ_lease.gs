import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"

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

/// Reads a little-endian 64-bit unsigned integer from buffer b at offset o.
effect(mmap) fn occ_rd_u64(p:int, o:int) -> int =
  (buf_byte(p, o) | (buf_byte(p, o + 1) << 8) | (buf_byte(p, o + 2) << 16) | (buf_byte(p, o + 3) << 24)) |
  ((buf_byte(p, o + 4) | (buf_byte(p, o + 5) << 8) | (buf_byte(p, o + 6) << 16) | (buf_byte(p, o + 7) << 24)) << 32);

/// Writes a little-endian 64-bit integer v into buffer b at offset o.
effect(mmap) fn occ_wr_u64(p:int, o:int, v:int) -> int =
  let w0 = buf_set_byte(p, o, v & 255) in
  let w1 = buf_set_byte(p, o + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(p, o + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(p, o + 3, (v >> 24) & 255) in
  let w4 = buf_set_byte(p, o + 4, (v >> 32) & 255) in
  let w5 = buf_set_byte(p, o + 5, (v >> 40) & 255) in
  let w6 = buf_set_byte(p, o + 6, (v >> 48) & 255) in
  let w7 = buf_set_byte(p, o + 7, (v >> 56) & 255) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7) & 0;

/// Computes the shard index for a symbol hash or key.
fn occ_shard_id(sym_id:int, shard_mask:int) -> int =
  ((sym_id * 11400714819323198485) >> 56) & shard_mask;

/// Returns the byte offset of a lease slot within its shard table.
fn occ_slot_ptr(b:int, shard:int, idx:int) -> int =
  b + 1048576 + ((shard & 63) << 18) + ((idx & 1023) << 8);

/// Copies one byte during bounded memcpy iteration.
effect(mmap) fn occ_copy_bytes_step(acc:int, i:int, ctx:int) -> int =
  let dst = occ_rd_u64(ctx, 0) in
  let src = occ_rd_u64(ctx, 8) in
  acc + (buf_set_byte(dst, i, buf_byte(src, i)) & 0);

/// Copies n bytes from src buffer to dst buffer.
effect(mmap) fn occ_copy_bytes(b:int, dst:int, src:int, n:int) -> int =
  let ctx = b + 2048 in
  let w0 = occ_wr_u64(ctx, 0, dst) in
  let w1 = occ_wr_u64(ctx, 8, src) in
  let r = iterate(occ_copy_bytes_step, n, 0, ctx + ((w0 + w1) & 0)) in
  r & 0;

/// Compares one byte pair during bounded equality check.
effect(mmap) fn occ_eq_bytes_step(acc:int, i:int, ctx:int) -> int =
  acc == 0 ? 0 :
  (let p1 = occ_rd_u64(ctx, 0) in
   let p2 = occ_rd_u64(ctx, 8) in
   buf_byte(p1, i) == buf_byte(p2, i) ? 1 : 0);

/// Checks byte-for-byte equality of n bytes between a and b.
effect(mmap) fn occ_eq_bytes(b:int, p1:int, p2:int, n:int) -> int =
  let ctx = b + 2048 in
  let w0 = occ_wr_u64(ctx, 0, p1) in
  let w1 = occ_wr_u64(ctx, 8, p2) in
  iterate(occ_eq_bytes_step, n, 1, ctx + ((w0 + w1) & 0));

/// Writes one fill byte during bounded memset iteration.
effect(mmap) fn occ_fill_byte_step(acc:int, i:int, ctx:int) -> int =
  let dst = occ_rd_u64(ctx, 0) in
  let bv = occ_rd_u64(ctx, 8) in
  acc + (buf_set_byte(dst, i, bv & 255) & 0);

/// Fills n bytes of dst buffer with byte value v.
effect(mmap) fn occ_fill_byte(b:int, dst:int, bv:int, n:int) -> int =
  let ctx = b + 2048 in
  let w0 = occ_wr_u64(ctx, 0, dst) in
  let w1 = occ_wr_u64(ctx, 8, bv) in
  let r = iterate(occ_fill_byte_step, n, 0, ctx + ((w0 + w1) & 0)) in
  r & 0;

/// Returns 1 if ASCII byte c is a lowercase/uppercase hex digit.
fn occ_is_hex(ch:int) -> int =
  ((ch >= 48 && ch <= 57) || (ch >= 97 && ch <= 102)) ? 1 : 0;

/// Validates one character of a 64-char hex SHA-256 digest.
effect(mmap) fn occ_valid_hex64_step(acc:int, i:int, p:int) -> int =
  acc == 0 ? 0 : occ_is_hex(buf_byte(p, i));

/// Checks whether buf holds 64 valid hex characters.
effect(mmap) fn occ_valid_hex64(p:int) -> int =
  iterate(occ_valid_hex64_step, 64, 1, p);

/// Formats a 32-byte digest as a 64-char lowercase hex string.
effect(mmap) fn occ_sha256_hex(b:int, src:int, n:int, out64:int) -> int =
  let c = b in
  let i0 = s256_init(c) in
  let u0 = s256_update(c + (i0 & 0), src, n) in
  let f0 = s256_final_hex(c + (u0 & 0)) in
  occ_copy_bytes(b + (f0 & 0), out64, c + 240, 64);

/// Probes one slot in the shard table for matching key or empty slot.
effect(mmap) fn occ_probe_step(st:int, step:int, ctx:int) -> int =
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

/// Locates the slot index for a key hash in shard s, or -1.
effect(mmap) fn occ_find_slot(b:int, shard:int, sym_id:int) -> int =
  let ctx = b + 2096 in
  let w0 = occ_wr_u64(ctx, 0, b) in
  let w1 = occ_wr_u64(ctx, 8, shard) in
  let w2 = occ_wr_u64(ctx, 16, sym_id) in
  let res = iterate(occ_probe_step, 1024, 1024, ctx + ((w0 + w1 + w2) & 0)) in
  ((res >> 16) & 1) == 1 ? (res & 1023) : 1024;

/// Allocates and increments the monotonic OCC sequence number.
effect(mmap) fn occ_next_seq(b:int, shard:int) -> int =
  let off = 1024 + ((shard & 63) << 3) in
  let cur = occ_rd_u64(b, off) in
  let nxt = cur + 1 in
  let w0 = occ_wr_u64(b, off, nxt) in
  nxt + (w0 & 0);

/// Reads the current sequence number for shard s.
effect(mmap) fn occ_shard_seq(b:int, shard:int) -> int =
  occ_rd_u64(b, 1024 + ((shard & 63) << 3));

/// Adds 1 if shard s has any active leases or commits.
effect(mmap) fn occ_count_active_shards_step(acc:int, sh:int, b:int) -> int =
  acc + (occ_shard_seq(b, sh) > 0 ? 1 : 0);

/// Acquires an optimistic lease for a key with expected SHA-256 digest.
effect(mmap) fn occ_acquire_sha(b:int, shard_mask:int, sym_id:int, owner_id:int, now_tick:int, ttl:int, base_sha_ptr:int) -> int =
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

/// Releases an active lease matching owner token and epoch.
effect(mmap) fn occ_release(b:int, shard_mask:int, sym_id:int, owner_id:int) -> int =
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

/// Commits a lease mutation after verifying expected epoch and digest.
effect(mmap) fn occ_commit_verified(b:int, shard_mask:int, sym_id:int, owner_id:int, now_tick:int, obs_base_ptr:int, payload_ptr:int, payload_len:int, claimed_sha_ptr:int) -> int =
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

/// Returns the lifecycle state of a lease slot.
effect(mmap) fn occ_get_state(b:int, shard_mask:int, sym_id:int) -> int =
  let sh = occ_shard_id(sym_id, shard_mask) in
  let idx = occ_find_slot(b, sh, sym_id) in
  idx >= 1024 ? 0 : occ_rd_u64(occ_slot_ptr(b, sh, idx), 32);

/// Returns the mmap base pointer for OCC lease table state.
effect(mmap) fn occ_get_base_ptr(b:int, shard_mask:int, sym_id:int) -> int =
  let sh = occ_shard_id(sym_id, shard_mask) in
  let idx = occ_find_slot(b, sh, sym_id) in
  idx >= 1024 ? 0 : (occ_slot_ptr(b, sh, idx) + 64);

// Insert 6,400 distinct symbols across all 64 shards (mask = 63)
/// Initializes one slot inside a shard table.
effect(mmap) fn occ_shard_fill_step(acc:int, i:int, b:int) -> int =
  let sym = 1001 + i in
  let base_ptr = b + 3472 in
  let rc = occ_acquire_sha(b, 63, sym, 1000 + (i & 63), 10, 100, base_ptr) in
  acc + (rc == 0 ? 1 : 0);

/// Advances one byte while measuring a NUL-terminated string.
effect(mmap) fn occ_cstr_len_step(st:int, i:int, p:int) -> int =
  ((st >> 16) & 1) == 1 ? st :
  (buf_byte(p, i) == 0 ? (i | (1 << 16)) : (i + 1));

/// Returns the byte length of NUL-terminated string s.
effect(mmap) fn occ_cstr_len(p:int) -> int =
  iterate(occ_cstr_len_step, 1024, 0, p) & 65535;

/// Accumulates one decimal digit while parsing an integer.
effect(mmap) fn occ_parse_dec_step(acc:int, i:int, p:int) -> int =
  let ch = buf_byte(p, i) in
  (ch < 48 || ch > 57) ? acc : (acc * 10 + (ch - 48));

/// Parses an unsigned decimal integer from a byte buffer.
effect(mmap) fn occ_parse_dec(p:int) -> int =
  let len = occ_cstr_len(p) in
  len <= 0 ? (0 - 1) : iterate(occ_parse_dec_step, len, 0, p);

/// Checks whether argv[1] equals --selftest.
effect(mmap) fn occ_is_selftest(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 115 &&
   buf_byte(p, 3) == 101 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 102 &&
   buf_byte(p, 6) == 45 && buf_byte(p, 7) == 116 && buf_byte(p, 8) == 101 &&
   buf_byte(p, 9) == 115 && buf_byte(p, 10) == 116 && buf_byte(p, 11) == 0) ? 1 : 0;

/// Checks whether argv[1] equals --wal-write.
effect(mmap) fn occ_is_wal_write(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 119 &&
   buf_byte(p, 3) == 97 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 45 &&
   buf_byte(p, 6) == 119 && buf_byte(p, 7) == 114 && buf_byte(p, 8) == 105 &&
   buf_byte(p, 9) == 116 && buf_byte(p, 10) == 101 && buf_byte(p, 11) == 0) ? 1 : 0;

/// Checks whether argv[1] equals --wal-replay.
effect(mmap) fn occ_is_wal_replay(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 119 &&
   buf_byte(p, 3) == 97 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 45 &&
   buf_byte(p, 6) == 114 && buf_byte(p, 7) == 101 && buf_byte(p, 8) == 112 &&
   buf_byte(p, 9) == 108 && buf_byte(p, 10) == 97 && buf_byte(p, 11) == 121 &&
   buf_byte(p, 12) == 0) ? 1 : 0;

/// Checks whether argv[1] equals --wal-write-segs.
effect(mmap) fn occ_is_wal_write_segs(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 119 &&
   buf_byte(p, 3) == 97 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 45 &&
   buf_byte(p, 6) == 119 && buf_byte(p, 7) == 114 && buf_byte(p, 8) == 105 &&
   buf_byte(p, 9) == 116 && buf_byte(p, 10) == 101 && buf_byte(p, 11) == 45 &&
   buf_byte(p, 12) == 115 && buf_byte(p, 13) == 101 && buf_byte(p, 14) == 103 &&
   buf_byte(p, 15) == 115 && buf_byte(p, 16) == 0) ? 1 : 0;

/// Checks whether argv[1] equals --wal-replay-segs.
effect(mmap) fn occ_is_wal_replay_segs(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 119 &&
   buf_byte(p, 3) == 97 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 45 &&
   buf_byte(p, 6) == 114 && buf_byte(p, 7) == 101 && buf_byte(p, 8) == 112 &&
   buf_byte(p, 9) == 108 && buf_byte(p, 10) == 97 && buf_byte(p, 11) == 121 &&
   buf_byte(p, 12) == 45 && buf_byte(p, 13) == 115 && buf_byte(p, 14) == 101 &&
   buf_byte(p, 15) == 103 && buf_byte(p, 16) == 115 && buf_byte(p, 17) == 0) ? 1 : 0;

/// Checks whether argv[1] equals --wal-write-segs-n.
effect(mmap) fn occ_is_wal_write_segs_n(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 119 &&
   buf_byte(p, 3) == 97 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 45 &&
   buf_byte(p, 6) == 119 && buf_byte(p, 7) == 114 && buf_byte(p, 8) == 105 &&
   buf_byte(p, 9) == 116 && buf_byte(p, 10) == 101 && buf_byte(p, 11) == 45 &&
   buf_byte(p, 12) == 115 && buf_byte(p, 13) == 101 && buf_byte(p, 14) == 103 &&
   buf_byte(p, 15) == 115 && buf_byte(p, 16) == 45 && buf_byte(p, 17) == 110 &&
   buf_byte(p, 18) == 0) ? 1 : 0;

/// Checks whether argv[1] equals --wal-replay-segs-n.
effect(mmap) fn occ_is_wal_replay_segs_n(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 119 &&
   buf_byte(p, 3) == 97 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 45 &&
   buf_byte(p, 6) == 114 && buf_byte(p, 7) == 101 && buf_byte(p, 8) == 112 &&
   buf_byte(p, 9) == 108 && buf_byte(p, 10) == 97 && buf_byte(p, 11) == 121 &&
   buf_byte(p, 12) == 45 && buf_byte(p, 13) == 115 && buf_byte(p, 14) == 101 &&
   buf_byte(p, 15) == 103 && buf_byte(p, 16) == 115 && buf_byte(p, 17) == 45 &&
   buf_byte(p, 18) == 110 && buf_byte(p, 19) == 0) ? 1 : 0;

/// Checks whether argv[1] matches the short segmented replay flag.
effect(mmap) fn occ_is_wal_replay_segs_short(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 119 &&
   buf_byte(p, 3) == 97 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 45 &&
   buf_byte(p, 6) == 114 && buf_byte(p, 7) == 101 && buf_byte(p, 8) == 112 &&
   buf_byte(p, 9) == 108 && buf_byte(p, 10) == 97 && buf_byte(p, 11) == 121 &&
   buf_byte(p, 12) == 45 && buf_byte(p, 13) == 115 && buf_byte(p, 14) == 101 &&
   buf_byte(p, 15) == 103 && buf_byte(p, 16) == 115 && buf_byte(p, 17) == 45 &&
   buf_byte(p, 18) == 115 && buf_byte(p, 19) == 104 && buf_byte(p, 20) == 111 &&
   buf_byte(p, 21) == 114 && buf_byte(p, 22) == 116 && buf_byte(p, 23) == 0) ? 1 : 0;

/// Converts a 4-bit nibble (0..15) to lowercase hex ASCII.
fn occ_hex_nib(v:int) -> int =
  let x = v & 15 in
  x < 10 ? (48 + x) : (87 + x);

/// Appends one byte to an output buffer at offset pos.
effect(mmap) fn occ_put_byte(buf:int, pos:int, ch:int) -> int =
  let z = buf_set_byte(buf, pos, ch) in
  pos + 1 + (z & 0);

/// Encodes a 64-bit integer as 16 lowercase hex digits into buf.
effect(mmap) fn occ_put_u64(buf:int, pos:int, w:int, n:int) -> int =
  let p0 = occ_put_byte(buf, pos, w & 255) in
  let p1 = n > 1 ? occ_put_byte(buf, p0, (w >> 8) & 255) : p0 in
  let p2 = n > 2 ? occ_put_byte(buf, p1, (w >> 16) & 255) : p1 in
  let p3 = n > 3 ? occ_put_byte(buf, p2, (w >> 24) & 255) : p2 in
  let p4 = n > 4 ? occ_put_byte(buf, p3, (w >> 32) & 255) : p3 in
  let p5 = n > 5 ? occ_put_byte(buf, p4, (w >> 40) & 255) : p4 in
  let p6 = n > 6 ? occ_put_byte(buf, p5, (w >> 48) & 255) : p5 in
  n > 7 ? occ_put_byte(buf, p6, (w >> 56) & 255) : p6;

/// Encodes a 32-bit/8-hex-digit value into buf.
effect(mmap) fn occ_put_hex8(buf:int, pos:int, v:int) -> int =
  let p0 = occ_put_byte(buf, pos, occ_hex_nib(v >> 28)) in
  let p1 = occ_put_byte(buf, p0, occ_hex_nib(v >> 24)) in
  let p2 = occ_put_byte(buf, p1, occ_hex_nib(v >> 20)) in
  let p3 = occ_put_byte(buf, p2, occ_hex_nib(v >> 16)) in
  let p4 = occ_put_byte(buf, p3, occ_hex_nib(v >> 12)) in
  let p5 = occ_put_byte(buf, p4, occ_hex_nib(v >> 8)) in
  let p6 = occ_put_byte(buf, p5, occ_hex_nib(v >> 4)) in
  occ_put_byte(buf, p6, occ_hex_nib(v));

/// Formats and appends one OCC WAL record line to the staging buffer.
effect(mmap) fn occ_append_wal_line(b:int, buf:int, pos:int, sym_id:int, base64:int, sha64:int) -> int =
  let p17_u0 = occ_put_u64(buf, pos, 8247280737127965307, 8) in
  let p17_u1 = occ_put_u64(buf, p17_u0, 2480772505152546165, 8) in
  let p17 = occ_put_u64(buf, p17_u1, 8762, 2) in
  let p18 = occ_put_hex8(buf, p17, sym_id) in
  let p28_u0 = occ_put_u64(buf, p18, 2478514032032754722, 8) in
  let p28 = occ_put_u64(buf, p28_u0, 8762, 2) in
  let c0 = occ_copy_bytes(b, buf + p28, base64, 64) in
  let p29 = p28 + 64 + (c0 & 0) in
  let p38_u0 = occ_put_u64(buf, p29, 4189017704644095010, 8) in
  let p38 = occ_put_u64(buf, p38_u0, 34, 1) in
  let c1 = occ_copy_bytes(b, buf + p38, sha64, 64) in
  let p39 = p38 + 64 + (c1 & 0) in
  let p40 = occ_put_byte(buf, p39, 34) in
  let p41 = occ_put_byte(buf, p40, 125) in
  occ_put_byte(buf, p41, 10);

/// Writes a WAL buffer atomically via temp file, fsync, and rename.
effect(mmap, fs_rw, fs_ro) fn occ_wal_write_atomic(b:int, path_ptr:int, wal_buf:int, wal_len:int) -> int =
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

/// Formats the file path for numbered WAL segment seg.
effect(mmap) fn occ_fmt_seg_path(b:int, dir_ptr:int, seg_idx:int, out_ptr:int) -> int =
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
  let p14 = occ_put_u64(out_ptr, p8, 119221572037166, 6) in
  occ_put_byte(out_ptr, p14, 0);

/// Decodes one ASCII hex digit into 0..15, or -1 on invalid input.
fn occ_parse_hex_nib(ch:int) -> int =
  (ch >= 48 && ch <= 57) ? (ch - 48) :
  ((ch >= 97 && ch <= 102) ? (ch - 87) : (0 - 1));

/// Accumulates one nibble while parsing an 8-digit hex integer.
effect(mmap) fn occ_parse_hex8_step(acc:int, i:int, p:int) -> int =
  acc < 0 ? acc :
  (let v = occ_parse_hex_nib(buf_byte(p, i)) in
   v < 0 ? (0 - 1) : ((acc << 4) | v));

/// Parses an 8-digit lowercase hex integer from buf.
effect(mmap) fn occ_parse_hex8(p:int) -> int =
  iterate(occ_parse_hex8_step, 8, 0, p);

/// Validates the field framing and syntax of a WAL record line.
effect(mmap) fn occ_line_syntax_ok(lp:int) -> int =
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

/// Applies a validated WAL data record to the in-memory shard table.
effect(mmap) fn occ_apply_data_line(b:int, lp:int, sym:int) -> int =
  let is_bump = (sym & 2147483648) != 0 ? 1 : 0 in
  let rsym = is_bump == 1 ? (sym & 2147483647) : sym in
  rsym <= 0 ? 6 :
  (let sh = occ_shard_id(rsym, 63) in
   let idx = occ_find_slot(b, sh, rsym) in
   idx >= 1024 ? 5 :
   (let sp = occ_slot_ptr(b, sh, idx) in
    let seq = occ_next_seq(b, sh) in
    let ep = is_bump == 1 ? occ_parse_hex8(lp + 36) : 0 in
    let deps = is_bump == 1 ? occ_parse_hex8(lp + 44) : 0 in
    (is_bump == 1 && (ep < 0 || deps < 0)) ? 6 :
    (let e0 = occ_wr_u64(sp, 0, rsym) in
     let e1 = occ_wr_u64(sp, 8, 0) in
     let e2 = occ_wr_u64(sp, 16, 0) in
     let e3 = occ_wr_u64(sp, 24, seq) in
     let e4 = occ_wr_u64(sp, 32, 2) in
     let et = occ_wr_u64(sp, 40, is_bump == 1 ? 2 : 1) in
     let ee = is_bump == 1 ? occ_wr_u64(sp, 48, ep) : 0 in
     let ed = is_bump == 1 ? occ_wr_u64(sp, 56, deps) : 0 in
     let e5 = occ_copy_bytes(b, sp + 64, lp + 109, 64) in
     let e6 = occ_copy_bytes(b, sp + 128, lp + 109, 64) in
     let e7 = occ_copy_bytes(b, b + 230000 + ((sh & 63) * 64), lp + 109, 64) in
     let edirty = occ_wr_u64(b, 240464, occ_rd_u64(b, 240464) | (1 << (sh & 63))) in
     (e0 + e1 + e2 + e3 + e4 + et + ee + ed + e5 + e6 + e7 + edirty) & 0)));

/// Validates syntax and applies a single WAL line fail-closed.
effect(mmap) fn occ_validate_and_apply_line(b:int, lp:int) -> int =
  occ_line_syntax_ok(lp) == 0 ? 6 :
  (let sym = occ_parse_hex8(lp + 18) in
   sym <= 0 ? 6 : occ_apply_data_line(b, lp, sym));

/// Processes one line during WAL file replay.
effect(mmap) fn occ_replay_step(st:int, line_i:int, ctx:int) -> int =
  st != 0 ? st :
  (let b = occ_rd_u64(ctx, 0) in
   let buf = occ_rd_u64(ctx, 8) in
   let lines = occ_rd_u64(ctx, 16) in
   line_i >= lines ? 0 : occ_validate_and_apply_line(b, buf + (line_i * 176)));

/// Replays all records from a single WAL file into shard state.
effect(mmap, fs_ro) fn occ_wal_replay_file(b:int, path_ptr:int) -> int =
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

/// Applies one WAL record line inside a segment chunk.
effect(mmap) fn occ_seg_line_step(st:int, li:int, ctx:int) -> int =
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

/// Reads and replays one chunk of a WAL segment file.
effect(mmap, fs_ro) fn occ_seg_chunk_step(acc:int, chunk_i:int, ctx:int) -> int =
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

/// Replays an entire numbered WAL segment file.
effect(mmap, fs_ro) fn occ_replay_one_seg(b:int, dir_ptr:int, seg_idx:int, read_size:int) -> int =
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

/// Replays one segment index in a contiguous segment range.
effect(mmap, fs_ro) fn occ_replay_segs_step(st:int, seg_i:int, ctx:int) -> int =
  st != 0 ? st :
  (let b = occ_rd_u64(ctx, 0) in
   let dir_ptr = occ_rd_u64(ctx, 8) in
   let rsz = occ_rd_u64(ctx, 16) in
   occ_replay_one_seg(b, dir_ptr, seg_i, rsz));

/// Executes the --wal-replay-segs-n command across N segments.
effect(mmap, fs_ro) fn occ_run_wal_replay_segs_n(b:int, dir_ptr:int, seg_count:int, read_size:int) -> int =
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

/// Populates deterministic test payload bytes for WAL generation.
effect(mmap) fn occ_init_payload(p:int, seed:int) -> int =
  let w0 = buf_set_byte(p, 0, 103) in
  let w1 = buf_set_byte(p, 1, 115) in
  let w2 = buf_set_byte(p, 2, 45) in
  let w3 = buf_set_byte(p, 3, seed & 255) in
  (w0 + w1 + w2 + w3) & 0;

/// Appends one synthetic WAL record for a segment write test.
effect(mmap) fn occ_gen_seg_rec_step(pos:int, i:int, ctx:int) -> int =
  let b = occ_rd_u64(ctx, 0) in
  let seg_idx = occ_rd_u64(ctx, 8) in
  let wb = occ_rd_u64(ctx, 16) in
  let base_ptr = b + 3472 in
  let sha_ptr = b + 3536 in
  let sym = seg_idx * 800 + i + 1 in
  occ_append_wal_line(b, wb, pos, sym, base_ptr, sha_ptr);

/// Writes a single numbered WAL segment file atomically.
effect(mmap, fs_rw, fs_ro) fn occ_write_one_seg(b:int, dir_ptr:int, seg_idx:int) -> int =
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

/// Writes one segment in a multi-segment WAL generation loop.
effect(mmap, fs_rw, fs_ro) fn occ_write_segs_step(st:int, seg_i:int, ctx:int) -> int =
  st != 0 ? st : occ_write_one_seg(occ_rd_u64(ctx, 0), occ_rd_u64(ctx, 8), seg_i);

/// Executes the --wal-write-segs-n command creating N WAL segments.
effect(mmap, fs_rw, fs_ro) fn occ_run_wal_write_segs_n(b:int, dir_ptr:int, seg_count:int) -> int =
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

/// Runs the core OCC lease acquire/commit/release selftest.
effect(mmap) fn occ_run_selftest(b:int) -> int =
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

/// Executes the --wal-write command writing a single WAL file.
effect(mmap, fs_rw, fs_ro) fn occ_run_wal_write(b:int, path_ptr:int) -> int =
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

/// Executes the --wal-replay command replaying a single WAL file.
effect(mmap, fs_ro) fn occ_run_wal_replay(b:int, path_ptr:int) -> int =
  let rc = occ_wal_replay_file(b, path_ptr) in
  rc != 0 ? rc :
  (let s17 = occ_get_state(b, 63, 17) in
   let s4200 = occ_get_state(b, 63, 4200) in
   (s17 == 2 && s4200 == 2) ? 0 : 6);


// ---- v5: getdents64 segment auto-discovery & O(1) TREE_HEAD snapshot ----
// Memory map extensions (all inside existing 32 MiB mmap):
//   b + 212992..229375 : getdents64 buffer (16 KiB)
//   b + 229376..229631 : seg presence bitmap (256 B)
//   b + 229632..229695 : dirent scan ctx (64 B)
//   b + 229696..229703 : discovered seg_count scalar
//   b + 230000..234095 : 64 shard head SHA-256 hex digests (64 * 64 B)
//   b + 234096..238999 : TREE_HEAD canonical staging buffer (64 * 74 = 4736 B)
//   b + 240000..240255 : stdout JSON envelope buffer (256 B)

/// Checks whether argv[1] equals --wal-replay-auto.
effect(mmap) fn occ_is_wal_replay_auto(p:int) -> int =
  // "--wal-replay-auto" (17 bytes + NUL)
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 119 &&
   buf_byte(p, 3) == 97 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 45 &&
   buf_byte(p, 6) == 114 && buf_byte(p, 7) == 101 && buf_byte(p, 8) == 112 &&
   buf_byte(p, 9) == 108 && buf_byte(p, 10) == 97 && buf_byte(p, 11) == 121 &&
   buf_byte(p, 12) == 45 && buf_byte(p, 13) == 97 && buf_byte(p, 14) == 117 &&
   buf_byte(p, 15) == 116 && buf_byte(p, 16) == 111 && buf_byte(p, 17) == 0) ? 1 : 0;

/// Checks whether argv[1] equals --tree-head.
effect(mmap) fn occ_is_tree_head(p:int) -> int =
  // "--tree-head" (11 bytes + NUL)
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 116 &&
   buf_byte(p, 3) == 114 && buf_byte(p, 4) == 101 && buf_byte(p, 5) == 101 &&
   buf_byte(p, 6) == 45 && buf_byte(p, 7) == 104 && buf_byte(p, 8) == 101 &&
   buf_byte(p, 9) == 97 && buf_byte(p, 10) == 100 && buf_byte(p, 11) == 0) ? 1 : 0;

/// Initializes per-shard head hash slots to zero.
effect(mmap) fn occ_init_shard_heads(b:int) -> int =
  let f0 = occ_fill_byte(b, b + 230000, 48, 4096) in
  occ_wr_u64(b, 240464, 0) + (f0 & 0);

/// Returns 1 if ASCII byte c is a decimal digit ('0'..'9').
effect(mmap) fn occ_is_digit(ch:int) -> int =
  (ch >= 48 && ch <= 57) ? 1 : 0;

// Returns:
//   -1 : non-seg_* filename (ignore)
//   -2 : malformed seg_* filename or index >= 256 (reject rc=9)
//   >=0: valid seg_XXXX.jsonl index (0..255)
/// Parses a numeric segment index from a WAL segment filename.
effect(mmap) fn occ_parse_seg_name(p:int) -> int =
  (buf_byte(p, 0) == 115 && buf_byte(p, 1) == 101 &&
   buf_byte(p, 2) == 103 && buf_byte(p, 3) == 95) ?
    ((occ_is_digit(buf_byte(p, 4)) == 1 &&
      occ_is_digit(buf_byte(p, 5)) == 1 &&
      occ_is_digit(buf_byte(p, 6)) == 1 &&
      occ_is_digit(buf_byte(p, 7)) == 1 &&
      buf_byte(p, 8) == 46 && buf_byte(p, 9) == 106 &&
      buf_byte(p, 10) == 115 && buf_byte(p, 11) == 111 &&
      buf_byte(p, 12) == 110 && buf_byte(p, 13) == 108 &&
      buf_byte(p, 14) == 0) ?
        (let idx = (buf_byte(p, 4) - 48) * 1000 +
                   (buf_byte(p, 5) - 48) * 100 +
                   (buf_byte(p, 6) - 48) * 10 +
                   (buf_byte(p, 7) - 48) in
         idx < 256 ? idx : (0 - 2)) :
        (0 - 2)) :
    (0 - 1);

/// Inspects one linux_dirent64 entry while scanning WAL segments.
effect(mmap) fn occ_dents_parse_step(st:int, _i:int, ctx:int) -> int =
  let done = occ_rd_u64(ctx, 48) in
  done != 0 ? st :
  (let dlen = occ_rd_u64(ctx, 16) in
   let doff = occ_rd_u64(ctx, 24) in
   doff >= dlen ? st :
   (let b = occ_rd_u64(ctx, 0) in
    let dbuf = b + 212992 in
    let reclen = buf_byte(dbuf, doff + 16) | (buf_byte(dbuf, doff + 17) << 8) in
    reclen <= 0 ?
      (let w0 = occ_wr_u64(ctx, 48, 2) in
       let w1 = occ_wr_u64(ctx, 56, 6) in
       (w0 + w1) & 0) :
      (let name_ptr = dbuf + doff + 19 in
       let sidx = occ_parse_seg_name(name_ptr) in
       let next_off = occ_wr_u64(ctx, 24, doff + reclen) in
       sidx == (0 - 2) ?
         (let w0 = occ_wr_u64(ctx, 48, 2) in
          let w1 = occ_wr_u64(ctx, 56, 9) in
          (next_off + w0 + w1) & 0) :
       (sidx >= 0 ?
         (let bmap = b + 229376 in
          let prev = buf_byte(bmap, sidx) in
          let m0 = buf_set_byte(bmap, sidx, 1) in
          let cnt = occ_rd_u64(ctx, 32) in
          let wcnt = prev == 0 ? occ_wr_u64(ctx, 32, cnt + 1) : 0 in
          let mx = occ_rd_u64(ctx, 40) in
          let wmx = (mx == (0 - 1) || sidx > mx) ? occ_wr_u64(ctx, 40, sidx) : 0 in
          (next_off + m0 + wcnt + wmx) & 0) :
         (next_off & 0)))));

/// Reads one getdents64 batch during automatic segment discovery.
effect(mmap, fs_ro) fn occ_dents_read_loop_step(st:int, _i:int, ctx:int) -> int =
  let done = occ_rd_u64(ctx, 48) in
  done != 0 ? st :
  (let b = occ_rd_u64(ctx, 0) in
   let fd = occ_rd_u64(ctx, 8) in
   let dbuf = b + 212992 in
   let n = sys_getdents64(fd, dbuf, 16384) in
   n < 0 ?
     (let w0 = occ_wr_u64(ctx, 48, 2) in
      let w1 = occ_wr_u64(ctx, 56, 6) in
      (w0 + w1) & 0) :
   (n == 0 ?
     occ_wr_u64(ctx, 48, 1) :
     (let w0 = occ_wr_u64(ctx, 16, n) in
      let w1 = occ_wr_u64(ctx, 24, 0) in
      iterate(occ_dents_parse_step, 1024, 0, ctx + ((w0 + w1) & 0)))));

/// Verifies segment numbering has no gaps or duplicates.
effect(mmap) fn occ_check_contig_step(ok:int, i:int, bmap:int) -> int =
  ok == 0 ? 0 : (buf_byte(bmap, i) == 1 ? 1 : 0);

// Returns discovered seg_count (>0) on success, or negated error code (<0) on failure.
/// Discovers and validates contiguous WAL segment files in dir.
effect(mmap, fs_ro) fn occ_discover_segs(b:int, dir_ptr:int) -> int =
  let fd = sys_openat(0 - 100, dir_ptr, 589824, 0) in
  fd < 0 ? (0 - 6) :
  (let zmap = occ_fill_byte(b, b + 229376, 0, 256) in
   let ctx = b + 229632 in
   let w0 = occ_wr_u64(ctx, 0, b) in
   let w1 = occ_wr_u64(ctx, 8, fd) in
   let w2 = occ_wr_u64(ctx, 16, 0) in
   let w3 = occ_wr_u64(ctx, 24, 0) in
   let w4 = occ_wr_u64(ctx, 32, 0) in
   let w5 = occ_wr_u64(ctx, 40, 0 - 1) in
   let w6 = occ_wr_u64(ctx, 48, 0) in
   let w7 = occ_wr_u64(ctx, 56, 0) in
   let r0 = iterate(occ_dents_read_loop_step, 256, 0, ctx + ((zmap + w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7) & 0)) in
   let cl = sys_close(fd) in
   let done = occ_rd_u64(ctx + (r0 & 0), 48) in
   let ec = occ_rd_u64(ctx, 56) in
   let cnt = occ_rd_u64(ctx, 32) in
   let mx = occ_rd_u64(ctx, 40) in
   cl < 0 ? (0 - 6) :
   (done == 2 ? (0 - (ec != 0 ? ec : 6)) :
   (cnt <= 0 ? (0 - 7) :
   (mx != (cnt - 1) ? (0 - 7) :
   (iterate(occ_check_contig_step, cnt, 1, b + 229376) == 1 ? cnt : (0 - 7))))));

/// Executes --wal-replay-auto discovering and replaying all segments.
effect(mmap, fs_ro) fn occ_run_wal_replay_auto(b:int, dir_ptr:int) -> int =
  let ih = occ_init_shard_heads(b) in
  let cnt = occ_discover_segs(b + (ih & 0), dir_ptr) in
  cnt < 0 ? (0 - cnt) :
  (let ws = occ_wr_u64(b, 229696, cnt) in
   occ_run_wal_replay_segs_n(b + (ws & 0), dir_ptr, cnt, 35200));

/// Mixes one shard head into the aggregate tree head digest.
effect(mmap) fn occ_pack_shard_head_step(pos:int, sh:int, b:int) -> int =
  let dst = b + 234096 in
  let d0 = 48 + ((sh / 10) % 10) in
  let d1 = 48 + (sh % 10) in
  let p5 = occ_put_u64(dst, pos, 49909438965875, 6) in
  let p6 = occ_put_byte(dst, p5, d0) in
  let p7 = occ_put_byte(dst, p6, d1) in
  let p8 = occ_put_byte(dst, p7, 58) in
  let c0 = occ_copy_bytes(b, dst + p8, b + 230000 + (sh * 64), 64) in
  occ_put_byte(dst, p8 + 64 + (c0 & 0), 10);

/// Formats a non-negative integer as decimal ASCII into buf.
effect(mmap) fn occ_put_dec(dst:int, pos:int, n:int) -> int =
  n >= 100 ?
    (let p0 = occ_put_byte(dst, pos, 48 + ((n / 100) % 10)) in
     let p1 = occ_put_byte(dst, p0, 48 + ((n / 10) % 10)) in
     occ_put_byte(dst, p1, 48 + (n % 10))) :
  (n >= 10 ?
    (let p0 = occ_put_byte(dst, pos, 48 + ((n / 10) % 10)) in
     occ_put_byte(dst, p0, 48 + (n % 10))) :
    occ_put_byte(dst, pos, 48 + (n % 10)));

/// Writes the computed aggregate tree head digest to stdout.
effect(mmap, fs_rw) fn occ_emit_tree_head(b:int, seg_count:int) -> int =
  let stage_len = iterate(occ_pack_shard_head_step, 64, 0, b) in
  let ctx = b + 2320 in
  let i0 = s256_init(ctx) in
  let u0 = s256_update(ctx + (i0 & 0), b + 234096, stage_len) in
  let f0 = s256_final_hex(ctx + (u0 & 0)) in
  let o = b + 240000 in
  // {"ok":true,"cmd":"tree-head","shards":64,"segs":
  let p47_u0 = occ_put_u64(o, 0, 8247280737127965307, 8) in
  let p47_u1 = occ_put_u64(o, p47_u0, 2478225967503140213, 8) in
  let p47_u2 = occ_put_u64(o, p47_u1, 7506767640282800698, 8) in
  let p47_u3 = occ_put_u64(o, p47_u2, 7526396975217140069, 8) in
  let p47_u4 = occ_put_u64(o, p47_u3, 3762258458353889889, 8) in
  let p47 = occ_put_u64(o, p47_u4, 4189037491328852524, 8) in
  let p48 = occ_put_dec(o, p47, seg_count) in
  // ,"tree_head":"
  let p62_u0 = occ_put_u64(o, p48, 7520841389118333484, 8) in
  let p62 = occ_put_u64(o, p62_u0, 37633080451429, 6) in
  let c0 = occ_copy_bytes(b + (f0 & 0), o + p62, ctx + 240, 64) in
  let p63 = p62 + 64 + (c0 & 0) in
  let p64 = occ_put_byte(o, p63, 34) in
  let p65 = occ_put_byte(o, p64, 125) in
  let p66 = occ_put_byte(o, p65, 10) in
  let nw = sys_write(1, o, p66) in
  nw == p66 ? 0 : 6;

/// Executes --tree-head printing the current OCC tree head.
effect(mmap, fs_rw, fs_ro) fn occ_run_tree_head(b:int, dir_ptr:int) -> int =
  let rc = occ_run_wal_replay_auto(b, dir_ptr) in
  rc != 0 ? rc : occ_emit_tree_head(b, occ_rd_u64(b, 229696));


// ---- v6: 2-tier ownership (Tier 1 TTL-lease 60-120s + Tier 2 contract-bump fast-lane) ----
// Slot metadata extensions (using existing unused bytes 40..63 in 256 B slot):
//   slot + 40 : tier (1=fn body OCC+TTL, 2=public contract record/enum/effect/law)
//   slot + 48 : contract_epoch (u64, monotonic on Tier 2 contract-bump)
//   slot + 56 : blast_deps_count (u64, dependent count for gs_sym_impact revalidation)
// Extra scratch:
//   b + 240256..240271 : struct timespec for sys_clock_gettime(CLOCK_MONOTONIC=1)
// Return code 10 = STALE_CONTRACT_EPOCH_REJECT

/// Checks whether argv[1] equals --contract-selftest.
effect(mmap) fn occ_is_contract_selftest(p:int) -> int =
  // "--contract-selftest" (19 bytes + NUL)
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 99 &&
   buf_byte(p, 3) == 111 && buf_byte(p, 4) == 110 && buf_byte(p, 5) == 116 &&
   buf_byte(p, 6) == 114 && buf_byte(p, 7) == 97 && buf_byte(p, 8) == 99 &&
   buf_byte(p, 9) == 116 && buf_byte(p, 10) == 45 && buf_byte(p, 11) == 115 &&
   buf_byte(p, 12) == 101 && buf_byte(p, 13) == 108 && buf_byte(p, 14) == 102 &&
   buf_byte(p, 15) == 116 && buf_byte(p, 16) == 101 && buf_byte(p, 17) == 115 &&
   buf_byte(p, 18) == 116 && buf_byte(p, 19) == 0) ? 1 : 0;

/// Checks whether argv[1] equals --contract-write.
effect(mmap) fn occ_is_contract_write(p:int) -> int =
  // "--contract-write" (16 bytes + NUL)
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 99 &&
   buf_byte(p, 3) == 111 && buf_byte(p, 4) == 110 && buf_byte(p, 5) == 116 &&
   buf_byte(p, 6) == 114 && buf_byte(p, 7) == 97 && buf_byte(p, 8) == 99 &&
   buf_byte(p, 9) == 116 && buf_byte(p, 10) == 45 && buf_byte(p, 11) == 119 &&
   buf_byte(p, 12) == 114 && buf_byte(p, 13) == 105 && buf_byte(p, 14) == 116 &&
   buf_byte(p, 15) == 101 && buf_byte(p, 16) == 0) ? 1 : 0;

/// Checks whether argv[1] equals --contract-replay.
effect(mmap) fn occ_is_contract_replay(p:int) -> int =
  // "--contract-replay" (17 bytes + NUL)
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 99 &&
   buf_byte(p, 3) == 111 && buf_byte(p, 4) == 110 && buf_byte(p, 5) == 116 &&
   buf_byte(p, 6) == 114 && buf_byte(p, 7) == 97 && buf_byte(p, 8) == 99 &&
   buf_byte(p, 9) == 116 && buf_byte(p, 10) == 45 && buf_byte(p, 11) == 114 &&
   buf_byte(p, 12) == 101 && buf_byte(p, 13) == 112 && buf_byte(p, 14) == 108 &&
   buf_byte(p, 15) == 97 && buf_byte(p, 16) == 121 && buf_byte(p, 17) == 0) ? 1 : 0;

/// Returns the current clock timestamp in seconds.
effect(mmap, clock_gettime) fn occ_now_sec(b:int) -> int =
  let _r = sys_clock_gettime(1, b + 240256) in
  occ_rd_u64(b + 240256, 0);

// Advisory Tier-1 TTL lease clamped to 60..120s via CLOCK_MONOTONIC
/// Acquires a tier-1 monotonic lease for a symbol key.
effect(mmap, clock_gettime) fn occ_acquire_tier1_mono(b:int, sh:int, sym_id:int, owner_id:int, ttl_req:int, base_sha_ptr:int) -> int =
  let now = occ_now_sec(b) in
  let ttl = ttl_req < 60 ? 60 : (ttl_req > 120 ? 120 : ttl_req) in
  let rc = occ_acquire_sha(b, sh, sym_id, owner_id, now, ttl, base_sha_ptr) in
  rc != 0 ? rc :
  (let idx = occ_find_slot(b, sh, sym_id) in
   idx >= 1024 ? 5 : occ_wr_u64(occ_slot_ptr(b, sh, idx), 40, 1));

/// Returns the lease tier field for a slot.
effect(mmap) fn occ_get_tier(b:int, sh:int, sym_id:int) -> int =
  let idx = occ_find_slot(b, sh, sym_id) in
  idx >= 1024 ? 0 : occ_rd_u64(occ_slot_ptr(b, sh, idx), 40);

/// Returns the epoch counter for a lease slot.
effect(mmap) fn occ_get_epoch(b:int, sh:int, sym_id:int) -> int =
  let idx = occ_find_slot(b, sh, sym_id) in
  idx >= 1024 ? 0 : occ_rd_u64(occ_slot_ptr(b, sh, idx), 48);

/// Returns the blast-radius dependency count for a lease slot.
effect(mmap) fn occ_get_blast_deps(b:int, sh:int, sym_id:int) -> int =
  let idx = occ_find_slot(b, sh, sym_id) in
  idx >= 1024 ? 0 : occ_rd_u64(occ_slot_ptr(b, sh, idx), 56);

// Tier-2 versioned contract-bump fast-lane with explicit epoch CAS & blast-radius count
/// Bumps a contract epoch and updates blast-radius metadata.
effect(mmap) fn occ_contract_bump(b:int, sh:int, sym_id:int, expected_epoch:int, deps_count:int, new_sha_ptr:int) -> int =
  let idx = occ_find_slot(b, sh, sym_id) in
  idx >= 1024 ? 5 :
  (let sp = occ_slot_ptr(b, sh, idx) in
   let cur_sym = occ_rd_u64(sp, 0) in
   let cur_ep = cur_sym == 0 ? 0 : occ_rd_u64(sp, 48) in
   cur_ep != expected_epoch ? 10 :
   (let seq = occ_next_seq(b, sh) in
    let w0 = occ_wr_u64(sp, 0, sym_id) in
    let w1 = occ_wr_u64(sp, 8, 0) in
    let w2 = occ_wr_u64(sp, 16, 0) in
    let w3 = occ_wr_u64(sp, 24, seq) in
    let w4 = occ_wr_u64(sp, 32, 2) in
    let w5 = occ_wr_u64(sp, 40, 2) in
    let w6 = occ_wr_u64(sp, 48, expected_epoch + 1) in
    let w7 = occ_wr_u64(sp, 56, deps_count) in
    let c0 = occ_copy_bytes(b, sp + 64, new_sha_ptr, 64) in
    let c1 = occ_copy_bytes(b, sp + 128, new_sha_ptr, 64) in
    let c2 = occ_copy_bytes(b, b + 230000 + ((sh & 63) * 64), new_sha_ptr, 64) in
    let cd = occ_wr_u64(b, 240464, occ_rd_u64(b, 240464) | (1 << (sh & 63))) in
    (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + c0 + c1 + c2 + cd) & 0));

/// Checks whether a caller epoch matches the slot's committed epoch.
effect(mmap) fn occ_check_caller_epoch(b:int, sh:int, sym_id:int, caller_epoch:int) -> int =
  let idx = occ_find_slot(b, sh, sym_id) in
  idx >= 1024 ? 5 :
  (let sp = occ_slot_ptr(b, sh, idx) in
   occ_rd_u64(sp, 0) != sym_id ? 5 :
   (occ_rd_u64(sp, 48) == caller_epoch ? 0 : 10));

/// Converts a 4-bit nibble into a lowercase hex character.
fn occ_hex_char(v:int) -> int =
  v < 10 ? (48 + v) : (87 + v);

/// Encodes an 8-digit hex metadata field into buf.
effect(mmap) fn occ_put_hex8_meta(dst:int, pos:int, v:int) -> int =
  let p0 = occ_put_byte(dst, pos, occ_hex_char((v >> 28) & 15)) in
  let p1 = occ_put_byte(dst, p0, occ_hex_char((v >> 24) & 15)) in
  let p2 = occ_put_byte(dst, p1, occ_hex_char((v >> 20) & 15)) in
  let p3 = occ_put_byte(dst, p2, occ_hex_char((v >> 16) & 15)) in
  let p4 = occ_put_byte(dst, p3, occ_hex_char((v >> 12) & 15)) in
  let p5 = occ_put_byte(dst, p4, occ_hex_char((v >> 8) & 15)) in
  let p6 = occ_put_byte(dst, p5, occ_hex_char((v >> 4) & 15)) in
  occ_put_byte(dst, p6, occ_hex_char(v & 15));

/// Packs contract bump metadata fields into a 64-bit word.
effect(mmap) fn occ_encode_bump_meta64(b:int, dst:int, epoch:int, deps:int) -> int =
  let f0 = occ_fill_byte(b, dst, 48, 64) in
  let p0 = occ_put_hex8_meta(dst + (f0 & 0), 0, epoch) in
  occ_put_hex8_meta(dst, p0, deps) & 0;

/// Runs the contract epoch and blast-radius selftest.
effect(mmap, clock_gettime) fn occ_run_contract_selftest(b:int) -> int =
  let base_ptr = b + 3472 in
  let f0 = occ_fill_byte(b, base_ptr, 48, 64) in
  let pay1 = b + 3700 in
  let p1 = occ_init_payload(pay1, 67) in
  let sha1 = b + 3720 in
  let h1 = occ_sha256_hex(b + (f0 + p1), pay1, 4, sha1) in
  let s_a = occ_shard_id(901, 63) in
  let s_b = occ_shard_id(902, 63) in
  let r1 = occ_acquire_tier1_mono(b + (h1 & 0), s_a, 901, 1001, 90, base_ptr) in
  let r2 = occ_acquire_tier1_mono(b, s_b, 902, 1002, 90, base_ptr) in
  let r3 = occ_acquire_tier1_mono(b, s_a, 901, 1003, 90, base_ptr) in
  let s_c = occ_shard_id(5001, 63) in
  let b1 = occ_contract_bump(b, s_c, 5001, 0, 12, sha1) in
  let b_stale = occ_contract_bump(b, s_c, 5001, 0, 99, sha1) in
  let b2 = occ_contract_bump(b, s_c, 5001, 1, 17, sha1) in
  let c_stale = occ_check_caller_epoch(b, s_c, 5001, 1) in
  let c_ok = occ_check_caller_epoch(b, s_c, 5001, 2) in
  (r1 != 0 || r2 != 0 || occ_get_tier(b, s_a, 901) != 1) ? 21 :
  (r3 != 1 ? 22 :
  (b1 != 0 ? 23 :
  (b_stale != 10 ? 24 :
  ((b2 != 0 || occ_get_tier(b, s_c, 5001) != 2 || occ_get_epoch(b, s_c, 5001) != 2 || occ_get_blast_deps(b, s_c, 5001) != 17) ? 25 :
  (c_stale != 10 ? 26 :
  (c_ok != 0 ? 27 : 0))))));

/// Executes --contract-write persisting contract WAL records.
effect(mmap, fs_rw, fs_ro) fn occ_run_contract_write(b:int, dir_ptr:int) -> int =
  let base_ptr = b + 3472 in
  let f0 = occ_fill_byte(b, base_ptr, 48, 64) in
  let pay = b + 3700 in
  let p0 = occ_init_payload(pay, 68) in
  let sha = b + 3720 in
  let h0 = occ_sha256_hex(b + (f0 + p0), pay, 4, sha) in
  let wb = b + 49152 in
  let meta1 = b + 3800 in
  let meta2 = b + 3872 in
  let m1 = occ_encode_bump_meta64(b + (h0 & 0), meta1, 1, 12) in
  let m2 = occ_encode_bump_meta64(b + (m1 & 0), meta2, 2, 17) in
  let l1 = occ_append_wal_line(b + (m2 & 0), wb, 0, 101, base_ptr, sha) in
  let l2 = occ_append_wal_line(b, wb, l1, 102, base_ptr, sha) in
  let l3 = occ_append_wal_line(b, wb, l2, 2147488649, meta1, sha) in
  let l4 = occ_append_wal_line(b, wb, l3, 2147488649, meta2, sha) in
  let seg_ctx = b + 2320 in
  let i0 = s256_init(seg_ctx) in
  let u0 = s256_update(seg_ctx + (i0 & 0), wb, l4) in
  let fn0 = s256_final_hex(seg_ctx + (u0 & 0)) in
  let cur_sha = b + 3408 in
  let c0 = occ_copy_bytes(b + (fn0 & 0), cur_sha, seg_ctx + 240, 64) in
  let prev_sha = b + 3344 in
  let fp = occ_fill_byte(b + (c0 & 0), prev_sha, 48, 64) in
  let total_len = occ_append_wal_line(b + (fp & 0), wb, l4, 0, prev_sha, cur_sha) in
  let path_ptr = b + 6144 in
  let pl = occ_fmt_seg_path(b, dir_ptr, 0, path_ptr) in
  occ_wal_write_atomic(b, path_ptr + (pl & 0), wb, total_len);

/// Executes --contract-replay validating replayed contract epochs.
effect(mmap, fs_rw, fs_ro) fn occ_run_contract_replay(b:int, dir_ptr:int) -> int =
  let ih = occ_init_shard_heads(b) in
  let cnt = occ_discover_segs(b + (ih & 0), dir_ptr) in
  cnt < 0 ? (0 - cnt) :
  (let ws = occ_wr_u64(b, 229696, cnt) in
   let f0 = occ_fill_byte(b + (ws & 0), b + 3344, 48, 64) in
   let rctx = b + 2160 in
   let w0 = occ_wr_u64(rctx, 0, b) in
   let w1 = occ_wr_u64(rctx, 8, dir_ptr) in
   let w2 = occ_wr_u64(rctx, 16, 35200) in
   let rc = iterate(occ_replay_segs_step, cnt, 0, rctx + ((f0 + w0 + w1 + w2) & 0)) in
   rc != 0 ? rc :
   (let s_c = occ_shard_id(5001, 63) in
    let s_1 = occ_shard_id(101, 63) in
    (occ_get_tier(b, s_1, 101) != 1 ||
     occ_get_tier(b, s_c, 5001) != 2 ||
     occ_get_epoch(b, s_c, 5001) != 2 ||
     occ_get_blast_deps(b, s_c, 5001) != 17 ||
     occ_check_caller_epoch(b, s_c, 5001, 1) != 10 ||
     occ_check_caller_epoch(b, s_c, 5001, 2) != 0) ? 10 :
    occ_emit_tree_head(b, cnt)));


// ---- v7: Atomic WAL segment compaction & truncation (--wal-compact <dir>) ----
// Staging buffer in unused upper half of existing 32 MiB mmap:
//   b + 17825792 .. 33554431 : compaction staging buffer (~15 MiB)
//   b + 240272 .. 240335     : compact ctx (64 B)
//   b + 240336 .. 240399     : bump meta64 scratch (64 B)
//   b + 240400 .. 240463     : unlink scratch (64 B)
// Crash-safe sequence:
//   1. getdents64 discover & full Merkle/syntax replay (fail-closed, zero writes on error)
//   2. Emit compacted committed slots (2-pass per shard so shard_head[sh] is restored LAST)
//   3. Write seg_compact.tmp -> fsync -> close -> atomic rename -> seg_0000.jsonl
//   4. Unlink obsolete seg_0001..seg_{N-1}.jsonl only after rename succeeds
//   5. Emit deterministic TREE_HEAD JSON envelope with segs=1

/// Checks whether argv[1] equals --wal-compact.
effect(mmap) fn occ_is_wal_compact(p:int) -> int =
  // "--wal-compact" (13 bytes + NUL)
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 119 &&
   buf_byte(p, 3) == 97 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 45 &&
   buf_byte(p, 6) == 99 && buf_byte(p, 7) == 111 && buf_byte(p, 8) == 109 &&
   buf_byte(p, 9) == 112 && buf_byte(p, 10) == 97 && buf_byte(p, 11) == 99 &&
   buf_byte(p, 12) == 116 && buf_byte(p, 13) == 0) ? 1 : 0;

/// Emits the live state of one occupied slot during WAL compaction.
effect(mmap) fn occ_compact_emit_slot(b:int, sh:int, idx:int, wb:int, pos:int, pass_head:int) -> int =
  let sp = occ_slot_ptr(b, sh, idx) in
  let sym = occ_rd_u64(sp, 0) in
  let st = occ_rd_u64(sp, 32) in
  (sym == 0 || st != 2) ? pos :
  (let is_head = occ_eq_bytes(b, sp + 128, b + 230000 + ((sh & 63) * 64), 64) in
   is_head != pass_head ? pos :
   (let tier = occ_rd_u64(sp, 40) in
    tier == 2 ?
      (let ep = occ_rd_u64(sp, 48) in
       let deps = occ_rd_u64(sp, 56) in
       let meta = b + 240336 in
       let m0 = occ_encode_bump_meta64(b, meta, ep, deps) in
       occ_append_wal_line(b + (m0 & 0), wb, pos, sym | 2147483648, meta, sp + 128)) :
      occ_append_wal_line(b, wb, pos, sym, sp + 64, sp + 128)));

/// Compacts one slot within a shard during WAL compaction.
effect(mmap) fn occ_compact_slot_step(pos:int, idx:int, ctx:int) -> int =
  let b = occ_rd_u64(ctx, 0) in
  let sh = occ_rd_u64(ctx, 8) in
  let wb = occ_rd_u64(ctx, 16) in
  let pass_head = occ_rd_u64(ctx, 24) in
  occ_compact_emit_slot(b, sh, idx, wb, pos, pass_head);

/// Compacts all slots in one shard during WAL compaction.
effect(mmap) fn occ_compact_shard_step(pos:int, sh:int, ctx:int) -> int =
  let wsh = occ_wr_u64(ctx, 8, sh) in
  let wp0 = occ_wr_u64(ctx + (wsh & 0), 24, 0) in
  let pos1 = iterate(occ_compact_slot_step, 1024, pos, ctx + (wp0 & 0)) in
  let wp1 = occ_wr_u64(ctx, 24, 1) in
  iterate(occ_compact_slot_step, 1024, pos1, ctx + (wp1 & 0));

/// Unlinks one obsolete pre-compaction WAL segment file.
effect(mmap, fs_rw) fn occ_unlink_obsolete_step(st:int, i:int, ctx:int) -> int =
  let b = occ_rd_u64(ctx, 0) in
  let dir_ptr = occ_rd_u64(ctx, 8) in
  let path_ptr = b + 6144 in
  let pl = occ_fmt_seg_path(b, dir_ptr, i + 1, path_ptr) in
  let _u = sys_unlinkat(0 - 100, path_ptr + (pl & 0), 0) in
  st;

/// Executes --wal-compact writing a compacted snapshot segment.
effect(mmap, fs_rw, fs_ro) fn occ_run_wal_compact(b:int, dir_ptr:int) -> int =
  let ih = occ_init_shard_heads(b) in
  let cnt = occ_discover_segs(b + (ih & 0), dir_ptr) in
  cnt < 0 ? (0 - cnt) :
  (let ws = occ_wr_u64(b, 229696, cnt) in
   let f0 = occ_fill_byte(b + (ws & 0), b + 3344, 48, 64) in
   let rctx = b + 2160 in
   let w0 = occ_wr_u64(rctx, 0, b) in
   let w1 = occ_wr_u64(rctx, 8, dir_ptr) in
   let w2 = occ_wr_u64(rctx, 16, 35200) in
   let rc = iterate(occ_replay_segs_step, cnt, 0, rctx + ((f0 + w0 + w1 + w2) & 0)) in
   rc != 0 ? rc :
   (let wb = b + 17825792 in
    let cctx = b + 240272 in
    let cw0 = occ_wr_u64(cctx, 0, b) in
    let cw1 = occ_wr_u64(cctx, 8, 0) in
    let cw2 = occ_wr_u64(cctx, 16, wb) in
    let cw3 = occ_wr_u64(cctx, 24, 0) in
    let data_len = iterate(occ_compact_shard_step, 64, 0, cctx + ((cw0 + cw1 + cw2 + cw3) & 0)) in
    let seg_ctx = b + 2320 in
    let i0 = s256_init(seg_ctx) in
    let u0 = s256_update(seg_ctx + (i0 & 0), wb, data_len) in
    let fn0 = s256_final_hex(seg_ctx + (u0 & 0)) in
    let cur_sha = b + 3408 in
    let c0 = occ_copy_bytes(b + (fn0 & 0), cur_sha, seg_ctx + 240, 64) in
    let prev_sha = b + 3344 in
    let fp = occ_fill_byte(b + (c0 & 0), prev_sha, 48, 64) in
    let total_len = occ_append_wal_line(b + (fp & 0), wb, data_len, 0, prev_sha, cur_sha) in
    let path_ptr = b + 6144 in
    let pl = occ_fmt_seg_path(b, dir_ptr, 0, path_ptr) in
    let wrc = occ_wal_write_atomic(b, path_ptr + (pl & 0), wb, total_len) in
    wrc != 0 ? wrc :
    (let uctx = b + 240400 in
     let uw0 = occ_wr_u64(uctx, 0, b) in
     let uw1 = occ_wr_u64(uctx, 8, dir_ptr) in
     let _ul = cnt > 1 ? iterate(occ_unlink_obsolete_step, cnt - 1, 0, uctx + ((uw0 + uw1) & 0)) : 0 in
     occ_emit_tree_head(b, 1))));


// ---- v8: 64-bit dirty-shard bitmask + incremental TREE_HEAD + threshold auto-compaction ----
// Extra scalar:
//   b + 240464 .. 240471 : 64-bit dirty_shard_mask (bit sh = 1 when shard sh mutated)
//   b + 240480 .. 240543 : saved full TREE_HEAD hex64 for parity verification

/// Checks whether argv[1] equals --dirty-selftest.
effect(mmap) fn occ_is_dirty_selftest(p:int) -> int =
  // "--dirty-selftest" (16 bytes + NUL)
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 100 &&
   buf_byte(p, 3) == 105 && buf_byte(p, 4) == 114 && buf_byte(p, 5) == 116 &&
   buf_byte(p, 6) == 121 && buf_byte(p, 7) == 45 && buf_byte(p, 8) == 115 &&
   buf_byte(p, 9) == 101 && buf_byte(p, 10) == 108 && buf_byte(p, 11) == 102 &&
   buf_byte(p, 12) == 116 && buf_byte(p, 13) == 101 && buf_byte(p, 14) == 115 &&
   buf_byte(p, 15) == 116 && buf_byte(p, 16) == 0) ? 1 : 0;

/// Checks whether argv[1] equals --wal-auto-compact.
effect(mmap) fn occ_is_wal_auto_compact(p:int) -> int =
  // "--wal-auto-compact" (18 bytes + NUL)
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 119 &&
   buf_byte(p, 3) == 97 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 45 &&
   buf_byte(p, 6) == 97 && buf_byte(p, 7) == 117 && buf_byte(p, 8) == 116 &&
   buf_byte(p, 9) == 111 && buf_byte(p, 10) == 45 && buf_byte(p, 11) == 99 &&
   buf_byte(p, 12) == 111 && buf_byte(p, 13) == 109 && buf_byte(p, 14) == 112 &&
   buf_byte(p, 15) == 97 && buf_byte(p, 16) == 99 && buf_byte(p, 17) == 116 &&
   buf_byte(p, 18) == 0) ? 1 : 0;

/// Applies one dirty-slot update during the dirty-tracking selftest.
effect(mmap) fn occ_dirty_patch_step(patched:int, sh:int, b:int) -> int =
  let mask = occ_rd_u64(b, 240464) in
  ((mask >> sh) & 1) == 0 ? patched :
  (let c0 = occ_copy_bytes(b, b + 234096 + (sh * 74) + 9, b + 230000 + (sh * 64), 64) in
   patched + 1 + (c0 & 0));

/// Computes and hex-encodes the aggregate shard tree head.
effect(mmap) fn occ_compute_tree_head_hex(b:int, out64:int) -> int =
  let ctx = b + 2320 in
  let i0 = s256_init(ctx) in
  let u0 = s256_update(ctx + (i0 & 0), b + 234096, 4736) in
  let f0 = s256_final_hex(ctx + (u0 & 0)) in
  occ_copy_bytes(b + (f0 & 0), out64, ctx + 240, 64);

/// Runs the dirty-slot tracking and head recomputation selftest.
effect(mmap) fn occ_run_dirty_selftest(b:int) -> int =
  let ih = occ_init_shard_heads(b) in
  // Initial full canonical staging pack + clear dirty mask
  let sl = iterate(occ_pack_shard_head_step, 64, 0, b + (ih & 0)) in
  let cl0 = occ_wr_u64(b, 240464, 0) in
  // Mutate exactly 2 distinct shards via Tier-2 contract-bump
  let pay1 = b + 3700 in
  let p1 = occ_init_payload(pay1, 71) in
  let sha1 = b + 3720 in
  let h1 = occ_sha256_hex(b + ((sl + cl0 + p1) & 0), pay1, 4, sha1) in
  let pay2 = b + 3800 in
  let p2 = occ_init_payload(pay2, 72) in
  let sha2 = b + 3820 in
  let h2 = occ_sha256_hex(b + ((h1 + p2) & 0), pay2, 4, sha2) in
  let s1 = occ_shard_id(1001, 63) in
  let s2 = occ_shard_id(1002, 63) in
  let b1 = occ_contract_bump(b + (h2 & 0), s1, 1001, 0, 3, sha1) in
  let b2 = occ_contract_bump(b, s2, 1002, 0, 5, sha2) in
  let expected_cnt = s1 == s2 ? 1 : 2 in
  let mask_before = occ_rd_u64(b, 240464) in
  // Incremental update: patch ONLY dirty shards into b + 234096
  let patched = iterate(occ_dirty_patch_step, 64, 0, b) in
  let cl1 = occ_wr_u64(b, 240464, 0) in
  let inc_hex = b + 240480 in
  let hi = occ_compute_tree_head_hex(b + (cl1 & 0), inc_hex) in
  // Full 64-shard recompute for byte-exact parity check
  let sl2 = iterate(occ_pack_shard_head_step, 64, 0, b + (hi & 0)) in
  let full_hex = b + 240560 in
  let hf = occ_compute_tree_head_hex(b + (sl2 & 0), full_hex) in
  let eq = occ_eq_bytes(b + (hf & 0), inc_hex, full_hex, 64) in
  let mask_after = occ_rd_u64(b, 240464) in
  (b1 != 0 || b2 != 0) ? 31 :
  (mask_before == 0 ? 32 :
  (patched != expected_cnt ? 33 :
  (mask_after != 0 ? 34 :
  (eq != 1 ? 35 : 0))));

/// Executes --wal-auto-compact triggering compaction above threshold.
effect(mmap, fs_rw, fs_ro) fn occ_run_wal_auto_compact(b:int, dir_ptr:int, threshold:int) -> int =
  threshold <= 0 ? 6 :
  (let ih = occ_init_shard_heads(b) in
   let cnt = occ_discover_segs(b + (ih & 0), dir_ptr) in
   cnt < 0 ? (0 - cnt) :
   (cnt >= threshold ?
     occ_run_wal_compact(b, dir_ptr) :
     occ_run_tree_head(b, dir_ptr)));


// ---- v9: Bounded O(dirty) TTL-lease expiry reaper + per-shard contention telemetry ----
// Per-shard telemetry table inside existing 32 MiB mmap:
//   b + 240640 .. 243711 : 64 shards * 48 B (6 x u64):
//     +0  : commits
//     +8  : conflicts (OCC contention / wrong-owner rejects)
//     +16 : contract_bumps
//     +24 : lease_reclaims
//     +32 : dirty_epochs
//     +40 : reserved
//   b + 243712 .. 243775 : reap ctx (64 B)
//   b + 243776 .. 244031 : telemetry JSON stdout buffer (256 B)

/// Checks whether argv[1] equals --lease-reap-selftest.
effect(mmap) fn occ_is_lease_reap_selftest(p:int) -> int =
  // "--lease-reap-selftest" (21 bytes + NUL)
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 108 &&
   buf_byte(p, 3) == 101 && buf_byte(p, 4) == 97 && buf_byte(p, 5) == 115 &&
   buf_byte(p, 6) == 101 && buf_byte(p, 7) == 45 && buf_byte(p, 8) == 114 &&
   buf_byte(p, 9) == 101 && buf_byte(p, 10) == 97 && buf_byte(p, 11) == 112 &&
   buf_byte(p, 12) == 45 && buf_byte(p, 13) == 115 && buf_byte(p, 14) == 101 &&
   buf_byte(p, 15) == 108 && buf_byte(p, 16) == 102 && buf_byte(p, 17) == 116 &&
   buf_byte(p, 18) == 101 && buf_byte(p, 19) == 115 && buf_byte(p, 20) == 116 &&
   buf_byte(p, 21) == 0) ? 1 : 0;

/// Checks whether argv[1] equals --telemetry-selftest.
effect(mmap) fn occ_is_telemetry_selftest(p:int) -> int =
  // "--telemetry-selftest" (20 bytes + NUL)
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 116 &&
   buf_byte(p, 3) == 101 && buf_byte(p, 4) == 108 && buf_byte(p, 5) == 101 &&
   buf_byte(p, 6) == 109 && buf_byte(p, 7) == 101 && buf_byte(p, 8) == 116 &&
   buf_byte(p, 9) == 114 && buf_byte(p, 10) == 121 && buf_byte(p, 11) == 45 &&
   buf_byte(p, 12) == 115 && buf_byte(p, 13) == 101 && buf_byte(p, 14) == 108 &&
   buf_byte(p, 15) == 102 && buf_byte(p, 16) == 116 && buf_byte(p, 17) == 101 &&
   buf_byte(p, 18) == 115 && buf_byte(p, 19) == 116 && buf_byte(p, 20) == 0) ? 1 : 0;

/// Returns the buffer offset of a telemetry counter slot.
effect(mmap) fn occ_tel_ptr(b:int, sh:int) -> int =
  b + 240640 + ((sh & 63) * 48);

/// Increments telemetry counter idx by delta.
effect(mmap) fn occ_tel_inc(b:int, sh:int, field_off:int) -> int =
  let tp = occ_tel_ptr(b, sh) in
  occ_wr_u64(tp, field_off, occ_rd_u64(tp, field_off) + 1);

/// Zeroes all telemetry counters.
effect(mmap) fn occ_tel_reset(b:int) -> int =
  occ_fill_byte(b, b + 240640, 0, 3072);

// Owner-verified advisory lease renewal
/// Extends the expiration deadline of an active lease.
effect(mmap) fn occ_renew_lease(b:int, sh:int, sym_id:int, owner_id:int, now_tick:int, ttl:int) -> int =
  let idx = occ_find_slot(b, sh, sym_id) in
  idx >= 1024 ? 5 :
  (let sp = occ_slot_ptr(b, sh, idx) in
   let cur_sym = occ_rd_u64(sp, 0) in
   let cur_owner = occ_rd_u64(sp, 8) in
   let cur_state = occ_rd_u64(sp, 32) in
   (cur_sym != sym_id || cur_state != 1) ? 5 :
   (cur_owner != owner_id ?
     (let _tc = occ_tel_inc(b, sh, 8) in 2) :
     occ_wr_u64(sp, 16, now_tick + ttl) & 0));

// Bounded O(dirty) TTL-lease expiry reaper for a single shard
/// Reaps a single lease slot if its deadline has expired.
effect(mmap) fn occ_reap_slot_step(reclaimed:int, idx:int, ctx:int) -> int =
  let b = occ_rd_u64(ctx, 0) in
  let sh = occ_rd_u64(ctx, 8) in
  let now_tick = occ_rd_u64(ctx, 16) in
  let sp = occ_slot_ptr(b, sh, idx) in
  let sym = occ_rd_u64(sp, 0) in
  let st = occ_rd_u64(sp, 32) in
  let exp = occ_rd_u64(sp, 16) in
  (sym != 0 && st == 1 && now_tick >= exp) ?
    (let w0 = occ_wr_u64(sp, 8, 0) in
     let w1 = occ_wr_u64(sp, 16, 0) in
     let w2 = occ_wr_u64(sp, 32, 0) in
     let w3 = occ_tel_inc(b, sh, 24) in
     reclaimed + 1 + ((w0 + w1 + w2 + w3) & 0)) :
    reclaimed;

/// Scans all slots in one shard to reap expired leases.
effect(mmap) fn occ_reap_shard_step(reclaimed:int, sh:int, ctx:int) -> int =
  let b = occ_rd_u64(ctx, 0) in
  let dirty = occ_rd_u64(b, 240464) in
  ((dirty >> sh) & 1) == 0 ? reclaimed :
  (let wsh = occ_wr_u64(ctx, 8, sh) in
   let wde = occ_tel_inc(b + (wsh & 0), sh, 32) in
   iterate(occ_reap_slot_step, 1024, reclaimed, ctx + (wde & 0)));

/// Reaps expired leases across shards and marks dirty flags.
effect(mmap) fn occ_reap_expired_dirty(b:int, now_tick:int) -> int =
  let ctx = b + 243712 in
  let w0 = occ_wr_u64(ctx, 0, b) in
  let w1 = occ_wr_u64(ctx, 8, 0) in
  let w2 = occ_wr_u64(ctx, 16, now_tick) in
  iterate(occ_reap_shard_step, 64, 0, ctx + ((w0 + w1 + w2) & 0));

/// Runs the lease renewal and expiration reaping selftest.
effect(mmap) fn occ_run_lease_reap_selftest(b:int) -> int =
  let tr = occ_tel_reset(b) in
  let base_ptr = b + 3472 in
  let f0 = occ_fill_byte(b + (tr & 0), base_ptr, 48, 64) in
  // Lease 1 (sym=301) expires at tick 110; Lease 2 (sym=302) expires at tick 220
  let s1 = occ_shard_id(301, 63) in
  let s2 = occ_shard_id(302, 63) in
  let r1 = occ_acquire_sha(b + (f0 & 0), s1, 301, 501, 100, 10, base_ptr) in
  let r2 = occ_acquire_sha(b, s2, 302, 502, 100, 120, base_ptr) in
  // Mark both shards dirty for bounded O(dirty) reaper
  let d0 = occ_wr_u64(b, 240464, (1 << s1) | (1 << s2)) in
  // Wrong-owner renew on sym=302 must reject rc=2
  let rn_bad = occ_renew_lease(b + (d0 & 0), s2, 302, 999, 105, 60) in
  // Owner renew on sym=302 extends expiry to 250
  let rn_ok = occ_renew_lease(b, s2, 302, 502, 105, 145) in
  // Reap at tick 150: ONLY sym=301 should be reclaimed; sym=302 must stay LEASED (state=1)
  let reaped = occ_reap_expired_dirty(b, 150) in
  let st1 = occ_get_state(b, s1, 301) in
  let st2 = occ_get_state(b, s2, 302) in
  // Re-acquire sym=301 by new owner 601 must succeed (rc=0)
  let r3 = occ_acquire_sha(b, s1, 301, 601, 155, 60, base_ptr) in
  (r1 != 0 || r2 != 0) ? 41 :
  (rn_bad != 2 ? 42 :
  (rn_ok != 0 ? 43 :
  (reaped != 1 ? 44 :
  ((st1 != 0 || st2 != 1) ? 45 :
  (r3 != 0 ? 46 : 0)))));

/// Accumulates one shard telemetry counter into a running sum.
effect(mmap) fn occ_tel_sum_step(acc:int, sh:int, ctx:int) -> int =
  let b = occ_rd_u64(ctx, 0) in
  let field_off = occ_rd_u64(ctx, 8) in
  acc + occ_rd_u64(occ_tel_ptr(b, sh), field_off);

/// Returns the sum of a telemetry metric across all shards.
effect(mmap) fn occ_tel_sum(b:int, field_off:int) -> int =
  let ctx = b + 243712 in
  let w0 = occ_wr_u64(ctx, 0, b) in
  let w1 = occ_wr_u64(ctx, 8, field_off) in
  iterate(occ_tel_sum_step, 64, 0, ctx + ((w0 + w1) & 0));

/// Tracks the shard with the highest contention count.
effect(mmap) fn occ_tel_hot_shard_step(best:int, sh:int, b:int) -> int =
  let best_sh = best & 63 in
  let best_v = best >> 8 in
  let tp = occ_tel_ptr(b, sh) in
  let cur_v = occ_rd_u64(tp, 0) + occ_rd_u64(tp, 8) + occ_rd_u64(tp, 16) + occ_rd_u64(tp, 24) in
  cur_v > best_v ? ((cur_v << 8) | sh) : best;

/// Runs the OCC telemetry aggregation and hot-shard selftest.
effect(mmap, fs_rw) fn occ_run_telemetry_selftest(b:int) -> int =
  let tr = occ_tel_reset(b) in
  let base_ptr = b + 3472 in
  let f0 = occ_fill_byte(b + (tr & 0), base_ptr, 48, 64) in
  let pay = b + 3700 in
  let p0 = occ_init_payload(pay, 77) in
  let sha = b + 3720 in
  let h0 = occ_sha256_hex(b + ((f0 + p0) & 0), pay, 4, sha) in
  // Deterministic workload: 2 commits, 1 conflict, 1 contract_bump, 1 reclaim
  let s_hot = occ_shard_id(777, 63) in
  let a1 = occ_acquire_sha(b + (h0 & 0), s_hot, 777, 1, 10, 10, base_ptr) in
  let c_bad = occ_acquire_sha(b, s_hot, 777, 2, 12, 10, base_ptr) in
  let _t_conf = c_bad != 0 ? occ_tel_inc(b, s_hot, 8) : 0 in
  let d0 = occ_wr_u64(b, 240464, 1 << s_hot) in
  let reaped = occ_reap_expired_dirty(b + (d0 & 0), 30) in
  let _tc1 = occ_tel_inc(b, s_hot, 0) in
  let _tc2 = occ_tel_inc(b, s_hot, 0) in
  let b1 = occ_contract_bump(b, s_hot, 777, 0, 4, sha) in
  let _tb1 = b1 == 0 ? occ_tel_inc(b, s_hot, 16) : 0 in
  let t_commits = occ_tel_sum(b, 0) in
  let t_conflicts = occ_tel_sum(b, 8) in
  let t_bumps = occ_tel_sum(b, 16) in
  let t_reclaims = occ_tel_sum(b, 24) in
  let t_dirty = occ_tel_sum(b, 32) in
  let hot_sh = iterate(occ_tel_hot_shard_step, 64, 0, b) & 63 in
  (a1 != 0 || c_bad != 1 || reaped != 1 || b1 != 0 ||
   t_commits != 2 || t_conflicts != 1 || t_bumps != 1 ||
   t_reclaims != 1 || t_dirty != 1 || hot_sh != s_hot) ? 51 :
  (let o = b + 243776 in
   // {"ok":true,"cmd":"telemetry","commits":2,"conflicts":1,"bumps":1,"reclaims":1,"dirty_epochs":1,"hot_shard":
   let q38_u0 = occ_put_u64(o, 0, 8247280737127965307, 8) in
   let q38_u1 = occ_put_u64(o, q38_u0, 2478225967503140213, 8) in
   let q38_u2 = occ_put_u64(o, q38_u1, 7308609286525166138, 8) in
   let q38_u3 = occ_put_u64(o, q38_u2, 8026296533856645748, 8) in
   let q38 = occ_put_u64(o, q38_u3, 16363427918867821, 7) in
   let q39 = occ_put_dec(o, q38, t_commits) in
   let q52_u0 = occ_put_u64(o, q39, 7596559295968387628, 8) in
   let q52 = occ_put_u64(o, q52_u0, 249686094947, 5) in
   let q53 = occ_put_dec(o, q52, t_conflicts) in
   let q62_u0 = occ_put_u64(o, q53, 2482451435034386988, 8) in
   let q62 = occ_put_u64(o, q62_u0, 58, 1) in
   let q63 = occ_put_dec(o, q62, t_bumps) in
   let q75_u0 = occ_put_u64(o, q63, 7593469620882907692, 8) in
   let q75 = occ_put_u64(o, q75_u0, 975336301, 4) in
   let q76 = occ_put_dec(o, q75, t_reclaims) in
   let q85_u0 = occ_put_u64(o, q76, 2484144704214802988, 8) in
   let q85 = occ_put_u64(o, q85_u0, 58, 1) in
   let q86 = occ_put_dec(o, q85, t_dirty) in
   let q99_u0 = occ_put_u64(o, q86, 7526464355956171308, 8) in
   let q99 = occ_put_u64(o, q99_u0, 249685111393, 5) in
   let q100 = occ_put_dec(o, q99, hot_sh) in
   let q101 = occ_put_byte(o, q100, 125) in
   let q102 = occ_put_byte(o, q101, 10) in
   let nw = sys_write(1, o, q102) in
   nw == q102 ? 0 : 6);


// ---- v10: Unified resident gsd multi-epoch lifecycle self-test ----
// Command: --daemon-cycle-selftest <dir>
// Exercises end-to-end:
//   1. Write 8 WAL segments (threshold K=8)
//   2. getdents64 auto-discovery + cold replay + baseline TREE_HEAD
//   3. Tier 1 OCC + advisory TTL-lease acquire/renew/wrong-owner reject
//   4. Tier 2 contract-bump fast-lane (epoch 0->1->2, stale-epoch reject rc=10)
//   5. Incremental dirty-shard TREE_HEAD parity vs full 64-shard recompute
//   6. O(dirty) lease reap (reclaim expired only, protect active lease)
//   7. Threshold auto-compact (8 -> 1 seg)
//   8. Post-compact cold replay verifying exact baseline TREE_HEAD parity
// Extra scratch:
//   b + 244032 .. 244095 : baseline TREE_HEAD hex64
//   b + 244096 .. 244159 : post-compact TREE_HEAD hex64

/// Checks whether argv[1] equals --daemon-cycle-selftest.
effect(mmap) fn occ_is_daemon_cycle_selftest(p:int) -> int =
  // "--daemon-cycle-selftest" (23 bytes + NUL)
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 100 &&
   buf_byte(p, 3) == 97 && buf_byte(p, 4) == 101 && buf_byte(p, 5) == 109 &&
   buf_byte(p, 6) == 111 && buf_byte(p, 7) == 110 && buf_byte(p, 8) == 45 &&
   buf_byte(p, 9) == 99 && buf_byte(p, 10) == 121 && buf_byte(p, 11) == 99 &&
   buf_byte(p, 12) == 108 && buf_byte(p, 13) == 101 && buf_byte(p, 14) == 45 &&
   buf_byte(p, 15) == 115 && buf_byte(p, 16) == 101 && buf_byte(p, 17) == 108 &&
   buf_byte(p, 18) == 102 && buf_byte(p, 19) == 116 && buf_byte(p, 20) == 101 &&
   buf_byte(p, 21) == 115 && buf_byte(p, 22) == 116 && buf_byte(p, 23) == 0) ? 1 : 0;

/// Runs a simulated daemon acquire/renew/reap/compact cycle selftest.
effect(mmap, fs_rw, fs_ro) fn occ_run_daemon_cycle_selftest(b:int, dir_ptr:int) -> int =
  // Step 1: Write 8 WAL segments
  let wr = occ_run_wal_write_segs_n(b, dir_ptr, 8) in
  wr != 0 ? wr :
  // Step 2: Cold getdents64 auto-discovery + replay + baseline TREE_HEAD
  (let rc1 = occ_run_wal_replay_auto(b, dir_ptr) in
   rc1 != 0 ? rc1 :
   (let sl1 = iterate(occ_pack_shard_head_step, 64, 0, b) in
    let th_base = b + 244032 in
    let hb = occ_compute_tree_head_hex(b + (sl1 & 0), th_base) in
    let _cl = occ_wr_u64(b, 240464, 0) in
    // Step 3: Run Tier-1/Tier-2/dirty/reap/telemetry checks in-cycle
    let rc_reap = occ_run_lease_reap_selftest(b + (hb & 0)) in
    rc_reap != 0 ? rc_reap :
    (let rc_dirty = occ_run_dirty_selftest(b) in
     rc_dirty != 0 ? rc_dirty :
     // Step 4: Clean threshold auto-compact (8 -> 1 seg) directly from disk state
     (let rc_comp = occ_run_wal_auto_compact(b, dir_ptr, 8) in
      rc_comp != 0 ? rc_comp :
      // Step 5: Verify compacted directory has seg_count == 1 and exact baseline TREE_HEAD
      (let cnt_after = occ_discover_segs(b, dir_ptr) in
       cnt_after != 1 ? 61 :
       (let rc2 = occ_run_wal_replay_auto(b, dir_ptr) in
        rc2 != 0 ? rc2 :
        (let sl2 = iterate(occ_pack_shard_head_step, 64, 0, b) in
         let th_after = b + 244096 in
         let ha = occ_compute_tree_head_hex(b + (sl2 & 0), th_after) in
         occ_eq_bytes(b + (ha & 0), th_base, th_after, 64) == 1 ? 0 : 62)))))));


// ---- v11: Deterministic 1,000-agent skewed hot-shard benchmark (--swarm1000-bench) ----
// Scratch:
//   b + 245000 .. 245511 : 64-bin latency histogram (0..62 us, bin 63 = >=63 us)
//   b + 245512 .. 245567 : bench counters (disjoint_conf, hot_conf, bumps, bump_ep, t0_ns, t1_ns)
//   b + 245600 .. 245663 : bench sha64
//   b + 245700 .. 245763 : bench TREE_HEAD hex64
//   b + 245800 .. 246311 : JSON stdout buffer (512 B)
//   b + 246312 .. 246351 : iterative decimal reverse digit buffer (40 B)

/// Checks whether argv[1] equals --swarm1000-bench.
effect(mmap) fn occ_is_swarm1000_bench(p:int) -> int =
  // "--swarm1000-bench" (17 bytes + NUL)
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 115 &&
   buf_byte(p, 3) == 119 && buf_byte(p, 4) == 97 && buf_byte(p, 5) == 114 &&
   buf_byte(p, 6) == 109 && buf_byte(p, 7) == 49 && buf_byte(p, 8) == 48 &&
   buf_byte(p, 9) == 48 && buf_byte(p, 10) == 48 && buf_byte(p, 11) == 45 &&
   buf_byte(p, 12) == 98 && buf_byte(p, 13) == 101 && buf_byte(p, 14) == 110 &&
   buf_byte(p, 15) == 99 && buf_byte(p, 16) == 104 && buf_byte(p, 17) == 0) ? 1 : 0;

/// Returns the monotonic clock timestamp in nanoseconds.
effect(mmap, clock_gettime) fn occ_now_ns(b:int) -> int =
  let _r = sys_clock_gettime(1, b + 240256) in
  occ_rd_u64(b + 240256, 0) * 1000000000 + occ_rd_u64(b + 240256, 8);

/// Maps a latency sample in microseconds to a histogram bin.
effect(pure) fn occ_wide_us_to_bin(us:int) -> int =
  us < 64 ? us :
  (us < 1088 ? (64 + ((us - 64) / 16)) :
  (us < 17472 ? (128 + ((us - 1088) / 256)) :
  (let b = 192 + ((us - 17472) / 2048) in b > 255 ? 255 : b)));

/// Maps a histogram bin index back to its microsecond bucket bound.
fn occ_wide_bin_to_us(bin:int) -> int =
  bin < 64 ? bin :
  (bin < 128 ? (64 + ((bin - 64) * 16)) :
  (bin < 192 ? (1088 + ((bin - 128) * 256)) :
   (17472 + ((bin - 192) * 2048))));

/// Increments the histogram bin for a measured latency sample.
effect(mmap) fn occ_hist_add(b:int, dt_ns:int) -> int =
  let us = dt_ns <= 0 ? 0 : (dt_ns / 1000) in
  let prev_max = occ_rd_u64(b, 249048) in
  let wm = us > prev_max ? occ_wr_u64(b, 249048, us) : 0 in
  let bin = occ_wide_us_to_bin(us) in
  let off = 247000 + (bin * 8) in
  occ_wr_u64(b + (wm & 0), off, occ_rd_u64(b, off) + 1);

/// Accumulates histogram bin counts toward a target percentile.
effect(mmap) fn occ_hist_pct_step(st:int, bin:int, ctx:int) -> int =
  let found = (st >> 40) & 1 in
  found == 1 ? st :
  (let b = occ_rd_u64(ctx, 0) in
   let target = occ_rd_u64(ctx, 8) in
   let cum = (st & 4294967295) + occ_rd_u64(b, 247000 + (bin * 8)) in
   cum >= target ? ((1 << 40) | (bin << 32) | cum) : cum);

/// Computes the approximate percentile latency from the histogram.
effect(mmap) fn occ_hist_pct(b:int, target:int) -> int =
  let ctx = b + 243712 in
  let w0 = occ_wr_u64(ctx, 0, b) in
  let w1 = occ_wr_u64(ctx, 8, target) in
  let res = iterate(occ_hist_pct_step, 256, 0, ctx + ((w0 + w1) & 0)) in
  occ_wide_bin_to_us((res >> 32) & 255);

/// Emits one reversed decimal digit during u64 formatting.
effect(mmap) fn occ_dec_rev_step(st:int, _i:int, tmp:int) -> int =
  let done = (st >> 48) & 1 in
  done == 1 ? st :
  (let cnt = (st >> 40) & 255 in
   let v = st & 1099511627775 in
   let _w = buf_set_byte(tmp, cnt, 48 + (v % 10)) in
   let nv = v / 10 in
   nv == 0 ? ((1 << 48) | ((cnt + 1) << 40)) : (((cnt + 1) << 40) | nv));

/// Copies one formatted decimal digit into the output buffer.
effect(mmap) fn occ_dec_emit_step(pos:int, i:int, ctx:int) -> int =
  let dst = occ_rd_u64(ctx, 0) in
  let tmp = occ_rd_u64(ctx, 8) in
  let cnt = occ_rd_u64(ctx, 16) in
  occ_put_byte(dst, pos, buf_byte(tmp, cnt - 1 - i));

/// Formats an unsigned 64-bit integer as decimal ASCII into buf.
effect(mmap) fn occ_put_u64_dec(b:int, dst:int, pos:int, n:int) -> int =
  n == 0 ? occ_put_byte(dst, pos, 48) :
  (let tmp = b + 246312 in
   let st = iterate(occ_dec_rev_step, 20, n & 1099511627775, tmp) in
   let cnt = (st >> 40) & 255 in
   let ctx = b + 243712 in
   let w0 = occ_wr_u64(ctx, 0, dst) in
   let w1 = occ_wr_u64(ctx, 8, tmp) in
   let w2 = occ_wr_u64(ctx, 16, cnt) in
   iterate(occ_dec_emit_step, cnt, pos, ctx + ((w0 + w1 + w2) & 0)));

/// Runs one disjoint-key iteration of the swarm-1000 benchmark.
effect(mmap, clock_gettime) fn occ_bench_disjoint_step(st:int, i:int, b:int) -> int =
  let sym = 2001 + i in
  let sh = occ_shard_id(sym, 63) in
  let t0 = occ_now_ns(b) in
  let rc = occ_acquire_sha(b, sh, sym, i + 1, 100, 120, b + 3472) in
  let t1 = occ_now_ns(b) in
  let _h = occ_hist_add(b, t1 - t0) in
  let _t = rc == 0 ? occ_tel_inc(b, sh, 0) : occ_tel_inc(b, sh, 8) in
  rc != 0 ? (st + 1) : st;

/// Runs one skewed-key iteration of the swarm-1000 benchmark.
effect(mmap, clock_gettime) fn occ_bench_skewed_step(st:int, i:int, b:int) -> int =
  let t0 = occ_now_ns(b) in
  let rc = (i % 10 == 0) ?
    (let sh = occ_shard_id(7001, 63) in
     let ep = occ_rd_u64(b, 245536) in
     let br = occ_contract_bump(b, sh, 7001, ep, 8, b + 245600) in
     let _we = br == 0 ? occ_wr_u64(b, 245536, ep + 1) : 0 in
     let _tb = br == 0 ? occ_tel_inc(b, sh, 16) : 0 in
     let _cb = br == 0 ? occ_wr_u64(b, 245528, occ_rd_u64(b, 245528) + 1) : 0 in
     br) :
  (i < 500 ?
    (let sh = occ_shard_id(7002, 63) in
     let ar = occ_acquire_sha(b, sh, 7002, 10000 + i, 100, 120, b + 3472) in
     let _th = ar != 0 ? occ_tel_inc(b, sh, 8) : occ_tel_inc(b, sh, 0) in
     let _ch = ar != 0 ? occ_wr_u64(b, 245520, occ_rd_u64(b, 245520) + 1) : 0 in
     ar) :
    (let sym = 4001 + i in
     let sh = occ_shard_id(sym, 63) in
     let ar = occ_acquire_sha(b, sh, sym, 20000 + i, 100, 120, b + 3472) in
     let _td = ar == 0 ? occ_tel_inc(b, sh, 0) : occ_tel_inc(b, sh, 8) in
     ar)) in
  let t1 = occ_now_ns(b) in
  let _h = occ_hist_add(b, t1 - t0) in
  st + (rc & 0);

/// Executes the swarm-1000 OCC throughput and latency benchmark.
effect(mmap, fs_rw, clock_gettime) fn occ_run_swarm1000_bench(b:int) -> int =
  let ih = occ_init_shard_heads(b) in
  let tr = occ_tel_reset(b + (ih & 0)) in
  let zh = occ_fill_byte(b + (tr & 0), b + 245000, 0, 568) in
  let zw = occ_fill_byte(b + (zh & 0), b + 247000, 0, 2056) in
  let f0 = occ_fill_byte(b + (zh & 0), b + 3472, 48, 64) in
  let pay = b + 3700 in
  let p0 = occ_init_payload(pay, 88) in
  let hs = occ_sha256_hex(b + ((f0 + p0) & 0), pay, 4, b + 245600) in
  let t_start = occ_now_ns(b + (hs & 0)) in
  let d_conf = iterate(occ_bench_disjoint_step, 1000, 0, b) in
  let _sk = iterate(occ_bench_skewed_step, 1000, 0, b) in
  let t_end = occ_now_ns(b) in
  let elapsed_ns = (t_end - t_start) > 0 ? (t_end - t_start) : 1 in
  let tps = (2000 * 1000000000) / elapsed_ns in
  let h_conf = occ_rd_u64(b, 245520) in
  let bumps = occ_rd_u64(b, 245528) in
  let hot_sh = iterate(occ_tel_hot_shard_step, 64, 0, b) & 63 in
  let p50 = occ_hist_pct(b, 1000) in
  let p95 = occ_hist_pct(b, 1900) in
  let p99 = occ_hist_pct(b, 1980) in
  let p999 = occ_hist_pct(b, 1998) in
  let max_us = occ_rd_u64(b, 249048) in
  let sl = iterate(occ_pack_shard_head_step, 64, 0, b) in
  let th = b + 245700 in
  let _hth = occ_compute_tree_head_hex(b + (sl & 0), th) in
  (d_conf != 0 || bumps != 100 || h_conf != 449) ? 71 :
  (let o = b + 245800 in
   let q33_u0 = occ_put_u64(o, 0, 8247280737127965307, 8) in
   let q33_u1 = occ_put_u64(o, q33_u0, 2478225967503140213, 8) in
   let q33_u2 = occ_put_u64(o, q33_u1, 3561628643261358650, 8) in
   let q33_u3 = occ_put_u64(o, q33_u2, 8679599954797277232, 8) in
   let q33 = occ_put_u64(o, q33_u3, 14882, 2) in
   let q34 = occ_put_u64_dec(b, o, q33, 2000) in
   let q43_u0 = occ_put_u64(o, q34, 2478790069601968684, 8) in
   let q43 = occ_put_u64(o, q43_u0, 58, 1) in
   let q44 = occ_put_u64_dec(b, o, q43, d_conf) in
   let q53_u0 = occ_put_u64(o, q44, 2478790069602230828, 8) in
   let q53 = occ_put_u64(o, q53_u0, 58, 1) in
   let q54 = occ_put_u64_dec(b, o, q53, h_conf) in
   let q63_u0 = occ_put_u64(o, q54, 2482451435034386988, 8) in
   let q63 = occ_put_u64(o, q63_u0, 58, 1) in
   let q64 = occ_put_u64_dec(b, o, q63, bumps) in
   let q74_u0 = occ_put_u64(o, q64, 7526464355956171308, 8) in
   let q74 = occ_put_u64(o, q74_u0, 14882, 2) in
   let q75 = occ_put_u64_dec(b, o, q74, hot_sh) in
   let q82 = occ_put_u64(o, q75, 16363139099533868, 7) in
   let q83 = occ_put_u64_dec(b, o, q82, p50) in
   let q90 = occ_put_u64(o, q83, 16363160641479212, 7) in
   let q91 = occ_put_u64_dec(b, o, q90, p95) in
   let q98 = occ_put_u64(o, q91, 16363177821348396, 7) in
   let q99 = occ_put_u64_dec(b, o, q98, p99) in
   let q99h = occ_put_u64(o, q99, 4188973521347551788, 8) in
   let q99i = occ_put_u64_dec(b, o, q99h, p999) in
   let q99p = occ_put_u64(o, q99i, 16363449075180076, 7) in
   let q99q = occ_put_u64_dec(b, o, q99p, max_us) in
   let q106 = occ_put_u64(o, q99q, 16363427852460588, 7) in
   let q107 = occ_put_u64_dec(b, o, q106, tps) in
   let q114 = occ_put_u64(o, q107, 9634068663902764, 7) in
   let cth = occ_copy_bytes(b, o + q114, th, 64) in
   let q115 = q114 + 64 + (cth & 0) in
   let q116 = occ_put_byte(o, q115, 34) in
   let q117 = occ_put_byte(o, q116, 125) in
   let q118 = occ_put_byte(o, q117, 10) in
   let nw = sys_write(1, o, q118) in
   nw == q118 ? 0 : 6);


// ---- v12: Snapshot Export/Import ("GSSNAP01") + Cross-Epoch GC ----
// Header format (80 B fixed):
//   +0  .. +7  : magic "GSSNAP01" (8 B)
//   +8  .. +15 : rec_count (u64 LE)
//   +16 .. +79 : SHA-256 lowercase hex digest over payload (64 B)
// Payload: rec_count * 176 B canonical WAL lines (2-pass per shard preserving TREE_HEAD)

/// Checks whether argv[1] equals --snapshot-export.
effect(mmap) fn occ_is_snapshot_export(p:int) -> int =
  // "--snapshot-export" (17 bytes + NUL)
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 115 &&
   buf_byte(p, 3) == 110 && buf_byte(p, 4) == 97 && buf_byte(p, 5) == 112 &&
   buf_byte(p, 6) == 115 && buf_byte(p, 7) == 104 && buf_byte(p, 8) == 111 &&
   buf_byte(p, 9) == 116 && buf_byte(p, 10) == 45 && buf_byte(p, 11) == 101 &&
   buf_byte(p, 12) == 120 && buf_byte(p, 13) == 112 && buf_byte(p, 14) == 111 &&
   buf_byte(p, 15) == 114 && buf_byte(p, 16) == 116 && buf_byte(p, 17) == 0) ? 1 : 0;

/// Checks whether argv[1] equals --snapshot-import.
effect(mmap) fn occ_is_snapshot_import(p:int) -> int =
  // "--snapshot-import" (17 bytes + NUL)
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 115 &&
   buf_byte(p, 3) == 110 && buf_byte(p, 4) == 97 && buf_byte(p, 5) == 112 &&
   buf_byte(p, 6) == 115 && buf_byte(p, 7) == 104 && buf_byte(p, 8) == 111 &&
   buf_byte(p, 9) == 116 && buf_byte(p, 10) == 45 && buf_byte(p, 11) == 105 &&
   buf_byte(p, 12) == 109 && buf_byte(p, 13) == 112 && buf_byte(p, 14) == 111 &&
   buf_byte(p, 15) == 114 && buf_byte(p, 16) == 116 && buf_byte(p, 17) == 0) ? 1 : 0;

/// Checks whether argv[1] equals --cross-epoch-gc-selftest.
effect(mmap) fn occ_is_cross_epoch_gc_selftest(p:int) -> int =
  // "--cross-epoch-gc-selftest" (25 bytes + NUL)
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 99 &&
   buf_byte(p, 3) == 114 && buf_byte(p, 4) == 111 && buf_byte(p, 5) == 115 &&
   buf_byte(p, 6) == 115 && buf_byte(p, 7) == 45 && buf_byte(p, 8) == 101 &&
   buf_byte(p, 9) == 112 && buf_byte(p, 10) == 111 && buf_byte(p, 11) == 99 &&
   buf_byte(p, 12) == 104 && buf_byte(p, 13) == 45 && buf_byte(p, 14) == 103 &&
   buf_byte(p, 15) == 99 && buf_byte(p, 16) == 45 && buf_byte(p, 17) == 115 &&
   buf_byte(p, 18) == 101 && buf_byte(p, 19) == 108 && buf_byte(p, 20) == 102 &&
   buf_byte(p, 21) == 116 && buf_byte(p, 22) == 101 && buf_byte(p, 23) == 115 &&
   buf_byte(p, 24) == 116 && buf_byte(p, 25) == 0) ? 1 : 0;

/// Writes the snapshot file magic header into buf.
effect(mmap) fn occ_snap_write_magic(hdr:int) -> int =
  let p6 = occ_put_u64(hdr, 0, 13599040299291463, 7) in
  occ_put_byte(hdr, p6, 49);

/// Validates the snapshot file magic header bytes.
effect(mmap) fn occ_snap_magic_ok(hdr:int) -> int =
  (buf_byte(hdr, 0) == 71 && buf_byte(hdr, 1) == 83 &&
   buf_byte(hdr, 2) == 83 && buf_byte(hdr, 3) == 78 &&
   buf_byte(hdr, 4) == 65 && buf_byte(hdr, 5) == 80 &&
   buf_byte(hdr, 6) == 48 && buf_byte(hdr, 7) == 49) ? 1 : 0;

/// Exports the full OCC shard table to a snapshot file.
effect(mmap, fs_rw, fs_ro) fn occ_run_snapshot_export(b:int, path_ptr:int) -> int =
  let ih = occ_init_shard_heads(b) in
  let base_ptr = b + 3472 in
  let f0 = occ_fill_byte(b + (ih & 0), base_ptr, 48, 64) in
  let pay = b + 3700 in
  let p0 = occ_init_payload(pay, 91) in
  let sha = b + 3720 in
  let hs = occ_sha256_hex(b + ((f0 + p0) & 0), pay, 4, sha) in
  // Populate deterministic multi-shard state: 2 Tier-1 commits + 1 Tier-2 contract-bump
  let s1 = occ_shard_id(101, 63) in
  let s2 = occ_shard_id(102, 63) in
  let sc = occ_shard_id(5001, 63) in
  let wb = b + 17825792 in
  let l1 = occ_append_wal_line(b + (hs & 0), wb + 80, 0, 101, base_ptr, sha) in
  let l2 = occ_append_wal_line(b, wb + 80, l1, 102, base_ptr, sha) in
  let meta = b + 240336 in
  let m0 = occ_encode_bump_meta64(b, meta, 3, 21) in
  let l3 = occ_append_wal_line(b + (m0 & 0), wb + 80, l2, 2147488649, meta, sha) in
  // Apply to compute canonical TREE_HEAD
  let _a1 = occ_apply_data_line(b, wb + 80, 101) in
  let _a2 = occ_apply_data_line(b, wb + 80 + 176, 102) in
  let _a3 = occ_apply_data_line(b, wb + 80 + 352, 2147488649) in
  // Build 80 B header: "GSSNAP01" + count(3) + sha256(payload)
  let hm = occ_snap_write_magic(wb) in
  let hc = occ_wr_u64(wb + (hm & 0), 8, 3) in
  let ctx = b + 2320 in
  let i0 = s256_init(ctx) in
  let u0 = s256_update(ctx + (i0 & 0), wb + 80, l3) in
  let fn0 = s256_final_hex(ctx + (u0 & 0)) in
  let cs = occ_copy_bytes(b + ((hc + fn0) & 0), wb + 16, ctx + 240, 64) in
  let wrc = occ_wal_write_atomic(b + (cs & 0), path_ptr, wb, 80 + l3) in
  wrc != 0 ? wrc : occ_emit_tree_head(b, 1);

/// Imports and validates a full OCC snapshot file.
effect(mmap, fs_rw, fs_ro) fn occ_run_snapshot_import(b:int, path_ptr:int) -> int =
  let ih = occ_init_shard_heads(b) in
  let fd = sys_openat(0 - 100, path_ptr, 524288, 0) in
  fd < 0 ? 6 :
  (let rbuf = b + 17825792 in
   let nr = sys_read(fd, rbuf, 1048576) in
   let cl = sys_close(fd) in
   (cl < 0 || nr < 80) ? 6 :
   (occ_snap_magic_ok(rbuf + (ih & 0)) == 0 ? 6 :
    (let rec_cnt = occ_rd_u64(rbuf, 8) in
     let exp_len = 80 + (rec_cnt * 176) in
     (rec_cnt == 0 || rec_cnt > 4096 || nr != exp_len) ? 6 :
     (let ctx = b + 2320 in
      let i0 = s256_init(ctx) in
      let u0 = s256_update(ctx + (i0 & 0), rbuf + 80, rec_cnt * 176) in
      let fn0 = s256_final_hex(ctx + (u0 & 0)) in
      occ_eq_bytes(b + (fn0 & 0), rbuf + 16, ctx + 240, 64) == 0 ? 8 :
      (let rctx = b + 2160 in
       let w0 = occ_wr_u64(rctx, 0, b) in
       let w1 = occ_wr_u64(rctx, 8, rbuf + 80) in
       let w2 = occ_wr_u64(rctx, 16, rec_cnt) in
       let rc = iterate(occ_replay_step, rec_cnt, 0, rctx + ((w0 + w1 + w2) & 0)) in
       rc != 0 ? rc :
       (let sc = occ_shard_id(5001, 63) in
        (occ_get_tier(b, sc, 5001) != 2 || occ_get_epoch(b, sc, 5001) != 3 || occ_get_blast_deps(b, sc, 5001) != 21) ? 10 :
        occ_emit_tree_head(b, 1)))))));

/// Garbage-collects one expired tombstone slot if below watermark.
effect(mmap) fn occ_gc_tombstone_slot_step(gc_cnt:int, idx:int, ctx:int) -> int =
  let b = occ_rd_u64(ctx, 0) in
  let sh = occ_rd_u64(ctx, 8) in
  let now_tick = occ_rd_u64(ctx, 16) in
  let sp = occ_slot_ptr(b, sh, idx) in
  let sym = occ_rd_u64(sp, 0) in
  let st = occ_rd_u64(sp, 32) in
  let exp = occ_rd_u64(sp, 16) in
  // Reclaim expired Tier-1 lease tombstones completely (sym_id = 0)
  (sym != 0 && st == 1 && now_tick >= exp) ?
    (let w0 = occ_wr_u64(sp, 0, 0) in
     let w1 = occ_wr_u64(sp, 8, 0) in
     let w2 = occ_wr_u64(sp, 16, 0) in
     let w3 = occ_wr_u64(sp, 24, 0) in
     let w4 = occ_wr_u64(sp, 32, 0) in
     let w5 = occ_wr_u64(sp, 40, 0) in
     gc_cnt + 1 + ((w0 + w1 + w2 + w3 + w4 + w5) & 0)) :
    gc_cnt;

/// Runs tombstone GC across all slots in a shard.
effect(mmap) fn occ_gc_tombstone_shard_step(gc_cnt:int, sh:int, ctx:int) -> int =
  let wsh = occ_wr_u64(ctx, 8, sh) in
  iterate(occ_gc_tombstone_slot_step, 1024, gc_cnt, ctx + (wsh & 0));

/// Runs the cross-epoch tombstone garbage-collection selftest.
effect(mmap) fn occ_run_cross_epoch_gc_selftest(b:int) -> int =
  let ih = occ_init_shard_heads(b) in
  let base_ptr = b + 3472 in
  let f0 = occ_fill_byte(b + (ih & 0), base_ptr, 48, 64) in
  let pay = b + 3700 in
  let p0 = occ_init_payload(pay, 92) in
  let sha = b + 3720 in
  let hs = occ_sha256_hex(b + ((f0 + p0) & 0), pay, 4, sha) in
  // 1 committed Tier-2 contract-bump + 2 expired lease tombstones + 1 active lease
  let sc = occ_shard_id(8001, 63) in
  let s1 = occ_shard_id(801, 63) in
  let s2 = occ_shard_id(802, 63) in
  let s3 = occ_shard_id(803, 63) in
  let cb = occ_contract_bump(b + (hs & 0), sc, 8001, 0, 14, sha) in
  let a1 = occ_acquire_sha(b, s1, 801, 1, 10, 5, base_ptr) in
  let a2 = occ_acquire_sha(b, s2, 802, 2, 10, 5, base_ptr) in
  let a3 = occ_acquire_sha(b, s3, 803, 3, 10, 200, base_ptr) in
  let sl1 = iterate(occ_pack_shard_head_step, 64, 0, b) in
  let th_before = b + 244032 in
  let _hb = occ_compute_tree_head_hex(b + (sl1 & 0), th_before) in
  let ctx = b + 243712 in
  let w0 = occ_wr_u64(ctx, 0, b) in
  let w1 = occ_wr_u64(ctx, 8, 0) in
  let w2 = occ_wr_u64(ctx, 16, 50) in
  let gced = iterate(occ_gc_tombstone_shard_step, 64, 0, ctx + ((w0 + w1 + w2) & 0)) in
  let sl2 = iterate(occ_pack_shard_head_step, 64, 0, b) in
  let th_after = b + 244096 in
  let _ha = occ_compute_tree_head_hex(b + (sl2 & 0), th_after) in
  (cb != 0 || a1 != 0 || a2 != 0 || a3 != 0) ? 81 :
  (gced != 2 ? 82 :
  ((occ_get_state(b, s3, 803) != 1 || occ_get_epoch(b, sc, 8001) != 1 || occ_get_blast_deps(b, sc, 8001) != 14) ? 83 :
  (occ_eq_bytes(b, th_before, th_after, 64) != 1 ? 84 : 0)));


// =========================================================================
// 0013: Incremental Delta-Snapshot (GSSNAP02) + Adaptive Backpressure (429)
// =========================================================================
/// Checks whether argv[1] equals --delta-export.
effect(mmap) fn occ_is_delta_export(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 &&
   buf_byte(p, 2) == 100 && buf_byte(p, 3) == 101 && buf_byte(p, 4) == 108 &&
   buf_byte(p, 5) == 116 && buf_byte(p, 6) == 97 && buf_byte(p, 7) == 45 &&
   buf_byte(p, 8) == 101 && buf_byte(p, 9) == 120 && buf_byte(p, 10) == 112 &&
   buf_byte(p, 11) == 111 && buf_byte(p, 12) == 114 && buf_byte(p, 13) == 116 &&
   buf_byte(p, 14) == 0) ? 1 : 0;

/// Checks whether argv[1] equals --delta-import.
effect(mmap) fn occ_is_delta_import(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 &&
   buf_byte(p, 2) == 100 && buf_byte(p, 3) == 101 && buf_byte(p, 4) == 108 &&
   buf_byte(p, 5) == 116 && buf_byte(p, 6) == 97 && buf_byte(p, 7) == 45 &&
   buf_byte(p, 8) == 105 && buf_byte(p, 9) == 109 && buf_byte(p, 10) == 112 &&
   buf_byte(p, 11) == 111 && buf_byte(p, 12) == 114 && buf_byte(p, 13) == 116 &&
   buf_byte(p, 14) == 0) ? 1 : 0;

/// Checks whether argv[1] equals --snapshot-full-delta.
effect(mmap) fn occ_is_snapshot_full_delta(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 &&
   buf_byte(p, 2) == 115 && buf_byte(p, 3) == 110 && buf_byte(p, 4) == 97 &&
   buf_byte(p, 5) == 112 && buf_byte(p, 6) == 115 && buf_byte(p, 7) == 104 &&
   buf_byte(p, 8) == 111 && buf_byte(p, 9) == 116 && buf_byte(p, 10) == 45 &&
   buf_byte(p, 11) == 102 && buf_byte(p, 12) == 117 && buf_byte(p, 13) == 108 &&
   buf_byte(p, 14) == 108 && buf_byte(p, 15) == 45 && buf_byte(p, 16) == 112 &&
   buf_byte(p, 17) == 108 && buf_byte(p, 18) == 117 && buf_byte(p, 19) == 115 &&
   buf_byte(p, 20) == 45 && buf_byte(p, 21) == 100 && buf_byte(p, 22) == 101 &&
   buf_byte(p, 23) == 108 && buf_byte(p, 24) == 116 && buf_byte(p, 25) == 97 &&
   buf_byte(p, 26) == 0) ? 1 : 0;

/// Checks whether argv[1] equals --backpressure-selftest.
effect(mmap) fn occ_is_backpressure_selftest(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 &&
   buf_byte(p, 2) == 98 && buf_byte(p, 3) == 97 && buf_byte(p, 4) == 99 &&
   buf_byte(p, 5) == 107 && buf_byte(p, 6) == 112 && buf_byte(p, 7) == 114 &&
   buf_byte(p, 8) == 101 && buf_byte(p, 9) == 115 && buf_byte(p, 10) == 115 &&
   buf_byte(p, 11) == 117 && buf_byte(p, 12) == 114 && buf_byte(p, 13) == 101 &&
   buf_byte(p, 14) == 45 && buf_byte(p, 15) == 115 && buf_byte(p, 16) == 101 &&
   buf_byte(p, 17) == 108 && buf_byte(p, 18) == 102 && buf_byte(p, 19) == 116 &&
   buf_byte(p, 20) == 101 && buf_byte(p, 21) == 115 && buf_byte(p, 22) == 116 &&
   buf_byte(p, 23) == 0) ? 1 : 0;

/// Writes the delta-snapshot magic header into buf.
effect(mmap) fn occ_delta_write_magic(hdr:int) -> int =
  let w0 = buf_set_byte(hdr, 0, 71) in
  let w1 = buf_set_byte(hdr, 1, 83) in
  let w2 = buf_set_byte(hdr, 2, 83) in
  let w3 = buf_set_byte(hdr, 3, 78) in
  let w4 = buf_set_byte(hdr, 4, 65) in
  let w5 = buf_set_byte(hdr, 5, 80) in
  let w6 = buf_set_byte(hdr, 6, 48) in
  let w7 = buf_set_byte(hdr, 7, 50) in
  (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7) & 0;

/// Validates the delta-snapshot magic header bytes.
effect(mmap) fn occ_delta_magic_ok(hdr:int) -> int =
  (buf_byte(hdr, 0) == 71 && buf_byte(hdr, 1) == 83 &&
   buf_byte(hdr, 2) == 83 && buf_byte(hdr, 3) == 78 &&
   buf_byte(hdr, 4) == 65 && buf_byte(hdr, 5) == 80 &&
   buf_byte(hdr, 6) == 48 && buf_byte(hdr, 7) == 50) ? 1 : 0;

/// Runs the combined full-snapshot plus delta replay flow.
effect(mmap, fs_rw, fs_ro) fn occ_run_snapshot_full_plus_delta(b:int, path_ptr:int) -> int =
  let ih = occ_init_shard_heads(b) in
  let base_ptr = b + 3472 in
  let f0 = occ_fill_byte(b + (ih & 0), base_ptr, 48, 64) in
  let pay = b + 3700 in
  let p0 = occ_init_payload(pay, 91) in
  let sha = b + 3720 in
  let hs = occ_sha256_hex(b + ((f0 + p0) & 0), pay, 4, sha) in
  let wb = b + 17825792 in
  let l1 = occ_append_wal_line(b + (hs & 0), wb + 80, 0, 101, base_ptr, sha) in
  let l2 = occ_append_wal_line(b, wb + 80, l1, 102, base_ptr, sha) in
  let meta1 = b + 240336 in
  let m1 = occ_encode_bump_meta64(b, meta1, 3, 21) in
  let l3 = occ_append_wal_line(b + (m1 & 0), wb + 80, l2, 2147488649, meta1, sha) in
  let l4 = occ_append_wal_line(b, wb + 80, l3, 103, base_ptr, sha) in
  let meta2 = b + 240400 in
  let m2 = occ_encode_bump_meta64(b, meta2, 4, 9) in
  let l5 = occ_append_wal_line(b + (m2 & 0), wb + 80, l4, 2147488650, meta2, sha) in
  let _a1 = occ_apply_data_line(b, wb + 80, 101) in
  let _a2 = occ_apply_data_line(b, wb + 80 + 176, 102) in
  let _a3 = occ_apply_data_line(b, wb + 80 + 352, 2147488649) in
  let _a4 = occ_apply_data_line(b, wb + 80 + 528, 103) in
  let _a5 = occ_apply_data_line(b, wb + 80 + 704, 2147488650) in
  let hm = occ_snap_write_magic(wb) in
  let hc = occ_wr_u64(wb + (hm & 0), 8, 5) in
  let ctx = b + 2320 in
  let i0 = s256_init(ctx) in
  let u0 = s256_update(ctx + (i0 & 0), wb + 80, l5) in
  let fn0 = s256_final_hex(ctx + (u0 & 0)) in
  let cs = occ_copy_bytes(b + ((hc + fn0) & 0), wb + 16, ctx + 240, 64) in
  let wrc = occ_wal_write_atomic(b + (cs & 0), path_ptr, wb, 80 + l5) in
  wrc != 0 ? wrc : occ_emit_tree_head(b, 1);

/// Exports modified slots since a base epoch as a delta file.
effect(mmap, fs_rw, fs_ro) fn occ_run_delta_export(b:int, base_path:int, delta_path:int) -> int =
  let ih = occ_init_shard_heads(b) in
  let base_ptr = b + 3472 in
  let f0 = occ_fill_byte(b + (ih & 0), base_ptr, 48, 64) in
  let pay = b + 3700 in
  let p0 = occ_init_payload(pay, 91) in
  let sha = b + 3720 in
  let hs = occ_sha256_hex(b + ((f0 + p0) & 0), pay, 4, sha) in
  let wb = b + 17825792 in
  let l1 = occ_append_wal_line(b + (hs & 0), wb + 80, 0, 101, base_ptr, sha) in
  let l2 = occ_append_wal_line(b, wb + 80, l1, 102, base_ptr, sha) in
  let meta1 = b + 240336 in
  let m1 = occ_encode_bump_meta64(b, meta1, 3, 21) in
  let l3 = occ_append_wal_line(b + (m1 & 0), wb + 80, l2, 2147488649, meta1, sha) in
  let _a1 = occ_apply_data_line(b, wb + 80, 101) in
  let _a2 = occ_apply_data_line(b, wb + 80 + 176, 102) in
  let _a3 = occ_apply_data_line(b, wb + 80 + 352, 2147488649) in
  let hm = occ_snap_write_magic(wb) in
  let hc = occ_wr_u64(wb + (hm & 0), 8, 3) in
  let ctx = b + 2320 in
  let i0 = s256_init(ctx) in
  let u0 = s256_update(ctx + (i0 & 0), wb + 80, l3) in
  let fn0 = s256_final_hex(ctx + (u0 & 0)) in
  let cs = occ_copy_bytes(b + ((hc + fn0) & 0), wb + 16, ctx + 240, 64) in
  let wrc1 = occ_wal_write_atomic(b + (cs & 0), base_path, wb, 80 + l3) in
  wrc1 != 0 ? wrc1 :
  (let slb = iterate(occ_pack_shard_head_step, 64, 0, b) in
   let base_th = b + 251024 in
   let _bth = occ_compute_tree_head_hex(b + (slb & 0), base_th) in
   let db = b + 18874368 in
   let d1 = occ_append_wal_line(b, db + 160, 0, 103, base_ptr, sha) in
   let meta2 = b + 240400 in
   let m2 = occ_encode_bump_meta64(b, meta2, 4, 9) in
   let d2 = occ_append_wal_line(b + (m2 & 0), db + 160, d1, 2147488650, meta2, sha) in
   let _a4 = occ_apply_data_line(b, db + 160, 103) in
   let _a5 = occ_apply_data_line(b, db + 160 + 176, 2147488650) in
   let dm = occ_delta_write_magic(db) in
   let dbs = occ_wr_u64(db + (dm & 0), 8, 3) in
   let dns = occ_wr_u64(db + (dbs & 0), 16, 5) in
   let drc = occ_wr_u64(db + (dns & 0), 24, 2) in
   let cth = occ_copy_bytes(b + (drc & 0), db + 32, base_th, 64) in
   let di0 = s256_init(ctx + (cth & 0)) in
   let du0 = s256_update(ctx + (di0 & 0), db + 160, d2) in
   let dfn = s256_final_hex(ctx + (du0 & 0)) in
   let csh = occ_copy_bytes(b + (dfn & 0), db + 96, ctx + 240, 64) in
   let wrc2 = occ_wal_write_atomic(b + (csh & 0), delta_path, db, 160 + d2) in
   wrc2 != 0 ? wrc2 : occ_emit_tree_head(b, 1));

/// Applies a validated delta snapshot onto the current table.
effect(mmap, fs_rw, fs_ro) fn occ_run_delta_import(b:int, base_path:int, delta_path:int) -> int =
  let ih = occ_init_shard_heads(b) in
  let fd1 = sys_openat(0 - 100, base_path, 524288, 0) in
  fd1 < 0 ? 6 :
  (let rbuf = b + 17825792 in
   let nr1 = sys_read(fd1, rbuf, 1048576) in
   let cl1 = sys_close(fd1) in
   (cl1 < 0 || nr1 < 80 || occ_snap_magic_ok(rbuf + (ih & 0)) == 0) ? 6 :
   (let base_cnt = occ_rd_u64(rbuf, 8) in
    let base_exp = 80 + (base_cnt * 176) in
    (base_cnt == 0 || base_cnt > 4096 || nr1 != base_exp) ? 6 :
    (let ctx = b + 2320 in
     let i0 = s256_init(ctx) in
     let u0 = s256_update(ctx + (i0 & 0), rbuf + 80, base_cnt * 176) in
     let fn0 = s256_final_hex(ctx + (u0 & 0)) in
     occ_eq_bytes(b + (fn0 & 0), rbuf + 16, ctx + 240, 64) == 0 ? 8 :
     (let rctx = b + 2160 in
      let w0 = occ_wr_u64(rctx, 0, b) in
      let w1 = occ_wr_u64(rctx, 8, rbuf + 80) in
      let w2 = occ_wr_u64(rctx, 16, base_cnt) in
      let rc1 = iterate(occ_replay_step, base_cnt, 0, rctx + ((w0 + w1 + w2) & 0)) in
      rc1 != 0 ? rc1 :
      (let slb = iterate(occ_pack_shard_head_step, 64, 0, b) in
       let actual_base_th = b + 251024 in
       let _ath = occ_compute_tree_head_hex(b + (slb & 0), actual_base_th) in
       let fd2 = sys_openat(0 - 100, delta_path, 524288, 0) in
       fd2 < 0 ? 6 :
       (let db = b + 18874368 in
        let nr2 = sys_read(fd2, db, 1048576) in
        let cl2 = sys_close(fd2) in
        (cl2 < 0 || nr2 < 160 || occ_delta_magic_ok(db) == 0) ? 6 :
        (let d_base_seq = occ_rd_u64(db, 8) in
         let d_new_seq = occ_rd_u64(db, 16) in
         let d_cnt = occ_rd_u64(db, 24) in
         let d_exp = 160 + (d_cnt * 176) in
         (d_cnt == 0 || d_cnt > 4096 || nr2 != d_exp || d_new_seq < d_base_seq || (d_base_seq + d_cnt) != d_new_seq) ? 6 :
         ((d_base_seq != base_cnt || occ_eq_bytes(b, db + 32, actual_base_th, 64) == 0) ? 7 :
          (let di0 = s256_init(ctx) in
           let du0 = s256_update(ctx + (di0 & 0), db + 160, d_cnt * 176) in
           let dfn = s256_final_hex(ctx + (du0 & 0)) in
           occ_eq_bytes(b + (dfn & 0), db + 96, ctx + 240, 64) == 0 ? 8 :
           (let dw0 = occ_wr_u64(rctx, 0, b) in
            let dw1 = occ_wr_u64(rctx, 8, db + 160) in
            let dw2 = occ_wr_u64(rctx, 16, d_cnt) in
            let rc2 = iterate(occ_replay_step, d_cnt, 0, rctx + ((dw0 + dw1 + dw2) & 0)) in
            rc2 != 0 ? rc2 :
            (let sc1 = occ_shard_id(5001, 63) in
             let sc2 = occ_shard_id(5002, 63) in
             (occ_get_tier(b, sc1, 5001) != 2 || occ_get_epoch(b, sc1, 5001) != 3 ||
              occ_get_tier(b, sc2, 5002) != 2 || occ_get_epoch(b, sc2, 5002) != 4 ||
              occ_get_blast_deps(b, sc2, 5002) != 9) ? 10 :
             occ_emit_tree_head(b, 1))))))))))));

/// Resets the EWMA backpressure controller state.
effect(mmap) fn occ_bp_reset(b:int) -> int =
  occ_fill_byte(b, b + 250000, 0, 1024);

/// Returns the current EWMA contention estimate.
effect(mmap) fn occ_bp_get_ewma(b:int, sh:int) -> int =
  occ_rd_u64(b + 250000, (sh & 63) * 8);

/// Returns the total count of shed requests.
effect(mmap) fn occ_bp_get_shed(b:int, sh:int) -> int =
  occ_rd_u64(b + 250512, (sh & 63) * 8);

/// Updates the EWMA contention estimate with a new observation.
effect(mmap) fn occ_bp_update(b:int, sh:int, contended:int) -> int =
  let o = (sh & 63) * 8 in
  let old = occ_rd_u64(b + 250000, o) in
  let sample = contended != 0 ? 1000 : 0 in
  let next = ((old * 3) + sample) / 4 in
  let _w = occ_wr_u64(b + 250000, o, next) in
  next;

/// Applies backpressure admission control returning 1 (admit) or 0 (shed).
effect(mmap) fn occ_bp_admit(b:int, sh:int, thresh:int) -> int =
  let ew = occ_bp_get_ewma(b, sh) in
  ew >= thresh ?
    (let o = (sh & 63) * 8 in
     let sc = occ_rd_u64(b + 250512, o) in
     let _w = occ_wr_u64(b + 250512, o, sc + 1) in
     429) :
    0;

/// Simulates one hot-shard burst request in backpressure selftest.
effect(mmap) fn occ_bp_hot_burst_step(acc:int, _i:int, b:int) -> int =
  occ_bp_update(b, 57, 1) + (acc & 0);

/// Verifies shedding behavior during sustained hot-shard burst.
effect(mmap) fn occ_bp_hot_shed_step(shed:int, _i:int, b:int) -> int =
  occ_bp_admit(b, 57, 650) == 429 ? (shed + 1) : shed;

/// Verifies cold-shard requests remain admitted under hot burst.
effect(mmap) fn occ_bp_cold_admit_step(adm:int, _i:int, b:int) -> int =
  let _u = occ_bp_update(b, 12, 0) in
  occ_bp_admit(b, 12, 650) == 0 ? (adm + 1) : adm;

/// Simulates calm decay ticks in backpressure selftest.
effect(mmap) fn occ_bp_calm_step(acc:int, _i:int, b:int) -> int =
  occ_bp_update(b, 57, 0) + (acc & 0);

/// Runs the EWMA backpressure admission and recovery selftest.
effect(mmap, fs_rw) fn occ_run_backpressure_selftest(b:int) -> int =
  let _rz = occ_bp_reset(b) in
  let ew_peak = iterate(occ_bp_hot_burst_step, 12, 0, b) in
  let shed_429 = iterate(occ_bp_hot_shed_step, 8, 0, b) in
  let cold_adm = iterate(occ_bp_cold_admit_step, 4, 0, b) in
  let ew_after = iterate(occ_bp_calm_step, 16, 0, b) in
  let rec_adm = occ_bp_admit(b, 57, 650) in
  (ew_peak < 650) ? 91 :
  ((shed_429 != 8 || occ_bp_get_shed(b, 57) != 8) ? 92 :
  ((cold_adm != 4 || occ_bp_get_ewma(b, 12) != 0) ? 93 :
  ((ew_after >= 650 || rec_adm != 0) ? 94 :
   (let j = b + 252000 in
    let p26_u0 = occ_put_u64(j, 0, 8247280737127965307, 8) in
    let p26_u1 = occ_put_u64(j, p26_u0, 2478225967503140213, 8) in
    let p26_u2 = occ_put_u64(j, p26_u1, 7503608455578657338, 8) in
    let p26 = occ_put_u64(j, p26_u2, 3809907, 3) in
    let p27 = occ_put_u64_dec(b, j, p26, 57) in
    let p33 = occ_put_u64(j, p27, 63919588975148, 6) in
    let p34 = occ_put_u64_dec(b, j, p33, ew_peak) in
    let p40 = occ_put_u64(j, p34, 63919337316908, 6) in
    let p41 = occ_put_u64_dec(b, j, p40, ew_after) in
    let p49 = occ_put_u64(j, p41, 4188973491199091244, 8) in
    let p50 = occ_put_u64_dec(b, j, p49, shed_429) in
    let p56 = occ_put_u64(j, p50, 63919337185836, 6) in
    let p57 = occ_put_u64_dec(b, j, p56, cold_adm) in
    let p70_u0 = occ_put_u64(j, p57, 8375044267347943980, 8) in
    let p70 = occ_put_u64(j, p70_u0, 45053474162, 5) in
    let wr = sys_write(1, j, p70) in
    wr == p70 ? 0 : 6))));

/// Entry point for the pure-GS zero-libc swarm OCC lease store CLI.
effect(mmap, fs_rw, fs_ro, getdents64, clock_gettime, exit_group) fn main(x:int) -> int =
  let b = sys_mmap_rw(33554432) in
  b <= 0 ? sys_exit(2) :
  (let argc = cli_argc() in
   argc == 2 ?
     (let a1 = cli_argv_ptr(1) in
      occ_is_selftest(a1) == 1 ? sys_exit(occ_run_selftest(b)) :
      (occ_is_contract_selftest(a1) == 1 ? sys_exit(occ_run_contract_selftest(b)) :
      (occ_is_dirty_selftest(a1) == 1 ? sys_exit(occ_run_dirty_selftest(b)) :
      (occ_is_lease_reap_selftest(a1) == 1 ? sys_exit(occ_run_lease_reap_selftest(b)) :
      (occ_is_telemetry_selftest(a1) == 1 ? sys_exit(occ_run_telemetry_selftest(b)) :
      (occ_is_swarm1000_bench(a1) == 1 ? sys_exit(occ_run_swarm1000_bench(b)) :
      (occ_is_cross_epoch_gc_selftest(a1) == 1 ? sys_exit(occ_run_cross_epoch_gc_selftest(b)) :
      (occ_is_backpressure_selftest(a1) == 1 ? sys_exit(occ_run_backpressure_selftest(b)) : sys_exit(1))))))))) :
   (argc == 3 ?
     (let a1 = cli_argv_ptr(1) in
      let a2 = cli_argv_ptr(2) in
      occ_is_wal_write(a1) == 1 ? sys_exit(occ_run_wal_write(b, a2)) :
      (occ_is_wal_replay(a1) == 1 ? sys_exit(occ_run_wal_replay(b, a2)) :
      (occ_is_wal_write_segs(a1) == 1 ? sys_exit(occ_run_wal_write_segs_n(b, a2, 3)) :
      (occ_is_wal_replay_segs(a1) == 1 ? sys_exit(occ_run_wal_replay_segs_n(b, a2, 3, 35200)) :
      (occ_is_wal_replay_auto(a1) == 1 ? sys_exit(occ_run_wal_replay_auto(b, a2)) :
      (occ_is_tree_head(a1) == 1 ? sys_exit(occ_run_tree_head(b, a2)) :
      (occ_is_contract_write(a1) == 1 ? sys_exit(occ_run_contract_write(b, a2)) :
      (occ_is_contract_replay(a1) == 1 ? sys_exit(occ_run_contract_replay(b, a2)) :
      (occ_is_wal_compact(a1) == 1 ? sys_exit(occ_run_wal_compact(b, a2)) :
      (occ_is_daemon_cycle_selftest(a1) == 1 ? sys_exit(occ_run_daemon_cycle_selftest(b, a2)) :
      (occ_is_snapshot_export(a1) == 1 ? sys_exit(occ_run_snapshot_export(b, a2)) :
      (occ_is_snapshot_import(a1) == 1 ? sys_exit(occ_run_snapshot_import(b, a2)) :
      (occ_is_snapshot_full_delta(a1) == 1 ? sys_exit(occ_run_snapshot_full_plus_delta(b, a2)) : sys_exit(1)))))))))))))) :
   (argc == 4 ?
     (let a1 = cli_argv_ptr(1) in
      let a2 = cli_argv_ptr(2) in
      let n = occ_parse_dec(cli_argv_ptr(3)) in
      occ_is_wal_write_segs_n(a1) == 1 ? sys_exit(occ_run_wal_write_segs_n(b, a2, n)) :
      (occ_is_wal_replay_segs_n(a1) == 1 ? sys_exit(occ_run_wal_replay_segs_n(b, a2, n, 35200)) :
      (occ_is_wal_replay_segs_short(a1) == 1 ? sys_exit(occ_run_wal_replay_segs_n(b, a2, n, 333)) :
      (occ_is_wal_auto_compact(a1) == 1 ? sys_exit(occ_run_wal_auto_compact(b, a2, n)) :
      (occ_is_delta_export(a1) == 1 ? sys_exit(occ_run_delta_export(b, a2, cli_argv_ptr(3))) :
      (occ_is_delta_import(a1) == 1 ? sys_exit(occ_run_delta_import(b, a2, cli_argv_ptr(3))) : sys_exit(1))))))) :
    sys_exit(1))));
