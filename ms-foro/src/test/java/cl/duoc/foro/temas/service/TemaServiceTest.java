package cl.duoc.foro.temas.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import cl.duoc.foro.temas.client.UsuarioClient;
import cl.duoc.foro.temas.dto.ForoDtos.TemaRequest;
import cl.duoc.foro.temas.dto.UsuarioRemoto;
import cl.duoc.foro.temas.event.EventoEntidad;
import cl.duoc.foro.temas.event.TipoEvento;
import cl.duoc.foro.temas.exception.AccesoDenegadoException;
import cl.duoc.foro.temas.exception.ContenidoNoDisponibleException;
import cl.duoc.foro.temas.exception.RecursoNoEncontradoException;
import cl.duoc.foro.temas.exception.ReglaNegocioException;
import cl.duoc.foro.temas.factory.ForoFactory;
import cl.duoc.foro.temas.model.Categoria;
import cl.duoc.foro.temas.model.EstadoContenido;
import cl.duoc.foro.temas.model.Tema;
import cl.duoc.foro.temas.repository.CategoriaRepository;
import cl.duoc.foro.temas.repository.ComentarioRepository;
import cl.duoc.foro.temas.repository.TemaRepository;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

/** Reglas del foro para temas: publicación, autoría, visitas, baneo y eventos (Observer). */
@ExtendWith(MockitoExtension.class)
class TemaServiceTest {

    @Mock
    private TemaRepository temaRepository;

    @Mock
    private CategoriaRepository categoriaRepository;

    @Mock
    private ComentarioRepository comentarioRepository;

    @Mock
    private UsuarioClient usuarioClient;

    @Mock
    private ApplicationEventPublisher publicador;

    private TemaService servicio;
    private final Categoria tecnologia = new Categoria("Tecnología", "Todo lo digital", "cpu", "#2F6F5E");

    @BeforeEach
    void setUp() {
        servicio = new TemaService(temaRepository, categoriaRepository, comentarioRepository, usuarioClient,
                new ForoFactory(), publicador);
    }

    private Tema tema(Long autorId) {
        return Tema.builder().id(10L).titulo("Título del tema").contenido("Contenido suficiente del tema")
                .categoria(tecnologia).autor(autorId, "vale.soto").build();
    }

    @Test
    void publicar_usaElAliasDeMsUsuariosYPublicaEventoCreado() {
        when(usuarioClient.obtenerActivo(3L)).thenReturn(new UsuarioRemoto(3L, "vale.soto", "USUARIO", true));
        when(categoriaRepository.findById(1L)).thenReturn(Optional.of(tecnologia));
        when(temaRepository.save(any(Tema.class))).thenAnswer(inv -> {
            Tema t = inv.getArgument(0);
            t.setId(20L);
            return t;
        });

        Tema t = servicio.publicar(new TemaRequest("  ¿Angular o React?  ", "Contenido de prueba suficiente", 1L), 3L);

        assertThat(t.getAutorAlias()).isEqualTo("vale.soto");
        assertThat(t.getTitulo()).isEqualTo("¿Angular o React?");
        assertThat(t.getEstado()).isEqualTo(EstadoContenido.ACTIVO);
        ArgumentCaptor<EventoEntidad> captor = ArgumentCaptor.forClass(EventoEntidad.class);
        verify(publicador).publishEvent(captor.capture());
        assertThat(captor.getValue().tipo()).isEqualTo(TipoEvento.CREADO);
    }

    @Test
    void ver_sumaUnaVisita() {
        Tema t = tema(3L);
        when(temaRepository.findById(10L)).thenReturn(Optional.of(t));
        when(temaRepository.save(t)).thenReturn(t);

        assertThat(servicio.ver(10L).getVistas()).isEqualTo(1);
    }

    @Test
    void ver_temaBaneado_lanza410YNoSumaVisitas() {
        Tema t = tema(3L);
        t.setEstado(EstadoContenido.BANEADO);
        t.setMotivoBaneo("Spam");
        when(temaRepository.findById(10L)).thenReturn(Optional.of(t));

        assertThatThrownBy(() -> servicio.ver(10L))
                .isInstanceOf(ContenidoNoDisponibleException.class)
                .hasMessageContaining("Spam");
        verify(temaRepository, never()).save(any());
    }

