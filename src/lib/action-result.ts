/** What a server action reports back to its form. */
export type ActionResult = { ok: boolean; message?: string };

/** Carries the submitted values back, because React resets a form after its action runs. */
export type FormResult<Values> = ActionResult & { values?: Values };
