import { respond } from "@/lib/http";
import { applicationPack, packFilename, readPackRequest, type PackResponse } from "@/lib/pack";

export function POST(req: Request) {
  return respond(req, async (body): Promise<PackResponse> => {
    const input = readPackRequest(body);
    return { filename: packFilename(input), markdown: applicationPack(input) };
  });
}
