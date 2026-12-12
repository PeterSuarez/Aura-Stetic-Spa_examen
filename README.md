# Aura Stetic Spa
# Informacion
node -v  v26.13.0
git version 2.46.2.windows.1

# Paso 1 en otro terminal ejecutar los comandos y no se debe cerrar
# dirección Aura-Stetic-Spa_55\movil>
cd movil
npm install
npx expo start -c o expo start
# Para simular en la web
npx expo start --web

La app móvil usa la API pública por defecto, así que no necesita un archivo `.env` para ejecutarse. Para apuntar a otra API, copia `movil/.env.example` como `movil/.env` y cambia `EXPO_PUBLIC_API_URL`. El archivo `.env` está excluido de Git; no lo subas a GitHub.

