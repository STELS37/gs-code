// Pure-GS zero-libc replacement of gs_greenchat_external_market_quote_policy.c (batch42)
fn quote_policy_status(risk: int, fee: int, slip: int, max_spr: int, max_age: int) -> int =
  (risk < 0 || risk > 5000 || fee < 0 || fee > 5000 || slip < 0 || slip > 5000) ? 1 :
  ((max_spr < 1 || max_spr > 5000) ? 2 :
  ((max_age < 1 || max_age > 3600) ? 3 :
  (((risk + fee + slip) <= 0 || (risk + fee + slip) >= 10000) ? 4 : 0)));

fn quote_book_status(max_spr: int, max_age: int, now: int, obs: int, bid: int, ask: int) -> int =
  (now < 0 || obs < 0) ? 5 :
  ((obs > now) ? 6 :
  (((now - obs) > max_age) ? 7 :
  ((bid <= 0 || ask <= 0) ? 8 :
  ((bid > ask) ? 9 :
  ((ask > 2000000000) ? 10 :
  (let width = ask - bid in
   let midpoint = (ask + bid) / 2 in
   (midpoint <= 0 || (width * 10000) > (max_spr * midpoint)) ? 10 : 0))))));

fn gs_greenchat_external_market_quote_policy_main() -> int =
  let ok =
    ((quote_policy_status(50, 10, 5, 100, 60) == 0) ? 1 : 0) +
    ((quote_policy_status(0, 0, 0, 100, 60) == 4) ? 1 : 0) +
    ((quote_book_status(100, 60, 1000, 990, 1000000, 1005000) == 0) ? 1 : 0) +
    ((quote_book_status(100, 60, 1000, 1001, 1000000, 1005000) == 6) ? 1 : 0) +
    ((quote_book_status(100, 60, 1000, 990, 1000000, 1100000) == 10) ? 1 : 0)
  in
  (ok == 5) ? 0 : 1;
