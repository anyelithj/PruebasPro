"use client"; // [Next.js]: Client Component → menús interactivos, carrito y notificaciones
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, ChevronDown, CreditCard, GraduationCap, Settings2, ShoppingCart, TrendingUp, UserRound, Wallet, X } from "lucide-react";
import { asCategory, CATEGORY_META, relativeTime, type NotificationCategory } from "@/lib/notification-categories"; // [2026-11-22 · diseños 58/43]: icono, tono y tiempo relativo
import { useCart } from "@/hooks/useCart";
import { NOTIFICATIONS_STREAM, useSSE } from "@/hooks/useSSE"; // [Sprint 6.2]: avisos en tiempo real por Server-Sent Events
import { fmt, INTL_LOCALE } from "@aula/shared-i18n";
import { usePreferences } from "@/components/layout/PreferencesProvider";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { Dropdown } from "./Dropdown";
import { LanguageMenu, ThemeMenu, TopbarSearch } from "./PortalToolbar";
import { MobileNavButton } from "./MobileNav"; // [Hamburguesa]: abre el sidebar en < lg (el botón de contraer vive en la cabecera del sidebar)
// [PortalTopbar]: barra superior del portal como NeuroLearning — buscador · notificaciones · carrito · tema · idioma · menú de perfil | [Patrón]: Composite (compone menús independientes) | [Principio]: SRP (cada menú en su componente) + DRY (todos sobre Dropdown) | [Paradigma]: Declarativo + Reactivo

// `export interface` (TS): datos del usuario que el layout (servidor) ya conoce desde el JWT
export interface TopbarUser {
  name: string;
  email: string;
  roleLabel: string;
  initials: string;
  gradient: string; // Degradado del avatar según el rol
}

// `interface` (TS): forma de GET /api/notifications
interface NotificationItem {
  id: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
  category?: string; // [2026-11-22]: la calcula NestJS al publicar (avisos antiguos: rellenados por la migración)
  payload?: { href?: string } | null;
}

// [Globo contador]: accesible como texto oculto + número visible | reutilizado por notificaciones y carrito | [Principio]: DRY
function CountBadge({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <span className="absolute -right-1 -top-1 grid min-w-4 place-items-center rounded-full bg-destructive px-1 text-[9px] font-bold leading-4 text-white" aria-hidden>
      {n > 9 ? "9+" : n}
    </span>
  );
}

