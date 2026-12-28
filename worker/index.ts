import type { Environment } from './environment.ts';

export { PlannerObject } from './plannerObject.ts';

/** Both people share one object, which is what keeps their screens in step. */
function getPlanner(env: Environment) {
  return env.PLANNER.get(env.PLANNER.idFromName('planner'));
}

export default {
  fetch: (request, env) => getPlanner(env).fetch(request),
  scheduled: (_controller, env) => getPlanner(env).backUp(),
} satisfies ExportedHandler<Environment>;
