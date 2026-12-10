package com.eniac.platpus_backend.services;

import com.eniac.platpus_backend.domain.Projetos;
import com.eniac.platpus_backend.domain.Sprint;
import com.eniac.platpus_backend.domain.enums.StatusSprint;
import com.eniac.platpus_backend.dto.SprintRequest;
import com.eniac.platpus_backend.dto.SprintResponse;
import com.eniac.platpus_backend.exception.ConflitoException;
import com.eniac.platpus_backend.exception.RecursoNaoEncontradoException;
import com.eniac.platpus_backend.repository.IGrupo;
import com.eniac.platpus_backend.repository.IProjetos;
import com.eniac.platpus_backend.repository.ISprint;
import com.eniac.platpus_backend.repository.IUsuarios;
import jakarta.transaction.Status;
import jakarta.transaction.Transactional;
import jakarta.validation.constraints.Min;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.UUID;

@Service
public class SprintService {

    private final IGrupo iGrupo;
    private final IUsuarios iUsuarios;
    private final ISprint iSprint;
    private final IProjetos iProjetos;

    public SprintService(IGrupo iGrupo, IUsuarios iUsuarios, ISprint iSprint, IProjetos iProjetos) {
        this.iGrupo = iGrupo;
        this.iUsuarios = iUsuarios;
        this.iSprint = iSprint;
        this.iProjetos = iProjetos;
    }

    private Projetos buscarProjeto(UUID projetoID) {

        if (projetoID == null) {
            return null;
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

    public SprintResponse cadastrar(SprintRequest request) {
        Projetos projeto = buscarProjeto(request.projetoId());

        if (iSprint.existsByProjetoIdAndNumero(request.projetoId(), request.numero())) {
            throw new ConflitoException("Já existe uma sprint com esse número neste projeto.");
        }

        validarSequencia(request.projetoId(), request.numero(), request.statusSprint());


        Sprint sprint = new Sprint();
        sprint.setNumero(request.numero());
        sprint.setSprintName(request.sprintName());
        sprint.setProjeto(projeto);
        sprint.setStatusSprint(request.statusSprint());

        Sprint sprintSalva = iSprint.save(sprint);
        return SprintResponse.fromEntity(sprintSalva);
    }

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

        // Verifica se existe outra sprint com o mesmo número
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

        validarSequencia(
                request.projetoId(),
                request.numero(),
                request.statusSprint()
        );

        sprint.setNumero(request.numero());
        sprint.setSprintName(request.sprintName());
        sprint.setProjeto(projeto);
        sprint.setStatusSprint(request.statusSprint());

        Sprint sprintAtualizada = iSprint.save(sprint);

        return SprintResponse.fromEntity(sprintAtualizada);
    }

    private void validarSequencia(UUID projetoID, Integer numero, StatusSprint novoStatus) {
        if (novoStatus != StatusSprint.EM_ANDAMENTO || numero == 1) {
            return;
        }

        iSprint.findByProjetoIdAndNumero(projetoID, numero - 1)
                .orElseThrow(() -> new ConflitoException("A sprint anterior ainda não foi cadastrada."));
    }

    private void validarDados(UUID projetoID, Integer numero, StatusSprint novoSprint) {

        if (novoSprint != StatusSprint.EM_ANDAMENTO) {
            return;
        }

        if (numero == 1) {
            return;
        }

        Sprint sprintAnterior = iSprint.findByProjetoIdAndNumero(projetoID, numero - 1)
                .orElseThrow(() -> new ConflitoException("A sprint anterior ainda não foi cadastrada"));
    }

    @Transactional
    public void excluir(UUID uuid){
        iSprint.deleteById(uuid);
    }

}
