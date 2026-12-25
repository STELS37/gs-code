.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_python_codegen.s
# Zero-libc x86-64 port of scalar type & text-helper mappings from src/native-python-codegen.mjs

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
    mov %r15, %rdi; lea s_sc(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_sc
    mov %r15, %rdi; lea s_pt(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_pt
    mov %r15, %rdi; lea s_th(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_th
    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info: mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok

# is-scalar <type> -> 1 for int/bool/text, else 0
.cmd_sc:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %r12
    mov %r12, %rdi; lea s_int(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .sc_1
    mov %r12, %rdi; lea s_bool(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .sc_1
    mov %r12, %rdi; lea s_text(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .sc_1
    mov $1, %edi; lea s_0(%rip), %rsi; call write_cstr; jmp exit_ok
.sc_1: mov $1, %edi; lea s_1(%rip), %rsi; call write_cstr; jmp exit_ok

# py-type <int|bool|text> -> int|bool|str
.cmd_pt:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %r12
    mov %r12, %rdi; lea s_text(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .pt_str
    mov %r12, %rdi; lea s_int(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .pt_int
    mov %r12, %rdi; lea s_bool(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .pt_bool
    mov $1, %edi; mov %r12, %rsi; call write_cstr
    mov $1, %edi; lea s_nl(%rip), %rsi; mov $1, %rdx; call gs_sys_write_all
    jmp exit_ok
.pt_str:  mov $1, %edi; lea s_str_o(%rip), %rsi; call write_cstr; jmp exit_ok
.pt_int:  mov $1, %edi; lea s_int_o(%rip), %rsi; call write_cstr; jmp exit_ok
.pt_bool: mov $1, %edi; lea s_bool_o(%rip), %rsi; call write_cstr; jmp exit_ok

# text-helper <text_len|text_at|text_slice|text_concat>
.cmd_th:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %r12
    mov %r12, %rdi; lea s_tlen(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .th_len
    mov %r12, %rdi; lea s_tat(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .th_at
    mov %r12, %rdi; lea s_tsl(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .th_sl
    mov %r12, %rdi; lea s_tcc(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .th_cc
    jmp exit_fail
.th_len: mov $1, %edi; lea s_olen(%rip), %rsi; call write_cstr; jmp exit_ok
.th_at:  mov $1, %edi; lea s_oat(%rip), %rsi; call write_cstr; jmp exit_ok
.th_sl:  mov $1, %edi; lea s_osl(%rip), %rsi; call write_cstr; jmp exit_ok
.th_cc:  mov $1, %edi; lea s_occ(%rip), %rsi; call write_cstr; jmp exit_ok

.section .rodata
s_info:     .asciz "info"
s_help:     .asciz "--help"
s_sc:       .asciz "is-scalar"
s_pt:       .asciz "py-type"
s_th:       .asciz "text-helper"
s_int:      .asciz "int"
s_bool:     .asciz "bool"
s_text:     .asciz "text"
s_tlen:     .asciz "text_len"
s_tat:      .asciz "text_at"
s_tsl:      .asciz "text_slice"
s_tcc:      .asciz "text_concat"
s_0:        .asciz "0\n"
s_1:        .asciz "1\n"
s_nl:       .asciz "\n"
s_str_o:    .asciz "str\n"
s_int_o:    .asciz "int\n"
s_bool_o:   .asciz "bool\n"
s_olen:     .asciz "_gs_text_len\n"
s_oat:      .asciz "_gs_text_at\n"
s_osl:      .asciz "_gs_text_slice\n"
s_occ:      .asciz "_gs_text_concat\n"
s_info_out: .asciz "gs_native_python_codegen cmds=info,is-scalar,py-type,text-helper\n"
s_unknown:  .asciz "error: unknown command\n"
