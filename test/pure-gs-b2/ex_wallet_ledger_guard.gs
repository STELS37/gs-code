// Pure-GS zero-libc guard for examples/wallet/ledger.ts
// buf[0]=mode (0=debit, 1=selftest), buf[1]=balance, buf[2]=amount
fn wl_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn wl_rc(bal: int, amt: int) -> int =
  bal < 0 ? 101 : (amt < 0 ? 102 : (amt > bal ? 103 : 0));

fn ex_wallet_ledger_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let bal = ints_get(buf, 1, -1) in
     let amt = ints_get(buf, 2, -1) in
     let r = wl_rc(bal, amt) in
     r == 0 ? wl_res(buf, 0, bal - amt) : wl_res(buf, r, -1)) :
  (mode == 1 ?
    (let ok = (wl_rc(100, 30) == 0 ? 1 : 0) +
              (wl_rc(100, 100) == 0 ? 1 : 0) +
              (wl_rc(-1, 0) == 101 ? 1 : 0) +
              (wl_rc(100, -5) == 102 ? 1 : 0) +
              (wl_rc(50, 51) == 103 ? 1 : 0) in
     ok == 5 ? wl_res(buf, 0, 5) : wl_res(buf, 1, ok)) :
  wl_res(buf, 2, -1));
