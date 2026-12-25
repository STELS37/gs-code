// Pure-GS Native Zero-Libc ABI & Compiler Flag Guard v1 (10-scalar)
// Validates gs_launcher_p2.elf compilation parameters directly in compiled ELF64.
// All inputs are non-negative i64 (safe for zero-libc entry stub).
//   ordinal_mode: 0 = auto (-1), >=1 = explicit ordinal (ordinal_mode - 1)
// Returns 0 on PASS, or fail-closed error code 401..408:
//   401: scalars > 16
//   402: regions > 4
//   403: ordinal_mode > 65536
//   404: bool_mask > 32767
//   405: scalar_result and region_result not mutually exclusive (must be XOR)
//   406: zero_owned not in {0, 1}
//   407: region_result == 1 requires regions >= 1 and geo_arena > 0 and geo_stack > 0
//   408: geo_extra > 16777216 or geo_arena > 16777216 or geo_stack > 16777216

fn gs_abi_guard_eval(
  ordinal_mode:int,
  regions:int,
  scalars:int,
  bool_mask:int,
  scalar_result:int,
  region_result:int,
  zero_owned:int,
  geo_arena:int,
  geo_stack:int,
  geo_extra:int
) -> int
  ensures result == 0 || (result >= 401 && result <= 408)
  = scalars > 16 ? 401 :
    (regions > 4 ? 402 :
    (ordinal_mode > 65536 ? 403 :
    (bool_mask > 32767 ? 404 :
    ((scalar_result != 0 && scalar_result != 1) ||
     (region_result != 0 && region_result != 1) ||
     scalar_result == region_result ? 405 :
    (zero_owned != 0 && zero_owned != 1 ? 406 :
    (region_result == 1 && (regions < 1 || geo_arena <= 0 || geo_stack <= 0) ? 407 :
    (geo_extra > 16777216 || geo_arena > 16777216 || geo_stack > 16777216 ? 408 : 0)))))));
