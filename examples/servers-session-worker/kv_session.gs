// Pure-GS Servers & DB KV/Ledger Persistent Session Worker (x86_64-linux-elf64, zero-libc)
// Reuses canonical std/session_loop.gs (registered in std/manifest.tsv) as the
// SECOND independent context alongside examples/universal-game-exam/game_session.gs
// (establishing the 2-context rule: games + servers_and_db).
//
// Composed at build time with:
//   std/session_loop.gs + examples/servers-session-worker/kv_logic.gs + this file
//
// Memory map on 4096-byte mmap page:
//   m+0   .. m+127  : sloop scratch ctx
//   m+128 .. m+135  : 8-byte Frame ABI v1 header (<II>: slot_count=64, flags=0)
//   m+256 .. m+511  : 256-byte Frame ABI v1 payload (64 x i32)
//   m+640           : stop code (0=running, 1=clean EOF, 2=truncated/read err, 3=bad header, 4=write err)
//   m+648           : frame counter
//   m+1024 .. m+1103: persistent KV/account state (16 x i32 slots + tx_seq + rolling checksum)
//   m+1536 .. m+1600: snapshot scratch ctx
//
// Exit codes (fail-closed):
//   0 = clean EOF on stdin
//   1 = mmap allocation failure
//   2 = truncated frame or read error
//   3 = invalid Frame ABI v1 header (slot_count != 64 or flags != 0)
//   4 = write error

effect(read, write, mmap)
fn kv_session_inner_step(m:int, _it_i:int) -> int =
  (sloop_rd64(m, 640) != 0) ? m :
  let rh = sloop_read_exact(m, 0, m + 128, 8) in
  rh == 0 ? sloop_wr64(m, 640, 1) :
  (rh < 0 ? sloop_wr64(m, 640, 2) :
  (sloop_hdr_ok(m + 128, 64, 0) == 0 ? sloop_wr64(m, 640, 3) :
  (let rp = sloop_read_exact(m, 0, m + 256, 256) in
   rp != 1 ? sloop_wr64(m, 640, 2) :
   (let buf2 = kv_dispatch(m + 256, m + 1024, m + 1536) in
    let wr = sloop_write_exact(m, 1, buf2, 256) in
    wr != 0 ? sloop_wr64(m, 640, 4) :
    sloop_wr64(m, 648, sloop_rd64(m, 648) + 1)))));

// Outer loop gives 1000 * 1000 = 1,000,000 frames max per process with zero stack growth.
effect(read, write, mmap)
fn kv_session_outer_step(m:int, _it_o:int) -> int =
  (sloop_rd64(m, 640) != 0) ? m :
  iterate(kv_session_inner_step, 1000, m);

effect(read, write, mmap, exit_group)
fn main() -> int =
  let m = sys_mmap_rw(4096) in
  (m <= 0) ? sys_exit(1) :
  let m0 = sloop_wr64(m, 640, 0) in
  let m1 = sloop_wr64(m0, 648, 0) in
  let mf = iterate(kv_session_outer_step, 1000, m1) in
  sys_exit(sloop_exit_code(sloop_rd64(mf, 640)));
