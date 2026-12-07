import type { Metadata } from "next";
import ParentHub from "@/components/layout/ParentHub";

export const metadata: Metadata = { title: "My child · DR. SparkPlay" };

export default function MyChildPage() {
  return (
    <ParentHub
      title="My child"
      intro="The information the service holds about your child."
      links={[
        {
          href: "/parent/file",
          label: "My child's file",
          description: "A read-only copy of your child's enrolment and health record. You can print it.",
          icon: "📁",
        },
        {
          href: "/parent/behaviour-support",
          label: "Support plans",
          description: "Your child's support plan, if they have one.",
          icon: "🤝",
        },
      ]}
    />
  );
}
