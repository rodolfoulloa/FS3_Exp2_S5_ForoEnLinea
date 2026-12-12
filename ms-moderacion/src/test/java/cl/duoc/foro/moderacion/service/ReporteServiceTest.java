package cl.duoc.foro.moderacion.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import cl.duoc.foro.moderacion.client.UsuarioClient;
import cl.duoc.foro.moderacion.dto.ModeracionDtos.ContenidoRemoto;
import cl.duoc.foro.moderacion.event.EventoEntidad;
import cl.duoc.foro.moderacion.event.TipoEvento;
import cl.duoc.foro.moderacion.exception.AccesoDenegadoException;
import cl.duoc.foro.moderacion.dto.ModeracionDtos.ReporteRequest;
import cl.duoc.foro.moderacion.dto.ModeracionDtos.UsuarioRemoto;
import cl.duoc.foro.moderacion.exception.ConflictoException;
import cl.duoc.foro.moderacion.exception.RecursoNoEncontradoException;
import cl.duoc.foro.moderacion.exception.ReglaNegocioException;
import cl.duoc.foro.moderacion.factory.ModeracionFactory;
import cl.duoc.foro.moderacion.model.Enums.EstadoReporte;
import cl.duoc.foro.moderacion.model.Enums.MotivoReporte;
import cl.duoc.foro.moderacion.model.Enums.TipoContenido;
import cl.duoc.foro.moderacion.model.Reporte;
import cl.duoc.foro.moderacion.repository.ReporteRepository;
import cl.duoc.foro.moderacion.strategy.ModeracionStrategy;
import cl.duoc.foro.moderacion.strategy.ModeracionStrategyResolver;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

/** Reglas de los reportes de contenido. */
@ExtendWith(MockitoExtension.class)
class ReporteServiceTest {

    @Mock
    private ReporteRepository reporteRepository;

    @Mock
    private UsuarioClient usuarioClient;

    @Mock
    private ModeracionStrategy estrategiaTema;

    @Mock
    private ApplicationEventPublisher publicador;

    private ReporteService servicio;
    private final UsuarioRemoto vale = new UsuarioRemoto(3L, "vale.soto", "USUARIO", true);
    private final ReporteRequest request = new ReporteRequest(TipoContenido.TEMA, 20L, MotivoReporte.SPAM, null);

    @BeforeEach
    void setUp() {
        when(estrategiaTema.tipo()).thenReturn(TipoContenido.TEMA);
        servicio = new ReporteService(reporteRepository, usuarioClient,
                new ModeracionStrategyResolver(List.of(estrategiaTema)), new ModeracionFactory(), publicador);
    }

    private ContenidoRemoto tema(Long autorId, String estado) {
        return new ContenidoRemoto(20L, "OFERTA: compra seguidores", "Texto", autorId, "mati.gamer", estado, null);
    }

    @Test
    void reportar_guardaElReportePendienteConElResumen() {
        when(usuarioClient.obtenerActivo(3L)).thenReturn(vale);
        when(estrategiaTema.obtener(20L)).thenReturn(tema(4L, "ACTIVO"));
        when(reporteRepository.save(any(Reporte.class))).thenAnswer(inv -> inv.getArgument(0));

        Reporte r = servicio.reportar(request, 3L);

        assertThat(r.getEstado()).isEqualTo(EstadoReporte.PENDIENTE);
        assertThat(r.getResumenContenido()).isEqualTo("OFERTA: compra seguidores");
        assertThat(r.getReportanteAlias()).isEqualTo("vale.soto");
    }

    @Test
    void reportar_contenidoPropio_lanzaReglaDeNegocio() {
        when(usuarioClient.obtenerActivo(3L)).thenReturn(vale);
        when(estrategiaTema.obtener(20L)).thenReturn(tema(3L, "ACTIVO"));

        assertThatThrownBy(() -> servicio.reportar(request, 3L)).hasMessage("No puede reportar su propio contenido");
    }

