import Link from "next/link";

import { listAvailableTemplates } from "@/server/templates/templates-service";

export default async function HomePage() {
  const templates = await listAvailableTemplates();
  return (
    <>
      <h1 className="text-xl font-semibold">Templates</h1>
      {templates.length === 0 ? (
        <p className="text-sm text-muted-foreground">There are no templates available yet.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {templates.map((template) => (
            <li key={template.id}>
              <Link
                href={`/templates/${template.id}`}
                className="block rounded-xl border p-4 font-medium wrap-anywhere hover:bg-muted"
              >
                {template.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