    @Test
    void editar_temaAjeno_lanza403() {
        when(temaRepository.findById(10L)).thenReturn(Optional.of(tema(3L)));

        assertThatThrownBy(() -> servicio.editar(10L, new TemaRequest("Nuevo título largo", "Contenido nuevo suficiente", 1L), 4L))
                .isInstanceOf(AccesoDenegadoException.class);
    }

    @Test
    void editar_temaBaneado_lanzaReglaDeNegocio() {
        Tema t = tema(3L);
        t.setEstado(EstadoContenido.BANEADO);
        when(temaRepository.findById(10L)).thenReturn(Optional.of(t));

        assertThatThrownBy(() -> servicio.editar(10L, new TemaRequest("Nuevo título largo", "Contenido nuevo suficiente", 1L), 3L))
                .isInstanceOf(ReglaNegocioException.class);
    }

    @Test
    void eliminar_porOtroUsuario_exigeAdmin() {
        when(temaRepository.findById(10L)).thenReturn(Optional.of(tema(3L)));
        when(usuarioClient.exigirAdmin(4L)).thenThrow(new AccesoDenegadoException("Esta operación requiere el rol ADMIN"));

        assertThatThrownBy(() -> servicio.eliminar(10L, 4L)).isInstanceOf(AccesoDenegadoException.class);
        verify(temaRepository, never()).deleteById(any());
    }

    @Test
    void eliminar_porElAutor_borraComentariosYTema() {
        when(temaRepository.findById(10L)).thenReturn(Optional.of(tema(3L)));
        when(temaRepository.existsById(10L)).thenReturn(true);

        servicio.eliminar(10L, 3L);

        verify(comentarioRepository).deleteByTemaId(10L);
        verify(temaRepository).deleteById(10L);
    }

    @Test
    void moderar_baneaConMotivoYAlRestaurarLoBorra() {
        Tema t = tema(3L);
        when(temaRepository.findById(10L)).thenReturn(Optional.of(t));
        when(temaRepository.save(t)).thenReturn(t);

        servicio.moderar(10L, EstadoContenido.BANEADO, "Spam", 1L);
        assertThat(t.getEstado()).isEqualTo(EstadoContenido.BANEADO);
        assertThat(t.getMotivoBaneo()).isEqualTo("Spam");

        servicio.moderar(10L, EstadoContenido.ACTIVO, null, 1L);
        assertThat(t.getMotivoBaneo()).isNull();
        verify(usuarioClient, org.mockito.Mockito.times(2)).exigirAdmin(1L);
    }

    @Test
    void buscarBaneados_sinSolicitante_lanza403() {
        assertThatThrownBy(() -> servicio.buscar(null, null, null, EstadoContenido.BANEADO, null))
                .isInstanceOf(AccesoDenegadoException.class);
    }

    @Test
    void buscarBaneados_propiosDelAutor_noExigeAdmin() {
        servicio.buscar(null, null, 4L, EstadoContenido.BANEADO, 4L);

        verify(usuarioClient, never()).exigirAdmin(any());
        verify(temaRepository).buscar(null, null, 4L, EstadoContenido.BANEADO);
    }

    @Test
    void buscarBaneados_deOtroAutor_exigeAdmin() {
        servicio.buscar(null, null, 4L, EstadoContenido.BANEADO, 3L);

        verify(usuarioClient).exigirAdmin(3L);
    }

    @Test
    void buscar_sinEstado_usaActivosYRecortaElTexto() {
        Tema t = tema(3L);
        when(temaRepository.buscar("angular", 1L, null, EstadoContenido.ACTIVO)).thenReturn(List.of(t));

        assertThat(servicio.buscar("  angular  ", 1L, null, null, null)).containsExactly(t);
        verify(usuarioClient, never()).exigirAdmin(any());
    }

    @Test
    void buscar_conTextoEnBlanco_noFiltraPorTexto() {
        servicio.buscar("   ", null, null, EstadoContenido.ACTIVO, null);

        verify(temaRepository).buscar(null, null, null, EstadoContenido.ACTIVO);
    }

    @Test
    void listar_devuelveTodosLosTemas() {
        Tema t = tema(3L);
        when(temaRepository.findAll()).thenReturn(List.of(t));

        assertThat(servicio.listar()).containsExactly(t);
    }

