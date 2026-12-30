export default function Loading() {
  return (
    <div
      className="flex items-center justify-center"
      style={{ minHeight: "60vh" }}
    >
      <div
        className="w-8 h-8 rounded-full border-2 animate-spin"
        style={{
          borderColor: "rgba(var(--sk-a-rgb, 96,165,250), calc(0.2 * var(--sk-k, 1)))",
          borderTopColor: "var(--sk-a, #60a5fa)",
        }}
      />
    </div>
  );
}
