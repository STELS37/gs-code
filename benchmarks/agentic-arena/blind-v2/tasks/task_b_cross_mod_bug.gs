fn mod_line_cost(qty: int, unit: int, limit: int) -> int =
  qty <= 0 || unit <= 0 ? -1 : (qty * unit > limit ? -2 : qty * unit);

fn mod_step(state: int, idx: int) -> int =
  let i = idx + 1 in
  let sum = state / 100 in
  let rej = state % 100 in
  let c = mod_line_cost((i % 7) + 1, ((i * 13) % 50) + 10, 220) in
  c < 0 ? (sum * 100 + rej + 1) :
  (sum + c <= 4000 ? ((sum + c) * 100 + rej) : (sum * 100 + rej + 1));

fn main(x: int) -> int =
  iterate(mod_step, 60, 0) == 398622 ? 0 : 1;
