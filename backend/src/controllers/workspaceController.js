import { z } from 'zod';

export const updateWorkspaceSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  dailyLimit: z.coerce.number().int().min(10).max(1000000).optional(),
});

export async function getWorkspace(req, res) {
  res.json({
    workspace: {
      id: req.workspace._id,
      name: req.workspace.name,
      plan: req.workspace.plan,
      dailyLimit: req.workspace.dailyLimit,
      createdAt: req.workspace.createdAt,
    },
  });
}

export async function updateWorkspace(req, res) {
  if (req.body.name !== undefined) req.workspace.name = req.body.name;
  if (req.body.dailyLimit !== undefined) req.workspace.dailyLimit = req.body.dailyLimit;
  await req.workspace.save();

  res.json({
    workspace: {
      id: req.workspace._id,
      name: req.workspace.name,
      plan: req.workspace.plan,
      dailyLimit: req.workspace.dailyLimit,
      createdAt: req.workspace.createdAt,
    },
  });
}
