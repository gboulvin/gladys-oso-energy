# OSO Energy

Termos OSO Energy: temperatura, modo, potencia y boost

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **OSO Energy** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

1. Cree una cuenta gratuita en el [portal de desarrolladores de OSO Energy](https://api.osoenergy.no/), suscríbase a la API de termos y copie su **clave de suscripción**.
2. Abra la pestaña **Configuración** de la integración, pegue la clave y guarde. **Probar la conexión** permite comprobarla.
3. Ajuste si quiere el **intervalo de actualización** (de 60 s a 1 h, 5 min por defecto): la integración lee la nube de OSO Energy, la única conexión utilizada (sin acceso local).
4. Abra la pestaña **Dispositivos** y busque: se ofrecen todos los termos de su cuenta. Añádalos.

## Uso

Cada termo ofrece: **Encendido/apagado**, **Temperatura objetivo** (10–80 °C), **Boost** (calienta hasta el límite de temperatura), **Modo ausencia** (vacaciones, 30 días desde un interruptor), **Calentando**, **Temperatura del agua**, **Potencia** en kW, **Agua caliente a 40 °C** (litros) y el texto **Modo del termo**.

## Escenas y paneles

- **Disparadores**: _Conexión del termo modificada_ (en línea/sin conexión) y _Boost modificado_.
- **Acciones**: _Ajustar la temperatura objetivo_, _Activar o detener el boost_, _Ajustar el modo ausencia_ (con duración en días) y _Actualizar los termos_.
- **Widget** _Termos eléctricos_: temperatura del agua y potencia en directo, modo y conexión, y botones _Boost activo_ y _Boost detenido_.

Nota: las llamadas reproducen las de la integración de Home Assistant. La temperatura objetivo aplica la misma temperatura a las 24 horas del día.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad de Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-oso-energy/issues).