    @Test
    void reportar_contenidoBaneado_lanzaReglaDeNegocio() {
        when(usuarioClient.obtenerActivo(3L)).thenReturn(vale);
        when(estrategiaTema.obtener(20L)).thenReturn(tema(4L, "BANEADO"));

        assertThatThrownBy(() -> servicio.reportar(request, 3L)).isInstanceOf(ReglaNegocioException.class);
    }

    @Test
    void reportar_dosVecesElMismoContenido_lanza409() {
        when(usuarioClient.obtenerActivo(3L)).thenReturn(vale);
        when(estrategiaTema.obtener(20L)).thenReturn(tema(4L, "ACTIVO"));
        when(reporteRepository.existsByTipoContenidoAndContenidoIdAndReportanteIdAndEstado(
                TipoContenido.TEMA, 20L, 3L, EstadoReporte.PENDIENTE)).thenReturn(true);

        assertThatThrownBy(() -> servicio.reportar(request, 3L)).isInstanceOf(ConflictoException.class);
        verify(reporteRepository, never()).save(any());
    }

    @Test
    void descartar_reporteYaResuelto_lanzaReglaDeNegocio() {
        Reporte r = Reporte.builder().contenido(TipoContenido.TEMA, 20L, "x").motivo(MotivoReporte.SPAM, null)
                .reportante(3L, "vale.soto").build();
        r.cerrar(EstadoReporte.RESUELTO, "camila.admin", "Baneado");
        when(usuarioClient.exigirAdmin(1L)).thenReturn(new UsuarioRemoto(1L, "camila.admin", "ADMIN", true));
        when(reporteRepository.findById(9L)).thenReturn(Optional.of(r));

        assertThatThrownBy(() -> servicio.descartar(9L, "No incumple", 1L)).hasMessage("El reporte ya fue resuelto");
    }

    @Test
    void resolverPendientes_cierraTodosLosReportesDelContenido() {
        Reporte r1 = Reporte.builder().contenido(TipoContenido.TEMA, 20L, "x").motivo(MotivoReporte.SPAM, null)
                .reportante(3L, "vale.soto").build();
        Reporte r2 = Reporte.builder().contenido(TipoContenido.TEMA, 20L, "x").motivo(MotivoReporte.ACOSO, null)
                .reportante(5L, "fer.cine").build();
        when(reporteRepository.findByTipoContenidoAndContenidoIdAndEstado(TipoContenido.TEMA, 20L, EstadoReporte.PENDIENTE))
                .thenReturn(List.of(r1, r2));

        int resueltos = servicio.resolverPendientes(TipoContenido.TEMA, 20L, "camila.admin", "Baneado");

        assertThat(resueltos).isEqualTo(2);
        assertThat(List.of(r1, r2)).allMatch(r -> r.getEstado() == EstadoReporte.RESUELTO
                && "camila.admin".equals(r.getResueltoPorAlias()));
    }

    private final UsuarioRemoto camila = new UsuarioRemoto(1L, "camila.admin", "ADMIN", true);

    private Reporte pendiente(Long id) {
        return Reporte.builder().id(id).contenido(TipoContenido.TEMA, 20L, "OFERTA").motivo(MotivoReporte.SPAM, "Vende")
                .reportante(3L, "vale.soto").build();
    }

    @Test
    void reportar_normalizaElDetalleYPublicaElEventoDeCreacion() {
        when(usuarioClient.obtenerActivo(3L)).thenReturn(vale);
        when(estrategiaTema.obtener(20L)).thenReturn(tema(4L, "ACTIVO"));
        when(reporteRepository.save(any(Reporte.class))).thenAnswer(inv -> {
            Reporte r = inv.getArgument(0);
            r.setId(15L);
            return r;
        });

        Reporte r = servicio.reportar(new ReporteRequest(TipoContenido.TEMA, 20L, MotivoReporte.OTRO,
                "  Debería ir en otra categoría  "), 3L);

        assertThat(r.getDetalle()).isEqualTo("Debería ir en otra categoría");
        ArgumentCaptor<EventoEntidad> evento = ArgumentCaptor.forClass(EventoEntidad.class);
        verify(publicador).publishEvent(evento.capture());
        assertThat(evento.getValue().tipo()).isEqualTo(TipoEvento.CREADO);
        assertThat(evento.getValue().recurso()).isEqualTo("reporte");
        assertThat(evento.getValue().id()).isEqualTo(15L);
    }

