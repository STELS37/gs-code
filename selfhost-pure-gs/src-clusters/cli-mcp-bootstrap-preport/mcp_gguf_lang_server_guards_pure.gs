// Pure-GS extraction: src/mcp-stdio.mjs:7886-7985 (GGUF language server dispatch & budget guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn llama2c_tok_ok(has_tok: int) -> int =
  has_tok != 0 ? 1 : 0;

fn gguf_op_dispatch_code(op_tag: int) -> int =
  (op_tag >= 1 && op_tag <= 7) ? op_tag : 0;

fn gguf_close_action(is_closed: int, is_shared: int) -> int =
  is_closed != 0 ? 0 :
  (is_shared != 0 ? 1 : 2);

fn gguf_budget_select(has_res_budget: int, has_cap_bytes: int) -> int =
  has_res_budget != 0 ? 0 :
  (has_cap_bytes != 0 ? 1 : 2);

fn gguf_transport_mode(has_socket: int) -> int =
  has_socket != 0 ? 1 : 0;

fn llama2c_source_ok(is_str: int, is_url: int, is_buf: int) -> int =
  (is_str != 0 || is_url != 0 || is_buf != 0) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? llama2c_tok_ok(a) :
  op == 1 ? gguf_op_dispatch_code(a) :
  op == 2 ? gguf_close_action(a, b) :
  op == 3 ? gguf_budget_select(a, b) :
  op == 4 ? gguf_transport_mode(a) :
  op == 5 ? llama2c_source_ok(a, b, c) : 0;
