// Pure-GS zero-libc monotonic barrier-epoch advancement & stale-epoch rejection core.
// ABI: x86_64-sysv 6-arg register frame (<6q -> <q)
//   op=99: identity tag (201)
//   op=1:  advance(cur_epoch=a, req_epoch=b, arrived=c, quorum=d, stalled=e) -> 1=advance, 0=reject
//   op=2:  next_epoch(cur_epoch=a, _, arrived=c, quorum=d, _) -> a+1 if arrived>=quorum && d>=1 else a
/// [stdlib barrier epoch core] entry. Params: (op, a, b, c, d, e). Returns: int (negative/non-zero signals contract error).
fn entry(op: int, a: int, b: int, c: int, d: int, e: int) -> int requires op >= 0 && op <= 99 && a >= 0 && a <= 1000000 && b >= 0 && b <= 1000000 && c >= 0 && c <= 1000000 && d >= 0 && d <= 1000000 && e >= 0 && e <= 1000000 ensures result >= 0 = (op == 99) ? 201 : (op == 1) ? (((b == a + 1) && (c >= d) && (d >= 1) && (e == 0)) ? 1 : 0) : (op == 2) ? ((c >= d && d >= 1) ? (a + 1) : a) : 0;
