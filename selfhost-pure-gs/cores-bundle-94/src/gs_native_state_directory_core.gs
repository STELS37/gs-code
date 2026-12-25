fn state_chunk_stride(n: int) -> int =
    (n < 0) ? -1
    : (n > 4294967295) ? -1
    : (n <= 32) ? 1
    : (n <= 1024) ? 32
    : (n <= 32768) ? 1024
    : (n <= 1048576) ? 32768
    : (n <= 33554432) ? 1048576
    : (n <= 1073741824) ? 33554432
    : 1073741824;

fn state_ordinal_stride(n: int) -> int =
    (n < 0) ? -1
    : (n > 4294967295) ? -1
    : (n <= 32768) ? 1024
    : (n <= 1048576) ? 32768
    : (n <= 33554432) ? 1048576
    : (n <= 1073741824) ? 33554432
    : 1073741824;

fn state_anchor_policy(n: int) -> int =
    (n < 256) ? 0 : (n < 1024) ? 1 : 2;

fn state_rank_lo(lo: int, mid: int, hi: int, skip: int) -> int =
    (lo < 0) ? -1
    : (lo > mid) ? -1
    : (mid >= hi) ? -1
    : (skip != 0) ? (mid + 1)
    : lo;

fn state_rank_hi(lo: int, mid: int, hi: int, skip: int) -> int =
    (lo < 0) ? -1
    : (lo > mid) ? -1
    : (mid >= hi) ? -1
    : (skip != 0) ? hi
    : mid;

fn state_retention_floor(floor: int, requested: int, head: int, oldest: int) -> int =
    (floor < 0) ? -1
    : (floor > oldest) ? -1
    : (oldest > head) ? -1
    : (requested < 0) ? -1
    : (requested <= floor) ? floor
    : (requested <= oldest) ? requested
    : oldest;

fn dispatch(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? state_chunk_stride(a1)
    : (mode == 1) ? state_ordinal_stride(a1)
    : (mode == 2) ? state_anchor_policy(a1)
    : (mode == 3) ? state_rank_lo(a1, a2, a3, a4)
    : (mode == 4) ? state_rank_hi(a1, a2, a3, a4)
    : (mode == 5) ? state_retention_floor(a1, a2, a3, a4)
    : 99;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    dispatch(mode, a1, a2, a3, a4, a5, a6, a7);
