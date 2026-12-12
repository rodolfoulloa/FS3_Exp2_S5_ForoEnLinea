package cl.duoc.foro.moderacion.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import cl.duoc.foro.moderacion.model.AccionModeracion;
import cl.duoc.foro.moderacion.model.Enums.EstadoReporte;
import cl.duoc.foro.moderacion.model.Enums.MotivoReporte;
import cl.duoc.foro.moderacion.model.Enums.TipoAccion;
import cl.duoc.foro.moderacion.model.Enums.TipoContenido;
import cl.duoc.foro.moderacion.model.Reporte;
import cl.duoc.foro.moderacion.repository.AccionModeracionRepository;
import cl.duoc.foro.moderacion.repository.ReporteRepository;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

/** Carga del historial inicial de moderación sin base de datos (repositorios simulados). */
@ExtendWith(MockitoExtension.class)
class DatosInicialesTest {

    @Mock
    private ReporteRepository reporteRepository;

    @Mock
    private AccionModeracionRepository accionRepository;

    private DatosIniciales datos;

    @BeforeEach
    void setUp() {
        datos = new DatosIniciales(reporteRepository, accionRepository);
    }

    @Test
    void conTablasVacias_cargaLosReportesYLasAcciones() {
        when(reporteRepository.count()).thenReturn(0L);
        when(accionRepository.count()).thenReturn(0L);
        when(reporteRepository.save(any(Reporte.class))).thenAnswer(inv -> inv.getArgument(0));

        datos.run();

        // Se crean 5 reportes: 4 cerrados (luego se vuelven a guardar en bloque) y 1 pendiente
        ArgumentCaptor<Reporte> reportes = ArgumentCaptor.forClass(Reporte.class);
        verify(reporteRepository, times(5)).save(reportes.capture());
        List<Reporte> creados = reportes.getAllValues();
        assertThat(creados).filteredOn(Reporte::estaPendiente).singleElement()
                .satisfies(r -> {
                    assertThat(r.getTipoContenido()).isEqualTo(TipoContenido.TEMA);
                    assertThat(r.getContenidoId()).isEqualTo(7L);
                    assertThat(r.getMotivo()).isEqualTo(MotivoReporte.OTRO);
                    assertThat(r.getReportanteAlias()).isEqualTo("tomas.dev");
                });
        assertThat(creados).extracting(Reporte::getEstado).containsOnly(
                EstadoReporte.RESUELTO, EstadoReporte.DESCARTADO, EstadoReporte.PENDIENTE);
        assertThat(creados).filteredOn(r -> r.getEstado() == EstadoReporte.RESUELTO).hasSize(3);

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<Reporte>> cerrados = ArgumentCaptor.forClass(List.class);
        verify(reporteRepository).saveAll(cerrados.capture());
        assertThat(cerrados.getValue()).hasSize(4).noneMatch(Reporte::estaPendiente)
                .allMatch(r -> r.getResueltoPorAlias() != null && r.getFechaResolucion() != null);

        ArgumentCaptor<AccionModeracion> acciones = ArgumentCaptor.forClass(AccionModeracion.class);
        verify(accionRepository, times(2)).save(acciones.capture());
        assertThat(acciones.getAllValues())
                .extracting(AccionModeracion::getTipoContenido, AccionModeracion::getContenidoId,
                        AccionModeracion::getAccion, AccionModeracion::getAdminAlias, AccionModeracion::getReportesResueltos)
                .containsExactly(
                        org.assertj.core.groups.Tuple.tuple(TipoContenido.TEMA, 11L, TipoAccion.BANEAR, "camila.admin", 2),
                        org.assertj.core.groups.Tuple.tuple(TipoContenido.COMENTARIO, 16L, TipoAccion.BANEAR, "diego.mod", 1));
        assertThat(acciones.getAllValues()).allSatisfy(a -> {
            assertThat(a.getMotivo()).isNotBlank();
            assertThat(a.getResumenContenido()).isNotBlank();
            assertThat(a.getAdminId()).isPositive();
            assertThat(a.getFecha()).isNotNull();
        });
    }

    @Test
    void conReportesExistentes_noCargaNada() {
        when(reporteRepository.count()).thenReturn(3L);

        datos.run();

        verify(reporteRepository, never()).save(any());
        verify(reporteRepository, never()).saveAll(anyList());
        verify(accionRepository, never()).save(any());
    }

    @Test
    void conAccionesExistentes_noCargaNada() {
        when(reporteRepository.count()).thenReturn(0L);
        when(accionRepository.count()).thenReturn(2L);

        datos.run();

        verify(reporteRepository, never()).save(any());
        verify(accionRepository, never()).save(any());
    }
}
