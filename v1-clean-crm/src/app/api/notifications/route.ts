import { NextResponse } from "next/server";
import { getNotifications } from "@/app/actions/notifications";

export async function GET() {
  const notifications = await getNotifications();
  return NextResponse.json(notifications);
}
