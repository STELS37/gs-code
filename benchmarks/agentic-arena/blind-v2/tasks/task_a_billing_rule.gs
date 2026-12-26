fn rule_pct(tier: int, promo: int) -> int =
  (tier == 1 ? 5 : (tier == 2 ? 12 : (tier >= 3 ? 18 : 0))) + (promo == 1 ? 4 : 0);

fn rule_settle(amount: int, tier: int, promo: int) -> int =
  let pct = rule_pct(tier, promo) in
  let raw_disc = (amount * pct) / 100 in
  let cap = tier >= 3 ? 7000 : 4500 in
  let disc = raw_disc > cap ? cap : raw_disc in
  let sub = amount - disc in
  let tax = sub >= 10000 ? (sub * 10 + 50) / 100 : (sub * 7 + 50) / 100 in
  sub + tax;

fn rule_step(acc: int, idx: int) -> int =
  let i = idx + 1 in
  acc + rule_settle(i * 950 + 300, i % 4, i % 2);

fn main(x: int) -> int =
  iterate(rule_step, 40, 0) == 777481 ? 0 : 1;
