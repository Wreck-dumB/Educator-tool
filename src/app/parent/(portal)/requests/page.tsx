import type { Metadata } from "next";
import ParentHub from "@/components/layout/ParentHub";

export const metadata: Metadata = { title: "Forms & requests · DR. SparkPlay" };

export default function RequestsPage() {
  return (
    <ParentHub
      title="Forms & requests"
      intro="Sign forms and let the service know about changes."
      links={[
        {
          href: "/parent/feedback",
          label: "Feedback for the centre",
          description: "A compliment, an idea or a concern. The Director reads every one.",
          icon: "💌",
        },
        {
          href: "/parent/permission-slips",
          label: "Permission slips",
          description: "Read and sign permission slips.",
          icon: "✍️",
        },
        {
          href: "/parent/absences",
          label: "Absences",
          description: "Tell the service your child will be away.",
          icon: "🗓️",
        },
        {
          href: "/parent/casual-days",
          label: "Casual days",
          description: "Ask for an extra day.",
          icon: "➕",
        },
        {
          href: "/parent/enrolment",
          label: "Update enrolment",
          description: "Send changes to contacts, health details or documents. Staff check them first.",
          icon: "📝",
        },
        {
          href: "/parent/records",
          label: "Ask for your child's records",
          description: "Request copies of records the service holds about your child.",
          icon: "📂",
        },
      ]}
    />
  );
}
