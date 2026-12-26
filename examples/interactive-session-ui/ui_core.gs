// Pure-GS Interactive Apps UI Session Core — Single-Request Baseline (x86_64-linux-elf64, zero-libc)
// Third independent context for canonical std/session_loop.gs (interactive_apps):
// input event handling, focus/layout/command state, and deterministic render-command output.
//
// Composed with std/session_loop.gs at build time for identical Frame ABI v1 codec helpers.
//
// Frame ABI v1: <II> header (slot_count=64, flags=0) + 64 x i32 payload (256 B)
// Modes (buf[0]):
//   0 = PING            -> status=0, version=1, frame_seq, render_hash
//   1 = INPUT_EVENT     -> (ev_type=buf[2], arg1=buf[3], arg2=buf[4])
//                          1=KEY_NAV (1=Tab,2=ShiftTab,3=Up,4=Down,5=Left,6=Right)
//                          2=RESIZE  (w=arg1 [320..7680], h=arg2 [240..4320])
//                          3=SCROLL  (delta_y=arg1, clamped 0..1000)
//                          4=CLICK   (x=arg1, y=arg2 hit-test -> focus + cursor)
//   2 = COMMAND         -> (cmd_id=buf[2])
//                          1=TOGGLE_MODAL, 2=CYCLE_PANEL_MODE, 3=RESET_VIEW,
//                          4=FOCUS_CMD_BAR, 5=COMMIT_FRAME
//   3 = RENDER_CMD      -> deterministic 4-op render command stream (CLEAR/SIDEBAR/EDITOR/OVERLAY)
//   4 = SELFTEST        -> 6/6 in-binary invariant checks
//   5 = STATELESS_EVENT -> pure input->layout->render_hash computation for A/B parity & bench
//
// Exit codes (fail-closed):
//   0 = ok / clean EOF
//   1 = mmap allocation failure
//   2 = truncated frame or read error
//   3 = invalid Frame ABI v1 header (slot_count != 64 or flags != 0)
//   4 = write error

effect(mmap)
fn ui_get(buf:int, idx:int) -> int =
  sloop_rd_i32(buf, idx * 4);

effect(mmap)
fn ui_set(buf:int, idx:int, v:int) -> int =
  sloop_wr_i32(buf, idx * 4, v);

effect(mmap)
fn ui_err(buf:int, code:int) -> int =
  ui_set(buf, 1, code);

fn ui_clamp(v:int, lo:int, hi:int) -> int =
  v < lo ? lo : (v > hi ? hi : v);

fn ui_mix(h:int, x:int) -> int =
  let x1 = x < 0 ? (0 - x) : x in
  let x2 = x1 % 1000000007 in
  let h1 = h % 1000000007 in
  ((h1 * 137 + x2 + 29) % 1000000007);

// Compute responsive sidebar width from viewport width and panel mode.
fn ui_sidebar_w(vw:int, panel_mode:int) -> int =
  panel_mode == 2 ? 0 : (vw >= 1000 ? 240 : (vw >= 720 ? 180 : 0));

// Hit-test pointer coordinates (x, y) against computed layout regions:
//   0 = toolbar (y < 40)
//   1 = sidebar (x < sidebar_w && y >= 40)
//   2 = editor  (default main area)
//   3 = command_bar (y >= vh - 32)
fn ui_hit_test(x:int, y:int, vw:int, vh:int, panel_mode:int) -> int =
  let sw = ui_sidebar_w(vw, panel_mode) in
  y < 40 ? 0 :
  (y >= vh - 32 ? 3 :
  ((sw > 0 && x < sw) ? 1 : 2));

// State layout at `st` (64+ bytes):
//   st + 0  : focus_id (0..3)
//   st + 4  : scroll_y (0..1000)
//   st + 8  : viewport_w
//   st + 12 : viewport_h
//   st + 16 : sidebar_w
//   st + 20 : panel_mode (0=normal, 1=split, 2=zen)
//   st + 24 : modal_open (0/1)
//   st + 28 : cursor_x (0..255)
//   st + 32 : cursor_y (0..255)
//   st + 36 : last_cmd
//   st + 40 : cmd_count
//   st + 44 : dirty_flags
//   st + 48 : initialized (0/1)
//   st + 56 : frame_seq (i64)
//   st + 64 : render_hash (i64)

