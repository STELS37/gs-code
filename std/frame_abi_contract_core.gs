// std/frame_abi_contract_core.gs — Pure-GS zero-libc domain-neutral Frame-ABI v1 contract helpers.
// Shared by office_2048_contract, greenchat_e2e_contract, slteshka_e2e_contract, and frame_abi_triad_verifier.

/// [frame abi contract core] frame abi mix64. Params: (x). Returns: int (negative/non-zero signals contract error).
fn frame_abi_mix64(x: int) -> int =
  let a = (x ^ (x >> 17)) * 1315423911 in
  let b = (a ^ (a >> 13)) * 2654435761 in
  (b ^ (b >> 16)) & 2147483647;

/// [frame abi contract core] frame abi f err. Params: (frame, status). Returns: ints (fail-closed on invalid input).
fn frame_abi_f_err(frame: ints, status: int) -> ints =
  let f1 = ints_set(frame, 0, 1196639793) in
  let f2 = ints_set(f1, 1, status) in
  let f3 = ints_set(f2, 2, 0) in
  ints_set(f3, 3, status);

/// Verifies monotonic version bump, atomic write ok, and linked receipt hash.
fn facc_check_history_preserved(old_ver:int, new_ver:int, old_hash:int, reread_hash:int, receipt_linked:int, atomic_ok:int) -> int =
  (old_ver < 1 || new_ver <= old_ver) ? 6 :
  (atomic_ok != 1 ? 7 :
  ((old_hash != reread_hash || receipt_linked != 1) ? 8 : 0));
