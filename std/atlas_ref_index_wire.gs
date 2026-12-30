// std/atlas_ref_index_wire.gs — Pure-GS Zero-Libc Atlas Roadmap/File Reference Index (ARI1)
// Prefix: ari1_* | max_args=6 | iterate() nargs <= 6 | strict W^X | zero-libc | zero-heap.
//
// Purpose:
//   Fast deterministic validation of roadmap/file references against live repository paths
//   to catch dangling references (e.g., E_ATLAS_DANGLING_REF) before gs_atlas.elf sync.
//
// Wire header layout (32 bytes, little-endian u32):
//   off  0: magic          (0x41524931 = "ARI1")
//   off  4: version        (1)
//   off  8: flags          (epoch/reserved u32)
//   off 12: cap_slots      (power of two in [16, 1048576])
//   off 16: live_count     (unique live paths inserted)
//   off 20: ref_count      (roadmap/file references checked)
//   off 24: dangling_count (references absent from live set)
//   off 28: dup_count      (duplicate live path insertions)
//
// Slot layout (24 bytes each, starting at offset 32):
//   off +  0: hash_hi (u64 LE)
//   off +  8: hash_lo (u64 LE)
//   off + 16: state   (u32 LE: 0=EMPTY, 1=OCCUPIED)
//   off + 20: sflags  (u32 LE: bit0=LIVE, bit1=REF, bit2=DANGLING, bit3=DUP)

/// Return ARI1 magic value ("ARI1" = 0x41524931).
fn ari1_magic() -> int = 1095911729;

/// Return ARI1 wire format version (1).
fn ari1_version() -> int = 1;

/// Return ARI1 header size in bytes (32).
fn ari1_hdr_bytes() -> int = 32;

/// Return ARI1 slot size in bytes (24).
fn ari1_slot_bytes() -> int = 24;

/// Return minimum supported table capacity in slots (16).
fn ari1_min_cap() -> int = 16;

/// Return maximum supported table capacity in slots (1048576).
fn ari1_max_cap() -> int = 1048576;

/// Return slot flag bit for a live repository path.
fn ari1_flag_live() -> int = 1;

/// Return slot flag bit for a checked roadmap reference.
fn ari1_flag_ref() -> int = 2;

/// Return slot flag bit for a dangling reference (missing from live set).
fn ari1_flag_dangling() -> int = 4;

/// Return slot flag bit for a duplicate live path insertion.
fn ari1_flag_dup() -> int = 8;

/// Return status OK (0).
fn ari1_ok() -> int = 0;

/// Return error code for invalid ARI1 magic (1).
fn ari1_err_magic() -> int = 1;

/// Return error code for unsupported ARI1 version (2).
fn ari1_err_version() -> int = 2;

/// Return error code for invalid non-power-of-two or out-of-range capacity (3).
fn ari1_err_cap() -> int = 3;

/// Return error code for out-of-bounds buffer or slice (4).
fn ari1_err_bounds() -> int = 4;

/// Return error code for full hash table / exhausted probe (5).
fn ari1_err_full() -> int = 5;

/// Return error code for unsafe or malformed relative path (6).
fn ari1_err_path() -> int = 6;

/// Return error code for dangling reference not in live set (7).
fn ari1_err_dangling() -> int = 7;

/// Return error code for duplicate live path entry (8).
fn ari1_err_dup() -> int = 8;

/// Return 1 if cap is a power of two within [16, 1048576], else 0.
fn ari1_is_pow2_cap(cap:int) -> int =
  (cap < ari1_min_cap() || cap > ari1_max_cap()) ? 0 :
  ((cap & (cap - 1)) == 0 ? 1 : 0);

/// Return total byte size required for an ARI1 index table with cap slots, or -1 if invalid.
fn ari1_table_bytes(cap:int) -> int =
  ari1_is_pow2_cap(cap) == 0 ? -1 :
  ari1_hdr_bytes() + cap * ari1_slot_bytes();

