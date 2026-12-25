// std/wal_frame.gs — Write-Ahead Log (WAL) Frame Header & Monotonic Sequence Contract (Pure-GS)
// Enforces magic "WAL1", strict monotonic sequence/epoch, bounded payload, and checksum match.

fn wal_magic() -> int = 1463897137; // "WAL1"
fn wal_max_payload() -> int = 65536;

fn wal_ok() -> int = 0;
fn wal_err_magic() -> int = -1;
fn wal_err_seq() -> int = -2;
fn wal_err_epoch() -> int = -3;
fn wal_err_len() -> int = -4;
fn wal_err_crc() -> int = -5;

fn wal_validate_header(magic: int, prev_epoch: int, epoch: int,
                       prev_seq: int, seq: int, payload_len: int,
                       expected_crc: int, stored_crc: int) -> int =
  magic != wal_magic() ? wal_err_magic() :
  (epoch < prev_epoch ? wal_err_epoch() :
  (epoch == prev_epoch && seq <= prev_seq ? wal_err_seq() :
  (payload_len < 0 || payload_len > wal_max_payload() ? wal_err_len() :
  (expected_crc != stored_crc ? wal_err_crc() : wal_ok()))));
