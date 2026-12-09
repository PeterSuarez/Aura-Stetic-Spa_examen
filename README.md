# Aura Stetic Spa
# Informacion
node -v  v26.13.0
ng version
git version 2.46.2.windows.1
Angular CLI       : 22.2.6
Node.js           : 26.13.0
Package Manager   : npm 11.20.0
Operating System  : win32 x64
# Despliegue en la nube (APE-4)
# Paso 1 en otro terminal ejecutar los comandos y no se debe cerrar
# dirección Aura-Stetic-Spa_55\movil>
cd movil
npm install
npx expo start -c o expo start
# Para simular en la web
npx expo start --web

# Para comprobar la API
La lista de reservas requiere una sesión de administrador.
**Salud:** https://aura-stetic-spa-examen.onrender.com/api/salud
**Servicios y precios:** `GET /api/servicios`
**Actualizar precio (admin):** `PUT /api/servicios/:nombre/precio` con body `{ "precio": 35 }`

La API valida las fechas y horas de reserva en la zona horaria de Portoviejo
(`America/Guayaquil`), independientemente de la zona horaria del servidor.


# Acceso de administrador

En el servicio de la API en Render, configura las variables de entorno
`ADMIN_USERNAME` y `ADMIN_PASSWORD` con un usuario y una contraseña nueva,
única y larga (mínimo 16 caracteres). No uses las credenciales anteriores ni
publiques estos valores en el repositorio. Despliega la API actualizada y
actualiza también la aplicación web y móvil; las versiones anteriores no
funcionarán con las rutas administrativas protegidas.

Para desarrollo local con PowerShell, configura las mismas variables en el
terminal antes de iniciar la API. Para Docker Compose, configura ambas en el
archivo `.env` local. La API no carga ese archivo automáticamente fuera de Docker.

Las sesiones de administrador duran hasta 8 horas y se pierden al reiniciar la
API. Se guardan en memoria, por lo que esta configuración requiere una sola
instancia de la API. El acceso de clientes sigue usando únicamente el teléfono: conocer un
número permite consultar sus citas. Para proteger esa consulta es necesaria una
verificación de identidad, por ejemplo mediante un código.

En la app móvil, el administrador puede editar los precios de tratamientos en la
pantalla **Citas**. Los cambios se guardan en la base de datos y se reflejan en
catálogo y reserva.

En **Citas > Tratamientos**, el administrador puede habilitar o deshabilitar
cada tratamiento. Los deshabilitados no aparecen en el catálogo ni en el
selector de reservas de la app móvil y la API rechaza nuevas reservas para ellos.
Las citas existentes no se modifican. El catálogo de la web sigue siendo estático.

Cada reserva nueva guarda el precio vigente en el servidor al momento de
crearla; los cambios posteriores no modifican ese importe. Las reservas
anteriores a esta función no contienen un precio histórico y se muestran como
«Precio no registrado». Si el precio cambia mientras el cliente reserva desde
la app móvil, debe revisar el nuevo precio antes de intentarlo de nuevo.


# Opcional
# Paso 2 en un terminal ejecutar los comandos y no se debe cerrar
# dirección Aura-Stetic-Spa_55\api>
cd api
npm test
npm start o npm run dev

# Paso 3 en otro terminar ejecutar los comandos y no se debe cerrar
# dirección Aura-Stetic-Spa_55\web>
cd web
npm ci --include=dev
npm start

Después de ejecutar npm start tiene que dar por ejemplo un link como http://localhost:4200/ ese link copiarlo y pegarlo en el buscador siempre va a ejecutar en el puerto 4200

# Paso 4 en otro terminal ejecutar los comandos y no se debe cerrar
# dirección Aura-Stetic-Spa_55\movil>
cd movil
npm install
npx expo start -c o expo start
# Para simular en la web
npx expo start --web 

Da un QR que se escanea en la aplicación Expo Go se encuentra play estore 
Genera un link como Web: http://localhost:8081 para simular en un celular se simula en el buscador 



