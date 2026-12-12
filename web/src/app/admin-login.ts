import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminAuth } from './admin-auth';

@Component({
  selector: 'app-admin-login',
  imports: [ReactiveFormsModule],
  template: `
    <main class="acceso">
      <form [formGroup]="formulario" (ngSubmit)="iniciar()">
        <h1>Acceso de administrador</h1>
        <label for="usuario">Usuario</label>
        <input id="usuario" formControlName="usuario" autocomplete="username">
        <label for="contrasena">Contraseña</label>
        <input id="contrasena" type="password" formControlName="contrasena" autocomplete="current-password">
        @if (error()) { <p role="alert">{{ error() }}</p> }
        <button type="submit" [disabled]="cargando()">Iniciar sesión</button>
        <a href="/">Volver al catálogo</a>
      </form>
    </main>
  `,
  styles: [`
    .acceso { min-height: 100vh; display: grid; place-items: center; padding: 1rem; background: #eef2ee; }
    form { display: grid; gap: .75rem; width: min(100%, 24rem); padding: 2rem; background: white; border-radius: 1rem; }
    h1 { font-size: 1.5rem; }
    input, button { padding: .75rem; border: 1px solid #668b72; border-radius: .5rem; font: inherit; }
    button { background: #263a32; color: white; cursor: pointer; }
    p { color: #a12621; }
  `],
})
export class AdminLogin {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AdminAuth);
  private readonly router = inject(Router);
  private readonly ruta = inject(ActivatedRoute);
  protected readonly cargando = signal(false);
  protected readonly error = signal('');
  protected readonly formulario = this.fb.nonNullable.group({
    usuario: ['', Validators.required],
    contrasena: ['', Validators.required],
  });

  protected iniciar(): void {
    if (this.formulario.invalid || this.cargando()) {
      this.error.set('Escribe tu usuario y contraseña.');
      return;
    }
    this.cargando.set(true);
    this.error.set('');
    const { usuario, contrasena } = this.formulario.getRawValue();
    this.auth.iniciar(usuario.trim(), contrasena).pipe(
      finalize(() => this.cargando.set(false)),
    ).subscribe({
      next: () => {
        const destino = this.ruta.snapshot.queryParamMap.get('destino');
        void this.router.navigateByUrl(destino === '/dashboard' ? destino : '/citas');
      },
      error: (error: HttpErrorResponse) => this.error.set(
        error.status === 401 ? 'Usuario o contraseña incorrectos.'
          : error.status === 429 ? 'Demasiados intentos. Intenta más tarde.'
            : 'No se pudo iniciar sesión. Revisa la conexión y la configuración de la API.',
      ),
    });
  }
}
