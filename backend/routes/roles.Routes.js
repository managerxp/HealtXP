import express from "express"

import { getRoles, addRole, updateRole, deleteRole } from "../controllers/roles.Controller.js";


const rolesRouter = express.Router();

rolesRouter.get("/", getRoles);
rolesRouter.post("/", addRole);
rolesRouter.put("/:id", updateRole);
rolesRouter.delete("/:id", deleteRole);

export default rolesRouter;