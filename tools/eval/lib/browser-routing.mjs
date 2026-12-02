export const useEgo = (platform, env) => platform !== 'linux' && Object.hasOwn(env, 'EGO_TASK_SPACE');
