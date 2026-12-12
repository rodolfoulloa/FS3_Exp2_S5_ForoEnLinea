package cl.duoc.foro.temas.controller;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import cl.duoc.foro.temas.factory.ForoFactory;
import cl.duoc.foro.temas.model.Categoria;
import cl.duoc.foro.temas.model.EstadoContenido;
import cl.duoc.foro.temas.repository.CategoriaRepository;
import cl.duoc.foro.temas.repository.TemaRepository;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

/** Pruebas de /categorias con los repositorios simulados (sin Oracle). */
@WebMvcTest(CategoriaController.class)
@Import(ForoFactory.class)
class CategoriaControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private CategoriaRepository categoriaRepository;

    @MockitoBean
    private TemaRepository temaRepository;

    private Categoria categoria(Long id, String nombre, String icono, String color) {
        Categoria c = new Categoria(nombre, "Descripción de " + nombre, icono, color);
        c.setId(id);
        return c;
    }

    @Test
    void listar_devuelveCadaCategoriaConSusTemasActivos() throws Exception {
        when(categoriaRepository.findAll()).thenReturn(List.of(
                categoria(1L, "Tecnología", "cpu", "#2F6F5E"),
                categoria(2L, "Videojuegos", "controller", "#6C4AB6")));
        when(temaRepository.countByCategoriaIdAndEstado(1L, EstadoContenido.ACTIVO)).thenReturn(2L);
        when(temaRepository.countByCategoriaIdAndEstado(2L, EstadoContenido.ACTIVO)).thenReturn(0L);

        mockMvc.perform(get("/categorias"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].nombre").value("Tecnología"))
                .andExpect(jsonPath("$[0].icono").value("cpu"))
                .andExpect(jsonPath("$[0].color").value("#2F6F5E"))
                .andExpect(jsonPath("$[0].temas").value(2))
                .andExpect(jsonPath("$[1].temas").value(0));
    }

    @Test
    void obtener_existente_devuelveLaCategoria() throws Exception {
        when(categoriaRepository.findById(3L)).thenReturn(Optional.of(categoria(3L, "Cine y Series", "film", "#B5473A")));
        when(temaRepository.countByCategoriaIdAndEstado(3L, EstadoContenido.ACTIVO)).thenReturn(5L);

        mockMvc.perform(get("/categorias/3"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(3))
                .andExpect(jsonPath("$.descripcion").value("Descripción de Cine y Series"))
                .andExpect(jsonPath("$.temas").value(5));
    }

    @Test
    void obtener_inexistente_devuelve404() throws Exception {
        when(categoriaRepository.findById(99L)).thenReturn(Optional.empty());

        mockMvc.perform(get("/categorias/99"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.error").value("No existe un categoría con ID 99"));
    }
}
