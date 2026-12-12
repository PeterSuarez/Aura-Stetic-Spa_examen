import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { ReservaApi } from '../reserva-api';

const HORARIOS_DISPONIBLES = [
  '08:00',
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
];

const fechaNoPasada: ValidatorFn = (
  control: AbstractControl,
): ValidationErrors | null => {
  const valor = String(control.value ?? '');
  if (!valor) return null;

  const partes = valor.split('-').map(Number);
  if (partes.length !== 3) return { fechaInvalida: true };

  const [anio, mes, dia] = partes;
  const seleccionada = new Date(anio, mes - 1, dia);

  if (
    seleccionada.getFullYear() !== anio ||
    seleccionada.getMonth() !== mes - 1 ||
    seleccionada.getDate() !== dia
  ) {
    return { fechaInvalida: true };
  }

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);

  return seleccionada < hoy ? { fechaPasada: true } : null;
};

function fechaLocalHoy(): string {
  const hoy = new Date();
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  const dia = String(hoy.getDate()).padStart(2, '0');
  return `${hoy.getFullYear()}-${mes}-${dia}`;
}

@Component({
  selector: 'app-reservar',
  imports: [ReactiveFormsModule],
  templateUrl: './reservar.html',
  styleUrl: './reservar.css',
})
export class ReservarComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ReservaApi);
  private readonly ruta = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly minFecha = fechaLocalHoy();
  protected readonly guardando = signal(false);
  protected readonly mensaje = signal('');
  protected readonly esError = signal(false);
  protected readonly horarios = HORARIOS_DISPONIBLES;
  protected readonly horariosOcupados = signal<string[]>([]);
  protected readonly cargandoHorarios = signal(false);
  protected readonly disponibilidadCargada = signal(false);
  protected readonly errorHorarios = signal('');
  private solicitudDisponibilidad = 0;

  protected readonly formulario = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.minLength(3)]],
    telefono: ['', [Validators.required, Validators.pattern(/^0\d{9}$/)]],
    servicio: ['', Validators.required],
    fecha: ['', [Validators.required, fechaNoPasada]],
    hora: ['', Validators.required],
    numeroComprobante: ['', [Validators.required, Validators.maxLength(50)]],
    banco: ['', [Validators.required, Validators.maxLength(100)]],
    notas: ['', Validators.maxLength(200)],
  });

  ngOnInit(): void {
    const servicio = this.ruta.snapshot.queryParamMap.get('servicio');

    if (servicio) {
      this.formulario.controls.servicio.setValue(servicio);
    }

    this.formulario.controls.fecha.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((fecha) => {
        this.formulario.controls.hora.setValue('');
        this.cargarDisponibilidad(fecha);
      });
  }

  protected resumen(): string {
    const datos = this.formulario.getRawValue();
    const lineas = ['Hola Aura Stetic Spa, quisiera reservar una cita.', ''];

    if (datos.nombre.trim()) lineas.push(`Nombre: ${datos.nombre.trim()}`);
    if (datos.servicio) lineas.push(`Tratamiento: ${datos.servicio}`);

    const cuando: string[] = [];
    if (datos.fecha) cuando.push(this.fechaBonita(datos.fecha));
    if (datos.hora) cuando.push(`a las ${this.horaBonita(datos.hora)}`);
    if (cuando.length) lineas.push(`Preferiría: ${cuando.join(' ')}`);

    if (datos.telefono.trim()) lineas.push(`Teléfono: ${datos.telefono.trim()}`);
    if (datos.numeroComprobante.trim()) {
      lineas.push(`Número de comprobante: ${datos.numeroComprobante.trim()}`);
    }
    if (datos.banco.trim()) lineas.push(`Banco: ${datos.banco.trim()}`);
    if (datos.notas.trim()) lineas.push(`Nota: ${datos.notas.trim()}`);

    return datos.nombre.trim() || datos.servicio ? lineas.join('\n') : '';
  }

  protected guardar(): void {
    this.formulario.markAllAsTouched();

    if (this.formulario.invalid) {
      this.mostrar('Revisa los campos marcados antes de continuar.', true);
      return;
    }

    const datos = this.formulario.getRawValue();
    if (!this.disponibilidadCargada()) {
      this.mostrar('Espera a que se consulte la disponibilidad de horarios.', true);
      return;
    }
    if (this.horarioPasado(datos.hora, datos.fecha)) {
      this.formulario.controls.hora.setValue('');
      this.mostrar('Esa hora ya pasó para hoy. Elige una hora posterior.', true);
      return;
    }
    if (this.horarioOcupado(datos.hora, datos.fecha)) {
      this.formulario.controls.hora.setValue('');
      this.cargarDisponibilidad(datos.fecha);
      this.mostrar('Ese horario ya está reservado. Elige otra hora.', true);
      return;
    }

    this.guardando.set(true);
    this.mostrar('Guardando tu solicitud…', false);

    this.api.agregar(datos)
      .pipe(finalize(() => this.guardando.set(false)))
      .subscribe({
        next: () => {
          const telefonoSpa = '593999406511';
          const url = `https://wa.me/${telefonoSpa}?text=${encodeURIComponent(this.resumen())}`;
          window.location.assign(url);
        },
        error: (error: HttpErrorResponse) => {
          console.error('Error al guardar la reserva:', error.status, error.error);

          if (error.status === 409) {
            this.cargarDisponibilidad(datos.fecha);
          }

          const errores = error.error?.errores;
          const detalle = Array.isArray(errores)
            ? errores.join(' ')
            : error.error?.message ?? error.message;

          this.mostrar(
            error.status === 0
              ? 'No se pudo conectar con la API.'
              : `La API respondió con error ${error.status}: ${detalle}`,
            true,
          );
        },
      });
  }

  protected horarioOcupado(hora: string, fecha = this.formulario.controls.fecha.value): boolean {
    return fecha === this.formulario.controls.fecha.value && this.horariosOcupados().includes(hora);
  }

  protected horarioDisponible(hora: string): boolean {
    return this.disponibilidadCargada()
      && !this.horarioPasado(hora)
      && !this.horarioOcupado(hora);
  }

  protected horarioPasado(hora: string, fecha = this.formulario.controls.fecha.value): boolean {
    if (fecha !== fechaLocalHoy()) return false;

    const ahora = new Date();
    const horaActual = `${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`;
    return hora <= horaActual;
  }

  protected actualizarDisponibilidad(): void {
    this.cargarDisponibilidad(this.formulario.controls.fecha.value);
  }

  protected horaBonita(valor: string): string {
    const [hora, minutos] = valor.split(':').map(Number);
    const sufijo = hora < 12 ? 'am' : 'pm';
    const hora12 = hora % 12 || 12;

    return `${hora12}:${String(minutos).padStart(2, '0')} ${sufijo}`;
  }

  private cargarDisponibilidad(fecha: string): void {
    const solicitud = ++this.solicitudDisponibilidad;
    this.disponibilidadCargada.set(false);
    this.errorHorarios.set('');
    this.horariosOcupados.set([]);

    if (!fecha || fecha < this.minFecha) {
      this.cargandoHorarios.set(false);
      return;
    }

    this.cargandoHorarios.set(true);
    this.api.disponibilidad(fecha)
      .pipe(finalize(() => {
        if (solicitud === this.solicitudDisponibilidad) {
          this.cargandoHorarios.set(false);
        }
      }))
      .subscribe({
        next: ({ ocupados }) => {
          if (solicitud !== this.solicitudDisponibilidad) return;
          this.horariosOcupados.set(ocupados);
          this.disponibilidadCargada.set(true);
        },
        error: (error: HttpErrorResponse) => {
          if (solicitud !== this.solicitudDisponibilidad) return;
          console.error('Error al consultar horarios:', error.status, error.error);
          this.errorHorarios.set(
            error.status === 0
              ? 'No se pudo conectar para consultar los horarios.'
              : 'No se pudieron cargar los horarios disponibles.',
          );
        },
      });
  }

  private fechaBonita(valor: string): string {
    const [anio, mes, dia] = valor.split('-').map(Number);
    const fecha = new Date(anio, mes - 1, dia);

    return new Intl.DateTimeFormat('es-EC', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(fecha);
  }

  private mostrar(texto: string, error: boolean): void {
    this.mensaje.set(texto);
    this.esError.set(error);
  }
}