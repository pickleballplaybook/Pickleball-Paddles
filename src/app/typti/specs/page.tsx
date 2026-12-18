import { Metadata } from "next";
import { rackets } from "@/data/rackets";
import SpecsClient from "./SpecsClient";

export const metadata: Metadata = {
  title: "Rally Racket Spec Sheets — Download PNG",
  description: "Download full PNG spec sheets for every Rally racket in the database — swing weight, twist weight, balance point, string pattern, and more.",
};

export default function TyptiSpecsPage() {
  return <SpecsClient rackets={rackets} />;
}
