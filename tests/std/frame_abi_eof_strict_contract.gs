// Pure-GS zero-libc strict frame-length & EOF contract check.
// ABI: x86_64-sysv 6-arg register frame (<6q -> <q)
//   op=99: identity tag (202)
//   op=1:  validate(actual_len=a, expected_len=b, eof_seen=c, _, _) -> 1=accept, 0=reject
/// [frame abi eof strict contract] entry. Params: (op, a, b, c, d, e). Returns: int (negative/non-zero signals contract error).
fn entry(op: int, a: int, b: int, c: int, d: int, e: int) -> int requires op >= 0 && op <= 99 && a >= 0 && a <= 1000000 && b >= 0 && b <= 1000000 && c >= 0 && c <= 1000000 && d >= 0 && d <= 1000000 && e >= 0 && e <= 1000000 ensures result >= 0 = (op == 99) ? 202 : (op == 1) ? (((a == b) && (b >= 1) && (c == 1)) ? 1 : 0) : 0;
