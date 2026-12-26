// Pure-GS zero-libc runtime logic core for integration/native-app/ (C-FREEZE: zero C).
// Covers cohesive pure-logic invariants from:
//   - viewport.mjs (bounded virtualization window, segment rebase, seek validation)
//   - chromium.mjs (CDP port/timeout validation, bounded poll/backoff)
//   - visual-observation.mjs (viewportDeferred, visibility, container overflow clipping)
//   - visual-knowledge.mjs / visual-revision.mjs (proposal edit bounds gate)
//
// Non-recursive Frame ABI v1:
//   --ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result
//   mode=0: vp_window(count, scroll_top, vh, est_h, overscan)
//     -> out[0]=rc(0 ok, 1 bad_args), out[1]=start, out[2]=end, out[3]=mounted, out[4]=phys_height
//   mode=1: vp_seek_valid(idx, count)
//     -> out[0]=rc(0 ok, 1 bad_count), out[1]=1 valid / 0 invalid
//   mode=2: vp_rebase_origin(logical_top, max_phys)
//     -> out[0]=rc(0 ok, 1 bad_args), out[1]=origin, out[2]=phys_offset
//   mode=3: cdp_port_valid(port)
//     -> out[0]=0, out[1]=1 valid (1..65535) / 0 invalid
//   mode=4: cdp_retry_wait(attempt, base_ms, max_ms)
//     -> out[0]=rc(0 ok, 1 bad_args), out[1]=delay_ms
//   mode=5: vo_deferred(y, h, top, ch)
//     -> out[0]=rc(0 ok, 1 bad_args), out[1]=1 deferred / 0 visible
//   mode=6: vo_overflow_clipped(x, w, bx, bw, ox_hidden)
//     -> out[0]=rc(0 ok, 1 bad_args), out[1]=1 clipped / 0 ok
//   mode=7: vr_edit_valid(min_width, weight, relation_count)
//     -> out[0]=0, out[1]=1 valid / 0 rejected
//   mode=8: selftest() -> out[0]=0 if 10/10 PASS else 1, out[1]=passed

fn rl_res2(buf: ints, rc: int, v1: int) -> ints =
  ints_set(ints_set(buf, 0, rc), 1, v1);

fn rl_res3(buf: ints, rc: int, v1: int, v2: int) -> ints =
  ints_set(rl_res2(buf, rc, v1), 2, v2);

fn rl_res5(buf: ints, rc: int, v1: int, v2: int, v3: int, v4: int) -> ints =
  ints_set(ints_set(rl_res3(buf, rc, v1, v2), 3, v3), 4, v4);

fn rl_clamp_lo(x: int, lo: int) -> int =
  x < lo ? lo : x;

fn rl_clamp_hi(x: int, hi: int) -> int =
  x > hi ? hi : x;

fn rl_vp_start(count: int, scroll_top: int, est_h: int, overscan: int) -> int =
  let raw = scroll_top > 0 ? (scroll_top / est_h) - overscan : 0 in
  rl_clamp_hi(rl_clamp_lo(raw, 0), count);

fn rl_vp_end(count: int, scroll_top: int, vh: int, est_h: int, overscan: int) -> int =
  let vis = ((vh + est_h - 1) / est_h) + 1 in
  let st = rl_vp_start(count, scroll_top, est_h, overscan) in
  let raw = st + vis + overscan * 2 in
  rl_clamp_hi(raw, count);

fn rl_vp_phys_h(count: int, est_h: int) -> int =
  let total = count * est_h in
  total > 1048576 ? 1048576 : total;

fn rl_seek_ok(idx: int, count: int) -> int =
  (idx >= 0 && idx < count) ? 1 : 0;

fn rl_port_ok(port: int) -> int =
  (port >= 1 && port <= 65535) ? 1 : 0;

fn rl_retry_delay(attempt: int, base_ms: int, max_ms: int) -> int =
  let step = attempt < 0 ? 0 : (attempt > 6 ? 6 : attempt) in
  let mul = step == 0 ? 1 : (step == 1 ? 2 : (step == 2 ? 4 : (step == 3 ? 8 : (step == 4 ? 16 : (step == 5 ? 32 : 64))))) in
  let d = base_ms * mul in
  d > max_ms ? max_ms : d;

fn rl_vo_deferred(y: int, h: int, top: int, ch: int) -> int =
  (y < top - 1 || y + h > top + ch + 1) ? 1 : 0;

fn rl_vo_clipped(x: int, w: int, bx: int, bw: int, ox_hidden: int) -> int =
  ox_hidden == 0 ? 0 : ((x < bx - 1 || x + w > bx + bw + 1) ? 1 : 0);

fn rl_vr_valid(min_w: int, weight: int, rel_cnt: int) -> int =
  (min_w >= 0 && weight >= 0 && weight <= 1000 && rel_cnt >= 1 && rel_cnt <= 256) ? 1 : 0;

