.intel_syntax noprefix
.global _start

.section .rodata
s_usage:      .asciz "USAGE: gs_agent_guide <topics|has <topic>>\n"
s_cmd_topics: .asciz "topics"
s_cmd_has:    .asciz "has"
s_yes:        .asciz "YES\n"
s_no:         .asciz "NO\n"

s_topics:
    .ascii "all\n"
    .ascii "start\n"
    .ascii "develop\n"
    .ascii "contribute\n"
    .ascii "native\n"
    .ascii "physical\n"
    .ascii "tensor\n"
    .ascii "language\n"
    .ascii "language-gguf\n"
    .ascii "state\n"
    .ascii "relations\n"
    .ascii "interop\n"
    .ascii "research\n"
    .asciz "selfhost\n"

t0:  .asciz "all"
t1:  .asciz "start"
t2:  .asciz "develop"
t3:  .asciz "contribute"
t4:  .asciz "native"
t5:  .asciz "physical"
t6:  .asciz "tensor"
t7:  .asciz "language"
t8:  .asciz "language-gguf"
t9:  .asciz "state"
t10: .asciz "relations"
t11: .asciz "interop"
t12: .asciz "research"
t13: .asciz "selfhost"

.section .data
topic_ptrs:
    .quad t0, t1, t2, t3, t4, t5, t6, t7, t8, t9, t10, t11, t12, t13, 0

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
    jl .usage

    mov r14, [r13 + 8]

    mov rdi, r14
    lea rsi, [rip + s_cmd_topics]
    call eq_cstr
    test eax, eax
    jz .chk_has
    cmp r12, 2
    jne .usage
    mov edi, 1
    lea rsi, [rip + s_topics]
    call print_fd
    jmp .done

.chk_has:
    mov rdi, r14
    lea rsi, [rip + s_cmd_has]
    call eq_cstr
    test eax, eax
    jz .usage
    cmp r12, 3
    jne .usage

    mov r15, [r13 + 16]
    lea rbx, [rip + topic_ptrs]
.loop:
    mov rsi, [rbx]
    test rsi, rsi
    jz .not_found
    mov rdi, r15
    call eq_cstr
    test eax, eax
    jnz .found
    add rbx, 8
    jmp .loop

.found:
    mov edi, 1
    lea rsi, [rip + s_yes]
    call print_fd
.done:
    xor edi, edi
    call gs_sys_exit_group

.not_found:
    mov edi, 1
    lea rsi, [rip + s_no]
    call print_fd
    mov edi, 1
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
