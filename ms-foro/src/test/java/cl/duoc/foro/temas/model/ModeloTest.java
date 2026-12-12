package cl.duoc.foro.temas.model;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDateTime;
import org.junit.jupiter.api.Test;

/** Entidades del foro y su patrón Builder. */
class ModeloTest {

    private final Categoria ciencia = new Categoria("Ciencia", "Astronomía y divulgación", "rocket-takeoff", "#3A8F8A");

    @Test
    void categoria_exponeSusDatos() {
        ciencia.setId(6L);

        assertThat(ciencia.getId()).isEqualTo(6L);
        assertThat(ciencia.getNombre()).isEqualTo("Ciencia");
        assertThat(ciencia.getDescripcion()).isEqualTo("Astronomía y divulgación");
        assertThat(ciencia.getIcono()).isEqualTo("rocket-takeoff");
        assertThat(ciencia.getColor()).isEqualTo("#3A8F8A");
    }

    @Test
    void temaBuilder_copiaTodosLosCamposYPartePorDefectoActivo() {
        LocalDateTime fecha = LocalDateTime.of(2026, 3, 1, 10, 0);

        Tema t = Tema.builder().id(9L).titulo("Exoplanetas habitables").contenido("Lo que sabemos hoy")
                .categoria(ciencia).autor(3L, "vale.soto").vistas(64).fechaCreacion(fecha).build();

        assertThat(t.getId()).isEqualTo(9L);
        assertThat(t.getTitulo()).isEqualTo("Exoplanetas habitables");
        assertThat(t.getContenido()).isEqualTo("Lo que sabemos hoy");
        assertThat(t.getCategoria()).isSameAs(ciencia);
        assertThat(t.getAutorId()).isEqualTo(3L);
        assertThat(t.getAutorAlias()).isEqualTo("vale.soto");
        assertThat(t.getVistas()).isEqualTo(64);
        assertThat(t.getFechaCreacion()).isEqualTo(fecha);
        assertThat(t.getFechaActualizacion()).isNull();
        assertThat(t.getEstado()).isEqualTo(EstadoContenido.ACTIVO);
        assertThat(t.estaBaneado()).isFalse();
    }

    @Test
    void tema_settersYBaneo() {
        Tema t = Tema.builder().titulo("Original").contenido("Original").categoria(ciencia).build();
        Categoria otra = new Categoria("Música", "Bandas", "music-note-beamed", "#2E6DB5");
        LocalDateTime ahora = LocalDateTime.now();

        t.setId(20L);
        t.setTitulo("Nuevo título");
        t.setContenido("Nuevo contenido");
        t.setCategoria(otra);
        t.setFechaActualizacion(ahora);
        t.setEstado(EstadoContenido.BANEADO);
        t.setMotivoBaneo("Spam");

        assertThat(t.getId()).isEqualTo(20L);
        assertThat(t.getTitulo()).isEqualTo("Nuevo título");
        assertThat(t.getContenido()).isEqualTo("Nuevo contenido");
        assertThat(t.getCategoria()).isSameAs(otra);
        assertThat(t.getFechaActualizacion()).isEqualTo(ahora);
        assertThat(t.estaBaneado()).isTrue();
        assertThat(t.getMotivoBaneo()).isEqualTo("Spam");
    }

    @Test
    void tema_sumarVista_conVistasNulasParteDesdeCero() {
        Tema t = Tema.builder().vistas(null).build();

        t.sumarVista();
        t.sumarVista();

        assertThat(t.getVistas()).isEqualTo(2);
    }

    @Test
    void comentarioBuilder_copiaTodosLosCampos() {
        Tema tema = Tema.builder().id(1L).categoria(ciencia).build();
        LocalDateTime fecha = LocalDateTime.of(2026, 3, 2, 12, 30);

        Comentario c = Comentario.builder().id(5L).tema(tema).autor(6L, "tomas.dev")
                .contenido("La espectroscopía está cambiando todo").fecha(fecha).build();

        assertThat(c.getId()).isEqualTo(5L);
        assertThat(c.getTema()).isSameAs(tema);
        assertThat(c.getAutorId()).isEqualTo(6L);
        assertThat(c.getAutorAlias()).isEqualTo("tomas.dev");
        assertThat(c.getContenido()).isEqualTo("La espectroscopía está cambiando todo");
        assertThat(c.getFecha()).isEqualTo(fecha);
        assertThat(c.getEstado()).isEqualTo(EstadoContenido.ACTIVO);
        assertThat(c.getMotivoBaneo()).isNull();
        assertThat(c.estaBaneado()).isFalse();
    }

    @Test
    void comentario_settersYBaneo() {
        Comentario c = Comentario.builder().contenido("Texto").build();

        c.setId(8L);
        c.setContenido("Texto editado");
        c.setEstado(EstadoContenido.BANEADO);
        c.setMotivoBaneo("Lenguaje ofensivo");

        assertThat(c.getId()).isEqualTo(8L);
        assertThat(c.getContenido()).isEqualTo("Texto editado");
        assertThat(c.estaBaneado()).isTrue();
        assertThat(c.getMotivoBaneo()).isEqualTo("Lenguaje ofensivo");
        assertThat(c.getFecha()).isNotNull();
    }
}
