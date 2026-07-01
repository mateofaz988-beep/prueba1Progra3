"use strict";

const API_URL = "http://localhost:8080/api/vehiculos";
const TIEMPO_LIMITE = 10000;

function obtenerElemento(id) {
    const elemento = document.getElementById(id);

    if (!elemento) {
        throw new Error(`No existe un elemento HTML con el ID "${id}".`);
    }

    return elemento;
}

function obtenerValor(id) {
    return obtenerElemento(id).value.trim();
}

function mostrar(data, error = false) {
    const pre = obtenerElemento("respuesta");

    pre.textContent =
        typeof data === "string"
            ? data
            : JSON.stringify(data, null, 2);

    pre.style.borderLeft = error
        ? "5px solid #dc2626"
        : "5px solid #16a34a";

    pre.style.backgroundColor = error
        ? "#fef2f2"
        : "#f0fdf4";

    pre.style.color = error
        ? "#991b1b"
        : "#166534";
}

function obtenerMensajeError(data, estado) {
    if (typeof data === "string" && data.trim()) {
        return data;
    }

    if (data?.message) {
        return data.message;
    }

    if (data?.mensaje) {
        return data.mensaje;
    }

    if (data?.error) {
        return typeof data.error === "string"
            ? data.error
            : "El servidor devolvió un error.";
    }

    switch (estado) {
        case 400:
            return "La información enviada no es válida.";
        case 404:
            return "No se encontró el vehículo solicitado.";
        case 409:
            return "La operación genera un conflicto con los datos existentes.";
        case 500:
            return "Ocurrió un error interno en el servidor.";
        default:
            return `La solicitud falló con el código HTTP ${estado}.`;
    }
}

async function peticion(url, opciones = {}) {
    const controlador = new AbortController();

    const temporizador = setTimeout(() => {
        controlador.abort();
    }, TIEMPO_LIMITE);

    try {
        mostrar({
            mensaje: "Procesando solicitud..."
        });

        const respuesta = await fetch(url, {
            ...opciones,
            headers: {
                Accept: "application/json",
                ...(opciones.body
                    ? { "Content-Type": "application/json" }
                    : {}),
                ...(opciones.headers || {})
            },
            signal: controlador.signal
        });

        const contenido = await respuesta.text();
        let data = null;

        if (contenido) {
            try {
                data = JSON.parse(contenido);
            } catch {
                data = contenido;
            }
        }

        if (!respuesta.ok) {
            const mensaje = obtenerMensajeError(
                data,
                respuesta.status
            );

            mostrar(
                {
                    error: mensaje,
                    estado: respuesta.status,
                    detalle: data
                },
                true
            );

            return {
                ok: false,
                estado: respuesta.status,
                data
            };
        }

        if (respuesta.status === 204 || data === null) {
            data = {
                mensaje: "Operación realizada correctamente."
            };
        }

        mostrar(data);

        return {
            ok: true,
            estado: respuesta.status,
            data
        };
    } catch (error) {
        let mensaje;

        if (error.name === "AbortError") {
            mensaje =
                "La solicitud tardó demasiado. Verifique que el servidor esté funcionando.";
        } else if (error instanceof TypeError) {
            mensaje =
                "No se pudo conectar con el servidor. Verifique el backend, el puerto 8080 y la configuración CORS.";
        } else {
            mensaje =
                error.message || "Ocurrió un error inesperado.";
        }

        mostrar(
            {
                error: mensaje
            },
            true
        );

        return {
            ok: false,
            estado: 0,
            data: null
        };
    } finally {
        clearTimeout(temporizador);
    }
}

function validarId(valor) {
    const id = Number(valor);

    return Number.isInteger(id) && id > 0;
}

function obtenerDatosVehiculo() {
    const modelo = obtenerValor("modelo");
    const categoria = obtenerValor("categoria");
    const descripcion = obtenerValor("descripcion");
    const precioTexto = obtenerValor("precioPorDia");
    const unidadesTexto = obtenerValor("unidadesDisponibles");

    if (modelo.length < 2) {
        throw new Error(
            "El modelo debe contener al menos 2 caracteres."
        );
    }

    if (categoria.length < 2) {
        throw new Error(
            "La categoría debe contener al menos 2 caracteres."
        );
    }

    if (precioTexto === "") {
        throw new Error("Debe ingresar el precio por día.");
    }

    const precioPorDia = Number(precioTexto);

    if (!Number.isFinite(precioPorDia) || precioPorDia <= 0) {
        throw new Error(
            "El precio por día debe ser mayor que cero."
        );
    }

    if (unidadesTexto === "") {
        throw new Error(
            "Debe ingresar las unidades disponibles."
        );
    }

    const unidadesDisponibles = Number(unidadesTexto);

    if (
        !Number.isInteger(unidadesDisponibles) ||
        unidadesDisponibles < 0
    ) {
        throw new Error(
            "Las unidades disponibles deben ser un número entero igual o mayor que cero."
        );
    }

    return {
        modelo,
        categoria,
        descripcion: descripcion || null,
        precioPorDia,
        unidadesDisponibles
    };
}

