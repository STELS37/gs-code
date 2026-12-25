// std/dns_wire.gs — RFC 1035 DNS wire-format label/name & pointer loop guard (S1-native pure GS)
// zero heap, label<=63, name<=255, rejects forward/cyclic pointers, max_jumps=16.

fn dns_header_bytes() -> int = 12;
fn dns_max_label() -> int = 63;
fn dns_max_name() -> int = 255;
fn dns_max_jumps() -> int = 16;

fn dns_label_len_ok(n: int) -> int =
  (n >= 1 && n <= dns_max_label()) ? 1 : 0;

fn dns_name_len_ok(n: int) -> int =
  (n >= 0 && n <= dns_max_name()) ? 1 : 0;

fn dns_ptr_is_backward(cur_off: int, target_off: int) -> int =
  (target_off >= 0 && target_off < cur_off) ? 1 : 0;

fn dns_jump_count_ok(jumps: int) -> int =
  (jumps >= 0 && jumps <= dns_max_jumps()) ? 1 : 0;
