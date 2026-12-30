// Native O32 gate for GS-LANGUAGE-COMPATIBILITY-MATRIX (L194).
// Verifies previous vs current language/compiler/ABI/target compatibility matrix
// across supported x86_64-linux profiles and fail-closed rejection of unknown rows.

/// Returns compatibility status for (lang_ver, compiler_id, abi_id, target_id).
/// lang_ver: 1=prev, 2=curr; compiler_id: 1=gs_seed, 2=gs_o32, 3=gs_native;
/// abi_id: 1=sysv_6arg_seed, 2=o32_20arg_spill; target_id: 1=x86_64_linux.
/// Returns 1=supported_current, 2=supported_legacy, 3=compat_bridge, 0=unsupported_reject.
fn lcm_cell_status(lang_ver:int, compiler_id:int, abi_id:int, target_id:int) -> int =
  (target_id != 1) ? 0 :
  (lang_ver == 2 && compiler_id == 2 && abi_id == 2) ? 1 :
  (lang_ver == 2 && compiler_id == 3 && abi_id == 2) ? 1 :
  (lang_ver == 2 && compiler_id == 1 && abi_id == 1) ? 1 :
  (lang_ver == 1 && compiler_id == 1 && abi_id == 1) ? 2 :
  (lang_ver == 1 && compiler_id == 2 && abi_id == 1) ? 3 :
  (lang_ver == 1 && compiler_id == 2 && abi_id == 2) ? 3 : 0;

/// Returns whether a migration from prev_ver to curr_ver preserves deterministic O32 ABI semantics.
fn lcm_abi_bridge_ok(prev_ver:int, curr_ver:int, target_id:int) -> int =
  (prev_ver == 1 && curr_ver == 2 && target_id == 1) ? 1 :
  (prev_ver == curr_ver && (curr_ver == 1 || curr_ver == 2) && target_id == 1) ? 1 : 0;

/// Entrypoint returning 0 iff all compatibility matrix cells and rejects hold.
effect(pure) fn main() -> int =
  let ok_curr = (
    lcm_cell_status(2, 2, 2, 1) == 1 &&
    lcm_cell_status(2, 3, 2, 1) == 1 &&
    lcm_cell_status(2, 1, 1, 1) == 1
  ) in
  let ok_prev = (
    lcm_cell_status(1, 1, 1, 1) == 2 &&
    lcm_cell_status(1, 2, 1, 1) == 3 &&
    lcm_cell_status(1, 2, 2, 1) == 3
  ) in
  let ok_neg = (
    lcm_cell_status(0, 2, 2, 1) == 0 &&
    lcm_cell_status(3, 2, 2, 1) == 0 &&
    lcm_cell_status(2, 2, 2, 2) == 0 &&
    lcm_cell_status(2, 1, 2, 1) == 0 &&
    lcm_cell_status(1, 3, 2, 1) == 0 &&
    lcm_cell_status(2, 9, 1, 1) == 0
  ) in
  let ok_bridge = (
    lcm_abi_bridge_ok(1, 2, 1) == 1 &&
    lcm_abi_bridge_ok(2, 2, 1) == 1 &&
    lcm_abi_bridge_ok(1, 1, 1) == 1 &&
    lcm_abi_bridge_ok(2, 1, 1) == 0 &&
    lcm_abi_bridge_ok(1, 2, 2) == 0 &&
    lcm_abi_bridge_ok(0, 2, 1) == 0
  ) in
  (ok_curr && ok_prev && ok_neg && ok_bridge) ? 0 : 1;
