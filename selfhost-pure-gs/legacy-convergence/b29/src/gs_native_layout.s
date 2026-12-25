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
  mov (%rsp), %r12
  lea 8(%rsp), %r13
  cmp $2, %r12
  jb .Lerr_usage

  mov 8(%r13), %r14

  CMP_ARG %r14, k_hash, .L_hash
  CMP_ARG %r14, k_min, .L_min
  CMP_ARG %r14, k_gap, .L_gap
  CMP_ARG %r14, k_req, .L_req
  CMP_ARG %r14, k_span, .L_span
  CMP_ARG %r14, k_skip, .L_skip
  jmp .Lerr_unknown

.L_hash:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_hash
  jmp .Lok

.L_min:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_min
  jmp .Lok

.L_gap:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_gap
  jmp .Lok

# grid_required(columns, minimum, gap) = columns * (minimum + gap) - gap
.L_req:
  cmp $5, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_pre
  mov %rax, %r14            # columns
  mov 24(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_pre
  mov %rax, %r15            # minimum
  mov 32(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_pre
  mov %rax, %rbx            # gap
  cmp $1, %r14
  jl .Lerr_pre
  cmp $1, %r15
  jl .Lerr_pre
  cmp $0, %rbx
  jl .Lerr_pre
  mov %r15, %rax
  add %rbx, %rax            # minimum + gap
  imul %r14, %rax           # columns * (minimum + gap)
  sub %rbx, %rax            # - gap
  mov %rax, %rdi
  call write_u64_nl
  jmp .Lok

# grid_span(requested, columns) = (requested <= columns) ? requested : columns
.L_span:
  cmp $4, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_pre
  mov %rax, %r14            # requested
  mov 24(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_pre
  mov %rax, %r15            # columns
  cmp $1, %r14
  jl .Lerr_pre
  cmp $1, %r15
  jl .Lerr_pre
  cmp %r15, %r14
  jle .Lsp_req
  mov %r15, %rdi
  jmp .Lsp_out
.Lsp_req:
  mov %r14, %rdi
.Lsp_out:
  call write_u64_nl
  jmp .Lok

# grid_skip(cursor, span, columns) = (cursor + span <= columns) ? 0 : (columns - cursor)
.L_skip:
  cmp $5, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_pre
  mov %rax, %r14            # cursor
  mov 24(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_pre
  mov %rax, %r15            # span
  mov 32(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_pre
  mov %rax, %rbx            # columns
  cmp $0, %r14
  jl .Lerr_pre
  cmp %rbx, %r14
  jge .Lerr_pre
  cmp $1, %r15
  jl .Lerr_pre
  cmp %rbx, %r15
  jg .Lerr_pre
  mov %r14, %rax
  add %r15, %rax
  cmp %rbx, %rax
  jle .Lsk_zero
  mov %rbx, %rdi
  sub %r14, %rdi
  call write_u64_nl
  jmp .Lok
.Lsk_zero:
  WRITE_LIT 1, v_zero
  jmp .Lok

.Lok:
  xor %rdi, %rdi
  call gs_sys_exit_group

.Lerr_pre:
  WRITE_LIT 2, e_pre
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
k_min:          .asciz "grid-minimum"
k_gap:          .asciz "grid-gap"
k_req:          .asciz "grid-required"
k_span:         .asciz "grid-span"
k_skip:         .asciz "grid-skip"

v_hash:         .asciz "6368746e90cea656674537524422148a7c73174912470e371a2dbef083d07f79\n"
v_min:          .asciz "220\n"
v_gap:          .asciz "16\n"
v_zero:         .asciz "0\n"

e_pre:          .asciz "GS precondition failed\n"
e_usage:        .asciz "GS invalid arguments\n"
e_unknown:      .asciz "GS unknown command\n"
