import std/math
// std/dns_wire.gs — RFC 1035 DNS wire-format label/name & pointer loop guard
// Pure GS module contract: zero heap, label<=63, name<=255, rejects forward/cyclic pointers.
// Constants: DNS_HEADER_BYTES=12, DNS_MAX_LABEL=63, DNS_MAX_NAME=255, DNS_MAX_JUMPS=16
// Masks: DNS_PTR_MASK=0xC0, DNS_OFFSET_MASK=0x3FFF
// Status: DNS_OK=0, DNS_ERR_BOUNDS=-1, DNS_ERR_LABEL=-2, DNS_ERR_NAME_LEN=-3, DNS_ERR_PTR_FWD=-4, DNS_ERR_PTR_LOOP=-5, DNS_ERR_LABEL_TY=-6

fn dns_label_len_ok(n:int) -> int =
  (n >= 1 && n <= 63) ? 1 : 0;

fn dns_name_len_ok(n:int) -> int =
  (n >= 0 && n <= 255) ? 1 : 0;

fn dns_ptr_is_backward(cur_off:int, target_off:int) -> int =
  (target_off >= 0 && target_off < cur_off) ? 1 : 0;

fn dns_jump_count_ok(jumps:int) -> int =
  (jumps >= 0 && jumps <= 16) ? 1 : 0;
