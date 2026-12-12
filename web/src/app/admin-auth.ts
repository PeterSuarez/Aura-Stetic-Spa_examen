import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class AdminAuth {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly url = 'https://aura-stetic-spa-examen.onrender.com/api/admin/sesion';
  private readonly clave = 'admin-token';

  get token(): string | null {
    return sessionStorage.getItem(this.clave);
  }

  iniciar(usuario: string, contraseña: string) {
    return this.http.post<{ token: string }>(this.url, { usuario, contraseña }).pipe(
      tap(({ token }) => sessionStorage.setItem(this.clave, token)),
    );
  }

  encabezados(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${this.token ?? ''}` });
  }

  sesionExpirada(): void {
    sessionStorage.removeItem(this.clave);
    void this.router.navigate(['/admin']);
  }

  cerrar(): void {
    this.http.delete(this.url, { headers: this.encabezados() }).subscribe({
      error: (error: unknown) => {
        console.error('No se pudo cerrar la sesión en la API:', error);
        window.alert('No se pudo cerrar la sesión en el servidor; caducará automáticamente.');
      },
    });
    this.sesionExpirada();
  }
}
