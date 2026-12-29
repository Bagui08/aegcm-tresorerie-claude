import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { listPayments } from "@/lib/store";

export const dynamic = "force-dynamic";

// GET /api/admin/payments — liste complète (réservée à l'administrateur)
export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ message: "Non autorisé." }, { status: 401 });
  return NextResponse.json({ payments: await listPayments() });
}