effect(mmap)
fn ui_ensure_init(st:int) -> int =
  sloop_rd_i32(st, 48) != 0 ? st :
  (let s1 = sloop_wr_i32(st, 0, 2) in
   let s2 = sloop_wr_i32(s1, 4, 0) in
   let s3 = sloop_wr_i32(s2, 8, 1280) in
   let s4 = sloop_wr_i32(s3, 12, 720) in
   let s5 = sloop_wr_i32(s4, 16, 240) in
   let s6 = sloop_wr_i32(s5, 20, 0) in
   let s7 = sloop_wr_i32(s6, 24, 0) in
   let s8 = sloop_wr_i32(s7, 28, 0) in
   let s9 = sloop_wr_i32(s8, 32, 0) in
   let s10 = sloop_wr_i32(s9, 36, 0) in
   let s11 = sloop_wr_i32(s10, 40, 0) in
   let s12 = sloop_wr_i32(s11, 44, 1) in
   let s13 = sloop_wr_i32(s12, 48, 1) in
   let s14 = sloop_wr64(s13, 56, 0) in
   sloop_wr64(s14, 64, 31));

effect(mmap)
fn ui_bump(st:int, kind:int, a:int, b:int) -> int =
  let seq = sloop_rd64(st, 56) + 1 in
  let h0 = sloop_rd64(st, 64) in
  let h1 = ui_mix(ui_mix(ui_mix(h0, kind), a), b) in
  let cnt = sloop_rd_i32(st, 40) + 1 in
  let s1 = sloop_wr_i32(st, 40, cnt) in
  let s2 = sloop_wr64(s1, 56, seq) in
  sloop_wr64(s2, 64, h1);

effect(mmap)
fn ui_write_state_ack(buf:int, st:int) -> int =
  let b1 = ui_set(buf, 1, 0) in
  let b2 = ui_set(b1, 2, sloop_rd_i32(st, 0)) in
  let b3 = ui_set(b2, 3, sloop_rd_i32(st, 4)) in
  let b4 = ui_set(b3, 4, sloop_rd_i32(st, 16)) in
  let b5 = ui_set(b4, 5, sloop_rd_i32(st, 20)) in
  let b6 = ui_set(b5, 6, sloop_rd_i32(st, 24)) in
  let b7 = ui_set(b6, 7, sloop_rd_i32(st, 44)) in
  let b8 = ui_set(b7, 8, sloop_rd64(st, 56) & 2147483647) in
  ui_set(b8, 9, sloop_rd64(st, 64) & 2147483647);

effect(mmap)
fn ui_do_ping(buf:int, st:int) -> int =
  let b1 = ui_set(buf, 1, 0) in
  let b2 = ui_set(b1, 2, 1) in
  let b3 = ui_set(b2, 3, sloop_rd64(st, 56) & 2147483647) in
  ui_set(b3, 4, sloop_rd64(st, 64) & 2147483647);

