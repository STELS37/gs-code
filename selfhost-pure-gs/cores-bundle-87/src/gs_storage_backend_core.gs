fn valid_backend(b:int) -> int = b == 0 ? 1 : (b == 1 ? 1 : (b == 2 ? 1 : 0));
fn should_stat(is_mem:int) -> int = is_mem == 0 ? 1 : 0;
fn rethrow_err(is_enoent:int) -> int = is_enoent == 0 ? 1 : 0;
fn infer_backend(is_dir:int, is_file:int, is_mem:int, is_ext:int) -> int =
  is_dir != 0 ? 1 :
  is_file != 0 ? 2 :
  is_mem != 0 ? 2 :
  is_ext != 0 ? 2 : 1;
fn select_backend(b:int, is_dir:int, is_file:int, is_mem:int, is_ext:int) -> int =
  valid_backend(b) == 0 ? 0 :
  b != 0 ? b :
  infer_backend(is_dir, is_file, is_mem, is_ext);
fn dispatch(op:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  op == 0 ? valid_backend(a) :
  op == 1 ? should_stat(a) :
  op == 2 ? rethrow_err(a) :
  op == 3 ? infer_backend(a, b, c, d) :
  op == 4 ? select_backend(a, b, c, d, e) :
  999;
