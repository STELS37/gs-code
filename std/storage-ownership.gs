// Canonical GS Standard Library: std/storage-ownership (ABI v1)
// Scalar contract facade matching src/selfhost/storage-ownership.gs (no duplicated engine).
import std/storage

fn std_owner_error_slot() -> int = 3;

fn std_owner_can_release(refcount:int) -> int =
  refcount > 0 ? 1 : 0;
