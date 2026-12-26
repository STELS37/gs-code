// Pure-GS zero-libc guard for examples/http-wallet/frontend/api.ts + view.ts
// buf[0]=mode (0=check, 1=selftest), buf[1]=status, buf[2]=is_json, buf[3]=balance, buf[4]=max_bal
fn hw_res(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn hw_rc(st: int, ij: int, bal: int, mb: int) -> int =
  (st < 200 || st >= 300) ? 301 :
  (ij != 1 ? 302 :
  (mb <= 0 ? 303 :
  ((bal < 0 || bal > mb) ? 304 : 0)));

fn ex_http_wallet_api_guard(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let st = ints_get(buf, 1, -1) in
     let ij = ints_get(buf, 2, -1) in
     let bal = ints_get(buf, 3, -1) in
     let mb = ints_get(buf, 4, -1) in
     let r = hw_rc(st, ij, bal, mb) in
     r == 0 ? hw_res(buf, 0, bal) : (r == 301 ? hw_res(buf, 301, st) : hw_res(buf, r, -1))) :
  (mode == 1 ?
    (let ok = (hw_rc(200, 1, 2500, 100000) == 0 ? 1 : 0) +
              (hw_rc(404, 1, 10, 100) == 301 ? 1 : 0) +
              (hw_rc(200, 0, 10, 100) == 302 ? 1 : 0) +
              (hw_rc(200, 1, 10, 0) == 303 ? 1 : 0) +
              (hw_rc(200, 1, 101, 100) == 304 ? 1 : 0) in
     ok == 5 ? hw_res(buf, 0, 5) : hw_res(buf, 1, ok)) :
  hw_res(buf, 2, -1));