// ── Notificaciones ──
function NotificationsMenu() {
  const { t, locale } = usePreferences();
  const [data, setData] = useState<{ items: NotificationItem[]; unread: number } | null>(null);
  const [error, setError] = useState(false);
  const [tab, setTab] = useState<"all" | "unread" | NotificationCategory>("all"); // [2026-11-22]: pestaña activa (filtra las últimas cargadas)

  // [load]: GET al BFF | `useCallback` (React): referencia estable para el efecto y para onOpen
  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications");
      if (!res.ok) throw new Error(String(res.status));
      setData((await res.json()) as { items: NotificationItem[]; unread: number });
      setError(false);
    } catch {
      setError(true);
    }
  }, []);

  // [Carga inicial]: el contador aparece sin abrir el menú | setState solo dentro de callbacks asíncronos (`.then`) | `alive`: ignora la respuesta si el componente se desmontó
  useEffect(() => {
    let alive = true;
    fetch("/api/notifications")
      .then((r) => (r.ok ? (r.json() as Promise<{ items: NotificationItem[]; unread: number }>) : Promise.reject(new Error(String(r.status)))))
      .then((d) => alive && setData(d))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, []);

  // [Tiempo real · Sprint 6.2]: cada aviso nuevo entra arriba y suma al contador sin recargar | dedupe por `id` → el reenvío por Last-Event-ID no duplica | [Patrón]: Observer
  useSSE<NotificationItem>(NOTIFICATIONS_STREAM, "notification", (n) =>
    setData((prev) => {
      if (prev?.items.some((i) => i.id === n.id)) return prev;
      return { items: [n, ...(prev?.items ?? [])], unread: (prev?.unread ?? 0) + (n.isRead ? 0 : 1) };
    }),
  );

  const markAll = async () => {
    await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: "{}" });
    await load();
  };

  // [markOne · RF-152]: al pulsar un aviso no leído se marca leído (optimista: punto azul y contador cambian al instante) | PATCH por la ruta comodín del BFF → NestJS /notifications/:id/read
  // `encodeURIComponent` (Web API): el id nunca altera la ruta · `keepalive` (Fetch): la petición termina aunque el clic navegue a otra página
  const markOne = (n: NotificationItem) => {
    if (n.isRead) return;
    setData((prev) => prev && { items: prev.items.map((i) => (i.id === n.id ? { ...i, isRead: true } : i)), unread: Math.max(0, prev.unread - 1) });
    void fetch(`/api/notifications/${encodeURIComponent(n.id)}/read`, { method: "PATCH", keepalive: true }).catch(() => void load()); // Si falla, recarga el estado real del servidor
  };

  // [dismiss · 2026-11-22]: «Descartar» = DELETE /notifications/:id (solo propias: NestJS filtra por userId) · optimista
  const dismiss = (n: NotificationItem) => {
    setData((prev) => prev && { items: prev.items.filter((i) => i.id !== n.id), unread: Math.max(0, prev.unread - (n.isRead ? 0 : 1)) });
    void fetch(`/api/notifications/${encodeURIComponent(n.id)}`, { method: "DELETE", keepalive: true }).catch(() => void load());
  };

  const unread = data?.unread ?? 0;
  const items = data?.items ?? [];
  // [Pestañas · diseño 58]: Todas · No leídas · una por categoría PRESENTE en las cargadas (con su número) | `Map` (ES2015) conserva el orden de aparición
  const byCat = new Map<NotificationCategory, number>();
  for (const n of items) byCat.set(asCategory(n.category), (byCat.get(asCategory(n.category)) ?? 0) + 1);
  const tabs: Array<{ key: typeof tab; label: string; n: number }> = [
    { key: "all", label: t.topbar.tabAll, n: items.length },
    { key: "unread", label: t.topbar.tabUnread, n: items.filter((n) => !n.isRead).length },
    ...[...byCat].map(([key, n]) => ({ key, label: t.topbar.categories[key], n })),
  ];
  const shown = items.filter((n) => tab === "all" || (tab === "unread" ? !n.isRead : asCategory(n.category) === tab));
  return (
    <Dropdown
      label={`${t.topbar.notifications}${unread ? ` (${unread})` : ""}`}
      trigger={<Bell className="size-4" aria-hidden />}
      triggerClassName="size-9 justify-center"
      badge={<CountBadge n={unread} />}
      panelRole="dialog"
      panelClassName="w-96 max-w-[calc(100vw-2rem)]"
      onOpen={() => void load()}
    >
      {(close) => (
        <div>
          {/* [Cabecera · diseño 58]: título + «N nuevas» · «Marcar leídas» · ajustes (preferencias) */}
          <div className="flex items-center gap-2 border-b border-border px-4 py-2.5">
            <b className="text-sm">{t.topbar.notifications}</b>
            {unread > 0 && <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">{fmt(t.topbar.newCount, { n: unread })}</span>}
            <span className="ml-auto flex items-center gap-1">
              {unread > 0 && (
                <button type="button" onClick={() => void markAll()} className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-semibold text-primary hover:bg-muted" title={t.topbar.markAllRead} aria-label={t.topbar.markAllRead}>
                  <CheckCheck aria-hidden className="size-3.5" /> {t.topbar.markRead}
                </button>
              )}
              <a href="/notificaciones?preferencias=1" onClick={close} className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted" aria-label={t.topbar.preferences} title={t.topbar.preferences}>
                <Settings2 aria-hidden className="size-4" />
              </a>
            </span>
          </div>
          {/* [Pestañas]: botones con aria-pressed (filtran la lista cargada) | flex-wrap → sin scroll horizontal en móvil */}
          {items.length > 0 && (
            <div role="group" aria-label={t.topbar.notifications} className="flex flex-wrap gap-1 border-b border-border px-3 py-2">
              {tabs.map((x) => (
                <button key={x.key} type="button" aria-pressed={tab === x.key} onClick={() => setTab(x.key)} className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${tab === x.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}>
                  {x.label} <span className="opacity-80">{x.n}</span>
                </button>
              ))}
            </div>
          )}
          {error ? (
            <p className="px-4 py-6 text-center type-meta text-tone-danger">{t.topbar.notificationsError}</p>
          ) : !shown.length ? (
            <p className="px-4 py-6 text-center type-meta text-muted-foreground">{t.topbar.noNotifications}</p>
          ) : (
            <ul className="max-h-96 overflow-y-auto">
              {shown.map((n) => {
                const cat = asCategory(n.category);
                const { icon: Icon, tone } = CATEGORY_META[cat];
                // [Seguridad]: solo rutas internas ("/…", nunca "//dominio") → sin open redirect desde un aviso
                const href = n.payload?.href?.startsWith("/") && !n.payload.href.startsWith("//") ? n.payload.href : null;
                return (
                  // [Aviso · diseño 58]: icono de la categoría · título + punto de no leída · cuerpo · «hace 10 min · Categoría» · Abrir / Descartar
                  <li key={n.id} className={`flex gap-3 border-b border-border px-4 py-3 last:border-0 ${n.isRead ? "" : "bg-tone-brand-soft/40"}`}>
                    <span aria-hidden className={`grid size-9 shrink-0 place-items-center rounded-full ${tone}`}><Icon className="size-4" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-start gap-1.5 text-xs font-semibold">
                        {/* [Título pulsable]: con destino → enlace (marca leído y navega) · sin destino → botón que marca leído (teclado + lector de pantalla) */}
                        {href ? (
                          <Link href={href} onClick={() => (markOne(n), close())} className="min-w-0 flex-1 text-left hover:underline">{n.title}</Link>
                        ) : (
                          <button type="button" onClick={() => markOne(n)} className="min-w-0 flex-1 text-left hover:underline">{n.title}</button>
                        )}
                        {!n.isRead && <span className="mt-1 size-2 shrink-0 rounded-full bg-primary" aria-label="no leída" />}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">{n.body}</p>
                      <p className="mt-1 font-mono text-[10px] text-muted-foreground">
                        {/* `title` con la fecha completa (ECMA-402) · el texto visible es relativo */}
                        <time dateTime={n.createdAt} title={new Date(n.createdAt).toLocaleString(INTL_LOCALE[locale])}>{relativeTime(n.createdAt, INTL_LOCALE[locale])}</time> · {t.topbar.categories[cat]}
                      </p>
                      <p className="mt-1.5 flex flex-wrap gap-2">
                        {href && (
                          <Link href={href} onClick={() => (markOne(n), close())} tabIndex={-1} aria-hidden className="rounded-md bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground hover:opacity-90">
                            {t.topbar.open}
                          </Link>
                        )}
                        <button type="button" onClick={() => dismiss(n)} className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold text-muted-foreground hover:bg-muted" aria-label={fmt(t.topbar.dismissLabel, { title: n.title })}>
                          <X aria-hidden className="size-3" /> {t.topbar.dismiss}
                        </button>
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {/* [Bandeja completa]: pantalla Angular /notificaciones (rewrite) → <a> con navegación completa, no <Link> */}
          <div className="flex items-center justify-between border-t border-border px-4 py-2.5 text-xs font-semibold">
            <a href="/notificaciones" onClick={close} className="text-primary hover:underline">{t.topbar.history} →</a>
            <a href="/notificaciones?preferencias=1" onClick={close} className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground">
              <Settings2 aria-hidden className="size-3.5" /> {t.topbar.preferences}
            </a>
          </div>
        </div>
      )}
    </Dropdown>
  );
}

// ── Carrito ──
function CartMenu() {
  const { t, locale } = usePreferences();
  const { items, remove, total, currency } = useCart();
  // `Intl.NumberFormat` (ECMA-402): moneda con formato del idioma (stdlib)
  const money = (v: number) => new Intl.NumberFormat(INTL_LOCALE[locale], { style: "currency", currency }).format(v);
  return (
    <Dropdown
      label={`${t.topbar.cart}${items.length ? ` (${items.length})` : ""}`}
      trigger={<ShoppingCart className="size-4" aria-hidden />}
      triggerClassName="size-9 justify-center"
      badge={<CountBadge n={items.length} />}
      panelRole="dialog"
      panelClassName="w-80 max-w-[calc(100vw-2rem)]"
    >
      {(close) => (
        <div>
          <div className="border-b border-border px-4 py-2.5">
            <b className="text-sm"><ShoppingCart aria-hidden className="inline size-4 align-[-0.125em]" /> {t.topbar.cart}</b>
          </div>
          {!items.length ? (
            <p className="px-4 py-6 text-center type-meta text-muted-foreground">{t.topbar.cartEmpty}</p>
          ) : (
            <>
              <ul className="max-h-72 overflow-y-auto">
                {items.map((i) => (
                  <li key={i.id} className="flex items-center gap-2 border-b border-border px-4 py-2.5 last:border-0">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ background: i.color }} aria-hidden />
                    <Link href={i.href} onClick={close} className="min-w-0 flex-1 truncate text-xs font-semibold text-foreground hover:text-primary">
                      {i.title}
                    </Link>
                    <span className="eeg-mono text-xs">{money(i.price)}</span>
                    <button type="button" onClick={() => remove(i.id)} aria-label={fmt(t.topbar.remove, { title: i.title })} className="btn btn-ghost btn-sm px-2! text-tone-danger">
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
              <div className="space-y-2 border-t border-border px-4 py-3">
                <div className="flex justify-between text-sm">
                  <span>{t.topbar.total}</span>
                  <b className="eeg-mono">{money(total)}</b>
                </div>
                {/* [Sprint 7.4]: el pago vive en la pantalla Angular /checkout (Stripe embebido) → <a> con navegación completa (rewrite), no <Link> */}
                <a href="/checkout" onClick={close} aria-describedby="checkout-soon" className="btn btn-primary btn-sm w-full">
                  {t.topbar.checkout}
                </a>
                <p id="checkout-soon" className="text-center type-meta text-muted-foreground">
                  {t.topbar.checkoutSoon}
                </p>
              </div>
            </>
          )}
        </div>
      )}
    </Dropdown>
  );
}

// ── Menú de perfil ──
function ProfileMenu({ user }: { user: TopbarUser }) {
  const { t } = usePreferences();
  const item = "block px-4 py-2 text-sm text-foreground hover:bg-muted focus-visible:bg-muted focus-visible:outline-none";
  return (
    <Dropdown
      label={t.topbar.profileMenu}
      triggerClassName="h-9 pl-1 pr-2.5"
      trigger={
        <>
          <span className="grid size-7 place-items-center rounded-full text-[11px] font-bold text-white" style={{ background: user.gradient }} aria-hidden>
            {user.initials}
          </span>
          <span className="hidden max-w-28 truncate lg:inline">{user.name}</span>
          <ChevronDown className="size-3 opacity-60" aria-hidden />
        </>
      }
      panelClassName="w-60"
    >
      {(close) => (
        <div>
          <div className="border-b border-border px-4 py-3">
            <b className="block truncate text-sm">{user.name}</b>
            <span className="block truncate text-[11px] text-muted-foreground">{user.email}</span>
            <span className="badge mt-1.5 bg-tone-brand-soft text-tone-brand">{user.roleLabel}</span>
          </div>
          <Link href="/profile/edit" role="menuitem" onClick={close} className={item}>
            <UserRound aria-hidden className="inline size-4 align-[-0.125em]" /> {t.topbar.myProfile}
          </Link>
          <Link href="/profile" role="menuitem" onClick={close} className={item}>
            <TrendingUp aria-hidden className="inline size-4 align-[-0.125em]" /> {t.topbar.myProgress}
          </Link>
          {/* [Sprint 7.4]: historial de pagos en Angular (/pagos) → <a> con navegación completa */}
          <a href="/pagos" role="menuitem" onClick={close} className={item}>
            <CreditCard aria-hidden className="inline size-4 align-[-0.125em]" /> {t.topbar.myPayments}
          </a>
          <a href="/wallet" role="menuitem" onClick={close} className={item}>
            <Wallet aria-hidden className="inline size-4 align-[-0.125em]" /> {t.topbar.myWallet}
          </a>
          <a href="/certificados" role="menuitem" onClick={close} className={item}>
            <GraduationCap aria-hidden className="inline size-4 align-[-0.125em]" /> {t.topbar.myCertificates}
          </a>
          <div className="border-t border-border p-1">
            <LogoutButton />
          </div>
        </div>
      )}
    </Dropdown>
  );
}

// `export function`: barra completa | `sticky top-0`: queda visible al hacer scroll
// [Responsive]: móvil → fila 1: hamburguesa + iconos, fila 2: buscador a todo el ancho (`order-last basis-full`) · desde sm todo en una fila
export function PortalTopbar({ user }: { user: TopbarUser }) {
  return (
    <header data-portal-topbar className="sticky top-0 z-30 -mx-4 mb-2 flex flex-wrap items-center gap-2 border-b border-border bg-background/90 px-4 py-3 backdrop-blur md:-mx-8 md:px-8">
      <MobileNavButton />
      <TopbarSearch className="order-last basis-full sm:order-none sm:basis-auto sm:flex-1 md:max-w-sm" />
      <div className="ml-auto flex items-center gap-1.5">
        <NotificationsMenu />
        <CartMenu />
        <ThemeMenu />
        <LanguageMenu />
        <ProfileMenu user={user} />
      </div>
    </header>
  );
}
