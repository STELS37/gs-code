// Canonical GS Standard Library: std/storage (ABI v1)
// Scalar contract facade matching src/selfhost/storage.gs (no duplicated engine).
import std/binary

fn std_storage_disjoint(a:int, n:int, b:int, m:int) -> int =
  (n > 0 && m > 0 && (a + n <= b || b + m <= a)) ? 1 : 0;

fn std_storage_fits(offset:int, length:int, capacity:int) -> int =
  (offset >= 0 && length >= 0 && length <= capacity - offset) ? 1 : 0;

fn std_storage_align(n:int, remainder:int, alignment:int) -> int =
  (alignment > 0 && remainder > 0) ? (n + alignment - remainder) : n;

fn std_storage_remaining(length:int, used:int) -> int =
  std_max(0, length - used);

fn std_storage_min_object_bytes(payload_bytes:int) -> int =
  std_binary_physical_bytes(payload_bytes);
