/**
 * Scheduled jobs (/api/cron/*). Schedulers stop waiting after a while
 * (cron-job.org: 30 seconds) and then log the run as failed, even though it
 * worked, and may switch the job off after repeated failures. So each run
 * stops sending once this much time has passed and answers; what is left
 * stays due and goes out on the next run.
 */
export const JOB_TIME_BUDGET_MS = 20_000;
