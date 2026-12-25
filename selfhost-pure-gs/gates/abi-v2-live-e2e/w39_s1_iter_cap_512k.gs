// W39: verify lifted global iterate() cap 262144->524288 (300000 iterations)
fn step_acc(s:int,i:int) -> int = s + 1;
fn main(x:int) -> int =
  let y = iterate(step_acc, 300000, x) in
  y == x + 300000 ? 0 : 1;
