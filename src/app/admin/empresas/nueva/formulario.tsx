"use client";

import { useActionState } from "react";
import Link from "next/link";
import { crearEmpresa } from "@/acciones/admin";
import { Aviso, Campo, Tarjeta, claseBoton } from "@/components/ui";
import { BotonEnviar } from "@/components/boton-enviar";
import { PanelCredenciales } from "@/components/credenciales";

export function FormularioNuevaEmpresa() {
  const [estado, accion] = useActionState(crearEmpresa, undefined);
  const e = estado?.errores;

  if (estado?.creada) {
    return (
      <Tarjeta className="space-y-5">
        <h2 className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">Empresa creada</h2>
        <PanelCredenciales credenciales={estado.creada.credenciales} />
        <div className="flex flex-wrap gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
          <Link href={`/admin/empresas/${estado.creada.empresaId}`} className={claseBoton}>
            Ver la empresa
          </Link>
          <Link
            href="/admin"
            className="inline-flex items-center px-2 text-sm font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-400"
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
        <h2 className="font-semibold text-zinc-950 dark:text-zinc-50">Datos de la empresa</h2>
        <Campo etiqueta="Nombre comercial" name="nombre" defaultValue={estado?.valores?.nombre} required errores={e?.nombre} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="NIF / CIF" name="nif" defaultValue={estado?.valores?.nif} autoCapitalize="characters" />
          <Campo
            etiqueta="Gremio"
            name="gremio" defaultValue={estado?.valores?.gremio}
            placeholder="Fontanería, electricidad…"
            list="gremios"
          />
          <Campo etiqueta="Email de la empresa" name="email" defaultValue={estado?.valores?.email} type="email" errores={e?.email} />
          <Campo etiqueta="Teléfono" name="telefono" defaultValue={estado?.valores?.telefono} type="tel" />
        </div>
        <Campo etiqueta="Dirección" name="direccion" defaultValue={estado?.valores?.direccion} autoComplete="street-address" />
        <div className="grid gap-4 sm:grid-cols-3">
          <Campo etiqueta="Código postal" name="codigoPostal" defaultValue={estado?.valores?.codigoPostal} inputMode="numeric" />
          <Campo etiqueta="Localidad" name="localidad" defaultValue={estado?.valores?.localidad} />
          <Campo etiqueta="Provincia" name="provincia" defaultValue={estado?.valores?.provincia} />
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
          <h2 className="font-semibold text-zinc-950 dark:text-zinc-50">Responsable</h2>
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

      <div className="flex justify-end">
        <BotonEnviar textoPendiente="Creando…">Crear empresa</BotonEnviar>
      </div>
    </form>
  );
}
