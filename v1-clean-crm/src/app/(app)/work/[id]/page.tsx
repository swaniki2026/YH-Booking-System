import { redirect } from "next/navigation";

export default async function WorkPage({ params }: PageProps<"/work/[id]">) {
  const { id } = await params;
  redirect(`/bookings/${id}`);
}
