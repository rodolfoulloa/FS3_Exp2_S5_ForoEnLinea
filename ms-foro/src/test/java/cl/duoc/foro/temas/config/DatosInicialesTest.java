package cl.duoc.foro.temas.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import cl.duoc.foro.temas.model.Categoria;
import cl.duoc.foro.temas.model.Comentario;
import cl.duoc.foro.temas.model.EstadoContenido;
import cl.duoc.foro.temas.model.Tema;
import cl.duoc.foro.temas.repository.CategoriaRepository;
import cl.duoc.foro.temas.repository.ComentarioRepository;
import cl.duoc.foro.temas.repository.TemaRepository;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

/** Carga de datos iniciales del foro con los repositorios simulados (sin Oracle). */
@ExtendWith(MockitoExtension.class)
class DatosInicialesTest {

    @Mock
    private CategoriaRepository categoriaRepository;

    @Mock
    private TemaRepository temaRepository;

    @Mock
    private ComentarioRepository comentarioRepository;

    private DatosIniciales datos;

    @BeforeEach
    void setUp() {
        datos = new DatosIniciales(categoriaRepository, temaRepository, comentarioRepository);
    }

    @Test
    void run_conTablasVacias_cargaCategoriasTemasYComentarios() {
        when(categoriaRepository.count()).thenReturn(0L);
        when(categoriaRepository.save(any(Categoria.class))).thenAnswer(inv -> inv.getArgument(0));
        when(temaRepository.save(any(Tema.class))).thenAnswer(inv -> inv.getArgument(0));
        when(comentarioRepository.save(any(Comentario.class))).thenAnswer(inv -> inv.getArgument(0));

        datos.run();

        // 6 categorías
        ArgumentCaptor<Categoria> categorias = ArgumentCaptor.forClass(Categoria.class);
        verify(categoriaRepository, times(6)).save(categorias.capture());
        assertThat(categorias.getAllValues()).extracting(Categoria::getNombre)
                .containsExactly("Tecnología", "Videojuegos", "Cine y Series", "Deportes", "Música", "Ciencia");

        // 11 temas (el de spam se guarda una segunda vez ya baneado)
        ArgumentCaptor<Tema> temas = ArgumentCaptor.forClass(Tema.class);
        verify(temaRepository, times(12)).save(temas.capture());
        List<Tema> guardados = temas.getAllValues();
        Tema spam = guardados.get(guardados.size() - 1);
        assertThat(spam.getEstado()).isEqualTo(EstadoContenido.BANEADO);
        assertThat(spam.getMotivoBaneo()).isEqualTo("Spam: publicidad engañosa");
        assertThat(guardados.get(0).getAutorAlias()).isEqualTo("vale.soto");
        assertThat(guardados.get(0).getVistas()).isEqualTo(128);

        // 16 comentarios (el ofensivo se guarda una segunda vez ya baneado)
        ArgumentCaptor<Comentario> comentarios = ArgumentCaptor.forClass(Comentario.class);
        verify(comentarioRepository, times(17)).save(comentarios.capture());
        Comentario ofensivo = comentarios.getAllValues().get(16);
        assertThat(ofensivo.getEstado()).isEqualTo(EstadoContenido.BANEADO);
        assertThat(ofensivo.getMotivoBaneo()).isEqualTo("Lenguaje ofensivo hacia otro usuario");
        assertThat(comentarios.getAllValues().get(0).getTema()).isSameAs(guardados.get(0));

        // El resumen final cuenta lo cargado
        verify(temaRepository, atLeastOnce()).count();
        verify(comentarioRepository, atLeastOnce()).count();
    }

    @Test
    void run_conCategoriasExistentes_noCargaNada() {
        when(categoriaRepository.count()).thenReturn(6L);

        datos.run();

        verify(categoriaRepository, never()).save(any());
        verifyNoInteractions(temaRepository, comentarioRepository);
    }
}
