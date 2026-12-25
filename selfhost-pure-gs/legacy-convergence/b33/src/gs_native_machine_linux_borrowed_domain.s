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

  CMP_ARG %r14, k_max_spans, .L_max_spans
  CMP_ARG %r14, k_nonneg, .L_nonneg
  CMP_ARG %r14, k_clamp, .L_clamp
  CMP_ARG %r14, k_len_op, .L_len_op
  CMP_ARG %r14, k_can_cat, .L_can_cat
  jmp .Lerr_unknown

.L_max_spans:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_max_spans
  jmp .Lok

.L_nonneg:
  cmp $3, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  cmp $0, %rax
  jge .Lnn_out
  xor %rax, %rax
.Lnn_out:
  mov %rax, %rdi
  call write_i64_nl
  jmp .Lok

.L_clamp:
  cmp $4, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  mov %rax, %r14            # x
  mov 24(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  cmp $0, %r14
  jge .Lcl_hi
  xor %r14, %r14
.Lcl_hi:
  cmp %rax, %r14
  jle .Lcl_out
  mov %rax, %r14
.Lcl_out:
  mov %r14, %rdi
  call write_i64_nl
  jmp .Lok

.L_len_op:
  cmp $3, %r12
  jne .Lerr_usage
  mov 16(%r13), %r14
  CMP_ARG %r14, t_ints, .L_ints_len
  CMP_ARG %r14, t_text, .L_text_len
  jmp .Lerr_usage
.L_ints_len:
  WRITE_LIT 1, v_ints_len
  jmp .Lok
.L_text_len:
  WRITE_LIT 1, v_text_len
  jmp .Lok

.L_can_cat:
  cmp $4, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .L_0
  mov %rax, %r14
  mov 24(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .L_0
  cmp $0, %r14
  jl .L_0
  cmp $0, %rax
  jl .L_0
  add %r14, %rax
  cmp $16, %rax
  jg .L_0
  jmp .L_1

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
k_max_spans:    .asciz "max-inline-spans"
k_nonneg:       .asciz "nonnegative"
k_clamp:        .asciz "clamp"
k_len_op:       .asciz "length-op"
k_can_cat:      .asciz "can-concat-spans"

t_ints:         .asciz "ints"
t_text:         .asciz "text"

v_max_spans:    .asciz "16\n"
v_ints_len:     .asciz "ints_len\n"
v_text_len:     .asciz "text_len\n"
v_0:            .asciz "0\n"
v_1:            .asciz "1\n"

e_usage:        .asciz "GS invalid arguments\n"
e_unknown:      .asciz "GS unknown command\n"
