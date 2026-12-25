fn exit_status(kind:int) -> int =
  (kind == 0) ? 0 :
  (kind == 1) ? 2 :
  (kind == 2) ? 3 :
  (kind == 3) ? 4 :
  (kind == 4) ? 64 :
  (kind == 5) ? 0 : 255;

fn diagnostic_fd(kind:int) -> int =
  (kind == 5) ? 1 :
  ((kind >= 1) ? ((kind <= 4) ? 2 : 0) : 0);

fn default_const(which:int) -> int =
  (which == 0) ? 0 :
  (which == 1) ? 4294967295 :
  (which == 2) ? 3 :
  (which == 3) ? 7 :
  (which == 4) ? 40 : 0;

fn input_fd_owned(is_stdin:int) -> int =
  (is_stdin == 1) ? 0 : 1;

fn name_vector_offset(slot:int) -> int =
  (slot == 0) ? 0 :
  (slot == 1) ? 8 :
  (slot == 2) ? 16 :
  (slot == 3) ? 24 :
  (slot == 4) ? 32 : 999;

fn select_vector_offset(slot:int) -> int =
  (slot == 0) ? 0 :
  (slot == 1) ? 8 :
  (slot == 2) ? 16 :
  (slot == 3) ? 24 :
  (slot == 4) ? 32 :
  (slot == 5) ? 40 :
  (slot == 6) ? 48 :
  (slot == 7) ? 56 :
  (slot == 8) ? 64 :
  (slot == 9) ? 72 : 999;

fn map_request_size(maximum:int) -> int =
  maximum + 1;

fn close_required(input_owned:int) -> int =
  (input_owned != 0) ? 1 : 0;

fn selection_ok(word0:int) -> int =
  (word0 == 1) ? 1 : 0;

fn help_arg_check(argc:int, matched_idx:int) -> int =
  (argc == 2) ? ((matched_idx >= 1) ? ((matched_idx <= 7) ? 1 : 0) : 0) : 0;

fn name_arg_present(argc:int) -> int =
  (argc == 3) ? 1 : 0;

fn io_done_is_io(fd:int) -> int =
  (fd == 1) ? 1 : 0;

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (mode == 0) ? exit_status(a) :
  (mode == 1) ? diagnostic_fd(a) :
  (mode == 2) ? default_const(a) :
  (mode == 3) ? input_fd_owned(a) :
  (mode == 4) ? name_vector_offset(a) :
  (mode == 5) ? select_vector_offset(a) :
  (mode == 6) ? map_request_size(a) :
  (mode == 7) ? close_required(a) :
  (mode == 8) ? selection_ok(a) :
  (mode == 9) ? help_arg_check(a, b) :
  (mode == 10) ? name_arg_present(a) :
  (mode == 11) ? io_done_is_io(a) : 0;
