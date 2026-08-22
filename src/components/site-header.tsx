import Link from "next/link";
import { getSession } from "@/lib/auth";
import { hasAtLeast } from "@/lib/roles";
import { LogoutButton } from "@/components/logout-button";

export async function SiteHeader() {
  const session = await getSession();

  return (
    <header className="border-b border-emerald-100 bg-white">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-bold text-emerald-700">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-600 text-white">EB</span>
          <span className="text-lg">ECO Bus</span>
        </Link>

        <nav className="flex items-center gap-1 text-sm font-medium text-slate-600">
          <Link className="rounded-lg px-3 py-2 hover:bg-emerald-50 hover:text-emerald-700" href="/search">
            Book a trip
          </Link>
          <Link className="rounded-lg px-3 py-2 hover:bg-emerald-50 hover:text-emerald-700" href="/track">
            Track buses
          </Link>
          {session && (
            <Link className="rounded-lg px-3 py-2 hover:bg-emerald-50 hover:text-emerald-700" href="/bookings">
              My tickets
            </Link>
          )}
          {session && hasAtLeast(session.role, "OPERATOR") && (
            <Link className="rounded-lg px-3 py-2 hover:bg-emerald-50 hover:text-emerald-700" href="/admin">
              Operations
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-2">
          {session ? (
            <>
              <span className="hidden text-sm text-slate-500 sm:inline">
                {session.name} · {session.role.toLowerCase()}
              </span>
              <LogoutButton />
            </>
          ) : (
            <>
              <Link className="btn-secondary" href="/login">
                Sign in
              </Link>
              <Link className="btn-primary" href="/register">
                Create account
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
