import { redirect } from "next/navigation";
/** Kept for links shared before rooms were created by the server. */
export default function HostNewPage({ searchParams }: { searchParams: { activity?: string } }) {
  redirect(searchParams.activity ? `/activity/${encodeURIComponent(searchParams.activity)}` : "/activities");
}
