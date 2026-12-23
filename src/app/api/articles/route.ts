import { NextResponse } from "next/server";
import { getArticlesArchive } from "@/lib/articles";

export const dynamic = "force-dynamic";

export async function GET() {
  const archive = getArticlesArchive();
  return NextResponse.json(archive, {
    headers: {
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
    },
  });
}
