.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_semantics.s
# Zero-libc x86-64 port of nativeReductionSeed & nativeReductionBody dispatch from src/native-semantics.mjs

write_cstr:
    push %rbx; push %r12
    mov %edi, %ebx; mov %rsi, %r12
    mov %r12, %rdi; call gs_cstr_len
    mov %ebx, %edi; mov %r12, %rsi; mov %rax, %rdx
    call gs_sys_write_all
    pop %r12; pop %rbx; ret

exit_ok: xor %edi, %edi; mov $60, %eax; syscall
exit_fail: mov $1, %edi; mov $60, %eax; syscall

_start:
    mov (%rsp), %r13; lea 8(%rsp), %r14
    cmp $2, %r13; jl .cmd_info
    mov 8(%r14), %r15
    mov %r15, %rdi; lea s_info(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_help(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_seed(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_seed
    mov %r15, %rdi; lea s_comb(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_comb
    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info: mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok

.cmd_seed:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %r12
    mov %r12, %rdi; lea s_1(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .st_int
    mov %r12, %rdi; lea s_2(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .st_bool
    mov $1, %edi; lea s_ints(%rip), %rsi; call write_cstr; jmp exit_ok
.st_int:  mov $1, %edi; lea s_int(%rip), %rsi; call write_cstr; jmp exit_ok
.st_bool: mov $1, %edi; lea s_bool(%rip), %rsi; call write_cstr; jmp exit_ok

.cmd_comb:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %r12
    mov %r12, %rdi; lea s_1(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cb_1
    mov %r12, %rdi; lea s_2(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cb_2
    mov %r12, %rdi; lea s_3(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cb_3
    mov %r12, %rdi; lea s_4(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cb_4
    mov %r12, %rdi; lea s_5(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cb_5
    mov $2, %edi; lea s_badcb(%rip), %rsi; call write_cstr; jmp exit_fail
.cb_1: mov $1, %edi; lea s_add(%rip), %rsi; call write_cstr; jmp exit_ok
.cb_2: mov $1, %edi; lea s_cif(%rip), %rsi; call write_cstr; jmp exit_ok
.cb_3: mov $1, %edi; lea s_and(%rip), %rsi; call write_cstr; jmp exit_ok
.cb_4: mov $1, %edi; lea s_or(%rip), %rsi; call write_cstr; jmp exit_ok
.cb_5: mov $1, %edi; lea s_flt(%rip), %rsi; call write_cstr; jmp exit_ok

.section .rodata
s_info:     .asciz "info"
s_help:     .asciz "--help"
s_seed:     .asciz "seed-type"
s_comb:     .asciz "combine-op"
s_1:        .asciz "1"
s_2:        .asciz "2"
s_3:        .asciz "3"
s_4:        .asciz "4"
s_5:        .asciz "5"
s_int:      .asciz "int\n"
s_bool:     .asciz "bool\n"
s_ints:     .asciz "ints\n"
s_add:      .asciz "add\n"
s_cif:      .asciz "count_if\n"
s_and:      .asciz "and\n"
s_or:       .asciz "or\n"
s_flt:      .asciz "filter_concat\n"
s_info_out: .asciz "gs_native_semantics cmds=info,seed-type,combine-op\n"
s_unknown:  .asciz "error: unknown command\n"
s_badcb:    .asciz "error: unknown combine op\n"
