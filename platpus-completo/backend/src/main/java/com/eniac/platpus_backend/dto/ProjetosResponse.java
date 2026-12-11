package com.eniac.platpus_backend.dto;

import com.eniac.platpus_backend.domain.Projetos;
import com.eniac.platpus_backend.domain.Usuarios;
import com.eniac.platpus_backend.domain.enums.*;

import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

public record ProjetosResponse(

        UUID id,
        String id_desafio,
        String nome,
        SetorProjeto setorProjeto,
        LocalDateTime data_criacao,
        LocalDateTime prazo,
        UUID responsavelId,
        UUID mentorId,
        UUID grupoId,
        Set<UUID> supervisoresIds,
        String descricao,
        TipoDeProjeto tipoDeProjeto,
        StatusProjeto status

) {

    public static ProjetosResponse fromEntity(Projetos projeto) {

        Set<UUID> supervisoresIds = projeto.getSupervisores()
                .stream()
                .map(Usuarios::getId)
                .collect(Collectors.toSet());

        return new ProjetosResponse(
                projeto.getId(),
                projeto.getId_desafio(),
                projeto.getNome(),
                projeto.getSetorProjeto(),
                projeto.getData_criacao(),
                projeto.getPrazo(),
                projeto.getResponsavel().getId(),
                projeto.getMentor().getId(),
                projeto.getGrupo() != null
                        ? projeto.getGrupo().getId()
                        : null,
                supervisoresIds,
                projeto.getDescricao(),
                projeto.getTipoDeProjeto(),
                projeto.getStatus()
        );
    }
}

