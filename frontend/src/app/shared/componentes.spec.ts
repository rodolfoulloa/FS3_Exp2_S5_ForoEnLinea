import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AbstractControl, FormControl, Validators } from '@angular/forms';
import { Avatar, ErrorCampo, EstadoBadge, ReglasPassword } from './componentes';

describe('Componentes compartidos', () => {
  describe('Avatar', () => {
    let fixture: ComponentFixture<Avatar>;

    async function crear(alias: string, grande?: boolean): Promise<HTMLElement> {
      await TestBed.configureTestingModule({ imports: [Avatar] }).compileComponents();
      fixture = TestBed.createComponent(Avatar);
      fixture.componentRef.setInput('alias', alias);
      if (grande !== undefined) fixture.componentRef.setInput('grande', grande);
      await fixture.whenStable();
      return fixture.nativeElement.querySelector('.avatar');
    }

    it('muestra las iniciales de las dos primeras partes del alias separadas por punto', async () => {
      const span = await crear('vale.soto');
      expect(span.textContent?.trim()).toBe('VS');
      expect(span.getAttribute('aria-label')).toBe('vale.soto');
    });

    it('separa también por guion bajo, ignora partes vacías y usa como máximo 2 iniciales', async () => {
      const span = await crear('__ana_maria.lopez');
      expect(span.textContent?.trim()).toBe('AM');
    });

    it('muestra una sola inicial si el alias no tiene separadores', async () => {
      const span = await crear('camila');
      expect(span.textContent?.trim()).toBe('C');
    });

    it('elige un color de la paleta según la suma de los caracteres del alias', async () => {
      // 'a' = 97 y 97 % 7 = 6, el último color de la paleta: #B5473A
      const span = await crear('a');
      expect(span.style.background).toBe('rgb(181, 71, 58)');
    });

    it('el mismo alias siempre recibe el mismo color', async () => {
      const span = await crear('mati.gamer');
      const color = span.style.background;
      fixture.componentRef.setInput('alias', 'b');
      await fixture.whenStable();
      expect(span.style.background).not.toBe(color);
      fixture.componentRef.setInput('alias', 'mati.gamer');
      await fixture.whenStable();
      expect(span.style.background).toBe(color);
    });

    it('es pequeño por defecto y grande con grande=true', async () => {
      const span = await crear('vale.soto');
      expect(span.classList).not.toContain('avatar-lg');
      fixture.componentRef.setInput('grande', true);
      await fixture.whenStable();
      expect(span.classList).toContain('avatar-lg');
    });
  });

  describe('ErrorCampo', () => {
    @Component({
      imports: [ErrorCampo],
      template: `<app-error-campo [control]="control()" [mensajes]="mensajes" [forzar]="forzar()" />`,
    })
    class Anfitrion {
      readonly control = signal<AbstractControl | null>(null);
      readonly forzar = signal(false);
      readonly mensajes = { required: 'Campo obligatorio', minlength: 'Muy corto' };
    }

    let fixture: ComponentFixture<Anfitrion>;
    let anfitrion: Anfitrion;
    let control: FormControl<string | null>;

    const mensaje = () =>
      (fixture.nativeElement as HTMLElement).querySelector('.invalid-feedback')?.textContent?.trim() ?? null;

    beforeEach(async () => {
      await TestBed.configureTestingModule({ imports: [Anfitrion] }).compileComponents();
      fixture = TestBed.createComponent(Anfitrion);
      anfitrion = fixture.componentInstance;
      control = new FormControl('', [Validators.required, Validators.minLength(3)]);
    });

    it('no muestra nada si no recibe un control', async () => {
      await fixture.whenStable();
      expect(mensaje()).toBeNull();
    });

    it('no muestra el error mientras el campo no fue tocado ni modificado', async () => {
      anfitrion.control.set(control);
      await fixture.whenStable();
      expect(control.invalid).toBeTrue();
      expect(mensaje()).toBeNull();
    });

    it('muestra el mensaje del primer error cuando el campo fue tocado', async () => {
      anfitrion.control.set(control);
      await fixture.whenStable();
      control.markAsTouched();
      await fixture.whenStable();
      expect(mensaje()).toBe('Campo obligatorio');
    });

    it('recalcula el mensaje con cada cambio de valor del control', async () => {
      anfitrion.control.set(control);
      await fixture.whenStable();
      control.setValue('ab');
      control.markAsDirty();
      await fixture.whenStable();
      expect(mensaje()).toBe('Muy corto');
      control.setValue('abcd');
      await fixture.whenStable();
      expect(mensaje()).toBeNull();
    });

    it('con forzar=true muestra el error aunque el campo no fue tocado', async () => {
      anfitrion.control.set(control);
      anfitrion.forzar.set(true);
      await fixture.whenStable();
      expect(mensaje()).toBe('Campo obligatorio');
    });

    it('no muestra nada si el error no tiene un mensaje definido', async () => {
      const conPatron = new FormControl('x', Validators.pattern(/^\d+$/));
      conPatron.markAsTouched();
      anfitrion.control.set(conPatron);
      await fixture.whenStable();
      expect(conPatron.hasError('pattern')).toBeTrue();
      expect(mensaje()).toBeNull();
    });

    it('al cambiar de control sigue los eventos del nuevo', async () => {
      anfitrion.control.set(control);
      await fixture.whenStable();
      const otro = new FormControl('', Validators.required);
      anfitrion.control.set(otro);
      await fixture.whenStable();
      expect(mensaje()).toBeNull();
      otro.markAsTouched();
      await fixture.whenStable();
      expect(mensaje()).toBe('Campo obligatorio');
      anfitrion.control.set(null);
      await fixture.whenStable();
      expect(mensaje()).toBeNull();
    });
  });

  describe('ReglasPassword', () => {
    let fixture: ComponentFixture<ReglasPassword>;

    const reglas = () => Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('li'));
    const cumplidas = () => reglas().filter((li) => li.classList.contains('cumple')).map((li) => li.textContent?.trim());

    beforeEach(async () => {
      await TestBed.configureTestingModule({ imports: [ReglasPassword] }).compileComponents();
      fixture = TestBed.createComponent(ReglasPassword);
    });

    it('con el valor vacío por defecto muestra las 6 reglas y solo cumple "Sin espacios"', async () => {
      await fixture.whenStable();
      expect(reglas().length).toBe(6);
      expect(cumplidas()).toEqual(['Sin espacios']);
      expect(reglas()[0].querySelector('i')?.classList).toContain('bi-circle');
    });

    it('marca todas las reglas con una contraseña segura', async () => {
      fixture.componentRef.setInput('valor', 'Agora2026!');
      await fixture.whenStable();
      expect(cumplidas().length).toBe(6);
      expect(reglas().every((li) => li.querySelector('i')?.classList.contains('bi-check-circle-fill'))).toBeTrue();
    });

    it('marca solo las reglas que se cumplen', async () => {
      fixture.componentRef.setInput('valor', 'abc def');
      await fixture.whenStable();
      // "abc def": tiene minúsculas, pero es corta, sin mayúscula, número ni carácter especial, y con un espacio
      expect(cumplidas()).toEqual(['Al menos una letra minúscula']);
    });
  });

  describe('EstadoBadge', () => {
    let fixture: ComponentFixture<EstadoBadge>;

    async function badge(estado: string): Promise<HTMLElement> {
      fixture.componentRef.setInput('estado', estado);
      await fixture.whenStable();
      return fixture.nativeElement.querySelector('.badge');
    }

    beforeEach(async () => {
      await TestBed.configureTestingModule({ imports: [EstadoBadge] }).compileComponents();
      fixture = TestBed.createComponent(EstadoBadge);
    });

    it('ACTIVO: insignia verde "Activo"', async () => {
      const b = await badge('ACTIVO');
      expect(b.textContent?.trim()).toBe('Activo');
      expect(b.classList).toContain('text-success-emphasis');
    });

    it('BANEADO: insignia roja "Baneado"', async () => {
      const b = await badge('BANEADO');
      expect(b.textContent?.trim()).toBe('Baneado');
      expect(b.classList).toContain('text-danger-emphasis');
    });

    it('PENDIENTE: insignia amarilla "Pendiente"', async () => {
      const b = await badge('PENDIENTE');
      expect(b.textContent?.trim()).toBe('Pendiente');
      expect(b.classList).toContain('text-warning-emphasis');
    });

    it('RESUELTO: insignia verde "Resuelto"', async () => {
      const b = await badge('RESUELTO');
      expect(b.textContent?.trim()).toBe('Resuelto');
      expect(b.querySelector('i')?.classList).toContain('bi-check2-all');
    });

    it('DESCARTADO: insignia gris "Descartado"', async () => {
      const b = await badge('DESCARTADO');
      expect(b.textContent?.trim()).toBe('Descartado');
      expect(b.classList).toContain('text-bg-secondary');
    });

    it('un estado desconocido se muestra tal cual', async () => {
      const b = await badge('ARCHIVADO');
      expect(b.textContent?.trim()).toBe('ARCHIVADO');
      expect(b.classList).toContain('text-bg-light');
    });
  });
});
