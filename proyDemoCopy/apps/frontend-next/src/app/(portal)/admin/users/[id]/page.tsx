import { BackLink } from "@/components/shared/BackLink"; // [2026-10-23]: enlace «volver» uniforme (icono + texto)
import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getUser } from "@/lib/quiz-api";
import { DeactivateUserButton } from "@/components/admin/DeactivateUserButton";
import { PhoneLink } from "@/components/shared/PhoneLink"; // [2026-10-24]: teléfono como enlace `tel:` (o «—»)
import { DetailHeader, ToneBadge } from "@/components/shared/DetailHeader"; // [2026-11-18]: MISMA cabecera que el detalle de Exámenes, Cursos y Recursos
import { Tip } from "@/components/ui/tooltip"; // [2026-11-18]: texto del botón de solo icono al pasar el ratón o enfocar
import { RowActions } from "@/components/admin/RowActions"; // [2026-11-18]: «Editar» como icono con tooltip → modal con el formulario
import { History } from "lucide-react";
// [Página /admin/users/:id]: "Ver" usuario — ficha de solo lectura con accesos a editar, historial y activar/desactivar | [Patrón]: Container (RSC) + Presentational + Composition (DetailHeader) | [Principio]: SRP + DRY | [Paradigma]: Declarativo
// [2026-11-18]: mismo diseño que «Ver detalle» de Exámenes y Cursos → cabecera `surface` (avatar 64 px · nombre · rol · estado · acciones) y rejilla de tarjetas por tema (Cuenta · Perfil · Actividad)

export const metadata: Metadata = {
  title: "Gestión · Usuario",
  robots: { index: false, follow: false }, // Privada: no indexar
};

export const dynamic = "force-dynamic"; // Depende de la sesión → render por petición

// [Etiquetas de rol]: `as const` (TS) → literales inmutables
const ROLE_LABEL = { USER: "Estudiante", TEACHER: "Docente", ADMIN: "Administrador" } as const;

export default async function UserDetailPage(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const user = await getUser(id).catch(() => notFound()); // `notFound()` (Next.js): 404 si no existe o no hay permiso
  const name = `${user.firstName} ${user.lastName}`;
  // `Intl.DateTimeFormat` vía toLocaleDateString (ECMA-402): fecha legible sin librerías
  const created = new Date(user.createdAt).toLocaleDateString("es-ES", { year: "numeric", month: "long", day: "2-digit" });

  // [Tarjetas]: pares etiqueta/valor agrupados por tema → <dl> semántico en cada DetailCard | [Patrón]: Data-driven rendering | `ReadonlyArray` (TS): inmutables
  type Row = readonly [string, ReactNode];
  const cards: ReadonlyArray<{ title: string; rows: ReadonlyArray<Row> }> = [
    {
      title: "Cuenta",
      rows: [
        ["Email", <span key="e" className="font-mono text-xs break-all">{user.email}</span>],
        ["Teléfono", <PhoneLink key="p" phone={user.phone} />], // [Fix 2026-10-24]: GET /users/:id ya devuelve el teléfono
        ["Email verificado", user.isEmailVerified ? "Sí" : "No"],
      ],
    },
    {
      title: "Perfil",
      // Spread condicional: solo los estudiantes tienen sección
      rows: [["Rol", ROLE_LABEL[user.role]], ...(user.role === "USER" ? [["Sección", user.section || "—"] as Row] : [])],
    },
    {
      title: "Actividad",
      rows: [
        ["Estado", user.isActive ? "Activo" : "Inactivo"],
        ["Registro", created],
      ],
    },
  ];

  return (
    <div className="w-full space-y-5 py-4">
      <BackLink href="/admin/users" memo="users">Volver a usuarios</BackLink>

      {/* [Cabecera]: DetailHeader (pieza compartida con Exámenes, Cursos y Recursos) | icono = avatar de iniciales (decorativo) */}
      <DetailHeader
        icon={
          <span className="text-2xl font-bold">
            {user.firstName.charAt(0)}
            {user.lastName.charAt(0)}
          </span>
        }
        title={name}
        meta={
          <>
            {ROLE_LABEL[user.role]} · <span className="font-mono text-xs">{user.email}</span> ·{" "}
            {/* [A11y]: el estado va en TEXTO dentro de la insignia (no solo color) */}
            <ToneBadge tone={user.isActive ? "brand" : "muted"}>{user.isActive ? "Activo" : "Inactivo"}</ToneBadge>
          </>
        }
        actions={
          <>
            {/* [Acciones]: iconos con tooltip — Editar (modal) · Historial (solo estudiantes) · Desactivar/Habilitar */}
            <RowActions title={name} editHref={`/admin/users/${user.id}/edit`} deleteTitle="" />
            {user.role === "USER" && (
              // [2026-11-18]: solo icono (como el resto de acciones) · nombre accesible en aria-label y texto en el tooltip
              <Tip label="Historial de exámenes">
                <Link href={`/teacher/students/${user.id}/history`} className="btn btn-outline btn-sm size-8 px-0!" aria-label={`Historial de exámenes: ${name}`}>
                  <History aria-hidden className="size-4" />
                </Link>
              </Tip>
            )}
            <DeactivateUserButton icon userId={user.id} userName={name} isActive={user.isActive} />
          </>
        }
      />

      {/* [Cuerpo · 2026-11-18]: UN panel `surface` a todo el ancho con secciones separadas por líneas (divide-y), igual que la lista de preguntas
          del detalle de Exámenes · cada sección = título + <dl> en rejilla (1 → 2 → 3 columnas) con la etiqueta encima del valor
          [A11y]: <section> con aria-labelledby (su <h2>) y <dl>/<dt>/<dd> semánticos | [Patrón]: Data-driven rendering | [Principio]: DRY */}
      <div className="surface divide-y divide-border">
        {cards.map((c) => (
          <section key={c.title} aria-labelledby={`sec-${c.title}`} className="p-5">
            <h2 id={`sec-${c.title}`} className="title-overline mb-3 text-muted-foreground">
              {c.title}
            </h2>
            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
              {c.rows.map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="type-meta text-muted-foreground">{label}</dt>
                  <dd className="mt-0.5 font-medium break-words">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </div>
  );
}
