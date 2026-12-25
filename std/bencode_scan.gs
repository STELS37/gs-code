import std/bencode
// std/bencode_scan.gs — Strict Canonical Bencode Integer & Nesting Guard Contract (Pure-GS)
// Rejects depth>32, negative zero ("i-0e"), leading zeros ("i01e"), and non-monotonic dict keys.

fn bcs_max_depth() -> int = 32;
fn bcs_ok() -> int = 0;
fn bcs_err_depth() -> int = -1;
fn bcs_err_int() -> int = -2;
fn bcs_err_order() -> int = -3;

fn bcs_validate_depth(depth: int) -> int =
  depth < 0 || depth > bcs_max_depth() ? bcs_err_depth() : bcs_ok();

fn bcs_validate_int_repr(is_neg: bool, first_digit: int, digit_count: int) -> int =
  digit_count < 1 ? bcs_err_int() :
  (is_neg && first_digit == 48 ? bcs_err_int() :
  (digit_count > 1 && first_digit == 48 ? bcs_err_int() : bcs_ok()));

fn bcs_validate_dict_order(prev_lt_curr: bool) -> int =
  prev_lt_curr ? bcs_ok() : bcs_err_order();
