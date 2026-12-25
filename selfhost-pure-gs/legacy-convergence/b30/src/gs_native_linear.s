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

# exact floor(a, b) with b > 0; returns quotient in %rax
floor_div_i64:
  mov %rdi, %rax
  cqo
  idiv %rsi
  cmp $0, %rdi
  jge .Lfd_done
  test %rdx, %rdx
  jz .Lfd_done
  dec %rax
.Lfd_done:
  ret

_start:
  mov (%rsp), %r12
  lea 8(%rsp), %r13
  cmp $2, %r12
  jb .Lerr_usage

  mov 8(%r13), %r14

  CMP_ARG %r14, k_hash, .L_hash
  CMP_ARG %r14, k_timeout, .L_timeout
  CMP_ARG %r14, k_max_work, .L_max_work
  CMP_ARG %r14, k_abs, .L_abs
  CMP_ARG %r14, k_comb, .L_comb
  CMP_ARG %r14, k_choose, .L_choose
  CMP_ARG %r14, k_gcd, .L_gcd
  CMP_ARG %r14, k_floor, .L_floor
  CMP_ARG %r14, k_ceil, .L_ceil
  jmp .Lerr_unknown

.L_hash:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_hash
  jmp .Lok

.L_timeout:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_timeout
  jmp .Lok

.L_max_work:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_max_work
  jmp .Lok

.L_abs:
  cmp $3, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  cmp $0, %rax
  jge .Labs_out
  neg %rax
.Labs_out:
  mov %rax, %rdi
  call write_i64_nl
  jmp .Lok

.L_comb:
  cmp $6, %r12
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
  mov %rax, %r15
  mov 32(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  mov %rax, %rbx
  mov 40(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  imul %rbx, %r14           # p0 * p2
  imul %rax, %r15           # p1 * p3
  add %r15, %r14
  mov %r14, %rdi
  call write_i64_nl
  jmp .Lok

.L_choose:
  cmp $6, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  mov %rax, %r14            # has_lo
  mov 24(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  mov %rax, %r15            # lo
  mov 32(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  mov %rax, %rbx            # has_hi
  mov 40(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  # (has_lo && lo > 0) ? lo : ((has_hi && hi < 0) ? hi : 0)
  test %r14, %r14
  jz .Lch_hi
  cmp $0, %r15
  jle .Lch_hi
  mov %r15, %rdi
  call write_i64_nl
  jmp .Lok
.Lch_hi:
  test %rbx, %rbx
  jz .Lch_zero
  cmp $0, %rax
  jge .Lch_zero
  mov %rax, %rdi
  call write_i64_nl
  jmp .Lok
.Lch_zero:
  WRITE_LIT 1, v_zero
  jmp .Lok

.L_gcd:
  cmp $4, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  cmp $0, %rax
  jge .Lgcd_a
  neg %rax
.Lgcd_a:
  mov %rax, %r14
  mov 24(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  cmp $0, %rax
  jge .Lgcd_b
  neg %rax
.Lgcd_b:
  mov %rax, %r15
.Lgcd_loop:
  test %r15, %r15
  jz .Lgcd_done
  mov %r14, %rax
  xor %rdx, %rdx
  div %r15
  mov %r15, %r14
  mov %rdx, %r15
  jmp .Lgcd_loop
.Lgcd_done:
  mov %r14, %rdi
  call write_i64_nl
  jmp .Lok

.L_floor:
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
  cmp $0, %rax
  jle .Lerr_div
  mov %r14, %rdi
  mov %rax, %rsi
  call floor_div_i64
  mov %rax, %rdi
  call write_i64_nl
  jmp .Lok

.L_ceil:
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
  cmp $0, %rax
  jle .Lerr_div
  neg %r14
  mov %r14, %rdi
  mov %rax, %rsi
  call floor_div_i64
  neg %rax
  mov %rax, %rdi
  call write_i64_nl
  jmp .Lok

.Lok:
  xor %rdi, %rdi
  call gs_sys_exit_group

.Lerr_div:
  WRITE_LIT 2, e_div
  mov $1, %rdi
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
k_timeout:      .asciz "default-timeout-ms"
k_max_work:     .asciz "default-max-work"
k_abs:          .asciz "integer-abs"
k_comb:         .asciz "linear-combination"
k_choose:       .asciz "choose-interval-value"
k_gcd:          .asciz "gcd"
k_floor:        .asciz "floor-div"
k_ceil:         .asciz "ceil-div"

v_hash:         .asciz "0a5f2900f39b6eae2b7d005a854e73d04c1d5de1af2bf74fd4d366e6bbad1315\n"
v_timeout:      .asciz "2000\n"
v_max_work:     .asciz "250000\n"
v_zero:         .asciz "0\n"

e_div:          .asciz "Expected positive divisor\n"
e_usage:        .asciz "GS invalid arguments\n"
e_unknown:      .asciz "GS unknown command\n"
