import "std/hdr_status.gs"
import "std/frame-abi.gs"
// std/frame-envelope.gs — Zero-Copy 4-Region Service Envelope ABI v1 (Pure-GS, Zero-Libc)
// Composes `std/frame-abi` across `--regions 4 --scalars 0 --geo 64,16,64,16,0,0,0,0`.
//
// Regions:
//   r0 = resp (cap 64): in-place response buffer returned on --region-result
//   r1 = hdr  (cap 16): [0]=magic(1196639540/"GSE4"), [1]=ver(1), [2]=opcode, [3]=req_len,
//                       [4]=auth_len, [5]=req_cap_mask, [6]=nonce, [7]=deadline_epoch
//   r2 = req  (cap 64): unpacked request payload words [0..req_len-1]
//   r3 = auth (cap 16): [0]=principal_id, [1]=role_level, [2]=granted_cap_mask,
//                       [3]=now_epoch, [4]=token_tag
//
// Fail-closed status codes:
//   0 = OK
//   1 = ENV_ERR_BAD_MAGIC
//   2 = ENV_ERR_BAD_VERSION
//   3 = ENV_ERR_BOUNDS
//   4 = ENV_ERR_BAD_OPCODE
//   5 = ENV_ERR_CAP_DENIED
//   6 = ENV_ERR_EXPIRED
//   7 = ENV_ERR_AUTH_TAG

/// [frame-envelope] fenv magic. Params: (none). Returns: int (negative/non-zero signals contract error).
fn fenv_magic() -> int = 1196639540;
/// [frame-envelope] fenv expected tag. Params: (hdr, req, auth). Returns: int (negative/non-zero signals contract error).
fn fenv_expected_tag(hdr: ints, req: ints, auth: ints) -> int =
  let op = ints_get(hdr, 2, 0) in
  let rlen = ints_get(hdr, 3, 0) in
  let nonce = ints_get(hdr, 6, 0) in
  let pid = ints_get(auth, 0, 0) in
  let role = ints_get(auth, 1, 0) in
  let gcap = ints_get(auth, 2, 0) in
  131 + pid * 17 + role * 29 + gcap * 7 + nonce * 13 + op * 19 + fabi_slice_checksum(req, 0, rlen);

/// [frame-envelope] fenv validate. Params: (hdr, req, auth, max_req, min_op, max_op). Returns: int (negative/non-zero signals contract error).
fn fenv_validate(hdr: ints, req: ints, auth: ints, max_req: int, min_op: int, max_op: int) -> int =
  let magic = ints_get(hdr, 0, 0) in
  let ver = ints_get(hdr, 1, 0) in
  let op = ints_get(hdr, 2, 0) in
  let rlen = ints_get(hdr, 3, 0) in
  let alen = ints_get(hdr, 4, 0) in
  let rcap = ints_get(hdr, 5, 0) in
  let deadline = ints_get(hdr, 7, 0) in
  let gcap = ints_get(auth, 2, 0) in
  let now = ints_get(auth, 3, 0) in
  let tag = ints_get(auth, 4, 0) in
  magic != fenv_magic() ? gs_c_1() :
  (ver != 1 ? 2 :
  (rlen < 0 || rlen > max_req || alen < 5 || alen > 16 ? 3 :
  (op < min_op || op > max_op ? gs_c_4() :
  ((gcap & rcap) != rcap ? gs_c_5() :
  (now > deadline ? gs_c_6() :
  (tag != fenv_expected_tag(hdr, req, auth) ? 7 : 0))))));

/// [frame-envelope] fenv write header. Params: (resp, status, out_len, csum). Returns: ints (fail-closed on invalid input).
fn fenv_write_header(resp: ints, status: int, out_len: int, csum: int) -> ints =
  let r1 = ints_set(resp, 0, fenv_magic()) in
  let r2 = ints_set(r1, 1, status) in
  let r3 = ints_set(r2, 2, out_len) in
  ints_set(r3, 3, csum);

