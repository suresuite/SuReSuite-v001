import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { HDR_PROJECT_SELECT } from "@/components/shared/headerControls";
import { useGlobalProject } from "@/hooks/useGlobalProject";
import { useProjects } from "@/hooks/useProjects";
import { cn } from "@/lib/utils";

/** The product's one project select, as every page header carries it. Mounted only for a signed-in user. */
export default function HeaderProject() {
  const { globalSelectedProjectId, setGlobalSelectedProjectId } = useGlobalProject();
  const { projects } = useProjects();
  return (
    <Select value={globalSelectedProjectId || ""} onValueChange={(v) => setGlobalSelectedProjectId(v || null)}>
      <SelectTrigger className={cn("h-11 w-[clamp(130px,42vw,200px)] md:h-9", HDR_PROJECT_SELECT)} data-testid="header-project">
        <SelectValue placeholder="Select project" />
      </SelectTrigger>
      <SelectContent>
        {(projects as Array<{ id: string; name: string }>).map((p) => (
          <SelectItem key={p.id} value={p.id} className="min-h-11 md:min-h-0">{p.name}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
