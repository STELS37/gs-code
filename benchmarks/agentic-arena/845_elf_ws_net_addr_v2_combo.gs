import std/elf-websocket
import std/net-address

// Arena v2 expansion (845_elf_ws_net_addr_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let ok = std_net_is_ipv4_octet(a) == 1 && std_net_is_ipv4_octet(256) == 0 && std_net_is_port(b) == 1 && std_net_is_port(0) == 0 && std_net_is_port(65536) == 0 in
  ok ? (std_elf_ws_frame_bytes(a) + std_elf_ws_magic_len() + b) : -1;
