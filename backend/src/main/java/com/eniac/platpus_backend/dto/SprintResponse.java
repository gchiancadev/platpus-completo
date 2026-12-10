package com.eniac.platpus_backend.dto;

import com.eniac.platpus_backend.domain.Projetos;
import com.eniac.platpus_backend.domain.Sprint;
import com.eniac.platpus_backend.domain.Usuarios;
import com.eniac.platpus_backend.domain.enums.SetorProjeto;
import com.eniac.platpus_backend.domain.enums.StatusProjeto;
import com.eniac.platpus_backend.domain.enums.StatusSprint;
import com.eniac.platpus_backend.domain.enums.TipoDeProjeto;

import java.time.LocalDateTime;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

public record SprintResponse(

        UUID id,
        Integer capacidade,
        String sprintName,
        UUID projeto,
        StatusSprint statusSprint,
        LocalDateTime dataCriacao,
        LocalDateTime dataFim,
        LocalDateTime atualizadoEm,
        LocalDateTime dataInicio

) {

    public static SprintResponse fromEntity(Sprint sprint) {

        return new SprintResponse(
                sprint.getId(),
                sprint.getNumero(),
                sprint.getSprintName(),
                sprint.getProjeto().getId(),
                sprint.getStatusSprint(),
                sprint.getDataCriacao(),
                sprint.getDataFim(),
                sprint.getAtualizadoEm(),
                sprint.getDataInicio()

        );
    }
}

