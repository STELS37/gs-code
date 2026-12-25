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

_start:
  mov (%rsp), %r12
  lea 8(%rsp), %r13
  cmp $2, %r12
  jb .Lerr_usage

  mov 8(%r13), %r14

  CMP_ARG %r14, k_schema, .L_schema
  CMP_ARG %r14, k_samples, .L_samples
  CMP_ARG %r14, k_repeats, .L_repeats
  CMP_ARG %r14, k_gain, .L_gain
  CMP_ARG %r14, k_corpus, .L_corpus
  CMP_ARG %r14, k_max_json, .L_max_json
  CMP_ARG %r14, k_valid_wi, .L_valid_wi
  jmp .Lerr_unknown

.L_schema:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_schema
  jmp .Lok

.L_samples:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_samples
  jmp .Lok

.L_repeats:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_repeats
  jmp .Lok

.L_gain:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_gain
  jmp .Lok

.L_corpus:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_corpus
  jmp .Lok

.L_max_json:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_max_json
  jmp .Lok

# (width==32 && (interp=="signed" || interp=="unsigned")) || (width==64 && interp=="signed")
.L_valid_wi:
  cmp $4, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .L_0
  mov %rax, %r15
  mov 24(%r13), %r14
  cmp $32, %r15
  je .Lw32
  cmp $64, %r15
  je .Lw64
  jmp .L_0
.Lw32:
  CMP_ARG %r14, s_signed, .L_1
  CMP_ARG %r14, s_unsigned, .L_1
  jmp .L_0
.Lw64:
  CMP_ARG %r14, s_signed, .L_1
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
k_samples:      .asciz "sample-count"
k_repeats:      .asciz "repeat-count"
k_gain:         .asciz "min-gain-bps"
k_corpus:       .asciz "corpus-count"
k_max_json:     .asciz "max-recipe-json-bytes"
k_valid_wi:     .asciz "is-valid-width-interp"

s_signed:       .asciz "signed"
s_unsigned:     .asciz "unsigned"

v_schema:       .asciz "gs-code/machine-timing-v1\n"
v_samples:      .asciz "256\n"
v_repeats:      .asciz "9\n"
v_gain:         .asciz "500\n"
v_corpus:       .asciz "2\n"
v_max_json:     .asciz "4096\n"
v_0:            .asciz "0\n"
v_1:            .asciz "1\n"

e_usage:        .asciz "GS invalid arguments\n"
e_unknown:      .asciz "GS unknown command\n"