effect(mmap)
fn ui_ev_key(buf:int, st:int, key_code:int) -> int =
  let f = sloop_rd_i32(st, 0) in
  let cx = sloop_rd_i32(st, 28) in
  let cy = sloop_rd_i32(st, 32) in
  let df = sloop_rd_i32(st, 44) in
  key_code == 1 ? (
    let s1 = sloop_wr_i32(st, 0, (f + 1) % 4) in
    let s2 = sloop_wr_i32(s1, 44, df | 2) in
    ui_write_state_ack(buf, ui_bump(s2, 11, key_code, (f + 1) % 4))
  ) : (key_code == 2 ? (
    let s1 = sloop_wr_i32(st, 0, (f + 3) % 4) in
    let s2 = sloop_wr_i32(s1, 44, df | 2) in
    ui_write_state_ack(buf, ui_bump(s2, 11, key_code, (f + 3) % 4))
  ) : (key_code == 3 ? (
    let ny = ui_clamp(cy - 1, 0, 255) in
    let s1 = sloop_wr_i32(st, 32, ny) in
    let s2 = sloop_wr_i32(s1, 44, df | 4) in
    ui_write_state_ack(buf, ui_bump(s2, 11, key_code, ny))
  ) : (key_code == 4 ? (
    let ny = ui_clamp(cy + 1, 0, 255) in
    let s1 = sloop_wr_i32(st, 32, ny) in
    let s2 = sloop_wr_i32(s1, 44, df | 4) in
    ui_write_state_ack(buf, ui_bump(s2, 11, key_code, ny))
  ) : (key_code == 5 ? (
    let nx = ui_clamp(cx - 1, 0, 255) in
    let s1 = sloop_wr_i32(st, 28, nx) in
    let s2 = sloop_wr_i32(s1, 44, df | 4) in
    ui_write_state_ack(buf, ui_bump(s2, 11, key_code, nx))
  ) : (key_code == 6 ? (
    let nx = ui_clamp(cx + 1, 0, 255) in
    let s1 = sloop_wr_i32(st, 28, nx) in
    let s2 = sloop_wr_i32(s1, 44, df | 4) in
    ui_write_state_ack(buf, ui_bump(s2, 11, key_code, nx))
  ) : ui_err(buf, 2))))));

effect(mmap)
fn ui_do_event(buf:int, st:int) -> int =
  let ev = ui_get(buf, 2) in
  let a1 = ui_get(buf, 3) in
  let a2 = ui_get(buf, 4) in
  let df = sloop_rd_i32(st, 44) in
  ev == 1 ? ui_ev_key(buf, st, a1) :
  (ev == 2 ? (
    (a1 < 320 || a1 > 7680 || a2 < 240 || a2 > 4320) ? ui_err(buf, 4) :
    (let pm = sloop_rd_i32(st, 20) in
     let sw = ui_sidebar_w(a1, pm) in
     let s1 = sloop_wr_i32(st, 8, a1) in
     let s2 = sloop_wr_i32(s1, 12, a2) in
     let s3 = sloop_wr_i32(s2, 16, sw) in
     let s4 = sloop_wr_i32(s3, 44, df | 1) in
     ui_write_state_ack(buf, ui_bump(s4, 12, a1, a2)))
  ) : (ev == 3 ? (
    let sy = ui_clamp(sloop_rd_i32(st, 4) + a1, 0, 1000) in
    let s1 = sloop_wr_i32(st, 4, sy) in
    let s2 = sloop_wr_i32(s1, 44, df | 16) in
    ui_write_state_ack(buf, ui_bump(s2, 13, a1, sy))
  ) : (ev == 4 ? (
    let vw = sloop_rd_i32(st, 8) in
    let vh = sloop_rd_i32(st, 12) in
    let pm = sloop_rd_i32(st, 20) in
    (a1 < 0 || a1 >= vw || a2 < 0 || a2 >= vh) ? ui_err(buf, 5) :
    (let hit = ui_hit_test(a1, a2, vw, vh, pm) in
     let nx = ui_clamp(a1 / 8, 0, 255) in
     let ny = ui_clamp(a2 / 8, 0, 255) in
     let s1 = sloop_wr_i32(st, 0, hit) in
     let s2 = sloop_wr_i32(s1, 28, nx) in
     let s3 = sloop_wr_i32(s2, 32, ny) in
     let s4 = sloop_wr_i32(s3, 44, df | 6) in
     ui_write_state_ack(buf, ui_bump(s4, 14, hit, nx * 256 + ny)))
  ) : ui_err(buf, 2))));

