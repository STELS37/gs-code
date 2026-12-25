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
  CMP_ARG %r14, k_hdr_bytes, .L_hdr_bytes
  CMP_ARG %r14, k_page_tok, .L_page_tok
  CMP_ARG %r14, k_max_vocab, .L_max_vocab
  CMP_ARG %r14, k_is_tied, .L_is_tied
  CMP_ARG %r14, k_exp_bytes, .L_exp_bytes
  jmp .Lerr_unknown

.L_err_pfx:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_err_pfx
  jmp .Lok

.L_hdr_bytes:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_hdr_bytes
  jmp .Lok

.L_page_tok:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_page_tok
  jmp .Lok

.L_max_vocab:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_max_vocab
  jmp .Lok

.L_is_tied:
  cmp $3, %r12
  jne .Lerr_usage
  mov 16(%r13), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Lerr_usage
  cmp $0, %rax
  jg .L_1
  jmp .L_0

# expected-bytes h i L Q K signedV T
# count = W*H + L*(2*H + 2*H*H + 2*H*F + 3*H*I) + H + T*d + (tied ? 0 : W*H)
# bytes = 28 + 4 * count
.L_exp_bytes:
  cmp $9, %r12
  jne .Lerr_usage
  sub $64, %rsp
  # Parse 7 args into stack slots [0..48]
  mov $0, %r14
.Leb_parse:
  cmp $7, %r14
  jge .Leb_calc
  mov 16(%r13,%r14,8), %rdi
  call parse_i64
  test %rdx, %rdx
  jz .Leb_fail
  mov %rax, (%rsp,%r14,8)
  inc %r14
  jmp .Leb_parse

.Leb_calc:
  mov 0(%rsp), %r8          # h
  mov 8(%rsp), %r9          # i
  mov 16(%rsp), %r10        # L
  mov 24(%rsp), %r11        # Q
  mov 32(%rsp), %rcx        # K
  mov 40(%rsp), %rbx        # signedV
  mov 48(%rsp), %r15        # T

  # Check h, i, L, Q, K, T > 0
  cmp $0, %r8
  jle .Leb_fail
  cmp $0, %r9
  jle .Leb_fail
  cmp $0, %r10
  jle .Leb_fail
  cmp $0, %r11
  jle .Leb_fail
  cmp $0, %rcx
  jle .Leb_fail
  cmp $0, %r15
  jle .Leb_fail

  # W = abs(signedV), tied = (signedV > 0)
  xor %rsi, %rsi            # tied = 0
  cmp $0, %rbx
  je .Leb_fail
  jg .Leb_tied
  neg %rbx
  jmp .Leb_chk_v
.Leb_tied:
  mov $1, %rsi
.Leb_chk_v:
  cmp $16777216, %rbx
  jg .Leb_fail

  # Check Q % K == 0
  mov %r11, %rax
  xor %rdx, %rdx
  div %rcx
  test %rdx, %rdx
  jnz .Leb_fail

  # d = h / Q, check h % Q == 0, d > 0, d % 2 == 0
  mov %r8, %rax
  xor %rdx, %rdx
  div %r11
  test %rdx, %rdx
  jnz .Leb_fail
  cmp $0, %rax
  jle .Leb_fail
  test $1, %rax
  jnz .Leb_fail
  mov %rax, 56(%rsp)        # d

  # F = K * d
  imul %rcx, %rax           # rax = F
  mov %rax, %rdi            # rdi = F

  # per_layer = 2*H + 2*H*H + 2*H*F + 3*H*I
  mov %r8, %rax
  add %r8, %rax             # 2*H
  mov %r8, %r14
  imul %r8, %r14            # H*H
  add %r14, %rax
  add %r14, %rax            # + 2*H*H
  mov %r8, %r14
  imul %rdi, %r14           # H*F
  add %r14, %rax
  add %r14, %rax            # + 2*H*F
  mov %r8, %r14
  imul %r9, %r14            # H*I
  add %r14, %rax
  add %r14, %rax
  add %r14, %rax            # + 3*H*I

  imul %r10, %rax           # L * per_layer
  mov %rbx, %r14
  imul %r8, %r14            # W*H
  add %r14, %rax            # + W*H
  add %r8, %rax             # + H
  mov 56(%rsp), %r11        # d
  imul %r15, %r11           # T*d
  add %r11, %rax            # + T*d
  test %rsi, %rsi           # if !tied: + W*H
  jnz .Leb_done_cnt
  add %r14, %rax
.Leb_done_cnt:
  shl $2, %rax              # 4 * count
  add $28, %rax             # + 28
  add $64, %rsp
  mov %rax, %rdi
  call write_u64_nl
  jmp .Lok

.Leb_fail:
  add $64, %rsp
  jmp .Lerr_dims

.L_0:
  WRITE_LIT 1, v_0
  jmp .Lok
.L_1:
  WRITE_LIT 1, v_1
  jmp .Lok

.Lok:
  xor %rdi, %rdi
  call gs_sys_exit_group

.Lerr_dims:
  WRITE_LIT 2, e_dims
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
k_err_pfx:      .asciz "error-prefix"
k_hdr_bytes:    .asciz "header-bytes"
k_page_tok:     .asciz "default-page-tokens"
k_max_vocab:    .asciz "max-vocab-size"
k_is_tied:      .asciz "is-tied"
k_exp_bytes:    .asciz "expected-bytes"

v_err_pfx:      .asciz "GS llama2.c: \n"
v_hdr_bytes:    .asciz "28\n"
v_page_tok:     .asciz "64\n"
v_max_vocab:    .asciz "16777216\n"
v_0:            .asciz "0\n"
v_1:            .asciz "1\n"

e_dims:         .asciz "GS llama2.c: invalid legacy v0 dimensions\n"
e_usage:        .asciz "GS llama2.c: invalid arguments\n"
e_unknown:      .asciz "GS llama2.c: unknown command\n"
