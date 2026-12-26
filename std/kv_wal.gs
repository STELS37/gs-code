// std/kv_wal.gs — Pure-GS zero-libc mmap-friendly WAL record format & crash-safe replay engine.
// Reuses std/kv_contract.gs (zero duplication) with fail-closed checksum & bounds guards.

import std/hdr_status;
import std/kv_contract;

// WAL geometry constants
fn std_kv_wal_page_size() -> int = 4096;
fn std_kv_wal_hdr_bytes() -> int = kvc_header_bytes();
fn std_kv_wal_max_file_bytes() -> int = 1073741824;

// Crash-safe replay states
fn std_kv_wal_st_scan() -> int = 0;
fn std_kv_wal_st_apply() -> int = 1;
fn std_kv_wal_st_checkpoint() -> int = 2;
fn std_kv_wal_st_truncate_tail() -> int = 3;
fn std_kv_wal_st_clean() -> int = 4;
fn std_kv_wal_st_corrupt() -> int = 5;

// Compute exact unaligned WAL record byte length: header(24) + key_len + val_len.
// Returns -1 on invalid op/bounds or overflow past max key+val+header.
fn std_kv_wal_rec_total_bytes(op_type:int, key_len:int, val_len:int) -> int =
  kvc_valid_op(op_type) == 0 ? (0 - 1) :
  (key_len < 0 || key_len > kvc_max_key_len()) ? (0 - 1) :
  (val_len < 0 || val_len > kvc_max_val_len()) ? (0 - 1) :
  (kvc_header_bytes() + key_len + val_len);

// Round record size up to 8-byte boundary for aligned mmap scanning.
fn std_kv_wal_rec_aligned_bytes(total_bytes:int) -> int =
  total_bytes <= 0 ? (0 - 1) :
  (((total_bytes + 7) / 8) * 8);

// Deterministic pure-GS rolling checksum step (positive 31-bit safe fold).
fn std_kv_wal_checksum_step(acc:int, word:int) -> int =
  ((acc * 1315423911 + word + 17) & 2147483647);

// Check whether an mmap slice [offset, offset + rec_bytes) stays within file_size bounds.
fn std_kv_wal_mmap_offset_valid(offset:int, rec_bytes:int, file_size:int) -> int =
  (offset < 0 || rec_bytes <= 0 || file_size <= 0 || file_size > 1073741824) ? 0 :
  (offset + rec_bytes <= file_size) ? 1 : 0;

// Fail-closed single-record WAL verifier composing std/kv_contract.gs guards.
// Returns 0 on valid record, non-zero contract error code on rejection.
fn std_kv_wal_verify_record(magic:int, version:int, op_type:int, flags:int, key_len:int, val_len:int, avail_bytes:int, expected_crc:int, actual_crc:int, prev_seq:int, next_seq:int) -> int =
  let e1 = kvc_check_frame_header(magic, version, op_type, flags) in
  e1 != 0 ? e1 :
  let e2 = kvc_check_frame_bounds(op_type, key_len, val_len, avail_bytes) in
  e2 != 0 ? e2 :
  kvc_check_crc_and_seq(expected_crc, actual_crc, prev_seq, next_seq);

// Crash-safe replay state machine step.
// If eof==1 -> CLEAN(4).
// If verify_rc==0 -> APPLY(1).
// If verify_rc!=0 and remaining bytes after offset <= page_size -> TRUNCATE_TAIL(3) (torn tail write).
// Otherwise (mid-file corruption) -> CORRUPT(5).
fn std_kv_wal_replay_step(state:int, verify_rc:int, eof:int, offset:int, rec_bytes:int, file_size:int) -> int =
  (state < 0 || state > 5) ? 5 :
  state == 5 ? 5 :
  eof == 1 ? 4 :
  verify_rc != 0 ? ((file_size - offset) <= 4096 ? 3 : 5) :
  std_kv_wal_mmap_offset_valid(offset, rec_bytes, file_size) == 1 ? 1 : 5;

// Checkpoint trigger predicate based on dirty byte budget or record count threshold.
fn std_kv_wal_should_checkpoint(dirty_bytes:int, max_dirty_bytes:int, rec_count:int, max_recs:int) -> int =
  (max_dirty_bytes <= 0 || max_recs <= 0) ? 1 :
  (dirty_bytes >= max_dirty_bytes || rec_count >= max_recs) ? 1 : 0;
