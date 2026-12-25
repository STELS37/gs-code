// Pure-GS zero-libc replacement of gs_greenchat_guard_hub_laws.c (batch13)
fn law_ssrf_forbidden_v4(b0: int, b1: int, b2: int) -> int =
  (b0 == 0 || b0 == 10 || b0 == 127 || b0 >= 224 ||
   (b0 == 100 && b1 >= 64 && b1 <= 127) ||
   (b0 == 169 && b1 == 254) ||
   (b0 == 172 && b1 >= 16 && b1 <= 31) ||
   (b0 == 192 && b1 == 168) ||
   (b0 == 192 && b1 == 0 && (b2 == 0 || b2 == 2))) ? 1 : 0;

fn law_fee_ok(cls: int, fee: int) -> int =
  (cls == 3 || fee == 0) ? 1 :
  let rev = (cls == 1) ? ((fee * 2500) / 15000) : ((fee * 2000) / 10000) in
  let to_fees = fee - rev in
  ((to_fees + rev) == fee) ? 1 : 0;

fn law_par_swap_ok(fg: int, tg: int, amt: int, bp: int) -> int =
  (bp > 10000) ? 0 :
  (fg == 1 && tg == 1) ? 1 :
  let fee = (amt * bp) / 10000 in
  ((fee + (amt - fee)) == amt) ? 1 : 0;

fn law_yield_susp(susp: int, kyc: int, amt: int, min_s: int, lock_d: int) -> int =
  (susp != 0) ? 0 :
  (kyc < 1 || amt < min_s || lock_d < 7) ? 0 : 1;

fn law_evm_cap_ok(base_f: int, max_f: int, prio: int, gas_l: int) -> int =
  (gas_l > 0 && max_f >= base_f && prio <= max_f) ? 1 : 0;

fn gs_greenchat_guard_hub_laws_main() -> int =
  let ok =
    ((law_ssrf_forbidden_v4(127, 0, 0) == 1 && law_ssrf_forbidden_v4(8, 8, 8) == 0) ? 1 : 0) +
    ((law_ssrf_forbidden_v4(10, 0, 0) == 1 && law_ssrf_forbidden_v4(192, 168, 1) == 1) ? 1 : 0) +
    ((law_fee_ok(1, 1500000) == 1 && law_fee_ok(2, 1000000) == 1 && law_fee_ok(3, 999999) == 1) ? 1 : 0) +
    ((law_par_swap_ok(1, 1, 1000, 30) == 1 && law_par_swap_ok(0, 1, 1000, 30) == 1) ? 1 : 0) +
    ((law_yield_susp(1, 2, 1000, 100, 30) == 0 && law_yield_susp(0, 2, 1000, 100, 30) == 1) ? 1 : 0) +
    ((law_evm_cap_ok(10, 50, 20, 21000) == 1 && law_evm_cap_ok(50, 10, 5, 21000) == 0) ? 1 : 0)
  in
  (ok == 6) ? 0 : 1;
