import std/frame-abi
import std/stateful_cap_token

// Pillar 5 ABI v2: Frame ABI v1 header + capability attenuation guard.
fn solve(parent_cap:int, child_cap:int) -> int =
  let pos = fabi_hdr_words() == 4 && fabi_version() == 1 && scap_attenuate_ok(parent_cap, child_cap, 100, 90) == 0 in
  let neg = fabi_err_bad_magic() == 1 && scap_attenuate_ok(parent_cap, 15, 100, 90) == -1 in
  (pos && neg) ? (fabi_hdr_words() * 10 + 1 + parent_cap + child_cap) : -1;
