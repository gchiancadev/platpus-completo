
package com.eniac.platpus_backend.services;

import com.eniac.platpus_backend.domain.Setor;
import com.eniac.platpus_backend.domain.Usuarios;
import com.eniac.platpus_backend.dto.UsuariosRequest;
import com.eniac.platpus_backend.dto.UsuariosResponse;
import com.eniac.platpus_backend.exception.ConflitoException;
import com.eniac.platpus_backend.exception.RecursoNaoEncontradoException;
import com.eniac.platpus_backend.repository.ISetor;
import com.eniac.platpus_backend.repository.IUsuarios;

import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.UUID;

@Service
public class UsuarioService {

    private final IUsuarios iUsuarios;
    private final ISetor iSetor;

    public UsuarioService(IUsuarios iUsuarios, ISetor iSetor) {
        this.iUsuarios = iUsuarios;
        this.iSetor = iSetor;
    }

    // BUSCAR SETOR
    private Setor buscarSetor(UUID setorId) {

        if (setorId == null) {
            return null;
        }

        return iSetor.findById(setorId)
                .orElseThrow(() ->
                        new RecursoNaoEncontradoException("Setor não encontrado.")
                );
    }

    // CADASTRAR USUARIO
    @Transactional
    public UsuariosResponse cadastrar(UsuariosRequest usuariosRequest) {

        if (iUsuarios.existsByRa(usuariosRequest.ra())) {
            throw new ConflitoException(
                    "Já existe um usuário cadastrado com esse RA."
            );
        }

        if (iUsuarios.existsByEmail(usuariosRequest.email())) {
            throw new ConflitoException(
                    "Já existe um usuário cadastrado com esse email."
            );
        }

        Setor setor = buscarSetor(usuariosRequest.setorId());

        Usuarios usuarios = usuariosRequest.toEntity(setor);

        Usuarios usuariosSalvo = iUsuarios.save(usuarios);

        return UsuariosResponse.fromEntity(usuariosSalvo);
    }

    // LISTAR TODOS
    public List<UsuariosResponse> listarTodos() {

        return iUsuarios.findAll()
                .stream()
                .map(UsuariosResponse::fromEntity)
                .toList();
    }

    // BUSCAR POR RA
    public UsuariosResponse buscarPorRA(String ra) {

        Usuarios usuarios = iUsuarios.findByRa(ra)
                .orElseThrow(() -> new RecursoNaoEncontradoException(
                        "Usuário não encontrado."
                ));

        return UsuariosResponse.fromEntity(usuarios);
    }

    // ATUALIZAR USUARIO
    @Transactional
    public UsuariosResponse atualizarUsuarios(
            String ra, UsuariosRequest request) {

        Usuarios usuarios = iUsuarios.findByRa(ra)
                .orElseThrow(() -> new RecursoNaoEncontradoException(
                        "Usuário não encontrado."
                ));

        // Só bloqueia se o email mudou E já pertence a outro usuário
        if (!usuarios.getEmail().equalsIgnoreCase(request.email())
                && iUsuarios.existsByEmail(request.email())) {
            throw new ConflitoException(
                    "Esse email já está cadastrado."
            );
        }

        Setor setor = buscarSetor(request.setorId());

        request.preencher(usuarios, setor);

        Usuarios usuariosAtualizado = iUsuarios.save(usuarios);

        return UsuariosResponse.fromEntity(usuariosAtualizado);
    }

    // EXCLUIR USUARIO
    @Transactional
    public void deleteUsuarios(String ra) {

        Usuarios usuarios = iUsuarios.findByRa(ra)
                .orElseThrow(() -> new RecursoNaoEncontradoException(
                        "Usuário não encontrado."
                ));

        iUsuarios.delete(usuarios);
    }
}
