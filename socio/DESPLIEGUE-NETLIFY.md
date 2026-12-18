# socio. en Netlify: despliegue de la versión completa

Proyecto: **socio-kp6w** (id `83bc754f-f220-4ab3-94d8-f68a34a53dd8`), https://socio-kp6w.netlify.app

Así funciona en Netlify:
- **Páginas**: la carpeta `dist/`, que genera `node netlify/build.js`. El código del servidor no se publica.
- **`/api/*` y `/foto/*`**: una sola función, `netlify/functions/api.mjs`.
- **Datos**: Netlify Blobs, sin nada que configurar. Hay tres almacenes:
  - `socio`, clave `db`: miembros, sesiones, invitaciones y bloqueos.
  - `socio-fotos`: las fotos.
  - `socio-registros`: **normalmente vacío**. Solo guarda un registro del test cuando no se pudo guardar en `db` tras 10 intentos, para no perderlo. Más detalles en el apartado 8.
- Los almacenes son del sitio, no de cada despliegue: **los datos sobreviven a todos los despliegues nuevos**.
- No hay perfiles de ejemplo: la función tiene `demo: false` fijo.

## 1. Cuentas y claves que tienes que crear tú

| Qué | Dónde | Para qué |
| --- | --- | --- |
| Cuenta de **Resend** | resend.com, plan gratuito: 100 emails al día, 3.000 al mes | Enviar los enlaces de acceso y los avisos de invitación |
| **Dominio verificado** en Resend | Resend → Domains → Add domain. Añade en tu DNS los registros que te dé | Poder enviar desde `hola@tudominio`. Sin dominio propio, Resend solo deja enviar a tu propio email |
| **API key** de Resend | Resend → API Keys → Create (permiso "Sending access") | La variable `RESEND_API_KEY` |
| Una **clave de administrador** | Invéntala tú: larga y aleatoria, por ejemplo con `openssl rand -hex 24` | Descargar los registros en `/api/leads.csv?key=...` |

## 2. Variables de entorno en Netlify

Ponlas en Netlify → socio-kp6w → **Project configuration → Environment variables**. El ámbito debe incluir **Functions**: el valor por defecto, "All scopes", ya vale. Otra forma es usar la línea de comandos (más abajo).

| Variable | Valor | ¿Secreta? |
| --- | --- | --- |
| `RESEND_API_KEY` | la API key de Resend (`re_...`) | **sí** |
| `MAIL_FROM` | `socio. <hola@tudominio.es>`, con un dominio verificado en Resend | no |
| `ADMIN_KEY` | tu clave de administrador | **sí** |
| `BASE_URL` | `https://socio-kp6w.netlify.app`. Cuando tengas dominio, `https://tudominio.es` | no |

**No pongas** `DEMO` ni `SOCIO_DATA`, porque en Netlify no se usan.

Si falta `RESEND_API_KEY` o `MAIL_FROM`, el registro funciona igual, pero la página de acceso dice "no se pudo enviar el email. inténtalo de nuevo en unos minutos.". En Netlify el enlace de acceso **nunca** se devuelve al navegador.

## 3. Desplegar con la línea de comandos de Netlify

Necesitas Node 20 o superior. Descomprime el ZIP y, dentro de la carpeta:

```bash
npm install
npx netlify-cli login
npx netlify-cli link --id 83bc754f-f220-4ab3-94d8-f68a34a53dd8
npx netlify-cli env:set RESEND_API_KEY re_xxxxxxxx --secret --context production deploy-preview branch-deploy
npx netlify-cli env:set MAIL_FROM "socio. <hola@tudominio.es>"
npx netlify-cli env:set ADMIN_KEY tu-clave-larga --secret --context production deploy-preview branch-deploy
npx netlify-cli env:set BASE_URL https://socio-kp6w.netlify.app
npx netlify-cli deploy --build --prod
```

Notas:
- Las variables secretas (`--secret`) no pueden tener valor para el desarrollo local (`dev`), y `env:set` sin `--context` se lo da: esa es la causa más probable del error 422. Con `--context production deploy-preview branch-deploy` se evita. Si aun así da 422, o da 403, guárdala sin `--secret`. Marcar variables como secretas (Secrets Controller) puede depender del plan de Netlify o del rol de tu cuenta en el equipo. Sin la marca de secreta, solo la lee la función, pero los miembros de tu equipo de Netlify pueden ver el valor en el panel:
  ```bash
  npx netlify-cli env:set ADMIN_KEY tu-clave-larga --scope functions --context production deploy-preview
  ```
  Mientras `ADMIN_KEY` no esté guardada, `/api/leads.csv` responde siempre 403: no queda nada abierto.
