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

# check prefix: %rdi = haystack, %rsi = needle
starts_with:
  xor %rcx, %rcx
.Lsw_loop:
  movzbl (%rsi,%rcx,1), %edx
  test %dl, %dl
  jz .Lsw_yes
  movzbl (%rdi,%rcx,1), %eax
  cmp %dl, %al
  jne .Lsw_no
  inc %rcx
  jmp .Lsw_loop
.Lsw_yes:
  mov $1, %rax
  ret
.Lsw_no:
  xor %rax, %rax
  ret

# parse signed i64 from %rdi -> %rax (value), %rdx (1=ok, 0=err)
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
  CMP_ARG %r14, k_hash_dom, .L_hash_dom
  CMP_ARG %r14, k_def_cap, .L_def_cap
  CMP_ARG %r14, k_is_cap, .L_is_cap
  CMP_ARG %r14, k_root_id, .L_root_id
  CMP_ARG %r14, k_root_len, .L_root_len
  CMP_ARG %r14, k_is_root, .L_is_root
  CMP_ARG %r14, k_is_gs, .L_is_gs
  jmp .Lerr_unknown

.L_err_pfx:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_err_pfx
  jmp .Lok

.L_hash_dom:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_hash_dom
  jmp .Lok

.L_def_cap:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_def_cap
  jmp .Lok

.L_is_cap:
  cmp $3, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .L_false
  cmp $0, %rax
  jl .L_false
  WRITE_LIT 1, v_true
  jmp .Lok

.L_root_id:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_zero
  jmp .Lok

.L_root_len:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_zero
  jmp .Lok

.L_is_root:
  cmp $3, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .L_false
  test %rax, %rax
  jnz .L_false
  WRITE_LIT 1, v_true
  jmp .Lok

.L_is_gs:
  cmp $3, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  lea p_gs_state(%rip), %rsi
  call starts_with
  test %rax, %rax
  jz .L_false
  WRITE_LIT 1, v_true
  jmp .Lok

.L_false:
  WRITE_LIT 1, v_false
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
k_hash_dom:     .asciz "hash-domain"
k_def_cap:      .asciz "default-transition-cap"
k_is_cap:       .asciz "is-valid-cap"
k_root_id:      .asciz "root-id"
k_root_len:     .asciz "root-length"
k_is_root:      .asciz "is-root-id"
k_is_gs:        .asciz "is-gs-error"

p_gs_state:     .asciz "GS language state graph: "

v_err_pfx:      .asciz "GS language state graph: \n"
v_hash_dom:     .asciz "GS language causal tokens v1\n"
v_def_cap:      .asciz "16777216\n"
v_zero:         .asciz "0\n"
v_true:         .asciz "1\n"
v_false:        .asciz "0\n"

e_usage:        .asciz "GS language state graph: invalid arguments\n"
e_unknown:      .asciz "GS language state graph: unknown command\n"
