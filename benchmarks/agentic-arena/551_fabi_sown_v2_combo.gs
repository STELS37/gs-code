import std/frame-abi
import std/storage-ownership

// Pillar 5 ABI v2: Frame ABI v1 header + storage ownership release guard.
fn solve(hdr_words:int, refc:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && std_owner_can_release(refc) == 1 in
  let neg = fabi_err_bad_magic() == 1 && std_owner_can_release(0) == 0 in
  (pos && neg) ? (hdr_words * 10 + 1 + refc) : -1;
