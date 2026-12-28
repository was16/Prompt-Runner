import { beforeEach, expect, test, vi } from "vitest";

import { removeBanner, uploadBanner } from "@/server/templates/banner-service";

import { PNG } from "../images";

const TEMPLATE = "00000000-0000-4000-8000-000000000010";
const OLD = `${TEMPLATE}/old.png`;

const { requireAdmin, steps, failing } = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  steps: [] as string[],
  failing: new Set<string>(),
}));

vi.mock("@/server/auth/current-user", () => ({ requireAdmin, requireUser: vi.fn() }));
vi.mock("@/server/db/admin-client", () => ({
  createAdminClient: () => {
    const run = (kind: string, step: string) => {
      steps.push(step);
      return { error: failing.has(kind) ? { message: `${kind} failed` } : null };
    };
    return {
      from: () => ({
        select: () => ({
          eq: () => ({ maybeSingle: async () => ({ data: { banner_path: OLD }, error: null }) }),
        }),
        update: ({ banner_path }: { banner_path: string | null }) => ({
          eq: async () => run("update", `update ${banner_path === null ? "null" : "new"}`),
        }),
      }),
      storage: {
        from: () => ({
          upload: async () => run("upload", "upload"),
          remove: async ([path]: string[]) => run("remove", `remove ${path === OLD ? "old" : "new"}`),
        }),
      },
    };
  },
}));

const png = () => new File([PNG], "banner.png", { type: "image/png" });

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  steps.length = 0;
  failing.clear();
});

test("replaces the banner before deleting the old file", async () => {
  await expect(uploadBanner(TEMPLATE, png())).resolves.toMatchObject({ ok: true });
  expect(steps).toEqual(["upload", "update new", "remove old"]);
});

test("a failed upload changes nothing", async () => {
  failing.add("upload");
  await expect(uploadBanner(TEMPLATE, png())).resolves.toMatchObject({ ok: false });
  expect(steps).toEqual(["upload"]);
});

test("a failed update keeps the old file and discards the new one", async () => {
  failing.add("update");
  await expect(uploadBanner(TEMPLATE, png())).resolves.toMatchObject({ ok: false });
  expect(steps).toEqual(["upload", "update new", "remove new"]);
});

test("a leftover old file does not fail the upload", async () => {
  failing.add("remove");
  await expect(uploadBanner(TEMPLATE, png())).resolves.toMatchObject({ ok: true });
});

test("removing clears the template before deleting the file", async () => {
  await expect(removeBanner(TEMPLATE)).resolves.toMatchObject({ ok: true });
  expect(steps).toEqual(["update null", "remove old"]);
});

test("a rejected caller touches nothing", async () => {
  requireAdmin.mockRejectedValue(new Error("not found"));
  await expect(uploadBanner(TEMPLATE, png())).rejects.toThrow("not found");
  await expect(removeBanner(TEMPLATE)).rejects.toThrow("not found");
  expect(steps).toEqual([]);
});
