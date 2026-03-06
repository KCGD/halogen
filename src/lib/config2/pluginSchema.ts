import { z } from "zod";

export const ModuleConfigSchema = z.record(z.string(), z.object());