effect(mmap)
fn ui_do_command(buf:int, st:int) -> int =
  let cmd = ui_get(buf, 2) in
  let df = sloop_rd_i32(st, 44) in
  cmd == 1 ? (
    let nm = sloop_rd_i32(st, 24) == 0 ? 1 : 0 in
    let s1 = sloop_wr_i32(st, 24, nm) in
    let s2 = sloop_wr_i32(s1, 36, cmd) in
    let s3 = sloop_wr_i32(s2, 44, df | 8) in
    ui_write_state_ack(buf, ui_bump(s3, 21, cmd, nm))
  ) : (cmd == 2 ? (
    let np = (sloop_rd_i32(st, 20) + 1) % 3 in
    let vw = sloop_rd_i32(st, 8) in
    let sw = ui_sidebar_w(vw, np) in
    let s1 = sloop_wr_i32(st, 20, np) in
    let s2 = sloop_wr_i32(s1, 16, sw) in
    let s3 = sloop_wr_i32(s2, 36, cmd) in
    let s4 = sloop_wr_i32(s3, 44, df | 1) in
    ui_write_state_ack(buf, ui_bump(s4, 22, cmd, np))
  ) : (cmd == 3 ? (
    let vw = sloop_rd_i32(st, 8) in
    let sw = ui_sidebar_w(vw, 0) in
    let s1 = sloop_wr_i32(st, 0, 2) in
    let s2 = sloop_wr_i32(s1, 4, 0) in
    let s3 = sloop_wr_i32(s2, 16, sw) in
    let s4 = sloop_wr_i32(s3, 20, 0) in
    let s5 = sloop_wr_i32(s4, 24, 0) in
    let s6 = sloop_wr_i32(s5, 28, 0) in
    let s7 = sloop_wr_i32(s6, 32, 0) in
    let s8 = sloop_wr_i32(s7, 36, cmd) in
    let s9 = sloop_wr_i32(s8, 44, 31) in
    ui_write_state_ack(buf, ui_bump(s9, 23, cmd, 0))
  ) : (cmd == 4 ? (
    let s1 = sloop_wr_i32(st, 0, 3) in
    let s2 = sloop_wr_i32(s1, 36, cmd) in
    let s3 = sloop_wr_i32(s2, 44, df | 2) in
    ui_write_state_ack(buf, ui_bump(s3, 24, cmd, 3))
  ) : (cmd == 5 ? (
    let s1 = sloop_wr_i32(st, 36, cmd) in
    let s2 = sloop_wr_i32(s1, 44, 0) in
    ui_write_state_ack(buf, ui_bump(s2, 25, cmd, 0))
  ) : ui_err(buf, 3)))));

effect(mmap)
fn ui_do_render_cmd(buf:int, st:int) -> int =
  let vw = sloop_rd_i32(st, 8) in
  let vh = sloop_rd_i32(st, 12) in
  let sw = sloop_rd_i32(st, 16) in
  let pm = sloop_rd_i32(st, 20) in
  let modal = sloop_rd_i32(st, 24) in
  let cx = sloop_rd_i32(st, 28) in
  let cy = sloop_rd_i32(st, 32) in
  let f = sloop_rd_i32(st, 0) in
  let df = sloop_rd_i32(st, 44) in
  let ew = vw - sw in
  let seq = sloop_rd64(st, 56) & 2147483647 in
  let h = sloop_rd64(st, 64) & 2147483647 in
  let b1 = ui_set(buf, 1, 0) in
  let b2 = ui_set(b1, 2, seq) in
  let b3 = ui_set(b2, 3, h) in
  let b4 = ui_set(b3, 4, 4) in
  // Op 0: CLEAR
  let b5 = ui_set(b4, 5, 1) in
  let b6 = ui_set(b5, 6, vw) in
  let b7 = ui_set(b6, 7, vh) in
  let b8 = ui_set(b7, 8, df) in
  // Op 1: RECT_SIDEBAR
  let b9 = ui_set(b8, 9, 2) in
  let b10 = ui_set(b9, 10, 0) in
  let b11 = ui_set(b10, 11, sw) in
  let b12 = ui_set(b11, 12, vh - 40) in
  // Op 2: RECT_EDITOR
  let b13 = ui_set(b12, 13, 3) in
  let b14 = ui_set(b13, 14, sw) in
  let b15 = ui_set(b14, 15, ew) in
  let b16 = ui_set(b15, 16, f) in
  // Op 3: CURSOR_OVERLAY
  let b17 = ui_set(b16, 17, 4) in
  let b18 = ui_set(b17, 18, cx) in
  let b19 = ui_set(b18, 19, cy) in
  ui_set(b19, 20, modal * 16 + pm);

