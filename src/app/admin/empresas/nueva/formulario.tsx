"use client";

import { useActionState } from "react";
import Link from "next/link";
import { crearEmpresa } from "@/acciones/admin";
import { Aviso, Campo, Tarjeta, claseBoton } from "@/components/ui";
import { BotonEnviar } from "@/components/boton-enviar";
import { PanelCredenciales } from "@/components/credenciales";
import { DIAS_PRUEBA } from "@/lib/suscripcion";

export function FormularioNuevaEmpresa() {
  const [estado, accion] = useActionState(crearEmpresa, undefined);
  const e = estado?.errores;

  if (estado?.creada) {
    return (
      <Tarjeta className="space-y-5">
        <h2 className="text-lg text-[1.0625rem] font-extrabold text-zinc-950">Empresa creada</h2>
        <PanelCredenciales credenciales={estado.creada.credenciales} />
        <div className="flex flex-wrap gap-3 border-t border-zinc-200 pt-4">
          <Link href={`/admin/empresas/${estado.creada.empresaId}`} className={claseBoton}>
            Ver la empresa
          </Link>
          <Link
            href="/admin"
            className="inline-flex items-center px-2 text-sm font-medium text-zinc-600 hover:text-zinc-950"
          >
            Volver al listado
          </Link>
        </div>
      </Tarjeta>
    );
  }

  return (
    <form action={accion} className="space-y-6">
      {estado?.mensaje && <Aviso>{estado.mensaje}</Aviso>}

      <Tarjeta className="space-y-4">
        <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Datos de la empresa</h2>
        <Campo etiqueta="Nombre comercial" name="nombre" defaultValue={estado?.valores?.nombre} required errores={e?.nombre} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="NIF / CIF" name="nif" defaultValue={estado?.valores?.nif} autoCapitalize="characters" errores={estado?.errores?.nif} />
          <Campo
            etiqueta="Gremio"
            name="gremio" defaultValue={estado?.valores?.gremio}
            placeholder="Fontanería, electricidad…"
            list="gremios" errores={estado?.errores?.gremio} />
          <Campo etiqueta="Email de la empresa" name="email" defaultValue={estado?.valores?.email} type="email" errores={e?.email} />
          <Campo etiqueta="Teléfono" name="telefono" defaultValue={estado?.valores?.telefono} type="tel" errores={estado?.errores?.telefono} />
        </div>
        <Campo etiqueta="Dirección" name="direccion" defaultValue={estado?.valores?.direccion} autoComplete="street-address" errores={estado?.errores?.direccion} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Campo etiqueta="Código postal" name="codigoPostal" defaultValue={estado?.valores?.codigoPostal} inputMode="numeric" errores={estado?.errores?.codigoPostal} />
          <Campo etiqueta="Localidad" name="localidad" defaultValue={estado?.valores?.localidad} errores={estado?.errores?.localidad} />
          <Campo etiqueta="Provincia" name="provincia" defaultValue={estado?.valores?.provincia} errores={estado?.errores?.provincia} />
        </div>
        <datalist id="gremios">
          {[
            "Fontanería",
            "Electricidad",
            "Cerrajería",
            "Cristalería",
            "Carpintería",
            "Pintura",
            "Albañilería",
            "Climatización",
            "Multiservicios",
          ].map((g) => (
            <option key={g} value={g} />
          ))}
        </datalist>
      </Tarjeta>

      <Tarjeta className="space-y-4">
        <div>
          <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Responsable</h2>
          <p className="text-sm text-zinc-500">
            Será el usuario propietario: gestiona la empresa y da de alta a sus empleados.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombre y apellidos" name="propietarioNombre" defaultValue={estado?.valores?.propietarioNombre} required errores={e?.propietarioNombre} />
          <Campo
            etiqueta="Email de acceso"
            name="propietarioEmail" defaultValue={estado?.valores?.propietarioEmail}
            type="email"
            required
            errores={e?.propietarioEmail}
          />
        </div>
      </Tarjeta>

      <Tarjeta className="space-y-4">
        <div>
          <h2 className="text-[1.0625rem] font-extrabold text-zinc-950">Suscripción</h2>
          <p className="text-sm text-zinc-500">Lo puedes cambiar más adelante en la ficha de la empresa.</p>
        </div>
        <label className="flex items-start gap-3 text-sm text-zinc-800">
          <input
            type="checkbox"
            name="prueba"
            // Al volver con errores, el navegador solo envía la casilla si estaba marcada.
            defaultChecked={estado?.valores ? estado.valores.prueba === "on" : true}
            className="mt-0.5 size-4 accent-marca-700"
          />
          <span>
            <span className="font-medium">Empezar con {DIAS_PRUEBA} días de prueba gratis</span>
            <span className="block text-zinc-500">Durante la prueba no tiene que pagar nada.</span>
          </span>
        </label>
        <div className="sm:max-w-xs">
          <Campo
            etiqueta="Cuota mensual (€)"
            name="cuota"
            inputMode="decimal"
            placeholder="Sin fijar"
            defaultValue={estado?.valores?.cuota}
            errores={e?.cuota}
            ayuda="Opcional. Déjalo vacío si aún no lo habéis hablado."
          />
        </div>
      </Tarjeta>

      <div className="flex justify-end">
        <BotonEnviar textoPendiente="Creando…">Crear empresa</BotonEnviar>
      </div>
    </form>
  );
}
