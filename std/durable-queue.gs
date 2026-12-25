// Canonical GS Standard Library: std/durable-queue (ABI v1)
// Scalar contract facade matching selfhost-pure-gs/subsystems/durable-queue/durable_queue.gs.
import std/storage

fn std_dq_max_slots() -> int = 128;
fn std_dq_slot_words() -> int = 12;
fn std_dq_region_words() -> int = 2048;
fn std_dq_mode_enqueue() -> int = 0;
fn std_dq_mode_claim() -> int = 1;
fn std_dq_mode_progress() -> int = 2;
fn std_dq_mode_ack() -> int = 3;
fn std_dq_mode_fail() -> int = 4;
fn std_dq_mode_stats() -> int = 5;

fn std_dq_table_words() -> int =
  std_dq_max_slots() * std_dq_slot_words();
