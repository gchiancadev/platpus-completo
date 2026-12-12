
package com.eniac.platpus_backend.services;

import com.eniac.platpus_backend.domain.Grupo;
import com.eniac.platpus_backend.domain.Projetos;
import com.eniac.platpus_backend.domain.Setor;
import com.eniac.platpus_backend.domain.Usuarios;
import com.eniac.platpus_backend.domain.enums.Perfil;
import com.eniac.platpus_backend.dto.ProjetosRequest;
import com.eniac.platpus_backend.dto.ProjetosResponse;
import com.eniac.platpus_backend.exception.ConflitoException;
import com.eniac.platpus_backend.exception.RecursoNaoEncontradoException;
import com.eniac.platpus_backend.repository.IGrupo;
import com.eniac.platpus_backend.repository.IProjetos;
import com.eniac.platpus_backend.repository.IUsuarios;
import com.eniac.platpus_backend.repository.ISetor;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class ProjetosService {

    private final IProjetos iProjetos;
    private final IGrupo iGrupo;
    private final IUsuarios iUsuarios;
    private final ISetor iSetor;

    public ProjetosService(
            IProjetos iProjetos,
            IGrupo iGrupo,
            IUsuarios iUsuarios,
            ISetor iSetor
    ) {
        this.iProjetos = iProjetos;
        this.iGrupo = iGrupo;
        this.iUsuarios = iUsuarios;
        this.iSetor = iSetor;
    }

    private Setor buscarSetor(UUID setorId) {
        if (setorId == null) return null;
        return iSetor.findById(setorId).orElseThrow(() ->
                new RecursoNaoEncontradoException("Setor do projeto não encontrado."));
    }

    // BUSCAR GRUPO
    private Grupo buscarGrupo(UUID grupoId) {

        if (grupoId == null) {
            return null;
        }

        return iGrupo.findById(grupoId)
                .orElseThrow(() ->
                        new RecursoNaoEncontradoException(
                                "Grupo não encontrado."
                        )
                );
    }

    // BUSCAR USUARIO PELO ID
    private Usuarios buscarUsuarioId(UUID usuarioId) {

        if (usuarioId == null) {
            throw new IllegalArgumentException(
                    "O ID do usuário é obrigatório."
            );
        }

        return iUsuarios.findById(usuarioId)
                .orElseThrow(() ->
                        new RecursoNaoEncontradoException(
                                "Usuário não encontrado."
                        )
                );
    }

    // VALIDAR RESPONSAVEL
    private Usuarios validarResponsavel(UUID responsavelId) {

        Usuarios responsavel = buscarUsuarioId(responsavelId);

        Perfil perfil = responsavel.getPerfil();

        if (perfil != Perfil.SUPERVISOR
                && perfil != Perfil.PMO
                && perfil != Perfil.GESTOR) {

            throw new IllegalArgumentException(
                    "O responsável deve ser Supervisor, PMO ou Gestor."
            );
        }

        return responsavel;
    }

    // VALIDAR MENTOR
    private Usuarios validarMentor(UUID mentorId) {

        Usuarios mentor = buscarUsuarioId(mentorId);

        if (mentor.getPerfil() != Perfil.SUPERVISOR) {

            throw new IllegalArgumentException(
                    "O mentor deve possuir perfil de Supervisor."
            );
        }

        return mentor;
    }

    private Usuarios validarLiderPmo(UUID liderPmoId) {
        if (liderPmoId == null) return null;
        Usuarios lider = buscarUsuarioId(liderPmoId);
        if (lider.getPerfil() != Perfil.PMO) {
            throw new IllegalArgumentException("O Líder de PMO deve possuir perfil PMO.");
        }
        return lider;
    }

    // BUSCAR E VALIDAR SUPERVISORES
    private Set<Usuarios> buscarSupervisores(
            Set<UUID> supervisoresIds
    ) {

        if (supervisoresIds == null || supervisoresIds.isEmpty()) {
            return new java.util.HashSet<>();
        }

        return supervisoresIds.stream()
                .map(this::buscarUsuarioId)
                .peek(supervisor -> {

                    if (supervisor.getPerfil() != Perfil.SUPERVISOR) {
                        throw new IllegalArgumentException(
                                "Todos os supervisores devem possuir perfil de Supervisor."
                        );
                    }

                })
                .collect(Collectors.toSet());
    }

    // CADASTRAR PROJETO
    @Transactional
    public ProjetosResponse cadastrar(ProjetosRequest request) {

        if (request.id_desafio() != null
                && !request.id_desafio().isBlank()
                && iProjetos.existeIdDesafio(request.id_desafio())) {

            throw new ConflitoException(
                    "Já existe um projeto com esse ID de desafio."
            );
        }

        Projetos projeto = new Projetos();

        projeto.setId_desafio(request.id_desafio());
        projeto.setNome(request.nome());
        projeto.setSetorProjeto(request.setorProjeto() != null ? request.setorProjeto() : com.eniac.platpus_backend.domain.enums.SetorProjeto.ESTAGIO);
        projeto.setSetor(buscarSetor(request.setorId()));
        projeto.setDataInicio(request.dataInicio());
        projeto.setPrazo(request.prazo());
        projeto.setDescricao(request.descricao());
        projeto.setPastaDrive(request.pastaDrive());
        projeto.setArquivosJson(request.arquivosJson());
        projeto.setLiderPmo(validarLiderPmo(request.liderPmoId()));
        projeto.setTipoDeProjeto(request.tipoDeProjeto());
        projeto.setStatus(request.status());

        projeto.setResponsavel(
                validarResponsavel(request.responsavelId())
        );

        projeto.setMentor(
                validarMentor(request.mentorId())
        );

        projeto.setGrupo(
                buscarGrupo(request.grupoId())
        );

        projeto.setSupervisores(
                buscarSupervisores(request.supervisoresIds())
        );

        Projetos projetoSalvo = iProjetos.save(projeto);

        return ProjetosResponse.fromEntity(projetoSalvo);
    }

    // LISTAR TODOS
    @Transactional
    public List<ProjetosResponse> listarTodos() {

        return iProjetos.findAll()
                .stream()
                .map(ProjetosResponse::fromEntity)
                .toList();
    }

    // BUSCAR POR ID
    @Transactional
    public ProjetosResponse buscarPorId(UUID id) {

        Projetos projeto = iProjetos.findById(id)
                .orElseThrow(() ->
                        new RecursoNaoEncontradoException(
                                "Projeto não encontrado."
                        )
                );

        return ProjetosResponse.fromEntity(projeto);
    }

    // ATUALIZAR PROJETO
    @Transactional
    public ProjetosResponse atualizarProjeto(
            UUID id,
            ProjetosRequest request
    ) {

        Projetos projeto = iProjetos.findById(id)
                .orElseThrow(() ->
                        new RecursoNaoEncontradoException(
                                "Projeto não encontrado."
                        )
                );

        if (request.id_desafio() != null
                && !request.id_desafio().isBlank()
                && !request.id_desafio().equals(projeto.getId_desafio())
                && iProjetos.existeIdDesafio(request.id_desafio())) {

            throw new ConflitoException(
                    "Já existe outro projeto com esse ID de desafio."
            );
        }

        projeto.setId_desafio(request.id_desafio());
        projeto.setNome(request.nome());
        projeto.setSetorProjeto(request.setorProjeto() != null ? request.setorProjeto() : com.eniac.platpus_backend.domain.enums.SetorProjeto.ESTAGIO);
        projeto.setSetor(buscarSetor(request.setorId()));
        projeto.setDataInicio(request.dataInicio());
        projeto.setPrazo(request.prazo());
        projeto.setDescricao(request.descricao());
        projeto.setPastaDrive(request.pastaDrive());
        projeto.setArquivosJson(request.arquivosJson());
        projeto.setLiderPmo(validarLiderPmo(request.liderPmoId()));
        projeto.setTipoDeProjeto(request.tipoDeProjeto());
        projeto.setStatus(request.status());

        projeto.setResponsavel(
                validarResponsavel(request.responsavelId())
        );

        projeto.setMentor(
                validarMentor(request.mentorId())
        );

        projeto.setGrupo(
                buscarGrupo(request.grupoId())
        );

        projeto.setSupervisores(
                buscarSupervisores(request.supervisoresIds())
        );

        return ProjetosResponse.fromEntity(projeto);
    }

    // EXCLUIR PROJETO
    @Transactional
    public void deleteProjeto(UUID id) {

        Projetos projeto = iProjetos.findById(id)
                .orElseThrow(() ->
                        new RecursoNaoEncontradoException(
                                "Projeto não encontrado."
                        )
                );

        iProjetos.delete(projeto);
    }
}
