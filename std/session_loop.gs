// Canonical GS Standard Library: std/session_loop (ABI v1)
// Universal reusable zero-libc persistent session/batch loop primitives for
// Frame ABI v1 (<II{N}i> request -> <{N}i> response) over stdin/stdout (or any fd).
//
// Designed for >=2 contexts without fork+exec per step:
//   - games            (60 fps deterministic simulation loop)
//   - interactive_apps (low-latency UI/state worker loop)
//   - servers_and_db   (persistent RPC/query request worker)
//
// Arena layout inside caller-supplied mmap buffer `ctx` (128 bytes):
//   +0   fd_in      (i64)
//   +8   fd_out     (i64)
//   +16  ptr        (i64)
//   +24  got        (i64)
//   +32  want       (i64)
//   +40  done       (i64: 0=running, 1=done)
//   +48  err        (i64: 0=ok, 1=err/truncated)
//   +56  frames     (i64: processed frame counter)
//   +64  stop       (i64: 0=continue, 1=eof_ok, 2=proto_err)
//   +72  expected_slots (i64)
//
// Pure GS, zero libc, zero recursion, zero compiler hacks.

import "std/binary.gs"

effect(mmap)
/// [session loop] sloop wr b. Params: (p, o, v). Returns: int (negative/non-zero signals contract error).
fn sloop_wr_b(p:int, o:int, v:int) -> int =
  let rc = buf_set_byte(p, o, v & 255) in
  (rc >= 0) ? p : p;

effect(mmap)
/// [session loop] sloop rd u32. Params: (p, o). Returns: int (negative/non-zero signals contract error).
fn sloop_rd_u32(p:int, o:int) -> int =
  std_bin_get_u32_le(p, o);

effect(mmap)
/// [session loop] sloop rd i32. Params: (p, o). Returns: int (negative/non-zero signals contract error).
fn sloop_rd_i32(p:int, o:int) -> int =
  let u = sloop_rd_u32(p, o) & 4294967295 in
  u >= 2147483648 ? (u - 4294967296) : u;

effect(mmap)
/// [session loop] sloop wr i32. Params: (p, o, v). Returns: int (negative/non-zero signals contract error).
fn sloop_wr_i32(p:int, o:int, v:int) -> int =
  p + (std_bin_put_u32_le(p, o, v) & 0);

effect(mmap)
/// [session loop] sloop rd64. Params: (p, o). Returns: int (negative/non-zero signals contract error).
fn sloop_rd64(p:int, o:int) -> int =
  (sloop_rd_u32(p, o) & 4294967295) |
  ((sloop_rd_u32(p, o + 4) & 4294967295) << 32);

effect(mmap)
/// [session loop] sloop wr64. Params: (p, o, v). Returns: int (negative/non-zero signals contract error).
fn sloop_wr64(p:int, o:int, v:int) -> int =
  let p1 = sloop_wr_i32(p, o, v & 4294967295) in
  sloop_wr_i32(p1, o + 4, (v >> 32) & 4294967295);

// Validate Frame ABI v1 header (<II>: slot_count, flags).
// Returns 1 if exact match, 0 otherwise (fail-closed).
effect(mmap)
/// [session loop] sloop hdr ok. Params: (hdr, expected_slots, expected_flags). Returns: int (negative/non-zero signals contract error).
fn sloop_hdr_ok(hdr:int, expected_slots:int, expected_flags:int) -> int =
  let sc = sloop_rd_u32(hdr, 0) & 4294967295 in
  let fl = sloop_rd_u32(hdr, 4) & 4294967295 in
  (sc == expected_slots && fl == expected_flags) ? 1 : 0;

effect(mmap)
/// [session loop] Validate Frame-ABI v1 GSF1 request header with caller minimum payload length.
fn sloop_gsf1_validate(buf:int, min_plen:int) -> int =
  let magic = sloop_rd_i32(buf, 0) in
  let ver = sloop_rd_i32(buf, 4) in
  let op = sloop_rd_i32(buf, 8) in
  let plen = sloop_rd_i32(buf, 12) in
  magic != 1196639793 ? 1 :
  (ver != 1 ? 2 :
  (plen < min_plen || plen > 60 ? 3 :
  (op != 1 ? 4 : 0)));