    @Test
    void reportar_usuarioDesactivado_noConsultaElForo() {
        when(usuarioClient.obtenerActivo(3L)).thenThrow(new AccesoDenegadoException("La cuenta vale.soto está desactivada"));

        assertThatThrownBy(() -> servicio.reportar(request, 3L)).isInstanceOf(AccesoDenegadoException.class);
        verify(estrategiaTema, never()).obtener(any());
    }

    @Test
    void listar_sinEstado_devuelveTodaLaBandeja() {
        when(usuarioClient.exigirAdmin(1L)).thenReturn(camila);
        when(reporteRepository.findAllByOrderByFechaDesc()).thenReturn(List.of(pendiente(1L), pendiente(2L)));

        assertThat(servicio.listar(null, 1L)).hasSize(2);
        verify(reporteRepository, never()).findByEstadoOrderByFechaDesc(any());
    }

    @Test
    void listar_conEstado_filtraLaBandeja() {
        when(usuarioClient.exigirAdmin(1L)).thenReturn(camila);
        when(reporteRepository.findByEstadoOrderByFechaDesc(EstadoReporte.PENDIENTE)).thenReturn(List.of(pendiente(1L)));

        List<Reporte> reportes = servicio.listar(EstadoReporte.PENDIENTE, 1L);

        assertThat(reportes).extracting(Reporte::getId).containsExactly(1L);
        verify(reporteRepository, never()).findAllByOrderByFechaDesc();
    }

    @Test
    void listar_sinSerAdmin_noConsultaLaBandeja() {
        when(usuarioClient.exigirAdmin(3L)).thenThrow(new AccesoDenegadoException("Esta operación requiere el rol ADMIN"));

        assertThatThrownBy(() -> servicio.listar(null, 3L)).isInstanceOf(AccesoDenegadoException.class);
        verify(reporteRepository, never()).findAllByOrderByFechaDesc();
    }

    @Test
    void obtener_comoAdmin_devuelveElReporte() {
        when(usuarioClient.exigirAdmin(1L)).thenReturn(camila);
        when(reporteRepository.findById(7L)).thenReturn(Optional.of(pendiente(7L)));

        Reporte r = servicio.obtener(7L, 1L);

        assertThat(r.getId()).isEqualTo(7L);
        assertThat(r.getMotivo()).isEqualTo(MotivoReporte.SPAM);
    }

    @Test
    void obtener_reporteInexistente_lanza404() {
        when(usuarioClient.exigirAdmin(1L)).thenReturn(camila);
        when(reporteRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> servicio.obtener(99L, 1L))
                .isInstanceOf(RecursoNoEncontradoException.class)
                .hasMessage("No existe un reporte con ID 99");
    }

    @Test
    void descartar_reportePendiente_loCierraYNotifica() {
        Reporte r = pendiente(9L);
        when(usuarioClient.exigirAdmin(1L)).thenReturn(camila);
        when(reporteRepository.findById(9L)).thenReturn(Optional.of(r));
        when(reporteRepository.save(r)).thenReturn(r);

        Reporte descartado = servicio.descartar(9L, "  No incumple las normas  ", 1L);

        assertThat(descartado.getEstado()).isEqualTo(EstadoReporte.DESCARTADO);
        assertThat(descartado.estaPendiente()).isFalse();
        assertThat(descartado.getResueltoPorAlias()).isEqualTo("camila.admin");
        assertThat(descartado.getResolucion()).isEqualTo("No incumple las normas");
        assertThat(descartado.getFechaResolucion()).isNotNull();
        ArgumentCaptor<EventoEntidad> evento = ArgumentCaptor.forClass(EventoEntidad.class);
        verify(publicador).publishEvent(evento.capture());
        assertThat(evento.getValue().tipo()).isEqualTo(TipoEvento.ACTUALIZADO);
        assertThat(evento.getValue().id()).isEqualTo(9L);
    }