- `deploy --build` ejecuta `node netlify/build.js` en tu ordenador, empaqueta la función con sus dependencias (`@netlify/blobs`) y lo sube todo.
- Cada despliegue en producción gasta 15 créditos. Para probar sin gastarlos, quita `--prod`: obtienes una URL de borrador gratis. Los borradores usan los mismos almacenes de Blobs que producción.
- **Subir el ZIP arrastrándolo a la web de Netlify no sirve**: así no se ejecutan las funciones y la web volvería a ser solo páginas.

## 4. Comprobar que todo funciona después de desplegar

1. Abre https://socio-kp6w.netlify.app, haz el test con tu email y pulsa "crear mi perfil gratis". La página debe decir que revises tu email, **sin ningún enlace en pantalla**.
2. Te llega el email "tu enlace para entrar en socio.". Ábrelo, completa tu tarjeta y guarda.
3. Desde otro navegador o en modo incógnito, registra una segunda persona con otro email de una ciudad cercana. Las dos deben aparecer en la mesa de la otra. Sin perfiles de ejemplo: con un solo miembro, la mesa sale vacía.
4. Invita desde una cuenta. La otra recibe un email y ve el billete en "invitaciones". Al aceptar, la tarjeta pasa al tarjetero y al darle la vuelta se ve el contacto.
5. Abre `https://socio-kp6w.netlify.app/api/leads.csv?key=TU_ADMIN_KEY`. Se descarga un CSV con los registros. Con una clave incorrecta, la respuesta es `{"error":"no autorizado"}`.

### Comprobar que los datos siguen ahí tras un nuevo despliegue

1. Apunta cuántos registros tiene el CSV.
2. Vuelve a desplegar con `npx netlify-cli deploy --build --prod`.
3. Descarga otra vez `/api/leads.csv?key=...`: deben salir los mismos registros. Entra con tu email: tu tarjeta, tu foto y tu tarjetero siguen igual.
4. También puedes verlo en Netlify → socio-kp6w → **Blobs**: el almacén `socio` con la clave `db` y `socio-fotos` con las fotos. `socio-registros` debería estar vacío.

## 5. Créditos del plan gratuito (300 al mes)

Tarifas actuales de Netlify:
- despliegue en producción: 15 créditos
- ancho de banda: 20 créditos por GB
- peticiones web: 2 créditos por cada 10.000
- cómputo de funciones: 10 créditos por GB-hora

Si se acaban los créditos, **el sitio se pausa** hasta el mes siguiente: no te cobran, pero la web deja de estar disponible.

Estimación aproximada, que hay que confirmar con el uso real en Netlify → Usage:
- **Cada persona que hace el test y se registra** carga unas 15 a 20 peticiones (páginas, JS, CSS y llamadas a la API) y unos 150 a 250 KB sin contar las fuentes de Google. Cada llamada a la API tarda entre 0,1 y 0,3 segundos de función.
- **Por cada 1.000 visitantes que completan el test**, el gasto ronda los **8 a 12 créditos**: unos 3 a 4 por peticiones, 3 a 5 por ancho de banda y 2 a 3 por cómputo.
- **Con 4 despliegues al mes** (60 créditos) quedan unos 240 créditos: del orden de **20.000 visitantes al mes**. Las fotos de las tarjetas y los miembros muy activos en la red gastan más.
- La base de datos es un único archivo JSON que la función lee en cada llamada. Con unos pocos miles de miembros pesa varios MB, cada llamada tarda más y gasta más cómputo. Ese es el momento de pasar a Netlify Database, Postgres o Supabase.

Conclusión: para un lanzamiento pequeño o mediano, el plan gratuito basta. Si lanzas con una campaña o historias con mucho alcance (decenas de miles de visitas), pasa antes al plan Personal o vigila Usage para que el sitio no se pause en mitad de la campaña.

## 6. Conectar tu dominio cuando lo compres

1. En Netlify → socio-kp6w → **Domain management → Add a domain**, escribe tu dominio (por ejemplo `elsocio.es`).
2. En tu registrador, la forma más sencilla es cambiar los **nameservers** a los que te indique Netlify. Si prefieres mantener tu DNS, crea estos dos registros:
   - `www` → CNAME → `socio-kp6w.netlify.app`
   - el dominio raíz (`@`) → el registro A que te muestre Netlify en esa pantalla (su balanceador de carga)
