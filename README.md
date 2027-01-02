# App de viaje

App de viaje en familia para el celular: itinerario con paradas y enlaces a Maps, lista para llevar, preguntas a los hospedajes, pagos, gastos y notas. Abre y se edita sin internet, y los cambios se mandan cuando vuelve la señal.

En este repositorio no hay datos del viaje ni claves: los datos viven en la base y el PIN en Vercel.

## Ponerla en Vercel

1. En [vercel.com/new](https://vercel.com/new), importar este repositorio. No hace falta elegir framework.
2. Antes de desplegar, agregar la variable `APP_PIN` con el PIN de la familia (6 números o más).
3. En **Storage**, crear una base de Neon y conectarla al proyecto. Neon carga `DATABASE_URL` sola.
4. Volver a desplegar, para que tome la base. Las tablas se crean solas.
5. Abrir la app, entrar con el PIN y cargar `viaje-datos.json` una sola vez.

Cambiar `APP_PIN` y volver a desplegar cierra la sesión en todos los teléfonos.

## Cómo funciona

- `public/`: la app, sin framework ni compilación. `sw.js` la guarda en el teléfono.
- `public/app.js`: cada cambio va a una cola local y se manda en orden. Si los dos cambian lo mismo, queda el último que llega.
- `api/login.js`: revisa el PIN, con tope de intentos, y deja una cookie firmada.
- `api/sync.js`: recibe la cola y devuelve todo si algo cambió.

## Probar en la computadora

```
npm install
DATABASE_URL=postgres://... APP_PIN=123456 npm run dev
DATABASE_URL=postgres://... APP_PIN=123456 npm test
```

`npm test` vacía las tablas: usar una base de prueba.
