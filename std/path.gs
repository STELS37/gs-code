// Canonical GS Standard Library: std/path (ABI v1)
// Scalar contract facade matching src/selfhost/path.gs (no duplicated engine).
import std/math

fn std_path_crossing_sign(y0:int, y1:int, y:int) -> int =
  (y0 <= y && y1 > y) ? 1 : ((y1 <= y && y0 > y) ? -1 : 0);

fn std_path_even_crossing(inside:int, delta:int) -> int =
  delta != 0 ? (1 - inside) : inside;

// Strict POSIX filesystem path safety contracts (rejects NUL and '..' traversal)
fn std_path_max_len() -> int = 4096;
fn std_path_is_sep(b:int) -> int = b == 47 ? 1 : 0;
fn std_path_byte_safe(b:int) -> int = (b > 0 && b <= 255) ? 1 : 0;
fn std_path_err_ok() -> int = 0;
fn std_path_err_nul() -> int = 1;
fn std_path_err_traversal() -> int = 2;
fn std_path_err_overflow() -> int = 3;
fn std_path_len_ok(n:int) -> int = (n >= 0 && n <= 4096) ? 1 : 0;
