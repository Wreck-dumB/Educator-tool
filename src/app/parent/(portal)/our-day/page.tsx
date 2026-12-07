import type { Metadata } from "next";
import ParentHub from "@/components/layout/ParentHub";

export const metadata: Metadata = { title: "Our day · DR. SparkPlay" };

export default function OurDayPage() {
  return (
    <ParentHub
      title="Our day"
      intro="See what your child has been doing and learning."
      links={[
        {
          href: "/parent/diary",
          label: "Daily diary",
          description: "Sleep, meals, nappies and activity for today.",
          icon: "📋",
        },
        {
          href: "/parent/observations",
          label: "Learning moments",
          description: "Moments your child's educators have shared with you.",
          icon: "👁️",
        },
        {
          href: "/parent/wall",
          label: "Community wall",
          description: "Posts and photos shared with families.",
          icon: "📌",
        },
      ]}
    />
  );
}
