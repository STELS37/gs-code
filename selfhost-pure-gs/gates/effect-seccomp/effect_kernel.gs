// Pillar 1A + 1B combined pure-GS kernel:
// Uses zero-cost `record` + `bits(...)` AND static `effect(...)` call-graph annotations.
record TelemetryFrame {
  tag: int;
  flags: int;
  level: bits(flags, 0..7);
  code: bits(flags, 8..23);
  metric: int;
};

effect(pure) fn compute_score(level: int, code: int, metric: int) -> int =
  (level * 100) + code + (metric * 3);

effect(stdin) fn read_score(buf: ints) -> int =
  let lvl = TelemetryFrame::get_level(buf) in
  let cd = TelemetryFrame::get_code(buf) in
  let met = TelemetryFrame::get_metric(buf) in
  compute_score(lvl, cd, met);

effect(stdin, stdout) fn effect_main(buf: ints) -> ints =
  let score = read_score(buf) in
  let b1 = TelemetryFrame::set_level(buf, 7) in
  let b2 = TelemetryFrame::set_code(b1, 200) in
  TelemetryFrame::set_metric(b2, score);