    @Test
    void resolverPendientes_sinReportes_devuelveCeroYNoNotifica() {
        when(reporteRepository.findByTipoContenidoAndContenidoIdAndEstado(TipoContenido.TEMA, 20L, EstadoReporte.PENDIENTE))
                .thenReturn(List.of());

        assertThat(servicio.resolverPendientes(TipoContenido.TEMA, 20L, "camila.admin", "Baneado")).isZero();
        verify(reporteRepository, never()).save(any());
        verify(publicador, never()).publishEvent(any(Object.class));
    }

    @Test
    void contarPorEstado_delegaEnElRepositorio() {
        when(reporteRepository.countByEstado(EstadoReporte.RESUELTO)).thenReturn(4L);

        assertThat(servicio.contarPorEstado(EstadoReporte.RESUELTO)).isEqualTo(4L);
    }

    // ===== CRUD heredado de AbstractCrudService (patrón Template Method) =====

    @Test
    void crudListar_devuelveTodosLosReportes() {
        when(reporteRepository.findAll()).thenReturn(List.of(pendiente(1L)));

        assertThat(servicio.listar()).hasSize(1);
    }

    @Test
    void crudCrear_ignoraElIdRecibidoYNotifica() {
        Reporte nuevo = pendiente(50L);
        when(reporteRepository.save(nuevo)).thenAnswer(inv -> {
            Reporte r = inv.getArgument(0);
            r.setId(r.getId() == null ? 3L : -1L);
            return r;
        });

        Reporte creado = servicio.crear(nuevo);

        assertThat(creado.getId()).isEqualTo(3L);
        verify(publicador).publishEvent(any(EventoEntidad.class));
    }

    @Test
    void crudActualizar_copiaSoloElDetalle() {
        Reporte existente = pendiente(7L);
        Reporte datos = Reporte.builder().contenido(TipoContenido.COMENTARIO, 99L, "Otro")
                .motivo(MotivoReporte.ACOSO, "Nuevo detalle").reportante(8L, "otro.user").build();
        when(reporteRepository.findById(7L)).thenReturn(Optional.of(existente));
        when(reporteRepository.save(existente)).thenReturn(existente);

        Reporte actualizado = servicio.actualizar(7L, datos);

        assertThat(actualizado.getDetalle()).isEqualTo("Nuevo detalle");
        assertThat(actualizado.getTipoContenido()).isEqualTo(TipoContenido.TEMA);
        assertThat(actualizado.getContenidoId()).isEqualTo(20L);
        assertThat(actualizado.getReportanteId()).isEqualTo(3L);
        verify(publicador).publishEvent(any(EventoEntidad.class));
    }

    @Test
    void crudEliminar_existente_loBorraYNotifica() {
        when(reporteRepository.existsById(7L)).thenReturn(true);

        servicio.eliminar(7L);

        verify(reporteRepository).deleteById(7L);
        ArgumentCaptor<EventoEntidad> evento = ArgumentCaptor.forClass(EventoEntidad.class);
        verify(publicador).publishEvent(evento.capture());
        assertThat(evento.getValue().tipo()).isEqualTo(TipoEvento.ELIMINADO);
    }

    @Test
    void crudEliminar_inexistente_lanza404() {
        when(reporteRepository.existsById(99L)).thenReturn(false);

        assertThatThrownBy(() -> servicio.eliminar(99L)).isInstanceOf(RecursoNoEncontradoException.class);
        verify(reporteRepository, never()).deleteById(any());
    }
}
