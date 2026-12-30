/// Direct TIR local declaration visibility and definition-availability contract gate.

/// Returns 0 when legacy flat-function scope admits a binding declared before use, else negative reject.
fn tlv_check_use(declared:int, def_avail:int, flat_policy:int, same_name_reuse:int) -> int =
  declared == 0 ? -22 :
  flat_policy == 0 ? -23 :
  def_avail == 0 ? -24 :
  same_name_reuse > 1 ? -25 : 0;

/// Checks cross-control visibility (branch/loop) under explicit flat-scope vs block-scope policy.
fn tlv_cross_control(decl_in_branch:int, used_after:int, policy:int, def_on_all_paths:int) -> int =
  decl_in_branch == 0 ? 0 :
  used_after == 0 ? 0 :
  policy == 1 ? (def_on_all_paths == 0 ? -24 : 0) :
  policy == 2 ? -22 : -23;

/// Runs positive and fail-closed negative checks for GS-TIR-LOCAL-DECLARATION-VISIBILITY-CONTRACT.
effect(pure) fn main() -> int =
  let p_basic = tlv_check_use(1, 1, 1, 0) in
  let p_reuse = tlv_check_use(1, 1, 1, 1) in
  let p_ctrl_ok = tlv_cross_control(1, 1, 1, 1) in
  let p_unused = tlv_cross_control(1, 0, 2, 0) in
  let n_undecl = tlv_check_use(0, 0, 1, 0) in
  let n_nopol = tlv_check_use(1, 1, 0, 0) in
  let n_uninit = tlv_check_use(1, 0, 1, 0) in
  let n_ambig = tlv_check_use(1, 1, 1, 2) in
  let n_ctrl_undef = tlv_cross_control(1, 1, 1, 0) in
  let n_ctrl_block = tlv_cross_control(1, 1, 2, 1) in
  let n_ctrl_badpol = tlv_cross_control(1, 1, 0, 1) in
  let ok = (p_basic == 0 && p_reuse == 0 && p_ctrl_ok == 0 && p_unused == 0 &&
            n_undecl == -22 && n_nopol == -23 && n_uninit == -24 &&
            n_ambig == -25 && n_ctrl_undef == -24 && n_ctrl_block == -22 &&
            n_ctrl_badpol == -23) in
  ok ? 0 : 1;
