import std/storage-ownership

// Storage ownership refcount release guard + zero-ref reject witness.
fn solve(refc:int, slot:int) -> int =
  let pos = std_owner_can_release(refc) == 1 && std_owner_error_slot() == slot in
  let neg = std_owner_can_release(0) == 0 in
  (pos && neg) ? (refc + slot) : -1;
