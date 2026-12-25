fn check_elf_len(img_len:int) -> int =
  (img_len >= 177) ? 1 : 0;

fn check_elf_field(at:int, width:int, val:int) -> int =
  (at == 16) ? ((width == 2) ? ((val == 2) ? 1 : 0) : 0) :
  (at == 18) ? ((width == 2) ? ((val == 62) ? 1 : 0) : 0) :
  (at == 20) ? ((width == 4) ? ((val == 1) ? 1 : 0) : 0) :
  (at == 24) ? ((width == 8) ? ((val == 4194480) ? 1 : 0) : 0) :
  (at == 32) ? ((width == 8) ? ((val == 64) ? 1 : 0) : 0) :
  (at == 40) ? ((width == 8) ? ((val == 0) ? 1 : 0) : 0) :
  (at == 48) ? ((width == 4) ? ((val == 0) ? 1 : 0) : 0) :
  (at == 52) ? ((width == 2) ? ((val == 64) ? 1 : 0) : 0) :
  (at == 54) ? ((width == 2) ? ((val == 56) ? 1 : 0) : 0) :
  (at == 56) ? ((width == 2) ? ((val == 2) ? 1 : 0) : 0) :
  (at == 58) ? ((width == 2) ? ((val == 0) ? 1 : 0) : 0) :
  (at == 60) ? ((width == 2) ? ((val == 0) ? 1 : 0) : 0) :
  (at == 62) ? ((width == 2) ? ((val == 0) ? 1 : 0) : 0) :
  (at == 64) ? ((width == 4) ? ((val == 1) ? 1 : 0) : 0) :
  (at == 68) ? ((width == 4) ? ((val == 5) ? 1 : 0) : 0) :
  (at == 72) ? ((width == 8) ? ((val == 0) ? 1 : 0) : 0) :
  (at == 80) ? ((width == 8) ? ((val == 4194304) ? 1 : 0) : 0) :
  (at == 88) ? ((width == 8) ? ((val == 4194304) ? 1 : 0) : 0) :
  (at == 112) ? ((width == 8) ? ((val == 4096) ? 1 : 0) : 0) :
  (at == 120) ? ((width == 4) ? ((val == 1685382481) ? 1 : 0) : 0) :
  (at == 124) ? ((width == 4) ? ((val == 6) ? 1 : 0) : 0) :
  (at == 128) ? ((width == 8) ? ((val == 0) ? 1 : 0) : 0) :
  (at == 136) ? ((width == 8) ? ((val == 0) ? 1 : 0) : 0) :
  (at == 144) ? ((width == 8) ? ((val == 0) ? 1 : 0) : 0) :
  (at == 152) ? ((width == 8) ? ((val == 0) ? 1 : 0) : 0) :
  (at == 160) ? ((width == 8) ? ((val == 0) ? 1 : 0) : 0) :
  (at == 168) ? ((width == 8) ? ((val == 16) ? 1 : 0) : 0) :
  0;

fn check_elf_sizes(filesz:int, memsz:int, img_len:int) -> int =
  (filesz == img_len) ? ((memsz == img_len) ? 1 : 0) : 0;

fn bpf_alt_len(nargs:int, is_last:int) -> int =
  nargs * ((is_last == 1) ? 6 : 4) + 1;

fn bpf_total_insns(has_read:int, has_mem:int) -> int =
  4 + ((has_read == 1) ? 8 : 0) + 8 + ((has_mem == 1) ? 32 : 0) + 2 + 1;

fn check_effect_layout(filter_at:int, cur_p:int, count:int, body_off:int, img_len:int) -> int =
  (filter_at == cur_p) ?
    ((cur_p + count * 8 == body_off) ? ((body_off < img_len) ? 1 : 0) : 0) : 0;

fn check_branch_targets(first_fail:int, second_fail:int, cur_p:int) -> int =
  (first_fail == cur_p) ? ((second_fail == cur_p) ? 1 : 0) : 0;

fn bpf_arg_offset(arg_index:int, is_hi:int) -> int =
  16 + 8 * arg_index + ((is_hi == 1) ? 4 : 0);

fn bootstrap_entry_status(first_byte:int, required:int) -> int =
  (first_byte == 184) ? 2 : ((required == 1) ? 0 : 1);

fn bpf_ret_action_ok(op:int, jt:int, jf:int, k:int, want_allow:int) -> int =
  (op == 6) ?
    ((jt == 0) ?
      ((jf == 0) ?
        ((want_allow == 1) ? ((k == 2147418112) ? 1 : 0) : ((k == 2147483648) ? 1 : 0)) : 0) : 0) : 0;

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (mode == 0) ? check_elf_len(a) :
  (mode == 1) ? check_elf_field(a, b, c) :
  (mode == 2) ? check_elf_sizes(a, b, c) :
  (mode == 3) ? bpf_alt_len(a, b) :
  (mode == 4) ? bpf_total_insns(a, b) :
  (mode == 5) ? check_effect_layout(a, b, c, d, e) :
  (mode == 6) ? check_branch_targets(a, b, c) :
  (mode == 7) ? bpf_arg_offset(a, b) :
  (mode == 8) ? bootstrap_entry_status(a, b) :
  (mode == 9) ? bpf_ret_action_ok(a, b, c, d, e) :
  999;
