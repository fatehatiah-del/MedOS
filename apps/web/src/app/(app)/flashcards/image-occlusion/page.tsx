import type { Metadata } from "next";

import { ImageOcclusionPage } from "@/features/image-occlusion/image-occlusion-page";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Image occlusion" };

/** Diagram cards with hidden labels. Sets are kept in this browser, so nothing is loaded here. */
export default async function Page() {
  await requireUser();
  return <ImageOcclusionPage />;
}
