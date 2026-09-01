import { NextResponse } from "next/server";
import {
  availabilityPdfFilename,
  buildAvailabilityPdf,
} from "@/lib/build-availability-pdf";
import { getWorkerAvailability } from "@/lib/availability";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const availability = await getWorkerAvailability();

  if (availability.status !== "ready") {
    const status = availability.status === "unauthorized" ? 401 : 503;
    return NextResponse.json({ error: availability.message }, { status });
  }

  try {
    const file = await buildAvailabilityPdf(availability);
    const filename = availabilityPdfFilename(availability.week);

    return new Response(new Uint8Array(file), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="availability.pdf"; filename*=UTF-8''${encodeURIComponent(filename)}`,
        "Cache-Control": "private, no-store, max-age=0",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "יצירת קובץ ה-PDF נכשלה. נסו שוב." },
      { status: 500 }
    );
  }
}
