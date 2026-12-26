// Canonical GS Standard Library: std/durable-queue (ABI v1)
// Scalar contract facade matching selfhost-pure-gs/subsystems/durable-queue/durable_queue.gs.
import std/hdr_status
import std/storage

/// [durable-queue] std dq table words. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_dq_table_words() -> int =
  128 * 12;
