import type { Metadata } from "next";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { listTemplates } from "@/server/templates/templates-service";

export const metadata: Metadata = { title: "Templates" };

export default async function TemplatesPage() {
  const templates = await listTemplates();
  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Templates</h1>
        <Button asChild>
          <Link href="/admin/templates/new">New template</Link>
        </Button>
      </div>
      {templates.length === 0 ? (
        <p className="text-sm text-muted-foreground">There are no templates yet.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Provider and model</TableHead>
              <TableHead>Version</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {templates.map((template) => (
              <TableRow key={template.id}>
                <TableCell>
                  <Link
                    href={`/admin/templates/${template.id}`}
                    className="font-medium underline underline-offset-4"
                  >
                    {template.name}
                  </Link>
                </TableCell>
                <TableCell>
                  {template.current && `${template.current.provider} / ${template.current.model}`}
                </TableCell>
                <TableCell>{template.current?.version}</TableCell>
                <TableCell>
                  <Badge variant={template.active ? "secondary" : "outline"}>
                    {template.active ? "Active" : "Inactive"}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </>
  );
}
