import { useQuery } from "@tanstack/react-query";
import { api } from "@/api/client";
import { ThemeToggle } from "@/components/ThemeToggle";

type Health = { status: string; app: string };

/**
 * Phase 1 placeholder: proves the Vite proxy reaches the backend. Replaced by
 * the real board in phase 3.
 */
export function BoardPage() {
  const { data, isPending, isError } = useQuery({
    queryKey: ["health"],
    queryFn: () => api<Health>("/api/health"),
  });

  return (
    <div className="min-h-svh bg-background text-foreground">
      <header className="flex items-center justify-between border-b px-6 py-3">
        <h1 className="text-lg font-semibold">Kanban</h1>
        <ThemeToggle />
      </header>
      <main className="p-6 text-sm text-muted-foreground">
        {isPending && "Checking backend…"}
        {isError && "Backend unreachable."}
        {data && `Backend ${data.app}: ${data.status}`}
      </main>
    </div>
  );
}
