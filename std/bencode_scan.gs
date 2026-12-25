import std/hdr_status
import std/bencode
// std/bencode_scan.gs — Strict Canonical Bencode Integer & Nesting Guard Contract (Pure-GS)
// Rejects depth>32, negative zero ("i-0e"), leading zeros ("i01e"), and non-monotonic dict keys.

fn bcs_max_depth() -> int = 32;

fn bcs_validate_depth(depth: int) -> int =
  depth < 0 || depth > bcs_max_depth() ? gs_hdr_err1() : gs_hdr_ok();

fn bcs_validate_int_repr(is_neg: bool, first_digit: int, digit_count: int) -> int =
  digit_count < 1 ? gs_hdr_err2() :
  (is_neg && first_digit == 48 ? gs_hdr_err2() :
  (digit_count > 1 && first_digit == 48 ? gs_hdr_err2() : gs_hdr_ok()));

fn bcs_validate_dict_order(prev_lt_curr: bool) -> int =
  prev_lt_curr ? gs_hdr_ok() : gs_hdr_err3();
