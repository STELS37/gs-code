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

  CMP_ARG %r14, k_err_pfx, .L_err_pfx
  CMP_ARG %r14, k_res_bytes, .L_res_bytes
  CMP_ARG %r14, k_exit_bytes, .L_exit_bytes
  CMP_ARG %r14, k_chk_layout, .L_chk_layout
  CMP_ARG %r14, k_chk_fit, .L_chk_fit
  jmp .Lerr_unknown

.L_err_pfx:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_err_pfx
  jmp .Lok

.L_res_bytes:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_res_bytes
  jmp .Lok

.L_exit_bytes:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_exit_bytes
  jmp .Lok

# check-kernel-layout vectorBytes imgLen offset bytes
.L_chk_layout:
  cmp $6, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .L_0
  mov %rax, %r14            # vectorBytes
  mov 24(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .L_0
  mov %rax, %r15            # imgLen
  mov 32(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .L_0
  mov %rax, %rbx            # offset
  mov 40(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .L_0                   # %rax = bytes

  cmp %r14, %rbx
  jl .L_0
  test $1, %rbx
  jnz .L_0
  cmp $0, %rax
  jle .L_0
  test $1, %rax
  jnz .L_0
  add %rbx, %rax
  cmp %r15, %rax
  jg .L_0
  jmp .L_1

# check-result-fit resultBase invCount testExit stackBase
.L_chk_fit:
  cmp $6, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .L_0
  mov %rax, %r14            # resultBase
  mov 24(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .L_0
  mov %rax, %r15            # invCount
  cmp $0, %r15
  jle .L_0
  mov 32(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .L_0
  mov %rax, %rbx            # testExit
  mov 40(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .L_0                   # %rax = stackBase

  shl $2, %r15              # invCount * 4
  add %r15, %r14
  test %rbx, %rbx
  jz .Lcf_cmp
  add $8, %r14
.Lcf_cmp:
  cmp %rax, %r14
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
k_err_pfx:      .asciz "error-prefix"
k_res_bytes:    .asciz "result-entry-bytes"
k_exit_bytes:   .asciz "test-exit-bytes"
k_chk_layout:   .asciz "check-kernel-layout"
k_chk_fit:      .asciz "check-result-fit"

v_err_pfx:      .asciz "Invalid GS firmware: \n"
v_res_bytes:    .asciz "4\n"
v_exit_bytes:   .asciz "8\n"
v_0:            .asciz "0\n"
v_1:            .asciz "1\n"

e_usage:        .asciz "Invalid GS firmware: invalid arguments\n"
e_unknown:      .asciz "Invalid GS firmware: unknown command\n"
