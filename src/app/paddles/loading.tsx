export default function Loading() {
  return (
    <div
      className="flex items-center justify-center"
      style={{ minHeight: "60vh" }}
    >
      <div
        className="w-8 h-8 rounded-full border-2 animate-spin"
        style={{
          borderColor: "rgba(96,165,250,0.2)",
          borderTopColor: "#60a5fa",
        }}
      />
    </div>
  );
}
