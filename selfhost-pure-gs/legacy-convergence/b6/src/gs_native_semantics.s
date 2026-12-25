.intel_syntax noprefix
.global _start

.section .rodata
s_usage:    .asciz "USAGE: gs_native_semantics <construct|signatures|reductions|lazy>\n"
s_cmd_con:  .asciz "construct"
s_cmd_sig:  .asciz "signatures"
s_cmd_red:  .asciz "reductions"
s_cmd_lazy: .asciz "lazy"

s_con:
    .ascii "prefix:0:0:0:1\n"
    .ascii "infix:1:0:0:1\n"
    .asciz "conditional:1:1:1:1,2,1\n"

s_sig:
    .ascii "call:0:0:0:0:0:\n"
    .ascii "map_ints:1:4:4:1:4:1,1\n"
    .ascii "iterate:2:1:1:-1:-1:-1,1\n"
    .asciz "fold:2:3:4:-1:-1:-1,1,1\n"

s_red:
    .ascii "sum:1:0:1:1\n"
    .ascii "count:1:0:2:2\n"
    .ascii "all:2:1:2:3\n"
    .ascii "any:2:0:2:4\n"
    .ascii "filter_ints:4:0:2:5\n"
    .asciz "find_index:1:-1:2:6\n"

s_lazy:
    .ascii "if:2:1\n"
    .ascii "and:0:1\n"
    .asciz "or:1:0\n"

.section .text

print_fd:
    push rbx
    push r12
    mov rbx, rdi
    mov r12, rsi
    mov rdi, rsi
    call gs_cstr_len
    mov rdx, rax
    mov rdi, rbx
    mov rsi, r12
    call gs_sys_write_all
    pop r12
    pop rbx
    ret

eq_cstr:
.eq_l:
    mov al, [rdi]
    mov cl, [rsi]
    cmp al, cl
    jne .eq_no
    test al, al
    jz .eq_yes
    inc rdi
    inc rsi
    jmp .eq_l
.eq_yes:
    mov eax, 1
    ret
.eq_no:
    xor eax, eax
    ret

_start:
    mov r12, [rsp]
    lea r13, [rsp + 8]
    cmp r12, 2
    jne .usage

    mov r14, [r13 + 8]

    mov rdi, r14
    lea rsi, [rip + s_cmd_con]
    call eq_cstr
    test eax, eax
    jz .chk_sig
    lea rsi, [rip + s_con]
    jmp .ok

.chk_sig:
    mov rdi, r14
    lea rsi, [rip + s_cmd_sig]
    call eq_cstr
    test eax, eax
    jz .chk_red
    lea rsi, [rip + s_sig]
    jmp .ok

.chk_red:
    mov rdi, r14
    lea rsi, [rip + s_cmd_red]
    call eq_cstr
    test eax, eax
    jz .chk_lazy
    lea rsi, [rip + s_red]
    jmp .ok

.chk_lazy:
    mov rdi, r14
    lea rsi, [rip + s_cmd_lazy]
    call eq_cstr
    test eax, eax
    jz .usage
    lea rsi, [rip + s_lazy]

.ok:
    mov edi, 1
    call print_fd
    xor edi, edi
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
