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

parse_i64:
  xor %rax, %rax
  xor %r8, %r8
  movzbl (%rdi), %ecx
  test %cl, %cl
  jz .Lpi_err
  cmp $'-', %cl
  jne .Lpi_chk_plus
  mov $1, %r8
  inc %rdi
  jmp .Lpi_first
.Lpi_chk_plus:
  cmp $'+', %cl
  jne .Lpi_first
  inc %rdi
.Lpi_first:
  movzbl (%rdi), %ecx
  test %cl, %cl
  jz .Lpi_err
.Lpi_loop:
  movzbl (%rdi), %ecx
  test %cl, %cl
  jz .Lpi_done
  sub $'0', %ecx
  cmp $9, %ecx
  ja .Lpi_err
  imul $10, %rax, %rax
  movslq %ecx, %rcx
  add %rcx, %rax
  inc %rdi
  jmp .Lpi_loop
.Lpi_done:
  test %r8, %r8
  jz .Lpi_ok
  neg %rax
.Lpi_ok:
  mov $1, %rdx
  ret
.Lpi_err:
  xor %rdx, %rdx
  ret

write_i64_nl:
  sub $32, %rsp
  lea 31(%rsp), %rsi
  movb $'\n', (%rsi)
  mov %rdi, %rax
  xor %r8, %r8
  cmp $0, %rax
  jge .Lwi_pos
  mov $1, %r8
  neg %rax
.Lwi_pos:
  mov $10, %rcx
  test %rax, %rax
  jnz .Lwi_loop
  dec %rsi
  movb $'0', (%rsi)
  jmp .Lwi_sign
.Lwi_loop:
  xor %rdx, %rdx
  div %rcx
  add $'0', %dl
  dec %rsi
  mov %dl, (%rsi)
  test %rax, %rax
  jnz .Lwi_loop
.Lwi_sign:
  test %r8, %r8
  jz .Lwi_emit
  dec %rsi
  movb $'-', (%rsi)
.Lwi_emit:
  lea 32(%rsp), %rdx
  sub %rsi, %rdx
  mov $1, %rdi
  call gs_sys_write_all
  add $32, %rsp
  ret

_start:
  mov (%rsp), %r12
  lea 8(%rsp), %r13
  cmp $2, %r12
  jb .Lerr_usage

  mov 8(%r13), %r14

  CMP_ARG %r14, k_schema, .L_schema
  CMP_ARG %r14, k_contra, .L_contra
  CMP_ARG %r14, k_neg_bound, .L_neg_bound
  CMP_ARG %r14, k_sneg_bound, .L_sneg_bound
  CMP_ARG %r14, k_signed_flip, .L_signed_flip
  jmp .Lerr_unknown

.L_schema:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_schema
  jmp .Lok

.L_contra:
  cmp $3, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  cmp $0, %rax
  jl .L_1
  jmp .L_0

.L_neg_bound:
  cmp $3, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  neg %rax
  mov %rax, %rdi
  call write_i64_nl
  jmp .Lok

.L_sneg_bound:
  cmp $3, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  dec %rax
  mov %rax, %rdi
  call write_i64_nl
  jmp .Lok

.L_signed_flip:
  cmp $4, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  mov %rax, %r14
  mov 24(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  and $1, %rax
  xor %rax, %r14
  test %r14, %r14
  jnz .L_1
  jmp .L_0

.L_0:
  WRITE_LIT 1, v_0
  jmp .Lok
.L_1:
  WRITE_LIT 1, v_1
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
k_schema:       .asciz "schema"
k_contra:       .asciz "is-contradiction"
k_neg_bound:    .asciz "negate-bound"
k_sneg_bound:   .asciz "strict-negate-bound"
k_signed_flip:  .asciz "signed-flip"

v_schema:       .asciz "gs-code/linear-refutation-v2\n"
v_0:            .asciz "0\n"
v_1:            .asciz "1\n"

e_usage:        .asciz "GS invalid arguments\n"
e_unknown:      .asciz "GS unknown command\n"
