import { createContext, useContext } from "react";

export const WorkspacePages = createContext([]);
export function useWorkspacePage(path) {
  return useContext(WorkspacePages).some(module => module.items.some(item => item.path === path));
}
