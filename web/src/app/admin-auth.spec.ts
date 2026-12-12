import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AdminAuth } from './admin-auth';
import { ReservaApi } from './reserva-api';

describe('Acceso administrativo', () => {
  let http: HttpTestingController;
  let auth: AdminAuth;
  let api: ReservaApi;
  const navegar = vi.fn();

  beforeEach(() => {
    sessionStorage.clear();
    navegar.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Router, useValue: { navigate: navegar } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AdminAuth);
    api = TestBed.inject(ReservaApi);
  });

  afterEach(() => {
    http.verify();
    sessionStorage.clear();
  });

  it('envía la sesión para administrar las reservas y la elimina al recibir 401', () => {
    auth.iniciar('usuario', 'clave').subscribe();
    http.expectOne((req) => req.url.endsWith('/admin/sesion')).flush({ token: 'token-prueba' });
    api.listar().subscribe({ error: () => undefined });
    const consulta = http.expectOne((req) => req.url.endsWith('/api/reservas'));
    expect(consulta.request.headers.get('Authorization')).toBe('Bearer token-prueba');
    consulta.flush({ errores: ['Sesión inválida'] }, { status: 401, statusText: 'Unauthorized' });
    expect(auth.token).toBeNull();
    expect(navegar).toHaveBeenCalledWith(['/admin']);
  });

  it('consulta la disponibilidad sin enviar credenciales', () => {
    api.disponibilidad('2099-12-31').subscribe();
    const consulta = http.expectOne((req) => req.url.endsWith('/reservas/disponibilidad'));
    expect(consulta.request.headers.has('Authorization')).toBe(false);
    expect(consulta.request.params.get('fecha')).toBe('2099-12-31');
    consulta.flush({ ocupados: ['14:00'] });
  });
});
