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

parse_u64:
  xor %rax, %rax
  movzbl (%rdi), %ecx
  test %cl, %cl
  jz .Lpu_err
.Lpu_loop:
  movzbl (%rdi), %ecx
  test %cl, %cl
  jz .Lpu_ok
  sub $'0', %ecx
  cmp $9, %ecx
  ja .Lpu_err
  imul $10, %rax, %rax
  movslq %ecx, %rcx
  add %rcx, %rax
  inc %rdi
  jmp .Lpu_loop
.Lpu_ok:
  mov $1, %rdx
  ret
.Lpu_err:
  xor %rdx, %rdx
  ret

write_u64_nl:
  sub $32, %rsp
  lea 31(%rsp), %rsi
  movb $'\n', (%rsi)
  mov %rdi, %rax
  mov $10, %rcx
  test %rax, %rax
  jnz .Lwu_loop
  dec %rsi
  movb $'0', (%rsi)
  jmp .Lwu_emit
.Lwu_loop:
  xor %rdx, %rdx
  div %rcx
  add $'0', %dl
  dec %rsi
  mov %dl, (%rsi)
  test %rax, %rax
  jnz .Lwu_loop
.Lwu_emit:
  lea 32(%rsp), %rdx
  sub %rsi, %rdx
  mov $1, %rdi
  call gs_sys_write_all
  add $32, %rsp
  ret

# returns 1 if %rdi matches /^_gs[0-9]+$/
is_priv_sym:
  cmpb $'_', (%rdi)
  jne .Lip_no
  cmpb $'g', 1(%rdi)
  jne .Lip_no
  cmpb $'s', 2(%rdi)
  jne .Lip_no
  add $3, %rdi
  movzbl (%rdi), %ecx
  test %cl, %cl
  jz .Lip_no
.Lip_loop:
  movzbl (%rdi), %ecx
  test %cl, %cl
  jz .Lip_yes
  sub $'0', %ecx
  cmp $9, %ecx
  ja .Lip_no
  inc %rdi
  jmp .Lip_loop
.Lip_yes:
  mov $1, %rax
  ret
.Lip_no:
  xor %rax, %rax
  ret

_start:
  mov (%rsp), %r12
  lea 8(%rsp), %r13
  cmp $2, %r12
  jb .Lerr_usage

  mov 8(%r13), %r14

  CMP_ARG %r14, k_sym_pfx, .L_sym_pfx
  CMP_ARG %r14, k_sym_name, .L_sym_name
  CMP_ARG %r14, k_err_empty, .L_err_empty
  CMP_ARG %r14, k_is_priv, .L_is_priv
  jmp .Lerr_unknown

.L_sym_pfx:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_sym_pfx
  jmp .Lok

.L_sym_name:
  cmp $3, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_u64
  test %rdx, %rdx
  jz .Lerr_usage
  mov %rax, %r15
  WRITE_LIT 1, p_sym_raw
  mov %r15, %rdi
  call write_u64_nl
  jmp .Lok

.L_err_empty:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_err_empty
  jmp .Lok

.L_is_priv:
  cmp $3, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call is_priv_sym
  test %rax, %rax
  jz .L_0
  WRITE_LIT 1, v_1
  jmp .Lok

.L_0:
  WRITE_LIT 1, v_0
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
k_sym_pfx:      .asciz "symbol-prefix"
k_sym_name:     .asciz "symbol-name"
k_err_empty:    .asciz "error-empty"
k_is_priv:      .asciz "is-private-symbol"

p_sym_raw:      .asciz "_gs"
v_sym_pfx:      .asciz "_gs\n"
v_err_empty:    .asciz "Expected a nonempty list of native programs\n"
v_0:            .asciz "0\n"
v_1:            .asciz "1\n"

e_usage:        .asciz "GS invalid arguments\n"
e_unknown:      .asciz "GS unknown command\n"
