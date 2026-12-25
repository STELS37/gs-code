// std/frame-abi.gs — Zero-Copy Frame / Slice ABI v1 (Pure-GS, Zero-Libc)
// Spec: docs/ZERO_COPY_FRAME_ABI_SPEC.md
//
// Universal reusable framing & bounded slice library operating over a single
// caller-allocated `ints` region (--regions 1 --scalars 0 --geo <cap>,0,0).
// Removes the --scalars 15 input arity ceiling without bit-packing or libc.
//
// Wire layout (i32 word-addressed inside `ints` region, capacity = cap):
//   Input header:   [0]=magic(1196639793/"GSF1"), [1]=version(1), [2]=opcode, [3]=payload_len
//   Input payload:  [4 .. 4 + payload_len - 1]  (0 <= payload_len <= cap - 4)
//   Output header:  [0]=magic, [1]=status(0=OK,1=MAGIC,2=VER,3=LEN,4=OP), [2]=out_len, [3]=checksum
//   Output payload: [4 .. 4 + out_len - 1]

fn fabi_magic() -> int = 1196639793;
fn fabi_version() -> int = 1;
fn fabi_hdr_words() -> int = 4;

fn fabi_ok() -> int = 0;
fn fabi_err_bad_magic() -> int = 1;
fn fabi_err_bad_version() -> int = 2;
fn fabi_err_len_bounds() -> int = 3;
fn fabi_err_bad_opcode() -> int = 4;

fn fabi_min2(a: int, b: int) -> int = a < b ? a : b;
fn fabi_max2(a: int, b: int) -> int = a > b ? a : b;

fn fabi_get_magic(frame: ints) -> int = ints_get(frame, 0, 0);
fn fabi_get_version(frame: ints) -> int = ints_get(frame, 1, 0);
fn fabi_get_opcode(frame: ints) -> int = ints_get(frame, 2, 0);
fn fabi_get_payload_len(frame: ints) -> int = ints_get(frame, 3, 0);

fn fabi_slice_get(frame: ints, base: int, len: int, idx: int, fallback: int) -> int =
  idx >= 0 && idx < len ? ints_get(frame, base + idx, fallback) : fallback;

fn fabi_payload_get(frame: ints, idx: int, fallback: int) -> int =
  fabi_slice_get(frame, fabi_hdr_words(), fabi_get_payload_len(frame), idx, fallback);

fn fabi_slice_set(frame: ints, base: int, cap: int, idx: int, val: int) -> ints =
  idx >= 0 && idx < cap ? ints_set(frame, base + idx, val) : frame;

fn fabi_validate_header(frame: ints, max_payload: int, min_op: int, max_op: int) -> int =
  let magic = fabi_get_magic(frame) in
  let ver = fabi_get_version(frame) in
  let op = fabi_get_opcode(frame) in
  let plen = fabi_get_payload_len(frame) in
  magic != fabi_magic() ? fabi_err_bad_magic() :
  (ver != fabi_version() ? fabi_err_bad_version() :
  (plen < 0 || plen > max_payload ? fabi_err_len_bounds() :
  (op < min_op || op > max_op ? fabi_err_bad_opcode() : fabi_ok())));

fn fabi_write_header(frame: ints, status: int, out_len: int, checksum: int) -> ints =
  let f1 = ints_set(frame, 0, fabi_magic()) in
  let f2 = ints_set(f1, 1, status) in
  let f3 = ints_set(f2, 2, out_len) in
  ints_set(f3, 3, checksum);

fn fabi_write_error(frame: ints, status: int) -> ints =
  fabi_write_header(frame, status, 0, status);

fn fabi_sum_step(acc: int, i: int, frame: ints, base: int) -> int =
  acc + ints_get(frame, base + i, 0);

fn fabi_slice_sum(frame: ints, base: int, len: int) -> int =
  len <= 0 ? 0 : iterate(fabi_sum_step, len, 0, frame, base);

fn fabi_weighted_step(acc: int, i: int, frame: ints, base: int) -> int =
  acc + (i + 1) * ints_get(frame, base + i, 0);

fn fabi_slice_weighted(frame: ints, base: int, len: int) -> int =
  len <= 0 ? 0 : iterate(fabi_weighted_step, len, 0, frame, base);

fn fabi_min_step(cur: int, i: int, frame: ints, base: int) -> int =
  fabi_min2(ints_get(frame, base + i, 0), cur);

fn fabi_slice_min(frame: ints, base: int, len: int) -> int =
  len <= 0 ? 0 : iterate(fabi_min_step, len, ints_get(frame, base, 0), frame, base);

