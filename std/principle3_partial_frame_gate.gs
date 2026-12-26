// std/principle3_partial_frame_gate.gs — Principle 3 Stream-Framing & Partial-Write Gate
// Pure-GS zero-libc bounded 32-byte frame accumulator and fail-closed abrupt-EOF guard
// protecting the concurrent Principle 3 IPC boundary (zero dynamic allocations):
//   - Safely accumulates fragmented/partial socket writes up to exactly 32 bytes.
//   - Rejects oversized frames (> 32 B) and abrupt mid-frame peer disconnects fail-closed.
//   - Verifies wire magic, integrity checksum, and epoch before dispatching any transaction.
// Pure-GS zero-libc: zero syscalls, zero division/modulo, max 6 args per fn.

fn pf_magic() -> int = 1345532724;
fn pf_frame_len() -> int = 32;

fn pf_need_more() -> int = 0;
fn pf_frame_ready() -> int = 1;
fn pf_clean_close() -> int = 2;

fn pf_err_bad_magic() -> int = 71;
fn pf_err_oversize() -> int = 72;
fn pf_err_abrupt_eof() -> int = 73;
fn pf_err_bad_csum() -> int = 74;
fn pf_err_neg_len() -> int = 75;
fn pf_err_stale_epoch() -> int = 76;

fn pf_accum_step(cur_len:int, chunk_len:int, eof:int) -> int =
  (cur_len < 0 || chunk_len < 0) ? 75 :
  (cur_len + chunk_len) > 32 ? 72 :
  eof == 1 ? ((cur_len + chunk_len) == 0 ? 2 : (cur_len + chunk_len) == 32 ? 1 : 73) :
  (cur_len + chunk_len) == 32 ? 1 :
  0;

fn pf_next_len(cur_len:int, chunk_len:int, step_rc:int) -> int =
  step_rc == 0 ? (cur_len + chunk_len) : 0;

fn pf_dispatch_gate(magic:int, frame_len:int, csum_ok:int, epoch_ok:int) -> int =
  magic != 1345532724 ? 71 :
  frame_len != 32 ? (frame_len > 32 ? 72 : 73) :
  csum_ok != 1 ? 74 :
  epoch_ok != 1 ? 76 :
  1;

fn pf_self_test() -> int =
  let s1 = pf_accum_step(0, 7, 0) in
  let l1 = pf_next_len(0, 7, s1) in
  let s2 = pf_accum_step(l1, 13, 0) in
  let l2 = pf_next_len(l1, 13, s2) in
  let s3 = pf_accum_step(l2, 12, 0) in
  let l3 = pf_next_len(l2, 12, s3) in
  let s_eof_mid = pf_accum_step(l2, 0, 1) in
  let l_eof_mid = pf_next_len(l2, 0, s_eof_mid) in
  let s_eof_clean = pf_accum_step(0, 0, 1) in
  let s_over = pf_accum_step(20, 16, 0) in
  let l_over = pf_next_len(20, 16, s_over) in
  let s_neg = pf_accum_step(0, -1, 0) in
  let ok =
    (s1 == 0 && l1 == 7 ? 1 : 0) +
    (s2 == 0 && l2 == 20 ? 1 : 0) +
    (s3 == 1 && l3 == 0 ? 1 : 0) +
    (s_eof_mid == 73 && l_eof_mid == 0 ? 1 : 0) +
    (s_eof_clean == 2 ? 1 : 0) +
    (s_over == 72 && l_over == 0 ? 1 : 0) +
    (s_neg == 75 ? 1 : 0) +
    (pf_accum_step(10, 22, 1) == 1 ? 1 : 0) +
    (pf_dispatch_gate(1345532724, 32, 1, 1) == 1 ? 1 : 0) +
    (pf_dispatch_gate(1345532723, 32, 1, 1) == 71 ? 1 : 0) +
    (pf_dispatch_gate(1345532724, 19, 1, 1) == 73 ? 1 : 0) +
    (pf_dispatch_gate(1345532724, 40, 1, 1) == 72 ? 1 : 0) +
    (pf_dispatch_gate(1345532724, 32, 0, 1) == 74 ? 1 : 0) +
    (pf_dispatch_gate(1345532724, 32, 1, 0) == 76 ? 1 : 0) in
  ok == 14 ? 0 : (100 + ok);

fn main(op:int, a:int, b:int, c:int) -> int =
  op == 99 ? pf_self_test() :
  op == 1 ? pf_accum_step(a, b, c) :
  op == 2 ? pf_next_len(a, b, c) :
  op == 3 ? pf_dispatch_gate(a, b, c & 1, (c & 2) != 0 ? 1 : 0) :
  75;
