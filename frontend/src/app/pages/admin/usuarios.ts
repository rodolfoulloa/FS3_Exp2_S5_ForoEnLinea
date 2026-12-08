import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ModeracionFacade } from '../../facades/moderacion.facade';
import { SesionFacade } from '../../facades/sesion.facade';
import { Rol, Usuario } from '../../models/modelos';
import { NotificacionService } from '../../services/notificacion.service';
import { Avatar } from '../../shared/componentes';

/** VISTA: gestión de usuarios (cambiar rol, activar/desactivar y eliminar). Solo ADMIN. */
@Component({
  selector: 'app-usuarios',
  imports: [FormsModule, DatePipe, Avatar],
  template: `
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
      <h1 class="h3 mb-0">Usuarios</h1>
      <div class="d-flex gap-2">
        <input type="search" class="form-control form-control-sm" placeholder="Buscar por nombre, alias o email" maxlength="60"
               aria-label="Buscar usuarios" [ngModel]="texto()" (ngModelChange)="texto.set($event)" />
        <select class="form-select form-select-sm" style="max-width: 150px" aria-label="Filtrar por rol" [ngModel]="rol()" (ngModelChange)="rol.set($event)">
          <option value="">Todos</option>
          <option value="ADMIN">ADMIN</option>
          <option value="USUARIO">USUARIO</option>
        </select>
      </div>
    </div>

    <div class="table-responsive card bg-white">
      <table class="table table-hover align-middle mb-0 tabla-agora">
        <thead>
          <tr><th>Usuario</th><th class="d-none d-md-table-cell">Email</th><th class="d-none d-lg-table-cell">Registro</th><th>Rol</th><th>Estado</th><th></th></tr>
        </thead>
        <tbody>
          @for (u of lista(); track u.id) {
            <tr [class.opacity-50]="!u.activo">
              <td>
                <div class="d-flex align-items-center gap-2">
                  <app-avatar [alias]="u.alias" />
                  <div class="min-w-0"><div class="fw-semibold">{{ u.nombre }}</div><small class="text-body-secondary">&#64;{{ u.alias }}</small></div>
                </div>
              </td>
              <td class="d-none d-md-table-cell small">{{ u.email }}</td>
              <td class="d-none d-lg-table-cell small">{{ u.fechaRegistro | date: 'shortDate' }}</td>
              <td>
                <select #selectorRol class="form-select form-select-sm" style="min-width: 110px" [attr.aria-label]="'Rol de ' + u.alias"
                        [ngModel]="u.rol" (ngModelChange)="cambiarRol(u, $event, selectorRol)" [disabled]="esYo(u)">
                  <option value="USUARIO">USUARIO</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </td>
              <td>
                <div class="form-check form-switch mb-0">
                  <input #interruptor class="form-check-input" type="checkbox" role="switch" [checked]="u.activo" [disabled]="esYo(u)"
                         [attr.aria-label]="'Cuenta activa de ' + u.alias" (change)="cambiarEstado(u, !u.activo, interruptor)" />
                  <span class="small">{{ u.activo ? 'Activa' : 'Inactiva' }}</span>
                </div>
              </td>
              <td class="text-end">
                @if (!esYo(u)) {
                  <button class="btn btn-sm btn-outline-danger" type="button" [attr.aria-label]="'Eliminar a ' + u.alias" (click)="eliminar(u)"><i class="bi bi-trash3"></i></button>
                } @else {
                  <span class="badge text-bg-light">Tú</span>
                }
              </td>
            </tr>
          } @empty {
            <tr><td colspan="6" class="text-center text-body-secondary py-4">No hay usuarios con este filtro.</td></tr>
          }
        </tbody>
      </table>
    </div>
    <p class="small text-body-secondary mt-2"><i class="bi bi-info-circle me-1"></i>No se puede quitar el rol, desactivar ni eliminar al último administrador activo.</p>
  `,
})
export class Usuarios implements OnInit {
  private readonly moderacion = inject(ModeracionFacade);
  private readonly sesion = inject(SesionFacade);
  private readonly avisos = inject(NotificacionService);

  protected readonly texto = signal('');
  protected readonly rol = signal<Rol | ''>('');
  protected readonly lista = computed(() => {
    const q = this.texto().trim().toLowerCase();
    return this.moderacion.usuarios().filter(
      (u) => (!this.rol() || u.rol === this.rol()) &&
        (!q || u.nombre.toLowerCase().includes(q) || u.alias.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)),
    );
  });

  /** Carga los datos de la vista desde los microservicios al abrirla. */
  ngOnInit(): void {
    void this.cargar();
  }

  /** GET /usuarios en ms-usuarios (solo ADMIN). */
  private async cargar(): Promise<void> {
    const r = await this.moderacion.cargarUsuarios();
    if (!r.ok) this.avisos.error(r.error);
  }

  protected esYo(u: Usuario): boolean {
    return this.sesion.usuario()?.id === u.id;
  }

  /**
   * PATCH /usuarios/{id}/rol. Si ms-usuarios lo rechaza (por ejemplo, el último
   * ADMIN), el select vuelve al rol guardado y se recarga la lista.
   */
  async cambiarRol(u: Usuario, rol: Rol, selector?: HTMLSelectElement): Promise<void> {
    const r = await this.moderacion.cambiarRol(u.id, rol);
    if (r.ok) return this.avisos.exito(`${u.alias} ahora es ${rol}`);
    this.avisos.error(r.error);
    // El modelo no cambió, así que Angular no repinta el control: se deshace a mano
    if (selector) selector.value = u.rol;
    await this.cargar();
  }

  /** PATCH /usuarios/{id}/estado. Si ms-usuarios lo rechaza, el interruptor vuelve a su estado. */
  async cambiarEstado(u: Usuario, activo: boolean, interruptor?: HTMLInputElement): Promise<void> {
    const r = await this.moderacion.cambiarEstado(u.id, activo);
    if (r.ok) return this.avisos.exito(`Cuenta de ${u.alias} ${activo ? 'activada' : 'desactivada'}`);
    this.avisos.error(r.error);
    if (interruptor) interruptor.checked = u.activo;
    await this.cargar();
  }

  /** DELETE /usuarios/{id}, con confirmación. */
  async eliminar(u: Usuario): Promise<void> {
    if (!confirm(`¿Eliminar la cuenta de ${u.alias}?`)) return;
    const r = await this.moderacion.eliminarUsuario(u.id);
    if (r.ok) this.avisos.exito(`Cuenta de ${u.alias} eliminada`);
    else this.avisos.error(r.error);
  }
}