    @Test
    void obtenerPorId_inexistente_lanza404() {
        when(temaRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> servicio.obtenerPorId(99L))
                .isInstanceOf(RecursoNoEncontradoException.class)
                .hasMessage("No existe un tema con ID 99");
    }

    @Test
    void contarComentarios_cuentaSoloLosActivos() {
        when(comentarioRepository.countByTemaIdAndEstado(10L, EstadoContenido.ACTIVO)).thenReturn(4L);

        assertThat(servicio.contarComentarios(10L)).isEqualTo(4L);
    }

    @Test
    void publicar_conCategoriaInexistente_lanza404YNoGuarda() {
        when(usuarioClient.obtenerActivo(3L)).thenReturn(new UsuarioRemoto(3L, "vale.soto", "USUARIO", true));
        when(categoriaRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> servicio.publicar(new TemaRequest("Título del tema", "Contenido suficiente del tema", 99L), 3L))
                .isInstanceOf(RecursoNoEncontradoException.class)
                .hasMessage("No existe un categoría con ID 99");
        verify(temaRepository, never()).save(any());
        verify(publicador, never()).publishEvent(any());
    }

    @Test
    void editar_porElAutor_actualizaLosDatosYPublicaEventoActualizado() {
        Tema t = tema(3L);
        Categoria ciencia = new Categoria("Ciencia", "Divulgación", "rocket-takeoff", "#3A8F8A");
        when(temaRepository.findById(10L)).thenReturn(Optional.of(t));
        when(usuarioClient.obtenerActivo(3L)).thenReturn(new UsuarioRemoto(3L, "vale.soto", "USUARIO", true));
        when(categoriaRepository.findById(6L)).thenReturn(Optional.of(ciencia));
        when(temaRepository.save(t)).thenReturn(t);

        Tema editado = servicio.editar(10L, new TemaRequest("  Nuevo título largo  ", " Contenido nuevo suficiente ", 6L), 3L);

        assertThat(editado.getTitulo()).isEqualTo("Nuevo título largo");
        assertThat(editado.getContenido()).isEqualTo("Contenido nuevo suficiente");
        assertThat(editado.getCategoria()).isSameAs(ciencia);
        assertThat(editado.getFechaActualizacion()).isNotNull();
        ArgumentCaptor<EventoEntidad> captor = ArgumentCaptor.forClass(EventoEntidad.class);
        verify(publicador).publishEvent(captor.capture());
        assertThat(captor.getValue().tipo()).isEqualTo(TipoEvento.ACTUALIZADO);
        assertThat(captor.getValue().recurso()).isEqualTo("tema");
        assertThat(captor.getValue().id()).isEqualTo(10L);
    }

    @Test
    void eliminar_porAdmin_borraYPublicaEventoEliminado() {
        when(temaRepository.findById(10L)).thenReturn(Optional.of(tema(3L)));
        when(usuarioClient.exigirAdmin(1L)).thenReturn(new UsuarioRemoto(1L, "camila.admin", "ADMIN", true));
        when(temaRepository.existsById(10L)).thenReturn(true);

        servicio.eliminar(10L, 1L);

        verify(temaRepository).deleteById(10L);
        ArgumentCaptor<EventoEntidad> captor = ArgumentCaptor.forClass(EventoEntidad.class);
        verify(publicador).publishEvent(captor.capture());
        assertThat(captor.getValue().tipo()).isEqualTo(TipoEvento.ELIMINADO);
    }

    @Test
    void eliminar_temaQueYaNoExiste_lanza404() {
        when(temaRepository.findById(10L)).thenReturn(Optional.of(tema(3L)));
        when(temaRepository.existsById(10L)).thenReturn(false);

        assertThatThrownBy(() -> servicio.eliminar(10L, 3L)).isInstanceOf(RecursoNoEncontradoException.class);
        verify(temaRepository, never()).deleteById(any());
        verify(publicador, never()).publishEvent(any());
    }

    @Test
    void moderar_porUsuarioNoAdmin_lanza403YNoGuarda() {
        when(usuarioClient.exigirAdmin(3L)).thenThrow(new AccesoDenegadoException("Esta operación requiere el rol ADMIN"));

        assertThatThrownBy(() -> servicio.moderar(10L, EstadoContenido.BANEADO, "Spam", 3L))
                .isInstanceOf(AccesoDenegadoException.class);
        verify(temaRepository, never()).save(any());
    }
}
