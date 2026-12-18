import Link from "next/link";
import { AdminNav } from "../../_components/AdminNav";
import SessionsClient from "./_components/SessionsClient";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default function SessionsPage() {
  return (
    <main className="min-h-screen bg-gray-950 text-white px-6 py-8">
      <div className="max-w-6xl mx-auto">
        <AdminNav />

        <div className="mb-6">
          <Link
            href="/admin/drills"
            className="text-xs text-gray-400 hover:text-white"
          >
            ← All drills
          </Link>
          <h1 className="text-2xl font-semibold mt-2">Daily Sessions</h1>
          <p className="text-gray-400 text-sm mt-1">
            Weekly drill sessions — Warm Up → Hand Eye → skill drills in rotating patterns.
          </p>
        </div>

        <SessionsClient />
      </div>
    </main>
  );
}
