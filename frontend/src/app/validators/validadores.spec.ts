import { FormControl, FormGroup } from '@angular/forms';
import {
  PATRON_ALIAS,
  PATRON_EMAIL,
  PATRON_NOMBRE,
  REGLAS_PASSWORD,
  camposDistintos,
  camposIguales,
  passwordSegura,
  sinSoloEspacios,
} from './validadores';

describe('Validadores de los formularios', () => {
  const validar = (valor: string) => passwordSegura()(new FormControl(valor));

  it('hay 6 reglas de seguridad para la contraseña', () => {
    expect(REGLAS_PASSWORD.length).toBe(6);
  });

  it('acepta una contraseña que cumple las 6 reglas', () => {
    expect(validar('Foro#2025')).toBeNull();
  });

  it('un campo vacío lo resuelve Validators.required, no esta regla', () => {
    expect(validar('')).toBeNull();
  });

  const casos: [string, string][] = [
    ['Ab1#', 'largo'],
    ['Abcdefgh1#Abcdefgh1#X', 'largo'],
    ['clave#2025', 'mayuscula'],
    ['CLAVE#2025', 'minuscula'],
    ['Clave#Foro', 'numero'],
    ['Clave2025', 'especial'],
    ['Clave# 2025', 'espacios'],
  ];
  for (const [valor, regla] of casos) {
    it(`rechaza "${valor}" por la regla ${regla}`, () => {
      expect(validar(valor)?.['passwordInsegura']).toContain(regla);
    });
  }

  it('camposIguales: la confirmación debe coincidir', () => {
    const grupo = new FormGroup(
      { password: new FormControl('Foro#2025'), confirmacion: new FormControl('Otra#2025') },
      { validators: camposIguales('password', 'confirmacion') },
    );
    expect(grupo.hasError('noCoinciden')).toBeTrue();
    grupo.controls.confirmacion.setValue('Foro#2025');
    expect(grupo.hasError('noCoinciden')).toBeFalse();
  });

  it('camposDistintos: la nueva contraseña debe ser distinta de la actual', () => {
    const grupo = new FormGroup(
      { actual: new FormControl('Foro#2025'), nueva: new FormControl('Foro#2025') },
      { validators: camposDistintos('actual', 'nueva') },
    );
    expect(grupo.hasError('igualALaActual')).toBeTrue();
    grupo.controls.nueva.setValue('Nueva#2026');
    expect(grupo.hasError('igualALaActual')).toBeFalse();
  });

  it('sinSoloEspacios: rechaza un texto con solo espacios', () => {
    expect(sinSoloEspacios()(new FormControl('   '))).toEqual({ soloEspacios: true });
    expect(sinSoloEspacios()(new FormControl(' hola '))).toBeNull();
    expect(sinSoloEspacios()(new FormControl(''))).toBeNull();
  });

  it('patrones de nombre, alias y email', () => {
    expect(PATRON_NOMBRE.test('Ana Pérez')).toBeTrue();
    expect(PATRON_NOMBRE.test('Ana 123')).toBeFalse();
    expect(PATRON_ALIAS.test('ana.demo_1')).toBeTrue();
    expect(PATRON_ALIAS.test('ana demo')).toBeFalse();
    expect(PATRON_EMAIL.test('ana@correo.cl')).toBeTrue();
    expect(PATRON_EMAIL.test('ana@correo')).toBeFalse();
  });
});
