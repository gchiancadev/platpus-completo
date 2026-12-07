package com.eniac.platpus_backend.dto;

import com.eniac.platpus_backend.domain.Usuarios;
import com.eniac.platpus_backend.domain.enums.Perfil;
import com.eniac.platpus_backend.domain.enums.StatusCadastro;
import com.eniac.platpus_backend.domain.enums.Turno;

import java.util.UUID;

public record UsuariosResponse(

        UUID id,
        String ra,
        String nome,
        String email,
        String telefone,
        Perfil perfil,
        UUID setorId,
        String setorNome,
        Turno turno,
        StatusCadastro statusCadastro,
        UUID cadastradoPorId,
        String cadastradoPorNome

) {
    public static UsuariosResponse fromEntity(Usuarios usuario) {

        return new UsuariosResponse(
                usuario.getId(),
                usuario.getRa(),
                usuario.getNome(),
                usuario.getEmail(),
                usuario.getTelefone(),
                usuario.getPerfil(),

                usuario.getSetor() != null
                        ? usuario.getSetor().getId()
                        : null,

                usuario.getSetor() != null
                        ? usuario.getSetor().getNome()
                        : null,

                usuario.getTurno(),
                usuario.getStatusCadastro(),

                usuario.getCadastradoPor() != null
                        ? usuario.getCadastradoPor().getId()
                        : null,

                usuario.getCadastradoPor() != null
                        ? usuario.getCadastradoPor().getNome()
                        : null
        );
    }
}
