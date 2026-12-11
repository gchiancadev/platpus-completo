package com.eniac.platpus_backend.services;

import com.eniac.platpus_backend.domain.Projetos;
import com.eniac.platpus_backend.domain.Sprint;
import com.eniac.platpus_backend.domain.enums.StatusSprint;
import com.eniac.platpus_backend.dto.SprintRequest;
import com.eniac.platpus_backend.dto.SprintResponse;
import com.eniac.platpus_backend.exception.ConflitoException;
import com.eniac.platpus_backend.exception.RecursoNaoEncontradoException;
import com.eniac.platpus_backend.repository.IProjetos;
import com.eniac.platpus_backend.repository.ISprint;
import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.UUID;

@Service
public class SprintService {

    private final ISprint iSprint;
    private final IProjetos iProjetos;

    public SprintService(ISprint iSprint, IProjetos iProjetos) {
        this.iSprint = iSprint;
        this.iProjetos = iProjetos;
    }

    private Projetos buscarProjeto(UUID projetoId) {

        if (projetoId == null) {
            throw new IllegalArgumentException("O projeto da sprint é obrigatório.");
        }

        return iProjetos.findById(projetoId)
                .orElseThrow(() ->
                        new RecursoNaoEncontradoException("Projeto não encontrado."));
    }

    private Sprint buscarSprint(UUID id) {
        return iSprint.findById(id)
                .orElseThrow(() ->
                        new RecursoNaoEncontradoException("Sprint não encontrada."));
    }

    @Transactional
    public SprintResponse buscarPorId(UUID sprintId) {
        return SprintResponse.fromEntity(buscarSprint(sprintId));
    }

    @Transactional
    public SprintResponse cadastrar(SprintRequest request) {

        Projetos projeto = buscarProjeto(request.projetoId());

        if (iSprint.existsByProjetoIdAndNumero(request.projetoId(), request.numero())) {
            throw new ConflitoException("Já existe uma sprint com esse número neste projeto.");
        }

        StatusSprint status = statusOuPadrao(request.statusSprint());

        validarLimite(projeto, request.numero());
        validarDatas(request);
        validarSequencia(request.projetoId(), request.numero(), status);

        Sprint sprint = new Sprint();
        preencher(sprint, request, projeto, status);

        return SprintResponse.fromEntity(iSprint.save(sprint));
    }

    @Transactional
    public List<SprintResponse> listarTodos() {

        return iSprint.findAll()
                .stream()
                .map(SprintResponse::fromEntity)
                .toList();
    }

    @Transactional
    public List<SprintResponse> listarPorProjeto(UUID projetoId) {

        buscarProjeto(projetoId);

        return iSprint.findByProjetoIdOrderByNumeroAsc(projetoId)
                .stream()
                .map(SprintResponse::fromEntity)
                .toList();
    }

    @Transactional
    public SprintResponse atualizar(UUID id, SprintRequest request) {

        Sprint sprint = buscarSprint(id);
        Projetos projeto = buscarProjeto(request.projetoId());

        if (iSprint.existsByProjetoIdAndNumeroAndIdNot(
                request.projetoId(), request.numero(), id)) {
            throw new ConflitoException("Já existe uma sprint com esse número neste projeto.");
        }

        StatusSprint status = statusOuPadrao(request.statusSprint());

        validarLimite(projeto, request.numero());
        validarDatas(request);
        validarSequencia(request.projetoId(), request.numero(), status);

        preencher(sprint, request, projeto, status);

        return SprintResponse.fromEntity(iSprint.save(sprint));
    }

    @Transactional
    public void excluir(UUID id) {
        iSprint.delete(buscarSprint(id));
    }

    private StatusSprint statusOuPadrao(StatusSprint status) {
        return status != null ? status : StatusSprint.NAO_INICIADA;
    }

    private void preencher(Sprint sprint, SprintRequest request,
                           Projetos projeto, StatusSprint status) {
        sprint.setNumero(request.numero());
        sprint.setSprintName(request.sprintName());
        sprint.setProjeto(projeto);
        sprint.setStatusSprint(status);
        sprint.setDataInicio(request.dataInicio());
        sprint.setDataFim(request.dataFim());
    }

    // Projetos INTERNOS têm no máximo 3 sprints; EXTERNOS, no máximo 4.
    private void validarLimite(Projetos projeto, Integer numero) {

        if (projeto.getTipoDeProjeto() == null) {
            return;
        }

        int maximo = projeto.getTipoDeProjeto().getMaxSprint();

        if (numero > maximo) {
            throw new ConflitoException(
                    "Projetos do tipo " + projeto.getTipoDeProjeto()
                            + " podem ter no máximo " + maximo + " sprints.");
        }
    }

    private void validarDatas(SprintRequest request) {

        if (request.dataInicio() != null && request.dataFim() != null
                && request.dataFim().isBefore(request.dataInicio())) {
            throw new IllegalArgumentException(
                    "A data de fim deve ser posterior à data de início.");
        }
    }

    // Uma sprint só pode entrar EM_ANDAMENTO se a anterior já existir.
    private void validarSequencia(UUID projetoId, Integer numero, StatusSprint novoStatus) {

        if (novoStatus != StatusSprint.EM_ANDAMENTO || numero == 1) {
            return;
        }

        iSprint.findByProjetoIdAndNumero(projetoId, numero - 1)
                .orElseThrow(() ->
                        new ConflitoException("A sprint anterior ainda não foi cadastrada."));
    }
}
