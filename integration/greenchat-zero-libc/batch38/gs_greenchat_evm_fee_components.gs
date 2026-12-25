// Pure-GS zero-libc replacement of gs_greenchat_evm_fee_components.c (batch38)
fn evm_model_code(chain_id: int) -> int =
  (chain_id == 10 || chain_id == 8453 || chain_id == 42220) ? 2 :
  ((chain_id == 1 || chain_id == 56 || chain_id == 137 || chain_id == 42161 || chain_id == 43114) ? 1 : 0);

fn evm_buf125(raw: int) -> int =
  let r = (raw > 1000000000000000) ? 1000000000000000 : ((raw < 0) ? 0 : raw) in
  (r * 5 + 3) / 4;

fn evm_hi(v: int) -> int =
  let nv = (v > 4500000000000000000) ? 4500000000000000000 : ((v < 0) ? 0 : v) in
  let h = nv / 4294967296 in
  (h > 2147483647) ? 2147483647 : h;

fn evm_lo(v: int) -> int =
  let nv = (v > 4500000000000000000) ? 4500000000000000000 : ((v < 0) ? 0 : v) in
  nv - evm_hi(nv) * 4294967296;

fn check_case(chain_id: int, raw_gl: int, raw_gp: int, raw_l1_in: int, raw_op_in: int,
              exp_valid: int, exp_model: int, exp_exec_lo: int, exp_exec_hi: int,
              exp_l1_lo: int, exp_op_lo: int, exp_tot_lo: int) -> int =
  let gl = (raw_gl >= 0 && raw_gl <= 2000000000) ? raw_gl : 0 in
  let gp = (raw_gp >= 0 && raw_gp <= 2000000000) ? raw_gp : 0 in
  let rl1 = (raw_l1_in >= 0 && raw_l1_in <= 1000000000000000) ? raw_l1_in : 0 in
  let rop = (raw_op_in >= 0 && raw_op_in <= 1000000000000000) ? raw_op_in : 0 in
  let m = evm_model_code(chain_id) in
  let ex = gl * gp in
  let l1 = (m == 2) ? evm_buf125(rl1) : 0 in
  let op = (m == 2) ? evm_buf125(rop) : 0 in
  let tot = ex + l1 + op in
  let v = (m > 0 && gl > 0 && gp > 0) ? 1 : 0 in
  (v == exp_valid && m == exp_model &&
   evm_lo(ex) == exp_exec_lo && evm_hi(ex) == exp_exec_hi &&
   evm_lo(l1) == exp_l1_lo && evm_lo(op) == exp_op_lo &&
   evm_lo(tot) == exp_tot_lo) ? 1 : 0;

fn gs_greenchat_evm_fee_components_main() -> int =
  let ok =
    check_case(10, 21000, 1000, 100, 4, 1, 2, 21000000, 0, 125, 5, 21000130) +
    check_case(1, 21000, 1000, 100, 4, 1, 1, 21000000, 0, 0, 0, 21000000) +
    check_case(999, 21000, 1000, 0, 0, 0, 0, 21000000, 0, 0, 0, 21000000)
  in
  (ok == 3) ? 0 : 1;
