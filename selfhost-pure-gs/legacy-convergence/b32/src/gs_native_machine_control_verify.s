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
  CMP_ARG %r14, k_rex_valid, .L_rex_valid
  CMP_ARG %r14, k_modrm_reg, .L_modrm_reg
  CMP_ARG %r14, k_modrm_rm, .L_modrm_rm
  CMP_ARG %r14, k_modrm_mod, .L_modrm_mod
  CMP_ARG %r14, k_is_cmp, .L_is_cmp
  jmp .Lerr_unknown

.L_err_pfx:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_err_pfx
  jmp .Lok

# 0x48 <= rex <= 0x4f && !(rex & 2)
.L_rex_valid:
  cmp $3, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  cmp $0x48, %rax
  jl .L_0
  cmp $0x4f, %rax
  jg .L_0
  test $2, %rax
  jnz .L_0
  jmp .L_1

# ((m >> 3) & 7) + ((rex & 4) ? 8 : 0)
.L_modrm_reg:
  cmp $4, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  mov %rax, %r14            # m
  mov 24(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  shr $3, %r14
  and $7, %r14
  test $4, %rax
  jz .Lmr_out
  add $8, %r14
.Lmr_out:
  mov %r14, %rdi
  call write_u64_nl
  jmp .Lok

# (m & 7) + ((rex & 1) ? 8 : 0)
.L_modrm_rm:
  cmp $4, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  mov %rax, %r14            # m
  mov 24(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  and $7, %r14
  test $1, %rax
  jz .Lrm_out
  add $8, %r14
.Lrm_out:
  mov %r14, %rdi
  call write_u64_nl
  jmp .Lok

# (m >> 6) & 3
.L_modrm_mod:
  cmp $3, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  shr $6, %rax
  and $3, %rax
  mov %rax, %rdi
  call write_u64_nl
  jmp .Lok

# op in {0x83 (131), 0x81 (129), 0x39 (57)}
.L_is_cmp:
  cmp $3, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  cmp $0x83, %rax
  je .L_1
  cmp $0x81, %rax
  je .L_1
  cmp $0x39, %rax
  je .L_1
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
k_err_pfx:      .asciz "error-prefix"
k_rex_valid:    .asciz "x86-rex-valid"
k_modrm_reg:    .asciz "x86-modrm-reg"
k_modrm_rm:     .asciz "x86-modrm-rm"
k_modrm_mod:    .asciz "x86-modrm-mod"
k_is_cmp:       .asciz "is-cmp-op"

v_err_pfx:      .asciz "Invalid GS machine control: \n"
v_0:            .asciz "0\n"
v_1:            .asciz "1\n"

e_usage:        .asciz "Invalid GS machine control: invalid arguments\n"
e_unknown:      .asciz "Invalid GS machine control: unknown command\n"
