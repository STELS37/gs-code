// Pure-GS zero-libc replacement of gc_evm_fee_components.c
// Region ABI (2 regions, 0 scalars):
//   out: ints (len >= 10) -> [ok, model, exec_lo, exec_hi, l1_lo, l1_hi, op_lo, op_hi, tot_lo, tot_hi]
//   inp: ints             -> [chain_id, raw_gl, raw_gp, raw_l1_in, raw_op_in]

fn evm_model_code(chain_id: int) -> int =
  (chain_id == 10 || chain_id == 8453 || chain_id == 42220) ? 2 :
  ((chain_id == 1 || chain_id == 56 || chain_id == 137 || chain_id == 42161 || chain_id == 43114) ? 1 : 0);

fn evm_buf125(raw: int) -> int =
  let r = (raw > 1000000000000000) ? 1000000000000000 : ((raw < 0) ? 0 : raw) in
  let t0 = r * 5 + 3 in
  let t1 = (t0 > 10000000000000000) ? 10000000000000000 : t0 in
  let q = t1 / 4 in
  (q > 2147483647) ? 2147483647 : q;

fn evm_hi32(n: int) -> int =
  let nv = (n > 4500000000000000000) ? 4500000000000000000 : ((n < 0) ? 0 : n) in
  let h = nv / 4294967296 in
  (h > 2147483647) ? 2147483647 : h;

fn to_s32(u: int) -> int =
  (u >= 2147483648) ? (u - 4294967296) : u;

fn pack_out(out: ints, ok: int, model: int, exec_u: int, l1_u: int, op_u: int) -> ints =
  let tot_u = exec_u + l1_u + op_u in
  let e_hi = evm_hi32(exec_u) in
  let l_hi = evm_hi32(l1_u) in
  let o_hi = evm_hi32(op_u) in
  let t_hi = evm_hi32(tot_u) in
  let e_lo = to_s32(exec_u - e_hi * 4294967296) in
  let l_lo = to_s32(l1_u - l_hi * 4294967296) in
  let o_lo = to_s32(op_u - o_hi * 4294967296) in
  let t_lo = to_s32(tot_u - t_hi * 4294967296) in
  let r0 = ints_set(out, 0, ok) in
  let r1 = ints_set(r0, 1, model) in
  let r2 = ints_set(r1, 2, e_lo) in
  let r3 = ints_set(r2, 3, e_hi) in
  let r4 = ints_set(r3, 4, l_lo) in
  let r5 = ints_set(r4, 5, l_hi) in
  let r6 = ints_set(r5, 6, o_lo) in
  let r7 = ints_set(r6, 7, o_hi) in
  let r8 = ints_set(r7, 8, t_lo) in
  ints_set(r8, 9, t_hi);

fn gc_evm_fee_components_main(out: ints, inp: ints) -> ints =
  let chain_id = ints_get(inp, 0, 0) in
  let raw_gl = ints_get(inp, 1, 0) in
  let raw_gp = ints_get(inp, 2, 0) in
  let raw_l1 = ints_get(inp, 3, 0) in
  let raw_op = ints_get(inp, 4, 0) in
  let gl = (raw_gl >= 0 && raw_gl <= 2000000000) ? raw_gl : 0 in
  let gp = (raw_gp >= 0 && raw_gp <= 2000000000) ? raw_gp : 0 in
  let model = evm_model_code(chain_id) in
  let exec_u = gl * gp in
  let l1_u = (model == 2) ? evm_buf125(raw_l1) : 0 in
  let op_u = (model == 2) ? evm_buf125(raw_op) : 0 in
  let ok = (model > 0 && gl > 0 && gp > 0) ? 1 : 0 in
  pack_out(out, ok, model, exec_u, l1_u, op_u);