// Bounded exact read step for iterate().
effect(read, mmap)
/// [session loop] sloop read step. Params: (c, _it_i). Returns: int (negative/non-zero signals contract error).
fn sloop_read_step(c:int, _it_i:int) -> int =
  (sloop_rd64(c, 40) != 0) ? c :
  let fd = sloop_rd64(c, 0) in
  let p = sloop_rd64(c, 16) in
  let got = sloop_rd64(c, 24) in
  let want = sloop_rd64(c, 32) in
  (got >= want) ? sloop_wr64(c, 40, 1) :
  let n = sys_read(fd, p + got, want - got) in
  (n < 0) ? sloop_wr64(sloop_wr64(c, 48, 1), 40, 1) :
  (n == 0) ? sloop_wr64(c, 40, 1) :
  (n > want - got) ? sloop_wr64(sloop_wr64(c, 48, 1), 40, 1) :
  sloop_wr64(c, 24, got + n);

// Read exactly `want` bytes from `fd` into `buf` using scratch context `c`.
// Returns:
//   1 = full `want` bytes read
//   0 = clean EOF (0 bytes read)
//  -1 = truncated EOF or read error (fail-closed)
effect(read, mmap)
/// [session loop] sloop read exact. Params: (c, fd, buf, want). Returns: int (negative/non-zero signals contract error).
fn sloop_read_exact(c:int, fd:int, buf:int, want:int) -> int =
  let first = sys_read(fd, buf, want) in
  first == want ? 1 :
  (first == 0 ? 0 :
  (first < 0 ? (0 - 1) :
  (let c0 = sloop_wr64(c, 0, fd) in
   let c1 = sloop_wr64(c0, 16, buf) in
   let c2 = sloop_wr64(c1, 24, first) in
   let c3 = sloop_wr64(c2, 32, want) in
   let c4 = sloop_wr64(c3, 40, 0) in
   let c5 = sloop_wr64(c4, 48, 0) in
   let cf = iterate(sloop_read_step, 1024, c5) in
   let err = sloop_rd64(cf, 48) in
   let got = sloop_rd64(cf, 24) in
   err != 0 ? (0 - 1) : (got == want ? 1 : (0 - 1)))));

// Bounded exact write step for iterate().
effect(write, mmap)
/// [session loop] sloop write step. Params: (c, _it_i). Returns: int (negative/non-zero signals contract error).
fn sloop_write_step(c:int, _it_i:int) -> int =
  (sloop_rd64(c, 40) != 0) ? c :
  let fd = sloop_rd64(c, 8) in
  let p = sloop_rd64(c, 16) in
  let off = sloop_rd64(c, 24) in
  let want = sloop_rd64(c, 32) in
  (off >= want) ? sloop_wr64(c, 40, 1) :
  let n = sys_write(fd, p + off, want - off) in
  (n <= 0 || n > want - off) ? sloop_wr64(sloop_wr64(c, 48, 1), 40, 1) :
  sloop_wr64(c, 24, off + n);

// Write exactly `want` bytes from `buf` to `fd` using scratch context `c`.
// Returns 0 on success, -1 on write error (fail-closed).
effect(write, mmap)
/// [session loop] sloop write exact. Params: (c, fd, buf, want). Returns: int (negative/non-zero signals contract error).
fn sloop_write_exact(c:int, fd:int, buf:int, want:int) -> int =
  let first = sys_write(fd, buf, want) in
  first == want ? 0 :
  (first <= 0 ? (0 - 1) :
  (let c0 = sloop_wr64(c, 8, fd) in
   let c1 = sloop_wr64(c0, 16, buf) in
   let c2 = sloop_wr64(c1, 24, first) in
   let c3 = sloop_wr64(c2, 32, want) in
   let c4 = sloop_wr64(c3, 40, 0) in
   let c5 = sloop_wr64(c4, 48, 0) in
   let cf = iterate(sloop_write_step, 1024, c5) in
   (sloop_rd64(cf, 48) != 0 || sloop_rd64(cf, 24) != want) ? (0 - 1) : 0));

// Map sloop_read_exact result to session exit code:
//   0 = clean EOF, 2 = truncated/error header, 3 = bad header, 4 = write/payload error
/// [session loop] sloop exit code. Params: (stop_code). Returns: int (negative/non-zero signals contract error).
fn sloop_exit_code(stop_code:int) -> int =
  stop_code == 1 ? 0 : stop_code;
