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

    private Projetos buscarProjeto(UUID projetoID) {

        if (projetoID == null) {
            throw new RecursoNaoEncontradoException("Projeto não encontrado.");
        }

        return iProjetos.findById(projetoID)
                .orElseThrow(() ->
                        new RecursoNaoEncontradoException(
                                "Projeto não encontrado."
                        )
                );
    }
    @Transactional
    public SprintResponse buscarPorId(UUID sprintId) {
        Sprint sprint = iSprint.findById(sprintId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Sprint não encontrada."));
        return SprintResponse.fromEntity(sprint);
    }

    @Transactional
    public SprintResponse cadastrar(SprintRequest request) {
        Projetos projeto = buscarProjeto(request.projetoId());

        if (iSprint.existsByProjetoIdAndNumero(request.projetoId(), request.numero())) {
            throw new ConflitoException("Já existe uma sprint com esse número neste projeto.");
        }

        StatusSprint status = request.statusSprint() != null ? request.statusSprint() : StatusSprint.NAO_INICIADA;
        validarSequencia(request.projetoId(), request.numero(), status);

        Sprint sprint = new Sprint();
        sprint.setNumero(request.numero());
        sprint.setSprintName(request.sprintName());
        sprint.setProjeto(projeto);
        sprint.setStatusSprint(status);
        sprint.setDataInicio(request.dataInicio());
        sprint.setDataFim(request.dataFim());

        Sprint sprintSalva = iSprint.save(sprint);
        return SprintResponse.fromEntity(sprintSalva);
    }
    @Transactional
    public List<SprintResponse> listarTodos() {

        return iSprint.findAll()
                .stream()
                .map(SprintResponse::fromEntity)
                .toList();
    }

    @Transactional
    public List<SprintResponse> listarPorProjeto(UUID projetoID) {

        buscarProjeto(projetoID);

        return iSprint.findByProjetoIdOrderByNumeroAsc(projetoID)
                .stream()
                .map(SprintResponse::fromEntity)
                .toList();
    }

    @Transactional
    public SprintResponse atualizar(UUID id, SprintRequest request) {

        Sprint sprint = iSprint.findById(id)
                .orElseThrow(() ->
                        new RecursoNaoEncontradoException(
                                "Sprint não encontrada."
                        )
                );

        // Busca o projeto informado
        Projetos projeto = buscarProjeto(request.projetoId());

        boolean numeroDuplicado =
                iSprint.existsByProjetoIdAndNumeroAndIdNot(
                        request.projetoId(),
                        request.numero(),
                        id
                );

        if (numeroDuplicado) {
            throw new ConflitoException(
                    "Já existe uma sprint com esse número neste projeto."
            );
        }

        StatusSprint status = request.statusSprint() != null ? request.statusSprint() : sprint.getStatusSprint();
        validarSequencia(request.projetoId(), request.numero(), status);

        sprint.setNumero(request.numero());
        sprint.setSprintName(request.sprintName());
        sprint.setProjeto(projeto);
        sprint.setStatusSprint(status);
        sprint.setDataInicio(request.dataInicio());
        sprint.setDataFim(request.dataFim());

        Sprint sprintAtualizada = iSprint.save(sprint);

        return SprintResponse.fromEntity(sprintAtualizada);
    }


    private void validarSequencia(
            UUID projetoId,
            Integer numero,
            StatusSprint novoStatus
    ) {

        if (novoStatus != StatusSprint.EM_ANDAMENTO || numero == 1) {
            return;
        }

        Sprint sprintAnterior = iSprint
                .findByProjetoIdAndNumero(projetoId, numero - 1)
                .orElseThrow(() ->
                        new ConflitoException(
                                "A sprint anterior ainda não foi cadastrada."
                        )
                );

        if (sprintAnterior.getStatusSprint() != StatusSprint.APROVADA) {
            throw new ConflitoException(
                    "A sprint anterior precisa ser aprovada pela Qualidade."
            );
        }
    }


    @Transactional
    public void excluir(UUID id){
        Sprint sprint = iSprint.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Sprint não encontrada."));
        iSprint.delete(sprint);
    }

}
