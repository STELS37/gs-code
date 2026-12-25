// Zero-Copy Frame/Slice ABI v1 reference example (--regions 1, --scalars 0)
// Wire layout (i64 words, capacity = 64):
//   Input header:  [0]=magic(1196639793/"GSF1"), [1]=version(1), [2]=opcode, [3]=payload_len
//   Input payload: [4 .. 4+payload_len-1]  (supports 20+ logical fields, removing --scalars 15 cap)
//   Output header: [0]=magic, [1]=status(0=OK,1=MAGIC,2=VER,3=LEN,4=OP), [2]=out_len, [3]=checksum
//   Output payload:[4 .. 4+out_len-1]

fn fabi_magic() -> int = 1196639793;

fn fabi_validate(frame:ints, max_payload:int) -> int =
  let magic = ints_get(frame, 0, 0) in
  let ver = ints_get(frame, 1, 0) in
  let op = ints_get(frame, 2, 0) in
  let plen = ints_get(frame, 3, 0) in
  magic != fabi_magic() ? 1 :
  (ver != 1 ? 2 :
  (plen < 0 || plen > max_payload ? 3 :
  (op < 1 || op > 2 ? 4 : 0)));

fn fabi_sum20(frame:ints, base:int) -> int =
  ints_get(frame, base + 0, 0) + ints_get(frame, base + 1, 0) +
  ints_get(frame, base + 2, 0) + ints_get(frame, base + 3, 0) +
  ints_get(frame, base + 4, 0) + ints_get(frame, base + 5, 0) +
  ints_get(frame, base + 6, 0) + ints_get(frame, base + 7, 0) +
  ints_get(frame, base + 8, 0) + ints_get(frame, base + 9, 0) +
  ints_get(frame, base + 10, 0) + ints_get(frame, base + 11, 0) +
  ints_get(frame, base + 12, 0) + ints_get(frame, base + 13, 0) +
  ints_get(frame, base + 14, 0) + ints_get(frame, base + 15, 0) +
  ints_get(frame, base + 16, 0) + ints_get(frame, base + 17, 0) +
  ints_get(frame, base + 18, 0) + ints_get(frame, base + 19, 0);

// Scalar-result probe (ordinal 3): validates header and returns 20-field sum or negative error code
fn fabi_dispatch_scalar(frame:ints) -> int =
  let status = fabi_validate(frame, 60) in
  status != 0 ? (0 - status) :
  fabi_sum20(frame, 4);

// Region-result entry (ordinal 4 / last): writes length-prefixed response frame in-place
fn fabi_dispatch_frame(frame:ints) -> ints =
  let status = fabi_validate(frame, 60) in
  let op = ints_get(frame, 2, 0) in
  let sum20 = status == 0 ? fabi_sum20(frame, 4) : 0 in
  let res = op == 2 ? (sum20 * 2) : sum20 in
  let f1 = ints_set(frame, 0, fabi_magic()) in
  let f2 = ints_set(f1, 1, status) in
  let f3 = ints_set(f2, 2, status == 0 ? 2 : 0) in
  let f4 = ints_set(f3, 3, res + status) in
  let f5 = ints_set(f4, 4, res) in
  ints_set(f5, 5, status == 0 ? 20 : 0);