/// [frame-envelope] fenv write error. Params: (resp, status). Returns: ints (fail-closed on invalid input).
fn fenv_write_error(resp: ints, status: int) -> ints =
  fenv_write_header(resp, status, 0, status);

/// [frame-envelope] fenv exec op1. Params: (resp, req, rlen, csum). Returns: ints (fail-closed on invalid input).
fn fenv_exec_op1(resp: ints, req: ints, rlen: int, csum: int) -> ints =
  let s = fabi_slice_sum(req, 0, rlen) in
  let mn = fabi_slice_min(req, 0, rlen) in
  let mx = fabi_slice_max(req, 0, rlen) in
  let r1 = fenv_write_header(resp, 0, 4, csum) in
  let r2 = ints_set(r1, 4, s) in
  let r3 = ints_set(r2, 5, mn) in
  let r4 = ints_set(r3, 6, mx) in
  ints_set(r4, 7, rlen);

/// [frame-envelope] fenv exec op2. Params: (resp, hdr, req, auth, rlen, csum). Returns: ints (fail-closed on invalid input).
fn fenv_exec_op2(resp: ints, hdr: ints, req: ints, auth: ints, rlen: int, csum: int) -> ints =
  let w = fabi_slice_weighted(req, 0, rlen) in
  let s = fabi_slice_sum(req, 0, rlen) in
  let pid = ints_get(auth, 0, 0) in
  let rcap = ints_get(hdr, 5, 0) in
  let r1 = fenv_write_header(resp, 0, 4, csum) in
  let r2 = ints_set(r1, 4, w) in
  let r3 = ints_set(r2, 5, s) in
  let r4 = ints_set(r3, 6, pid) in
  ints_set(r4, 7, rcap);

/// [frame-envelope] fenv exec op3. Params: (resp, req, rlen, csum). Returns: ints (fail-closed on invalid input).
fn fenv_exec_op3(resp: ints, req: ints, rlen: int, csum: int) -> ints =
  let split = rlen >= 16 ? 16 : rlen in
  let sum_lo = fabi_slice_sum(req, 0, split) in
  let sum_hi = fabi_slice_sum(req, split, rlen - split) in
  let r1 = fenv_write_header(resp, 0, 4, csum) in
  let r2 = ints_set(r1, 4, sum_lo) in
  let r3 = ints_set(r2, 5, sum_hi) in
  let r4 = ints_set(r3, 6, sum_hi - sum_lo) in
  ints_set(r4, 7, rlen);

// 4-region entry point (--ordinal -1 --regions 4 --scalars 0 --geo 64,16,64,16,0,0,0,0 --region-result)
/// [frame-envelope] fenv dispatch envelope. Params: (resp, hdr, req, auth). Returns: ints (fail-closed on invalid input).
fn fenv_dispatch_envelope(resp: ints, hdr: ints, req: ints, auth: ints) -> ints =
  let status = fenv_validate(hdr, req, auth, 64, 1, 3) in
  let op = ints_get(hdr, 2, 0) in
  let rlen = ints_get(hdr, 3, 0) in
  let pid = ints_get(auth, 0, 0) in
  let csum = status == 0 ? fabi_slice_checksum(req, 0, rlen) + pid : status in
  status != 0 ? fenv_write_error(resp, status) :
  (op == 1 ? fenv_exec_op1(resp, req, rlen, csum) :
  (op == 2 ? fenv_exec_op2(resp, hdr, req, auth, rlen, csum) :
  fenv_exec_op3(resp, req, rlen, csum)));

/// Restored Wave 9 PQC-safe std helper `fenv_version`.
fn fenv_version() -> int = 1;

/// Restored Wave 10 helper `fenv_err_bounds` verbatim from dfaee1897:std/frame-envelope.gs.
fn fenv_err_bounds() -> int = 3;

/// Restored Wave 10 helper `fenv_err_version` verbatim from dfaee1897:std/frame-envelope.gs.
fn fenv_err_version() -> int = 2;

/// Restored Wave 10 helper `fenv_ok` verbatim from dfaee1897:std/frame-envelope.gs.
fn fenv_ok() -> int = 0;
