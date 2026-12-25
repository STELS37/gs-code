import std/toml_key_scan
import std/vxlan_hdr

// Arena v2 milestone (989_toml_vxlan_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  tomlk_validate_key(a, 1, true) + vxlan_validate(8, 0, b, 0, 64) + a + b;
