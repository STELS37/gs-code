// Canonical GS Standard Library: std/durable-queue (ABI v1)
// Scalar contract facade matching selfhost-pure-gs/subsystems/durable-queue/durable_queue.gs.
import std/hdr_status
import std/storage

fn std_dq_max_slots() -> int = 128;
fn std_dq_slot_words() -> int = 12;
fn std_dq_table_words() -> int =
  std_dq_max_slots() * std_dq_slot_words();
