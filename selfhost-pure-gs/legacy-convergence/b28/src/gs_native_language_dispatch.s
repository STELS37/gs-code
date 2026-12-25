.text
.globl _start

.macro WRITE_LIT fd, label
  lea \label(%rip), %rdi
  call gs_cstr_len
  mov %rax, %rdx
  mov $\fd, %rdi
  lea \label(%rip), %rsi
  call gs_sys_write_all
.endm

.macro CMP_ARG argreg, label, target
  mov \argreg, %rdi
  lea \label(%rip), %rsi
  call str_eq
  test %rax, %rax
  jnz \target
.endm

str_eq:
  xor %rcx, %rcx
.Lse_loop:
  movzbl (%rdi,%rcx,1), %eax
  movzbl (%rsi,%rcx,1), %edx
  cmp %dl, %al
  jne .Lse_no
  test %al, %al
  jz .Lse_yes
  inc %rcx
  jmp .Lse_loop
.Lse_no:
  xor %rax, %rax
  ret
.Lse_yes:
  mov $1, %rax
  ret

# parse safe non-negative integer 0..9007199254740991
# returns rax=1 if valid (value in rdx), else rax=0
parse_safe_size:
  movzbl (%rdi), %eax
  test %al, %al
  jz .Lps_bad
  xor %rdx, %rdx
  mov $9007199254740991, %r8
.Lps_loop:
  movzbl (%rdi), %eax
  test %al, %al
  jz .Lps_ok
  sub $'0', %al
  cmp $9, %al
  ja .Lps_bad
  movzbl %al, %ecx
  # check overflow: rdx > (MAX - d) / 10
  mov %r8, %r9
  sub %rcx, %r9
  mov %rdx, %r10
  imul $10, %r10, %r10
  cmp %r9, %r10
  ja .Lps_bad
  add %rcx, %r10
  mov %r10, %rdx
  inc %rdi
  jmp .Lps_loop
.Lps_ok:
  mov $1, %rax
  ret
.Lps_bad:
  xor %rax, %rax
  ret

_start:
  mov (%rsp), %r12          # argc
  lea 8(%rsp), %r13         # argv
  cmp $2, %r12
  jl .Lerr_usage

  mov 8(%r13), %r14         # argv[1]
  CMP_ARG %r14, k_err_pfx, .L_err_pfx
  CMP_ARG %r14, k_cancel_err, .L_cancel_err
  CMP_ARG %r14, k_cancel_name, .L_cancel_name
  CMP_ARG %r14, k_cancel_code, .L_cancel_code
  CMP_ARG %r14, k_is_size, .L_is_size
  CMP_ARG %r14, k_is_pos, .L_is_pos
  jmp .Lerr_unknown

.L_err_pfx:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_err_pfx
  jmp .Lok

.L_cancel_err:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_cancel_err
  jmp .Lok

.L_cancel_name:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_cancel_name
  jmp .Lok

.L_cancel_code:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_cancel_code
  jmp .Lok

.L_is_size:
  cmp $3, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_safe_size
  test %rax, %rax
  jz .L_false
  WRITE_LIT 1, v_true
  jmp .Lok

.L_is_pos:
  cmp $3, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_safe_size
  test %rax, %rax
  jz .L_false
  test %rdx, %rdx
  jz .L_false
  WRITE_LIT 1, v_true
  jmp .Lok

.L_false:
  WRITE_LIT 1, v_false
  jmp .Lok

.Lok:
  xor %rdi, %rdi
  call gs_sys_exit_group

.Lerr_usage:
  WRITE_LIT 2, e_usage
  mov $1, %rdi
  call gs_sys_exit_group

.Lerr_unknown:
  WRITE_LIT 2, e_unknown
  mov $1, %rdi
  call gs_sys_exit_group

.section .rodata
k_err_pfx:      .asciz "error-prefix"
k_cancel_err:   .asciz "cancel-error"
k_cancel_name:  .asciz "cancel-name"
k_cancel_code:  .asciz "cancel-code"
k_is_size:      .asciz "is-size"
k_is_pos:       .asciz "is-positive"

v_err_pfx:      .asciz "GS language dispatch: \n"
v_cancel_err:   .asciz "GS language dispatch: request cancelled\n"
v_cancel_name:  .asciz "AbortError\n"
v_cancel_code:  .asciz "GS_REQUEST_CANCELLED\n"
v_true:         .asciz "1\n"
v_false:        .asciz "0\n"

e_usage:        .asciz "GS language dispatch: invalid arguments\n"
e_unknown:      .asciz "GS language dispatch: unknown command\n"
