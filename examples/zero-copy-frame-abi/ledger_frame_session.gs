import "std/session_loop.gs"
import "apps/pure-gs/ledger/main.gs"

// Pure-GS Production Ledger Frame-ABI v1 Persistent Session Worker (x86_64-linux-elf64, zero-libc)
// Converts the multi-call Frame-ABI v1 consumer for apps/pure-gs/ledger/main.gs to reuse
// canonical, UNCHANGED std/session_loop.gs (zero fork+exec per verification call).
//
// Composed at build time with:
//   std/session_loop.gs + std/math.gs + apps/pure-gs/ledger/main.gs (no imports) + this file
//
// Wire contract (exact parity with examples/zero-copy-frame-abi/frame_wrappers_bundle.gs):
//   Request : <II> header (slot_count=34, flags=0) + 136-byte payload (34 x i32 LE):
//             [0]=magic(1196639793/"GSF1"), [1]=version(1), [2]=opcode(1), [3]=payload_len(30),
//             [4..33]=15 logical 64-bit fields encoded as 30 i32 (lo, hi) pairs
//   Response: 8-byte signed i64 LE (exact byte-for-byte parity with ledger_frame_decide_scalar)
//
// Memory map on 4096-byte mmap page:
//   m+0   .. m+127 : sloop scratch ctx
//   m+128 .. m+135 : 8-byte Frame ABI v1 header (<II>)
//   m+256 .. m+391 : 136-byte request payload (34 x i32)
//   m+512 .. m+519 : 8-byte response payload (i64 LE)
//   m+640          : stop code (0=running, 1=clean EOF, 2=truncated/read err, 3=bad header, 4=write err)
//   m+648          : processed frame counter
//
// Exit codes (fail-closed):
//   0 = clean EOF on stdin
//   1 = mmap allocation failure
//   2 = truncated frame or read error
//   3 = invalid Frame ABI v1 header (slot_count != 34 or flags != 0)
//   4 = write error

/// Validates Ledger frame header fields (magic, version, payload length, opcode) and returns 0 or an error code.
effect(mmap)
fn ldsess_validate(buf:int) -> int =
  let magic = sloop_rd_i32(buf, 0) in
  let ver = sloop_rd_i32(buf, 4) in
  let op = sloop_rd_i32(buf, 8) in
  let plen = sloop_rd_i32(buf, 12) in
  magic != 1196639793 ? 1 :
  (ver != 1 ? 2 :
  (plen < 30 || plen > 60 ? 3 :
  (op != 1 ? 4 : 0)));

/// Reads a little-endian 64-bit signed integer assembled from two consecutive 32-bit slots.
effect(mmap)
fn ldsess_u64(buf:int, slot:int) -> int =
  let lo_u = sloop_rd_u32(buf, slot * 4) & 4294967295 in
  let hi = sloop_rd_i32(buf, (slot + 1) * 4) in
  hi * 4294967296 + lo_u;

/// Validates the request frame and dispatches to the Ledger kernel decision handler.
effect(mmap, fs_rw)
fn ldsess_decide(buf:int) -> int =
  let status = ldsess_validate(buf) in
  status != 0 ? (0 - status) :
  verify_ledger_record_v74(
    ldsess_u64(buf, 4),
    ldsess_u64(buf, 6),
    ldsess_u64(buf, 8),
    ldsess_u64(buf, 10),
    ldsess_u64(buf, 12),
    ldsess_u64(buf, 14),
    ldsess_u64(buf, 16),
    ldsess_u64(buf, 18),
    ldsess_u64(buf, 20),
    ldsess_u64(buf, 22),
    ldsess_u64(buf, 24),
    ldsess_u64(buf, 26),
    ldsess_u64(buf, 28),
    ldsess_u64(buf, 30),
    ldsess_u64(buf, 32)
  );

/// Handles one persistent Frame-ABI v1 request/response cycle on stdin/stdout, recording stop reasons at offset 640.
effect(read, write, mmap)
fn ldsess_inner_step(m:int, _it_i:int) -> int =
  (sloop_rd64(m, 640) != 0) ? m :
  let rh = sloop_read_exact(m, 0, m + 128, 8) in
  rh == 0 ? sloop_wr64(m, 640, 1) :
  (rh < 0 ? sloop_wr64(m, 640, 2) :
  (sloop_hdr_ok(m + 128, 34, 0) == 0 ? sloop_wr64(m, 640, 3) :
  (let rp = sloop_read_exact(m, 0, m + 256, 136) in
   rp != 1 ? sloop_wr64(m, 640, 2) :
   (let res = ldsess_decide(m + 256) in
    let mo = sloop_wr64(m + 512, 0, res) in
    let wr = sloop_write_exact(m, 1, mo, 8) in
    wr != 0 ? sloop_wr64(m, 640, 4) :
    sloop_wr64(m, 648, sloop_rd64(m, 648) + 1)))));

// Outer loop gives 1000 * 1000 = 1,000,000 frames max per process with zero stack growth.
/// Runs up to 1000 inner request steps while the session stop flag at offset 640 remains zero.
effect(read, write, mmap)
fn ldsess_outer_step(m:int, _it_o:int) -> int =
  (sloop_rd64(m, 640) != 0) ? m :
  iterate(ldsess_inner_step, 1000, m);

/// Allocates a 4096-byte work buffer, runs the persistent Ledger session loop, and exits with the mapped status code.
effect(read, write, mmap, exit_group)
fn main() -> int =
  let m = sys_mmap_rw(4096) in
  (m <= 0) ? sys_exit(1) :
  let m0 = sloop_wr64(m, 640, 0) in
  let m1 = sloop_wr64(m0, 648, 0) in
  let mf = iterate(ldsess_outer_step, 1000, m1) in
  sys_exit(sloop_exit_code(sloop_rd64(mf, 640)));
