package cl.duoc.foro.temas.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import cl.duoc.foro.temas.client.UsuarioClient;
import cl.duoc.foro.temas.dto.ForoDtos.ComentarioRequest;
import cl.duoc.foro.temas.dto.UsuarioRemoto;
import cl.duoc.foro.temas.exception.AccesoDenegadoException;
import cl.duoc.foro.temas.event.EventoEntidad;
import cl.duoc.foro.temas.event.TipoEvento;
import cl.duoc.foro.temas.exception.ContenidoNoDisponibleException;
import cl.duoc.foro.temas.exception.RecursoNoEncontradoException;
import cl.duoc.foro.temas.exception.ReglaNegocioException;
import cl.duoc.foro.temas.factory.ForoFactory;
import cl.duoc.foro.temas.model.Categoria;
import cl.duoc.foro.temas.model.Comentario;
import cl.duoc.foro.temas.model.EstadoContenido;
import cl.duoc.foro.temas.model.Tema;
import cl.duoc.foro.temas.repository.ComentarioRepository;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

/** Reglas del foro para comentarios. */
@ExtendWith(MockitoExtension.class)
class ComentarioServiceTest {

    @Mock
    private ComentarioRepository comentarioRepository;

    @Mock
    private TemaService temaService;

    @Mock
    private UsuarioClient usuarioClient;

    @Mock
    private ApplicationEventPublisher publicador;

    private ComentarioService servicio;
    private Tema tema;

    @BeforeEach
    void setUp() {
        servicio = new ComentarioService(comentarioRepository, temaService, usuarioClient, new ForoFactory(), publicador);
        tema = Tema.builder().id(10L).titulo("Tema").contenido("Contenido del tema")
                .categoria(new Categoria("Tecnología", "d", "cpu", "#000000")).autor(3L, "vale.soto").build();
    }

    @Test
    void comentar_temaActivo_guardaConElAliasDelAutor() {
        when(temaService.obtenerPorId(10L)).thenReturn(tema);
        when(usuarioClient.obtenerActivo(4L)).thenReturn(new UsuarioRemoto(4L, "mati.gamer", "USUARIO", true));
        when(comentarioRepository.save(any(Comentario.class))).thenAnswer(inv -> inv.getArgument(0));

        Comentario c = servicio.comentar(10L, new ComentarioRequest("  ¡Buen tema!  "), 4L);

        assertThat(c.getAutorAlias()).isEqualTo("mati.gamer");
        assertThat(c.getContenido()).isEqualTo("¡Buen tema!");
    }

    @Test
    void comentar_temaBaneado_lanzaReglaDeNegocio() {
        tema.setEstado(EstadoContenido.BANEADO);
        when(temaService.obtenerPorId(10L)).thenReturn(tema);

        assertThatThrownBy(() -> servicio.comentar(10L, new ComentarioRequest("Hola"), 4L))
                .isInstanceOf(ReglaNegocioException.class)
                .hasMessage("No se puede comentar un tema baneado");
        verify(comentarioRepository, never()).save(any());
    }

    @Test
    void listar_deTemaBaneado_lanza410() {
        tema.setEstado(EstadoContenido.BANEADO);
        when(temaService.obtenerPorId(10L)).thenReturn(tema);

        assertThatThrownBy(() -> servicio.listarDeTema(10L, false)).isInstanceOf(ContenidoNoDisponibleException.class);
    }

    @Test
    void listar_soloComentariosActivos() {
        when(temaService.obtenerPorId(10L)).thenReturn(tema);
        when(comentarioRepository.findByTemaIdAndEstadoOrderByFechaAscIdAsc(10L, EstadoContenido.ACTIVO))
                .thenReturn(List.of());

        assertThat(servicio.listarDeTema(10L, false)).isEmpty();
    }

    @Test
    void editar_comentarioAjeno_lanza403() {
        Comentario c = Comentario.builder().id(50L).tema(tema).autor(4L, "mati.gamer").contenido("Hola").build();
        when(comentarioRepository.findById(50L)).thenReturn(Optional.of(c));

        assertThatThrownBy(() -> servicio.editar(50L, new ComentarioRequest("Cambio"), 3L))
                .isInstanceOf(AccesoDenegadoException.class);
    }

    @Test
    void moderar_exigeAdminYGuardaElMotivo() {
        Comentario c = Comentario.builder().id(50L).tema(tema).autor(4L, "mati.gamer").contenido("Hola").build();
        when(comentarioRepository.findById(50L)).thenReturn(Optional.of(c));
        when(comentarioRepository.save(c)).thenReturn(c);

        servicio.moderar(50L, EstadoContenido.BANEADO, "Lenguaje ofensivo", 1L);

        verify(usuarioClient).exigirAdmin(1L);
        assertThat(c.getEstado()).isEqualTo(EstadoContenido.BANEADO);
        assertThat(c.getMotivoBaneo()).isEqualTo("Lenguaje ofensivo");
    }

    private Comentario comentarioDe(Long autorId) {
        return Comentario.builder().id(50L).tema(tema).autor(autorId, "mati.gamer").contenido("Hola").build();
    }

    @Test
    void listar_incluyendoBaneados_devuelveTodosAunqueElTemaEsteBaneado() {
        tema.setEstado(EstadoContenido.BANEADO);
        Comentario c = comentarioDe(4L);
        when(temaService.obtenerPorId(10L)).thenReturn(tema);
        when(comentarioRepository.findByTemaIdOrderByFechaAscIdAsc(10L)).thenReturn(List.of(c));

        assertThat(servicio.listarDeTema(10L, true)).containsExactly(c);
        verify(comentarioRepository, never()).findByTemaIdAndEstadoOrderByFechaAscIdAsc(any(), any());
    }

