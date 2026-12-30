// Pure-GS Production Office Managers OS Frame-ABI v1 Persistent Session Worker (zero-libc)
// Reuses canonical, UNCHANGED std/session_loop.gs for apps/pure-gs/office-managers-os/main.gs (8q).
//
// Wire contract (exact parity with examples/zero-copy-frame-abi/frame_wrappers_bundle.gs):
//   Request : <II> header (slot_count=20, flags=0) + 80-byte payload (20 x i32 LE)
//   Response: 8-byte signed i64 LE (exact parity with office_managers_frame_decide_scalar)

/// Validates the request frame and invokes om_gs_governance_v113 with 8 decoded i64 arguments.
effect(mmap)
fn omsess_decide(buf:int) -> int =
  let status = sloop_gsf1_validate(buf, 16) in
  status != 0 ? (0 - status) :
  om_gs_governance_v113(
    sloop_rd64(buf, 16),
    sloop_rd64(buf, 24),
    sloop_rd64(buf, 32),
    sloop_rd64(buf, 40),
    om_i32_pack(sloop_rd64(buf, 48), sloop_rd64(buf, 56)),
    om_i32_pack(sloop_rd64(buf, 64), sloop_rd64(buf, 72))
  );

/// Handles one persistent Frame-ABI v1 request/response cycle on stdin/stdout, recording stop reasons at offset 640.
effect(read, write, mmap)
fn omsess_inner_step(m:int, _it_i:int) -> int =
  (sloop_rd64(m, 640) != 0) ? m :
  let rh = sloop_read_exact(m, 0, m + 128, 8) in
  rh == 0 ? sloop_wr64(m, 640, 1) :
  (rh < 0 ? sloop_wr64(m, 640, 2) :
  (sloop_hdr_ok(m + 128, 20, 0) == 0 ? sloop_wr64(m, 640, 3) :
  (let rp = sloop_read_exact(m, 0, m + 256, 80) in
   rp != 1 ? sloop_wr64(m, 640, 2) :
   (let res = omsess_decide(m + 256) in
    let mo = sloop_wr64(m + 512, 0, res) in
    let wr = sloop_write_exact(m, 1, mo, 8) in
    wr != 0 ? sloop_wr64(m, 640, 4) :
    sloop_wr64(m, 648, sloop_rd64(m, 648) + 1)))));

/// Runs up to 1000 inner request steps while the session stop flag at offset 640 remains zero.
effect(read, write, mmap)
fn omsess_outer_step(m:int, _it_o:int) -> int =
  (sloop_rd64(m, 640) != 0) ? m :
  iterate(omsess_inner_step, 1000, m);

/// Allocates a 4096-byte work buffer, runs the persistent Office Managers OS session loop, and exits with the mapped status code.
effect(read, write, mmap, exit_group)
fn main() -> int =
  let m = sys_mmap_rw(4096) in
  (m <= 0) ? sys_exit(1) :
  let m0 = sloop_wr64(m, 640, 0) in
  let m1 = sloop_wr64(m0, 648, 0) in
  let mf = iterate(omsess_outer_step, 1000, m1) in
  sys_exit(sloop_exit_code(sloop_rd64(mf, 640)));
