import { Skeleton } from "@/components/ui/Feedback";
export default function Loading() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <Skeleton className="h-[236px] rounded-[20px]" />
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]"><Skeleton className="h-56 rounded-[16px]" /><Skeleton className="h-56 rounded-[16px]" /></div>
    </div>
  );
}
