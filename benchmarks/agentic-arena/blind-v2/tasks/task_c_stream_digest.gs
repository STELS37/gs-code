fn stream_val(i: int) -> int =
  ((i * 37 + 17) % 101) + (i % 5) * 8;

fn stream_hash_step(st: int, idx: int) -> int =
  let i = idx + 1 in
  let v = stream_val(i) in
  let w1 = st / 10000000000000 in
  let rem = st % 10000000000000 in
  let w2 = rem / 10000000000 in
  let h = rem % 10000000000 in
  let avg = (w1 + w2 + v) / 3 in
  let nh = avg >= 72 ? (h * 33 + v) % 1000000007 : (h * 31 + avg) % 1000000007 in
  w2 * 10000000000000 + v * 10000000000 + nh;

fn stream_alert_step(st: int, idx: int) -> int =
  let i = idx + 1 in
  let v = stream_val(i) in
  let w1 = st / 1000000 in
  let rem = st % 1000000 in
  let w2 = rem / 1000 in
  let al = rem % 1000 in
  let avg = (w1 + w2 + v) / 3 in
  w2 * 1000000 + v * 1000 + al + (avg >= 72 ? 1 : 0);

fn main(x: int) -> int =
  let h = (iterate(stream_hash_step, 200, 2166136) % 10000000000) % 1000000 in
  let al = iterate(stream_alert_step, 200, 0) % 1000 in
  (h * 1000 + al) == 695056071 ? 0 : 1;