fn native_app_runtime_logic_gs(buf: ints) -> ints =
  let mode = ints_get(buf, 0, -1) in
  mode == 0 ?
    (let count = ints_get(buf, 1, -1) in
     let scroll_top = ints_get(buf, 2, -1) in
     let vh = ints_get(buf, 3, 0) in
     let est_h = ints_get(buf, 4, 0) in
     let overscan = ints_get(buf, 5, -1) in
     (count < 0 || scroll_top < 0 || vh <= 0 || est_h <= 0 || overscan < 0) ? rl_res2(buf, 1, 0) :
     (let st = rl_vp_start(count, scroll_top, est_h, overscan) in
      let en = rl_vp_end(count, scroll_top, vh, est_h, overscan) in
      let ph = rl_vp_phys_h(count, est_h) in
      rl_res5(buf, 0, st, en, en - st, ph))) :
  (mode == 1 ?
    (let idx = ints_get(buf, 1, -1) in
     let count = ints_get(buf, 2, -1) in
     count < 0 ? rl_res2(buf, 1, 0) : rl_res2(buf, 0, rl_seek_ok(idx, count))) :
  (mode == 2 ?
    (let ltop = ints_get(buf, 1, -1) in
     let max_p = ints_get(buf, 2, 0) in
     (ltop < 0 || max_p <= 0) ? rl_res2(buf, 1, 0) :
     (let seg = ltop / max_p in
      let orig = seg * max_p in
      rl_res3(buf, 0, orig, ltop - orig))) :
  (mode == 3 ?
    rl_res2(buf, 0, rl_port_ok(ints_get(buf, 1, 0))) :
  (mode == 4 ?
    (let att = ints_get(buf, 1, -1) in
     let base_ms = ints_get(buf, 2, 0) in
     let max_ms = ints_get(buf, 3, 0) in
     (att < 0 || base_ms <= 0 || max_ms < base_ms) ? rl_res2(buf, 1, 0) :
     rl_res2(buf, 0, rl_retry_delay(att, base_ms, max_ms))) :
  (mode == 5 ?
    (let y = ints_get(buf, 1, 0) in
     let h = ints_get(buf, 2, -1) in
     let top = ints_get(buf, 3, 0) in
     let ch = ints_get(buf, 4, 0) in
     (h < 0 || ch <= 0) ? rl_res2(buf, 1, 0) :
     rl_res2(buf, 0, rl_vo_deferred(y, h, top, ch))) :
  (mode == 6 ?
    (let x = ints_get(buf, 1, 0) in
     let w = ints_get(buf, 2, -1) in
     let bx = ints_get(buf, 3, 0) in
     let bw = ints_get(buf, 4, 0) in
     let ox = ints_get(buf, 5, 0) in
     (w < 0 || bw <= 0) ? rl_res2(buf, 1, 0) :
     rl_res2(buf, 0, rl_vo_clipped(x, w, bx, bw, ox))) :
  (mode == 7 ?
    rl_res2(buf, 0, rl_vr_valid(ints_get(buf, 1, -1), ints_get(buf, 2, -1), ints_get(buf, 3, 0))) :
  (mode == 8 ?
    (let t1 = (rl_vp_phys_h(100000, 220) == 1048576) ? 1 : 0 in
     let t2 = (rl_vp_end(100000, 0, 480, 220, 2) - rl_vp_start(100000, 0, 220, 2) == 8) ? 1 : 0 in
     let t3 = (rl_seek_ok(99999, 100000) == 1 && rl_seek_ok(100000, 100000) == 0) ? 1 : 0 in
     let t4 = (rl_port_ok(9222) == 1 && rl_port_ok(0) == 0 && rl_port_ok(70000) == 0) ? 1 : 0 in
     let t5 = (rl_retry_delay(3, 50, 1000) == 400 && rl_retry_delay(6, 50, 1000) == 1000) ? 1 : 0 in
     let t6 = (rl_vo_deferred(50, 40, 100, 400) == 1 && rl_vo_deferred(120, 40, 100, 400) == 0) ? 1 : 0 in
     let t7 = (rl_vo_clipped(10, 500, 0, 320, 1) == 1 && rl_vo_clipped(10, 500, 0, 320, 0) == 0) ? 1 : 0 in
     let t8 = (rl_vr_valid(0, 35, 4) == 1 && rl_vr_valid(0, 1001, 4) == 0) ? 1 : 0 in
     let t9 = (rl_vr_valid(-1, 10, 2) == 0 && rl_vr_valid(0, 10, 0) == 0) ? 1 : 0 in
     let t10 = (rl_vp_phys_h(10, 100) == 1000) ? 1 : 0 in
     let p = t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 + t9 + t10 in
     rl_res2(buf, p == 10 ? 0 : 1, p)) :
  rl_res2(buf, 2, -1)))))))));