/// Read an unsigned 32-bit little-endian integer from buf at off.
fn ari1_rd_u32(buf:int, off:int) -> int =
  let b0 = buf_byte(buf, off) & 255 in
  let b1 = buf_byte(buf, off + 1) & 255 in
  let b2 = buf_byte(buf, off + 2) & 255 in
  let b3 = buf_byte(buf, off + 3) & 255 in
  b0 | (b1 << 8) | (b2 << 16) | (b3 << 24);

/// Write an unsigned 32-bit little-endian integer v into buf at off. Returns 0.
fn ari1_wr_u32(buf:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(buf, off, v & 255) in
  let _1 = buf_set_byte(buf, off + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(buf, off + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(buf, off + 3, (v >> 24) & 255) in
  0;

/// Read a 64-bit little-endian integer from buf at off.
fn ari1_rd_u64(buf:int, off:int) -> int =
  let lo = ari1_rd_u32(buf, off) & 4294967295 in
  let hi = ari1_rd_u32(buf, off + 4) & 4294967295 in
  lo | (hi << 32);

/// Write a 64-bit little-endian integer v into buf at off. Returns 0.
fn ari1_wr_u64(buf:int, off:int, v:int) -> int =
  let _0 = ari1_wr_u32(buf, off, v & 4294967295) in
  let _1 = ari1_wr_u32(buf, off + 4, (v >> 32) & 4294967295) in
  0;

/// Return byte offset of slot idx inside an ARI1 table buffer.
fn ari1_slot_off(idx:int) -> int = ari1_hdr_bytes() + idx * ari1_slot_bytes();

/// Zero one byte step for ari1_init buffer clearing.
fn ari1_zero_step(acc:int, i:int, buf:int) -> int =
  let _0 = buf_set_byte(buf, i, 0) in
  acc;

/// Initialize an ARI1 table buffer of cap slots with given flags/epoch. Returns 0 or error code.
fn ari1_init(buf:int, cap:int, flags:int) -> int =
  let sz = ari1_table_bytes(cap) in
  sz < 0 ? ari1_err_cap() :
  let _z = iterate(ari1_zero_step, sz, 0, buf) in
  let _0 = ari1_wr_u32(buf, 0, ari1_magic()) in
  let _1 = ari1_wr_u32(buf, 4, ari1_version()) in
  let _2 = ari1_wr_u32(buf, 8, flags & 4294967295) in
  let _3 = ari1_wr_u32(buf, 12, cap) in
  ari1_ok();

/// Validate ARI1 header magic, version, capacity, and backing buffer length. Returns 0 or error code.
fn ari1_validate_hdr(buf:int, buf_len:int) -> int =
  buf_len < ari1_hdr_bytes() ? ari1_err_bounds() :
  ari1_rd_u32(buf, 0) != ari1_magic() ? ari1_err_magic() :
  ari1_rd_u32(buf, 4) != ari1_version() ? ari1_err_version() :
  let cap = ari1_rd_u32(buf, 12) in
  let need = ari1_table_bytes(cap) in
  need < 0 ? ari1_err_cap() :
  buf_len < need ? ari1_err_bounds() : ari1_ok();

/// Read count of unique live paths stored in ARI1 header.
fn ari1_live_count(buf:int) -> int = ari1_rd_u32(buf, 16);

/// Read count of roadmap references checked in ARI1 header.
fn ari1_ref_count(buf:int) -> int = ari1_rd_u32(buf, 20);

/// Read count of dangling references recorded in ARI1 header.
fn ari1_dangling_count(buf:int) -> int = ari1_rd_u32(buf, 24);

/// Read count of duplicate live path insertions recorded in ARI1 header.
fn ari1_dup_count(buf:int) -> int = ari1_rd_u32(buf, 28);

/// Increment u32 header counter at hdr_off by 1. Returns new count.
fn ari1_inc_counter(buf:int, hdr_off:int) -> int =
  let v = ari1_rd_u32(buf, hdr_off) + 1 in
  let _0 = ari1_wr_u32(buf, hdr_off, v) in
  v;

/// Return 1 if byte b is permitted in a canonical relative repository path, else 0.
fn ari1_is_safe_byte(b:int) -> int =
  (b <= 32 || b >= 127 || b == 92 || b == 58) ? 0 : 1;

/// Step function validating canonical relative path bytes (rejects //, ., .., leading/trailing /, unsafe bytes).
fn ari1_path_step(acc:int, i:int, buf:int, off:int) -> int =
  let err = acc & 255 in
  err != 0 ? acc :
  let prev_slash = (acc >> 16) & 1 in
  let non_dot = (acc >> 17) & 1 in
  let dot_run = (acc >> 8) & 255 in
  let b = buf_byte(buf, off + i) & 255 in
  ari1_is_safe_byte(b) == 0 ? ari1_err_path() :
  b == 47 ? (
    (prev_slash == 1 || (non_dot == 0 && (dot_run == 1 || dot_run == 2))) ? ari1_err_path() :
    (1 << 16)
  ) :
  b == 46 ? (
    let nd = dot_run < 3 ? dot_run + 1 : 3 in
    (nd << 8) | (non_dot << 17)
  ) :
  (1 << 17);

/// Validate a relative repository path slice [off, off+len). Returns 0 if valid or ari1_err_path().
fn ari1_validate_path(buf:int, off:int, len:int) -> int =
  (off < 0 || len <= 0) ? ari1_err_path() :
  let st = iterate(ari1_path_step, len, (1 << 16), buf, off) in
  let err = st & 255 in
  let prev_slash = (st >> 16) & 1 in
  let non_dot = (st >> 17) & 1 in
  let dot_run = (st >> 8) & 255 in
  (err != 0 || prev_slash == 1 || (non_dot == 0 && (dot_run == 1 || dot_run == 2))) ? ari1_err_path() :
  ari1_ok();

/// One step of masked 63-bit FNV-1a style hash #1 for path fingerprinting.
fn ari1_hash1_step(h:int, i:int, buf:int, off:int) -> int =
  let b = buf_byte(buf, off + i) & 255 in
  let m = (h ^ b) * 1099511628211 in
  m & 9223372036854775807;

/// One step of independent masked 63-bit multiplicative hash #2 for path fingerprinting.
fn ari1_hash2_step(h:int, i:int, buf:int, off:int) -> int =
  let b = buf_byte(buf, off + i) & 255 in
  let m = ((h << 5) + h + 1315423911) ^ (b * 2654435761) in
  m & 9223372036854775807;

/// Compute primary 63-bit deterministic hash of path slice [off, off+len).
fn ari1_hash1(buf:int, off:int, len:int) -> int =
  iterate(ari1_hash1_step, len, 1469598103934665603, buf, off);

/// Compute secondary 63-bit deterministic hash of path slice [off, off+len).
fn ari1_hash2(buf:int, off:int, len:int) -> int =
  iterate(ari1_hash2_step, len, 5381, buf, off);

/// Check whether slot at idx matches (h1, h2) with OCCUPIED state. Returns 1 if match, else 0.
fn ari1_slot_match(tbl:int, idx:int, h1:int, h2:int) -> int =
  let so = ari1_slot_off(idx) in
  ari1_rd_u32(tbl, so + 16) != 1 ? 0 :
  (ari1_rd_u64(tbl, so) == h1 && ari1_rd_u64(tbl, so + 8) == h2) ? 1 : 0;

/// Probe step locating an existing matching slot or -1. acc = slot_found_plus1 (0 means not found yet).
fn ari1_find_step(acc:int, step:int, tbl:int, h1:int, h2:int) -> int =
  acc != 0 ? acc :
  let cap = ari1_rd_u32(tbl, 12) in
  let mask = cap - 1 in
  let idx = (h1 + step) & mask in
  let so = ari1_slot_off(idx) in
  let st = ari1_rd_u32(tbl, so + 16) in
  st == 0 ? (0 - 1) :
  (ari1_rd_u64(tbl, so) == h1 && ari1_rd_u64(tbl, so + 8) == h2) ? (idx + 1) : 0;

/// Look up (h1, h2) in ARI1 table. Returns slot index >= 0 if found, or -1 if absent.
fn ari1_lookup_hash(tbl:int, cap:int, h1:int, h2:int) -> int =
  let res = iterate(ari1_find_step, cap, 0, tbl, h1, h2) in
  res > 0 ? (res - 1) : -1;

/// Probe step finding either matching slot or first EMPTY slot. Returns idx+1 if found/inserted, -1 if full.
fn ari1_probe_slot_step(acc:int, step:int, tbl:int, h1:int, h2:int) -> int =
  acc != 0 ? acc :
  let cap = ari1_rd_u32(tbl, 12) in
  let mask = cap - 1 in
  let idx = (h1 + step) & mask in
  let so = ari1_slot_off(idx) in
  let st = ari1_rd_u32(tbl, so + 16) in
  st == 0 ? (idx + 1) :
  (ari1_rd_u64(tbl, so) == h1 && ari1_rd_u64(tbl, so + 8) == h2) ? (idx + 1) : 0;

/// Record a live path hash (h1, h2) in ARI1 table. Returns 0 (inserted), ari1_err_dup(), or ari1_err_full().
fn ari1_insert_live_hash(tbl:int, cap:int, h1:int, h2:int) -> int =
  let res = iterate(ari1_probe_slot_step, cap, 0, tbl, h1, h2) in
  res <= 0 ? ari1_err_full() :
  let idx = res - 1 in
  let so = ari1_slot_off(idx) in
  let st = ari1_rd_u32(tbl, so + 16) in
  st == 1 ? (
    let fl = ari1_rd_u32(tbl, so + 20) in
    let _0 = ari1_wr_u32(tbl, so + 20, fl | ari1_flag_live() | ari1_flag_dup()) in
    let _1 = ari1_inc_counter(tbl, 28) in
    ari1_err_dup()
  ) : (
    let _0 = ari1_wr_u64(tbl, so, h1) in
    let _1 = ari1_wr_u64(tbl, so + 8, h2) in
    let _2 = ari1_wr_u32(tbl, so + 16, 1) in
    let _3 = ari1_wr_u32(tbl, so + 20, ari1_flag_live()) in
    let _4 = ari1_inc_counter(tbl, 16) in
    ari1_ok()
  );

/// Check a roadmap reference hash (h1, h2) against live paths and update counters. Returns 0 or ari1_err_dangling().
fn ari1_check_ref_hash(tbl:int, cap:int, h1:int, h2:int) -> int =
  let _r = ari1_inc_counter(tbl, 20) in
  let idx = ari1_lookup_hash(tbl, cap, h1, h2) in
  idx < 0 ? (
    let _d = ari1_inc_counter(tbl, 24) in
    ari1_err_dangling()
  ) : (
    let so = ari1_slot_off(idx) in
    let fl = ari1_rd_u32(tbl, so + 20) in
    let _0 = ari1_wr_u32(tbl, so + 20, fl | ari1_flag_ref()) in
    (fl & ari1_flag_live()) != 0 ? ari1_ok() : (
      let _d = ari1_inc_counter(tbl, 24) in
      ari1_err_dangling()
    )
  );

/// Validate and insert a live relative path slice [off, off+len) into ARI1 table.
fn ari1_add_live_slice(tbl:int, cap:int, pbuf:int, off:int, len:int) -> int =
  let v = ari1_validate_path(pbuf, off, len) in
  v != 0 ? v :
  let h1 = ari1_hash1(pbuf, off, len) in
  let h2 = ari1_hash2(pbuf, off, len) in
  ari1_insert_live_hash(tbl, cap, h1, h2);

/// Validate and check a roadmap reference slice [off, off+len) against ARI1 live set.
fn ari1_check_ref_slice(tbl:int, cap:int, pbuf:int, off:int, len:int) -> int =
  let v = ari1_validate_path(pbuf, off, len) in
  v != 0 ? v :
  let h1 = ari1_hash1(pbuf, off, len) in
  let h2 = ari1_hash2(pbuf, off, len) in
  ari1_check_ref_hash(tbl, cap, h1, h2);
