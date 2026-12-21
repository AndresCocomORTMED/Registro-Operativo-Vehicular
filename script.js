(() => {
  "use strict";

  /**
   * Configuración pública (sin credenciales ni datos sensibles).
   * IMPORTANTE:
   * 1. Reemplaza ENTRY_UBICACION con el identificador real obtenido del enlace prellenado de Google Forms.
   * 2. Reemplaza APPS_SCRIPT_WEBAPP_URL con la URL /exec generada al implementar Code.gs como aplicación web.
   */
  const CONFIG = Object.freeze({
    FORM_VIEW_URL: "https://docs.google.com/forms/d/e/REEMPLAZAR_SI_ES_NECESARIO/viewform",
    FORM_BASE_URL: "https://docs.google.com/forms/d/10ui2kExj-zdXkoKHG0KYMoS5MKnSh9BWEOXtqF5lyf8/viewform",
    ENTRY_UBICACION: "entry.REEMPLAZAR_ID_DE_CAMPO",
    APPS_SCRIPT_WEBAPP_URL: "https://script.google.com/macros/s/AKfycbyjoiBwhuPZhESIW8YhOV9cGkWbHxWNuFw3Em_VVsR8SqeUHtiFj-Xi_MswVhj14SVb/exec",
    SOPORTE_TELEFONO: "529999018012",
    GPS_OPTIONS: {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0
    }
  });

  const btnRegistrar = document.getElementById("btn-registrar");
  const btnCompartir = document.getElementById("btn-compartir");
  const btnSoporte = document.getElementById("btn-soporte");

  const statusBox = document.getElementById("status-box");
  const statusSpinner = document.getElementById("status-spinner");
  const statusTitle = document.getElementById("status-title");
  const statusMessage = document.getElementById("status-message");
  const statusActions = document.getElementById("status-actions");

  let enProceso = false;

  /**
   * Muestra un mensaje visual de estado (info | success | error).
   */
  function mostrarEstado({ tipo, titulo, mensaje, cargando = false, acciones = [] }) {
    statusBox.className = `status-box ${tipo}`;
    statusTitle.textContent = titulo;
    statusMessage.textContent = mensaje;
    statusSpinner.classList.toggle("hidden", !cargando);

    statusActions.innerHTML = "";
    if (acciones.length > 0) {
      acciones.forEach((accion) => {
        if (accion.href) {
          const a = document.createElement("a");
          a.href = accion.href;
          a.className = "status-link";
          a.textContent = accion.texto;
          a.rel = "noopener noreferrer";
          if (accion.nuevaPestana) a.target = "_blank";
          statusActions.appendChild(a);
        } else {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "status-retry";
          b.textContent = accion.texto;
          b.addEventListener("click", accion.onClick);
          statusActions.appendChild(b);
        }
      });
      statusActions.classList.remove("hidden");
    } else {
      statusActions.classList.add("hidden");
    }
  }

  /**
   * Activa o desactiva los botones para evitar clics duplicados.
   */
  function bloquearBotones(bloquear) {
    enProceso = bloquear;
    btnRegistrar.disabled = bloquear;
    btnCompartir.disabled = bloquear;
    btnSoporte.disabled = bloquear;
  }

  /**
   * Construye el enlace prellenado hacia Google Forms con la ubicación GPS.
   */
  function construirUrlFormularioConUbicacion(latitud, longitud) {
    const mapsUrl = `https://www.google.com/maps?q=${latitud.toFixed(6)},${longitud.toFixed(6)}`;
    const baseUrl = CONFIG.FORM_VIEW_URL.includes("REEMPLAZAR")
      ? CONFIG.FORM_BASE_URL
      : CONFIG.FORM_VIEW_URL;

    if (!CONFIG.ENTRY_UBICACION || CONFIG.ENTRY_UBICACION.includes("REEMPLAZAR")) {
      throw new Error("Falta configurar el parámetro entry.ID del campo 'Compartir ubicación' en script.js.");
    }

    const url = new URL(baseUrl);
    url.searchParams.set("usp", "pp_url");
    url.searchParams.set(CONFIG.ENTRY_UBICACION, mapsUrl);
    return { formUrl: url.toString(), mapsUrl };
  }

  /**
   * Flujo del Botón 1: Solicitar GPS, validar coordenadas y redirigir a Google Forms.
   */
  function iniciarRegistroConGPS() {
    if (enProceso) return;

    if (!navigator.onLine) {
      mostrarEstado({
        tipo: "error",
        titulo: "Sin conexión a internet",
        mensaje: "Verifica tus datos móviles o red Wi-Fi e inténtalo de nuevo.",
        acciones: [{ texto: "Reintentar", onClick: iniciarRegistroConGPS }]
      });
      return;
    }

    if (!("geolocation" in navigator)) {
      mostrarEstado({
        tipo: "error",
        titulo: "Navegador no compatible",
        mensaje: "Tu navegador no admite geolocalización. Intenta abrir este enlace en Chrome o Safari actualizado."
      });
      return;
    }

    bloquearBotones(true);
    mostrarEstado({
      tipo: "info",
      titulo: "Obteniendo ubicación GPS...",
      mensaje: "Por favor acepta el permiso de ubicación en tu teléfono.",
      cargando: true
    });

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        const precision = Math.round(position.coords.accuracy || 0);

        if (
          typeof lat !== "number" ||
          typeof lng !== "number" ||
          Number.isNaN(lat) ||
          Number.isNaN(lng) ||
          lat < -90 || lat > 90 ||
          lng < -180 || lng > 180
        ) {
          bloquearBotones(false);
          mostrarEstado({
            tipo: "error",
            titulo: "Coordenadas inválidas",
            mensaje: "No fue posible validar la ubicación obtenida. Reintenta en un lugar con mejor señal GPS.",
            acciones: [{ texto: "Reintentar", onClick: iniciarRegistroConGPS }]
          });
          return;
        }

        try {
          const { formUrl } = construirUrlFormularioConUbicacion(lat, lng);
          const horaCaptura = new Date(position.timestamp).toLocaleTimeString("es-MX", {
            hour: "2-digit",
            minute: "2-digit"
          });

          mostrarEstado({
            tipo: "success",
            titulo: "Ubicación capturada correctamente",
            mensaje: `Precisión aprox. ${precision} m (${horaCaptura}). Abriendo el formulario...`,
            acciones: [{ texto: "Continuar al formulario", href: formUrl }]
          });

          bloquearBotones(false);
          window.setTimeout(() => {
            window.location.href = formUrl;
          }, 900);
        } catch (err) {
          bloquearBotones(false);
          mostrarEstado({
            tipo: "error",
            titulo: "Error al preparar el formulario",
            mensaje: err.message
          });
        }
      },
      (error) => {
        bloquearBotones(false);
        let titulo = "No se pudo obtener la ubicación";
        let mensaje = "Ocurrió un error al consultar el GPS. Inténtalo nuevamente.";

        switch (error.code) {
          case error.PERMISSION_DENIED:
            titulo = "Permiso de ubicación denegado";
            mensaje = "Activa el permiso de ubicación para este sitio en la configuración de tu navegador y vuelve a intentar.";
            break;
          case error.POSITION_UNAVAILABLE:
            titulo = "GPS desactivado o sin señal";
            mensaje = "Enciende la ubicación (GPS) de tu dispositivo y asegúrate de tener señal.";
            break;
          case error.TIMEOUT:
            titulo = "Tiempo de espera agotado";
            mensaje = "El GPS tardó demasiado en responder. Muévete a un área abierta y reintenta.";
            break;
        }

        mostrarEstado({
          tipo: "error",
          titulo,
          mensaje,
          acciones: [{ texto: "Reintentar", onClick: iniciarRegistroConGPS }]
        });
      },
      CONFIG.GPS_OPTIONS
    );
  }

  /**
   * Flujo del Botón 2: Abrir la vista segura en Google Apps Script
   * para recuperar el último registro autorizado del usuario y enviarlo por WhatsApp.
   */
  function abrirConsultaUltimoRegistro() {
    if (enProceso) return;

    if (!navigator.onLine) {
      mostrarEstado({
        tipo: "error",
        titulo: "Sin conexión a internet",
        mensaje: "Necesitas conexión para consultar tu último registro en Google Sheets.",
        acciones: [{ texto: "Reintentar", onClick: abrirConsultaUltimoRegistro }]
      });
      return;
    }

    if (!CONFIG.APPS_SCRIPT_WEBAPP_URL || CONFIG.APPS_SCRIPT_WEBAPP_URL.includes("REEMPLAZAR")) {
      mostrarEstado({
        tipo: "error",
        titulo: "Configuración pendiente",
        mensaje: "Aún no se ha configurado la URL de la aplicación web de Google Apps Script en script.js."
      });
      return;
    }

    bloquearBotones(true);
    mostrarEstado({
      tipo: "info",
      titulo: "Abriendo consulta segura...",
      mensaje: "Serás redirigido para verificar tu identidad y compartir tu último registro por WhatsApp.",
      cargando: true
    });

    window.setTimeout(() => {
      window.location.href = CONFIG.APPS_SCRIPT_WEBAPP_URL;
      bloquearBotones(false);
    }, 350);
  }

  /**
   * Flujo del Botón 3: Abrir WhatsApp con el número de soporte y mensaje prellenado.
   */
  function contactarSoporte() {
    const telefono = CONFIG.SOPORTE_TELEFONO;
    const mensaje =
      "Hola, buen día.\n\n" +
      "Solicito apoyo con la plataforma de registro de actividades.\n\n" +
      "Estoy presentando un inconveniente y agradecería que me pudieran orientar para solucionarlo.\n\n" +
      "Quedo atento. Gracias.";

    const enlace = `https://wa.me/${telefono}?text=${encodeURIComponent(mensaje)}`;
    window.open(enlace, "_blank", "noopener,noreferrer");
  }

  btnRegistrar.addEventListener("click", iniciarRegistroConGPS);
  btnCompartir.addEventListener("click", abrirConsultaUltimoRegistro);
  btnSoporte.addEventListener("click", contactarSoporte);
})();
