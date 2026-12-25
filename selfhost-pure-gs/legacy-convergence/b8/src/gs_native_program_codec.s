.intel_syntax noprefix
.global _start

.section .rodata
s_usage:      .asciz "USAGE: gs_native_program_codec <graph-schema|wire-schema|is-hash <value>>\n"
s_cmd_graph:  .asciz "graph-schema"
s_cmd_wire:   .asciz "wire-schema"
s_cmd_hash:   .asciz "is-hash"
s_graph:      .asciz "gs-code/native-v1\n"
s_wire:       .asciz "gs-code/native-program-dag-v1\n"
s_yes:        .asciz "YES\n"
s_no:         .asciz "NO\n"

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
    jl .usage

    mov r14, [r13 + 8]
    mov rdi, r14
    lea rsi, [rip + s_cmd_graph]
    call eq_cstr
    test eax, eax
    jz .chk_wire
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_graph]
    jmp .ok

.chk_wire:
    mov rdi, r14
    lea rsi, [rip + s_cmd_wire]
    call eq_cstr
    test eax, eax
    jz .chk_hash
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_wire]
    jmp .ok

.chk_hash:
    mov rdi, r14
    lea rsi, [rip + s_cmd_hash]
    call eq_cstr
    test eax, eax
    jz .usage
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    call is_hex64
    test eax, eax
    jz .not_hash
    lea rsi, [rip + s_yes]

.ok:
    mov edi, 1
    call print_fd
    xor edi, edi
    call gs_sys_exit_group

.not_hash:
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
