// Pure-GS zero-libc replacement of gs_greenchat_resident_rpc.c (batch15)
fn rpc_netguard(a: int, b: int, c: int, d: int) -> int =
  (a == 127 || a == 10 || (a == 169 && b == 254) || (a == 192 && b == 168) ||
   (a == 172 && b >= 16 && b <= 31) || a == 0) ? 1 : 0;

fn rpc_fee_to_fees(cls: int, fee: int) -> int =
  (cls == 3) ? fee :
  (fee - ((fee * ((cls == 1) ? 2500 : 2000)) / ((cls == 1) ? 15000 : 10000)));

fn rpc_yield_ok(pool: int, risk: int, margin: int, active: int) -> int =
  (active == 1 && pool >= (risk + margin)) ? 1 : 0;

fn rpc_evm_fee(base: int, max_fee: int, tip: int, gas: int, cap: int) -> int =
  let eff = ((base + tip) < max_fee) ? (base + tip) : max_fee in
  let cost = eff * gas in
  (cost <= cap) ? eff : 0;

fn gs_greenchat_resident_rpc_main() -> int =
  let tf = rpc_fee_to_fees(1, 15000) in
  let tr = 15000 - tf in
  let eff = rpc_evm_fee(10, 20, 5, 21000, 500000) in
  let ok =
    ((rpc_netguard(127, 0, 0, 1) == 1) ? 1 : 0) +
    ((rpc_netguard(8, 8, 8, 8) == 0) ? 1 : 0) +
    ((tf == 12500 && tr == 2500) ? 1 : 0) +
    ((rpc_yield_ok(500, 100, 90, 1) == 1) ? 1 : 0) +
    ((eff == 15 && (20 * 21000) == 420000) ? 1 : 0)
  in
  (ok == 5) ? 0 : 1;
