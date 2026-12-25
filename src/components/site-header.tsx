"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const sousNav = [
  { href: "/deposer?type=AMENDE", label: "Amende forfaitaire", desc: "Contravention 1re à 3e classe" },
  { href: "/deposer?type=AMENDE&nature=CONTENTIEUX", label: "Amende de 4e ou 5e classe", desc: "Contentieux contraventionnel" },
  { href: "/deposer?type=SUSPENSION", label: "Suspension de permis", desc: "Recours en annulation" },
  { href: "/deposer?type=AMENDE&nature=FPS", label: "Stationnement payant (FPS)", desc: "Forfait de post-stationnement" },
];

const nav = [
  { href: "/#fonctionnement", label: "Fonctionnement" },
  { label: "Contester" },
  { href: "/pricing", label: "Tarifs" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [openSub, setOpenSub] = useState(false);
  const subRef = useRef<HTMLDivElement>(null);

  // Ferme le menu déroulant si clic à l'extérieur ou Échap.
  useEffect(() => {
    if (!openSub) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpenSub(false);
    }
    function onClick(e: MouseEvent) {
      if (subRef.current && !subRef.current.contains(e.target as Node)) {
        setOpenSub(false);
      }
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick, true);
    };
  }, [openSub]);

  function fermer() {
    setOpen(false);
    setOpenSub(false);
  }

  return (
    <header className="sticky top-0 z-40 w-full border-b border-zinc-200 bg-white/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2 font-semibold" aria-label="Recours Permis PV - Accueil">
          <span className="whitespace-nowrap text-zinc-900 tracking-tight">Recours Permis</span>
          <span className="rounded-md bg-emerald-600 px-1.5 py-0.5 text-xs font-bold tracking-wide text-white" aria-hidden>
            PV
          </span>
        </Link>

        {/* Menu ordinateur : ≥ 1024 px */}
        <nav className="hidden items-center gap-6 text-sm font-medium text-zinc-600 lg:flex" aria-label="Navigation principale">
          {nav.map((item) =>
            item.href ? (
              <Link key={item.label} href={item.href} className="whitespace-nowrap rounded px-1 py-1 hover:text-zinc-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600">
                {item.label}
              </Link>
            ) : (
              <div key={item.label} ref={subRef} className="relative">
                <button
                  type="button"
                  aria-expanded={openSub}
                  aria-controls="desktop-subnav"
                  onClick={() => setOpenSub((v) => !v)}
                  className="whitespace-nowrap rounded px-1 py-1 hover:text-zinc-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600"
                >
                  {item.label}
                  <span className="ml-1 text-xs" aria-hidden>{openSub ? "▲" : "▾"}</span>
                </button>
                {openSub && (
                  <ul id="desktop-subnav" className="absolute left-0 top-full mt-2 w-72 rounded-xl border border-zinc-200 bg-white p-2 shadow-lg">
                    {sousNav.map((s) => (
                      <li key={s.href}>
                        <Link
                          href={s.href}
                          onClick={() => setOpenSub(false)}
                          className="block rounded-lg px-3 py-2.5 hover:bg-zinc-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600"
                        >
                          <span className="block whitespace-nowrap text-sm font-medium text-zinc-800">
                            {s.label}
                          </span>
                          <span className="block whitespace-nowrap text-xs text-zinc-500">
                            {s.desc}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ),
          )}
        </nav>

        <div className="flex items-center gap-3">
          <Link href="/login" className="hidden whitespace-nowrap text-sm font-medium text-zinc-700 hover:text-zinc-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600 lg:inline">
            Connexion
          </Link>
          <Link href="/deposer?type=AMENDE" className="hidden whitespace-nowrap rounded-full bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600 focus-visible:outline-offset-2 lg:inline">
            Commencer
          </Link>
          <button
            type="button"
            aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={open}
            aria-controls="mobile-nav"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600 lg:hidden"
          >
            <span aria-hidden>{open ? "✕" : "☰"}</span>
          </button>
        </div>
      </div>

      {open && (
        <nav id="mobile-nav" aria-label="Navigation mobile" className="border-t border-zinc-200 bg-white px-6 py-4 lg:hidden">
          <ul className="flex flex-col gap-1">
            <li>
              <Link href="/#fonctionnement" onClick={fermer} className="block rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600" style={{ minHeight: 44 }}>
                Fonctionnement
              </Link>
            </li>
            <li>
              <span className="block px-3 py-1 text-xs font-semibold uppercase tracking-wide text-zinc-400">Contester</span>
            </li>
            {sousNav.map((s) => (
              <li key={s.href}>
                <Link
                  href={s.href}
                  onClick={fermer}
                  className="block rounded-lg px-3 py-2.5 hover:bg-zinc-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600"
                  style={{ minHeight: 44 }}
                >
                  <span className="block text-sm font-medium text-zinc-800">{s.label}</span>
                  <span className="block text-xs text-zinc-500">{s.desc}</span>
                </Link>
              </li>
            ))}
            <li className="border-t border-zinc-100 pt-1">
              <Link href="/pricing" onClick={fermer} className="block rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600" style={{ minHeight: 44 }}>
                Tarifs
              </Link>
            </li>
            <li className="mt-2 flex gap-2 border-t border-zinc-100 pt-3">
              <Link href="/login" onClick={fermer} className="flex-1 rounded-full border border-zinc-300 px-4 py-2 text-center text-sm font-semibold text-zinc-700 hover:bg-zinc-50" style={{ minHeight: 44 }}>
                Connexion
              </Link>
              <Link href="/deposer?type=AMENDE" onClick={fermer} className="flex-1 rounded-full bg-emerald-700 px-4 py-2 text-center text-sm font-semibold text-white hover:bg-emerald-800" style={{ minHeight: 44 }}>
                Commencer
              </Link>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}