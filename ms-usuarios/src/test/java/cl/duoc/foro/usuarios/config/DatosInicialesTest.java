package cl.duoc.foro.usuarios.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import cl.duoc.foro.usuarios.model.Rol;
import cl.duoc.foro.usuarios.model.Usuario;
import cl.duoc.foro.usuarios.repository.RolRepository;
import cl.duoc.foro.usuarios.repository.UsuarioRepository;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

/** Carga inicial de roles y usuarios de prueba (sin base de datos: repositorios simulados). */
@ExtendWith(MockitoExtension.class)
class DatosInicialesTest {

    @Mock
    private RolRepository rolRepository;

    @Mock
    private UsuarioRepository usuarioRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    private DatosIniciales datosIniciales;

    @BeforeEach
    void setUp() {
        datosIniciales = new DatosIniciales(rolRepository, usuarioRepository, passwordEncoder, "Admin#2025", "Foro#2025");
    }

    @Test
    void run_conTablasVacias_creaLosRolesYLosSeisUsuarios() {
        Rol admin = new Rol(Rol.ADMIN, "Admin");
        Rol usuario = new Rol(Rol.USUARIO, "Usuario");
        when(rolRepository.count()).thenReturn(0L);
        when(usuarioRepository.count()).thenReturn(0L);
        when(rolRepository.findByNombreIgnoreCase(Rol.ADMIN)).thenReturn(Optional.of(admin));
        when(rolRepository.findByNombreIgnoreCase(Rol.USUARIO)).thenReturn(Optional.of(usuario));
        when(passwordEncoder.encode("Admin#2025")).thenReturn("hash-admin");
        when(passwordEncoder.encode("Foro#2025")).thenReturn("hash-usuario");

        datosIniciales.run();

        ArgumentCaptor<Rol> rolesGuardados = ArgumentCaptor.forClass(Rol.class);
        verify(rolRepository, times(2)).save(rolesGuardados.capture());
        assertThat(rolesGuardados.getAllValues()).extracting(Rol::getNombre)
                .containsExactly(Rol.ADMIN, Rol.USUARIO);

        ArgumentCaptor<Usuario> usuariosGuardados = ArgumentCaptor.forClass(Usuario.class);
        verify(usuarioRepository, times(6)).save(usuariosGuardados.capture());
        List<Usuario> usuarios = usuariosGuardados.getAllValues();
        assertThat(usuarios).extracting(Usuario::getAlias)
                .containsExactly("camila.admin", "diego.mod", "vale.soto", "mati.gamer", "fer.cine", "tomas.dev");
        assertThat(usuarios).filteredOn(Usuario::esAdmin).hasSize(2)
                .allSatisfy(u -> assertThat(u.getPasswordHash()).isEqualTo("hash-admin"));
        assertThat(usuarios).filteredOn(u -> !u.esAdmin()).hasSize(4)
                .allSatisfy(u -> assertThat(u.getPasswordHash()).isEqualTo("hash-usuario"));
        assertThat(usuarios).allSatisfy(u -> assertThat(u.getActivo()).isTrue());
        assertThat(usuarios.get(5).getBiografia()).isNull();
    }

    @Test
    void run_conDatosYaCargados_noGuardaNada() {
        when(rolRepository.count()).thenReturn(2L);
        when(usuarioRepository.count()).thenReturn(6L);

        datosIniciales.run();

        verify(rolRepository, never()).save(any());
        verify(usuarioRepository, never()).save(any());
        verify(passwordEncoder, never()).encode(anyString());
    }

    @Test
    void run_conRolesCargadosPeroSinUsuarios_soloCreaLosUsuarios() {
        when(rolRepository.count()).thenReturn(2L);
        when(usuarioRepository.count()).thenReturn(0L);
        when(rolRepository.findByNombreIgnoreCase(Rol.ADMIN)).thenReturn(Optional.of(new Rol(Rol.ADMIN, "Admin")));
        when(rolRepository.findByNombreIgnoreCase(Rol.USUARIO)).thenReturn(Optional.of(new Rol(Rol.USUARIO, "Usuario")));
        when(passwordEncoder.encode(anyString())).thenReturn("hash");

        datosIniciales.run();

        verify(rolRepository, never()).save(any());
        verify(usuarioRepository, times(6)).save(any(Usuario.class));
    }
}
