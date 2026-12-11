package com.eniac.platpus_backend.dto;

import com.eniac.platpus_backend.domain.Sprint;
import com.eniac.platpus_backend.domain.enums.StatusSprint;

import java.time.LocalDateTime;
import java.util.UUID;

public record SprintResponse(

        UUID id,
        Integer numero,
        String sprintName,
        UUID projetoId,
        StatusSprint statusSprint,
        LocalDateTime dataInicio,
        LocalDateTime dataFim,
        LocalDateTime dataCriacao,
        LocalDateTime atualizadoEm

) {

    public static SprintResponse fromEntity(Sprint sprint) {

        return new SprintResponse(
                sprint.getId(),
                sprint.getNumero(),
                sprint.getSprintName(),
                sprint.getProjeto().getId(),
                sprint.getStatusSprint(),
                sprint.getDataInicio(),
                sprint.getDataFim(),
                sprint.getDataCriacao(),
                sprint.getAtualizadoEm()
        );
    }
}
