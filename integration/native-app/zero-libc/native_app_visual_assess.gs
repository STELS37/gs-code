// Pure-GS replacement for native_app_visual_assess.c (C-FREEZE: zero C).
// Non-recursive Frame ABI v1 (--ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result):
//   mode=0: round64_ratio(num=buf[1], den=buf[2]) -> out[0]=0 OK / 1 bad_den, out[1]=val
//   mode=1: is_clipped(x, y, w, h, vw, vh) -> out[0]=0 OK / 1 bad_dim, out[1]=1 clipped / 0 fit
//   mode=2: obscured_hits(ax, ay, aw, ah, bx, by, bw, bh) -> out[0]=0 OK, out[1]=blocked (0..5)
//   mode=3: check_cases() -> out[0]=0 OK / 1 fail, out[1]=5

fn va_res(buf: ints, rc: int, v: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v);

fn va_round64(num: int, den: int) -> int =
  let scaled = num * 64 in
  scaled >= 0 ? ((scaled + den / 2) / den) : (-(((-scaled) + den / 2) / den));

fn va_clipped(x: int, y: int, w: int, h: int, vw: int, vh: int) -> int =
  (x < -1 || x + w > vw + 1 || y < -1 || y + h > vh + 1) ? 1 : 0;

fn va_hit(ax: int, ay: int, aw: int, ah: int, fx: int, fy: int, bx: int, by: int, bw: int, bh: int) -> int =
  let px = ax + (aw * fx) / 4 in
  let py = ay + (ah * fy) / 4 in
  (px >= bx && px < bx + bw && py >= by && py < by + bh) ? 1 : 0;

fn va_obscured(ax: int, ay: int, aw: int, ah: int, bx: int, by: int, bw: int, bh: int) -> int =
  va_hit(ax, ay, aw, ah, 2, 2, bx, by, bw, bh) +
  va_hit(ax, ay, aw, ah, 1, 1, bx, by, bw, bh) +
  va_hit(ax, ay, aw, ah, 3, 1, bx, by, bw, bh) +
  va_hit(ax, ay, aw, ah, 1, 3, bx, by, bw, bh) +
  va_hit(ax, ay, aw, ah, 3, 3, bx, by, bw, bh);

fn native_app_visual_assess(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let den = ints_get(buf, 2, 0) in
     den <= 0 ? va_res(buf, 1, 0) : va_res(buf, 0, va_round64(ints_get(buf, 1, 0), den))) :
  (mode == 1 ?
    (let w = ints_get(buf, 3, -1) in
     let h = ints_get(buf, 4, -1) in
     let vw = ints_get(buf, 5, 0) in
     let vh = ints_get(buf, 6, 0) in
     (w < 0 || h < 0 || vw <= 0 || vh <= 0) ? va_res(buf, 1, 0) :
     va_res(buf, 0, va_clipped(ints_get(buf, 1, 0), ints_get(buf, 2, 0), w, h, vw, vh))) :
  (mode == 2 ?
    va_res(buf, 0, va_obscured(
      ints_get(buf, 1, 0), ints_get(buf, 2, 0), ints_get(buf, 3, 0), ints_get(buf, 4, 0),
      ints_get(buf, 5, 0), ints_get(buf, 6, 0), ints_get(buf, 7, 0), ints_get(buf, 8, 0))) :
  (mode == 3 ?
    (let c1 = va_clipped(0, 0, 500, 40, 320, 600) == 1 ? 1 : 0 in
     let c2 = va_clipped(12, 16, 296, 40, 320, 600) == 0 ? 1 : 0 in
     let c3 = va_obscured(0, 0, 200, 60, 0, 0, 200, 60) == 5 ? 1 : 0 in
     let c4 = va_obscured(0, 0, 200, 60, 220, 0, 200, 60) == 0 ? 1 : 0 in
     let c5 = va_round64(1, 2) == 32 ? 1 : 0 in
     let p = c1 + c2 + c3 + c4 + c5 in
     va_res(buf, p == 5 ? 0 : 1, p)) :
  va_res(buf, 2, -1))));
