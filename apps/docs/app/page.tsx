import { redirect } from "next/navigation";

/** The site is all docs: send the root to the first page. */
export default function Home() {
  redirect("/docs");
}
