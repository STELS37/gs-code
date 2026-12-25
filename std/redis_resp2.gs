// std/redis_resp2.gs — Redis RESP2 Wire Prefix & Bounded Length Contract (Pure-GS)
// Validates type prefix (+ - : $ *), bulk string len in [-1..536870912], array len in [-1..1048576].

import std/hdr_status
fn resp2_max_bulk() -> int = 536870912; // 512 MiB
fn resp2_max_array() -> int = 1048576;

fn resp2_valid_prefix(ch: int) -> bool =
  ch == 43 || ch == 45 || ch == 58 || ch == 36 || ch == 42;

fn resp2_validate_prefix(ch: int) -> int =
  resp2_valid_prefix(ch) ? gs_hdr_ok() : gs_hdr_err1();

fn resp2_validate_bulk_len(len: int) -> int =
  len < -1 || len > resp2_max_bulk() ? gs_hdr_err2() : gs_hdr_ok();

fn resp2_validate_array_len(len: int) -> int =
  len < -1 || len > resp2_max_array() ? gs_hdr_err3() : gs_hdr_ok();
