// Pure-GS Production GreenChat Frame-ABI v1 Persistent Session Worker (zero-libc)
// Reuses canonical, UNCHANGED std/session_loop.gs for apps/pure-gs/greenchat/main.gs (16q).
//
// Wire contract (exact parity with examples/zero-copy-frame-abi/frame_wrappers_bundle.gs):
//   Request : <II> header (slot_count=36, flags=0) + 144-byte payload (36 x i32 LE)
//   Response: 8-byte signed i64 LE (exact parity with greenchat_frame_decide_scalar)

/// Validates GreenChat frame header fields (magic, version, payload length, opcode) and returns 0 or an error code.
effect(mmap)
fn gcsess_validate(buf:int) -> int =
  let magic = sloop_rd_i32(buf, 0) in
  let ver = sloop_rd_i32(buf, 4) in
  let op = sloop_rd_i32(buf, 8) in
  let plen = sloop_rd_i32(buf, 12) in
  magic != 1196639793 ? 1 :
  (ver != 1 ? 2 :
  (plen < 32 || plen > 60 ? 3 :
  (op != 1 ? 4 : 0)));

/// Reads a little-endian 64-bit signed integer assembled from two consecutive 32-bit slots.
effect(mmap)
fn gcsess_u64(buf:int, slot:int) -> int =
  let lo_u = sloop_rd_u32(buf, slot * 4) & 4294967295 in
  let hi = sloop_rd_i32(buf, (slot + 1) * 4) in
  hi * 4294967296 + lo_u;

/// Validates the request frame and dispatches to the GreenChat kernel decision handler.
effect(mmap)
fn gcsess_decide(buf:int) -> int =
  let status = gcsess_validate(buf) in
  status != 0 ? (0 - status) :
  gc26_unified_core_step(
    gcsess_u64(buf, 4),
    gcsess_u64(buf, 6),
    gcsess_u64(buf, 8),
    gcsess_u64(buf, 10),
    gcsess_u64(buf, 12),
    gcsess_u64(buf, 14),
    gcsess_u64(buf, 16),
    gcsess_u64(buf, 18),
    gcsess_u64(buf, 20),
    gcsess_u64(buf, 22),
    gcsess_u64(buf, 24),
    gcsess_u64(buf, 26),
    gcsess_u64(buf, 28),
    gcsess_u64(buf, 30),
    gcsess_u64(buf, 32),
    gcsess_u64(buf, 34)
  );

/// Handles one persistent Frame-ABI v1 request/response cycle on stdin/stdout, recording stop reasons at offset 640.
effect(read, write, mmap)
fn gcsess_inner_step(m:int, _it_i:int) -> int =
  (sloop_rd64(m, 640) != 0) ? m :
  let rh = sloop_read_exact(m, 0, m + 128, 8) in
  rh == 0 ? sloop_wr64(m, 640, 1) :
  (rh < 0 ? sloop_wr64(m, 640, 2) :
  (sloop_hdr_ok(m + 128, 36, 0) == 0 ? sloop_wr64(m, 640, 3) :
  (let rp = sloop_read_exact(m, 0, m + 256, 144) in
   rp != 1 ? sloop_wr64(m, 640, 2) :
   (let res = gcsess_decide(m + 256) in
    let mo = sloop_wr64(m + 512, 0, res) in
    let wr = sloop_write_exact(m, 1, mo, 8) in
    wr != 0 ? sloop_wr64(m, 640, 4) :
    sloop_wr64(m, 648, sloop_rd64(m, 648) + 1)))));

/// Runs up to 1000 inner request steps while the session stop flag at offset 640 remains zero.
effect(read, write, mmap)
fn gcsess_outer_step(m:int, _it_o:int) -> int =
  (sloop_rd64(m, 640) != 0) ? m :
  iterate(gcsess_inner_step, 1000, m);

/// Allocates a 4096-byte work buffer, runs the persistent GreenChat session loop, and exits with the mapped status code.
effect(read, write, mmap, exit_group)
fn main() -> int =
  let m = sys_mmap_rw(4096) in
  (m <= 0) ? sys_exit(1) :
  let m0 = sloop_wr64(m, 640, 0) in
  let m1 = sloop_wr64(m0, 648, 0) in
  let mf = iterate(gcsess_outer_step, 1000, m1) in
  sys_exit(sloop_exit_code(sloop_rd64(mf, 640)));
