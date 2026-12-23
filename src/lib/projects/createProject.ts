// Creating a project, and bringing its derived tables up to date after an upload:
// the calls /project-manager makes, in one place so the demo's "Replay this
// quarter" creates and prepares its project the same way a person does.
import { supabase } from "@/integrations/supabase/client";

export interface ProjectActor { id: string; email: string; name?: string | null }

export interface CreateProjectArgs {
  name: string;
  plant: string;
  model: string;
  bomLevel: string;
  /** yyyy-mm-dd */
  simulationStart: string | null;
  simulationEnd: string | null;
  dataType?: string;
  deepTierEnabled?: boolean;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sb = supabase as any;

/** `create_project`: the new project's id. Throws the database's error. */
export async function createProject(a: CreateProjectArgs, user: ProjectActor): Promise<string> {
  const { data, error } = await sb.rpc("create_project", {
    p_name: a.name,
    p_plant: a.plant,
    p_model: a.model,
    p_bom_level: a.bomLevel,
    p_user_id: user.id,
    p_user_email: user.email,
    p_user_name: user.name,
    p_simulation_start: a.simulationStart,
    p_simulation_end: a.simulationEnd,
    p_data_type: a.dataType ?? "curated",
    p_deep_tier_enabled: a.deepTierEnabled ?? false,
  });
  if (error) throw error;
  return data as string;
}

/** The three calls that follow an upload: mark what the project now has, combine
 *  the datasets into its lanes, and rebuild its node list. Throws on the first error. */
export async function refreshProjectDerivedData(projectId: string, user: ProjectActor): Promise<void> {
  const args = { p_project_id: projectId, p_user_id: user.id, p_user_email: user.email };
  for (const fn of ["update_project_completion_status", "combine_project_into_supply_chain", "rebuild_node_list"]) {
    const { error } = await sb.rpc(fn, args);
    if (error) throw new Error(`${fn}: ${error.message ?? error}`);
  }
}
