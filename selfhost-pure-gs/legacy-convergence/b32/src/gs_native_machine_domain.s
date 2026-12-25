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

_start:
  mov (%rsp), %r12
  lea 8(%rsp), %r13
  cmp $2, %r12
  jb .Lerr_usage

  mov 8(%r13), %r14

  CMP_ARG %r14, k_s64_min, .L_s64_min
  CMP_ARG %r14, k_s64_max, .L_s64_max
  CMP_ARG %r14, k_op_cnt, .L_op_cnt
  CMP_ARG %r14, k_is_op, .L_is_op
  CMP_ARG %r14, k_is_type, .L_is_type
  jmp .Lerr_unknown

.L_s64_min:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_s64_min
  jmp .Lok

.L_s64_max:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_s64_max
  jmp .Lok

.L_op_cnt:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_op_cnt
  jmp .Lok

.L_is_type:
  cmp $3, %r12
  jne .Lerr_usage
  mov 16(%r13), %r14
  CMP_ARG %r14, t_int, .L_1
  CMP_ARG %r14, t_bool, .L_1
  jmp .L_0

.L_is_op:
  cmp $3, %r12
  jne .Lerr_usage
  mov 16(%r13), %r14
  CMP_ARG %r14, o_literal, .L_1
  CMP_ARG %r14, o_var, .L_1
  CMP_ARG %r14, o_add, .L_1
  CMP_ARG %r14, o_sub, .L_1
  CMP_ARG %r14, o_mul, .L_1
  CMP_ARG %r14, o_neg, .L_1
  CMP_ARG %r14, o_if, .L_1
  CMP_ARG %r14, o_and, .L_1
  CMP_ARG %r14, o_or, .L_1
  CMP_ARG %r14, o_not, .L_1
  CMP_ARG %r14, o_eq, .L_1
  CMP_ARG %r14, o_ne, .L_1
  CMP_ARG %r14, o_lt, .L_1
  CMP_ARG %r14, o_lte, .L_1
  CMP_ARG %r14, o_gt, .L_1
  CMP_ARG %r14, o_gte, .L_1
  CMP_ARG %r14, o_res_eq, .L_1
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
k_s64_min:      .asciz "signed64-min"
k_s64_max:      .asciz "signed64-max"
k_op_cnt:       .asciz "op-count"
k_is_op:        .asciz "is-control-op"
k_is_type:      .asciz "is-domain-type"

t_int:          .asciz "int"
t_bool:         .asciz "bool"

o_literal:      .asciz "literal"
o_var:          .asciz "var"
o_add:          .asciz "add"
o_sub:          .asciz "sub"
o_mul:          .asciz "mul"
o_neg:          .asciz "neg"
o_if:           .asciz "if"
o_and:          .asciz "and"
o_or:           .asciz "or"
o_not:          .asciz "not"
o_eq:           .asciz "eq"
o_ne:           .asciz "ne"
o_lt:           .asciz "lt"
o_lte:          .asciz "lte"
o_gt:           .asciz "gt"
o_gte:          .asciz "gte"
o_res_eq:       .asciz "residue_eq"

v_s64_min:      .asciz "-9223372036854775808\n"
v_s64_max:      .asciz "9223372036854775807\n"
v_op_cnt:       .asciz "17\n"
v_0:            .asciz "0\n"
v_1:            .asciz "1\n"

e_usage:        .asciz "GS invalid arguments\n"
e_unknown:      .asciz "GS unknown command\n"
