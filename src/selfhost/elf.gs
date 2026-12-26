// Linux x86-64 executable layout and entry protocol. The host packs
// unsigned ELF fields and resolves rel32 slots. GS owns the byte templates.
// Negative template words name relocations: -1 I/O failure, -2 admission
// kernel, -3 computation, -4 rejected input.
fn elf_header(size:int) -> ints
  ensures result == ints(4,1179403647,1,2,1,1,1,1,1,0,8,0,
    2,2,2,62,4,1,8,4194480,8,64,8,0,4,0,2,64,2,56,2,2,2,0,2,0,2,0,
    4,1,4,5,8,0,8,4194304,8,4194304,8,size,8,size,8,4096,
    4,1685382481,4,6,8,0,8,0,8,0,8,0,8,0,8,16);

fn elf_transfer(n:int,fd:int) -> ints
  ensures result == ints(72,137,230,186,n,0,0,0,191,fd,0,0,0,
    184,fd,0,0,0,15,5,72,131,248,252,116,243,72,133,192,15,142,-1,
    72,1,198,72,41,194,117,226);

fn elf_args(n:int) -> ints
  ensures result == ints_concat(
    ints_concat(n>=1 ? ints(72,139,60,36) : ints(),
                n>=2 ? ints(72,139,116,36,8) : ints()),
    ints_concat(ints_concat(n>=3 ? ints(72,139,84,36,16) : ints(),
                           n>=4 ? ints(72,139,76,36,24) : ints()),
                ints_concat(n>=5 ? ints(76,139,68,36,32) : ints(),
                            n>=6 ? ints(76,139,76,36,40) : ints())));

fn elf_frame() -> ints ensures result == ints(72,131,236,48);
fn elf_guard() -> ints ensures result == ints(232,-2,72,133,192,15,132,-4);
fn elf_result() -> ints ensures result == ints(232,-3,72,137,4,36);

fn elf_exit(status:int) -> ints
  ensures result == ints(191,status,0,0,0,184,60,0,0,0,15,5,15,11);

// Entry operations: frame, read, args, admission, computation, write,
// normal exit, I/O failure, rejected input. Only the GS plan selects order.
fn elf_plan(n:int,guard:bool) -> ints
  ensures result == ints_concat(ints(0),
    ints_concat(n>0 ? ints(1) : ints(),
      ints_concat(guard ? ints(2,3) : ints(),ints(2,4,5,6,7,8))));

// A Linux effect boundary is part of the generated executable. The
// kernel installs the filter before the first input byte is consumed.
// Each classic BPF instruction is (u16 code, u8 jt, u8 jf, u32 k).
fn elf_effect_filter(read:bool,memory:bool) -> ints
  ensures result == ints_concat(ints(32,0,0,4,21,1,0,3221225534,6,0,0,2147483648,32,0,0,0),
    ints_concat(read ? ints(21,0,7,0,32,0,0,16,21,1,0,0,6,0,0,2147483648,32,0,0,20,21,1,0,0,6,0,0,2147483648,6,0,0,2147418112) : ints(),
      ints_concat(ints(21,0,7,1,32,0,0,16,21,1,0,1,6,0,0,2147483648,32,0,0,20,21,1,0,0,6,0,0,2147483648,6,0,0,2147418112),
        ints_concat(memory ? ints(21,0,31,9,32,0,0,16,21,1,0,0,6,0,0,2147483648,32,0,0,20,21,1,0,0,6,0,0,2147483648,32,0,0,32,21,1,0,3,6,0,0,2147483648,32,0,0,36,21,1,0,0,6,0,0,2147483648,32,0,0,40,21,1,0,34,6,0,0,2147483648,32,0,0,44,21,1,0,0,6,0,0,2147483648,32,0,0,48,21,1,0,4294967295,6,0,0,2147483648,32,0,0,52,21,1,0,4294967295,6,0,0,2147483648,32,0,0,56,21,1,0,0,6,0,0,2147483648,32,0,0,60,21,1,0,0,6,0,0,2147483648,6,0,0,2147418112) : ints(),
          ints(21,0,1,60,6,0,0,2147418112,6,0,0,2147483648)))));

// -2 is a rel32 label; -3 is the low byte of the filter length.
fn elf_effect_setup() -> ints
  ensures result == ints(
    184,157,0,0,0,191,38,0,0,0,190,1,0,0,0,49,210,69,49,210,69,49,192,
    15,5,72,133,192,15,133,-2,
    72,131,236,16,102,199,4,36,-3,0,72,141,5,-2,72,137,68,36,8,
    184,61,1,0,0,191,1,0,0,0,49,246,72,137,226,15,5,
    72,133,192,15,133,-2,72,131,196,16,233,-2);

// Scalar element/length helpers for native callers (zero fresh ints returns).
fn elf_header_len() -> int ensures result == 70 = 70;
fn elf_header_pairs() -> int ensures result == 35 = 35;
fn elf_header_width() -> int ensures result == 176 = 176;
fn elf_header_at(size:int,i:int) -> int =
  ints_get(ints(4,1179403647,1,2,1,1,1,1,1,0,8,0,
    2,2,2,62,4,1,8,4194480,8,64,8,0,4,0,2,64,2,56,2,2,2,0,2,0,2,0,
    4,1,4,5,8,0,8,4194304,8,4194304,8,size,8,size,8,4096,
    4,1685382481,4,6,8,0,8,0,8,0,8,0,8,0,8,16),i,0);

