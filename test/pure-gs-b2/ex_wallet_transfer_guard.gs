// Pure-GS zero-libc guard for examples/wallet/transfer.ts + view.ts
// buf[0]=mode (0=transfer, 1=selftest), buf[1]=src, buf[2]=dst, buf[3]=amt, buf[4]=fee, buf[5]=dst_id
fn wt_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn wt_rc(src: int, dst: int, amt: int, fee: int, dst_id: int) -> int =
  dst_id <= 0 ? 201 :
  ((src < 0 || dst < 0) ? 202 :
  ((amt <= 0 || fee < 0) ? 203 :
  (amt > src - fee ? 204 :
  (dst > 2000000000 - amt ? 205 : 0))));

fn ex_wallet_transfer_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let src = ints_get(buf, 1, -1) in
     let dst = ints_get(buf, 2, -1) in
     let amt = ints_get(buf, 3, -1) in
     let fee = ints_get(buf, 4, -1) in
     let did = ints_get(buf, 5, -1) in
     let r = wt_rc(src, dst, amt, fee, did) in
     r == 0 ? wt_res(buf, 0, src - amt - fee) : wt_res(buf, r, -1)) :
  (mode == 1 ?
    (let ok = (wt_rc(500, 100, 120, 5, 7) == 0 ? 1 : 0) +
              (wt_rc(500, 100, 10, 0, 0) == 201 ? 1 : 0) +
              (wt_rc(-1, 100, 5, 0, 1) == 202 ? 1 : 0) +
              (wt_rc(100, 0, 0, 0, 1) == 203 ? 1 : 0) +
              (wt_rc(100, 0, 95, 6, 1) == 204 ? 1 : 0) +
              (wt_rc(100, 2000000000, 1, 0, 1) == 205 ? 1 : 0) in
     ok == 6 ? wt_res(buf, 0, 6) : wt_res(buf, 1, ok)) :
  wt_res(buf, 2, -1));
