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

# check starts with "GS "
starts_gs:
  movzbl (%rdi), %eax
  cmp $'G', %al
  jne .Lsg_no
  movzbl 1(%rdi), %eax
  cmp $'S', %al
  jne .Lsg_no
  movzbl 2(%rdi), %eax
  cmp $' ', %al
  jne .Lsg_no
  mov $1, %rax
  ret
.Lsg_no:
  xor %rax, %rax
  ret

_start:
  mov (%rsp), %r12
  lea 8(%rsp), %r13
  cmp $2, %r12
  jl .Lerr_usage

  mov 8(%r13), %r14
  CMP_ARG %r14, k_err_pfx, .L_err_pfx
  CMP_ARG %r14, k_rev_sym, .L_rev_sym
  CMP_ARG %r14, k_res_name, .L_res_name
  CMP_ARG %r14, k_header, .L_header
  CMP_ARG %r14, k_int_sem, .L_int_sem
  CMP_ARG %r14, k_is_gs, .L_is_gs
  jmp .Lerr_unknown

.L_err_pfx:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_err_pfx
  jmp .Lok

.L_rev_sym:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_rev_sym
  jmp .Lok

.L_res_name:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_res_name
  jmp .Lok

.L_header:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_header
  jmp .Lok

.L_int_sem:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_int_sem
  jmp .Lok

.L_is_gs:
  cmp $3, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call starts_gs
  test %rax, %rax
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
k_rev_sym:      .asciz "model-revision-symbol"
k_res_name:     .asciz "default-result-name"
k_header:       .asciz "header"
k_int_sem:      .asciz "int-semantics"
k_is_gs:        .asciz "is-gs-error"

v_err_pfx:      .asciz "GS \n"
v_rev_sym:      .asciz "GS model expression revision\n"
v_res_name:     .asciz "after.result\n"
v_header:       .asciz "Native GS Code v0: compact typed, pure expression functions.\n"
v_int_sem:      .asciz "bigint\n"
v_true:         .asciz "1\n"
v_false:        .asciz "0\n"

e_usage:        .asciz "GS invalid arguments\n"
e_unknown:      .asciz "GS unknown command\n"
