.intel_syntax noprefix
.global _start

.section .rodata
s_usage:   .asciz "USAGE: gs_native_journal_object_pages <magic|page-size|header-size|index-size|min-objects|object-field <kind>>\n"
s_err_cmd: .asciz "unknown-command\n"
s_err_knd: .asciz "unknown-kind\n"
s_magic:   .asciz "GSJOBJ01\n"
s_ps:      .asciz "64\n"
s_hs:      .asciz "32\n"
s_is:      .asciz "24\n"
s_mo:      .asciz "128\n"
s_obj:     .asciz "objects\n"
s_rec:     .asciz "records\n"

c_magic:   .asciz "magic"
c_ps:      .asciz "page-size"
c_hs:      .asciz "header-size"
c_is:      .asciz "index-size"
c_mo:      .asciz "min-objects"
c_of:      .asciz "object-field"

k_po:      .asciz "program-objects"
k_ev:      .asciz "evolution"
k_am:      .asciz "agent-memory"

.section .text

print_fd:
    push rbx; push r12
    mov rbx, rdi; mov r12, rsi
    mov rdi, rsi; call gs_cstr_len
    mov rdx, rax; mov rdi, rbx; mov rsi, r12
    call gs_sys_write_all
    pop r12; pop rbx; ret

gs_cstr_eq:
.eq_l:
    mov al, [rdi]; mov cl, [rsi]
    cmp al, cl; jne .eq_no
    test al, al; jz .eq_yes
    inc rdi; inc rsi; jmp .eq_l
.eq_yes: mov eax, 1; ret
.eq_no:  xor eax, eax; ret

_start:
    mov r12, [rsp]; lea r13, [rsp + 8]
    cmp r12, 2; jb .usage
    mov rdi, [r13 + 8]; lea rsi, [rip + c_magic]; call gs_cstr_eq; test eax, eax; jnz .do_magic
    mov rdi, [r13 + 8]; lea rsi, [rip + c_ps];    call gs_cstr_eq; test eax, eax; jnz .do_ps
    mov rdi, [r13 + 8]; lea rsi, [rip + c_hs];    call gs_cstr_eq; test eax, eax; jnz .do_hs
    mov rdi, [r13 + 8]; lea rsi, [rip + c_is];    call gs_cstr_eq; test eax, eax; jnz .do_is
    mov rdi, [r13 + 8]; lea rsi, [rip + c_mo];    call gs_cstr_eq; test eax, eax; jnz .do_mo
    mov rdi, [r13 + 8]; lea rsi, [rip + c_of];    call gs_cstr_eq; test eax, eax; jnz .do_of
    mov edi, 2; lea rsi, [rip + s_err_cmd]; call print_fd; mov edi, 2; call gs_sys_exit_group

.do_magic: cmp r12, 2; jne .usage; lea rsi, [rip + s_magic]; jmp .ok_print
.do_ps:    cmp r12, 2; jne .usage; lea rsi, [rip + s_ps];    jmp .ok_print
.do_hs:    cmp r12, 2; jne .usage; lea rsi, [rip + s_hs];    jmp .ok_print
.do_is:    cmp r12, 2; jne .usage; lea rsi, [rip + s_is];    jmp .ok_print
.do_mo:    cmp r12, 2; jne .usage; lea rsi, [rip + s_mo];    jmp .ok_print
.do_of:
    cmp r12, 3; jne .usage
    mov r14, [r13 + 16]
    mov rdi, r14; lea rsi, [rip + k_po]; call gs_cstr_eq; test eax, eax; jnz .p_obj
    mov rdi, r14; lea rsi, [rip + k_ev]; call gs_cstr_eq; test eax, eax; jnz .p_rec
    mov rdi, r14; lea rsi, [rip + k_am]; call gs_cstr_eq; test eax, eax; jnz .p_rec
    mov edi, 2; lea rsi, [rip + s_err_knd]; call print_fd; mov edi, 2; call gs_sys_exit_group

.p_obj: lea rsi, [rip + s_obj]; jmp .ok_print
.p_rec: lea rsi, [rip + s_rec]
.ok_print:
    mov edi, 1; call print_fd; xor edi, edi; call gs_sys_exit_group
.usage:
    mov edi, 2; lea rsi, [rip + s_usage]; call print_fd; mov edi, 2; call gs_sys_exit_group
