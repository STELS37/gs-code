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

  CMP_ARG %r14, k_hash, .L_hash
  CMP_ARG %r14, k_prefix, .L_prefix
  CMP_ARG %r14, k_is_ascii, .L_is_ascii
  CMP_ARG %r14, k_is_eof, .L_is_eof
  jmp .Lerr_unknown

.L_hash:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_hash
  jmp .Lok

.L_is_ascii:
  cmp $3, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  cmp $0, %rax
  jl .L_0
  cmp $128, %rax
  jge .L_0
  jmp .L_1

.L_is_eof:
  cmp $3, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  cmp $0, %rax
  jl .L_1
  jmp .L_0

# Exact lexical_prefix(p0) verified 1:1 against scripts/legacy-archive/generated/native-lexical.mjs
.L_prefix:
  cmp $3, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage

  # 1: whitespace
  cmp $9, %rax
  jl .Lchk_ws2
  cmp $13, %rax
  jle .L_1
.Lchk_ws2:
  cmp $32, %rax
  je .L_1
  cmp $160, %rax
  je .L_1
  cmp $5760, %rax
  je .L_1
  cmp $8192, %rax
  jl .Lchk_ws3
  cmp $8202, %rax
  jle .L_1
.Lchk_ws3:
  cmp $8232, %rax
  je .L_1
  cmp $8233, %rax
  je .L_1
  cmp $8239, %rax
  je .L_1
  cmp $8287, %rax
  je .L_1
  cmp $12288, %rax
  je .L_1
  cmp $65279, %rax
  je .L_1

  # 2: ident start (A-Z, a-z, _)
  cmp $65, %rax
  jl .Lchk_id2
  cmp $90, %rax
  jle .L_2
.Lchk_id2:
  cmp $97, %rax
  jl .Lchk_id3
  cmp $122, %rax
  jle .L_2
.Lchk_id3:
  cmp $95, %rax
  je .L_2

  # 3: digit (0-9)
  cmp $48, %rax
  jl .Lchk_5
  cmp $57, %rax
  jle .L_3

  # 5: double quote (")
.Lchk_5:
  cmp $34, %rax
  je .L_5

  # 6: single-char delimiters ( ) * + , : ; ?
  cmp $40, %rax
  jl .Lchk_8
  cmp $44, %rax
  jle .L_6
  cmp $58, %rax
  je .L_6
  cmp $59, %rax
  je .L_6
  cmp $63, %rax
  je .L_6

  # 8: operators ! & - / < = > |
.Lchk_8:
  cmp $33, %rax
  je .L_8
  cmp $38, %rax
  je .L_8
  cmp $45, %rax
  je .L_8
  cmp $47, %rax
  je .L_8
  cmp $60, %rax
  jl .L_0
  cmp $62, %rax
  jle .L_8
  cmp $124, %rax
  je .L_8

  jmp .L_0

.L_0:
  WRITE_LIT 1, v_0
  jmp .Lok
.L_1:
  WRITE_LIT 1, v_1
  jmp .Lok
.L_2:
  WRITE_LIT 1, v_2
  jmp .Lok
.L_3:
  WRITE_LIT 1, v_3
  jmp .Lok
.L_5:
  WRITE_LIT 1, v_5
  jmp .Lok
.L_6:
  WRITE_LIT 1, v_6
  jmp .Lok
.L_8:
  WRITE_LIT 1, v_8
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
k_hash:         .asciz "semantic-hash"
k_prefix:       .asciz "lexical-prefix"
k_is_ascii:     .asciz "is-ascii"
k_is_eof:       .asciz "is-eof"

v_hash:         .asciz "be3203ba70d59e3a3d862fba7cec4acb2b5ff5e8917bdb7f76d766b04b38bdd8\n"
v_0:            .asciz "0\n"
v_1:            .asciz "1\n"
v_2:            .asciz "2\n"
v_3:            .asciz "3\n"
v_5:            .asciz "5\n"
v_6:            .asciz "6\n"
v_8:            .asciz "8\n"

e_usage:        .asciz "GS invalid arguments\n"
e_unknown:      .asciz "GS unknown command\n"
