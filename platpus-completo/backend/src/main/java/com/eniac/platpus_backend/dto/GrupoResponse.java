package com.eniac.platpus_backend.dto;

import com.eniac.platpus_backend.domain.Grupo;
import com.eniac.platpus_backend.domain.Projetos;
import com.eniac.platpus_backend.domain.Usuarios;
import com.eniac.platpus_backend.domain.enums.SetorProjeto;
import com.eniac.platpus_backend.domain.enums.StatusProjeto;
import com.eniac.platpus_backend.domain.enums.TipoDeProjeto;
import org.hibernate.mapping.Collection;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

public record GrupoResponse(

        UUID id,
        String nome,
        UUID lider,
        String liderNome,
        Integer capacidade,
        Set<UUID> membros

) {

    public static GrupoResponse fromEntity(Grupo grupo) {

        Set<UUID> membrosIds = grupo.getMembros() != null
                ? grupo.getMembros().stream()
                .map(Usuarios::getId)
                .collect(Collectors.toSet()) : Collections.emptySet();

        return new GrupoResponse(
                grupo.getId(),
                grupo.getNome(),
                grupo.getLider() != null ? grupo.getLider().getId() : null,
                grupo.getLider() != null ? grupo.getLider().getNome() : null,
                grupo.getCapacidade(),
                membrosIds
        );
    }
}

