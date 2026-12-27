/// Negative compile test calling sys_openat without declaring the openat effect.
fn main(x:int) -> int = sys_openat(0 - 100, 0, 0, 0);
