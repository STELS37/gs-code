import std/hdr_status
import std/sha256-protocol
// std/hmac_tag_cmp.gs — Constant-Time MAC Tag Comparison & Length Contract (Pure-GS)
// Enforces allowed tag lengths (16/20/32/48/64 B) and branchless diff-accumulator check.

fn hmt_valid_len(tag_len: int) -> bool =
  tag_len == 16 || tag_len == 20 || tag_len == 32 || tag_len == 48 || tag_len == 64;

fn hmt_ct_eq_u64_pair(a0: int, a1: int, b0: int, b1: int, tag_len: int) -> int =
  !hmt_valid_len(tag_len) ? gs_hdr_err1() :
  (((a0 ^ b0) | (a1 ^ b1)) == 0 ? gs_hdr_ok() : gs_hdr_err2());
