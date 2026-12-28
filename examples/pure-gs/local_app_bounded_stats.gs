// Proposed reusable pure scalar library for bounded local application samples.

/// Add nonnegative integers within a nonnegative limit, or return -1.
/// The subtraction guard avoids signed overflow even at the i64 limit.
fn lab_bounded_add(a:int,b:int,limit:int)->int =
  a<0 || b<0 || limit<0 || a>limit || b>limit || a>limit-b ? -1 : a+b;

/// Return the larger value of two signed integers.
fn lab_max(a:int,b:int)->int = a>b ? a : b;
