import std/tar
import std/uuid

// Archive/ID: USTAR tar safe typeflag allowlist + RFC 4122/9562 UUID guard.
fn solve(tflag:int, ver:int) -> int =
  let pos = std_tar_is_safe_typeflag(tflag) == 1 && std_tar_block_size() == 512 && std_uuid_version_valid(ver) == 1 in
  let neg = std_tar_is_safe_typeflag(50) == 0 && std_uuid_version_valid(9) == 0 in
  (pos && neg) ? (tflag + 512 + std_uuid_str_len() + ver) : -1;
