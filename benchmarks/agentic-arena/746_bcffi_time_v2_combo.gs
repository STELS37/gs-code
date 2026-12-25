import std/bindgen_c_ffi
import std/time

// Pillar 5 ABI v2: C FFI pointer alignment + Gregorian leap-year Feb days.
fn solve(addr:int, year:int) -> int =
  let pos = bcffi_ptr_aligned(addr) == 1 && bcffi_abi_ok(64, 16, 64, 16) == 1 && std_time_is_valid_date(year, 2, 29) == 1 && std_time_is_valid_hms(23, 59, 59) == 1 in
  let neg = bcffi_ptr_aligned(addr + 1) == 0 && std_time_is_valid_hms(24, 0, 0) == 0 in
  (pos && neg) ? (addr + 16 + std_time_days_in_month(year, 2)) : -1;
