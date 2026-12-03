import { GraduationCap, ShieldCheck, UserCog, Users } from "lucide-react"; // Iconos SVG (mismo set que el menú)
import { StatCard, StatGrid } from "@/components/portal/StatCard"; // [Reutilizar]: misma tarjeta KPI que Gestión → Exámenes y Reportes
import { getUserStats } from "@/lib/quiz-api";
// [UserStatsCards · 2026-11-19]: fila de tarjetas de Gestión → Usuarios con el diseño docs/03 (cifra + sufijo + icono + pie con el desglose)
// [Datos]: NestJS GET /users/stats (total y conteo por rol desde la BD) → nada quemado
// [Patrón]: Container (RSC async) + Presentational (StatCard) | [Principio]: SRP + DRY | [Paradigma]: Declarativo | [A11y]: <section> con nombre; cifras en texto

const nf = new Intl.NumberFormat("es"); // `Intl.NumberFormat` (ECMA-402): separador de miles
// [share]: «35 % del total» | Función pura · total 0 → «—»
const share = (n: number, total: number) => (total > 0 ? `${nf.format(Math.round((n / total) * 1000) / 10)} % del total` : "—");

export async function UserStatsCards() {
  // `try/catch`: si NestJS no responde, la tabla sigue funcionando (fail-soft) → la fila no se pinta
  let s: Awaited<ReturnType<typeof getUserStats>>;
  try {
    s = await getUserStats();
  } catch {
    return null;
  }
  const by = (role: string) => s.byRole[role] ?? 0;
  return (
    <StatGrid label="Resumen de usuarios">
      <StatCard
        label="Usuarios registrados"
        icon={Users}
        value={nf.format(s.total)}
        valueSuffix="cuentas"
        footer={<span>{nf.format(by("USER"))} estudiantes · {nf.format(by("TEACHER"))} docentes · {nf.format(by("ADMIN"))} admin</span>}
      />
      <StatCard label="Estudiantes" icon={GraduationCap} tone="info" value={nf.format(by("USER"))} valueSuffix="alumnos" footer={<span>{share(by("USER"), s.total)}</span>} />
      <StatCard label="Docentes" icon={UserCog} tone="success" value={nf.format(by("TEACHER"))} valueSuffix="profesores" footer={<span>{share(by("TEACHER"), s.total)}</span>} />
      <StatCard label="Administradores" icon={ShieldCheck} tone="warning" value={nf.format(by("ADMIN"))} valueSuffix="cuentas" footer={<span>{share(by("ADMIN"), s.total)}</span>} />
    </StatGrid>
  );
}