async function guardar() {
    try {
        const id = obtenerValor("vehiculoId");
        const vehiculo = obtenerDatosVehiculo();

        let resultado;

        if (id) {
            if (!validarId(id)) {
                throw new Error(
                    "El ID del vehículo no es válido."
                );
            }

            resultado = await peticion(
                `${API_URL}/${encodeURIComponent(id)}`,
                {
                    method: "PUT",
                    body: JSON.stringify(vehiculo)
                }
            );
        } else {
            resultado = await peticion(API_URL, {
                method: "POST",
                body: JSON.stringify(vehiculo)
            });
        }

        if (resultado.ok) {
            limpiar();
        }
    } catch (error) {
        mostrar(
            {
                error: error.message
            },
            true
        );
    }
}

async function buscarPorId() {
    const id = obtenerValor("buscarId");

    if (!validarId(id)) {
        mostrar(
            {
                error: "Ingrese un ID válido mayor que cero."
            },
            true
        );

        return;
    }

    await peticion(
        `${API_URL}/${encodeURIComponent(id)}`
    );
}

async function listarTodos() {
    await peticion(API_URL);
}

async function eliminar() {
    const id = obtenerValor("eliminarId");

    if (!validarId(id)) {
        mostrar(
            {
                error: "Ingrese un ID válido mayor que cero."
            },
            true
        );

        return;
    }

    const confirmado = window.confirm(
        `¿Está seguro de eliminar el vehículo con ID ${id}?`
    );

    if (!confirmado) {
        return;
    }

    const resultado = await peticion(
        `${API_URL}/${encodeURIComponent(id)}`,
        {
            method: "DELETE"
        }
    );

    if (resultado.ok) {
        obtenerElemento("eliminarId").value = "";
    }
}

async function buscarPorCategoria() {
    const categoria = obtenerValor("qCategoria");
    const minTexto = obtenerValor("qMinUnidades");

    if (!categoria) {
        mostrar(
            {
                error: "Debe ingresar una categoría."
            },
            true
        );

        return;
    }

    const minUnidades =
        minTexto === "" ? 0 : Number(minTexto);

    if (
        !Number.isInteger(minUnidades) ||
        minUnidades < 0
    ) {
        mostrar(
            {
                error: "Las unidades mínimas deben ser un número entero igual o mayor que cero."
            },
            true
        );

        return;
    }

    const parametros = new URLSearchParams({
        categoria,
        minUnidades: String(minUnidades)
    });

    await peticion(
        `${API_URL}/por-categoria?${parametros.toString()}`
    );
}

async function buscarPorPrecio() {
    const minTexto = obtenerValor("qPrecioMin");
    const maxTexto = obtenerValor("qPrecioMax");

    if (minTexto === "" || maxTexto === "") {
        mostrar(
            {
                error: "Debe ingresar el precio mínimo y el precio máximo."
            },
            true
        );

        return;
    }

    const precioMin = Number(minTexto);
    const precioMax = Number(maxTexto);

    if (
        !Number.isFinite(precioMin) ||
        !Number.isFinite(precioMax)
    ) {
        mostrar(
            {
                error: "Los precios deben contener valores numéricos válidos."
            },
            true
        );

        return;
    }

    if (precioMin < 0 || precioMax < 0) {
        mostrar(
            {
                error: "Los precios no pueden ser negativos."
            },
            true
        );

        return;
    }

    if (precioMin > precioMax) {
        mostrar(
            {
                error: "El precio mínimo no puede ser mayor que el precio máximo."
            },
            true
        );

        return;
    }

    const parametros = new URLSearchParams({
        precioMin: String(precioMin),
        precioMax: String(precioMax)
    });

    await peticion(
        `${API_URL}/por-precio?${parametros.toString()}`
    );
}

async function buscarPorModelo() {
    const modelo = obtenerValor("qModelo");

    if (!modelo) {
        mostrar(
            {
                error: "Debe ingresar un modelo."
            },
            true
        );

        return;
    }

    const parametros = new URLSearchParams({
        modelo
    });

    await peticion(
        `${API_URL}/buscar?${parametros.toString()}`
    );
}

function limpiar() {
    const campos = [
        "vehiculoId",
        "modelo",
        "categoria",
        "descripcion",
        "precioPorDia",
        "unidadesDisponibles"
    ];

    campos.forEach((id) => {
        obtenerElemento(id).value = "";
    });

    obtenerElemento("modelo").focus();
}