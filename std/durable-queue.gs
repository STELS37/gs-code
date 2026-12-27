// Canonical GS Standard Library: std/durable-queue (ABI v1)
// Scalar contract facade matching selfhost-pure-gs/subsystems/durable-queue/durable_queue.gs.
import "std/hdr_status.gs"
import "std/storage_pages.gs"

/// [durable-queue] std dq table words. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_dq_table_words() -> int =
  128 * 12;

/// Restored Wave 6 (dfaee1897): durable queue slot width in words.
fn std_dq_slot_words() -> int = 12;

/// Restored Wave 7 (dfaee1897): durable queue maximum slot count.
fn std_dq_max_slots() -> int = 128;