effect(mmap)
fn ui_do_selftest(buf:int) -> int =
  let t1 = (ui_sidebar_w(1280, 0) == 240 && ui_sidebar_w(1280, 2) == 0) ? 1 : 0 in
  let t2 = (ui_sidebar_w(800, 0) == 180 && ui_sidebar_w(640, 0) == 0) ? 1 : 0 in
  let t3 = (ui_clamp(-5, 0, 100) == 0 && ui_clamp(150, 0, 100) == 100) ? 1 : 0 in
  let t4 = (ui_hit_test(10, 10, 1280, 720, 0) == 0 && ui_hit_test(10, 700, 1280, 720, 0) == 3) ? 1 : 0 in
  let t5 = (ui_hit_test(50, 100, 1280, 720, 0) == 1 && ui_hit_test(400, 100, 1280, 720, 0) == 2) ? 1 : 0 in
  let t6 = (ui_mix(31, 42) == ui_mix(31, 42) && ui_mix(31, 42) != ui_mix(31, 43)) ? 1 : 0 in
  let passed = t1 + t2 + t3 + t4 + t5 + t6 in
  ui_set(ui_set(buf, 1, passed == 6 ? 0 : 1), 2, passed);

effect(mmap)
fn ui_do_stateless_event(buf:int) -> int =
  let ev = ui_get(buf, 2) in
  let vw = ui_get(buf, 3) in
  let vh = ui_get(buf, 4) in
  let f = ui_get(buf, 5) in
  let delta = ui_get(buf, 6) in
  (vw < 320 || vw > 7680 || vh < 240 || vh > 4320) ? ui_err(buf, 4) :
  (let sw = ui_sidebar_w(vw, ev % 3) in
   let ew = vw - sw in
   let nf = (f + delta) & 3 in
   let h = ui_mix(ui_mix(ui_mix(ui_mix(41, ev), vw), ew), nf) & 2147483647 in
   let b1 = ui_set(buf, 1, 0) in
   let b2 = ui_set(b1, 2, sw) in
   let b3 = ui_set(b2, 3, ew) in
   let b4 = ui_set(b3, 4, nf) in
   ui_set(b4, 5, h));

effect(mmap)
fn ui_dispatch(buf:int, st:int) -> int =
  let st0 = ui_ensure_init(st) in
  let mode = ui_get(buf, 0) in
  mode == 0 ? ui_do_ping(buf, st0) :
  (mode == 1 ? ui_do_event(buf, st0) :
  (mode == 2 ? ui_do_command(buf, st0) :
  (mode == 3 ? ui_do_render_cmd(buf, st0) :
  (mode == 4 ? ui_do_selftest(buf) :
  (mode == 5 ? ui_do_stateless_event(buf) :
  ui_err(buf, 1))))));

effect(read, write, mmap, exit_group)
fn main() -> int =
  let m = sys_mmap_rw(4096) in
  (m <= 0) ? sys_exit(1) :
  let rh = sloop_read_exact(m, 0, m + 128, 8) in
  rh == 0 ? sys_exit(0) :
  (rh < 0 ? sys_exit(2) :
  (sloop_hdr_ok(m + 128, 64, 0) == 0 ? sys_exit(3) :
  (let rp = sloop_read_exact(m, 0, m + 256, 256) in
   rp != 1 ? sys_exit(2) :
   (let buf2 = ui_dispatch(m + 256, m + 1024) in
    let wr = sloop_write_exact(m, 1, buf2, 256) in
    wr != 0 ? sys_exit(4) : sys_exit(0)))));
