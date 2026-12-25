// Zero-Copy Frame/Slice ABI v1 wrapper for apps/pure-gs/greenchat/main.gs (16q)
// Header: [0]=magic(1196639793/"GSF1"), [1]=version(1), [2]=opcode(1), [3]=payload_len(32)
// Payload: 16 logical 64-bit fields encoded as 32 i32 (lo, hi) pairs in slots [4..35]

fn fabi_gc_magic() -> int = 1196639793;

fn fabi_gc_validate(frame:ints) -> int =
  let magic = ints_get(frame, 0, 0) in
  let ver = ints_get(frame, 1, 0) in
  let op = ints_get(frame, 2, 0) in
  let plen = ints_get(frame, 3, 0) in
  magic != fabi_gc_magic() ? 1 :
  (ver != 1 ? 2 :
  (plen < 32 || plen > 60 ? 3 :
  (op != 1 ? 4 : 0)));

fn fabi_gc_u64(frame:ints, idx:int) -> int =
  let lo = ints_get(frame, idx, 0) in
  let hi = ints_get(frame, idx + 1, 0) in
  let lo_u = lo < 0 ? lo + 4294967296 : lo in
  hi * 4294967296 + lo_u;

fn greenchat_frame_decide_scalar(frame:ints) -> int =
  let status = fabi_gc_validate(frame) in
  status != 0 ? (0 - status) :
  gc26_unified_core_step(
    fabi_gc_u64(frame, 4),
    fabi_gc_u64(frame, 6),
    fabi_gc_u64(frame, 8),
    fabi_gc_u64(frame, 10),
    fabi_gc_u64(frame, 12),
    fabi_gc_u64(frame, 14),
    fabi_gc_u64(frame, 16),
    fabi_gc_u64(frame, 18),
    fabi_gc_u64(frame, 20),
    fabi_gc_u64(frame, 22),
    fabi_gc_u64(frame, 24),
    fabi_gc_u64(frame, 26),
    fabi_gc_u64(frame, 28),
    fabi_gc_u64(frame, 30),
    fabi_gc_u64(frame, 32),
    fabi_gc_u64(frame, 34)
  );
