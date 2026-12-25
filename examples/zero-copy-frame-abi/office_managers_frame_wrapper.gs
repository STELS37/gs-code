// Zero-Copy Frame/Slice ABI v1 wrapper for apps/pure-gs/office-managers-os/main.gs (8q)
// Header: [0]=magic(1196639793/"GSF1"), [1]=version(1), [2]=opcode(1), [3]=payload_len(16)
// Payload: 8 logical 64-bit fields encoded as 16 i32 (lo, hi) pairs in slots [4..19]

fn fabi_om_magic() -> int = 1196639793;

fn fabi_om_validate(frame:ints) -> int =
  let magic = ints_get(frame, 0, 0) in
  let ver = ints_get(frame, 1, 0) in
  let op = ints_get(frame, 2, 0) in
  let plen = ints_get(frame, 3, 0) in
  magic != fabi_om_magic() ? 1 :
  (ver != 1 ? 2 :
  (plen < 16 || plen > 60 ? 3 :
  (op != 1 ? 4 : 0)));

fn fabi_om_u64(frame:ints, idx:int) -> int =
  let lo = ints_get(frame, idx, 0) in
  let hi = ints_get(frame, idx + 1, 0) in
  let lo_u = lo < 0 ? lo + 4294967296 : lo in
  hi * 4294967296 + lo_u;

fn office_managers_frame_decide_scalar(frame:ints) -> int =
  let status = fabi_om_validate(frame) in
  status != 0 ? (0 - status) :
  om_gs_governance_v113(
    fabi_om_u64(frame, 4),
    fabi_om_u64(frame, 6),
    fabi_om_u64(frame, 8),
    fabi_om_u64(frame, 10),
    fabi_om_u64(frame, 12),
    fabi_om_u64(frame, 14),
    fabi_om_u64(frame, 16),
    fabi_om_u64(frame, 18)
  );
