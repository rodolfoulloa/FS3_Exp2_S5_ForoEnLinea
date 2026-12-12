package cl.duoc.foro.moderacion.dto;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import cl.duoc.foro.moderacion.dto.ModeracionDtos.ContenidoRemoto;
import cl.duoc.foro.moderacion.dto.ModeracionDtos.ReporteRequest;
import cl.duoc.foro.moderacion.model.Enums.MotivoReporte;
import cl.duoc.foro.moderacion.model.Enums.TipoContenido;
import cl.duoc.foro.moderacion.strategy.ModeracionStrategyResolver;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Reglas propias de los DTOs y del resolvedor de estrategias. */
class ModeracionDtosTest {

    private ContenidoRemoto contenido(String titulo, String texto) {
        return new ContenidoRemoto(1L, titulo, texto, 6L, "tomas.dev", "ACTIVO", null);
    }

    @Test
    void resumen_usaElTituloDelTemaAntesQueElContenido() {
        assertThat(contenido("Título", "Texto largo").resumen()).isEqualTo("Título");
    }

    @Test
    void resumen_textoLargo_seRecortaA160Caracteres() {
        String largo = "a".repeat(200);

        String resumen = contenido(null, largo).resumen();

        assertThat(resumen).hasSize(160).endsWith("...");
    }

    @Test
    void resumen_textoDe160Caracteres_noSeRecorta() {
        String exacto = "b".repeat(160);

        assertThat(contenido(null, exacto).resumen()).isEqualTo(exacto);
    }

    @Test
    void resumen_sinTituloNiContenido_devuelveTextoVacio() {
        assertThat(contenido(null, null).resumen()).isEmpty();
    }

    @Test
    void detalleSuficiente_soloSeExigeConMotivoOtro() {
        assertThat(new ReporteRequest(TipoContenido.TEMA, 1L, MotivoReporte.SPAM, null).isDetalleSuficiente()).isTrue();
        assertThat(new ReporteRequest(TipoContenido.TEMA, 1L, MotivoReporte.OTRO, null).isDetalleSuficiente()).isFalse();
        assertThat(new ReporteRequest(TipoContenido.TEMA, 1L, MotivoReporte.OTRO, "   corto   ").isDetalleSuficiente()).isFalse();
        assertThat(new ReporteRequest(TipoContenido.TEMA, 1L, MotivoReporte.OTRO, "Categoría equivocada").isDetalleSuficiente()).isTrue();
    }

    @Test
    void resolver_sinEstrategiaParaElTipo_lanzaExcepcion() {
        ModeracionStrategyResolver resolver = new ModeracionStrategyResolver(List.of());

        assertThatThrownBy(() -> resolver.para(TipoContenido.COMENTARIO))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("No hay estrategia de moderación para COMENTARIO");
    }
}