fn elf_transfer_len() -> int ensures result == 40 = 40;
fn elf_transfer_width() -> int ensures result == 43 = 43;
fn elf_transfer_at(n:int,fd:int,i:int) -> int =
  ints_get(ints(72,137,230,186,n,0,0,0,191,fd,0,0,0,
    184,fd,0,0,0,15,5,72,131,248,252,116,243,72,133,192,15,142,-1,
    72,1,198,72,41,194,117,226),i,0);

fn elf_args_len(n:int) -> int ensures result == (n<=0?0:n>=6?29:5*n-1) = n<=0?0:n>=6?29:5*n-1;
fn elf_args_at(n:int,i:int) -> int =
  i<0||i>=elf_args_len(n)?0:
  ints_get(ints(72,139,60,36,72,139,116,36,8,72,139,84,36,16,
    72,139,76,36,24,76,139,68,36,32,76,139,76,36,40),i,0);

fn elf_frame_len() -> int ensures result == 4 = 4;
fn elf_frame_at(i:int) -> int = ints_get(ints(72,131,236,48),i,0);

fn elf_guard_len() -> int ensures result == 8 = 8;
fn elf_guard_width() -> int ensures result == 14 = 14;
fn elf_guard_at(i:int) -> int = ints_get(ints(232,-2,72,133,192,15,132,-4),i,0);

fn elf_result_len() -> int ensures result == 6 = 6;
fn elf_result_width() -> int ensures result == 9 = 9;
fn elf_result_at(i:int) -> int = ints_get(ints(232,-3,72,137,4,36),i,0);

fn elf_exit_len() -> int ensures result == 14 = elf_guard_width();
fn elf_exit_at(status:int,i:int) -> int =
  ints_get(ints(191,status,0,0,0,184,60,0,0,0,15,5,15,11),i,0);

fn elf_plan_len(n:int,guard:bool) -> int =
  1+(n>0?1:0)+(guard?2:0)+6;
fn elf_plan_at(n:int,guard:bool,i:int) -> int =
  let r=n>0?1:0 in
  let g=guard?2:0 in
  i==0?0:
  n>0&&i==1?1:
  guard&&i==1+r?2:
  guard&&i==2+r?3:
  i==1+r+g?2:
  i==2+r+g?4:
  i==3+r+g?5:
  i==4+r+g?6:
  i==5+r+g?7:
  i==6+r+g?8:9;

fn elf_effect_filter_len(read:bool,memory:bool) -> int =
  16+(read?32:0)+32+(memory?128:0)+12;
fn elf_effect_filter_at(read:bool,memory:bool,i:int) -> int =
  let r=read?32:0 in
  let m=memory?128:0 in
  i<16?ints_get(ints(32,0,0,4,21,1,0,3221225534,6,0,0,2147483648,32,0,0,0),i,0):
  read&&i<16+r?ints_get(ints(21,0,7,0,32,0,0,16,21,1,0,0,6,0,0,2147483648,32,0,0,20,21,1,0,0,6,0,0,2147483648,6,0,0,2147418112),i-16,0):
  i<48+r?ints_get(ints(21,0,7,1,32,0,0,16,21,1,0,1,6,0,0,2147483648,32,0,0,20,21,1,0,0,6,0,0,2147483648,6,0,0,2147418112),i-(16+r),0):
  memory&&i<48+r+m?ints_get(ints(21,0,31,9,32,0,0,16,21,1,0,0,6,0,0,2147483648,32,0,0,20,21,1,0,0,6,0,0,2147483648,32,0,0,32,21,1,0,3,6,0,0,2147483648,32,0,0,36,21,1,0,0,6,0,0,2147483648,32,0,0,40,21,1,0,34,6,0,0,2147483648,32,0,0,44,21,1,0,0,6,0,0,2147483648,32,0,0,48,21,1,0,4294967295,6,0,0,2147483648,32,0,0,52,21,1,0,4294967295,6,0,0,2147483648,32,0,0,56,21,1,0,0,6,0,0,2147483648,32,0,0,60,21,1,0,0,6,0,0,2147483648,6,0,0,2147418112),i-(48+r),0):
  ints_get(ints(21,0,1,60,6,0,0,2147418112,6,0,0,2147483648),i-(48+r+m),0);

fn elf_effect_setup_len() -> int ensures result == 79 = 79;
fn elf_effect_setup_width() -> int ensures result == 91 = 91;
fn elf_effect_setup_at(i:int) -> int =
  ints_get(ints(
    184,157,0,0,0,191,38,0,0,0,190,1,0,0,0,49,210,69,49,210,69,49,192,
    15,5,72,133,192,15,133,-2,
    72,131,236,16,102,199,4,36,-3,0,72,141,5,-2,72,137,68,36,8,
    184,61,1,0,0,191,1,0,0,0,49,246,72,137,226,15,5,
    72,133,192,15,133,-2,72,131,196,16,233,-2),i,0);

fn elf_eof_probe_len() -> int ensures result == 34 = 34;
fn elf_eof_probe_width() -> int ensures result == 37 = 37;
fn elf_eof_probe_at(i:int) -> int =
  ints_get(ints(
    72,131,236,8,72,137,230,186,1,0,0,0,49,255,49,192,15,5,
    72,131,248,252,116,241,72,131,196,8,72,133,192,15,133,-1),i,0);
