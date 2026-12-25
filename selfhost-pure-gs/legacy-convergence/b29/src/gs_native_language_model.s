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

# parse signed i64 from %rdi -> %rax (value), %rdx (1=ok, 0=err)
parse_i64:
  xor %rax, %rax
  xor %r8, %r8          # neg flag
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

# write u64 in %rdi followed by '\n' to stdout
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
  mov (%rsp), %r12          # argc
  lea 8(%rsp), %r13         # argv
  cmp $2, %r12
  jb .Lerr_usage

  mov 8(%r13), %r14         # cmd

  CMP_ARG %r14, k_schema, .L_schema
  CMP_ARG %r14, k_err_pfx, .L_err_pfx
  CMP_ARG %r14, k_cap_bytes, .L_cap_bytes
  CMP_ARG %r14, k_max_entries, .L_max_entries
  CMP_ARG %r14, k_max_new, .L_max_new
  CMP_ARG %r14, k_bos, .L_bos
  CMP_ARG %r14, k_eos, .L_eos
  CMP_ARG %r14, k_max_vocab, .L_max_vocab
  CMP_ARG %r14, k_is_pos, .L_is_pos
  CMP_ARG %r14, k_greedy, .L_greedy
  jmp .Lerr_unknown

.L_schema:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_schema
  jmp .Lok

.L_err_pfx:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_err_pfx
  jmp .Lok

.L_cap_bytes:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_cap_bytes
  jmp .Lok

.L_max_entries:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_max_entries
  jmp .Lok

.L_max_new:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_max_new
  jmp .Lok

.L_bos:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_bos
  jmp .Lok

.L_eos:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_eos
  jmp .Lok

.L_max_vocab:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_max_vocab
  jmp .Lok

.L_is_pos:
  cmp $3, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .L_false
  cmp $0, %rax
  jle .L_false
  WRITE_LIT 1, v_true
  jmp .Lok

.L_greedy:
  cmp $3, %r12
  jb .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  mov %rax, %r15            # best_val
  xor %rbx, %rbx            # best_idx = 0
  mov $3, %r14              # argv idx
.Lg_loop:
  cmp %r12, %r14
  jge .Lg_done
  mov (%r13,%r14,8), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  cmp %r15, %rax
  jle .Lg_next
  mov %rax, %r15
  mov %r14, %rbx
  sub $2, %rbx
.Lg_next:
  inc %r14
  jmp .Lg_loop
.Lg_done:
  mov %rbx, %rdi
  call write_u64_nl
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
k_schema:       .asciz "schema"
k_err_pfx:      .asciz "error-prefix"
k_cap_bytes:    .asciz "default-capacity-bytes"
k_max_entries:  .asciz "default-max-entries"
k_max_new:      .asciz "default-max-new-tokens"
k_bos:          .asciz "default-bos-token"
k_eos:          .asciz "default-eos-token"
k_max_vocab:    .asciz "max-vocab-size"
k_is_pos:       .asciz "is-positive"
k_greedy:       .asciz "greedy"

v_schema:       .asciz "gs-code/native-language-model-v1\n"
v_err_pfx:      .asciz "GS language model: \n"
v_cap_bytes:    .asciz "67108864\n"
v_max_entries:  .asciz "32\n"
v_max_new:      .asciz "32\n"
v_bos:          .asciz "1\n"
v_eos:          .asciz "2\n"
v_max_vocab:    .asciz "16777216\n"
v_true:         .asciz "1\n"
v_false:        .asciz "0\n"

e_usage:        .asciz "GS language model: invalid arguments\n"
e_unknown:      .asciz "GS language model: unknown command\n"
