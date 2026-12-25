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

_start:
  mov (%rsp), %r12
  lea 8(%rsp), %r13
  cmp $2, %r12
  jl .Lerr_usage

  mov 8(%r13), %r14
  CMP_ARG %r14, k_srv, .L_srv
  CMP_ARG %r14, k_mode, .L_mode
  CMP_ARG %r14, k_ctx_pfx, .L_ctx_pfx
  CMP_ARG %r14, k_unk_ctx, .L_unk_ctx
  CMP_ARG %r14, k_vocab, .L_vocab
  CMP_ARG %r14, k_req_tok, .L_req_tok
  CMP_ARG %r14, k_ready, .L_ready
  CMP_ARG %r14, k_is_exec, .L_is_exec
  jmp .Lerr_unknown

.L_srv:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_srv
  jmp .Lok

.L_mode:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_mode
  jmp .Lok

.L_ctx_pfx:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_ctx_pfx
  jmp .Lok

.L_unk_ctx:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_unk_ctx
  jmp .Lok

.L_vocab:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_vocab
  jmp .Lok

.L_req_tok:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_req_tok
  jmp .Lok

.L_ready:
  cmp $2, %r12
  jne .Lerr_usage
  WRITE_LIT 1, v_ready
  jmp .Lok

.L_is_exec:
  cmp $3, %r12
  jne .Lerr_usage
  mov 16(%r13), %r15
  CMP_ARG %r15, m_prep, .L_true
  CMP_ARG %r15, m_host, .L_true
  CMP_ARG %r15, m_res, .L_true
  CMP_ARG %r15, m_dyn, .L_true
  WRITE_LIT 1, v_false
  jmp .Lok

.L_true:
  WRITE_LIT 1, v_true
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
k_srv:          .asciz "server-name"
k_mode:         .asciz "mode"
k_ctx_pfx:      .asciz "context-prefix"
k_unk_ctx:      .asciz "unknown-context-prefix"
k_vocab:        .asciz "vocab-mismatch-error"
k_req_tok:      .asciz "requires-tokenizer-error"
k_ready:        .asciz "shared-gguf-ready-prefix"
k_is_exec:      .asciz "is-execution-mode"

m_prep:         .asciz "prepared"
m_host:         .asciz "prepared-host"
m_res:          .asciz "prepared-resident"
m_dyn:          .asciz "dynamic"

v_srv:          .asciz "gs-code-native-language-model\n"
v_mode:         .asciz "language\n"
v_ctx_pfx:      .asciz "language-context:\n"
v_unk_ctx:      .asciz "GS language model: unknown context \n"
v_vocab:        .asciz "GS tokenizer/model vocabulary mismatch\n"
v_req_tok:      .asciz "GS language model requires --tokenizer\n"
v_ready:        .asciz "GS Code shared GGUF ready: \n"
v_true:         .asciz "1\n"
v_false:        .asciz "0\n"

e_usage:        .asciz "GS language model: invalid arguments\n"
e_unknown:      .asciz "GS language model: unknown command\n"
