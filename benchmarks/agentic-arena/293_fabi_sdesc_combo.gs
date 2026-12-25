import std/frame-abi
import std/service_descriptor

// Cross-module: Frame ABI v1 header words + GSD4 service descriptor validation.
fn solve(hdr_words:int, ops:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && fabi_ok() == 0 && sdesc_validate(1, 4, 7, 32, 32, ops, 255) == 0 in
  let neg = fabi_err_bad_magic() == 1 && fabi_err_bad_version() == 2 in
  (pos && neg) ? (hdr_words * 10 + fabi_version() + ops + 4) : -1;
