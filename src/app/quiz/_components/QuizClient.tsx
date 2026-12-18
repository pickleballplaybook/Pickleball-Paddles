"use client";

import { useRouter } from "next/navigation";
import PaddleQuiz from "@/components/PaddleQuiz";

export default function QuizClient() {
  const router = useRouter();
  return (
    <div className="min-h-screen" style={{ background: "var(--flip-bg)" }}>
      <PaddleQuiz onClose={() => router.push("/paddles")} />
    </div>
  );
}
