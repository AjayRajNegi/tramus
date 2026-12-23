import { generateOGImage } from "fumadocs-ui/og";
import { notFound } from "next/navigation";
import { TramusMark } from "@/components/tramus-mark";
import { appName, getPageImageUrl } from "@/lib/shared";
import { source } from "@/lib/source";

export const revalidate = false;

export async function GET(
  _req: Request,
  { params }: RouteContext<"/og/docs/[...slug]">,
) {
  const { slug } = await params;
  const page = source.getPage(slug.slice(0, -1));
  if (!page) notFound();

  return generateOGImage({
    description: page.data.description,
    icon: <TramusMark size={64} />,
    primaryColor: "rgba(250,250,250,0.15)",
    primaryTextColor: "rgb(250,250,250)",
    site: `${appName} Docs`,
    title: page.data.title,
  });
}

export function generateStaticParams() {
  return source.getPages().map((page) => ({
    lang: page.locale,
    slug: getPageImageUrl(page).segments,
  }));
}
