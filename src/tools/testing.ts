/**
 * The environment for Git in temporary repositories. Git sets GIT_DIR for
 * hooks, so without this a test run before a push would change the real
 * repository. Settings of the user must not change the results either.
 */
export const gitEnv = (): Record<string, string | undefined> => ({
  ...Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')),
  ),
  GIT_CONFIG_GLOBAL: '/dev/null',
});
