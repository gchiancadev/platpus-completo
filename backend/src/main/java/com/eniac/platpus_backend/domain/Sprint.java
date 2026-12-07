
package com.eniac.platpus_backend.domain;

import com.eniac.platpus_backend.domain.enums.StatusSprint;
import jakarta.persistence.*;
import jakarta.validation.constraints.Min;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(
        name = "sprints",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uk_projeto_numero_sprint",
                        columnNames = {"projeto_id", "numero"}
                )
        }
)
@Getter
@Setter
public class Sprint {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Min(1)
    @Column(nullable = false)
    private Integer numero;

    @Column(name = "sprint_name", nullable = false, length = 100)
    private String sprintName;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "projeto_id", nullable = false)
    private Projetos projeto;

    @Enumerated(EnumType.STRING)
    @Column(name = "stauts", nullable = false, length = 150)
    private StatusSprint statusSprint;

    @Column(name = "data_inicio")
    private LocalDateTime dataInicio;

    @Column(name = "data_fim")
    private LocalDateTime dataFim;

    @Column(name = "data_criacao", nullable = false, updatable = false)
    private LocalDateTime dataCriacao;

    @Column(name = "atualizado")
    private LocalDateTime atualizadoEm;

    @PrePersist
    public void prePersist() {
        dataCriacao = LocalDateTime.now();
    }

    @PreUpdate
    public void preUpdate() {
        atualizadoEm = LocalDateTime.now();
    }
}
