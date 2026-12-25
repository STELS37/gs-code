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

_start:
  mov (%rsp), %r12
  lea 8(%rsp), %r13
  cmp $2, %r12
  jb .Lerr_usage

  mov 8(%r13), %r14

  CMP_ARG %r14, k_err_pfx, .L_err_pfx
  CMP_ARG %r14, k_rex, .L_rex
  CMP_ARG %r14, k_rv_hi, .L_rv_hi
  CMP_ARG %r14, k_rv_lo, .L_rv_lo
  CMP_ARG %r14, k_rv_addi, .L_rv_addi
  CMP_ARG %r14, k_rv_lui, .L_rv_lui
  jmp .Lerr_unknown

.L_err_pfx:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_err_pfx
  jmp .Lok

# rex(r, b) = 0x48 | (r >= 8 ? 4 : 0) | (b >= 8 ? 1 : 0)
.L_rex:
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
  mov $0x48, %rdi
  cmp $8, %r14
  jl .Lrex_b
  or $4, %rdi
.Lrex_b:
  cmp $8, %rax
  jl .Lrex_out
  or $1, %rdi
.Lrex_out:
  call write_u64_nl
  jmp .Lok

# riscv-hi(val) = (int32(val) + 2048) >> 12
.L_rv_hi:
  cmp $3, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  movslq %eax, %rax
  add $2048, %rax
  sar $12, %rax
  mov %rax, %rdi
  call write_i64_nl
  jmp .Lok

# riscv-lo(val) = int32(val) - (hi << 12)
.L_rv_lo:
  cmp $3, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  movslq %eax, %rax
  mov %rax, %rcx
  add $2048, %rcx
  sar $12, %rcx
  shl $12, %rcx
  sub %rcx, %rax
  mov %rax, %rdi
  call write_i64_nl
  jmp .Lok

# riscv-addi-insn dst src imm
.L_rv_addi:
  cmp $5, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  mov %rax, %r14            # dst
  mov 24(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  mov %rax, %r15            # src
  mov 32(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  and $4095, %eax
  shl $20, %eax
  and $31, %r15d
  shl $15, %r15d
  or %r15d, %eax
  and $31, %r14d
  shl $7, %r14d
  or %r14d, %eax
  or $0x13, %eax
  mov %eax, %edi            # zero-extend 32-bit unsigned
  call write_u64_nl
  jmp .Lok

# riscv-lui-insn dst hi
.L_rv_lui:
  cmp $4, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  mov %rax, %r14            # dst
  mov 24(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  and $0xfffff, %eax
  shl $12, %eax
  and $31, %r14d
  shl $7, %r14d
  or %r14d, %eax
  or $0x37, %eax
  mov %eax, %edi            # zero-extend 32-bit unsigned
  call write_u64_nl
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
k_rex:          .asciz "x64-rex"
k_rv_hi:        .asciz "riscv-hi"
k_rv_lo:        .asciz "riscv-lo"
k_rv_addi:      .asciz "riscv-addi-insn"
k_rv_lui:       .asciz "riscv-lui-insn"

v_err_pfx:      .asciz "Machine control encoding: \n"

e_usage:        .asciz "Machine control encoding: invalid arguments\n"
e_unknown:      .asciz "Machine control encoding: unknown command\n"
