import { Component, computed, effect, inject, input, OnInit, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ForoFacade, OrdenTemas, TemaVista, ordenarTemas } from '../../facades/foro.facade';
import { NotificacionService } from '../../services/notificacion.service';
import { ListaTemas } from '../../shared/lista-temas';

/** VISTA: búsqueda de temas por texto, categoría y orden. */
@Component({
  selector: 'app-buscar',
  imports: [FormsModule, ListaTemas],
  template: `
    <div class="container py-4 py-lg-5">
      <h1 class="h2 mb-4"><i class="bi bi-search me-2"></i>Buscar temas</h1>
      <form class="card p-3 p-md-4 bg-white mb-4" (ngSubmit)="aplicar()" #f="ngForm">
        <div class="row g-3 align-items-end">
          <div class="col-12 col-md-6 col-lg-5">
            <label for="texto" class="form-label">Palabras clave</label>
            <input id="texto" name="texto" type="search" class="form-control" maxlength="60" placeholder="Ej: Angular, RPG, running"
                   [ngModel]="texto()" (ngModelChange)="texto.set($event)" #campo="ngModel" pattern=".*\\S.*" />
          </div>
          <div class="col-12 col-md-6 col-lg-3">
            <label for="categoria" class="form-label">Categoría</label>
            <select id="categoria" name="categoria" class="form-select" [ngModel]="categoria()" (ngModelChange)="categoria.set($event)">
              <option [ngValue]="null">Todas</option>
              @for (c of foro.categorias(); track c.id) { <option [ngValue]="c.id">{{ c.nombre }}</option> }
            </select>
          </div>
          <div class="col-12 col-md-6 col-lg-2">
            <label for="orden" class="form-label">Orden</label>
            <select id="orden" name="orden" class="form-select" [ngModel]="orden()" (ngModelChange)="orden.set($event)">
              <option value="recientes">Recientes</option>
              <option value="populares">Más vistos</option>
              <option value="comentados">Más comentados</option>
            </select>
          </div>
          <div class="col-12 col-md-6 col-lg-2">
            <button type="submit" class="btn btn-primary w-100"><i class="bi bi-search me-1"></i>Buscar</button>
          </div>
        </div>
      </form>
      <p class="text-body-secondary">
        {{ resultados().length }} {{ resultados().length === 1 ? 'resultado' : 'resultados' }}
        @if (buscado()) { para <strong>"{{ buscado() }}"</strong> }
      </p>
      <app-lista-temas [temas]="resultados()" mensajeVacio="No encontramos temas con esos filtros. Prueba con otras palabras." />
    </div>
  `,
})
export class Buscar implements OnInit {
  protected readonly foro = inject(ForoFacade);
  private readonly router = inject(Router);
  private readonly avisos = inject(NotificacionService);

  /** ?q= de la URL (viene del buscador de la barra superior). */
  readonly q = input<string>();

  protected readonly texto = signal('');
  protected readonly categoria = signal<number | null>(null);
  protected readonly orden = signal<OrdenTemas>('recientes');
  protected readonly encontrados = signal<TemaVista[]>([]);
  protected readonly resultados = computed(() =>
    ordenarTemas(this.encontrados().map((t) => this.foro.conCategoria(t)), this.orden()),
  );
  /** Última búsqueda enviada: el contador de resultados se refiere a ella. */
  protected readonly buscado = signal('');

  /** Las categorías (GET /categorias) se cargan al abrir la vista si aún no están. */
  ngOnInit(): void {
    if (this.foro.categorias().length === 0) void this.foro.cargar();
  }

  constructor() {
    // El ?q= de la URL (buscador de la barra superior) dispara la búsqueda en ms-foro
    effect(() => {
      const q = this.q() ?? '';
      untracked(() => {
        this.texto.set(q);
        void this.consultar();
      });
    });
  }

  aplicar(): void {
    void this.router.navigate([], { queryParams: { q: this.texto().trim() || null }, replaceUrl: true });
    void this.consultar();
  }

  /** GET /temas?q=&categoriaId= en ms-foro. */
  protected async consultar(): Promise<void> {
    const texto = this.texto().trim();
    const r = await this.foro.buscar(texto, this.categoria());
    if (!r.ok) {
      this.avisos.error(r.error);
      return;
    }
    this.encontrados.set(r.valor);
    this.buscado.set(texto);
  }
}
