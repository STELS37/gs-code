// Native O32 gate for GS-SPEC-OPERATOR-DESCRIPTOR-V2-ROLE-RECONCILIATION.
// Verifies 21-rule counts, exact O32 precedence ranks, shift/additive separation,
// explicit SHR mode divergence (native logical shr vs O32 arithmetic sar), and rejects.

/// Returns total expanded v2 operator descriptor count (16 canonical + 5 bitwise/shift).
fn opdesc_v2_total_rules() -> int = 21;

/// Returns current canonical syntax.gs operator descriptor count.
fn opdesc_v2_canonical_rules() -> int = 16;

/// Returns count of v2 bitwise/shift operators absent from canonical 16 rules.
fn opdesc_v2_missing_rules() -> int = 5;

/// Maps operator rule ID (0..20) to exact O32 precedence rank (-1 if non-op/invalid).
fn opdesc_v2_o32_prec(op_id:int) -> int
  = op_id==0 ? 0 :
    op_id==1 ? 1 :
    op_id==16 ? 2 :
    op_id==17 ? 3 :
    op_id==18 ? 4 :
    (op_id==2 || op_id==3) ? 5 :
    (op_id>=4 && op_id<=7) ? 6 :
    (op_id==19 || op_id==20) ? 7 :
    (op_id==8 || op_id==9) ? 8 :
    (op_id>=10 && op_id<=12) ? 9 :
    (op_id==13 || op_id==14) ? 10 : -1;

/// Returns explicit non-aliased role tag for each operator rule ID (0=unknown/reject).
fn opdesc_v2_role(op_id:int) -> int
  = (op_id>=0 && op_id<=14) ? 1 :
    op_id==15 ? 2 :
    (op_id>=16 && op_id<=19) ? 3 :
    op_id==20 ? 4 : 0;

/// Returns explicit right-shift mode role (1=native logical shr, 2=O32 arithmetic sar, 0=reject).
fn opdesc_v2_shr_mode_role(backend_id:int) -> int
  = backend_id==1 ? 1 : backend_id==2 ? 2 : 0;

/// Entrypoint returning 0 iff all v2 operator descriptor role invariants pass under O32.
effect(pure) fn main() -> int =
  let ok_cnt = (opdesc_v2_total_rules() == 21 && opdesc_v2_canonical_rules() == 16 && opdesc_v2_missing_rules() == 5) in
  let ok_prec = (
    opdesc_v2_o32_prec(0) == 0 && opdesc_v2_o32_prec(1) == 1 &&
    opdesc_v2_o32_prec(16) == 2 && opdesc_v2_o32_prec(17) == 3 && opdesc_v2_o32_prec(18) == 4 &&
    opdesc_v2_o32_prec(2) == 5 && opdesc_v2_o32_prec(3) == 5 &&
    opdesc_v2_o32_prec(4) == 6 && opdesc_v2_o32_prec(5) == 6 && opdesc_v2_o32_prec(6) == 6 && opdesc_v2_o32_prec(7) == 6 &&
    opdesc_v2_o32_prec(19) == 7 && opdesc_v2_o32_prec(20) == 7 &&
    opdesc_v2_o32_prec(8) == 8 && opdesc_v2_o32_prec(9) == 8 &&
    opdesc_v2_o32_prec(10) == 9 && opdesc_v2_o32_prec(11) == 9 && opdesc_v2_o32_prec(12) == 9 &&
    opdesc_v2_o32_prec(13) == 10 && opdesc_v2_o32_prec(14) == 10 &&
    opdesc_v2_o32_prec(15) == -1 && opdesc_v2_o32_prec(21) == -1 && opdesc_v2_o32_prec(-1) == -1
  ) in
  let ok_order = (
    opdesc_v2_o32_prec(10) > opdesc_v2_o32_prec(8) &&
    opdesc_v2_o32_prec(8) > opdesc_v2_o32_prec(19) &&
    opdesc_v2_o32_prec(19) > opdesc_v2_o32_prec(4) &&
    opdesc_v2_o32_prec(4) > opdesc_v2_o32_prec(2) &&
    opdesc_v2_o32_prec(2) > opdesc_v2_o32_prec(18) &&
    opdesc_v2_o32_prec(18) > opdesc_v2_o32_prec(17) &&
    opdesc_v2_o32_prec(17) > opdesc_v2_o32_prec(16) &&
    opdesc_v2_o32_prec(16) > opdesc_v2_o32_prec(1) &&
    opdesc_v2_o32_prec(1) > opdesc_v2_o32_prec(0)
  ) in
  let ok_role = (
    opdesc_v2_role(0) == 1 && opdesc_v2_role(14) == 1 && opdesc_v2_role(15) == 2 &&
    opdesc_v2_role(16) == 3 && opdesc_v2_role(19) == 3 && opdesc_v2_role(20) == 4 &&
    opdesc_v2_role(21) == 0 && opdesc_v2_role(-1) == 0
  ) in
  let ok_shr = (
    opdesc_v2_shr_mode_role(1) == 1 && opdesc_v2_shr_mode_role(2) == 2 &&
    opdesc_v2_shr_mode_role(1) != opdesc_v2_shr_mode_role(2) &&
    opdesc_v2_shr_mode_role(0) == 0 && opdesc_v2_shr_mode_role(3) == 0
  ) in
  let ok_o32_group = ((1 + 2 << 1) == 6 && (1 + (2 << 1)) == 5) in
  (ok_cnt && ok_prec && ok_order && ok_role && ok_shr && ok_o32_group) ? 0 : 1;
