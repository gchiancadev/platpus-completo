
package com.eniac.platpus_backend.dto;

import com.eniac.platpus_backend.domain.Setor;
import com.eniac.platpus_backend.domain.Usuarios;
import com.eniac.platpus_backend.domain.enums.Perfil;
import com.eniac.platpus_backend.domain.enums.Turno;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record UsuariosRequest(

        @NotBlank(message = "O RA é obrigatório.")
        @Size(max = 20, message = "O RA deve ter no máximo 20 caracteres.")
        String ra,

        @NotBlank(message = "O nome é obrigatório.")
        @Size(max = 150, message = "O nome deve ter no máximo 150 caracteres.")
        String nome,

        @NotBlank(message = "O email é obrigatório.")
        @Email(message = "Informe um email válido.")
        @Size(max = 150, message = "O email deve ter no máximo 150 caracteres.")
        String email,

        @Size(max = 20, message = "O telefone deve ter no máximo 20 caracteres.")
        String telefone,

        @NotNull(message = "O perfil deve ser informado.")
        Perfil perfil,

        UUID setorId,

        Turno turno

) {

    public Usuarios toEntity(Setor setor) {
        Usuarios usuario = new Usuarios();

        usuario.setRa(ra);
        usuario.setNome(nome);
        usuario.setEmail(email);
        usuario.setTelefone(telefone);
        usuario.setPerfil(perfil);
        usuario.setSetor(setor);
        usuario.setTurno(turno);

        return usuario;
    }

    public void preencher(Usuarios usuario, Setor setor) {
        usuario.setNome(nome);
        usuario.setEmail(email);
        usuario.setTelefone(telefone);
        usuario.setPerfil(perfil);
        usuario.setSetor(setor);
        usuario.setTurno(turno);
    }
}
