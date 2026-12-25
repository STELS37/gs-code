fn target_valid(id:int) -> int =
  (id <= 2) ? 1 : 0;

fn arg_count(id:int) -> int =
  (id == 0) ? 6 : (id == 1) ? 4 : (id == 2) ? 8 : 0;

fn reg_count(id:int) -> int =
  (id == 0) ? 9 : (id == 1) ? 5 : (id == 2) ? 15 : 0;

fn x86_arg(i:int) -> int =
  (i == 0) ? 7 : (i == 1) ? 6 : (i == 2) ? 2 : (i == 3) ? 1 : (i == 4) ? 8 : (i == 5) ? 9 : 999;

fn arm_arg(i:int) -> int =
  (i <= 3) ? i : 999;

fn rv_arg(i:int) -> int =
  (i <= 7) ? (10 + i) : 999;

fn arg_reg(id:int, i:int) -> int =
  (id == 0) ? x86_arg(i) : (id == 1) ? arm_arg(i) : (id == 2) ? rv_arg(i) : 999;

fn result_reg(id:int) -> int =
  (id == 0) ? 0 : (id == 1) ? 0 : (id == 2) ? 10 : 999;

fn abi_width(id:int) -> int =
  (id == 0) ? 64 : (id == 1) ? 32 : (id == 2) ? 32 : 0;

fn code_align(id:int) -> int =
  (id == 0) ? 1 : (id == 1) ? 2 : (id == 2) ? 4 : 0;

fn stack_align(id:int) -> int =
  (id == 0) ? 16 : (id == 1) ? 8 : (id == 2) ? 16 : 0;

fn entry_stack_offset(id:int) -> int =
  (id == 0) ? 8 : 0;

fn ret_addr_bytes(id:int) -> int =
  (id == 0) ? 8 : 0;

fn max_stack_bytes(id:int) -> int =
  (id == 0) ? 2147483632 : (id == 1) ? 4096 : (id == 2) ? 2032 : 0;

fn gnu_stack_note(id:int) -> int =
  (id == 1) ? 0 : ((id <= 2) ? 1 : 0);

fn d0(r:int, q:int) -> int = (r > 0) ? (q + 1) : q;
fn d1(r:int, q:int) -> int = (r >= 16) ? d0(r - 16, q + 1) : d0(r, q);
fn d2(r:int, q:int) -> int = (r >= 32) ? d1(r - 32, q + 2) : d1(r, q);
fn d3(r:int, q:int) -> int = (r >= 64) ? d2(r - 64, q + 4) : d2(r, q);
fn d4(r:int, q:int) -> int = (r >= 128) ? d3(r - 128, q + 8) : d3(r, q);
fn d5(r:int, q:int) -> int = (r >= 256) ? d4(r - 256, q + 16) : d4(r, q);
fn d6(r:int, q:int) -> int = (r >= 512) ? d5(r - 512, q + 32) : d5(r, q);
fn d7(r:int, q:int) -> int = (r >= 1024) ? d6(r - 1024, q + 64) : d6(r, q);
fn ceil16(n:int) -> int = (n >= 16) ? ((n >= 2048) ? 128 : d7(n - 16, 1)) : ((n > 0) ? 1 : 0);

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (mode == 0) ? target_valid(a) :
  (mode == 1) ? arg_count(a) :
  (mode == 2) ? reg_count(a) :
  (mode == 3) ? arg_reg(a, b) :
  (mode == 4) ? result_reg(a) :
  (mode == 5) ? abi_width(a) :
  (mode == 6) ? code_align(a) :
  (mode == 7) ? stack_align(a) :
  (mode == 8) ? entry_stack_offset(a) :
  (mode == 9) ? ret_addr_bytes(a) :
  (mode == 10) ? max_stack_bytes(a) :
  (mode == 11) ? gnu_stack_note(a) :
  (mode == 12) ? ceil16(a) : 0;
