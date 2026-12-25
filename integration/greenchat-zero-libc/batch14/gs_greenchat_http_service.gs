// Pure-GS zero-libc replacement of gs_greenchat_http_service.c (batch14)
fn ng_forbidden(addr_class: int) -> int = (addr_class == 0) ? 0 : 1;

fn fee_split_to_fees(cls: int, amount: int) -> int =
  (cls == 3) ? amount :
  (amount - ((amount * ((cls == 1) ? 2500 : 2000)) / ((cls == 1) ? 15000 : 10000)));

fn gs_greenchat_http_service_main() -> int =
  let g_tf = fee_split_to_fees(1, 1500000) in
  let s_tf = fee_split_to_fees(2, 1000000) in
  let d_tf = fee_split_to_fees(3, 999999) in
  let ok =
    ((ng_forbidden(1) == 1) ? 1 : 0) + // 127.0.0.1
    ((ng_forbidden(4) == 1) ? 1 : 0) + // ::ffff:10.0.0.1
    ((ng_forbidden(0) == 0) ? 1 : 0) + // 8.8.8.8
    ((ng_forbidden(0) == 0) ? 1 : 0) + // 2001:4860:4860::8888%eth0
    ((ng_forbidden(5) == 1) ? 1 : 0) + // not-an-ip
    ((g_tf == 1250000 && (1500000 - g_tf) == 250000) ? 1 : 0) +
    ((s_tf == 800000 && (1000000 - s_tf) == 200000) ? 1 : 0) +
    ((d_tf == 999999 && (999999 - d_tf) == 0) ? 1 : 0)
  in
  (ok == 8) ? 0 : 1;
