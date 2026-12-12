
package com.eniac.platpus_backend.domain;

import com.eniac.platpus_backend.domain.enums.SetorProjeto;
import com.eniac.platpus_backend.domain.enums.StatusProjeto;
import com.eniac.platpus_backend.domain.enums.TipoDeProjeto;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

@Entity
@Table(name = "projetos")
@Getter
@Setter
public class Projetos {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "id_desafio", unique = true, length = 20)
    private String id_desafio;

    @Column(nullable = false, length = 150)
    private String nome;

    @Enumerated(EnumType.STRING)
    @Column(name = "setor_projeto", nullable = false, length = 30)
    private SetorProjeto setorProjeto;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "setor_id")
    private Setor setor;

    @Column(name = "data_criacao",
            nullable = false,
            updatable = false)
    private LocalDateTime data_criacao;

    @Column(name = "data_inicio")
    private LocalDate dataInicio;

    @Column(nullable = false)
    private LocalDateTime prazo;

    @Column(name = "pasta_drive", columnDefinition = "TEXT")
    private String pastaDrive;

    @Column(name = "arquivos_json", columnDefinition = "TEXT")
    private String arquivosJson;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "lider_pmo_id")
    private Usuarios liderPmo;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "responsavel_id", nullable = false)
    private Usuarios responsavel;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "mentor_id", nullable = false)
    private Usuarios mentor;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "grupo_id", unique = true)
    private Grupo grupo;

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(
            name = "projeto_supervisores",
            joinColumns = @JoinColumn(name = "projeto_id"),
            inverseJoinColumns = @JoinColumn(name = "supervisor_id")
    )
    private Set<Usuarios> supervisores = new HashSet<>();

    @Column(columnDefinition = "TEXT")
    private String descricao;

    @Enumerated(EnumType.STRING)
    @Column(name = "tipo_projeto", nullable = false, length = 20)
    private TipoDeProjeto tipoDeProjeto;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private StatusProjeto status;

    @PrePersist
    protected void prePersist() {
        if (data_criacao == null) {
            data_criacao = LocalDateTime.now();
        }
    }
}
