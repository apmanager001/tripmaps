import { redirect } from "next/navigation";

// Reports now live in the dashboard's Admin panel.
export default function AdminFlagsRedirect() {
  redirect("/dashboard?tab=Admin&section=reports");
}
