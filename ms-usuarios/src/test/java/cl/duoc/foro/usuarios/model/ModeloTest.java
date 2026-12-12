package cl.duoc.foro.usuarios.model;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDateTime;
import org.junit.jupiter.api.Test;

/** Entidades Usuario (patrón Builder) y Rol. */
class ModeloTest {

    @Test
    void rol_exponeSusDatosYReconoceAlAdmin() {
        Rol admin = new Rol(Rol.ADMIN, "Administra el foro");
        admin.setId(1L);
        Rol usuario = new Rol(Rol.USUARIO, "Participa en el foro");

        assertThat(admin.getId()).isEqualTo(1L);
        assertThat(admin.getNombre()).isEqualTo("ADMIN");
        assertThat(admin.getDescripcion()).isEqualTo("Administra el foro");
        assertThat(admin.esAdmin()).isTrue();
        assertThat(usuario.esAdmin()).isFalse();
    }

    @Test
    void rol_constructorProtegidoParaJpa() {
        Rol rol = new Rol();

        assertThat(rol.getNombre()).isNull();
        assertThat(rol.esAdmin()).isFalse();
    }

    @Test
    void builder_asignaTodosLosCampos() {
        LocalDateTime fecha = LocalDateTime.of(2025, 1, 15, 10, 30);
        Rol rol = new Rol(Rol.USUARIO, "Usuario");

        Usuario u = Usuario.builder().id(5L).nombre("Ana").alias("ana").email("ana@correo.cl")
                .passwordHash("hash").rol(rol).activo(false).biografia("Bio").fechaRegistro(fecha).build();

        assertThat(u.getId()).isEqualTo(5L);
        assertThat(u.getNombre()).isEqualTo("Ana");
        assertThat(u.getAlias()).isEqualTo("ana");
        assertThat(u.getEmail()).isEqualTo("ana@correo.cl");
        assertThat(u.getPasswordHash()).isEqualTo("hash");
        assertThat(u.getRol()).isSameAs(rol);
        assertThat(u.getActivo()).isFalse();
        assertThat(u.getBiografia()).isEqualTo("Bio");
        assertThat(u.getFechaRegistro()).isEqualTo(fecha);
        assertThat(u.getCodigoRecuperacion()).isNull();
    }

    @Test
    void builder_porDefectoQuedaActivoYConFechaDeRegistro() {
        Usuario u = Usuario.builder().nombre("Ana").build();

        assertThat(u.getActivo()).isTrue();
        assertThat(u.getFechaRegistro()).isNotNull();
    }

    @Test
    void setters_modificanElUsuario() {
        Usuario u = new Usuario();
        LocalDateTime ahora = LocalDateTime.now();

        u.setFechaRegistro(ahora);
        u.setCodigoRecuperacion("123456");
        u.setCodigoExpira(ahora.plusMinutes(15));

        assertThat(u.getFechaRegistro()).isEqualTo(ahora);
        assertThat(u.getCodigoRecuperacion()).isEqualTo("123456");
        assertThat(u.getCodigoExpira()).isEqualTo(ahora.plusMinutes(15));
    }

    @Test
    void esAdmin_dependeDelRol() {
        Usuario sinRol = Usuario.builder().build();
        Usuario admin = Usuario.builder().rol(new Rol(Rol.ADMIN, "Admin")).build();
        Usuario normal = Usuario.builder().rol(new Rol(Rol.USUARIO, "Usuario")).build();

        assertThat(sinRol.esAdmin()).isFalse();
        assertThat(admin.esAdmin()).isTrue();
        assertThat(normal.esAdmin()).isFalse();
    }
}
