// Pure-GS Production MyVPN Frame-ABI v1 Persistent Session Worker (zero-libc)
// Reuses canonical, UNCHANGED std/session_loop.gs for MyVPN v326 frame decision logic.
//
// Wire contract (exact parity with examples/zero-copy-frame-abi/frame_wrappers_bundle.gs):
//   Request : <II> header (slot_count=18, flags=0) + 72-byte payload (18 x i32 LE)
//   Response: 8-byte signed i64 LE (exact parity with myvpn_frame_decide_scalar)

/// Validates MyVPN frame header fields (magic, version, payload length, opcode) and returns 0 or an error code.
effect(mmap)
fn mvsess_validate(buf:int) -> int =
  let magic = sloop_rd_i32(buf, 0) in
  let ver = sloop_rd_i32(buf, 4) in
  let op = sloop_rd_i32(buf, 8) in
  let plen = sloop_rd_i32(buf, 12) in
  magic != 1196639793 ? 1 :
  (ver != 1 ? 2 :
  (plen < 14 || plen > 60 ? 3 :
  (op != 1 ? 4 : 0)));

/// Validates the request frame and dispatches to the MyVPN kernel decision handler.
effect(mmap)
fn mvsess_decide(buf:int) -> int =
  let status = mvsess_validate(buf) in
  status != 0 ? (0 - status) :
  let rtt_a = sloop_rd_i32(buf, 16) in
  let load_a = sloop_rd_i32(buf, 20) in
  let rtt_b = sloop_rd_i32(buf, 24) in
  let load_b = sloop_rd_i32(buf, 28) in
  let quota_a = sloop_rd_i32(buf, 32) in
  let quota_b = sloop_rd_i32(buf, 36) in
  let relay_mask = sloop_rd_i32(buf, 40) in
  let drain_a = sloop_rd_i32(buf, 44) in
  let drain_b = sloop_rd_i32(buf, 48) in
  let cb_a_open = sloop_rd_i32(buf, 52) in
  let cb_b_open = sloop_rd_i32(buf, 56) in
  let flap_count = sloop_rd_i32(buf, 60) in
  let quic_ok = sloop_rd_i32(buf, 64) in
  let loss_pct = sloop_rd_i32(buf, 68) in
  let pick = mvpn_v326_pick(rtt_a, load_a, rtt_b, load_b, quota_a, quota_b, relay_mask, drain_a, drain_b, cb_a_open, cb_b_open, flap_count) in
  let mode = mvpn_v326_transport(pick, rtt_a, rtt_b, quic_ok, loss_pct) in
  pick * 10 + mode;

/// Handles one persistent Frame-ABI v1 request/response cycle on stdin/stdout, recording stop reasons at offset 640.
effect(read, write, mmap)
fn mvsess_inner_step(m:int, _it_i:int) -> int =
  (sloop_rd64(m, 640) != 0) ? m :
  let rh = sloop_read_exact(m, 0, m + 128, 8) in
  rh == 0 ? sloop_wr64(m, 640, 1) :
  (rh < 0 ? sloop_wr64(m, 640, 2) :
  (sloop_hdr_ok(m + 128, 18, 0) == 0 ? sloop_wr64(m, 640, 3) :
  (let rp = sloop_read_exact(m, 0, m + 256, 72) in
   rp != 1 ? sloop_wr64(m, 640, 2) :
   (let res = mvsess_decide(m + 256) in
    let mo = sloop_wr64(m + 512, 0, res) in
    let wr = sloop_write_exact(m, 1, mo, 8) in
    wr != 0 ? sloop_wr64(m, 640, 4) :
    sloop_wr64(m, 648, sloop_rd64(m, 648) + 1)))));

/// Runs up to 1000 inner request steps while the session stop flag at offset 640 remains zero.
effect(read, write, mmap)
fn mvsess_outer_step(m:int, _it_o:int) -> int =
  (sloop_rd64(m, 640) != 0) ? m :
  iterate(mvsess_inner_step, 1000, m);

/// Allocates a 4096-byte work buffer, runs the persistent MyVPN session loop, and exits with the mapped status code.
effect(read, write, mmap, exit_group)
fn main() -> int =
  let m = sys_mmap_rw(4096) in
  (m <= 0) ? sys_exit(1) :
  let m0 = sloop_wr64(m, 640, 0) in
  let m1 = sloop_wr64(m0, 648, 0) in
  let mf = iterate(mvsess_outer_step, 1000, m1) in
  sys_exit(sloop_exit_code(sloop_rd64(mf, 640)));
