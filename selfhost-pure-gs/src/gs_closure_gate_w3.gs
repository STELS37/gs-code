// Pure-GS Zero-Libc Selfhost Closure Graph & ABI Gate (Wave 3, 16-scalar)
// Replaces graph/ABI/shim/geo validation & build decision from scripts/gs-selfhost-compile-closure.py.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 941..948:
//   941: no fn definitions found in source
//   942: target function not found in source or search index
//   943: invalid closure_fns < 1 or dep_mods < 0
//   944: regions out of 0..8 or scalars out of 0..16 (strict_zero_dep=1)
//   945: bool_mask < 0 or result_scalar not in {0, 1}
//   946: geo_size <= 0 or timeout_ms <= 0
//   947: owned slot-0 shim required but not applied
//   948: S1-S5 binaries missing or invalid elf_bytes / ir_ops

fn gs_closure_gate_w3_eval(
  has_file_fns:int,
  target_fn_found:int,
  closure_fns:int,
  dep_mods:int,
  regions:int,
  scalars:int,
  bool_mask:int,
  result_scalar:int,
  geo_size:int,
  owned_shim_needed:int,
  owned_shim_applied:int,
  s1_to_s5_present:int,
  elf_bytes:int,
  ir_ops:int,
  timeout_ms:int,
  strict_zero_dep:int
) -> int
  ensures result == 0 || (result >= 941 && result <= 948)
  = has_file_fns != 1 ? 941 :
    (target_fn_found != 1 ? 942 :
    (closure_fns < 1 || dep_mods < 0 ? 943 :
    (regions < 0 || regions > 8 || (strict_zero_dep == 1 && (scalars < 0 || scalars > 16)) ? 944 :
    (bool_mask < 0 || (result_scalar != 0 && result_scalar != 1) ? 945 :
    (geo_size <= 0 || timeout_ms <= 0 ? 946 :
    (owned_shim_needed == 1 && owned_shim_applied != 1 ? 947 :
    (s1_to_s5_present != 1 || elf_bytes < 0 || ir_ops < 0 ? 948 : 0)))))));
