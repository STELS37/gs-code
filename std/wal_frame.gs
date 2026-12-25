// std/wal_frame.gs — Write-Ahead Log (WAL) Frame Header & Monotonic Sequence Contract (Pure-GS)
// Enforces magic "WAL1", strict monotonic sequence/epoch, bounded payload, and checksum match.

import std/hdr_status
fn wal_magic() -> int = 1463897137; // "WAL1"
fn wal_max_payload() -> int = 65536;

fn wal_validate_header(magic: int, prev_epoch: int, epoch: int,
                       prev_seq: int, seq: int, payload_len: int,
                       expected_crc: int, stored_crc: int) -> int =
  magic != wal_magic() ? gs_hdr_err1() :
  (epoch < prev_epoch ? gs_hdr_err3() :
  (epoch == prev_epoch && seq <= prev_seq ? gs_hdr_err2() :
  (payload_len < 0 || payload_len > wal_max_payload() ? gs_hdr_err4() :
  (expected_crc != stored_crc ? gs_hdr_err5() : gs_hdr_ok()))));
