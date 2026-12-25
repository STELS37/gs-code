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

# positive mod: (x % p + p) % p with p > 0
pos_mod_i64:
  mov %rdi, %rax
  cqo
  idiv %rsi
  cmp $0, %rdx
  jge .Lpm_done
  add %rsi, %rdx
.Lpm_done:
  mov %rdx, %rax
  ret

_start:
  mov (%rsp), %r12
  lea 8(%rsp), %r13
  cmp $2, %r12
  jb .Lerr_usage

  mov 8(%r13), %r14

  CMP_ARG %r14, k_err_pfx, .L_err_pfx
  CMP_ARG %r14, k_floor, .L_floor
  CMP_ARG %r14, k_ceil, .L_ceil
  CMP_ARG %r14, k_ref_lo, .L_ref_lo
  CMP_ARG %r14, k_ref_hi, .L_ref_hi
  jmp .Lerr_unknown

.L_err_pfx:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_err_pfx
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
  jle .Lerr_usage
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
  jle .Lerr_usage
  neg %r14
  mov %r14, %rdi
  mov %rax, %rsi
  call floor_div_i64
  neg %rax
  mov %rax, %rdi
  call write_i64_nl
  jmp .Lok

# refine-residue-lo lo p r -> lo + ((r - lo) mod p)
.L_ref_lo:
  cmp $5, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  mov %rax, %r14            # lo
  mov 24(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  cmp $0, %rax
  jle .Lerr_usage
  mov %rax, %r15            # p
  mov 32(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  sub %r14, %rax            # r - lo
  mov %rax, %rdi
  mov %r15, %rsi
  call pos_mod_i64
  add %r14, %rax
  mov %rax, %rdi
  call write_i64_nl
  jmp .Lok

# refine-residue-hi hi p r -> hi - ((hi - r) mod p)
.L_ref_hi:
  cmp $5, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  mov %rax, %r14            # hi
  mov 24(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  cmp $0, %rax
  jle .Lerr_usage
  mov %rax, %r15            # p
  mov 32(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  mov %r14, %rdi
  sub %rax, %rdi            # hi - r
  mov %r15, %rsi
  call pos_mod_i64
  sub %rax, %r14
  mov %r14, %rdi
  call write_i64_nl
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
k_floor:        .asciz "floor-div"
k_ceil:         .asciz "ceil-div"
k_ref_lo:       .asciz "refine-residue-lo"
k_ref_hi:       .asciz "refine-residue-hi"

v_err_pfx:      .asciz "Machine control: \n"

e_usage:        .asciz "Machine control: invalid arguments\n"
e_unknown:      .asciz "Machine control: unknown command\n"
