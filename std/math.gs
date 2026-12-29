// Canonical GS Standard Library: std/math (ABI v1)
// Pure scalar integer helpers compatible with zero-libc native ELF64 compilation.
/// Return |x| for signed ints with a representable magnitude; INT64_MIN is outside this contract.
fn std_abs(x:int) -> int = x < 0 ? (0 - x) : x;
/// Return the lesser of two signed ints; negative and zero results are valid.
fn std_min(a:int, b:int) -> int = a < b ? a : b;
/// Return the greater of two signed ints; negative and zero results are valid.
fn std_max(a:int, b:int) -> int = a > b ? a : b;
/// For lo <= hi, return x clipped to the inclusive interval [lo, hi]; reversed bounds are outside this contract.
fn std_clamp(x:int, lo:int, hi:int) -> int = x < lo ? lo : (x > hi ? hi : x);
/// Return the signed integer remainder of 131*h + |v| + 17 modulo 2147483647.
/// Zero, positive, and negative remainders are valid results, not status codes.
/// The documented arithmetic domain requires |v| and each intermediate product and sum to fit a signed int.
fn std_mix_hash(h:int, v:int) -> int = ((h * 131 + std_abs(v) + 17) % 2147483647);

/// Return the row-major element count for a zero-based dense matrix in a capacity measured in elements, not bytes.
/// Rows, columns, and capacity must be nonnegative i64. Either zero axis is a valid empty shape. No storage is touched.
/// Return -1 if invalid or if the exact count exceeds capacity. Test the bound before multiplying.
fn std_matrix_dense_count_v1(rows:int, cols:int, capacity:int)->int =
  rows<0 || cols<0 || capacity<0 ? -1 :
  rows==0 || cols==0 ? 0 :
  rows>capacity/cols ? -1 : rows*cols;

/// Return a zero-based row-major element index, or -1 for an invalid shape, insufficient capacity, or out-of-range coordinate.
/// Capacity is in elements. Empty matrices have no valid index; neither the success nor failure path accesses storage.
fn std_matrix_dense_index_v1(rows:int, cols:int, capacity:int, row:int, col:int)->int =
  std_matrix_dense_count_v1(rows,cols,capacity)<0 ? -1 :
  row<0 || row>=rows || col<0 || col>=cols ? -1 : row*cols+col;
