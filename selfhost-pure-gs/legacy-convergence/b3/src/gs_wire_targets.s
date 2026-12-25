.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_wire_targets <modules|targets|deps <source>>\n"
s_cmd_mods:  .asciz "modules"
s_cmd_targs: .asciz "targets"
s_cmd_deps:  .asciz "deps"
s_err_unk:   .asciz "ERROR: Unknown wire source module\n"
s_nl:        .asciz "\n"

m_wire: .asciz "stdlib/wire.gs"
m_http: .asciz "stdlib/http.gs"

t_0: .asciz "native-wire-linux:stdlib/wire.gs:wire_transform:0:1:2:1\n"
t_1: .asciz "native-http-request-linux:stdlib/http.gs:http_request:30:29:31:1\n"
t_2: .asciz "native-http-feed-linux:stdlib/http.gs:http_feed:30:29:31:0\n"
t_3: .asciz "native-http-body-linux:stdlib/http.gs:http_body:0:1:2:1\n"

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
    lea rsi, [rip + s_cmd_mods]
    call eq_cstr
    test eax, eax
    jz .chk_targs
    cmp r12, 2
    jne .usage
    mov edi, 1
    lea rsi, [rip + m_wire]
    call print_fd
    mov edi, 1
    lea rsi, [rip + s_nl]
    call print_fd
    mov edi, 1
    lea rsi, [rip + m_http]
    call print_fd
    mov edi, 1
    lea rsi, [rip + s_nl]
    call print_fd
    xor edi, edi
    call gs_sys_exit_group

.chk_targs:
    mov rdi, r14
    lea rsi, [rip + s_cmd_targs]
    call eq_cstr
    test eax, eax
    jz .chk_deps
    cmp r12, 2
    jne .usage
    mov edi, 1
    lea rsi, [rip + t_0]
    call print_fd
    mov edi, 1
    lea rsi, [rip + t_1]
    call print_fd
    mov edi, 1
    lea rsi, [rip + t_2]
    call print_fd
    mov edi, 1
    lea rsi, [rip + t_3]
    call print_fd
    xor edi, edi
    call gs_sys_exit_group

.chk_deps:
    mov rdi, r14
    lea rsi, [rip + s_cmd_deps]
    call eq_cstr
    test eax, eax
    jz .usage
    cmp r12, 3
    jne .usage
    mov r15, [r13 + 16]
    mov rdi, r15
    lea rsi, [rip + m_wire]
    call eq_cstr
    test eax, eax
    jnz .done
    mov rdi, r15
    lea rsi, [rip + m_http]
    call eq_cstr
    test eax, eax
    jz .bad_unk
    mov edi, 1
    lea rsi, [rip + m_wire]
    call print_fd
    mov edi, 1
    lea rsi, [rip + s_nl]
    call print_fd

.done:
    xor edi, edi
    call gs_sys_exit_group

.bad_unk:
    mov edi, 2
    lea rsi, [rip + s_err_unk]
    call print_fd
    mov edi, 1
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
