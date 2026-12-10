import { sayInterested, withdrawInterest } from "@/lib/calls";
import { respond } from "@/lib/http";

/** A company with a published profile says it is interested in one call. */
export function POST(req: Request) {
  return respond(req, sayInterested, { fresh: true });
}

export function DELETE(req: Request) {
  return respond(req, withdrawInterest, { fresh: true });
}
