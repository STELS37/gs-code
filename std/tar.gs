// Canonical GS Standard Library: std/tar (ABI v1)
// POSIX ustar 512-byte header parser/validator (checksum, traversal/abs/symlink-escape reject).
import std/path

fn std_tar_block_size() -> int = 512;
fn std_tar_is_safe_typeflag(t:int) -> int = (t == 0 || t == 48 || t == 53) ? 1 : 0;
fn std_tar_err_ok() -> int = 0;
fn std_tar_err_magic() -> int = 1;
fn std_tar_err_checksum() -> int = 2;
fn std_tar_err_abs_path() -> int = 3;
fn std_tar_err_traversal() -> int = 4;
fn std_tar_err_symlink_escape() -> int = 5;