3. Netlify activa HTTPS solo (Let's Encrypt) en unos minutos.
4. Cambia `BASE_URL` a `https://tudominio.es` y vuelve a desplegar, para que los enlaces de los emails apunten al dominio.
5. En Resend, verifica el mismo dominio (registros DKIM y SPF en tu DNS) y cambia `MAIL_FROM` a `socio. <hola@tudominio.es>`.
6. En `index.html`, dentro de `SOCIO_CONFIG`, pon `siteUrl: "tudominio.es"` (sale en la tarjeta para compartir) y `handle` con tu Instagram sin la @.

## 7. Datos que necesito de ti (páginas legales)

`privacidad.html` y `terminos.html` siguen con estos huecos, que no se pueden inventar:
- **nombre de la empresa** (o tu nombre, si eres autónomo), en las dos páginas
- **NIF**
- **dirección**
- **email de contacto** (responsable del tratamiento)
- **email para ejercer los derechos RGPD** (puede ser el mismo)
- **enlace a las condiciones de la membresía** (en términos)
- si vas a añadir el **píxel de Meta, el de TikTok o Google Tag Manager**, hay que completar el apartado de cookies (y necesitarás un aviso de cookies)
- revisión con un abogado: RGPD y LOPDGDD, y transferencias a EE. UU. por Netlify y Resend

## 8. Copias de seguridad de registros (`socio-registros`) y RGPD

- **Cuándo se crea una copia**: solo cuando un registro del test no se puede guardar en los datos principales después de 10 intentos, por ejemplo por un fallo de Netlify o por un pico de tráfico muy fuerte. La persona ve un error y la página reintenta una vez. Con un registro normal no se crea ninguna copia.
- **Cómo se llama**: `sha256(email)/fecha-aleatorio`. El email no aparece en el nombre, pero sí dentro de la copia (nombre, email, ciudad, tipo y sector), porque es lo que hace falta para recuperarla.
- **Cómo se recupera**: aparece en `/api/leads.csv?key=...` al final, con la columna `verified` = `pendiente`. Puedes escribir a esa persona para que vuelva a hacer el test.
- **Cuándo se borra sola**:
  1. cuando esa persona vuelve a hacer el test y esta vez se guarda bien, porque la copia ya sobra;
  2. cuando borra su cuenta desde "mi tarjeta". Se borran todas sus copias, junto con sus datos, sus fotos, sus sesiones y sus invitaciones. Las copias se borran primero: si Netlify no deja borrarlas (tras 2 intentos), no se borra nada más (ni sus datos ni sus fotos de `socio-fotos`, que solo se borran después de guardar el borrado de la cuenta), la cuenta sigue intacta y la página muestra "no se pudo borrar tu cuenta del todo. inténtalo de nuevo en unos minutos." (respuesta 503). Así nunca queda una cuenta borrada a medias con copias sueltas, y la persona puede reintentarlo.
- **Fotos**: una foto se apunta como pendiente de borrar (`photoTrash`, en los datos principales) en el mismo guardado que borra la cuenta o la quita del perfil, y se borra de `socio-fotos` justo después. Si ese borrado falla, sigue apuntada y se reintenta en las siguientes peticiones a la API hasta que se consigue. `/foto/...` solo sirve fotos de cuentas que existen y que no están pendientes de borrar, y las envía con `cache-control: private`, para que ninguna caché compartida (la CDN de Netlify) las siga sirviendo después de borrarlas.
- **Si alguien con una copia pendiente pide la supresión por email** y nunca llegó a tener cuenta: calcula el prefijo y borra sus claves en Netlify → Blobs → `socio-registros`.
  ```bash
  node -e "console.log(require('crypto').createHash('sha256').update('su@email.com'.toLowerCase()).digest('hex'))"
  ```

## 9. Pruebas en local (sin desplegar)

```bash
npm install
npm test
```

`npm test` compila el proyecto, empaqueta la función como lo hace Netlify y la ejecuta con el servidor local de Netlify Blobs y un Resend simulado. Prueba:
- las copias de seguridad y que, tras borrar una cuenta, no quede nada de esa persona en ningún almacén;
- el recorrido completo en el navegador: registro, acceso por email sin enlace en pantalla, mesa, invitación, tarjetero, bloqueo, `leads.csv` y borrado de cuenta.

El recorrido en el navegador necesita Playwright: `npm i -D playwright && npx playwright install chromium`. Si no está instalado, se salta.

