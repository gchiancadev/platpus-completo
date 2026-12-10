
package com.eniac.platpus_backend.dto;

import com.eniac.platpus_backend.domain.enums.StatusSprint;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.Set;
import java.util.UUID;

public record SprintRequest(


        @NotBlank(message = "O nome do Grupo é obrigatório.")
        @Size(max = 150, message = "O nome deve ter no máximo 150 caracteres.")
        String sprintName,

        UUID projetoId,

        @NotNull(message = "Definir o Lider do projeto é obrigatório.")
        UUID liderId,

        @Min(value = 1, message = "A capacidade do grupo deve ser de pelo menos 1 membro.")
        Integer numero,

        @NotNull(message = "O mentor é obrigatório.")
        Set<UUID> mebroIds,

        StatusSprint statusSprint
) {}