fn fabi_max_step(cur: int, i: int, frame: ints, base: int) -> int =
  fabi_max2(ints_get(frame, base + i, 0), cur);

fn fabi_slice_max(frame: ints, base: int, len: int) -> int =
  len <= 0 ? 0 : iterate(fabi_max_step, len, ints_get(frame, base, 0), frame, base);

fn fabi_csum_step(acc: int, i: int, frame: ints, base: int) -> int =
  acc + ints_get(frame, base + i, 0) * (i + 3) + (i + 1);

fn fabi_slice_checksum(frame: ints, base: int, len: int) -> int =
  len <= 0 ? 0 : iterate(fabi_csum_step, len, 17, frame, base);

fn fabi_scalar_op3(frame: ints, plen: int) -> int =
  let split = plen >= 12 ? 12 : plen in
  let sum_lo = fabi_slice_sum(frame, 4, split) in
  let sum_hi = fabi_slice_sum(frame, 4 + split, plen - split) in
  sum_hi - sum_lo;

fn fabi_region_op1(frame: ints, plen: int, csum: int) -> ints =
  let s = fabi_slice_sum(frame, 4, plen) in
  let mn = fabi_slice_min(frame, 4, plen) in
  let mx = fabi_slice_max(frame, 4, plen) in
  let f1 = fabi_write_header(frame, 0, 4, csum) in
  let f2 = ints_set(f1, 4, s) in
  let f3 = ints_set(f2, 5, mn) in
  let f4 = ints_set(f3, 6, mx) in
  ints_set(f4, 7, plen);

fn fabi_region_op2(frame: ints, plen: int, csum: int) -> ints =
  let w = fabi_slice_weighted(frame, 4, plen) in
  let s = fabi_slice_sum(frame, 4, plen) in
  let f1 = fabi_write_header(frame, 0, 3, csum) in
  let f2 = ints_set(f1, 4, w) in
  let f3 = ints_set(f2, 5, s) in
  ints_set(f3, 6, plen);

fn fabi_region_op3(frame: ints, plen: int, csum: int) -> ints =
  let split = plen >= 12 ? 12 : plen in
  let sum_lo = fabi_slice_sum(frame, 4, split) in
  let sum_hi = fabi_slice_sum(frame, 4 + split, plen - split) in
  let f1 = fabi_write_header(frame, 0, 4, csum) in
  let f2 = ints_set(f1, 4, sum_lo) in
  let f3 = ints_set(f2, 5, sum_hi) in
  let f4 = ints_set(f3, 6, sum_hi - sum_lo) in
  ints_set(f4, 7, plen);

// Reference scalar-result dispatcher (ordinal 34, --geo 64,0,0 --scalar-result):
//   op 1: sum of payload[0..plen-1]
//   op 2: 1-based weighted sum of payload[0..plen-1]
//   op 3: sub-slice delta: sum(payload[split..plen-1]) - sum(payload[0..split-1]), split=min(12,plen)
//   invalid header -> negative status (-1..-4)
fn fabi_gate_scalar(frame: ints) -> int =
  let status = fabi_validate_header(frame, 60, 1, 3) in
  let op = fabi_get_opcode(frame) in
  let plen = fabi_get_payload_len(frame) in
  status != 0 ? (0 - status) :
  (op == 1 ? fabi_slice_sum(frame, 4, plen) :
  (op == 2 ? fabi_slice_weighted(frame, 4, plen) :
  fabi_scalar_op3(frame, plen)));

// Reference region-result dispatcher (ordinal 35 / -1, --geo 64,0,0 --region-result):
//   op 1: out_len=4, [4]=sum, [5]=min, [6]=max, [7]=plen
//   op 2: out_len=3, [4]=weighted_sum, [5]=sum, [6]=plen
//   op 3: out_len=4, [4]=sum_lo, [5]=sum_hi, [6]=sum_hi-sum_lo, [7]=plen
//   invalid header -> fail-closed header [magic, status, 0, status]
fn fabi_gate_region(frame: ints) -> ints =
  let status = fabi_validate_header(frame, 60, 1, 3) in
  let op = fabi_get_opcode(frame) in
  let plen = fabi_get_payload_len(frame) in
  let csum = status == 0 ? fabi_slice_checksum(frame, 4, plen) : 0 in
  status != 0 ? fabi_write_error(frame, status) :
  (op == 1 ? fabi_region_op1(frame, plen, csum) :
  (op == 2 ? fabi_region_op2(frame, plen, csum) :
  fabi_region_op3(frame, plen, csum)));