    @Test
    void listarPorEstado_exigeAdmin() {
        Comentario c = comentarioDe(4L);
        when(comentarioRepository.findByEstadoOrderByFechaDesc(EstadoContenido.BANEADO)).thenReturn(List.of(c));

        assertThat(servicio.listarPorEstado(EstadoContenido.BANEADO, 1L)).containsExactly(c);
        verify(usuarioClient).exigirAdmin(1L);
    }

    @Test
    void listarPorEstado_sinSerAdmin_lanza403() {
        when(usuarioClient.exigirAdmin(3L)).thenThrow(new AccesoDenegadoException("Esta operación requiere el rol ADMIN"));

        assertThatThrownBy(() -> servicio.listarPorEstado(EstadoContenido.BANEADO, 3L))
                .isInstanceOf(AccesoDenegadoException.class);
        verify(comentarioRepository, never()).findByEstadoOrderByFechaDesc(any());
    }

    @Test
    void obtenerPorId_inexistente_lanza404() {
        when(comentarioRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> servicio.obtenerPorId(99L))
                .isInstanceOf(RecursoNoEncontradoException.class)
                .hasMessage("No existe un comentario con ID 99");
    }

    @Test
    void comentar_publicaEventoCreado() {
        when(temaService.obtenerPorId(10L)).thenReturn(tema);
        when(usuarioClient.obtenerActivo(4L)).thenReturn(new UsuarioRemoto(4L, "mati.gamer", "USUARIO", true));
        when(comentarioRepository.save(any(Comentario.class))).thenAnswer(inv -> {
            Comentario c = inv.getArgument(0);
            c.setId(77L);
            return c;
        });

        Comentario c = servicio.comentar(10L, new ComentarioRequest("Comentario nuevo"), 4L);

        assertThat(c.getTema()).isSameAs(tema);
        ArgumentCaptor<EventoEntidad> captor = ArgumentCaptor.forClass(EventoEntidad.class);
        verify(publicador).publishEvent(captor.capture());
        assertThat(captor.getValue().tipo()).isEqualTo(TipoEvento.CREADO);
        assertThat(captor.getValue().recurso()).isEqualTo("comentario");
        assertThat(captor.getValue().id()).isEqualTo(77L);
    }

    @Test
    void editar_porElAutor_actualizaElContenido() {
        Comentario c = comentarioDe(4L);
        when(comentarioRepository.findById(50L)).thenReturn(Optional.of(c));
        when(usuarioClient.obtenerActivo(4L)).thenReturn(new UsuarioRemoto(4L, "mati.gamer", "USUARIO", true));
        when(comentarioRepository.save(c)).thenReturn(c);

        Comentario editado = servicio.editar(50L, new ComentarioRequest("  Texto corregido  "), 4L);

        assertThat(editado.getContenido()).isEqualTo("Texto corregido");
        ArgumentCaptor<EventoEntidad> captor = ArgumentCaptor.forClass(EventoEntidad.class);
        verify(publicador).publishEvent(captor.capture());
        assertThat(captor.getValue().tipo()).isEqualTo(TipoEvento.ACTUALIZADO);
    }

    @Test
    void editar_comentarioBaneado_lanzaReglaDeNegocio() {
        Comentario c = comentarioDe(4L);
        c.setEstado(EstadoContenido.BANEADO);
        when(comentarioRepository.findById(50L)).thenReturn(Optional.of(c));

        assertThatThrownBy(() -> servicio.editar(50L, new ComentarioRequest("Cambio"), 4L))
                .isInstanceOf(ReglaNegocioException.class)
                .hasMessage("No se puede editar un comentario baneado");
        verify(comentarioRepository, never()).save(any());
    }

    @Test
    void eliminar_porElAutor_noExigeAdmin() {
        when(comentarioRepository.findById(50L)).thenReturn(Optional.of(comentarioDe(4L)));
        when(comentarioRepository.existsById(50L)).thenReturn(true);

        servicio.eliminar(50L, 4L);

        verify(usuarioClient, never()).exigirAdmin(any());
        verify(comentarioRepository).deleteById(50L);
    }

    @Test
    void eliminar_porOtroUsuario_exigeAdmin() {
        when(comentarioRepository.findById(50L)).thenReturn(Optional.of(comentarioDe(4L)));
        when(comentarioRepository.existsById(50L)).thenReturn(true);

        servicio.eliminar(50L, 1L);

        verify(usuarioClient).exigirAdmin(1L);
        verify(comentarioRepository).deleteById(50L);
    }

    @Test
    void moderar_alRestaurar_borraElMotivo() {
        Comentario c = comentarioDe(4L);
        c.setEstado(EstadoContenido.BANEADO);
        c.setMotivoBaneo("Lenguaje ofensivo");
        when(comentarioRepository.findById(50L)).thenReturn(Optional.of(c));
        when(comentarioRepository.save(c)).thenReturn(c);

        Comentario restaurado = servicio.moderar(50L, EstadoContenido.ACTIVO, "ignorado", 1L);

        assertThat(restaurado.getEstado()).isEqualTo(EstadoContenido.ACTIVO);
        assertThat(restaurado.getMotivoBaneo()).isNull();
    }
}
