.intel_syntax noprefix
.global _start

.section .rodata
s_usage:      .asciz "USAGE: gs_native_agent_memory <index-schema|retention-schema|handoff-schema|kinds|is-hash <v>>\n"
s_err_cmd:    .asciz "unknown-command\n"

c_index:      .asciz "index-schema"
c_ret:        .asciz "retention-schema"
c_handoff:    .asciz "handoff-schema"
c_kinds:      .asciz "kinds"
c_is_hash:    .asciz "is-hash"

v_index:      .asciz "gs-code/native-agent-memory-index-v1\n"
v_ret:        .asciz "gs-code/native-agent-memory-retained-v1\n"
v_handoff:    .asciz "gs-code/native-handoff-v1\n"
v_kinds:      .asciz "task\nhandoff\n"
v_one:        .asciz "1\n"
v_zero:       .asciz "0\n"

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

gs_cstr_eq:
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

is_hex64:
    xor ecx, ecx
.h_loop:
    movzx eax, byte ptr [rdi + rcx]
    test al, al
    jz .h_end
    cmp ecx, 64
    jae .h_no
    cmp al, '0'
    jb .h_no
    cmp al, '9'
    jbe .h_next
    cmp al, 'a'
    jb .h_no
    cmp al, 'f'
    ja .h_no
.h_next:
    inc ecx
    jmp .h_loop
.h_end:
    cmp ecx, 64
    jne .h_no
    mov eax, 1
    ret
.h_no:
    xor eax, eax
    ret

_start:
    mov r12, [rsp]
    lea r13, [rsp + 8]
    cmp r12, 2
    jb .usage

    mov r14, [r13 + 8]

    mov rdi, r14
    lea rsi, [rip + c_index]
    call gs_cstr_eq
    test rax, rax
    jnz .do_index

    mov rdi, r14
    lea rsi, [rip + c_ret]
    call gs_cstr_eq
    test rax, rax
    jnz .do_ret

    mov rdi, r14
    lea rsi, [rip + c_handoff]
    call gs_cstr_eq
    test rax, rax
    jnz .do_handoff

    mov rdi, r14
    lea rsi, [rip + c_kinds]
    call gs_cstr_eq
    test rax, rax
    jnz .do_kinds

    mov rdi, r14
    lea rsi, [rip + c_is_hash]
    call gs_cstr_eq
    test rax, rax
    jnz .do_is_hash

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_index:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + v_index]
    jmp .ok_print
.do_ret:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + v_ret]
    jmp .ok_print
.do_handoff:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + v_handoff]
    jmp .ok_print
.do_kinds:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + v_kinds]
    jmp .ok_print

.do_is_hash:
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    call is_hex64
    test rax, rax
    jnz .print_one
    lea rsi, [rip + v_zero]
    jmp .ok_print
.print_one:
    lea rsi, [rip + v_one]

.ok_print:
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
