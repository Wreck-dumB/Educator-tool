import BrainBreaksClient from "./BrainBreaksClient";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Brain Breaks · DR. SparkPlay" };

export default function BrainBreaksPage() {
  return <BrainBreaksClient />;
}
